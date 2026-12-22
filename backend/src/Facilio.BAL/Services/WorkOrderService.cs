using System.Text;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Connected CMMS work orders: intake from any channel, SLA targets from the
/// organisation's policies, a strict status flow, checklists, labour costing,
/// requester verification and live KPIs. Everything is read from MySQL.
/// </summary>
public sealed class WorkOrderService(
    CrudRepository<MaintenanceTask> tasks,
    CrudRepository<MaintenanceUpdate> updates,
    CrudRepository<WorkOrderChecklistItem> checklist,
    CrudRepository<WorkOrderLabour> labour,
    CrudRepository<MaintenanceTeam> teams,
    CrudRepository<MaintenanceTeamMember> members,
    CrudRepository<SlaPolicy> slaPolicies,
    NumberingService numbering,
    ApprovalService approvals,
    InventoryService inventory,
    NotificationService notifications,
    AuditService audit,
    DbConnectionFactory factory)
{
    public static readonly string[] Priorities = ["low", "medium", "high", "critical"];
    public static readonly string[] Types = ["preventive", "repair", "inspection", "amc_service", "cleaning"];
    public static readonly string[] Sources = ["manual", "portal", "email", "whatsapp", "phone", "qr", "pm", "inspection", "ai", "api"];
    private static readonly string[] Closed = ["completed", "verified", "cancelled"];

    /// <summary>Which actions each status allows. This is the work order state machine.</summary>
    public static IReadOnlyList<string> ActionsFor(string status) => status switch
    {
        "open" or "scheduled" or "overdue" => ["assign", "start", "hold", "cancel"],
        "assigned" => ["assign", "start", "hold", "cancel"],
        "in_progress" => ["assign", "hold", "complete", "cancel"],
        "on_hold" => ["assign", "resume", "cancel"],
        "under_amc" => ["assign", "start", "complete", "cancel"],
        "awaiting_approval" => ["cancel"],
        "completed" => ["verify", "reopen"],
        "verified" or "cancelled" => ["reopen"],
        _ => []
    };

    // ------------------------------------------------------------------ list

    private const string SelectList = """
        SELECT t.id, t.task_no, COALESCE(NULLIF(t.title, ''), LEFT(t.description, 120), t.task_no) AS title,
               t.maintenance_type, t.category, t.source, t.priority, t.status,
               t.building_id, b.name AS building_name, t.location_text,
               t.asset_id, a.name AS asset_name, a.asset_code,
               t.assigned_to, u.full_name AS assignee_name,
               t.team_id, tm.name AS team_name, t.vendor_id, v.name AS vendor_name,
               t.due_date, t.response_due_at, t.responded_at, t.sla_due_at, t.completed_at,
               t.on_hold_since, t.held_minutes, t.created_at, t.updated_at
        FROM maintenance_tasks t
        LEFT JOIN buildings b ON b.id = t.building_id
        LEFT JOIN assets a ON a.id = t.asset_id
        LEFT JOIN users u ON u.id = t.assigned_to
        LEFT JOIN maintenance_teams tm ON tm.id = t.team_id
        LEFT JOIN vendors v ON v.id = t.vendor_id
        """;

    public async Task<PagedResult<WorkOrderListItem>> ListAsync(Guid orgId, WorkOrderQuery query,
        WorkOrderScope scope, CancellationToken ct = default)
    {
        var where = new StringBuilder("t.org_id = @OrgId AND t.deleted_at IS NULL");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        where.Append(ScopeClause(scope, p, "t."));

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            if (query.Status == "active")
                where.Append(" AND t.status NOT IN ('completed','verified','cancelled')");
            else
            {
                var statuses = query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                where.Append(" AND t.status IN @Statuses");
                p.Add("Statuses", statuses);
            }
        }
        AddEquals(where, p, "t.priority", "Priority", query.Priority, Priorities);
        AddEquals(where, p, "t.maintenance_type", "Type", query.Type, Types);
        AddEquals(where, p, "t.source", "Source", query.Source, Sources);
        AddId(where, p, "t.building_id", "BuildingId", query.BuildingId);
        AddId(where, p, "t.asset_id", "AssetId", query.AssetId);
        AddId(where, p, "t.assigned_to", "AssignedTo", query.AssignedTo);
        AddId(where, p, "t.team_id", "TeamId", query.TeamId);
        AddId(where, p, "t.pm_schedule_id", "PmScheduleId", query.PmScheduleId);
        if (query.Mine)
        {
            where.Append(" AND (t.assigned_to = @Me OR t.team_id IN (SELECT tm.team_id FROM maintenance_team_members tm WHERE tm.user_id = @Me))");
            p.Add("Me", scope.UserId);
        }

        var today = await OrgTodayAsync(orgId, ct);
        p.Add("Today", today);
        switch (query.Due)
        {
            case "today":
                where.Append(" AND t.due_date = @Today");
                break;
            case "tomorrow":
                where.Append(" AND t.due_date = (@Today + (1) * INTERVAL '1 day')" + OpenOnly);
                break;
            case "week":
                where.Append(" AND t.due_date BETWEEN @Today AND (@Today + (7) * INTERVAL '1 day')");
                break;
            case "overdue":
                where.Append(OpenOnly + " AND (t.status = 'overdue' OR t.due_date < @Today OR (t.sla_due_at < (NOW() AT TIME ZONE 'UTC') AND t.on_hold_since IS NULL))");
                break;
            case "stale":
                // MNT-04: open work with no update for 3 days.
                where.Append(OpenOnly + " AND t.status NOT IN ('awaiting_approval','on_hold')" +
                             " AND COALESCE((SELECT MAX(mu.created_at) FROM maintenance_updates mu WHERE mu.task_id = t.id), t.created_at)" +
                             " < ((NOW() AT TIME ZONE 'UTC') - (3) * INTERVAL '1 day')");
                break;
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (t.task_no ILIKE @Search OR t.title ILIKE @Search OR t.description ILIKE @Search" +
                         " OR t.location_text ILIKE @Search OR a.name ILIKE @Search OR a.asset_code ILIKE @Search" +
                         " OR t.requester_name ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }

        var order = query.Sort switch
        {
            "due" => "t.due_date IS NULL, t.due_date ASC, t.created_at DESC",
            "due_desc" => "t.due_date DESC, t.created_at DESC",
            "priority" => "array_position(ARRAY['critical','high','medium','low'], t.priority), t.created_at DESC",
            "updated" => "t.updated_at DESC",
            _ => "t.created_at DESC"
        };

        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);

        var from = SelectList[SelectList.IndexOf("FROM", StringComparison.Ordinal)..];
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<WorkOrderListItem>(
            $"{SelectList} WHERE {where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        var now = DateTime.UtcNow;
        foreach (var row in rows) Decorate(row, now);

        return new PagedResult<WorkOrderListItem>
        {
            Items = rows.ToList(),
            Total = (int)total,
            Page = page,
            PageSize = pageSize
        };
    }

    /// <summary>SQL condition limiting rows to the user's scope (empty for "all").</summary>
    public static string ScopeClause(WorkOrderScope scope, Dapper.DynamicParameters p, string prefix)
    {
        if (scope.Unrestricted) return string.Empty;
        p.Add("ScopeUser", scope.UserId);
        return scope.Rule == "own"
            ? $" AND ({prefix}created_by = @ScopeUser OR {prefix}assigned_to = @ScopeUser)"
            : $" AND ({prefix}assigned_to = @ScopeUser OR {prefix}team_id IN " +
              "(SELECT tm.team_id FROM maintenance_team_members tm WHERE tm.user_id = @ScopeUser))";
    }

    /// <summary>True when the work order exists and is inside the user's scope.</summary>
    public async Task<bool> IsVisibleAsync(Guid orgId, Guid id, WorkOrderScope scope, CancellationToken ct = default)
    {
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Id", id);
        var sql = "SELECT COUNT(1) FROM maintenance_tasks t WHERE t.org_id = @OrgId AND t.id = @Id AND t.deleted_at IS NULL"
                  + ScopeClause(scope, p, "t.");
        return await factory.ScalarAsync<long>(sql, p, ct) > 0;
    }

    private const string OpenOnly = " AND t.status NOT IN ('completed','verified','cancelled')";

    /// <summary>Today's date in the organisation's time zone (due dates are local dates).</summary>
    public async Task<DateTime> OrgTodayAsync(Guid orgId, CancellationToken ct = default)
    {
        var zone = await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct);
        return Jobs.Zones.Today(zone, DateTime.UtcNow);
    }

    private static void AddEquals(StringBuilder where, Dapper.DynamicParameters p, string column, string name,
        string? value, string[] allowed)
    {
        if (string.IsNullOrWhiteSpace(value) || !allowed.Contains(value)) return;
        where.Append($" AND {column} = @{name}");
        p.Add(name, value);
    }

    private static void AddId(StringBuilder where, Dapper.DynamicParameters p, string column, string name, Guid? value)
    {
        if (value is not { } id || id == Guid.Empty) return;
        where.Append($" AND {column} = @{name}");
        p.Add(name, id);
    }

    /// <summary>SLA state and overdue flag, computed from the targets and the clock.</summary>
    public static void Decorate(WorkOrderListItem row, DateTime now)
    {
        var closed = Closed.Contains(row.Status);
        // Paused work (on hold while the organisation pauses SLA on hold) is not late on its SLA.
        var paused = !closed && row.Status == "on_hold" && row.OnHoldSince is not null;
        row.Overdue = !closed && (row.Status == "overdue"
                                  || (row.DueDate is { } due && due.Date < now.Date)
                                  || (!paused && row.SlaDueAt is { } sla && sla < now));
        if (row.SlaDueAt is not { } target)
        {
            row.SlaState = "none";
            return;
        }
        if (paused)
        {
            row.SlaState = "paused";
            return;
        }

        if (closed)
        {
            row.SlaState = row.CompletedAt is { } done && done <= target ? "met"
                : row.Status == "cancelled" ? "none" : "breached";
            return;
        }

        if (now > target || (row.RespondedAt is null && row.ResponseDueAt is { } respond && now > respond))
            row.SlaState = "breached";
        else
        {
            var start = row.CreatedAt == default ? now : row.CreatedAt;
            var span = (target - start).TotalMinutes;
            var left = (target - now).TotalMinutes;
            row.SlaState = span > 0 && left / span < 0.25 ? "at_risk" : "on_track";
        }
    }

    /// <summary>MNT-09: the filtered list as CSV (up to 10,000 rows), inside the user's scope.</summary>
    public async Task<byte[]> ExportCsvAsync(Guid orgId, WorkOrderQuery query, WorkOrderScope scope,
        CancellationToken ct = default)
    {
        string[] headers = ["Number", "Title", "Type", "Category", "Source", "Priority", "Status", "SLA", "Building",
            "Location", "Asset", "Asset code", "Assigned to", "Team", "Vendor", "Due date", "Resolve by", "Completed", "Created"];
        var rows = new List<IReadOnlyDictionary<string, object?>>();
        query.PageSize = 100;
        for (query.Page = 1; rows.Count < 10_000; query.Page++)
        {
            var page = await ListAsync(orgId, query, scope, ct);
            foreach (var r in page.Items)
                rows.Add(new Dictionary<string, object?>
                {
                    ["Number"] = r.TaskNo, ["Title"] = r.Title, ["Type"] = r.MaintenanceType, ["Category"] = r.Category,
                    ["Source"] = r.Source, ["Priority"] = r.Priority, ["Status"] = r.Status, ["SLA"] = r.SlaState,
                    ["Building"] = r.BuildingName, ["Location"] = r.LocationText, ["Asset"] = r.AssetName,
                    ["Asset code"] = r.AssetCode, ["Assigned to"] = r.AssigneeName, ["Team"] = r.TeamName,
                    ["Vendor"] = r.VendorName, ["Due date"] = r.DueDate,
                    ["Resolve by"] = r.SlaDueAt?.ToString("yyyy-MM-dd HH:mm 'UTC'"),
                    ["Completed"] = r.CompletedAt?.ToString("yyyy-MM-dd HH:mm 'UTC'"),
                    ["Created"] = r.CreatedAt.ToString("yyyy-MM-dd HH:mm 'UTC'")
                });
            if (page.Page >= page.Pages) break;
        }
        return Utils.Formatting.CsvExport.Build(headers, rows);
    }

    // ---------------------------------------------------------------- detail

    public async Task<ServiceResult<WorkOrderDetail>> GetAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<WorkOrderListItem>(
            $"{SelectList} WHERE t.org_id = @OrgId AND t.id = @Id AND t.deleted_at IS NULL",
            new { OrgId = orgId, Id = id }, ct);
        var task = await tasks.GetAsync(orgId, id, ct);
        if (row is null || task is null)
            return ServiceResult<WorkOrderDetail>.Fail("not_found", "Work order not found.", 404);
        Decorate(row, DateTime.UtcNow);

        var checklistRows = await factory.QueryAsync<WorkOrderChecklistDto>("""
            SELECT c.id, c.sort_order, c.title, c.required, c.done, u.full_name AS done_by_name, c.done_at, c.remark
            FROM work_order_checklist_items c LEFT JOIN users u ON u.id = c.done_by
            WHERE c.org_id = @OrgId AND c.task_id = @Id
            ORDER BY c.sort_order, c.created_at
            """, new { OrgId = orgId, Id = id }, ct);
        var labourRows = await factory.QueryAsync<WorkOrderLabourDto>("""
            SELECT l.id, l.user_id, u.full_name AS user_name, l.started_at, l.ended_at, l.minutes,
                   l.hourly_rate, l.cost, l.note
            FROM work_order_labour l LEFT JOIN users u ON u.id = l.user_id
            WHERE l.org_id = @OrgId AND l.task_id = @Id
            ORDER BY l.started_at
            """, new { OrgId = orgId, Id = id }, ct);
        var timeline = await factory.QueryAsync<WorkOrderTimelineEntry>("""
            SELECT m.id, m.note, m.status_after, m.file_id, m.by_user, u.full_name AS by_name, m.created_at
            FROM maintenance_updates m LEFT JOIN users u ON u.id = m.by_user
            WHERE m.org_id = @OrgId AND m.task_id = @Id
            ORDER BY m.created_at DESC
            """, new { OrgId = orgId, Id = id }, ct);

        return ServiceResult<WorkOrderDetail>.Success(new WorkOrderDetail
        {
            Summary = row,
            Description = task.Description,
            RequesterName = task.RequesterName,
            RequesterEmail = task.RequesterEmail,
            RequesterPhone = task.RequesterPhone,
            StartedAt = task.StartedAt,
            VerifiedAt = task.VerifiedAt,
            Rating = task.Rating,
            OnHoldReason = task.OnHoldReason,
            EstimatedCost = task.EstimatedCost,
            ActualCost = task.ActualCost,
            LabourCost = task.LabourCost,
            PartsCost = task.PartsCost,
            Parts = await inventory.PartsAsync(orgId, id, ct),
            ApprovalRequestId = task.ApprovalRequestId,
            PmScheduleId = task.PmScheduleId,
            Checklist = checklistRows.ToList(),
            Labour = labourRows.ToList(),
            Timeline = timeline.ToList(),
            Actions = ActionsFor(task.Status)
        });
    }

    // ---------------------------------------------------------------- create

    public Task<ServiceResult<WorkOrderDetail>> CreateAsync(Guid orgId, Guid? userId,
        WorkOrderCreateRequest request, CancellationToken ct = default) =>
        CreateCoreAsync(orgId, userId, request, null, null, ct);

    /// <summary>
    /// Creates a work order. With a preventive plan it is a planned job: source
    /// "pm", due on the plan date, and no response/resolution SLA clock (the
    /// due date is the target), so orders raised days early do not breach.
    /// </summary>
    public async Task<ServiceResult<WorkOrderDetail>> CreateCoreAsync(Guid orgId, Guid? userId,
        WorkOrderCreateRequest request, Guid? pmScheduleId, DateTime? pmDueDate, CancellationToken ct = default)
    {
        if (pmScheduleId is not null) request.Source = "pm";
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 200)
            errors["title"] = "Enter a short title (up to 200 characters).";
        if (request.BuildingId == Guid.Empty ||
            await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = request.BuildingId, OrgId = orgId }, ct) == 0)
            errors["buildingId"] = "Choose a building.";
        if (!Priorities.Contains(request.Priority)) errors["priority"] = "Choose a priority.";
        if (!Types.Contains(request.MaintenanceType)) errors["maintenanceType"] = "Choose a work type.";
        if (!Sources.Contains(request.Source)) errors["source"] = "Unknown source.";
        if (request.AssetId is { } assetId && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM assets WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = assetId, OrgId = orgId }, ct) == 0)
            errors["assetId"] = "That asset does not exist.";
        if (request.AssignedTo is { } assignee && !await IsActiveUserAsync(orgId, assignee, ct))
            errors["assignedTo"] = "That person is not an active user.";
        if (errors.Count > 0)
            return ServiceResult<WorkOrderDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        var now = DateTime.UtcNow;
        var policy = pmScheduleId is null ? await PolicyForAsync(orgId, request.Priority, ct) : null;
        var task = new MaintenanceTask
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            CreatedBy = userId,
            TaskNo = await numbering.NextAsync(orgId, "maintenance_tasks", "task_no", "WO", 5, false, ct),
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            BuildingId = request.BuildingId,
            AssetId = request.AssetId,
            LocationText = request.LocationText?.Trim(),
            MaintenanceType = request.MaintenanceType,
            Category = request.Category?.Trim(),
            Priority = request.Priority,
            Source = request.Source,
            AssignedTo = request.AssignedTo,
            TeamId = request.TeamId,
            VendorId = request.VendorId,
            DueDate = request.DueDate?.Date,
            EstimatedCost = request.EstimatedCost,
            RequesterName = request.RequesterName?.Trim(),
            RequesterEmail = request.RequesterEmail?.Trim(),
            RequesterPhone = request.RequesterPhone?.Trim(),
            Status = request.AssignedTo is not null || request.TeamId is not null || request.VendorId is not null
                ? "assigned" : pmScheduleId is null ? "open" : "scheduled",
            SlaPolicyId = policy?.Id,
            ResponseDueAt = policy is null ? null : now.AddMinutes(policy.ResponseMinutes),
            SlaDueAt = policy is null ? null : now.AddMinutes(policy.ResolutionMinutes),
            PmScheduleId = pmScheduleId,
            PmDueDate = pmDueDate?.Date
        };
        if (pmDueDate is { } planned) task.DueDate = planned.Date;
        task.DueDate ??= task.SlaDueAt?.Date;
        await tasks.InsertAsync(task, ct);

        var steps = request.Checklist.Where(t => !string.IsNullOrWhiteSpace(t))
            .Select(t => new ChecklistItemRequest { Title = t })
            .Concat(request.ChecklistItems.Where(i => !string.IsNullOrWhiteSpace(i.Title)))
            .Take(100);
        var order = 0;
        foreach (var step in steps)
            await checklist.InsertAsync(new WorkOrderChecklistItem
            {
                Id = Guid.NewGuid(), OrgId = orgId, TaskId = task.Id, SortOrder = ++order,
                Title = step.Title.Trim(), Required = step.Required
            }, ct);

        await Timeline(orgId, task.Id, userId, pmScheduleId is null
            ? $"Work order created from {task.Source}."
            : $"Created by the preventive plan for {task.DueDate:dd MMM yyyy}.", task.Status, ct);
        if (task.AssignedTo is { } who)
            await notifications.NotifyAsync(orgId, who, "maintenance", "New work order",
                $"{task.TaskNo}: {task.Title}", "maintenance_tasks", task.Id, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "created", "maintenance_tasks", task.Id,
            $"Work order {task.TaskNo} created", ct: ct);

        return await GetAsync(orgId, task.Id, ct);
    }

    private async Task<SlaPolicy?> PolicyForAsync(Guid orgId, string priority, CancellationToken ct) =>
        (await slaPolicies.ListAsync(orgId, new ListQuery { PageSize = 5 }, "priority = @Priority AND active = 1",
            new { Priority = priority }, ct)).Items.FirstOrDefault();

    private async Task<bool> IsActiveUserAsync(Guid orgId, Guid userId, CancellationToken ct) =>
        await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM users WHERE id = @Id AND org_id = @OrgId AND status = 'active'",
            new { Id = userId, OrgId = orgId }, ct) > 0;

    // --------------------------------------------------------------- actions

    public async Task<ServiceResult<WorkOrderDetail>> ActAsync(Guid orgId, Guid id, string action,
        WorkOrderActionRequest request, Guid userId, CancellationToken ct = default)
    {
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task is null) return ServiceResult<WorkOrderDetail>.Fail("not_found", "Work order not found.", 404);
        if (!ActionsFor(task.Status).Contains(action))
            return ServiceResult<WorkOrderDetail>.Fail("invalid_transition",
                $"A work order that is {task.Status.Replace('_', ' ')} cannot be moved with '{action}'.", 409);

        var now = DateTime.UtcNow;
        string summary;
        switch (action)
        {
            case "assign":
                if (request.AssignedTo is null && request.TeamId is null && request.VendorId is null)
                    return Invalid("assignedTo", "Choose a person, team or vendor.");
                if (request.AssignedTo is { } person && !await IsActiveUserAsync(orgId, person, ct))
                    return Invalid("assignedTo", "That person is not an active user.");
                task.AssignedTo = request.AssignedTo ?? task.AssignedTo;
                task.TeamId = request.TeamId ?? task.TeamId;
                task.VendorId = request.VendorId ?? task.VendorId;
                task.DueDate = request.DueDate?.Date ?? task.DueDate;
                if (task.Status is "open" or "scheduled" or "overdue") task.Status = "assigned";
                summary = "Assigned";
                break;
            case "start":
                task.Status = "in_progress";
                task.StartedAt ??= now;
                task.RespondedAt ??= now;
                task.AssignedTo ??= userId;
                summary = "Work started";
                break;
            case "hold":
                if (string.IsNullOrWhiteSpace(request.Reason))
                    return Invalid("reason", "Say why the work is on hold.");
                task.Status = "on_hold";
                task.OnHoldReason = request.Reason.Trim();
                task.RespondedAt ??= now;
                summary = $"On hold: {task.OnHoldReason}";
                if (task.SlaDueAt is not null && await PausesSlaOnHoldAsync(orgId, ct))
                {
                    task.OnHoldSince = now;
                    summary += " (SLA clock paused)";
                }
                break;
            case "resume":
                task.Status = task.StartedAt is null ? "assigned" : "in_progress";
                task.OnHoldReason = null;
                summary = "Resumed";
                if (task.OnHoldSince is { } since)
                {
                    // Time on hold does not count: the resolve-by time moves later by that much.
                    var held = (int)Math.Ceiling(Math.Max(0, (now - since).TotalMinutes));
                    task.SlaDueAt = task.SlaDueAt?.AddMinutes(held);
                    task.HeldMinutes += held;
                    task.OnHoldSince = null;
                    if (held > 0) summary += $"; resolve-by moved {HeldText(held)} later for the time on hold";
                }
                break;
            case "complete":
            {
                var open = await factory.ScalarAsync<long>(
                    "SELECT COUNT(1) FROM work_order_checklist_items WHERE org_id = @OrgId AND task_id = @Id AND required = 1 AND done = 0",
                    new { OrgId = orgId, Id = id }, ct);
                if (open > 0)
                    return ServiceResult<WorkOrderDetail>.Fail("checklist_open",
                        $"Finish the {open} required checklist item(s) first.", 409);

                await StopRunningTimersAsync(orgId, id, now, ct);
                task.LabourCost = await factory.ScalarAsync<decimal>(
                    "SELECT COALESCE(SUM(cost), 0) FROM work_order_labour WHERE org_id = @OrgId AND task_id = @Id",
                    new { OrgId = orgId, Id = id }, ct);
                await inventory.ReleaseReservationsAsync(orgId, id, userId, ct);
                task.PartsCost = await factory.ScalarAsync<decimal>(
                    "SELECT parts_cost FROM maintenance_tasks WHERE org_id = @OrgId AND id = @Id", new { OrgId = orgId, Id = id }, ct);
                // Measured cost (labour + parts) wins over the estimate once anything was booked.
                var measured = task.LabourCost + task.PartsCost;
                var cost = request.ActualCost ?? task.ActualCost ?? (measured > 0 ? measured : task.EstimatedCost ?? 0);

                var evaluation = await approvals.EvaluateAsync(orgId, "maintenance_expense", cost, task.BuildingId, ct);
                if (evaluation.Required && task.ApprovalRequestId is null)
                {
                    var approval = await approvals.CreateAsync(orgId, evaluation.Rule, "maintenance_task", id, userId, cost, ct);
                    task.ApprovalRequestId = approval.Id;
                    task.Status = "awaiting_approval";
                    task.ActualCost = cost;
                    summary = $"Cost ₹{cost:N0} sent for approval";
                    break;
                }

                task.Status = "completed";
                task.CompletedAt = now;
                task.RespondedAt ??= task.StartedAt ?? now;
                task.ActualCost = cost;
                summary = "Completed";
                break;
            }
            case "verify":
                if (request.Rating is { } r && (r < 1 || r > 5))
                    return Invalid("rating", "Rating is 1 to 5.");
                task.Status = "verified";
                task.VerifiedAt = now;
                task.VerifiedBy = userId;
                task.Rating = request.Rating ?? task.Rating;
                summary = request.Rating is { } stars ? $"Verified, rated {stars}/5" : "Verified";
                break;
            case "reopen":
                task.Status = task.AssignedTo is not null || task.TeamId is not null ? "assigned" : "open";
                task.CompletedAt = null;
                task.VerifiedAt = null;
                task.VerifiedBy = null;
                summary = "Reopened";
                break;
            case "cancel":
                task.OnHoldSince = null;
                if (string.IsNullOrWhiteSpace(request.Reason))
                    return Invalid("reason", "Say why the work order is cancelled.");
                task.Status = "cancelled";
                summary = $"Cancelled: {request.Reason.Trim()}";
                await inventory.ReleaseReservationsAsync(orgId, id, userId, ct);
                break;
            default:
                return ServiceResult<WorkOrderDetail>.Fail("unknown_action", "Unknown action.", 400);
        }

        await tasks.UpdateAsync(task, ct);
        if (task.TenantRequestId is { } tenantRequest) await SyncTenantRequestAsync(orgId, tenantRequest, task.Status, ct);
        var note = string.IsNullOrWhiteSpace(request.Note) ? summary : $"{summary}. {request.Note.Trim()}";
        await Timeline(orgId, id, userId, note, task.Status, ct, request.FileId);

        if (action == "assign" && task.AssignedTo is { } assignee && assignee != userId)
            await notifications.NotifyAsync(orgId, assignee, "maintenance", "Work order assigned",
                $"{task.TaskNo}: {task.Title}", "maintenance_tasks", id, ct);
        if (task.Status is "completed" or "awaiting_approval" && task.CreatedBy is { } creator && creator != userId)
            await notifications.NotifyAsync(orgId, creator, "maintenance",
                task.Status == "completed" ? "Work order completed" : "Work order needs cost approval",
                $"{task.TaskNo}: {task.Title}", "maintenance_tasks", id, ct);

        await audit.WriteAsync(orgId, userId, "maintenance", action == "complete" ? "completed" : "updated",
            "maintenance_tasks", id, $"Work order {task.TaskNo}: {summary}", ct: ct);
        return await GetAsync(orgId, id, ct);

        ServiceResult<WorkOrderDetail> Invalid(string field, string message) =>
            ServiceResult<WorkOrderDetail>.Fail("validation", message, 400, new Dictionary<string, string> { [field] = message });
    }

    /// <summary>
    /// The tenant's request follows its work order: done → resolved, cancelled →
    /// closed, being worked on → in progress, reopened → in progress again.
    /// </summary>
    public Task SyncTenantRequestAsync(Guid orgId, Guid requestId, string workOrderStatus, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE tenant_requests SET
              status = CASE WHEN @Status IN ('completed','verified') THEN 'resolved'
                            WHEN @Status = 'cancelled' THEN 'closed'
                            WHEN @Status IN ('open','scheduled') THEN 'open'
                            ELSE 'in_progress' END,
              resolved_at = CASE WHEN @Status IN ('completed','verified','cancelled') THEN COALESCE(resolved_at, (NOW() AT TIME ZONE 'UTC')) ELSE NULL END
            WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL
            """, new { Status = workOrderStatus, Id = requestId, OrgId = orgId }, ct);

    public async Task<ServiceResult<WorkOrderDetail>> CommentAsync(Guid orgId, Guid id, string? note, Guid? fileId,
        Guid userId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(note) && fileId is null)
            return ServiceResult<WorkOrderDetail>.Fail("validation", "Write a note or attach a file.", 400);
        if (!await tasks.ExistsAsync(orgId, id, ct))
            return ServiceResult<WorkOrderDetail>.Fail("not_found", "Work order not found.", 404);
        await Timeline(orgId, id, userId, note?.Trim(), null, ct, fileId);
        // The assignee hears about notes from others (e.g. "please post an update").
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task?.AssignedTo is { } assignee && assignee != userId && !string.IsNullOrWhiteSpace(note))
            await notifications.NotifyAsync(orgId, assignee, "maintenance", $"Update on {task.TaskNo}",
                note.Trim().Length > 200 ? note.Trim()[..200] + "…" : note.Trim(), "maintenance_tasks", id, ct);
        return await GetAsync(orgId, id, ct);
    }

    /// <summary>Adds a file to the timeline on behalf of the system or a public requester (no signed-in user).</summary>
    public Task AttachAsync(Guid orgId, Guid taskId, Guid fileId, string note, Guid? userId = null, CancellationToken ct = default) =>
        Timeline(orgId, taskId, userId, note, null, ct, fileId);

    private Task Timeline(Guid orgId, Guid taskId, Guid? userId, string? note, string? status,
        CancellationToken ct, Guid? fileId = null) =>
        updates.InsertAsync(new MaintenanceUpdate
        {
            Id = Guid.NewGuid(), OrgId = orgId, TaskId = taskId, Note = note, StatusAfter = status,
            FileId = fileId, ByUser = userId
        }, ct);

    // ------------------------------------------------------------- checklist

    public async Task<ServiceResult<WorkOrderDetail>> AddChecklistItemAsync(Guid orgId, Guid id,
        ChecklistItemRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return ServiceResult<WorkOrderDetail>.Fail("validation", "Enter the checklist step.", 400);
        if (!await tasks.ExistsAsync(orgId, id, ct))
            return ServiceResult<WorkOrderDetail>.Fail("not_found", "Work order not found.", 404);
        var next = await factory.ScalarAsync<int>(
            "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM work_order_checklist_items WHERE org_id = @OrgId AND task_id = @Id",
            new { OrgId = orgId, Id = id }, ct);
        await checklist.InsertAsync(new WorkOrderChecklistItem
        {
            Id = Guid.NewGuid(), OrgId = orgId, TaskId = id, SortOrder = next,
            Title = request.Title.Trim(), Required = request.Required
        }, ct);
        return await GetAsync(orgId, id, ct);
    }

    public async Task<ServiceResult<WorkOrderDetail>> ToggleChecklistItemAsync(Guid orgId, Guid id, Guid itemId,
        ChecklistToggleRequest request, Guid userId, CancellationToken ct = default)
    {
        var item = await checklist.GetAsync(orgId, itemId, ct);
        if (item is null || item.TaskId != id)
            return ServiceResult<WorkOrderDetail>.Fail("not_found", "Checklist item not found.", 404);
        item.Done = request.Done;
        item.DoneBy = request.Done ? userId : null;
        item.DoneAt = request.Done ? DateTime.UtcNow : null;
        item.Remark = request.Remark?.Trim();
        await checklist.UpdateAsync(item, ct);
        return await GetAsync(orgId, id, ct);
    }

    public async Task<ServiceResult<WorkOrderDetail>> RemoveChecklistItemAsync(Guid orgId, Guid id, Guid itemId,
        CancellationToken ct = default)
    {
        await factory.ExecuteAsync(
            "DELETE FROM work_order_checklist_items WHERE id = @ItemId AND task_id = @Id AND org_id = @OrgId",
            new { ItemId = itemId, Id = id, OrgId = orgId }, ct);
        return await GetAsync(orgId, id, ct);
    }

    // ---------------------------------------------------------------- labour

    public async Task<ServiceResult<WorkOrderDetail>> AddLabourAsync(Guid orgId, Guid id, LabourRequest request,
        Guid userId, CancellationToken ct = default)
    {
        if (!await tasks.ExistsAsync(orgId, id, ct))
            return ServiceResult<WorkOrderDetail>.Fail("not_found", "Work order not found.", 404);
        var worker = request.UserId ?? userId;
        if (!await IsActiveUserAsync(orgId, worker, ct))
            return ServiceResult<WorkOrderDetail>.Fail("validation", "That person is not an active user.", 400);
        if (request.HourlyRate < 0)
            return ServiceResult<WorkOrderDetail>.Fail("validation", "Hourly rate cannot be negative.", 400);

        DateTime started;
        DateTime? ended;
        if (request.Minutes is { } spent && request.StartedAt is null)
        {
            if (spent <= 0 || spent > 24 * 60)
                return ServiceResult<WorkOrderDetail>.Fail("validation", "Minutes must be between 1 and 1440.", 400);
            ended = request.EndedAt ?? DateTime.UtcNow;
            started = ended.Value.AddMinutes(-spent);
        }
        else
        {
            started = request.StartedAt ?? DateTime.UtcNow;   // no end time: a running timer
            ended = request.EndedAt;
        }
        if (ended is { } e && e < started)
            return ServiceResult<WorkOrderDetail>.Fail("validation", "End time is before start time.", 400);

        var minutes = ended is { } end ? (int)Math.Round((end - started).TotalMinutes) : 0;
        await labour.InsertAsync(new WorkOrderLabour
        {
            Id = Guid.NewGuid(), OrgId = orgId, TaskId = id, UserId = worker, StartedAt = started, EndedAt = ended,
            Minutes = minutes, HourlyRate = request.HourlyRate,
            Cost = Math.Round(minutes / 60m * request.HourlyRate, 2), Note = request.Note?.Trim()
        }, ct);
        await RecalculateLabourAsync(orgId, id, ct);
        return await GetAsync(orgId, id, ct);
    }

    /// <summary>Stops a running timer (no end time) for this entry.</summary>
    public async Task<ServiceResult<WorkOrderDetail>> StopLabourAsync(Guid orgId, Guid id, Guid entryId,
        CancellationToken ct = default)
    {
        var affected = await factory.ExecuteAsync("""
            UPDATE work_order_labour
            SET ended_at = (NOW() AT TIME ZONE 'UTC'),
                minutes = GREATEST(0, ROUND(FLOOR(EXTRACT(EPOCH FROM (((NOW() AT TIME ZONE 'UTC')) - (started_at))))::bigint / 60)),
                cost = ROUND(GREATEST(0, ROUND(FLOOR(EXTRACT(EPOCH FROM (((NOW() AT TIME ZONE 'UTC')) - (started_at))))::bigint / 60)) / 60 * hourly_rate, 2)
            WHERE id = @EntryId AND task_id = @Id AND org_id = @OrgId AND ended_at IS NULL
            """, new { EntryId = entryId, Id = id, OrgId = orgId }, ct);
        if (affected == 0)
            return ServiceResult<WorkOrderDetail>.Fail("not_running", "That timer is not running.", 409);
        await RecalculateLabourAsync(orgId, id, ct);
        return await GetAsync(orgId, id, ct);
    }

    private Task StopRunningTimersAsync(Guid orgId, Guid id, DateTime now, CancellationToken ct) =>
        factory.ExecuteAsync("""
            UPDATE work_order_labour
            SET ended_at = @Now,
                minutes = GREATEST(0, ROUND(FLOOR(EXTRACT(EPOCH FROM ((@Now) - (started_at))))::bigint / 60)),
                cost = ROUND(GREATEST(0, ROUND(FLOOR(EXTRACT(EPOCH FROM ((@Now) - (started_at))))::bigint / 60)) / 60 * hourly_rate, 2)
            WHERE task_id = @Id AND org_id = @OrgId AND ended_at IS NULL
            """, new { Now = now, Id = id, OrgId = orgId }, ct);

    private Task RecalculateLabourAsync(Guid orgId, Guid id, CancellationToken ct) =>
        factory.ExecuteAsync("""
            UPDATE maintenance_tasks
            SET labour_cost = (SELECT COALESCE(SUM(cost), 0) FROM work_order_labour WHERE org_id = @OrgId AND task_id = @Id)
            WHERE id = @Id AND org_id = @OrgId
            """, new { OrgId = orgId, Id = id }, ct);

    // ------------------------------------------------------------------ KPIs

    public async Task<WorkOrderKpis> KpisAsync(Guid orgId, Guid? buildingId, WorkOrderScope scope,
        CancellationToken ct = default)
    {
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("BuildingId", buildingId);
        p.Add("Today", await OrgTodayAsync(orgId, ct));
        var sql = KpiSql + ScopeClause(scope, p, string.Empty);
        return await factory.QuerySingleAsync<WorkOrderKpis>(sql, p, ct) ?? new WorkOrderKpis();
    }

    private const string KpiSql = """
            SELECT
              COALESCE(SUM((status NOT IN ('completed','verified','cancelled'))::int), 0) AS Active,
              COALESCE(SUM((status NOT IN ('completed','verified','cancelled') AND assigned_to IS NULL
                           AND team_id IS NULL AND vendor_id IS NULL)::int), 0) AS Unassigned,
              COALESCE(SUM((status NOT IN ('completed','verified','cancelled')
                           AND (status = 'overdue' OR due_date < @Today OR (sla_due_at < (NOW() AT TIME ZONE 'UTC') AND on_hold_since IS NULL)))::int), 0) AS Overdue,
              COALESCE(SUM((status NOT IN ('completed','verified','cancelled') AND due_date = @Today)::int), 0) AS DueToday,
              COALESCE(SUM((status = 'in_progress')::int), 0) AS InProgress,
              COALESCE(SUM((status = 'on_hold')::int), 0) AS OnHold,
              COALESCE(SUM((status = 'awaiting_approval')::int), 0) AS AwaitingApproval,
              COALESCE(SUM((status IN ('completed','verified') AND completed_at >= date_trunc('month', (@Today))::date)::int), 0) AS CompletedThisMonth,
              CAST(AVG(CASE WHEN status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 day'
                       THEN FLOOR(EXTRACT(EPOCH FROM ((completed_at) - (created_at))) / 60)::bigint / 60.0 END) AS DOUBLE) AS MttrHours,
              CAST(100.0 * SUM((status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 day'
                          AND sla_due_at IS NOT NULL AND completed_at <= sla_due_at)::int)
                    / NULLIF(SUM((status IN ('completed','verified') AND completed_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 day'
                          AND sla_due_at IS NOT NULL)::int), 0) AS DOUBLE) AS SlaMetPercent,
              CAST(100.0 * SUM((maintenance_type = 'preventive' AND status <> 'cancelled'
                          AND due_date BETWEEN @Today - INTERVAL '30 day' AND @Today
                          AND status IN ('completed','verified') AND (completed_at)::date <= due_date)::int)
                    / NULLIF(SUM((maintenance_type = 'preventive' AND status <> 'cancelled'
                          AND due_date BETWEEN @Today - INTERVAL '30 day' AND @Today)::int), 0) AS DOUBLE) AS PmCompliancePercent,
              COALESCE(SUM(CASE WHEN completed_at >= date_trunc('month', (@Today))::date
                                THEN COALESCE(actual_cost, 0) END), 0) AS CostThisMonth
            FROM maintenance_tasks
            WHERE org_id = @OrgId AND deleted_at IS NULL
              AND (@BuildingId IS NULL OR building_id = @BuildingId)
        """;

    // --------------------------------------------------------------- options

    public async Task<WorkOrderOptions> OptionsAsync(Guid orgId, CancellationToken ct = default)
    {
        var p = new { OrgId = orgId };
        return new WorkOrderOptions
        {
            Buildings = (await factory.QueryAsync<OptionItem>(
                "SELECT id, name, city AS detail FROM buildings WHERE org_id = @OrgId AND deleted_at IS NULL AND archived_at IS NULL ORDER BY name",
                p, ct)).ToList(),
            Assets = (await factory.QueryAsync<OptionItem>(
                "SELECT id, name, asset_code AS detail, building_id AS parent_id FROM assets WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name LIMIT 2000",
                p, ct)).ToList(),
            People = (await factory.QueryAsync<OptionItem>(
                "SELECT id, full_name AS name, COALESCE(title, email) AS detail FROM users WHERE org_id = @OrgId AND status = 'active' ORDER BY full_name",
                p, ct)).ToList(),
            Teams = (await factory.QueryAsync<OptionItem>(
                "SELECT id, name, description AS detail FROM maintenance_teams WHERE org_id = @OrgId AND active = 1 ORDER BY name",
                p, ct)).ToList(),
            Vendors = (await factory.QueryAsync<OptionItem>(
                "SELECT id, name, service_type AS detail FROM vendors WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'active' ORDER BY name",
                p, ct)).ToList()
        };
    }

    // ------------------------------------------------- teams and SLA (admin)

    public async Task<IReadOnlyList<TeamDto>> TeamsAsync(Guid orgId, CancellationToken ct = default)
    {
        var all = (await teams.ListAsync(orgId, new ListQuery { PageSize = 50 }, ct: ct)).Items;
        var memberRows = await factory.QueryAsync<(Guid TeamId, Guid UserId, string FullName, bool IsLead)>("""
            SELECT m.team_id, m.user_id, u.full_name, m.is_lead
            FROM maintenance_team_members m JOIN users u ON u.id = m.user_id
            WHERE m.org_id = @OrgId ORDER BY u.full_name
            """, new { OrgId = orgId }, ct);
        return all.OrderBy(t => t.Name).Select(t => new TeamDto
        {
            Id = t.Id, Name = t.Name, Description = t.Description, Active = t.Active,
            Members = memberRows.Where(m => m.TeamId == t.Id)
                .Select(m => new OptionItem { Id = m.UserId, Name = m.FullName }).ToList(),
            LeadId = memberRows.Where(m => m.TeamId == t.Id && m.IsLead).Select(m => (Guid?)m.UserId).FirstOrDefault()
        }).ToList();
    }

    public async Task<ServiceResult<TeamDto>> SaveTeamAsync(Guid orgId, Guid? id, TeamRequest request, Guid userId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return ServiceResult<TeamDto>.Fail("validation", "Enter a team name.", 400);
        var duplicate = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM maintenance_teams WHERE org_id = @OrgId AND name = @Name AND (@Id IS NULL OR id <> @Id)",
            new { OrgId = orgId, Name = request.Name.Trim(), Id = id }, ct);
        if (duplicate > 0) return ServiceResult<TeamDto>.Fail("duplicate", "A team with this name exists.", 409);

        MaintenanceTeam team;
        if (id is { } existingId)
        {
            team = await teams.GetAsync(orgId, existingId, ct)
                   ?? throw new InvalidOperationException("missing");
            team.Name = request.Name.Trim();
            team.Description = request.Description?.Trim();
            team.Active = request.Active;
            await teams.UpdateAsync(team, ct);
        }
        else
        {
            team = await teams.InsertAsync(new MaintenanceTeam
            {
                Id = Guid.NewGuid(), OrgId = orgId, Name = request.Name.Trim(),
                Description = request.Description?.Trim(), Active = request.Active
            }, ct);
        }

        await factory.ExecuteAsync("DELETE FROM maintenance_team_members WHERE org_id = @OrgId AND team_id = @Id",
            new { OrgId = orgId, team.Id }, ct);
        foreach (var member in request.Members.Distinct())
        {
            if (!await IsActiveUserAsync(orgId, member, ct)) continue;
            await members.InsertAsync(new MaintenanceTeamMember
            {
                Id = Guid.NewGuid(), OrgId = orgId, TeamId = team.Id, UserId = member, IsLead = member == request.LeadId
            }, ct);
        }
        await audit.WriteAsync(orgId, userId, "settings", id is null ? "created" : "updated", "maintenance_teams",
            team.Id, $"Team {team.Name} saved", ct: ct);
        return ServiceResult<TeamDto>.Success((await TeamsAsync(orgId, ct)).First(t => t.Id == team.Id));
    }

    public async Task<ServiceResult<TeamDto>> UpdateTeamAsync(Guid orgId, Guid id, TeamRequest request, Guid userId,
        CancellationToken ct = default) =>
        await teams.ExistsAsync(orgId, id, ct)
            ? await SaveTeamAsync(orgId, id, request, userId, ct)
            : ServiceResult<TeamDto>.Fail("not_found", "Team not found.", 404);

    // ------------------------------------------------------ settings (V056)

    /// <summary>Owner question 7: pause the SLA clock while on hold. On unless the organisation turned it off.</summary>
    public async Task<bool> PausesSlaOnHoldAsync(Guid orgId, CancellationToken ct = default) =>
        await factory.ScalarAsync<bool?>("SELECT pause_sla_on_hold FROM maintenance_settings WHERE org_id = @OrgId",
            new { OrgId = orgId }, ct) ?? true;

    public async Task<MaintenanceSettingsDto> SettingsAsync(Guid orgId, CancellationToken ct = default) =>
        new() { PauseSlaOnHold = await PausesSlaOnHoldAsync(orgId, ct) };

    /// <summary>
    /// Saves the setting. Work already on hold keeps the rule it was put on hold
    /// under; the new rule applies from the next hold.
    /// </summary>
    public async Task<MaintenanceSettingsDto> SaveSettingsAsync(Guid orgId, MaintenanceSettingsDto request, Guid userId,
        CancellationToken ct = default)
    {
        var before = await PausesSlaOnHoldAsync(orgId, ct);
        await factory.ExecuteAsync("""
            INSERT INTO maintenance_settings (org_id, pause_sla_on_hold, updated_by) VALUES (@OrgId, @Pause, @UserId)
            ON CONFLICT (org_id) DO UPDATE SET pause_sla_on_hold = EXCLUDED.pause_sla_on_hold, updated_by = EXCLUDED.updated_by
            """, new { OrgId = orgId, Pause = request.PauseSlaOnHold, UserId = userId }, ct);
        if (before != request.PauseSlaOnHold)
            await audit.WriteAsync(orgId, userId, "maintenance", "updated", "maintenance_settings", null,
                request.PauseSlaOnHold ? "The SLA clock now pauses while work is on hold" : "The SLA clock now keeps running while work is on hold", ct: ct);
        return await SettingsAsync(orgId, ct);
    }

    /// <summary>"45 min", "3 h 10 min", "2 days 4 h".</summary>
    public static string HeldText(int minutes)
    {
        if (minutes < 60) return $"{minutes} min";
        if (minutes < 24 * 60) return minutes % 60 == 0 ? $"{minutes / 60} h" : $"{minutes / 60} h {minutes % 60} min";
        var days = minutes / (24 * 60);
        var hours = minutes % (24 * 60) / 60;
        return hours == 0 ? $"{days} day{(days == 1 ? "" : "s")}" : $"{days} day{(days == 1 ? "" : "s")} {hours} h";
    }

    public async Task<IReadOnlyList<SlaPolicy>> SlaPoliciesAsync(Guid orgId, CancellationToken ct = default) =>
        (await slaPolicies.ListAsync(orgId, new ListQuery { PageSize = 50 }, ct: ct)).Items
        .OrderBy(s => Array.IndexOf(Priorities, s.Priority) * -1).ThenBy(s => s.Name).ToList();

    public async Task<ServiceResult<SlaPolicy>> SaveSlaPolicyAsync(Guid orgId, Guid? id, SlaPolicyRequest request,
        Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Name)) errors["name"] = "Enter a name.";
        if (!Priorities.Contains(request.Priority)) errors["priority"] = "Choose a priority.";
        if (request.ResponseMinutes <= 0) errors["responseMinutes"] = "Response time must be more than zero.";
        if (request.ResolutionMinutes < request.ResponseMinutes)
            errors["resolutionMinutes"] = "Resolution time cannot be shorter than response time.";
        if (errors.Count > 0)
            return ServiceResult<SlaPolicy>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        SlaPolicy policy;
        if (id is { } existingId)
        {
            var found = await slaPolicies.GetAsync(orgId, existingId, ct);
            if (found is null) return ServiceResult<SlaPolicy>.Fail("not_found", "SLA policy not found.", 404);
            policy = found;
        }
        else policy = new SlaPolicy { Id = Guid.NewGuid(), OrgId = orgId };

        policy.Name = request.Name.Trim();
        policy.Priority = request.Priority;
        policy.ResponseMinutes = request.ResponseMinutes;
        policy.ResolutionMinutes = request.ResolutionMinutes;
        policy.Active = request.Active;

        // One active policy per priority: turning this one on turns the others off.
        if (policy.Active)
            await factory.ExecuteAsync(
                "UPDATE sla_policies SET active = 0 WHERE org_id = @OrgId AND priority = @Priority AND id <> @Id",
                new { OrgId = orgId, policy.Priority, policy.Id }, ct);

        if (id is null) await slaPolicies.InsertAsync(policy, ct);
        else await slaPolicies.UpdateAsync(policy, ct);
        await audit.WriteAsync(orgId, userId, "settings", id is null ? "created" : "updated", "sla_policies",
            policy.Id, $"SLA policy {policy.Name} saved", ct: ct);
        return ServiceResult<SlaPolicy>.Success(policy);
    }
}
