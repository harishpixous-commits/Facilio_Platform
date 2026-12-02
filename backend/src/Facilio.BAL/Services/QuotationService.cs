using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

public sealed class QuotationService(
    CrudRepository<Quotation> quotations,
    CrudRepository<QuotationItem> items,
    CrudRepository<Customer> customers,
    CrudRepository<QuotationFollowup> followups,
    NumberingService numbering,
    ApprovalService approvals,
    NotificationService notifications,
    AuditService audit,
    MySqlConnectionFactory factory)
{
    public async Task<ServiceResult<QuotationDetail>> CreateAsync(Guid orgId, Guid userId,
        QuotationCreateRequest request, CancellationToken ct = default)
    {
        if (await customers.GetAsync(orgId, request.CustomerId, ct) is null)
            return ServiceResult<QuotationDetail>.Fail("invalid_customer", "Choose an existing company.", 400);
        if (request.Items.Count == 0)
            return ServiceResult<QuotationDetail>.Fail("no_items", "Add at least one charge line.", 400,
                new Dictionary<string, string> { ["items"] = "Add at least one charge line." });

        var totals = Calculate(request.Items, request.DiscountPct, request.TaxPct);
        var quoteNo = await numbering.NextAsync(orgId, "quotations", "quote_no", "QR", 4, true, ct);

        var quotation = await quotations.InsertAsync(new Quotation
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            QuoteNo = quoteNo,
            CustomerId = request.CustomerId,
            LeadId = request.LeadId,
            Status = "draft",
            BuildingId = request.BuildingId,
            SpaceId = request.SpaceId,
            LeaseTermMonths = request.LeaseTermMonths,
            MoveInDate = request.MoveInDate,
            Subtotal = totals.Subtotal,
            DiscountPct = totals.DiscountPct,
            TaxAmount = totals.TaxAmount,
            Total = totals.Total,
            ValidUntil = request.ValidUntil ?? DateTime.UtcNow.AddDays(14),
            OwnerId = userId,
            CreatedBy = userId
        }, ct);

        var lines = await InsertItemsAsync(orgId, quotation.Id, request.Items, ct);

        // Discount above the threshold cannot be sent until approved (doc 05 section 5).
        var evaluation = await approvals.EvaluateAsync(orgId, "quotation_discount", totals.DiscountPct,
            request.BuildingId, ct);
        if (evaluation.Required)
        {
            quotation.Status = "requested";
            await quotations.UpdateAsync(quotation, ct);
            await approvals.CreateAsync(orgId, evaluation.Rule, "quotation", quotation.Id, userId,
                totals.Total, ct);
        }

        await audit.WriteAsync(orgId, userId, "quotations", "created", "quotations", quotation.Id,
            $"Quotation {quoteNo} created for {totals.Total:N0}", ct: ct);

        return ServiceResult<QuotationDetail>.Success(new QuotationDetail
        {
            Quotation = quotation,
            Items = lines
        });
    }

    private static QuotationTotals Calculate(IEnumerable<QuotationItemDto> lines, decimal discountPct, decimal taxPct)
    {
        var subtotal = lines.Sum(l => l.Quantity * l.Rate);
        var discount = Math.Round(subtotal * discountPct / 100m, 2);
        var taxable = subtotal - discount;
        var tax = Math.Round(taxable * taxPct / 100m, 2);
        return new QuotationTotals
        {
            Subtotal = subtotal,
            DiscountPct = discountPct,
            TaxPct = taxPct,
            TaxAmount = tax,
            Total = taxable + tax
        };
    }

    private async Task<List<QuotationItem>> InsertItemsAsync(Guid orgId, Guid quotationId,
        IEnumerable<QuotationItemDto> lines, CancellationToken ct)
    {
        var result = new List<QuotationItem>();
        var order = 0;
        foreach (var line in lines)
        {
            var entity = await items.InsertAsync(new QuotationItem
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                QuotationId = quotationId,
                ChargeType = line.ChargeType,
                Description = line.Description,
                Quantity = line.Quantity,
                Rate = line.Rate,
                Frequency = line.Frequency,
                Amount = Math.Round(line.Quantity * line.Rate, 2),
                SortOrder = line.SortOrder == 0 ? ++order : line.SortOrder
            }, ct);
            result.Add(entity);
        }
        return result;
    }

    public async Task<ServiceResult<QuotationDetail>> GetDetailAsync(Guid orgId, Guid id,
        CancellationToken ct = default)
    {
        var quotation = await quotations.GetAsync(orgId, id, ct);
        if (quotation is null) return ServiceResult<QuotationDetail>.Fail("not_found", "Quotation not found.", 404);

        var detail = new QuotationDetail
        {
            Quotation = quotation,
            Items = (await items.ListAsync(orgId, new ListQuery { PageSize = 50, Sort = "sort_order", Dir = "asc" },
                "quotation_id = @Id", new { Id = id }, ct)).Items
        };

        var customer = await customers.GetAsync(orgId, quotation.CustomerId, ct);
        detail.CustomerName = customer?.Name;
        return ServiceResult<QuotationDetail>.Success(detail);
    }

    public async Task<ServiceResult<QuotationDetail>> ReplaceItemsAsync(Guid orgId, Guid id,
        List<QuotationItemDto> lines, decimal discountPct, decimal taxPct, Guid userId,
        CancellationToken ct = default)
    {
        var quotation = await quotations.GetAsync(orgId, id, ct);
        if (quotation is null) return ServiceResult<QuotationDetail>.Fail("not_found", "Quotation not found.", 404);
        if (quotation.Status is "accepted" or "rejected")
            return ServiceResult<QuotationDetail>.Fail("locked", "Accepted or rejected quotations cannot be edited.", 409);

        await factory.ExecuteAsync("DELETE FROM quotation_items WHERE quotation_id = @Id AND org_id = @OrgId",
            new { Id = id, OrgId = orgId }, ct);

        var inserted = await InsertItemsAsync(orgId, id, lines, ct);
        var totals = Calculate(lines, discountPct, taxPct);
        quotation.Subtotal = totals.Subtotal;
        quotation.DiscountPct = totals.DiscountPct;
        quotation.TaxAmount = totals.TaxAmount;
        quotation.Total = totals.Total;
        await quotations.UpdateAsync(quotation, ct);
        await audit.WriteAsync(orgId, userId, "quotations", "updated", "quotations", id,
            $"Quotation {quotation.QuoteNo} lines updated", ct: ct);

        return ServiceResult<QuotationDetail>.Success(new QuotationDetail { Quotation = quotation, Items = inserted });
    }

    public async Task<ServiceResult> SendAsync(Guid orgId, Guid id, QuotationSendRequest request, Guid userId,
        CancellationToken ct = default)
    {
        var quotation = await quotations.GetAsync(orgId, id, ct);
        if (quotation is null) return ServiceResult.Fail("not_found", "Quotation not found.", 404);
        if (quotation.Status == "requested")
            return ServiceResult.Fail("approval_pending",
                "This quotation is waiting for discount approval and cannot be sent yet.", 409);
        if (quotation.Status is "accepted" or "rejected")
            return ServiceResult.Fail("locked", "This quotation is already closed.", 409);

        quotation.Status = "sent";
        quotation.SentVia = request.Channel;
        quotation.SentAt = DateTime.UtcNow;
        await quotations.UpdateAsync(quotation, ct);

        await notifications.NotifyOrganisationAsync(orgId, "quotations", "Quotation sent",
            $"{quotation.QuoteNo} sent via {request.Channel} for ₹{quotation.Total:N0}.", "quotations", quotation.Id, ct);
        await audit.WriteAsync(orgId, userId, "quotations", "sent", "quotations", id,
            $"Quotation {quotation.QuoteNo} sent via {request.Channel}", ct: ct);

        return ServiceResult.Success();
    }

    public async Task<ServiceResult> SetStatusAsync(Guid orgId, Guid id, QuotationStatusRequest request,
        Guid userId, CancellationToken ct = default)
    {
        var status = request.Status.Trim().ToLowerInvariant().Replace(' ', '_');
        if (!Statuses.Quotation.Contains(status))
            return ServiceResult.Fail("invalid_status", $"'{request.Status}' is not a quotation status.", 400);

        var quotation = await quotations.GetAsync(orgId, id, ct);
        if (quotation is null) return ServiceResult.Fail("not_found", "Quotation not found.", 404);

        var previous = quotation.Status;
        quotation.Status = status;
        await quotations.UpdateAsync(quotation, ct);
        await audit.WriteAsync(orgId, userId, "quotations", "updated", "quotations", id,
            $"Quotation {quotation.QuoteNo}: {previous} to {status}", new { status = previous }, new { status }, ct: ct);
        return ServiceResult.Success();
    }

    public async Task<IReadOnlyList<ChartPoint>> GetSummaryAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT status AS Label, COUNT(1) AS Value, COALESCE(SUM(total), 0) AS Secondary
            FROM quotations
            WHERE org_id = @OrgId AND deleted_at IS NULL
            GROUP BY status
            """;
        return await factory.QueryAsync<ChartPoint>(sql, new { OrgId = orgId }, ct);
    }

    public async Task<ServiceResult> EscalateAsync(Guid orgId, Guid id, Guid userId, string? note,
        CancellationToken ct = default)
    {
        var quotation = await quotations.GetAsync(orgId, id, ct);
        if (quotation is null) return ServiceResult.Fail("not_found", "Quotation not found.", 404);

        await followups.InsertAsync(new QuotationFollowup
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            QuotationId = id,
            AssignedTo = quotation.OwnerId,
            Action = "escalate",
            DueAt = DateTime.UtcNow.AddDays(1),
            Note = note ?? "No response from the customer; escalate to the manager."
        }, ct);

        await notifications.NotifyAsync(orgId, quotation.OwnerId ?? userId, "quotations", "Quotation escalated",
            $"{quotation.QuoteNo} needs a follow-up call.", "quotations", id, ct);
        return ServiceResult.Success();
    }

    public Task<PagedResult<QuotationFollowup>> GetFollowupsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => followups.ListAsync(orgId, query, ct: ct);
}
