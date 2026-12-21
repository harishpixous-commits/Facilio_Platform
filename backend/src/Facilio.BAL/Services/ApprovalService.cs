using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Approval workflow (doc 05 section 5): quotation discount, maintenance expense,
/// refund and space reallocation. Rules exist but are off until the Owner enables them.
/// </summary>
public sealed class ApprovalService(
    CrudRepository<ApprovalRule> rules,
    CrudRepository<ApprovalRequest> requests,
    CrudRepository<Quotation> quotations,
    CrudRepository<MaintenanceTask> tasks,
    CrudRepository<Refund> refunds,
    CrudRepository<SpaceAllocation> allocations,
    NotificationService notifications,
    AuditService audit,
    DbConnectionFactory factory)
{
    public sealed record Evaluation(bool Required, ApprovalRule? Rule);

    public async Task<Evaluation> EvaluateAsync(Guid orgId, string ruleType, decimal amount,
        Guid? buildingId = null, CancellationToken ct = default)
    {
        var all = (await rules.ListAsync(orgId, new ListQuery { PageSize = 50 }, "rule_type = @Type AND enabled = 1",
            new { Type = ruleType }, ct)).Items;

        var rule = all.FirstOrDefault(r => r.BuildingId == buildingId) ?? all.FirstOrDefault(r => r.BuildingId is null);
        if (rule is null) return new Evaluation(false, null);

        // space_reallocation is a threshold of zero: every request needs approval when enabled.
        var required = ruleType == "space_reallocation" || amount > rule.ThresholdValue;
        return new Evaluation(required, rule);
    }

    public async Task<ApprovalRequest> CreateAsync(Guid orgId, ApprovalRule? rule, string entityType, Guid entityId,
        Guid requestedBy, decimal? amount, CancellationToken ct = default)
    {
        var request = await requests.InsertAsync(new ApprovalRequest
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            RuleId = rule?.Id,
            EntityType = entityType,
            EntityId = entityId,
            RequestedBy = requestedBy,
            Amount = amount,
            Status = "pending"
        }, ct);

        if (rule?.ApproverRoleId is { } roleId)
        {
            const string sql = """
                INSERT INTO notifications (id, org_id, user_id, category, title, body, entity_type, entity_id, created_at)
                SELECT gen_random_uuid()::text, @OrgId, u.id, 'operations', @Title, @Body, @EntityType, @EntityId, (NOW() AT TIME ZONE 'UTC')
                FROM users u
                JOIN user_building_roles ubr ON ubr.user_id = u.id
                WHERE ubr.org_id = @OrgId AND ubr.role_id = @RoleId AND u.deleted_at IS NULL
                """;
            await factory.ExecuteAsync(sql, new
            {
                OrgId = orgId,
                RoleId = roleId,
                Title = "Approval needed",
                Body = $"A {entityType.Replace('_', ' ')} request of ₹{amount:N0} is waiting for you.",
                EntityType = entityType,
                EntityId = entityId
            }, ct);
        }

        await audit.WriteAsync(orgId, requestedBy, "approvals", "requested", entityType, entityId,
            $"Approval requested for {entityType}", ct: ct);
        return request;
    }

    public async Task<PagedResult<ApprovalRequest>> ListAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => await requests.ListAsync(orgId, query, ct: ct);

    public async Task<ServiceResult> DecideAsync(Guid orgId, Guid requestId, Guid decidedBy,
        ApprovalDecisionRequest decision, CancellationToken ct = default)
    {
        var request = await requests.GetAsync(orgId, requestId, ct);
        if (request is null) return ServiceResult.Fail("not_found", "Approval request not found.", 404);
        if (request.Status != "pending")
            return ServiceResult.Fail("already_decided", "This request has already been decided.", 409);
        if (request.RequestedBy == decidedBy)
            return ServiceResult.Fail("self_approval", "A requester cannot approve their own request.", 403);

        var approved = decision.Decision.Equals("approved", StringComparison.OrdinalIgnoreCase);
        request.Status = approved ? "approved" : "rejected";
        request.DecidedBy = decidedBy;
        request.DecidedAt = DateTime.UtcNow;
        request.DecisionNote = decision.Note;
        await requests.UpdateAsync(request, ct);

        switch (request.EntityType)
        {
            case "quotation":
                if (await quotations.GetAsync(orgId, request.EntityId, ct) is { } quotation)
                {
                    quotation.Status = approved ? "ready" : "rejected";
                    await quotations.UpdateAsync(quotation, ct);
                }
                break;
            case "maintenance_task":
                // The work is already done; the approval is for its cost (B-021).
                if (await tasks.GetAsync(orgId, request.EntityId, ct) is { Status: "awaiting_approval" } task)
                {
                    var now = DateTime.UtcNow;
                    if (approved)
                    {
                        task.Status = "completed";
                        task.CompletedAt = now;
                        task.RespondedAt ??= task.StartedAt ?? now;
                        if (task.TenantRequestId is { } tenantRequest)
                            await factory.ExecuteAsync(
                                "UPDATE tenant_requests SET status = 'resolved', resolved_at = COALESCE(resolved_at, (NOW() AT TIME ZONE 'UTC')) WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                                new { Id = tenantRequest, OrgId = orgId }, ct);
                    }
                    else
                    {
                        // Back to the technician; completing again asks for approval again.
                        task.Status = "in_progress";
                        task.ApprovalRequestId = null;
                    }
                    await tasks.UpdateAsync(task, ct);
                    await factory.ExecuteAsync("""
                        INSERT INTO maintenance_updates (id, org_id, task_id, note, status_after, by_user, created_at)
                        VALUES (gen_random_uuid()::text, @OrgId, @TaskId, @Note, @Status, @User, (NOW() AT TIME ZONE 'UTC'))
                        """, new
                    {
                        OrgId = orgId, TaskId = task.Id, Status = task.Status, User = decidedBy,
                        Note = approved
                            ? $"Cost ₹{request.Amount:N0} approved{(string.IsNullOrWhiteSpace(decision.Note) ? "" : ". " + decision.Note.Trim())}"
                            : $"Cost rejected: {decision.Note?.Trim() ?? "no reason given"}"
                    }, ct);
                }
                break;
            case "purchase_request":
                await factory.ExecuteAsync(
                    "UPDATE purchase_requests SET status = @Status, decided_note = @Note WHERE id = @Id AND org_id = @OrgId AND status = 'submitted'",
                    new { Status = approved ? "approved" : "rejected", Note = decision.Note?.Trim(), Id = request.EntityId, OrgId = orgId }, ct);
                break;
            case "refund":
                if (await refunds.GetAsync(orgId, request.EntityId, ct) is { } refund)
                {
                    refund.Status = approved ? "approved" : "rejected";
                    await refunds.UpdateAsync(refund, ct);
                }
                break;
            case "space_allocation":
                if (await allocations.GetAsync(orgId, request.EntityId, ct) is { } allocation)
                {
                    allocation.Status = approved ? "draft" : "rejected";
                    await allocations.UpdateAsync(allocation, ct);
                }
                break;
        }

        await notifications.NotifyAsync(orgId, request.RequestedBy, "operations",
            approved ? "Request approved" : "Request rejected",
            decision.Note ?? $"Your {request.EntityType.Replace('_', ' ')} request was {request.Status}.",
            request.EntityType, request.EntityId, ct);

        await audit.WriteAsync(orgId, decidedBy, "approvals", approved ? "approved" : "rejected",
            request.EntityType, request.EntityId,
            $"Approval {request.Status} for {request.EntityType} (₹{request.Amount:N0})", ct: ct);

        return ServiceResult.Success();
    }
}
