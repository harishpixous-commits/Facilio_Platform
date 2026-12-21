using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Formatting;

namespace Facilio.BAL.Services;

public sealed class BillingService(
    CrudRepository<Invoice> invoices,
    CrudRepository<InvoiceItem> invoiceItems,
    CrudRepository<Payment> payments,
    CrudRepository<Receipt> receipts,
    CrudRepository<Lease> leases,
    CrudRepository<Customer> customers,
    CrudRepository<Building> buildings,
    NumberingService numbering,
    ApprovalService approvals,
    NotificationService notifications,
    AuditService audit,
    DbConnectionFactory factory)
{
    public async Task<ServiceResult<InvoiceDetail>> CreateAsync(Guid orgId, Guid userId, InvoiceCreateRequest request,
        CancellationToken ct = default)
    {
        if (request.Items.Count == 0)
            return ServiceResult<InvoiceDetail>.Fail("no_items", "Add at least one billing line.", 400,
                new Dictionary<string, string> { ["items"] = "Add at least one billing line." });
        if (await customers.GetAsync(orgId, request.CustomerId, ct) is null)
            return ServiceResult<InvoiceDetail>.Fail("invalid_customer", "Choose an existing company.", 400);
        if (await buildings.GetAsync(orgId, request.BuildingId, ct) is null)
            return ServiceResult<InvoiceDetail>.Fail("invalid_building", "Choose an existing building.", 400);

        var billDate = request.BillDate ?? DateTime.UtcNow.Date;
        var period = Formatters.MonthBounds(request.PeriodStart ?? billDate);
        var invoiceNo = await numbering.NextInvoiceNoAsync(orgId, request.BuildingId, ct);

        var subtotal = request.Items.Sum(i => i.Quantity * i.Rate);
        var discount = Math.Round(subtotal * request.DiscountPct / 100m, 2);
        var tax = Math.Round((subtotal - discount) * request.TaxPct / 100m, 2);
        var total = subtotal - discount + tax + request.PreviousDue;

        var invoice = await invoices.InsertAsync(new Invoice
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            InvoiceNo = invoiceNo,
            CustomerId = request.CustomerId,
            BuildingId = request.BuildingId,
            LeaseId = request.LeaseId,
            Status = "draft",
            BillDate = billDate,
            DueDate = request.DueDate ?? billDate.AddDays(10),
            PeriodStart = request.PeriodStart ?? period.Start,
            PeriodEnd = request.PeriodEnd ?? period.End,
            Subtotal = subtotal,
            DiscountPct = request.DiscountPct,
            TaxAmount = tax,
            PreviousDue = request.PreviousDue,
            GrandTotal = total,
            AmountPaid = 0,
            BalanceDue = total,
            NotesInternal = request.NotesInternal,
            CreatedBy = userId
        }, ct);

        var lines = await InsertItemsAsync(orgId, invoice.Id, request.Items, ct);
        await audit.WriteAsync(orgId, userId, "billing", "created", "invoices", invoice.Id,
            $"Invoice {invoiceNo} created for ₹{total:N0}", ct: ct);

        return ServiceResult<InvoiceDetail>.Success(new InvoiceDetail { Invoice = invoice, Items = lines });
    }

    private async Task<List<InvoiceItem>> InsertItemsAsync(Guid orgId, Guid invoiceId,
        IEnumerable<InvoiceItemDto> lines, CancellationToken ct)
    {
        var result = new List<InvoiceItem>();
        var order = 0;
        foreach (var line in lines)
        {
            result.Add(await invoiceItems.InsertAsync(new InvoiceItem
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                InvoiceId = invoiceId,
                ChargeType = line.ChargeType,
                Description = line.Description,
                Quantity = line.Quantity,
                Rate = line.Rate,
                Frequency = line.Frequency,
                Amount = Math.Round(line.Quantity * line.Rate, 2),
                SpaceId = line.SpaceId,
                SortOrder = line.SortOrder == 0 ? ++order : line.SortOrder
            }, ct));
        }
        return result;
    }

    public async Task<ServiceResult<InvoiceDetail>> GetDetailAsync(Guid orgId, Guid id,
        CancellationToken ct = default)
    {
        var invoice = await invoices.GetAsync(orgId, id, ct);
        if (invoice is null) return ServiceResult<InvoiceDetail>.Fail("not_found", "Invoice not found.", 404);

        var detail = new InvoiceDetail
        {
            Invoice = invoice,
            Items = (await invoiceItems.ListAsync(orgId,
                new ListQuery { PageSize = 50, Sort = "sort_order", Dir = "asc" },
                "invoice_id = @Id", new { Id = id }, ct)).Items,
            CustomerName = (await customers.GetAsync(orgId, invoice.CustomerId, ct))?.Name,
            BuildingName = (await buildings.GetAsync(orgId, invoice.BuildingId, ct))?.Name
        };
        return ServiceResult<InvoiceDetail>.Success(detail);
    }

    public async Task<ServiceResult> SendAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var invoice = await invoices.GetAsync(orgId, id, ct);
        if (invoice is null) return ServiceResult.Fail("not_found", "Invoice not found.", 404);
        if (invoice.Status == "cancelled")
            return ServiceResult.Fail("cancelled", "A cancelled invoice cannot be sent.", 409);

        invoice.Status = invoice.DueDate < DateTime.UtcNow.Date ? "overdue" : "sent";
        await invoices.UpdateAsync(invoice, ct);
        await notifications.NotifyOrganisationAsync(orgId, "payments", "Invoice sent",
            $"{invoice.InvoiceNo} sent for ₹{invoice.GrandTotal:N0}.", "invoices", invoice.Id, ct);
        await audit.WriteAsync(orgId, userId, "billing", "sent", "invoices", id,
            $"Invoice {invoice.InvoiceNo} sent", ct: ct);
        return ServiceResult.Success();
    }

    public async Task<ServiceResult> CancelAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var invoice = await invoices.GetAsync(orgId, id, ct);
        if (invoice is null) return ServiceResult.Fail("not_found", "Invoice not found.", 404);
        if (invoice.AmountPaid > 0)
            return ServiceResult.Fail("has_payments", "Invoices with payments must be refunded, not cancelled.", 409);

        invoice.Status = "cancelled";
        invoice.BalanceDue = 0;
        await invoices.UpdateAsync(invoice, ct);
        await audit.WriteAsync(orgId, userId, "billing", "cancelled", "invoices", id,
            $"Invoice {invoice.InvoiceNo} cancelled", ct: ct);
        return ServiceResult.Success();
    }

    private sealed class BillingTerms
    {
        public decimal GstPct { get; set; } = 18m;
        public int DueDays { get; set; } = 10;
    }

    /// <summary>Monthly job/manual run: one invoice per active lease for the billing month.</summary>
    public async Task<ServiceResult<IReadOnlyList<string>>> GenerateMonthlyAsync(Guid orgId, Guid userId,
        InvoiceGenerateRequest request, CancellationToken ct = default)
    {
        var month = Formatters.MonthBounds(request.BillingMonth ?? DateTime.UtcNow.AddMonths(-1).Date);
        // Every lease, page by page (B-045: only the first 50 were billed before).
        var leasesForMonth = new List<Lease>();
        for (var page = 1; ; page++)
        {
            var batch = await leases.ListAsync(orgId, new ListQuery { Page = page, PageSize = 50 },
                "status IN ('active','expiring') AND start_date <= @MonthEnd AND end_date >= @MonthStart",
                new { MonthStart = month.Start, MonthEnd = month.End }, ct);
            leasesForMonth.AddRange(batch.Items);
            if (batch.Items.Count < 50 || leasesForMonth.Count >= batch.Total) break;
        }

        var created = new List<string>();
        foreach (var lease in leasesForMonth)
        {
            const string existsSql = """
                SELECT COUNT(1) FROM invoices
                WHERE org_id = @OrgId AND lease_id = @LeaseId AND deleted_at IS NULL
                  AND period_start = @PeriodStart
                """;
            var exists = await factory.ScalarAsync<int>(existsSql,
                new { OrgId = orgId, LeaseId = lease.Id, PeriodStart = month.Start }, ct);
            if (exists > 0) continue;

            var buildingId = await factory.QuerySingleAsync<Guid?>(
                "SELECT building_id FROM lease_spaces ls JOIN spaces s ON s.id = ls.space_id WHERE ls.lease_id = @LeaseId LIMIT 1",
                new { LeaseId = lease.Id }, ct) ?? Guid.Empty;
            if (buildingId == Guid.Empty) continue;
            if (request.BuildingId.HasValue && buildingId != request.BuildingId.Value) continue;

            var invoiceNo = request.DryRun ? "DRY-RUN" : await numbering.NextInvoiceNoAsync(orgId, buildingId, ct);
            if (request.DryRun)
            {
                created.Add($"{lease.LeaseNo} → ₹{lease.MonthlyRent:N0} for {month.Start:MMM yyyy}");
                continue;
            }

            // The building's own GST rate and payment terms (Settings › Billing), else 18% and 10 days (B-045).
            var terms = await factory.QuerySingleAsync<BillingTerms>(
                "SELECT gst_pct AS GstPct, payment_due_days AS DueDays FROM billing_settings WHERE org_id = @OrgId AND building_id = @BuildingId LIMIT 1",
                new { OrgId = orgId, BuildingId = buildingId }, ct) ?? new BillingTerms();
            var tax = Math.Round(lease.MonthlyRent * terms.GstPct / 100m, 2);
            var invoice = await invoices.InsertAsync(new Invoice
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                InvoiceNo = invoiceNo,
                CustomerId = lease.CustomerId,
                BuildingId = buildingId,
                LeaseId = lease.Id,
                Status = "draft",
                BillDate = DateTime.UtcNow.Date,
                DueDate = DateTime.UtcNow.Date.AddDays(terms.DueDays),
                PeriodStart = month.Start,
                PeriodEnd = month.End,
                Subtotal = lease.MonthlyRent,
                DiscountPct = 0,
                TaxAmount = tax,
                PreviousDue = 0,
                GrandTotal = lease.MonthlyRent + tax,
                BalanceDue = lease.MonthlyRent + tax,
                CreatedBy = userId
            }, ct);

            await InsertItemsAsync(orgId, invoice.Id,
            [
                new InvoiceItemDto
                {
                    ChargeType = "rent",
                    Description = $"Office rent - {Formatters.Month(month.Start)}",
                    Quantity = 1,
                    Rate = lease.MonthlyRent,
                    Frequency = "monthly",
                    SortOrder = 1
                }
            ], ct);

            created.Add(invoiceNo);
        }

        if (!request.DryRun && created.Count > 0)
        {
            await audit.WriteAsync(orgId, userId, "billing", "generated", "invoices", null,
                $"{created.Count} invoice(s) generated for {Formatters.Month(month.Start)}", ct: ct);
        }

        return ServiceResult<IReadOnlyList<string>>.Success(created);
    }

    public async Task<ServiceResult<Payment>> RecordPaymentAsync(Guid orgId, Guid userId,
        PaymentCreateRequest request, CancellationToken ct = default)
    {
        if (request.Amount <= 0)
            return ServiceResult<Payment>.Fail("invalid_amount", "Payment amount must be greater than zero.", 400);
        if (await customers.GetAsync(orgId, request.CustomerId, ct) is null)
            return ServiceResult<Payment>.Fail("invalid_customer", "Choose an existing company.", 400);

        var isPaid = request.Status.Equals("paid", StringComparison.OrdinalIgnoreCase);
        var paymentNo = await numbering.NextAsync(orgId, "payments", "payment_no", "PAY", 5, false, ct);

        var payment = await payments.InsertAsync(new Payment
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            PaymentNo = paymentNo,
            InvoiceId = request.InvoiceId,
            CustomerId = request.CustomerId,
            PaymentFor = request.PaymentFor,
            Method = request.Method,
            Amount = request.Amount,
            Status = request.Status,
            PaidOn = isPaid ? request.PaidOn ?? DateTime.UtcNow.Date : null,
            TransactionRef = request.TransactionRef,
            NotesInternal = request.NotesInternal,
            RecordedBy = userId,
            CreatedBy = userId
        }, ct);

        if (isPaid && request.InvoiceId is { } invoiceId)
        {
            // BR-02: keep amount_paid and balance_due in step with payments.
            const string update = """
                UPDATE invoices
                SET amount_paid = LEAST(grand_total, amount_paid + @Amount),
                    balance_due = GREATEST(0, grand_total - LEAST(grand_total, amount_paid + @Amount)),
                    status = CASE
                        WHEN GREATEST(0, grand_total - LEAST(grand_total, amount_paid + @Amount)) = 0 THEN 'paid'
                        WHEN LEAST(grand_total, amount_paid + @Amount) > 0 THEN 'partially_paid'
                        ELSE status END,
                    updated_at = (NOW() AT TIME ZONE 'UTC')
                WHERE id = @Id AND org_id = @OrgId
                """;
            await factory.ExecuteAsync(update, new { Id = invoiceId, OrgId = orgId, Amount = request.Amount }, ct);

            var receiptNo = await numbering.NextAsync(orgId, "receipts", "receipt_no", "RCPT", 5, true, ct);
            await receipts.InsertAsync(new Receipt
            {
                Id = Guid.NewGuid(),
                OrgId = orgId,
                PaymentId = payment.Id,
                ReceiptNo = receiptNo,
                CreatedBy = userId
            }, ct);
        }

        await notifications.NotifyOrganisationAsync(orgId, "payments",
            isPaid ? "Payment received" : "Payment recorded",
            $"{paymentNo} - ₹{request.Amount:N0} via {request.Method}.", "payments", payment.Id, ct);
        await audit.WriteAsync(orgId, userId, "payments", "created", "payments", payment.Id,
            $"Payment {paymentNo} of ₹{request.Amount:N0}", ct: ct);

        return ServiceResult<Payment>.Success(payment);
    }

    public async Task<ServiceResult<Receipt>> GetReceiptAsync(Guid orgId, Guid paymentId,
        CancellationToken ct = default)
    {
        var receipt = (await receipts.ListAsync(orgId, new ListQuery { PageSize = 5 },
            "payment_id = @PaymentId", new { PaymentId = paymentId }, ct)).Items.FirstOrDefault();
        return receipt is null
            ? ServiceResult<Receipt>.Fail("not_found", "No receipt has been issued for this payment.", 404)
            : ServiceResult<Receipt>.Success(receipt);
    }

    public async Task<PaymentSummaryDto> GetSummaryAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT
              COALESCE(SUM(CASE WHEN status = 'paid' THEN amount END), 0) AS Collected,
              COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END), 0) AS Pending,
              COALESCE(SUM(CASE WHEN status = 'overdue' THEN amount END), 0) AS Overdue,
              COUNT(1) AS Count
            FROM payments WHERE org_id = @OrgId AND deleted_at IS NULL
            """;
        var summary = await factory.QuerySingleAsync<PaymentSummaryDto>(sql, new { OrgId = orgId }, ct);
        return summary ?? new PaymentSummaryDto();
    }

    /// <summary>Nightly job: move sent/due invoices past their due date to overdue.</summary>
    public async Task<int> MarkOverdueAsync(Guid? orgId = null, CancellationToken ct = default)
    {
        var sql = """
            UPDATE invoices
            SET status = 'overdue', updated_at = (NOW() AT TIME ZONE 'UTC')
            WHERE deleted_at IS NULL AND status IN ('sent','due','partially_paid') AND due_date < (NOW() AT TIME ZONE 'UTC')::date
            """;
        if (orgId.HasValue) sql += " AND org_id = @OrgId";
        return await factory.ExecuteAsync(sql, new { OrgId = orgId }, ct);
    }

    public async Task<ServiceResult> RequestRefundAsync(Guid orgId, Guid userId, Guid paymentId, decimal amount,
        string reason, CancellationToken ct = default)
    {
        var payment = await payments.GetAsync(orgId, paymentId, ct);
        if (payment is null) return ServiceResult.Fail("not_found", "Payment not found.", 404);
        if (amount <= 0 || amount > payment.Amount)
            return ServiceResult.Fail("invalid_amount", "Refund cannot exceed the payment amount.", 400);

        var refundEntity = await new CrudRepository<Refund>(factory).InsertAsync(new Refund
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            PaymentId = paymentId,
            Amount = amount,
            Reason = reason,
            Status = "pending",
            CreatedBy = userId
        }, ct);

        var evaluation = await approvals.EvaluateAsync(orgId, "refund", amount, null, ct);
        if (evaluation.Required)
            await approvals.CreateAsync(orgId, evaluation.Rule, "refund", refundEntity.Id, userId, amount, ct);

        await audit.WriteAsync(orgId, userId, "payments", "refund_requested", "refunds", refundEntity.Id,
            $"Refund of ₹{amount:N0} requested for {payment.PaymentNo}", ct: ct);
        return ServiceResult.Success();
    }
}
