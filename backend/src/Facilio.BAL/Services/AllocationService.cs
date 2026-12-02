using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

public sealed class AllocationService(
    CrudRepository<SpaceAllocation> allocations,
    CrudRepository<Space> spaces,
    CrudRepository<Lease> leases,
    CrudRepository<LeaseSpace> leaseSpaces,
    CrudRepository<Customer> customers,
    NumberingService numbering,
    ApprovalService approvals,
    NotificationService notifications,
    AuditService audit,
    MySqlConnectionFactory factory)
{
    public async Task<ServiceResult<SpaceAllocation>> CreateDraftAsync(Guid orgId, Guid userId, Guid customerId,
        Guid spaceId, Guid? quotationId, Guid? requirementId, CancellationToken ct = default)
    {
        if (await customers.GetAsync(orgId, customerId, ct) is null)
            return ServiceResult<SpaceAllocation>.Fail("invalid_customer", "Choose an existing company.", 400);
        var space = await spaces.GetAsync(orgId, spaceId, ct);
        if (space is null) return ServiceResult<SpaceAllocation>.Fail("invalid_space", "Space not found.", 400);
        if (space.Status is "blocked" or "maintenance")
            return ServiceResult<SpaceAllocation>.Fail("space_unavailable",
                $"Space {space.Code} is {space.Status} and cannot be allocated.", 409);

        var draft = await allocations.InsertAsync(new SpaceAllocation
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            CustomerId = customerId,
            SpaceId = spaceId,
            QuotationId = quotationId,
            RequirementId = requirementId,
            Status = "draft",
            CreatedBy = userId
        }, ct);

        space.Status = "reserved";
        await spaces.UpdateAsync(space, ct);
        await audit.WriteAsync(orgId, userId, "allocations", "created", "space_allocations", draft.Id,
            $"Draft allocation for space {space.Code}", ct: ct);

        return ServiceResult<SpaceAllocation>.Success(draft);
    }

    public async Task<ServiceResult<SpaceAllocation>> ConfirmAsync(Guid orgId, Guid userId, Guid id,
        AllocationConfirmRequest request, CancellationToken ct = default)
    {
        var allocation = await allocations.GetAsync(orgId, id, ct);
        if (allocation is null) return ServiceResult<SpaceAllocation>.Fail("not_found", "Allocation not found.", 404);
        if (allocation.Status == "allocated")
            return ServiceResult<SpaceAllocation>.Fail("already_allocated", "This allocation is already complete.", 409);
        if (allocation.Status == "pending_approval")
            return ServiceResult<SpaceAllocation>.Fail("approval_pending",
                "Waiting for reallocation approval before this can be applied.", 409);

        var space = await spaces.GetAsync(orgId, allocation.SpaceId, ct);
        if (space is null) return ServiceResult<SpaceAllocation>.Fail("invalid_space", "Space not found.", 404);

        // BR-01: one active allocation per space. Moving an occupied space between
        // companies needs approval when the reallocation rule is on.
        if (space.Status == "occupied" && space.CurrentCustomerId != allocation.CustomerId)
        {
            var evaluation = await approvals.EvaluateAsync(orgId, "space_reallocation", 0, space.BuildingId, ct);
            if (evaluation.Required && allocation.ApprovalRequestId is null)
            {
                var approval = await approvals.CreateAsync(orgId, evaluation.Rule, "space_allocation", id, userId,
                    0, ct);
                allocation.ApprovalRequestId = approval.Id;
                allocation.Status = "pending_approval";
                await allocations.UpdateAsync(allocation, ct);
                return ServiceResult<SpaceAllocation>.Success(allocation);
            }
        }

        var start = request.StartDate ?? DateTime.UtcNow.Date;
        var rent = request.MonthlyRent > 0 ? request.MonthlyRent : space.BaseRent;

        if (request.CreateLease)
        {
            var leaseNo = await numbering.NextAsync(orgId, "leases", "lease_no", "LSE", 4, true, ct);
            var lease = await leases.InsertAsync(new Lease
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                LeaseNo = leaseNo,
                CustomerId = allocation.CustomerId,
                QuotationId = allocation.QuotationId,
                Status = "active",
                StartDate = start,
                EndDate = start.AddMonths(Math.Max(request.LeaseTermMonths, 1)),
                BillingCycle = "monthly",
                MonthlyRent = rent,
                SecurityDeposit = request.SecurityDeposit > 0 ? request.SecurityDeposit : rent * 3,
                EscalationPct = 5,
                CreatedBy = userId
            }, ct);

            await leaseSpaces.InsertAsync(new LeaseSpace
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                LeaseId = lease.Id,
                SpaceId = space.Id,
                Rent = rent,
                FromDate = start
            }, ct);
        }

        space.Status = "occupied";
        space.CurrentCustomerId = allocation.CustomerId;
        space.VacantSince = null;
        await spaces.UpdateAsync(space, ct);

        allocation.Status = "allocated";
        allocation.AllocatedAt = DateTime.UtcNow;
        await allocations.UpdateAsync(allocation, ct);

        var customer = await customers.GetAsync(orgId, allocation.CustomerId, ct);
        if (customer is not null && customer.Status == "prospect")
        {
            customer.Status = "active";
            await customers.UpdateAsync(customer, ct);
        }

        await notifications.NotifyOrganisationAsync(orgId, "companies", "Space allocated",
            $"Space {space.Code} allocated to {customer?.Name ?? "the customer"}.", "space_allocations", id, ct);
        await audit.WriteAsync(orgId, userId, "allocations", "approved", "space_allocations", id,
            $"Space {space.Code} allocated", ct: ct);

        return ServiceResult<SpaceAllocation>.Success(allocation);
    }

    public async Task<ServiceResult> CancelAsync(Guid orgId, Guid userId, Guid id, CancellationToken ct = default)
    {
        var allocation = await allocations.GetAsync(orgId, id, ct);
        if (allocation is null) return ServiceResult.Fail("not_found", "Allocation not found.", 404);

        allocation.Status = "cancelled";
        await allocations.UpdateAsync(allocation, ct);

        var space = await spaces.GetAsync(orgId, allocation.SpaceId, ct);
        if (space is not null && space.Status == "reserved")
        {
            space.Status = "available";
            space.VacantSince ??= DateTime.UtcNow.Date;
            await spaces.UpdateAsync(space, ct);
        }

        await audit.WriteAsync(orgId, userId, "allocations", "cancelled", "space_allocations", id,
            "Allocation cancelled", ct: ct);
        return ServiceResult.Success();
    }

    public async Task<IReadOnlyList<SpaceMatch>> GetMatchesAsync(Guid orgId, decimal area, Guid? typeId,
        Guid? floorId, Guid? buildingId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT id, code, building_id, area_sqft, base_rent, status
            FROM spaces
            WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'available'
              AND (@BuildingId IS NULL OR building_id = @BuildingId)
            ORDER BY ABS(area_sqft - @Area) ASC
            LIMIT 20
            """;
        var rows = (await factory.QueryAsync<SpaceMatch>(sql,
            new { OrgId = orgId, Area = area, BuildingId = buildingId }, ct)).ToList();

        foreach (var match in rows)
        {
            var score = 100;
            var reasons = new List<string>();
            var delta = Math.Abs(match.AreaSqft - area);
            var deltaPct = area == 0 ? 0 : delta * 100 / area;
            if (deltaPct > 20) { score -= 25; reasons.Add("area differs by more than 20%"); }
            if (match.AreaSqft < area) { score -= 10; reasons.Add("smaller than required"); }
            match.Score = Math.Max(score, 40);
            match.Reason = reasons.Count == 0 ? "Closest fit to the requirement" : string.Join(", ", reasons);
        }
        _ = typeId;
        _ = floorId;
        return rows;
    }

    public async Task<object> SummarizeAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT status AS Status, COUNT(1) AS Count, COALESCE(SUM(area_sqft), 0) AS Area
            FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL GROUP BY status
            """;
        var rows = await factory.QueryAsync<dynamic>(sql, new { OrgId = orgId }, ct);
        var totalSpaces = await factory.ScalarAsync<int>(
            "SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL", new { OrgId = orgId }, ct);
        var totalArea = await factory.ScalarAsync<decimal>(
            "SELECT COALESCE(SUM(area_sqft), 0) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL",
            new { OrgId = orgId }, ct);
        return new { byStatus = rows, totalSpaces, totalAreaSqft = totalArea };
    }
}
