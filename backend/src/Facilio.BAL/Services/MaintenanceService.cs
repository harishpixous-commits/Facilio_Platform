using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

public sealed class MaintenanceService(
    CrudRepository<MaintenanceTask> tasks,
    CrudRepository<MaintenanceUpdate> updates,
    CrudRepository<TenantRequest> tenantRequests,
    NumberingService numbering,
    ApprovalService approvals,
    NotificationService notifications,
    AuditService audit,
    DbConnectionFactory factory)
{
    public async Task<ServiceResult<MaintenanceTask>> CreateAsync(Guid orgId, Guid userId, MaintenanceTask task,
        CancellationToken ct = default)
    {
        if (task.BuildingId == Guid.Empty)
            return ServiceResult<MaintenanceTask>.Fail("invalid_building", "Choose a building for the task.", 400);

        task.Id = task.Id == Guid.Empty ? Guid.NewGuid() : task.Id;
        task.OrgId = orgId;
        task.CreatedBy = userId;
        task.TaskNo = string.IsNullOrWhiteSpace(task.TaskNo)
            ? await numbering.NextAsync(orgId, "maintenance_tasks", "task_no", "MR", 4, false, ct)
            : task.TaskNo;
        if (task.Status is not ("scheduled" or "in_progress"))
            task.Status = "scheduled";

        var created = await tasks.InsertAsync(task, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "created", "maintenance_tasks", created.Id,
            $"Task {created.TaskNo} created", ct: ct);
        return ServiceResult<MaintenanceTask>.Success(created);
    }

    public async Task<ServiceResult<MaintenanceTask>> AssignAsync(Guid orgId, Guid id, MaintenanceAssignRequest request,
        Guid userId, CancellationToken ct = default)
    {
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task is null) return ServiceResult<MaintenanceTask>.Fail("not_found", "Task not found.", 404);
        if (task.Status is "completed" or "cancelled")
            return ServiceResult<MaintenanceTask>.Fail("closed", "A closed task cannot be reassigned.", 409);

        task.AssignedTo = request.AssignedTo ?? task.AssignedTo;
        task.VendorId = request.VendorId ?? task.VendorId;
        task.DueDate = request.DueDate ?? task.DueDate;
        await tasks.UpdateAsync(task, ct);

        if (task.AssignedTo is { } assignee)
            await notifications.NotifyAsync(orgId, assignee, "maintenance", "Task assigned",
                $"{task.TaskNo} is now assigned to you.", "maintenance_tasks", task.Id, ct);

        await audit.WriteAsync(orgId, userId, "maintenance", "assigned", "maintenance_tasks", id,
            $"Task {task.TaskNo} assigned", ct: ct);
        return ServiceResult<MaintenanceTask>.Success(task);
    }

    public async Task<ServiceResult<MaintenanceTask>> StartAsync(Guid orgId, Guid id, Guid userId,
        CancellationToken ct = default)
    {
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task is null) return ServiceResult<MaintenanceTask>.Fail("not_found", "Task not found.", 404);
        if (task.Status == "awaiting_approval")
            return ServiceResult<MaintenanceTask>.Fail("approval_pending",
                "This task is waiting for cost approval before work can start.", 409);

        task.Status = "in_progress";
        task.StartedAt = DateTime.UtcNow;
        await tasks.UpdateAsync(task, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "updated", "maintenance_tasks", id,
            $"Task {task.TaskNo} started", ct: ct);
        return ServiceResult<MaintenanceTask>.Success(task);
    }

    public async Task<ServiceResult<MaintenanceTask>> CompleteAsync(Guid orgId, Guid id,
        MaintenanceCompleteRequest request, Guid userId, CancellationToken ct = default)
    {
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task is null) return ServiceResult<MaintenanceTask>.Fail("not_found", "Task not found.", 404);
        if (task.Status == "completed")
            return ServiceResult<MaintenanceTask>.Fail("already_completed", "This task is already complete.", 409);

        var cost = request.ActualCost ?? task.ActualCost ?? task.EstimatedCost ?? 0;
        var evaluation = await approvals.EvaluateAsync(orgId, "maintenance_expense", cost, task.BuildingId, ct);
        if (evaluation.Required && task.ApprovalRequestId is null)
        {
            var approval = await approvals.CreateAsync(orgId, evaluation.Rule, "maintenance_task", id, userId, cost, ct);
            task.ApprovalRequestId = approval.Id;
            task.Status = "awaiting_approval";
            task.ActualCost = cost;
            await tasks.UpdateAsync(task, ct);
            return ServiceResult<MaintenanceTask>.Success(task);
        }

        task.Status = "completed";
        task.CompletedAt = DateTime.UtcNow;
        task.ActualCost = cost;
        await tasks.UpdateAsync(task, ct);

        if (request.Note is not null)
            await AddUpdateAsync(orgId, id, new MaintenanceUpdateRequest
            {
                Note = request.Note, StatusAfter = "completed", FileId = request.FileId
            }, userId, ct);

        if (task.TenantRequestId is { } tenantRequestId)
            await factory.ExecuteAsync(
                "UPDATE tenant_requests SET status = 'resolved', resolved_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND org_id = @OrgId",
                new { Id = tenantRequestId, OrgId = orgId }, ct);

        await notifications.NotifyOrganisationAsync(orgId, "maintenance", "Task completed",
            $"{task.TaskNo} completed at ₹{cost:N0}.", "maintenance_tasks", id, ct);
        await audit.WriteAsync(orgId, userId, "maintenance", "completed", "maintenance_tasks", id,
            $"Task {task.TaskNo} completed", ct: ct);

        return ServiceResult<MaintenanceTask>.Success(task);
    }

    public async Task<ServiceResult<MaintenanceUpdate>> AddUpdateAsync(Guid orgId, Guid id,
        MaintenanceUpdateRequest request, Guid userId, CancellationToken ct = default)
    {
        if (await tasks.GetAsync(orgId, id, ct) is null)
            return ServiceResult<MaintenanceUpdate>.Fail("not_found", "Task not found.", 404);

        var update = await updates.InsertAsync(new MaintenanceUpdate
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            TaskId = id,
            Note = request.Note,
            FileId = request.FileId,
            StatusAfter = request.StatusAfter,
            ByUser = userId
        }, ct);

        if (request.StatusAfter is { Length: > 0 } status && Statuses.Maintenance.Contains(status))
        {
            await factory.ExecuteAsync(
                "UPDATE maintenance_tasks SET status = @Status, updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND org_id = @OrgId",
                new { Status = status, Id = id, OrgId = orgId }, ct);
        }

        return ServiceResult<MaintenanceUpdate>.Success(update);
    }

    public async Task<ServiceResult> ApproveAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var task = await tasks.GetAsync(orgId, id, ct);
        if (task is null) return ServiceResult.Fail("not_found", "Task not found.", 404);
        if (task.ApprovalRequestId is null)
            return ServiceResult.Fail("no_approval", "This task does not need cost approval.", 409);

        const string sql = "SELECT status FROM approval_requests WHERE id = @Id AND org_id = @OrgId LIMIT 1";
        var status = await factory.ScalarAsync<string>(sql, new { Id = task.ApprovalRequestId.Value, OrgId = orgId }, ct);
        if (status != "approved")
            return ServiceResult.Fail("approval_pending", "The approval request has not been approved yet.", 409);

        task.Status = "scheduled";
        await tasks.UpdateAsync(task, ct);
        return ServiceResult.Success();
    }

    public async Task<MaintenanceSummary> GetSummaryAsync(Guid orgId, Guid? buildingId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT
              COUNT(1) AS Total,
              SUM((status = 'scheduled')::int) AS Scheduled,
              SUM((status = 'in_progress')::int) AS InProgress,
              SUM((status = 'overdue' OR (status IN ('scheduled','in_progress') AND due_date < (NOW() AT TIME ZONE 'UTC')::date))::int) AS Overdue,
              SUM((status = 'completed')::int) AS Completed,
              SUM((status = 'awaiting_approval')::int) AS AwaitingApproval,
              COALESCE(SUM(actual_cost), 0) AS Spent,
              COALESCE(SUM(estimated_cost), 0) AS Estimated
            FROM maintenance_tasks
            WHERE org_id = @OrgId AND deleted_at IS NULL
              AND (@BuildingId IS NULL OR building_id = @BuildingId)
            """;
        return await factory.QuerySingleAsync<MaintenanceSummary>(sql,
            new { OrgId = orgId, BuildingId = buildingId }, ct) ?? new MaintenanceSummary();
    }

    public async Task<IReadOnlyList<MaintenanceTask>> GetAttentionAsync(Guid orgId, Guid? buildingId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT * FROM maintenance_tasks
            WHERE org_id = @OrgId AND deleted_at IS NULL
              AND (status = 'overdue' OR (status IN ('scheduled','in_progress') AND due_date < (NOW() AT TIME ZONE 'UTC')::date))
              AND (@BuildingId IS NULL OR building_id = @BuildingId)
            ORDER BY due_date ASC
            LIMIT 20
            """;
        var rows = await factory.QueryAsync<MaintenanceTask>(sql,
            new { OrgId = orgId, BuildingId = buildingId }, ct);
        return rows.ToList();
    }

    public Task<PagedResult<TenantRequest>> GetRequestsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => new CrudRepository<TenantRequest>(factory).ListAsync(orgId, query, ct: ct);
}

public sealed class MaintenanceSummary
{
    public int Total { get; set; }
    public int Scheduled { get; set; }
    public int InProgress { get; set; }
    public int Overdue { get; set; }
    public int Completed { get; set; }
    public int AwaitingApproval { get; set; }
    public decimal Spent { get; set; }
    public decimal Estimated { get; set; }
}
