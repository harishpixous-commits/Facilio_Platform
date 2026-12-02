using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

public sealed class LeadService(
    CrudRepository<Lead> leads,
    CrudRepository<LeadActivity> activities,
    CrudRepository<Customer> customers,
    CrudRepository<CustomerContact> contacts,
    CrudRepository<SiteVisit> visits,
    NumberingService numbering,
    NotificationService notifications,
    AuditService audit,
    MySqlConnectionFactory factory)
{
    public async Task<ServiceResult> ChangeStageAsync(Guid orgId, Guid leadId, LeadStageChangeRequest request,
        Guid userId, CancellationToken ct = default)
    {
        var stage = request.Stage.Trim().ToLowerInvariant().Replace(' ', '_');
        if (!Statuses.LeadStage.Contains(stage))
            return ServiceResult.Fail("invalid_stage", $"'{request.Stage}' is not a valid pipeline stage.", 400);

        var lead = await leads.GetAsync(orgId, leadId, ct);
        if (lead is null) return ServiceResult.Fail("not_found", "Lead not found.", 404);

        var previous = lead.Stage;
        lead.Stage = stage;
        if (stage == "lost") lead.LostReason = request.LostReason;
        if (stage == "won" && lead.ConvertedCustomerId is null)
        {
            var converted = await ConvertToCustomerAsync(orgId, lead, userId, ct);
            lead.ConvertedCustomerId = converted.Id;
            lead.CustomerId = converted.Id;
        }
        await leads.UpdateAsync(lead, ct);

        await activities.InsertAsync(new LeadActivity
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            LeadId = leadId,
            ActivityType = "stage_change",
            Summary = $"Moved from {previous} to {stage}" + (request.Note is null ? "" : $": {request.Note}"),
            OccurredAt = DateTime.UtcNow,
            ByUser = userId
        }, ct);

        await audit.WriteAsync(orgId, userId, "leads", "updated", "leads", leadId,
            $"{lead.CompanyName} moved {previous} to {stage}", new { stage = previous }, new { stage }, ct: ct);

        if (stage == "won")
            await notifications.NotifyOrganisationAsync(orgId, "leads", "Lead won",
                $"{lead.CompanyName} is now a customer.", "leads", leadId, ct);

        return ServiceResult.Success();
    }

    private async Task<Customer> ConvertToCustomerAsync(Guid orgId, Lead lead, Guid userId, CancellationToken ct)
    {
        var customerNo = await numbering.NextAsync(orgId, "customers", "customer_no", "TEN", 4, false, ct);
        var customer = await customers.InsertAsync(new Customer
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            CustomerNo = customerNo,
            Name = lead.CompanyName,
            Industry = "Commercial",
            Status = "prospect",
            VerificationStatus = "pending",
            PaymentStanding = "pending",
            CreatedBy = userId
        }, ct);

        await contacts.InsertAsync(new CustomerContact
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            CustomerId = customer.Id,
            Name = lead.ContactName,
            Email = lead.Email,
            Phone = lead.Phone,
            IsPrimary = true
        }, ct);

        return customer;
    }

    public async Task<ServiceResult<LeadActivity>> AddActivityAsync(Guid orgId, Guid leadId,
        LeadActivityRequest request, Guid userId, CancellationToken ct = default)
    {
        if (await leads.GetAsync(orgId, leadId, ct) is null)
            return ServiceResult<LeadActivity>.Fail("not_found", "Lead not found.", 404);

        var activity = await activities.InsertAsync(new LeadActivity
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            LeadId = leadId,
            ActivityType = request.ActivityType,
            Summary = request.Summary,
            OccurredAt = request.OccurredAt ?? DateTime.UtcNow,
            ByUser = userId
        }, ct);
        return ServiceResult<LeadActivity>.Success(activity);
    }

    public async Task<ServiceResult<SiteVisit>> AddSiteVisitAsync(Guid orgId, Guid leadId,
        SiteVisitRequest request, Guid userId, CancellationToken ct = default)
    {
        if (await leads.GetAsync(orgId, leadId, ct) is null)
            return ServiceResult<SiteVisit>.Fail("not_found", "Lead not found.", 404);

        var visit = await visits.InsertAsync(new SiteVisit
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            LeadId = leadId,
            SpaceId = request.SpaceId,
            ScheduledAt = request.ScheduledAt,
            HostUserId = request.HostUserId ?? userId,
            Status = "scheduled",
            Notes = request.Notes
        }, ct);
        return ServiceResult<SiteVisit>.Success(visit);
    }

    public async Task<PipelineSummary> GetSummaryAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT stage AS Label, COUNT(1) AS Value, COALESCE(SUM(estimated_value), 0) AS Secondary
            FROM leads
            WHERE org_id = @OrgId AND deleted_at IS NULL
            GROUP BY stage
            """;
        var rows = (await factory.QueryAsync<ChartPoint>(sql, new { OrgId = orgId }, ct)).ToList();

        var totals = rows.Sum(r => r.Value);
        var won = rows.Where(r => r.Label == "won").Sum(r => r.Secondary ?? 0);
        var pipeline = rows.Where(r => r.Label is not ("won" or "lost")).Sum(r => r.Secondary ?? 0);
        var wonCount = rows.Where(r => r.Label == "won").Sum(r => r.Value);

        return new PipelineSummary
        {
            Stages = rows,
            PipelineValue = pipeline,
            WonValue = won,
            TotalLeads = (int)totals,
            ConversionPct = totals == 0 ? 0 : Math.Round(wonCount * 100 / totals, 1)
        };
    }
}
