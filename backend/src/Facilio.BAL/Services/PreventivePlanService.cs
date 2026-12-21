using System.Text;
using System.Text.Json;
using Facilio.BAL.Jobs;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Npgsql;

namespace Facilio.BAL.Services;

/// <summary>
/// Preventive plans (MNT-07): every N days, weeks, months or years for an asset
/// or a location. Work orders are created a set number of days before each due
/// date, by the "maintenance.pm" job or on demand.
/// </summary>
public sealed class PreventivePlanService(
    CrudRepository<PmSchedule> plans,
    WorkOrderService workOrders,
    AuditService audit,
    DbConnectionFactory factory)
{
    public static readonly string[] Units = ["day", "week", "month", "year"];
    public static readonly string[] Types = ["preventive", "inspection", "amc_service", "cleaning", "repair"];
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    /// <summary>Most work orders one plan may raise in one run (daily plans with long lead times).</summary>
    private const int MaxPerRun = 31;

    // ------------------------------------------------------- schedule maths

    /// <summary>The n-th due date counted from the anchor, without drift (31 Jan, 28 Feb, 31 Mar).</summary>
    public static DateTime Occurrence(DateTime anchor, string unit, int every, int n) => unit switch
    {
        "day" => anchor.Date.AddDays((double)n * every),
        "week" => anchor.Date.AddDays(7.0 * n * every),
        "year" => anchor.Date.AddYears(n * every),
        _ => anchor.Date.AddMonths(n * every)
    };

    /// <summary>The first due date strictly after <paramref name="after"/>.</summary>
    public static DateTime NextAfter(DateTime anchor, string unit, int every, DateTime after)
    {
        anchor = anchor.Date;
        if (after.Date < anchor) return anchor;
        // Start from an under-estimate of n, then step forward.
        var approxDays = unit switch { "day" => 1.0, "week" => 7.0, "year" => 367.0, _ => 32.0 } * every;
        var n = Math.Max(0, (int)((after.Date - anchor).TotalDays / approxDays) - 1);
        while (Occurrence(anchor, unit, every, n) <= after.Date) n++;
        return Occurrence(anchor, unit, every, n);
    }

    /// <summary>The first due date on or after <paramref name="date"/>.</summary>
    public static DateTime OnOrAfter(DateTime anchor, string unit, int every, DateTime date) =>
        NextAfter(anchor, unit, every, date.Date.AddDays(-1));

    private static DateTime AnchorOf(PmSchedule plan, DateTime today) =>
        (plan.StartDate ?? plan.NextDue ?? today).Date;

    // ----------------------------------------------------------------- list

    private const string SelectPlan = """
        SELECT p.id, p.title, p.description, p.building_id, b.name AS building_name, p.asset_id, a.name AS asset_name,
               a.asset_code, p.location_text, p.maintenance_type, p.category, p.priority, p.frequency_unit,
               p.frequency_every, p.trigger_type, p.meter_id, m.name AS meter_name, m.unit AS meter_unit,
               p.meter_interval, p.meter_next_at, m.latest_value AS meter_latest, p.lead_days, p.start_date, p.end_date, p.next_due, p.last_generated_due,
               p.last_task_id, lt.task_no AS last_task_no, lt.status AS last_task_status,
               p.default_assignee, u.full_name AS assignee_name, p.team_id, tm.name AS team_name,
               p.vendor_id, v.name AS vendor_name, p.estimated_cost, p.checklist_json, p.active,
               (SELECT COUNT(1) FROM maintenance_tasks o WHERE o.pm_schedule_id = p.id AND o.deleted_at IS NULL
                  AND o.status NOT IN ('completed','verified','cancelled')) AS open_orders,
               COALESCE(JSON_LENGTH(p.checklist_json), 0) AS checklist_count
        FROM pm_schedules p
        LEFT JOIN buildings b ON b.id = p.building_id
        LEFT JOIN assets a ON a.id = p.asset_id
        LEFT JOIN maintenance_tasks lt ON lt.id = p.last_task_id
        LEFT JOIN users u ON u.id = p.default_assignee
        LEFT JOIN maintenance_teams tm ON tm.id = p.team_id
        LEFT JOIN vendors v ON v.id = p.vendor_id
        LEFT JOIN asset_meters m ON m.id = p.meter_id
        """;

    public async Task<PagedResult<PmPlanDto>> ListAsync(Guid orgId, PmPlanQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("p.org_id = @OrgId AND p.deleted_at IS NULL");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        if (query.Active is { } active) { where.Append(" AND p.active = @Active"); p.Add("Active", active); }
        if (query.BuildingId is { } building) { where.Append(" AND p.building_id = @BuildingId"); p.Add("BuildingId", building); }
        if (query.AssetId is { } asset) { where.Append(" AND p.asset_id = @AssetId"); p.Add("AssetId", asset); }
        if (query.Due is "week" or "month")
        {
            where.Append(" AND p.active = 1 AND p.next_due <= ((NOW() AT TIME ZONE 'UTC')::date + (@Window) * INTERVAL '1 day')");
            p.Add("Window", query.Due == "week" ? 7 : 31);
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (p.title ILIKE @Search OR a.name ILIKE @Search OR a.asset_code ILIKE @Search OR p.location_text ILIKE @Search OR p.category ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }

        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);
        var from = SelectPlan[SelectPlan.IndexOf("FROM pm_schedules", StringComparison.Ordinal)..];
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<PmPlanDto>(
            $"{SelectPlan} WHERE {where} ORDER BY p.active DESC, p.next_due IS NULL, p.next_due, p.title LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<PmPlanDto>
        {
            Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize
        };
    }

    public async Task<PmKpis> KpisAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.QuerySingleAsync<PmKpis>("""
            SELECT
              (SELECT COUNT(1) FROM pm_schedules WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1) AS ActivePlans,
              (SELECT COUNT(1) FROM pm_schedules WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1
                 AND next_due <= ((NOW() AT TIME ZONE 'UTC')::date + (7) * INTERVAL '1 day')) AS DueThisWeek,
              (SELECT COUNT(1) FROM maintenance_tasks WHERE org_id = @OrgId AND deleted_at IS NULL AND pm_schedule_id IS NOT NULL
                 AND created_at >= date_trunc('month', ((NOW() AT TIME ZONE 'UTC')::date))::date) AS GeneratedThisMonth,
              (SELECT COUNT(1) FROM maintenance_tasks WHERE org_id = @OrgId AND deleted_at IS NULL AND pm_schedule_id IS NOT NULL
                 AND status NOT IN ('completed','verified','cancelled')) AS OpenPreventive
            """, new { OrgId = orgId }, ct) ?? new PmKpis();

    // --------------------------------------------------------------- detail

    public async Task<ServiceResult<PmPlanDetail>> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var plan = await factory.QuerySingleAsync<PmPlanDto>(
            $"{SelectPlan} WHERE p.org_id = @OrgId AND p.id = @Id AND p.deleted_at IS NULL", new { OrgId = orgId, Id = id }, ct);
        var entity = await plans.GetAsync(orgId, id, ct);
        if (plan is null || entity is null) return ServiceResult<PmPlanDetail>.Fail("not_found", "Preventive plan not found.", 404);

        var upcoming = new List<PmOccurrence>();
        if (entity.Active && entity.NextDue is { } next)
        {
            var anchor = AnchorOf(entity, next);
            var due = next.Date;
            for (var i = 0; i < 6 && (entity.EndDate is null || due <= entity.EndDate.Value.Date); i++)
            {
                upcoming.Add(new PmOccurrence { DueDate = due, CreateOn = due.AddDays(-entity.LeadDays) });
                due = NextAfter(anchor, entity.FrequencyUnit, entity.FrequencyEvery, due);
            }
        }

        var recent = await workOrders.ListAsync(orgId,
            new WorkOrderQuery { PageSize = 10, Sort = "due_desc", PmScheduleId = id },
            new WorkOrderScope(Guid.Empty, "all"), ct);
        return ServiceResult<PmPlanDetail>.Success(new PmPlanDetail
        {
            Plan = plan, Checklist = ParseChecklist(entity.ChecklistJson), Upcoming = upcoming, RecentOrders = recent.Items
        });
    }

    public static IReadOnlyList<ChecklistItemRequest> ParseChecklist(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<ChecklistItemRequest>>(json, Json) ?? []; }
        catch (JsonException) { return []; }
    }

    // ----------------------------------------------------------------- save

    public async Task<ServiceResult<PmPlanDetail>> SaveAsync(Guid orgId, Guid? id, PmPlanRequest request, Guid userId,
        CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 160)
            errors["title"] = "Enter a title (up to 160 characters).";
        if (!Units.Contains(request.FrequencyUnit)) errors["frequencyUnit"] = "Choose days, weeks, months or years.";
        if (request.FrequencyEvery is < 1 or > 1000) errors["frequencyEvery"] = "Repeat every 1 to 1000.";
        if (request.LeadDays is < 0 or > 365) errors["leadDays"] = "Create 0 to 365 days ahead.";
        if (!WorkOrderService.Priorities.Contains(request.Priority)) errors["priority"] = "Choose a priority.";
        if (!Types.Contains(request.MaintenanceType)) errors["maintenanceType"] = "Choose a work type.";
        if (request.EndDate is { } end && request.StartDate is { } start && end.Date < start.Date)
            errors["endDate"] = "The end date is before the start date.";
        if (request.Checklist.Count > 100) errors["checklist"] = "Up to 100 checklist steps.";
        if (request.TriggerType is not ("time" or "meter")) errors["triggerType"] = "Choose calendar or meter.";
        AssetMeter? meter = null;
        if (request.TriggerType == "meter")
        {
            if (request.MeterInterval is not > 0) errors["meterInterval"] = "Enter how many units between services (e.g. 500).";
            meter = request.MeterId is { } meterId
                ? await factory.QuerySingleAsync<AssetMeter>("SELECT * FROM asset_meters WHERE id = @Id AND org_id = @OrgId",
                    new { Id = meterId, OrgId = orgId }, ct)
                : null;
            if (meter is null) errors["meterId"] = "Choose the meter that counts usage.";
            else if (request.AssetId != meter.AssetId) errors["meterId"] = "The meter belongs to a different asset.";
        }

        // The asset decides the building; without an asset a building is required.
        var buildingId = request.BuildingId;
        if (request.AssetId is { } assetId)
        {
            var assetBuilding = await factory.QuerySingleAsync<Guid?>(
                "SELECT building_id FROM assets WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = assetId, OrgId = orgId }, ct);
            if (assetBuilding is null) errors["assetId"] = "That asset does not exist.";
            else buildingId = assetBuilding;
        }
        if (buildingId is null || await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = buildingId, OrgId = orgId }, ct) == 0)
            errors["buildingId"] = "Choose a building or an asset.";
        if (errors.Count > 0)
            return ServiceResult<PmPlanDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        PmSchedule plan;
        var isNew = id is null;
        if (id is { } existingId)
        {
            var found = await plans.GetAsync(orgId, existingId, ct);
            if (found is null) return ServiceResult<PmPlanDetail>.Fail("not_found", "Preventive plan not found.", 404);
            plan = found;
        }
        else plan = new PmSchedule { Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId };

        var today = await OrgTodayAsync(orgId, ct);
        var previousAsset = isNew ? null : plan.AssetId;
        var scheduleChanged = isNew || plan.FrequencyUnit != request.FrequencyUnit || plan.FrequencyEvery != request.FrequencyEvery
                              || plan.StartDate?.Date != request.StartDate?.Date || plan.TriggerType != request.TriggerType;
        var meterChanged = isNew || plan.MeterId != request.MeterId || plan.MeterInterval != request.MeterInterval
                           || plan.TriggerType != request.TriggerType;

        plan.Title = request.Title.Trim();
        plan.Description = request.Description?.Trim();
        plan.AssetId = request.AssetId;
        plan.BuildingId = buildingId;
        plan.LocationText = request.LocationText?.Trim();
        plan.MaintenanceType = request.MaintenanceType;
        plan.Category = request.Category?.Trim();
        plan.Priority = request.Priority;
        plan.FrequencyUnit = request.FrequencyUnit;
        plan.FrequencyEvery = request.FrequencyEvery;
        plan.LeadDays = request.LeadDays;
        plan.StartDate = (request.StartDate ?? plan.StartDate ?? today).Date;
        plan.EndDate = request.EndDate?.Date;
        plan.DefaultAssignee = request.AssignedTo;
        plan.TeamId = request.TeamId;
        plan.VendorId = request.VendorId;
        plan.EstimatedCost = request.EstimatedCost;
        plan.ChecklistJson = request.Checklist.Count == 0 ? null : JsonSerializer.Serialize(
            request.Checklist.Where(c => !string.IsNullOrWhiteSpace(c.Title))
                .Select(c => new ChecklistItemRequest { Title = c.Title.Trim(), Required = c.Required }), Json);
        plan.Active = request.Active;

        plan.TriggerType = request.TriggerType;
        if (request.TriggerType == "meter")
        {
            // Meter plans have no calendar due date: the next order is raised at MeterNextAt units.
            plan.MeterId = request.MeterId;
            plan.MeterInterval = request.MeterInterval;
            if (meterChanged) plan.MeterNextAt = (meter?.LatestValue ?? 0) + request.MeterInterval!.Value;
            plan.NextDue = null;
        }
        else
        {
            plan.MeterId = null;
            plan.MeterInterval = null;
            plan.MeterNextAt = null;
        }

        if (scheduleChanged && request.TriggerType == "time")
        {
            // The next due date is the first one on or after today that has not been generated yet.
            var from = plan.LastGeneratedDue is { } done && done.Date >= today ? done.Date.AddDays(1) : today;
            plan.NextDue = OnOrAfter(plan.StartDate.Value, plan.FrequencyUnit, plan.FrequencyEvery, from);
        }
        if (plan.EndDate is { } last && plan.NextDue > last) plan.NextDue = null;

        if (isNew) await plans.InsertAsync(plan, ct);
        else await plans.UpdateAsync(plan, ct);
        await SyncAssetServiceDueAsync(plan.AssetId, ct);
        if (previousAsset != plan.AssetId) await SyncAssetServiceDueAsync(previousAsset, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", isNew ? "created" : "updated", "pm_schedules", plan.Id,
            $"Preventive plan {plan.Title} saved", ct: ct);
        return await GetAsync(orgId, plan.Id, ct);
    }

    public async Task<ServiceResult<PmPlanDetail>> SetActiveAsync(Guid orgId, Guid id, bool active, Guid userId,
        CancellationToken ct = default)
    {
        var plan = await plans.GetAsync(orgId, id, ct);
        if (plan is null) return ServiceResult<PmPlanDetail>.Fail("not_found", "Preventive plan not found.", 404);
        plan.Active = active;
        if (active && plan.TriggerType == "time" && (plan.NextDue is null || plan.NextDue < await OrgTodayAsync(orgId, ct)))
        {
            var today = await OrgTodayAsync(orgId, ct);
            plan.NextDue = OnOrAfter(AnchorOf(plan, today), plan.FrequencyUnit, plan.FrequencyEvery, today);
            if (plan.EndDate is { } end && plan.NextDue > end) plan.NextDue = null;
        }
        await plans.UpdateAsync(plan, ct);
        await SyncAssetServiceDueAsync(plan.AssetId, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "updated", "pm_schedules", id,
            $"Preventive plan {plan.Title} {(active ? "resumed" : "paused")}", ct: ct);
        return await GetAsync(orgId, id, ct);
    }

    public async Task<ServiceResult> DeleteAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var plan = await plans.GetAsync(orgId, id, ct);
        if (plan is null) return ServiceResult.Fail("not_found", "Preventive plan not found.", 404);
        await plans.SoftDeleteAsync(orgId, id, ct);
        await SyncAssetServiceDueAsync(plan.AssetId, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "deleted", "pm_schedules", id,
            $"Preventive plan {plan.Title} deleted", ct: ct);
        return ServiceResult.Success();
    }

    // ----------------------------------------------------------- generation

    /// <summary>"Create now": raises the work order for the next due date at once.</summary>
    public async Task<ServiceResult<PmPlanDetail>> GenerateNextAsync(Guid orgId, Guid id, Guid userId,
        CancellationToken ct = default)
    {
        var plan = await plans.GetAsync(orgId, id, ct);
        if (plan is null) return ServiceResult<PmPlanDetail>.Fail("not_found", "Preventive plan not found.", 404);
        if (plan.TriggerType == "meter")
        {
            var raised = await RaiseMeterOrderAsync(plan, plan.MeterNextAt ?? 0, userId, ct);
            if (raised.Error is { } meterError) return ServiceResult<PmPlanDetail>.Fail("generate_failed", meterError, 409);
            plan.MeterNextAt = (plan.MeterNextAt ?? 0) + (plan.MeterInterval ?? 0);
            await plans.UpdateAsync(plan, ct);
            return await GetAsync(orgId, id, ct);
        }
        if (plan.NextDue is null)
            return ServiceResult<PmPlanDetail>.Fail("finished", "This plan has no further due dates.", 409);

        var outcome = await GenerateOccurrenceAsync(plan, plan.NextDue.Value, userId, ct);
        if (outcome.Error is { } error) return ServiceResult<PmPlanDetail>.Fail("generate_failed", error, 409);
        var today = await OrgTodayAsync(orgId, ct);
        Advance(plan, today);
        await plans.UpdateAsync(plan, ct);
        await SyncAssetServiceDueAsync(plan.AssetId, ct);
        return await GetAsync(orgId, id, ct);
    }

    /// <summary>
    /// For the nightly job: raises every work order whose create-on date has
    /// arrived. If the system was off for a while, missed occurrences older than
    /// the latest one are skipped (logged), so a plan never floods the list.
    /// </summary>
    public async Task<(int Created, int Skipped, List<string> Errors)> GenerateDueAsync(Guid orgId, DateTime today,
        CancellationToken ct = default)
    {
        var due = await factory.QueryAsync<PmSchedule>("""
            SELECT * FROM pm_schedules
            WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1 AND trigger_type = 'time' AND next_due IS NOT NULL
              AND (next_due - (lead_days) * INTERVAL '1 day') <= @Today
              AND (end_date IS NULL OR next_due <= end_date)
            """, new { OrgId = orgId, Today = today.Date }, ct);

        int created = 0, skipped = 0;
        var errors = new List<string>();
        foreach (var plan in due)
        {
            var anchor = AnchorOf(plan, today);
            var next = plan.NextDue!.Value.Date;
            // Catch up: jump to the latest occurrence that is not older than one period.
            while (NextAfter(anchor, plan.FrequencyUnit, plan.FrequencyEvery, next) <= today)
            {
                next = NextAfter(anchor, plan.FrequencyUnit, plan.FrequencyEvery, next);
                skipped++;
            }

            var count = 0;
            while (count < MaxPerRun && next.AddDays(-plan.LeadDays) <= today
                   && (plan.EndDate is null || next <= plan.EndDate.Value.Date))
            {
                var outcome = await GenerateOccurrenceAsync(plan, next, null, ct);
                if (outcome.Error is { } error) { errors.Add($"{plan.Title}: {error}"); break; }
                if (outcome.Created) created++;
                count++;
                next = NextAfter(anchor, plan.FrequencyUnit, plan.FrequencyEvery, next);
            }

            plan.NextDue = plan.EndDate is { } end && next > end.Date ? null : next;
            await plans.UpdateAsync(plan, ct);
            await SyncAssetServiceDueAsync(plan.AssetId, ct);
        }
        return (created, skipped, errors);
    }

    /// <summary>
    /// Called after every meter reading: each active meter plan whose threshold
    /// is reached raises one work order (due in LeadDays days), and its next
    /// threshold moves past the reading so a big jump raises only one order.
    /// </summary>
    public async Task<IReadOnlyList<string>> RaiseForMeterAsync(Guid orgId, Guid meterId, decimal value, Guid? userId,
        CancellationToken ct = default)
    {
        var due = await factory.QueryAsync<PmSchedule>("""
            SELECT * FROM pm_schedules
            WHERE org_id = @OrgId AND meter_id = @MeterId AND trigger_type = 'meter' AND active = 1 AND deleted_at IS NULL
              AND meter_interval > 0 AND meter_next_at <= @Value
            """, new { OrgId = orgId, MeterId = meterId, Value = value }, ct);
        var raised = new List<string>();
        foreach (var plan in due)
        {
            var outcome = await RaiseMeterOrderAsync(plan, value, userId, ct);
            if (outcome.TaskNo is { } number) raised.Add(number);
            var interval = plan.MeterInterval!.Value;
            var next = plan.MeterNextAt ?? value;
            while (next <= value) next += interval;
            plan.MeterNextAt = next;
            await plans.UpdateAsync(plan, ct);
        }
        return raised;
    }

    private async Task<(string? TaskNo, string? Error)> RaiseMeterOrderAsync(PmSchedule plan, decimal reading, Guid? userId,
        CancellationToken ct)
    {
        var today = await OrgTodayAsync(plan.OrgId, ct);
        var unit = await factory.ScalarAsync<string>("SELECT unit FROM asset_meters WHERE id = @Id", new { Id = plan.MeterId }, ct);
        var request = BuildRequest(plan, await ActiveAssigneeAsync(plan, ct));
        request.DueDate = today.AddDays(plan.LeadDays);
        request.Description = $"Raised at {reading:0.##} {unit} (every {plan.MeterInterval:0.##} {unit}).\n{plan.Description}".Trim();
        var result = await workOrders.CreateCoreAsync(plan.OrgId, userId, request, plan.Id, null, ct);
        if (!result.Ok) return (null, result.Message ?? "Could not create the work order.");
        plan.LastTaskId = result.Value!.Summary.Id;
        plan.LastGeneratedDue = request.DueDate;
        return (result.Value.Summary.TaskNo, null);
    }

    /// <summary>The asset's next service date follows its active calendar plans (AST-01).</summary>
    public async Task SyncAssetServiceDueAsync(Guid? assetId, CancellationToken ct = default)
    {
        if (assetId is not { } id) return;
        await factory.ExecuteAsync("""
            UPDATE assets SET next_service_due = (
              SELECT MIN(next_due) FROM pm_schedules
              WHERE asset_id = @Id AND active = 1 AND deleted_at IS NULL AND trigger_type = 'time' AND next_due IS NOT NULL)
            WHERE id = @Id AND EXISTS (SELECT 1 FROM pm_schedules WHERE asset_id = @Id AND deleted_at IS NULL)
            """, new { Id = id }, ct);
    }

    private static void Advance(PmSchedule plan, DateTime today)
    {
        var next = NextAfter(AnchorOf(plan, today), plan.FrequencyUnit, plan.FrequencyEvery, plan.NextDue!.Value);
        plan.NextDue = plan.EndDate is { } end && next > end.Date ? null : next;
    }

    private async Task<(bool Created, string? Error)> GenerateOccurrenceAsync(PmSchedule plan, DateTime dueDate,
        Guid? userId, CancellationToken ct)
    {
        var existing = await factory.QuerySingleAsync<Guid?>(
            "SELECT id FROM maintenance_tasks WHERE pm_schedule_id = @Plan AND pm_due_date = @Due",
            new { Plan = plan.Id, Due = dueDate.Date }, ct);
        if (existing is { } already)
        {
            plan.LastGeneratedDue = dueDate.Date;
            plan.LastTaskId = already;
            return (false, null);
        }

        var request = BuildRequest(plan, await ActiveAssigneeAsync(plan, ct));

        try
        {
            var result = await workOrders.CreateCoreAsync(plan.OrgId, userId, request, plan.Id, dueDate.Date, ct);
            if (!result.Ok) return (false, result.Message ?? "Could not create the work order.");
            plan.LastGeneratedDue = dueDate.Date;
            plan.LastTaskId = result.Value!.Summary.Id;
            return (true, null);
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            // Another instance created it a moment ago.
            plan.LastGeneratedDue = dueDate.Date;
            return (false, null);
        }
    }

    /// <summary>A person who has left keeps the plan running: the order goes to the team instead.</summary>
    private async Task<Guid?> ActiveAssigneeAsync(PmSchedule plan, CancellationToken ct) =>
        plan.DefaultAssignee is { } person && await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM users WHERE id = @Id AND org_id = @OrgId AND status = 'active'",
            new { Id = person, OrgId = plan.OrgId }, ct) > 0
            ? person
            : null;

    private static WorkOrderCreateRequest BuildRequest(PmSchedule plan, Guid? assignee) => new()
    {
        Title = plan.Title,
        Description = plan.Description,
        BuildingId = plan.BuildingId ?? Guid.Empty,
        AssetId = plan.AssetId,
        LocationText = plan.LocationText,
        MaintenanceType = plan.MaintenanceType,
        Category = plan.Category,
        Priority = plan.Priority,
        AssignedTo = assignee,
        TeamId = plan.TeamId,
        VendorId = plan.VendorId,
        EstimatedCost = plan.EstimatedCost,
        ChecklistItems = ParseChecklist(plan.ChecklistJson).ToList()
    };

    private async Task<DateTime> OrgTodayAsync(Guid orgId, CancellationToken ct)
    {
        var zone = await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct);
        return Zones.Today(zone, DateTime.UtcNow);
    }
}
