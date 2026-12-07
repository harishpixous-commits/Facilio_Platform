using System.Text;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Inspections: templates (checklist definitions), runs (scheduled/executed
/// inspections with pass/fail/na findings) and the findings themselves. A failed
/// finding auto-raises a work order with source = 'inspection'.
/// </summary>
public sealed class InspectionService(
    CrudRepository<InspectionTemplate> templates,
    CrudRepository<InspectionTemplateItem> templateItems,
    CrudRepository<InspectionRun> runs,
    CrudRepository<InspectionFinding> findings,
    WorkOrderService workOrders,
    AuditService audit,
    MySqlConnectionFactory factory)
{
    public async Task<PagedResult<InspectionTemplateDto>> ListTemplatesAsync(Guid orgId, InspectionTemplateQuery query,
        CancellationToken ct = default)
    {
        var where = new StringBuilder("t.org_id = @OrgId");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (t.name LIKE @Search OR t.description LIKE @Search OR t.category LIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        if (query.BuildingId is { } b && b != Guid.Empty) { where.Append(" AND t.building_id = @BuildingId"); p.Add("BuildingId", b); }
        if (query.AssetId is { } a && a != Guid.Empty) { where.Append(" AND t.asset_id = @AssetId"); p.Add("AssetId", a); }
        if (query.Active is { } active) { where.Append(" AND t.active = @Active"); p.Add("Active", active ? 1 : 0); }

        var pageSize = query.PageSize is 5 or 10 or 20 or 50 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);

        var total = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM inspection_templates t WHERE " + where, p, ct);
        var rows = await factory.QueryAsync<InspectionTemplateDto>(
            $"""
            SELECT t.id, t.name, t.description, t.building_id, b.name AS building_name,
                   t.asset_id, a.name AS asset_name, t.location_text, t.category, t.active, t.created_at,
                   (SELECT COUNT(1) FROM inspection_template_items i WHERE i.org_id = t.org_id AND i.template_id = t.id) AS item_count
            FROM inspection_templates t
            LEFT JOIN buildings b ON b.id = t.building_id
            LEFT JOIN assets a ON a.id = t.asset_id
            WHERE {where}
            ORDER BY t.name
            LIMIT @Limit OFFSET @Offset
            """, p, ct);

        return new PagedResult<InspectionTemplateDto>
        {
            Items = rows.ToList(),
            Total = (int)total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<ServiceResult<InspectionTemplateDto>> GetTemplateAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var dto = await factory.QuerySingleAsync<InspectionTemplateDto>(
            """
            SELECT t.id, t.name, t.description, t.building_id, b.name AS building_name,
                   t.asset_id, a.name AS asset_name, t.location_text, t.category, t.active, t.created_at,
                   (SELECT COUNT(1) FROM inspection_template_items i WHERE i.org_id = t.org_id AND i.template_id = t.id) AS item_count
            FROM inspection_templates t
            LEFT JOIN buildings b ON b.id = t.building_id
            LEFT JOIN assets a ON a.id = t.asset_id
            WHERE t.org_id = @OrgId AND t.id = @Id
            """, new { OrgId = orgId, Id = id }, ct);
        if (dto is null) return ServiceResult<InspectionTemplateDto>.Fail("not_found", "Template not found.", 404);
        return ServiceResult<InspectionTemplateDto>.Success(dto);
    }

    public async Task<IReadOnlyList<InspectionTemplateItemDto>> TemplateItemsAsync(Guid orgId, Guid templateId,
        CancellationToken ct = default) =>
        (await factory.QueryAsync<InspectionTemplateItemDto>(
            "SELECT id, sort_order, title, required, expected_result FROM inspection_template_items WHERE org_id = @OrgId AND template_id = @TemplateId ORDER BY sort_order, created_at",
            new { OrgId = orgId, TemplateId = templateId }, ct)).ToList();

    public async Task<ServiceResult<InspectionTemplateDto>> SaveTemplateAsync(Guid orgId, Guid? id,
        InspectionTemplateRequest request, Guid userId, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 120)
            errors["name"] = "Enter a template name (up to 120 characters).";
        if (errors.Count > 0)
            return ServiceResult<InspectionTemplateDto>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        InspectionTemplate template;
        if (id is { } existingId)
        {
            var found = await templates.GetAsync(orgId, existingId, ct);
            if (found is null) return ServiceResult<InspectionTemplateDto>.Fail("not_found", "Template not found.", 404);
            template = found;
        }
        else
        {
            template = new InspectionTemplate { Id = Guid.NewGuid(), OrgId = orgId, CreatedBy = userId };
        }

        template.Name = request.Name.Trim();
        template.Description = request.Description?.Trim();
        template.BuildingId = request.BuildingId;
        template.AssetId = request.AssetId;
        template.LocationText = request.LocationText?.Trim();
        template.Category = request.Category?.Trim();
        template.Active = request.Active;

        if (id is null) await templates.InsertAsync(template, ct);
        else await templates.UpdateAsync(template, ct);

        // Replace items.
        await factory.ExecuteAsync(
            "DELETE FROM inspection_template_items WHERE org_id = @OrgId AND template_id = @Id",
            new { OrgId = orgId, Id = template.Id }, ct);
        var order = 0;
        foreach (var step in request.Items.Where(i => !string.IsNullOrWhiteSpace(i.Title)).Take(200))
        {
            await templateItems.InsertAsync(new InspectionTemplateItem
            {
                Id = Guid.NewGuid(), OrgId = orgId, TemplateId = template.Id, SortOrder = ++order,
                Title = step.Title.Trim(), Required = step.Required, ExpectedResult = step.ExpectedResult?.Trim()
            }, ct);
        }

        await audit.WriteAsync(orgId, userId, "inspections", id is null ? "created" : "updated",
            "inspection_templates", template.Id, $"Inspection template {template.Name} saved", ct: ct);

        return await GetTemplateAsync(orgId, template.Id, ct);
    }

    public async Task<ServiceResult<bool>> DeleteTemplateAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var found = await templates.GetAsync(orgId, id, ct);
        if (found is null) return ServiceResult<bool>.Fail("not_found", "Template not found.", 404);
        await factory.ExecuteAsync(
            "UPDATE inspection_templates SET deleted_at = UTC_TIMESTAMP(6) WHERE id = @Id AND org_id = @OrgId",
            new { Id = id, OrgId = orgId }, ct);
        await audit.WriteAsync(orgId, userId, "inspections", "deleted", "inspection_templates", id,
            $"Inspection template deleted", ct: ct);
        return ServiceResult<bool>.Success(true);
    }

    // ---------------------------------------------------------------- runs

    private const string SelectRun = """
        SELECT r.id, r.title, r.template_id, t.name AS template_name, r.building_id, b.name AS building_name,
               r.asset_id, a.name AS asset_name, r.location_text, r.status, r.scheduled_for, r.started_at,
               r.completed_at, r.inspector_id, u.full_name AS inspector_name, r.findings_total, r.pass_count,
               r.fail_count, r.created_at
        FROM inspection_runs r
        LEFT JOIN inspection_templates t ON t.id = r.template_id
        LEFT JOIN buildings b ON b.id = r.building_id
        LEFT JOIN assets a ON a.id = r.asset_id
        LEFT JOIN users u ON u.id = r.inspector_id
        """;

    public async Task<PagedResult<InspectionRunListItem>> ListRunsAsync(Guid orgId, InspectionRunQuery query,
        CancellationToken ct = default)
    {
        var where = new StringBuilder("r.org_id = @OrgId");
        var p = new Dapper.DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            var statuses = query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            where.Append(" AND r.status IN @Statuses");
            p.Add("Statuses", statuses);
        }
        if (query.BuildingId is { } b && b != Guid.Empty) { where.Append(" AND r.building_id = @BuildingId"); p.Add("BuildingId", b); }
        if (query.AssetId is { } a && a != Guid.Empty) { where.Append(" AND r.asset_id = @AssetId"); p.Add("AssetId", a); }
        if (query.TemplateId is { } tm && tm != Guid.Empty) { where.Append(" AND r.template_id = @TemplateId"); p.Add("TemplateId", tm); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (r.title LIKE @Search OR r.location_text LIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }

        var pageSize = query.PageSize is 5 or 10 or 20 or 50 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);

        var total = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM inspection_runs r WHERE " + where, p, ct);
        var rows = await factory.QueryAsync<InspectionRunListItem>(
            $"{SelectRun} WHERE {where} ORDER BY r.created_at DESC LIMIT @Limit OFFSET @Offset", p, ct);

        return new PagedResult<InspectionRunListItem>
        {
            Items = rows.ToList(),
            Total = (int)total,
            Page = page,
            PageSize = pageSize
        };
    }

    public async Task<ServiceResult<InspectionRunDetail>> GetRunAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<InspectionRunListItem>(
            $"{SelectRun} WHERE r.org_id = @OrgId AND r.id = @Id", new { OrgId = orgId, Id = id }, ct);
        var run = await runs.GetAsync(orgId, id, ct);
        if (row is null || run is null)
            return ServiceResult<InspectionRunDetail>.Fail("not_found", "Inspection run not found.", 404);

        var findingRows = await factory.QueryAsync<InspectionFindingDto>(
            """
            SELECT f.id, f.item_id, f.item_title, f.result, f.remark, f.photo_file_id, f.work_order_id,
                   w.task_no AS work_order_no, f.created_at
            FROM inspection_findings f
            LEFT JOIN maintenance_tasks w ON w.id = f.work_order_id
            WHERE f.org_id = @OrgId AND f.run_id = @Id
            ORDER BY f.created_at
            """, new { OrgId = orgId, Id = id }, ct);

        var actions = run.Status switch
        {
            "scheduled" => new[] { "start", "cancel" },
            "in_progress" => new[] { "complete", "cancel" },
            "completed" => new[] { "reopen" },
            "cancelled" => new[] { "reopen" },
            _ => Array.Empty<string>()
        };

        return ServiceResult<InspectionRunDetail>.Success(new InspectionRunDetail
        {
            Summary = row,
            Notes = run.Notes,
            Findings = findingRows.ToList(),
            Actions = actions
        });
    }

    public async Task<ServiceResult<InspectionRunDetail>> CreateRunAsync(Guid orgId, Guid? userId,
        InspectionRunCreateRequest request, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Trim().Length > 200)
            errors["title"] = "Enter a title (up to 200 characters).";
        if (errors.Count > 0)
            return ServiceResult<InspectionRunDetail>.Fail("validation", "Please correct the highlighted fields.", 400, errors);

        // If a template is given, seed findings from its items when none supplied.
        var findingsToSave = request.Findings.ToList();
        if (findingsToSave.Count == 0 && request.TemplateId is { } tmplId)
        {
            var items = await TemplateItemsAsync(orgId, tmplId, ct);
            findingsToSave = items.Select(i => new InspectionFindingRequest
            {
                ItemId = i.Id, ItemTitle = i.Title, Result = "pass"
            }).ToList();
        }

        var now = DateTime.UtcNow;
        var run = new InspectionRun
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            CreatedBy = userId,
            TemplateId = request.TemplateId,
            Title = request.Title.Trim(),
            BuildingId = request.BuildingId,
            AssetId = request.AssetId,
            LocationText = request.LocationText?.Trim(),
            Status = "scheduled",
            ScheduledFor = request.ScheduledFor,
            InspectorId = request.InspectorId,
            Notes = request.Notes?.Trim()
        };
        await runs.InsertAsync(run, ct);

        foreach (var f in findingsToSave)
        {
            if (string.IsNullOrWhiteSpace(f.ItemTitle)) continue;
            await findings.InsertAsync(new InspectionFinding
            {
                Id = Guid.NewGuid(), OrgId = orgId, RunId = run.Id, CreatedBy = userId,
                ItemId = f.ItemId, ItemTitle = f.ItemTitle.Trim(),
                Result = (f.Result is "pass" or "fail" or "na") ? f.Result : "pass",
                Remark = f.Remark?.Trim(), PhotoFileId = f.PhotoFileId
            }, ct);
        }

        await RecalcAsync(orgId, run.Id, ct);
        await audit.WriteAsync(orgId, userId, "inspections", "created", "inspection_runs", run.Id,
            $"Inspection {run.Title} created", ct: ct);

        return await GetRunAsync(orgId, run.Id, ct);
    }

    public async Task<ServiceResult<InspectionRunDetail>> ActAsync(Guid orgId, Guid id, string action,
        InspectionRunActionRequest request, Guid userId, CancellationToken ct = default)
    {
        var run = await runs.GetAsync(orgId, id, ct);
        if (run is null) return ServiceResult<InspectionRunDetail>.Fail("not_found", "Inspection run not found.", 404);

        var now = DateTime.UtcNow;
        switch (action)
        {
            case "start":
                if (run.Status != "scheduled")
                    return ServiceResult<InspectionRunDetail>.Fail("invalid_transition", "Only scheduled inspections can start.", 409);
                run.Status = "in_progress";
                run.StartedAt = now;
                if (request.InspectorId is { } ins) run.InspectorId = ins;
                break;
            case "complete":
                if (run.Status is not "scheduled" and not "in_progress")
                    return ServiceResult<InspectionRunDetail>.Fail("invalid_transition", "Only open inspections can complete.", 409);
                if (request.Findings is { } upd)
                {
                    // Replace findings.
                    await factory.ExecuteAsync(
                        "DELETE FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id",
                        new { OrgId = orgId, Id = id }, ct);
                    foreach (var f in upd)
                    {
                        if (string.IsNullOrWhiteSpace(f.ItemTitle)) continue;
                        await findings.InsertAsync(new InspectionFinding
                        {
                            Id = Guid.NewGuid(), OrgId = orgId, RunId = id, CreatedBy = userId,
                            ItemId = f.ItemId, ItemTitle = f.ItemTitle.Trim(),
                            Result = (f.Result is "pass" or "fail" or "na") ? f.Result : "pass",
                            Remark = f.Remark?.Trim(), PhotoFileId = f.PhotoFileId
                        }, ct);
                    }
                }
                await RecalcAsync(orgId, id, ct);
                run = await runs.GetAsync(orgId, id, ct) ?? run;
                // Auto-raise work orders for failed findings.
                var failed = await factory.QueryAsync<InspectionFinding>(
                    "SELECT * FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id AND result = 'fail'",
                    new { OrgId = orgId, Id = id }, ct);
                foreach (var f in failed)
                {
                    if (f.WorkOrderId is not null) continue;
                    try
                    {
                        var wo = await workOrders.CreateAsync(orgId, userId, new WorkOrderCreateRequest
                        {
                            Title = $"Inspection finding: {f.ItemTitle}",
                            Description = f.Remark,
                            BuildingId = run.BuildingId ?? Guid.Empty,
                            AssetId = run.AssetId,
                            LocationText = run.LocationText,
                            MaintenanceType = "inspection",
                            Priority = "medium",
                            Source = "inspection"
                        }, ct);
                        if (wo.Ok && wo.Value is { } detail)
                        {
                            f.WorkOrderId = detail.Summary.Id;
                            await findings.UpdateAsync(f, ct);
                        }
                    }
                    catch { /* best effort */ }
                }
                run.Status = "completed";
                run.CompletedAt = now;
                if (request.Notes is not null) run.Notes = request.Notes.Trim();
                if (request.InspectorId is { } ins2) run.InspectorId = ins2;
                break;
            case "cancel":
                if (run.Status is "completed")
                    return ServiceResult<InspectionRunDetail>.Fail("invalid_transition", "Completed inspections cannot be cancelled.", 409);
                run.Status = "cancelled";
                if (request.Notes is not null) run.Notes = request.Notes.Trim();
                break;
            case "reopen":
                if (run.Status is not "completed" and not "cancelled")
                    return ServiceResult<InspectionRunDetail>.Fail("invalid_transition", "Only closed inspections can reopen.", 409);
                run.Status = "scheduled";
                run.CompletedAt = null;
                break;
            default:
                return ServiceResult<InspectionRunDetail>.Fail("unknown_action", "Unknown action.", 400);
        }

        await runs.UpdateAsync(run, ct);
        if (request.Notes is not null && action != "complete") run.Notes = request.Notes.Trim();
        await audit.WriteAsync(orgId, userId, "inspections", action, "inspection_runs", id,
            $"Inspection {run.Title}: {action}", ct: ct);

        return await GetRunAsync(orgId, id, ct);
    }

    private async Task RecalcAsync(Guid orgId, Guid runId, CancellationToken ct)
    {
        var total = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id",
            new { OrgId = orgId, Id = runId }, ct);
        var pass = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id AND result = 'pass'",
            new { OrgId = orgId, Id = runId }, ct);
        var fail = await factory.ScalarAsync<long>(
            "SELECT COUNT(1) FROM inspection_findings WHERE org_id = @OrgId AND run_id = @Id AND result = 'fail'",
            new { OrgId = orgId, Id = runId }, ct);
        await factory.ExecuteAsync(
            "UPDATE inspection_runs SET findings_total = @T, pass_count = @P, fail_count = @F WHERE org_id = @OrgId AND id = @Id",
            new { T = (int)total, P = (int)pass, F = (int)fail, OrgId = orgId, Id = runId }, ct);
    }

    public async Task<InspectionKpis> KpisAsync(Guid orgId, CancellationToken ct = default)
    {
        return await factory.QuerySingleAsync<InspectionKpis>(
            """
            SELECT
              COUNT(1) AS Total,
              COALESCE(SUM(status = 'scheduled'), 0) AS Scheduled,
              COALESCE(SUM(status = 'in_progress'), 0) AS InProgress,
              COALESCE(SUM(status = 'completed'), 0) AS Completed,
              COALESCE(SUM(fail_count), 0) AS FailedFindings
            FROM inspection_runs WHERE org_id = @OrgId
            """, new { OrgId = orgId }, ct) ?? new InspectionKpis();
    }

    public async Task<InspectionRunDetail?> RunDetailAsync(Guid orgId, Guid id, CancellationToken ct = default) =>
        (await GetRunAsync(orgId, id, ct)).Value;
}