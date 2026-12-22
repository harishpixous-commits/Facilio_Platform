using System.Text;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Npgsql;

namespace Facilio.BAL.Services;

/// <summary>
/// Inspections: templates (checklists), inspections built from them, and the
/// result of every item. Items start as pending; an inspection can only be
/// completed once every required item was checked, and every failed item
/// raises a work order (source "inspection") linked back to the finding.
/// </summary>
public sealed class InspectionService(
    CrudRepository<InspectionTemplate> templates,
    CrudRepository<InspectionTemplateItem> templateItems,
    CrudRepository<InspectionRun> runs,
    CrudRepository<InspectionFinding> findings,
    WorkOrderService workOrders,
    NotificationService notifications,
    FileService files,
    AuditService audit,
    DbConnectionFactory factory)
{
    private static readonly string[] Results = ["pending", "pass", "fail", "na"];
    private const string Closed = "('completed','verified','cancelled')";

    // ------------------------------------------------------------ templates

    private const string SelectTemplate = """
        SELECT t.id, t.name, t.description, t.building_id, b.name AS building_name,
               t.asset_id, a.name AS asset_name, t.location_text, t.category, t.active, t.created_at,
               t.repeat_unit, t.repeat_every, t.repeat_start, t.repeat_end, t.repeat_time, t.lead_days,
               t.default_inspector_id, ui.full_name AS default_inspector_name, t.next_due,
               (SELECT COUNT(1) FROM inspection_template_items i WHERE i.template_id = t.id) AS item_count
        FROM inspection_templates t
        LEFT JOIN buildings b ON b.id = t.building_id
        LEFT JOIN assets a ON a.id = t.asset_id
        LEFT JOIN users ui ON ui.id = t.default_inspector_id
        """;

    public async Task<PagedResult<InspectionTemplateDto>> ListTemplatesAsync(Guid orgId, InspectionTemplateQuery query,
        CancellationToken ct = default)
    {
        var where = new StringBuilder("t.org_id = @OrgId AND t.deleted_at IS NULL");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (t.name ILIKE @Search OR t.description ILIKE @Search OR t.category ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        if (query.BuildingId is { } b && b != Guid.Empty) { where.Append(" AND (t.building_id = @BuildingId OR t.building_id IS NULL)"); p.Add("BuildingId", b); }
        if (query.AssetId is { } a && a != Guid.Empty) { where.Append(" AND t.asset_id = @AssetId"); p.Add("AssetId", a); }
        if (query.Active is { } active) { where.Append(" AND t.active = @Active"); p.Add("Active", active); }
        var (page, pageSize) = Paging(query.Page, query.PageSize, p);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM inspection_templates t WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<InspectionTemplateDto>($"{SelectTemplate} WHERE {where} ORDER BY t.active DESC, t.name LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<InspectionTemplateDto> { Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize };
    }

    public async Task<ServiceResult<InspectionTemplateDto>> GetTemplateAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var dto = await factory.QuerySingleAsync<InspectionTemplateDto>(
            $"{SelectTemplate} WHERE t.org_id = @OrgId AND t.id = @Id AND t.deleted_at IS NULL", new { OrgId = orgId, Id = id }, ct);
        return dto is null
            ? ServiceResult<InspectionTemplateDto>.Fail("not_found", "Template not found.", 404)
            : ServiceResult<InspectionTemplateDto>.Success(dto);
    }

    public async Task<IReadOnlyList<InspectionTemplateItemDto>> TemplateItemsAsync(Guid orgId, Guid templateId, CancellationToken ct = default) =>
        (await factory.QueryAsync<InspectionTemplateItemDto>(
            "SELECT id, sort_order, title, required, expected_result FROM inspection_template_items WHERE org_id = @OrgId AND template_id = @TemplateId ORDER BY sort_order, created_at",
            new { OrgId = orgId, TemplateId = templateId }, ct)).ToList();

    public async Task<ServiceResult<InspectionTemplateDto>> SaveTemplateAsync(Guid orgId, Guid? id,
        InspectionTemplateRequest request, Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 120)
            errors["name"] = "Enter a template name (up to 120 characters).";
        var steps = request.Items.Where(i => !string.IsNullOrWhiteSpace(i.Title)).ToList();
        if (steps.Count == 0) errors["items"] = "Add at least one item to check.";
        else if (steps.Count > 200) errors["items"] = "Up to 200 items.";
        else if (steps.Any(s => s.Title.Trim().Length > 240)) errors["items"] = "Keep each item under 240 characters.";
        if (await RefErrorAsync(orgId, request.BuildingId, request.AssetId, null, ct) is { } refError) errors[refError.Field] = refError.Message;
        var repeats = !string.IsNullOrWhiteSpace(request.RepeatUnit);
        if (repeats) await RepeatErrorsAsync(orgId, request, errors, ct);
        if (errors.Count > 0)
            return ServiceResult<InspectionTemplateDto>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        InspectionTemplate template;
        if (id is { } existingId)
        {
            var found = await templates.GetAsync(orgId, existingId, ct);
            if (found is null) return ServiceResult<InspectionTemplateDto>.Fail("not_found", "Template not found.", 404);
            template = found;
        }
        else template = new InspectionTemplate { Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId };

        template.Name = request.Name.Trim();
        template.Description = Clean(request.Description, 400);
        template.BuildingId = request.BuildingId;
        template.AssetId = request.AssetId;
        template.LocationText = Clean(request.LocationText, 120);
        template.Category = Clean(request.Category, 40);
        template.Active = request.Active;
        template.RepeatUnit = repeats ? request.RepeatUnit!.Trim().ToLowerInvariant() : null;
        template.RepeatEvery = repeats ? request.RepeatEvery : null;
        template.RepeatStart = repeats ? request.RepeatStart!.Value.Date : null;
        template.RepeatEnd = repeats ? request.RepeatEnd?.Date : null;
        template.RepeatTime = repeats ? (string.IsNullOrWhiteSpace(request.RepeatTime) ? "09:00" : request.RepeatTime.Trim()) : null;
        template.LeadDays = repeats ? request.LeadDays : 0;
        template.DefaultInspectorId = repeats ? request.DefaultInspectorId : null;
        template.NextDue = await NextDueAsync(orgId, template, ct);
        if (id is null) await templates.InsertAsync(template, ct);
        else await templates.UpdateAsync(template, ct);

        // Items are replaced; inspections already created keep their own copy.
        await factory.ExecuteAsync("DELETE FROM inspection_template_items WHERE org_id = @OrgId AND template_id = @Id", new { OrgId = orgId, Id = template.Id }, ct);
        var order = 0;
        foreach (var step in steps)
            await templateItems.InsertAsync(new InspectionTemplateItem
            {
                Id = Guid.NewGuid(), OrgId = orgId, TemplateId = template.Id, SortOrder = ++order,
                Title = step.Title.Trim(), Required = step.Required, ExpectedResult = Clean(step.ExpectedResult, 120)
            }, ct);

        await audit.WriteAsync(orgId, userId, "inspections", id is null ? "created" : "updated", "inspection_templates", template.Id,
            $"Inspection template {template.Name} saved", ct: ct);
        return await GetTemplateAsync(orgId, template.Id, ct);
    }

    public async Task<ServiceResult<bool>> DeleteTemplateAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        if (!await templates.SoftDeleteAsync(orgId, id, ct)) return ServiceResult<bool>.Fail("not_found", "Template not found.", 404);
        await audit.WriteAsync(orgId, userId, "inspections", "deleted", "inspection_templates", id, "Inspection template deleted", ct: ct);
        return ServiceResult<bool>.Success(true);
    }

    // --------------------------------------------------------------- runs

    private const string SelectRun = """
        SELECT r.id, r.title, r.template_id, t.name AS template_name, r.building_id, b.name AS building_name,
               r.asset_id, a.name AS asset_name, r.location_text, r.status, r.scheduled_for, r.started_at,
               r.completed_at, r.inspector_id, u.full_name AS inspector_name, r.findings_total, r.pass_count,
               r.fail_count,
               (SELECT COUNT(1) FROM inspection_findings f WHERE f.run_id = r.id AND f.result = 'pending') AS pending_count,
               (r.status IN ('scheduled','in_progress') AND (r.scheduled_for)::date < @Today) AS overdue,
               r.created_at
        FROM inspection_runs r
        LEFT JOIN inspection_templates t ON t.id = r.template_id
        LEFT JOIN buildings b ON b.id = r.building_id
        LEFT JOIN assets a ON a.id = r.asset_id
        LEFT JOIN users u ON u.id = r.inspector_id
        """;

    /// <summary>Scope "assigned" or "own": a technician sees only inspections given to them.</summary>
    private static string ScopeClause(WorkOrderScope? scope, DynamicParameters p)
    {
        if (scope is null || scope.Rule == "all") return string.Empty;
        p.Add("ScopeUser", scope.UserId);
        return " AND (r.inspector_id = @ScopeUser OR (r.inspector_id IS NULL AND r.created_by = @ScopeUser))";
    }

    public async Task<PagedResult<InspectionRunListItem>> ListRunsAsync(Guid orgId, InspectionRunQuery query, WorkOrderScope? scope = null,
        CancellationToken ct = default)
    {
        var where = new StringBuilder("r.org_id = @OrgId");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Today", await workOrders.OrgTodayAsync(orgId, ct));
        where.Append(ScopeClause(scope, p));
        if (query.Status == "overdue") where.Append(" AND r.status IN ('scheduled','in_progress') AND (r.scheduled_for)::date < @Today");
        else if (!string.IsNullOrWhiteSpace(query.Status))
        {
            where.Append(" AND r.status IN @Statuses");
            p.Add("Statuses", query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        }
        if (query.BuildingId is { } b && b != Guid.Empty) { where.Append(" AND r.building_id = @BuildingId"); p.Add("BuildingId", b); }
        if (query.AssetId is { } a && a != Guid.Empty) { where.Append(" AND r.asset_id = @AssetId"); p.Add("AssetId", a); }
        if (query.TemplateId is { } tm && tm != Guid.Empty) { where.Append(" AND r.template_id = @TemplateId"); p.Add("TemplateId", tm); }
        if (query.InspectorId is { } ins && ins != Guid.Empty) { where.Append(" AND r.inspector_id = @InspectorId"); p.Add("InspectorId", ins); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (r.title ILIKE @Search OR r.location_text ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        var (page, pageSize) = Paging(query.Page, query.PageSize, p);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM inspection_runs r WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<InspectionRunListItem>(
            $"{SelectRun} WHERE {where} ORDER BY array_position(ARRAY['in_progress','scheduled','completed','cancelled'], r.status), COALESCE(r.scheduled_for, r.created_at) LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<InspectionRunListItem> { Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize };
    }

    public async Task<bool> IsVisibleAsync(Guid orgId, Guid id, WorkOrderScope? scope, CancellationToken ct = default)
    {
        var p = new DynamicParameters();
        p.Add("OrgId", orgId); p.Add("Id", id);
        return await factory.ScalarAsync<long>($"SELECT COUNT(1) FROM inspection_runs r WHERE r.org_id = @OrgId AND r.id = @Id{ScopeClause(scope, p)}", p, ct) > 0;
    }

    public async Task<ServiceResult<InspectionRunDetail>> GetRunAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<InspectionRunListItem>($"{SelectRun} WHERE r.org_id = @OrgId AND r.id = @Id",
            new { OrgId = orgId, Id = id, Today = await workOrders.OrgTodayAsync(orgId, ct) }, ct);
        if (row is null) return ServiceResult<InspectionRunDetail>.Fail("not_found", "Inspection not found.", 404);
        var notes = await factory.ScalarAsync<string>("SELECT notes FROM inspection_runs WHERE id = @Id", new { Id = id }, ct);
        var rows = (await factory.QueryAsync<InspectionFindingDto>("""
            SELECT f.id, f.item_id, f.item_title, f.required, f.sort_order, f.result, f.remark, f.photo_file_id, f.work_order_id,
                   w.task_no AS work_order_no, w.status AS work_order_status, f.checked_at, f.created_at
            FROM inspection_findings f
            LEFT JOIN maintenance_tasks w ON w.id = f.work_order_id
            WHERE f.org_id = @OrgId AND f.run_id = @Id
            ORDER BY f.sort_order, f.created_at
            """, new { OrgId = orgId, Id = id }, ct)).ToList();
        foreach (var f in rows) if (f.PhotoFileId is { } photo) f.PhotoUrl = files.SignedUrl(orgId, photo);

        string[] actions = row.Status switch
        {
            "scheduled" => ["start", "record", "complete", "cancel"],
            "in_progress" => ["record", "complete", "cancel"],
            "completed" or "cancelled" => ["reopen"],
            _ => []
        };
        return ServiceResult<InspectionRunDetail>.Success(new InspectionRunDetail { Summary = row, Notes = notes, Findings = rows, Actions = actions });
    }

    public async Task<ServiceResult<InspectionRunDetail>> CreateRunAsync(Guid orgId, Guid? userId, InspectionRunCreateRequest request,
        CancellationToken ct = default) => await CreateRunAsync(orgId, userId, request, null, ct);

    private async Task<ServiceResult<InspectionRunDetail>> CreateRunAsync(Guid orgId, Guid? userId, InspectionRunCreateRequest request,
        DateTime? occurrenceDate, CancellationToken ct)
    {
        var errors = new Dictionary<string, string>();
        InspectionTemplate? template = null;
        if (request.TemplateId is { } templateId)
        {
            template = await templates.GetAsync(orgId, templateId, ct);
            if (template is null || !template.Active) errors["templateId"] = "Choose an active template.";
        }
        var title = string.IsNullOrWhiteSpace(request.Title) ? template?.Name : request.Title.Trim();
        if (string.IsNullOrWhiteSpace(title) || title.Length > 200) errors["title"] = "Enter a title (up to 200 characters).";

        // The building is where work orders for failed items go: take it from the asset or template when not given.
        var assetId = request.AssetId ?? template?.AssetId;
        var buildingId = request.BuildingId ?? template?.BuildingId;
        if (buildingId is null && assetId is { } asset)
            buildingId = await factory.ScalarAsync<Guid?>("SELECT building_id FROM assets WHERE id = @Id AND org_id = @OrgId", new { Id = asset, OrgId = orgId }, ct);
        if (buildingId is null) errors["buildingId"] = "Choose the building (work orders for failed items go there).";
        if (await RefErrorAsync(orgId, buildingId, assetId, request.InspectorId, ct) is { } refError) errors[refError.Field] = refError.Message;
        var extra = request.Findings.Where(f => !string.IsNullOrWhiteSpace(f.ItemTitle)).ToList();
        if (template is null && extra.Count == 0) errors["findings"] = "Choose a template or add the items to check.";
        if (errors.Count > 0)
            return ServiceResult<InspectionRunDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        var run = new InspectionRun
        {
            Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId, TemplateId = template?.Id, Title = title!,
            BuildingId = buildingId, AssetId = assetId, LocationText = Clean(request.LocationText, 120) ?? template?.LocationText,
            Status = "scheduled", ScheduledFor = request.ScheduledFor, OccurrenceDate = occurrenceDate?.Date,
            InspectorId = request.InspectorId, Notes = Clean(request.Notes, 4000)
        };
        await runs.InsertAsync(run, ct);

        var order = 0;
        if (template is not null)
            foreach (var item in await TemplateItemsAsync(orgId, template.Id, ct))
                await findings.InsertAsync(new InspectionFinding
                {
                    Id = Guid.NewGuid(), OrgId = orgId, RunId = run.Id, CreatedBy = userId, ItemId = item.Id, ItemTitle = item.Title,
                    Required = item.Required, SortOrder = ++order, Result = "pending"
                }, ct);
        foreach (var f in extra.Take(200))
            await findings.InsertAsync(new InspectionFinding
            {
                Id = Guid.NewGuid(), OrgId = orgId, RunId = run.Id, CreatedBy = userId, ItemTitle = f.ItemTitle.Trim()[..Math.Min(240, f.ItemTitle.Trim().Length)],
                Required = true, SortOrder = ++order, Result = "pending"
            }, ct);
        await RecalcAsync(orgId, run.Id, ct);

        if (run.InspectorId is { } inspector && inspector != userId)
            await notifications.NotifyAsync(orgId, inspector, "maintenance", "Inspection assigned to you",
                $"{run.Title}{(run.ScheduledFor is { } when ? $", due {when:dd MMM yyyy}" : "")}.", "inspection_runs", run.Id, ct);
        await audit.WriteAsync(orgId, userId, "inspections", "created", "inspection_runs", run.Id, $"Inspection {run.Title} created", ct: ct);
        return await GetRunAsync(orgId, run.Id, ct);
    }

    /// <summary>Saves results while inspecting. A scheduled inspection starts on the first result.</summary>
    public async Task<ServiceResult<InspectionRunDetail>> SaveFindingsAsync(Guid orgId, Guid id, InspectionFindingsSaveRequest request, Guid userId,
        CancellationToken ct = default)
    {
        var run = await runs.GetAsync(orgId, id, ct);
        if (run is null) return ServiceResult<InspectionRunDetail>.Fail("not_found", "Inspection not found.", 404);
        if (run.Status is not ("scheduled" or "in_progress"))
            return ServiceResult<InspectionRunDetail>.Fail("invalid_transition", "Reopen the inspection to change its results.", 409);
        var existing = (await factory.QueryAsync<InspectionFinding>(
            "SELECT * FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id", new { OrgId = orgId, Id = id }, ct)).ToDictionary(f => f.Id);

        foreach (var change in request.Findings)
        {
            if (!Results.Contains(change.Result))
                return ServiceResult<InspectionRunDetail>.Fail("validation", "A result must be pass, fail, not applicable or pending.", 400);
            if (change.PhotoFileId is { } photo && await files.OrgOfAsync(photo, ct) != orgId)
                return ServiceResult<InspectionRunDetail>.Fail("validation", "Upload the photo again.", 400);
            if (change.Id is { } findingId)
            {
                if (!existing.TryGetValue(findingId, out var finding))
                    return ServiceResult<InspectionRunDetail>.Fail("validation", "An item does not belong to this inspection.", 400);
                if (finding.WorkOrderId is not null && change.Result != "fail")
                    return ServiceResult<InspectionRunDetail>.Fail("validation", $"\"{finding.ItemTitle}\" already has a work order; it stays failed.", 409);
                await factory.ExecuteAsync("""
                    UPDATE inspection_findings SET result = @Result, remark = @Remark, photo_file_id = @Photo,
                           checked_at = CASE WHEN @Result = 'pending' THEN NULL ELSE COALESCE(CASE WHEN result = @Result THEN checked_at ELSE NULL END, (NOW() AT TIME ZONE 'UTC')) END
                    WHERE id = @Id
                    """, new { change.Result, Remark = Clean(change.Remark, 400), Photo = change.PhotoFileId, Id = findingId }, ct);
            }
            else if (!string.IsNullOrWhiteSpace(change.ItemTitle))
            {
                var order = existing.Count == 0 ? 0 : existing.Values.Max(f => f.SortOrder);
                var added = new InspectionFinding
                {
                    Id = Guid.NewGuid(), OrgId = orgId, RunId = id, CreatedBy = userId, ItemTitle = change.ItemTitle.Trim()[..Math.Min(240, change.ItemTitle.Trim().Length)],
                    Required = false, SortOrder = order + 1, Result = change.Result, Remark = Clean(change.Remark, 400), PhotoFileId = change.PhotoFileId,
                    CheckedAt = change.Result == "pending" ? null : DateTime.UtcNow
                };
                await findings.InsertAsync(added, ct);
                existing[added.Id] = added;
            }
        }
        if (run.Status == "scheduled")
        {
            run.Status = "in_progress";
            run.StartedAt = DateTime.UtcNow;
            run.InspectorId ??= userId;
            await runs.UpdateAsync(run, ct);
        }
        await RecalcAsync(orgId, id, ct);
        return await GetRunAsync(orgId, id, ct);
    }

    public async Task<ServiceResult<InspectionRunDetail>> ActAsync(Guid orgId, Guid id, string action, InspectionRunActionRequest request,
        Guid userId, CancellationToken ct = default)
    {
        var run = await runs.GetAsync(orgId, id, ct);
        if (run is null) return ServiceResult<InspectionRunDetail>.Fail("not_found", "Inspection not found.", 404);
        if (request.InspectorId is { } newInspector && await RefErrorAsync(orgId, null, null, newInspector, ct) is { } refError)
            return ServiceResult<InspectionRunDetail>.Fail("validation", refError.Message, 400);
        var now = DateTime.UtcNow;
        var raised = 0;

        switch (action)
        {
            case "start":
                if (run.Status != "scheduled") return Transition("Only scheduled inspections can start.");
                run.Status = "in_progress";
                run.StartedAt = now;
                run.InspectorId = request.InspectorId ?? run.InspectorId ?? userId;
                break;

            case "complete":
                if (run.Status is not ("scheduled" or "in_progress")) return Transition("Only open inspections can be completed.");
                if (request.Findings is { Count: > 0 } changes)
                {
                    var saved = await SaveFindingsAsync(orgId, id, new InspectionFindingsSaveRequest { Findings = changes }, userId, ct);
                    if (!saved.Ok) return saved;
                    run = (await runs.GetAsync(orgId, id, ct))!;
                }
                var items = (await factory.QueryAsync<InspectionFinding>(
                    "SELECT * FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id ORDER BY sort_order", new { OrgId = orgId, Id = id }, ct)).ToList();
                var missing = items.Where(f => f.Required && f.Result == "pending").Select(f => f.ItemTitle).ToList();
                if (missing.Count > 0)
                    return ServiceResult<InspectionRunDetail>.Fail("incomplete",
                        $"Check every required item first ({missing.Count} left: {string.Join(", ", missing.Take(3))}{(missing.Count > 3 ? "…" : "")}).", 409);
                var unexplained = items.Where(f => f.Result == "fail" && string.IsNullOrWhiteSpace(f.Remark)).Select(f => f.ItemTitle).ToList();
                if (unexplained.Count > 0)
                    return ServiceResult<InspectionRunDetail>.Fail("incomplete", $"Say what is wrong for each failed item ({string.Join(", ", unexplained.Take(3))}).", 409);
                if (items.Count == 0) return ServiceResult<InspectionRunDetail>.Fail("incomplete", "Add at least one item to check.", 409);

                // Optional items left unchecked are recorded as not applicable.
                await factory.ExecuteAsync("UPDATE inspection_findings SET result = 'na', checked_at = (NOW() AT TIME ZONE 'UTC') WHERE run_id = @Id AND result = 'pending'", new { Id = id }, ct);

                // A work order for every failed item (retry-safe: items that already have one are skipped).
                foreach (var f in items.Where(f => f.Result == "fail" && f.WorkOrderId is null))
                {
                    var wo = await workOrders.CreateAsync(orgId, userId, new WorkOrderCreateRequest
                    {
                        Title = Shorten($"Inspection: {f.ItemTitle}", 200),
                        Description = $"{f.Remark}\n\nFound during inspection \"{run.Title}\" on {now:dd MMM yyyy}.",
                        BuildingId = run.BuildingId!.Value,
                        AssetId = run.AssetId,
                        LocationText = run.LocationText,
                        MaintenanceType = "repair",
                        Priority = f.Required ? "high" : "medium",
                        Source = "inspection"
                    }, ct);
                    if (!wo.Ok)
                        return ServiceResult<InspectionRunDetail>.Fail("work_order", $"Could not raise the work order for \"{f.ItemTitle}\": {wo.Message}", wo.Status ?? 400);
                    await factory.ExecuteAsync("UPDATE inspection_findings SET work_order_id = @Wo WHERE id = @Id", new { Wo = wo.Value!.Summary.Id, f.Id }, ct);
                    if (f.PhotoFileId is { } photo)
                        await workOrders.AttachAsync(orgId, wo.Value.Summary.Id, photo, "Photo taken during the inspection", userId, ct);
                    raised++;
                }
                run = (await runs.GetAsync(orgId, id, ct))!;
                run.Status = "completed";
                run.CompletedAt = now;
                run.StartedAt ??= now;
                run.InspectorId ??= userId;
                if (request.Notes is not null) run.Notes = Clean(request.Notes, 4000);
                break;

            case "cancel":
                if (run.Status is not ("scheduled" or "in_progress")) return Transition("Only open inspections can be cancelled.");
                if (string.IsNullOrWhiteSpace(request.Notes)) return ServiceResult<InspectionRunDetail>.Fail("validation", "Say why it is cancelled.", 400);
                run.Status = "cancelled";
                run.Notes = Clean($"{run.Notes}\nCancelled: {request.Notes.Trim()}".Trim(), 4000);
                break;

            case "reopen":
                if (run.Status is not ("completed" or "cancelled")) return Transition("Only closed inspections can be reopened.");
                run.Status = run.StartedAt is null ? "scheduled" : "in_progress";
                run.CompletedAt = null;
                break;

            default:
                return ServiceResult<InspectionRunDetail>.Fail("unknown_action", "Unknown action.", 400);
        }

        await runs.UpdateAsync(run, ct);
        await RecalcAsync(orgId, id, ct);
        await audit.WriteAsync(orgId, userId, "inspections", action, "inspection_runs", id,
            action == "complete" ? $"Inspection {run.Title} completed, {raised} work order(s) raised" : $"Inspection {run.Title}: {action}", ct: ct);
        return await GetRunAsync(orgId, id, ct);
    }

    public async Task<InspectionKpis> KpisAsync(Guid orgId, WorkOrderScope? scope = null, CancellationToken ct = default)
    {
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Today", await workOrders.OrgTodayAsync(orgId, ct));
        var clause = ScopeClause(scope, p);
        return await factory.QuerySingleAsync<InspectionKpis>($"""
            SELECT
              COUNT(1) AS Total,
              COALESCE(SUM((r.status = 'scheduled')::int), 0) AS Scheduled,
              COALESCE(SUM((r.status = 'in_progress')::int), 0) AS InProgress,
              COALESCE(SUM((r.status = 'completed')::int), 0) AS Completed,
              COALESCE(SUM((r.status IN ('scheduled','in_progress') AND (r.scheduled_for)::date < @Today)::int), 0) AS Overdue,
              COALESCE(SUM(r.fail_count), 0) AS FailedFindings,
              (SELECT COUNT(1) FROM inspection_findings f JOIN inspection_runs r ON r.id = f.run_id
                JOIN maintenance_tasks w ON w.id = f.work_order_id
                WHERE f.org_id = @OrgId AND w.status NOT IN {Closed}{clause}) AS OpenFindings,
              (SELECT COALESCE(ROUND(100 * SUM((f.result = 'pass')::int) / NULLIF(SUM((f.result IN ('pass','fail'))::int), 0), 1), 0)
                FROM inspection_findings f JOIN inspection_runs r ON r.id = f.run_id
                WHERE f.org_id = @OrgId AND f.checked_at >= (NOW() AT TIME ZONE 'UTC') - INTERVAL '90 day'{clause}) AS PassRate
            FROM inspection_runs r WHERE r.org_id = @OrgId{clause}
            """, p, ct) ?? new InspectionKpis();
    }

    public async Task<InspectionOptions> OptionsAsync(Guid orgId, CancellationToken ct = default)
    {
        var p = new { OrgId = orgId };
        return new InspectionOptions
        {
            Templates = (await factory.QueryAsync<OptionItem>("""
                SELECT t.id, t.name, CONCAT((SELECT COUNT(1) FROM inspection_template_items i WHERE i.template_id = t.id), ' items') AS detail, t.building_id AS parent_id
                FROM inspection_templates t WHERE t.org_id = @OrgId AND t.deleted_at IS NULL AND t.active = 1 ORDER BY t.name
                """, p, ct)).ToList(),
            Buildings = (await factory.QueryAsync<OptionItem>("SELECT id, name, city AS detail FROM buildings WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name", p, ct)).ToList(),
            Assets = (await factory.QueryAsync<OptionItem>("""
                SELECT id, name, asset_code AS detail, building_id AS parent_id FROM assets
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status <> 'retired' ORDER BY name LIMIT 5000
                """, p, ct)).ToList(),
            Inspectors = (await factory.QueryAsync<OptionItem>("""
                SELECT DISTINCT u.id, u.full_name AS name, r.name AS detail FROM users u
                JOIN user_building_roles ubr ON ubr.user_id = u.id JOIN roles r ON r.id = ubr.role_id
                JOIN role_permissions rp ON rp.role_id = ubr.role_id JOIN permissions pm ON pm.id = rp.permission_id
                WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL AND pm.perm_key = 'maintenance.edit'
                ORDER BY u.full_name
                """, p, ct)).ToList()
        };
    }

    // ------------------------------------------------------------- helpers

    private static ServiceResult<InspectionRunDetail> Transition(string message) =>
        ServiceResult<InspectionRunDetail>.Fail("invalid_transition", message, 409);

    private async Task RecalcAsync(Guid orgId, Guid runId, CancellationToken ct) =>
        await factory.ExecuteAsync("""
            UPDATE inspection_runs r SET
              findings_total = (SELECT COUNT(1) FROM inspection_findings f WHERE f.run_id = r.id),
              pass_count = (SELECT COUNT(1) FROM inspection_findings f WHERE f.run_id = r.id AND f.result = 'pass'),
              fail_count = (SELECT COUNT(1) FROM inspection_findings f WHERE f.run_id = r.id AND f.result = 'fail')
            WHERE r.org_id = @OrgId AND r.id = @Id
            """, new { OrgId = orgId, Id = runId }, ct);

    private sealed record RefError(string Field, string Message);

    /// <summary>Building, asset and inspector must exist in this organisation.</summary>
    // ------------------------------------------------------ recurring (V055)

    public static readonly string[] RepeatUnits = ["day", "week", "month", "year"];

    /// <summary>Shortest length of one period in days, so a lead time never reaches past the previous occurrence.</summary>
    private static int PeriodDays(string unit, int every) => unit switch
    {
        "day" => every, "week" => 7 * every, "year" => 365 * every, _ => 28 * every
    };

    private async Task RepeatErrorsAsync(Guid orgId, InspectionTemplateRequest r, Dictionary<string, string> errors, CancellationToken ct)
    {
        var unit = r.RepeatUnit!.Trim().ToLowerInvariant();
        if (!RepeatUnits.Contains(unit)) errors["repeatUnit"] = "Repeat every day, week, month or year.";
        if (r.RepeatEvery is not (>= 1 and <= 365)) errors["repeatEvery"] = "Enter how often, from 1 to 365.";
        if (r.RepeatStart is null) errors["repeatStart"] = "Choose the date of the first inspection.";
        else if (r.RepeatEnd is { } end && end.Date < r.RepeatStart.Value.Date) errors["repeatEnd"] = "The last date must be on or after the first.";
        if (!string.IsNullOrWhiteSpace(r.RepeatTime) && !System.Text.RegularExpressions.Regex.IsMatch(r.RepeatTime.Trim(), "^([01][0-9]|2[0-3]):[0-5][0-9]$"))
            errors["repeatTime"] = "Enter a time such as 09:00.";
        if (r.LeadDays is < 0 or > 60) errors["leadDays"] = "Create it from 0 to 60 days before it is due.";
        else if (RepeatUnits.Contains(unit) && r.RepeatEvery is >= 1 and <= 365 && r.LeadDays >= PeriodDays(unit, r.RepeatEvery.Value))
            errors["leadDays"] = $"Create it fewer than {PeriodDays(unit, r.RepeatEvery.Value)} days before, so each inspection is made after the previous one is due.";
        // Work orders for failed items need a building, so a repeating template must know it.
        var building = r.BuildingId;
        if (building is null && r.AssetId is { } asset)
            building = await factory.ScalarAsync<Guid?>("SELECT building_id FROM assets WHERE id = @Id AND org_id = @OrgId", new { Id = asset, OrgId = orgId }, ct);
        if (building is null) errors["buildingId"] = "A repeating inspection needs a building or an asset.";
        if (await RefErrorAsync(orgId, null, null, r.DefaultInspectorId, ct) is { } inspectorError)
            errors["defaultInspectorId"] = inspectorError.Message;
    }

    private async Task<string?> OrgZoneAsync(Guid orgId, CancellationToken ct) =>
        await factory.ScalarAsync<string?>("SELECT timezone FROM organizations WHERE id = @OrgId", new { OrgId = orgId }, ct);

    /// <summary>
    /// The next occurrence still to create: the first one on or after today (the
    /// organisation's day) and after any occurrence already created. Null when
    /// the template does not repeat, is inactive, or its schedule has ended.
    /// </summary>
    private async Task<DateTime?> NextDueAsync(Guid orgId, InspectionTemplate t, CancellationToken ct)
    {
        if (!t.Active || t.RepeatUnit is null || t.RepeatEvery is null || t.RepeatStart is null) return null;
        var today = Jobs.Zones.Today(await OrgZoneAsync(orgId, ct), DateTime.UtcNow);
        var last = await factory.ScalarAsync<DateTime?>(
            "SELECT MAX(occurrence_date) FROM inspection_runs WHERE org_id = @OrgId AND template_id = @Id",
            new { OrgId = orgId, t.Id }, ct);
        var from = last is { } done && done.Date >= today ? done.Date.AddDays(1) : today;
        var next = PreventivePlanService.OnOrAfter(t.RepeatStart.Value, t.RepeatUnit, t.RepeatEvery.Value, from);
        return t.RepeatEnd is { } end && next > end.Date ? null : next;
    }

    /// <summary>
    /// Creates the inspections that repeating templates owe for <paramref name="today"/>
    /// (each occurrence lead_days before it is due). An occurrence missed by more
    /// than one period (the server was off) is skipped rather than created late.
    /// The unique key on (template, occurrence) stops a second run creating it again.
    /// </summary>
    public async Task<(int Created, int Skipped, List<string> Errors)> GenerateRecurringAsync(Guid orgId, DateTime today,
        string? timezone, CancellationToken ct = default)
    {
        var due = await factory.QueryAsync<InspectionTemplate>("""
            SELECT * FROM inspection_templates
            WHERE org_id = @OrgId AND deleted_at IS NULL AND active = 1 AND repeat_unit IS NOT NULL AND next_due IS NOT NULL
              AND (next_due - (lead_days) * INTERVAL '1 day') <= @Today
              AND (repeat_end IS NULL OR next_due <= repeat_end)
            """, new { OrgId = orgId, Today = today.Date }, ct);

        int created = 0, skipped = 0;
        var errors = new List<string>();
        var zone = Jobs.Zones.Find(timezone);
        foreach (var t in due)
        {
            var unit = t.RepeatUnit!;
            var every = t.RepeatEvery ?? 1;
            var anchor = (t.RepeatStart ?? t.NextDue!.Value).Date;
            var next = t.NextDue!.Value.Date;
            while (PreventivePlanService.NextAfter(anchor, unit, every, next) <= today)
            {
                next = PreventivePlanService.NextAfter(anchor, unit, every, next);
                skipped++;
            }

            var count = 0;
            while (count < 31 && next.AddDays(-t.LeadDays) <= today && (t.RepeatEnd is null || next <= t.RepeatEnd.Value.Date))
            {
                var time = TimeSpan.TryParse(t.RepeatTime ?? "09:00", out var at) ? at : TimeSpan.FromHours(9);
                var local = DateTime.SpecifyKind(next + time, DateTimeKind.Unspecified);
                DateTime dueUtc;
                try { dueUtc = TimeZoneInfo.ConvertTimeToUtc(local, zone); }
                catch (ArgumentException) { dueUtc = TimeZoneInfo.ConvertTimeToUtc(local.AddHours(1), zone); } // a clock-change gap

                var request = new InspectionRunCreateRequest { TemplateId = t.Id, ScheduledFor = dueUtc, InspectorId = t.DefaultInspectorId };
                try
                {
                    var result = await CreateRunAsync(orgId, null, request, next, ct);
                    if (!result.Ok && result.FieldErrors?.ContainsKey("inspectorId") == true)
                    {
                        // The default inspector left: create it unassigned rather than stall the schedule.
                        request.InspectorId = null;
                        result = await CreateRunAsync(orgId, null, request, next, ct);
                    }
                    if (!result.Ok) { errors.Add($"{t.Name}: {result.Message}"); break; }
                    created++;
                }
                catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
                {
                    // Already created by an earlier run.
                }
                count++;
                next = PreventivePlanService.NextAfter(anchor, unit, every, next);
            }

            t.NextDue = t.RepeatEnd is { } end && next > end.Date ? null : next;
            await factory.ExecuteAsync("UPDATE inspection_templates SET next_due = @Next WHERE id = @Id AND org_id = @OrgId",
                new { Next = t.NextDue, t.Id, OrgId = orgId }, ct);
        }
        return (created, skipped, errors);
    }

    private async Task<RefError?> RefErrorAsync(Guid orgId, Guid? buildingId, Guid? assetId, Guid? inspectorId, CancellationToken ct)
    {
        if (buildingId is { } b && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = b, OrgId = orgId }, ct) == 0)
            return new("buildingId", "Choose a building.");
        if (assetId is { } a && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM assets WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = a, OrgId = orgId }, ct) == 0)
            return new("assetId", "Choose an asset.");
        if (inspectorId is { } i && await factory.ScalarAsync<long>(
                "SELECT COUNT(1) FROM users WHERE id = @Id AND org_id = @OrgId AND status = 'active' AND deleted_at IS NULL", new { Id = i, OrgId = orgId }, ct) == 0)
            return new("inspectorId", "Choose an active user as inspector.");
        return null;
    }

    private static (int Page, int PageSize) Paging(int page, int pageSize, DynamicParameters p)
    {
        var size = pageSize is 5 or 10 or 20 or 50 or 100 ? pageSize : 20;
        var current = Math.Max(1, page);
        p.Add("Limit", size);
        p.Add("Offset", (current - 1) * size);
        return (current, size);
    }

    private static string? Clean(string? value, int max)
    {
        var v = value?.Trim();
        return string.IsNullOrEmpty(v) ? null : v.Length > max ? v[..max] : v;
    }

    private static string Shorten(string value, int max) => value.Length <= max ? value : value[..(max - 1)] + "…";
}
