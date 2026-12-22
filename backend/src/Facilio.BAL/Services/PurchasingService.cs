using Facilio.Utils.Formatting;
using Facilio.Utils.Mail;
using System.Text;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;

namespace Facilio.BAL.Services;

/// <summary>
/// Purchase requests (draft → submitted → approved/rejected → ordered),
/// purchase orders (draft → sent → partially received → received) and goods
/// receipts that put stock into the store at the price paid.
/// </summary>
public sealed class PurchasingService(
    NumberingService numbering,
    ApprovalService approvals,
    InventoryService inventory,
    NotificationService notifications,
    FileService files,
    AuditService audit,
    DbConnectionFactory factory,
    IEmailSender mail,
    MailOptions mailOptions,
    OrgAdminService admin)
{
    // ---------------------------------------------------- purchase requests

    private const string PrSelect = """
        SELECT r.id, r.pr_no, r.status, r.source, r.building_id, b.name AS building_name, r.store_id, s.name AS store_name,
               r.task_id, t.task_no, r.needed_by, r.reason, r.total_estimate, r.requested_by, u.full_name AS requested_by_name,
               r.approval_request_id, r.decided_note, r.created_at,
               (SELECT COUNT(1) FROM purchase_request_lines l WHERE l.pr_id = r.id) AS line_count,
               (SELECT po.id FROM purchase_orders po WHERE po.pr_id = r.id AND po.status <> 'cancelled' LIMIT 1) AS po_id,
               (SELECT po.po_no FROM purchase_orders po WHERE po.pr_id = r.id AND po.status <> 'cancelled' LIMIT 1) AS po_no
        FROM purchase_requests r
        LEFT JOIN buildings b ON b.id = r.building_id
        LEFT JOIN stores s ON s.id = r.store_id
        LEFT JOIN maintenance_tasks t ON t.id = r.task_id
        LEFT JOIN users u ON u.id = r.requested_by
        """;

    public async Task<PagedResult<PrListItem>> ListRequestsAsync(Guid orgId, PurchaseListQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("r.org_id = @OrgId");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            where.Append(" AND r.status IN @Statuses");
            p.Add("Statuses", query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (r.pr_no ILIKE @Search OR r.reason ILIKE @Search OR EXISTS (SELECT 1 FROM purchase_request_lines l WHERE l.pr_id = r.id AND l.description ILIKE @Search))");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        return await PageAsync<PrListItem>(PrSelect, "FROM purchase_requests r", where.ToString(), "array_position(ARRAY['submitted','draft','approved','ordered','rejected','cancelled'], r.status), r.created_at DESC", query, p, ct);
    }

    public async Task<ServiceResult<PrDetail>> GetRequestAsync(Guid orgId, Guid id, Guid? viewer = null, CancellationToken ct = default)
    {
        var pr = await factory.QuerySingleAsync<PrListItem>($"{PrSelect} WHERE r.org_id = @OrgId AND r.id = @Id", new { OrgId = orgId, Id = id }, ct);
        if (pr is null) return ServiceResult<PrDetail>.Fail("not_found", "Purchase request not found.", 404);
        var lines = await factory.QueryAsync<PurchaseLineDto>("""
            SELECT l.id, l.item_id, i.sku, l.description, l.quantity, l.unit, l.est_unit_cost AS unit_cost, 0 AS received_qty
            FROM purchase_request_lines l LEFT JOIN inventory_items i ON i.id = l.item_id
            WHERE l.pr_id = @Id ORDER BY l.sort_order
            """, new { Id = id }, ct);
        string[] actions = pr.Status switch
        {
            "draft" => ["edit", "submit", "cancel"],
            "submitted" => ["decide", "cancel"],
            "approved" => ["order", "cancel"],
            _ => []
        };
        return ServiceResult<PrDetail>.Success(new PrDetail { Request = pr, Lines = lines.ToList(), Actions = actions });
    }

    public async Task<ServiceResult<PrDetail>> SaveRequestAsync(Guid orgId, Guid? id, PrRequest request, Guid userId, string source = "manual",
        CancellationToken ct = default)
    {
        var lines = await CleanLinesAsync(orgId, request.Lines, ct);
        if (lines.Error is { } error) return ServiceResult<PrDetail>.Fail("validation", error, 400);
        if (request.StoreId is { } store && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM stores WHERE id = @Id AND org_id = @OrgId", new { Id = store, OrgId = orgId }, ct) == 0)
            return ServiceResult<PrDetail>.Fail("validation", "Choose a store.", 400);
        if (request.TaskId is { } task && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM maintenance_tasks WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = task, OrgId = orgId }, ct) == 0)
            return ServiceResult<PrDetail>.Fail("validation", "That work order does not exist.", 400);
        if (request.BuildingId is { } building && await factory.ScalarAsync<long>("SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = building, OrgId = orgId }, ct) == 0)
            return ServiceResult<PrDetail>.Fail("validation", "Choose a building.", 400);
        var total = lines.Lines.Sum(l => l.Quantity * l.UnitCost);

        var prId = id ?? Guid.NewGuid();
        await using var db = await factory.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        if (id is { } existing)
        {
            var status = await db.ExecuteScalarAsync<string>("SELECT status FROM purchase_requests WHERE id = @Id AND org_id = @OrgId FOR UPDATE",
                new { Id = existing, OrgId = orgId }, tx);
            if (status is null) return ServiceResult<PrDetail>.Fail("not_found", "Purchase request not found.", 404);
            if (status != "draft") return ServiceResult<PrDetail>.Fail("state", "Only draft requests can be changed.", 409);
            await db.ExecuteAsync("""
                UPDATE purchase_requests SET building_id = @BuildingId, store_id = @StoreId, task_id = @TaskId, needed_by = @NeededBy,
                       reason = @Reason, total_estimate = @Total WHERE id = @Id
                """, new { request.BuildingId, request.StoreId, request.TaskId, NeededBy = request.NeededBy?.Date, Reason = Trim(request.Reason, 1000), Total = total, Id = existing }, tx);
            await db.ExecuteAsync("DELETE FROM purchase_request_lines WHERE pr_id = @Id", new { Id = existing }, tx);
        }
        else
        {
            await db.ExecuteAsync("""
                INSERT INTO purchase_requests (id, org_id, pr_no, building_id, store_id, task_id, status, source, needed_by, reason, total_estimate, requested_by)
                VALUES (@Id, @OrgId, @No, @BuildingId, @StoreId, @TaskId, 'draft', @Source, @NeededBy, @Reason, @Total, @User)
                """, new
            {
                Id = prId, OrgId = orgId, No = await numbering.NextAsync(orgId, "purchase_requests", "pr_no", "PR", 5, false, ct),
                request.BuildingId, request.StoreId, request.TaskId, Source = source, NeededBy = request.NeededBy?.Date,
                Reason = Trim(request.Reason, 1000), Total = total, User = userId
            }, tx);
        }
        var order = 0;
        foreach (var line in lines.Lines)
            await db.ExecuteAsync("""
                INSERT INTO purchase_request_lines (id, org_id, pr_id, item_id, description, quantity, unit, est_unit_cost, sort_order)
                VALUES (gen_random_uuid()::text, @OrgId, @PrId, @ItemId, @Description, @Quantity, @Unit, @UnitCost, @Order)
                """, new { OrgId = orgId, PrId = prId, line.ItemId, line.Description, line.Quantity, line.Unit, line.UnitCost, Order = ++order }, tx);
        await tx.CommitAsync(ct);
        await audit.WriteAsync(orgId, userId, "inventory", id is null ? "created" : "updated", "purchase_requests", prId, "Purchase request saved", ct: ct);
        return await GetRequestAsync(orgId, prId, userId, ct);
    }

    /// <summary>Submits for approval; under the purchase_request threshold it is approved at once.</summary>
    public async Task<ServiceResult<PrDetail>> SubmitRequestAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var detail = await GetRequestAsync(orgId, id, userId, ct);
        if (!detail.Ok) return detail;
        var pr = detail.Value!.Request;
        if (pr.Status != "draft") return ServiceResult<PrDetail>.Fail("state", "Only draft requests can be submitted.", 409);
        if (detail.Value.Lines.Count == 0) return ServiceResult<PrDetail>.Fail("validation", "Add at least one line.", 400);

        var evaluation = await approvals.EvaluateAsync(orgId, "purchase_request", pr.TotalEstimate, pr.BuildingId, ct);
        if (evaluation.Required)
        {
            var request = await approvals.CreateAsync(orgId, evaluation.Rule, "purchase_request", id, userId, pr.TotalEstimate, ct);
            await factory.ExecuteAsync("UPDATE purchase_requests SET status = 'submitted', approval_request_id = @Approval WHERE id = @Id",
                new { Approval = request.Id, Id = id }, ct);
        }
        else
        {
            await factory.ExecuteAsync("UPDATE purchase_requests SET status = 'approved', decided_note = 'Below the approval limit' WHERE id = @Id", new { Id = id }, ct);
        }
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "purchase_requests", id, $"Purchase request {pr.PrNo} submitted", ct: ct);
        return await GetRequestAsync(orgId, id, userId, ct);
    }

    /// <summary>Approve or reject through the shared approval request (a requester cannot approve their own).</summary>
    public async Task<ServiceResult<PrDetail>> DecideRequestAsync(Guid orgId, Guid id, DecisionRequest decision, Guid userId, CancellationToken ct = default)
    {
        var detail = await GetRequestAsync(orgId, id, userId, ct);
        if (!detail.Ok) return detail;
        var pr = detail.Value!.Request;
        if (pr.Status != "submitted" || pr.ApprovalRequestId is not { } approvalId)
            return ServiceResult<PrDetail>.Fail("state", "This request is not waiting for approval.", 409);
        if (decision.Decision is not ("approved" or "rejected")) return ServiceResult<PrDetail>.Fail("validation", "Approve or reject.", 400);
        if (decision.Decision == "rejected" && string.IsNullOrWhiteSpace(decision.Note))
            return ServiceResult<PrDetail>.Fail("validation", "Say why it is rejected.", 400);
        var result = await approvals.DecideAsync(orgId, approvalId, userId, new ApprovalDecisionRequest { Decision = decision.Decision, Note = decision.Note }, ct);
        if (!result.Ok) return ServiceResult<PrDetail>.Fail(result.Code!, result.Message!, result.Status ?? 400);
        return await GetRequestAsync(orgId, id, userId, ct);
    }

    public async Task<ServiceResult<PrDetail>> CancelRequestAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var changed = await factory.ExecuteAsync(
            "UPDATE purchase_requests SET status = 'cancelled' WHERE id = @Id AND org_id = @OrgId AND status IN ('draft','submitted','approved')",
            new { Id = id, OrgId = orgId }, ct);
        if (changed == 0) return ServiceResult<PrDetail>.Fail("state", "This request cannot be cancelled now.", 409);
        await factory.ExecuteAsync("UPDATE approval_requests SET status = 'cancelled' WHERE entity_type = 'purchase_request' AND entity_id = @Id AND status = 'pending'",
            new { Id = id }, ct);
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "purchase_requests", id, "Purchase request cancelled", ct: ct);
        return await GetRequestAsync(orgId, id, userId, ct);
    }

    /// <summary>Turns an approved request into a draft purchase order for one vendor.</summary>
    public async Task<ServiceResult<PoDetail>> OrderRequestAsync(Guid orgId, Guid id, PrToPoRequest request, Guid userId, CancellationToken ct = default)
    {
        var detail = await GetRequestAsync(orgId, id, userId, ct);
        if (!detail.Ok) return ServiceResult<PoDetail>.Fail(detail.Code!, detail.Message!, detail.Status ?? 404);
        var pr = detail.Value!.Request;
        if (pr.Status != "approved") return ServiceResult<PoDetail>.Fail("state", "Only approved requests can be ordered.", 409);
        var storeId = request.StoreId ?? pr.StoreId;
        if (storeId is null) return ServiceResult<PoDetail>.Fail("validation", "Choose the store that receives the goods.", 400);

        var po = await SaveOrderAsync(orgId, null, new PoRequest
        {
            VendorId = request.VendorId, StoreId = storeId.Value, ExpectedDate = request.ExpectedDate ?? pr.NeededBy, TaxPercent = request.TaxPercent,
            Notes = $"From {pr.PrNo}{(string.IsNullOrWhiteSpace(pr.Reason) ? "" : ": " + pr.Reason)}",
            Lines = detail.Value.Lines.Select(l => new PurchaseLineRequest { ItemId = l.ItemId, Description = l.Description, Quantity = l.Quantity, Unit = l.Unit, UnitCost = l.UnitCost }).ToList()
        }, userId, id, ct);
        if (!po.Ok) return po;
        await factory.ExecuteAsync("UPDATE purchase_requests SET status = 'ordered' WHERE id = @Id", new { Id = id }, ct);
        if (pr.RequestedBy is { } requester && requester != userId)
            await notifications.NotifyAsync(orgId, requester, "operations", $"{pr.PrNo} ordered", $"Purchase order {po.Value!.Order.PoNo} was raised for your request.", "purchase_orders", po.Value.Order.Id, ct);
        return po;
    }

    // ------------------------------------------------------ purchase orders

    private const string PoSelect = """
        SELECT po.id, po.po_no, po.status, po.vendor_id, v.name AS vendor_name, v.email AS vendor_email, po.store_id, s.name AS store_name,
               po.pr_id, r.pr_no, po.order_date, po.expected_date, po.tax_percent, po.subtotal, po.tax_amount, po.total, po.notes, po.created_at,
               (SELECT COUNT(1) FROM purchase_order_lines l WHERE l.po_id = po.id) AS line_count,
               (po.status IN ('sent','partially_received') AND po.expected_date < (NOW() AT TIME ZONE 'UTC')::date) AS late
        FROM purchase_orders po
        JOIN vendors v ON v.id = po.vendor_id
        JOIN stores s ON s.id = po.store_id
        LEFT JOIN purchase_requests r ON r.id = po.pr_id
        """;

    public async Task<PagedResult<PoListItem>> ListOrdersAsync(Guid orgId, PurchaseListQuery query, CancellationToken ct = default)
    {
        var where = new StringBuilder("po.org_id = @OrgId");
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            where.Append(" AND po.status IN @Statuses");
            p.Add("Statuses", query.Status.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        }
        if (query.VendorId is { } vendor) { where.Append(" AND po.vendor_id = @VendorId"); p.Add("VendorId", vendor); }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (po.po_no ILIKE @Search OR v.name ILIKE @Search OR EXISTS (SELECT 1 FROM purchase_order_lines l WHERE l.po_id = po.id AND l.description ILIKE @Search))");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        return await PageAsync<PoListItem>(PoSelect, "FROM purchase_orders po", where.ToString(),
            "array_position(ARRAY['draft','sent','partially_received','received','cancelled'], po.status), po.created_at DESC", query, p, ct);
    }

    public async Task<ServiceResult<PoDetail>> GetOrderAsync(Guid orgId, Guid id, CancellationToken ct = default)
    {
        var po = await factory.QuerySingleAsync<PoListItem>($"{PoSelect} WHERE po.org_id = @OrgId AND po.id = @Id", new { OrgId = orgId, Id = id }, ct);
        if (po is null) return ServiceResult<PoDetail>.Fail("not_found", "Purchase order not found.", 404);
        var lines = await factory.QueryAsync<PurchaseLineDto>("""
            SELECT l.id, l.item_id, i.sku, l.description, l.quantity, l.unit, l.unit_cost, l.received_qty
            FROM purchase_order_lines l LEFT JOIN inventory_items i ON i.id = l.item_id WHERE l.po_id = @Id ORDER BY l.sort_order
            """, new { Id = id }, ct);
        var receipts = await factory.QueryAsync<ReceiptDto>("""
            SELECT g.id, g.receipt_no, g.received_at, u.full_name AS received_by_name, g.note, g.invoice_file_id,
                   (SELECT COUNT(1) FROM goods_receipt_lines x WHERE x.receipt_id = g.id) AS line_count
            FROM goods_receipts g LEFT JOIN users u ON u.id = g.received_by WHERE g.po_id = @Id ORDER BY g.received_at
            """, new { Id = id }, ct);
        foreach (var r in receipts) if (r.InvoiceFileId is { } f) r.InvoiceUrl = files.SignedUrl(orgId, f);
        var anyReceived = lines.Any(l => l.ReceivedQty > 0);
        string[] actions = po.Status switch
        {
            "draft" => ["edit", "send", "cancel"],
            "sent" => anyReceived ? ["receive"] : ["receive", "cancel"],
            "partially_received" => ["receive"],
            _ => []
        };
        var blocked = po.Status == "draft" ? EmailBlocked(po) : null;
        return ServiceResult<PoDetail>.Success(new PoDetail
        {
            Order = po, Lines = lines.ToList(), Receipts = receipts.ToList(), Actions = actions,
            CanEmail = po.Status == "draft" && blocked is null, EmailBlockedReason = blocked,
            OrgName = await factory.ScalarAsync<string>("SELECT name FROM organizations WHERE id = @Id", new { Id = orgId }, ct),
            StoreAddress = await factory.ScalarAsync<string>("""
                SELECT CONCAT_WS(', ', s.name, s.location, b.name, b.city) FROM stores s LEFT JOIN buildings b ON b.id = s.building_id WHERE s.id = @Id
                """, new { Id = po.StoreId }, ct)
        });
    }

    public async Task<ServiceResult<PoDetail>> SaveOrderAsync(Guid orgId, Guid? id, PoRequest request, Guid userId, Guid? prId = null,
        CancellationToken ct = default)
    {
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM vendors WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL AND status = 'active'",
                new { Id = request.VendorId, OrgId = orgId }, ct) == 0)
            return ServiceResult<PoDetail>.Fail("validation", "Choose an active vendor.", 400);
        if (await factory.ScalarAsync<long>("SELECT COUNT(1) FROM stores WHERE id = @Id AND org_id = @OrgId AND active = 1", new { Id = request.StoreId, OrgId = orgId }, ct) == 0)
            return ServiceResult<PoDetail>.Fail("validation", "Choose the store that receives the goods.", 400);
        if (request.TaxPercent is < 0 or > 100) return ServiceResult<PoDetail>.Fail("validation", "Tax must be 0 to 100%.", 400);
        var lines = await CleanLinesAsync(orgId, request.Lines, ct);
        if (lines.Error is { } error) return ServiceResult<PoDetail>.Fail("validation", error, 400);

        var subtotal = Math.Round(lines.Lines.Sum(l => l.Quantity * l.UnitCost), 2);
        var tax = Math.Round(subtotal * request.TaxPercent / 100m, 2);
        var poId = id ?? Guid.NewGuid();
        await using var db = await factory.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        var args = new
        {
            Id = poId, OrgId = orgId, request.VendorId, request.StoreId, ExpectedDate = request.ExpectedDate?.Date, request.TaxPercent,
            Subtotal = subtotal, Tax = tax, Total = subtotal + tax, Notes = Trim(request.Notes, 1000), User = userId, PrId = prId
        };
        if (id is { } existing)
        {
            var status = await db.ExecuteScalarAsync<string>("SELECT status FROM purchase_orders WHERE id = @Id AND org_id = @OrgId FOR UPDATE",
                new { Id = existing, OrgId = orgId }, tx);
            if (status is null) return ServiceResult<PoDetail>.Fail("not_found", "Purchase order not found.", 404);
            if (status != "draft") return ServiceResult<PoDetail>.Fail("state", "Only draft orders can be changed.", 409);
            await db.ExecuteAsync("""
                UPDATE purchase_orders SET vendor_id = @VendorId, store_id = @StoreId, expected_date = @ExpectedDate, tax_percent = @TaxPercent,
                       subtotal = @Subtotal, tax_amount = @Tax, total = @Total, notes = @Notes WHERE id = @Id
                """, args, tx);
            await db.ExecuteAsync("DELETE FROM purchase_order_lines WHERE po_id = @Id", new { Id = existing }, tx);
        }
        else
        {
            await db.ExecuteAsync("""
                INSERT INTO purchase_orders (id, org_id, po_no, vendor_id, store_id, pr_id, status, expected_date, tax_percent, subtotal, tax_amount, total, notes, created_by)
                VALUES (@Id, @OrgId, @No, @VendorId, @StoreId, @PrId, 'draft', @ExpectedDate, @TaxPercent, @Subtotal, @Tax, @Total, @Notes, @User)
                """, new
            {
                args.Id, args.OrgId, No = await numbering.NextAsync(orgId, "purchase_orders", "po_no", "PO", 5, false, ct), args.VendorId, args.StoreId,
                args.PrId, args.ExpectedDate, args.TaxPercent, args.Subtotal, args.Tax, args.Total, args.Notes, args.User
            }, tx);
        }
        var order = 0;
        foreach (var line in lines.Lines)
            await db.ExecuteAsync("""
                INSERT INTO purchase_order_lines (id, org_id, po_id, item_id, description, quantity, unit, unit_cost, sort_order)
                VALUES (gen_random_uuid()::text, @OrgId, @PoId, @ItemId, @Description, @Quantity, @Unit, @UnitCost, @Order)
                """, new { OrgId = orgId, PoId = poId, line.ItemId, line.Description, line.Quantity, line.Unit, line.UnitCost, Order = ++order }, tx);
        await tx.CommitAsync(ct);
        await audit.WriteAsync(orgId, userId, "inventory", id is null ? "created" : "updated", "purchase_orders", poId, "Purchase order saved", ct: ct);
        return await GetOrderAsync(orgId, poId, ct);
    }

    /// <summary>Marks the order as sent to the vendor (the printable order goes from the browser).</summary>
    /// <summary>
    /// Marks a draft order as sent. With <paramref name="email"/> the order is first
    /// emailed to the vendor; if the email cannot be sent the order stays a draft.
    /// </summary>
    public async Task<ServiceResult<PoDetail>> SendOrderAsync(Guid orgId, Guid id, Guid userId, bool email = false, CancellationToken ct = default)
    {
        string? emailedTo = null;
        if (email)
        {
            var current = await GetOrderAsync(orgId, id, ct);
            if (!current.Ok) return current;
            var d = current.Value!;
            if (d.Order.Status != "draft" || d.Lines.Count == 0)
                return ServiceResult<PoDetail>.Fail("state", "Only draft orders with at least one line can be sent.", 409);
            if (EmailBlocked(d.Order) is { } reason) return ServiceResult<PoDetail>.Fail("email_unavailable", reason, 409);
            try
            {
                var brand = await admin.EmailBrandAsync(orgId, ct);
                await mail.SendAsync(d.Order.VendorEmail!, $"Purchase order {d.Order.PoNo} from {d.OrgName}",
                    OrgAdminService.Frame(brand, OrderEmailHtml(d)), ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                return ServiceResult<PoDetail>.Fail("email_failed",
                    "The email could not be sent, so the order is still a draft. Check the mail settings and try again.", 502);
            }
            emailedTo = d.Order.VendorEmail;
        }

        var changed = await factory.ExecuteAsync("""
            UPDATE purchase_orders SET status = 'sent', order_date = COALESCE(order_date, (NOW() AT TIME ZONE 'UTC')::date), sent_at = (NOW() AT TIME ZONE 'UTC')
            WHERE id = @Id AND org_id = @OrgId AND status = 'draft' AND EXISTS (SELECT 1 FROM purchase_order_lines l WHERE l.po_id = @Id)
            """, new { Id = id, OrgId = orgId }, ct);
        if (changed == 0) return ServiceResult<PoDetail>.Fail("state", "Only draft orders with at least one line can be sent.", 409);
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "purchase_orders", id,
            emailedTo is null ? "Purchase order sent" : $"Purchase order emailed to {emailedTo}", ct: ct);
        return await GetOrderAsync(orgId, id, ct);
    }

    /// <summary>
    /// The purchase order as an email for the vendor (owner question 12): order
    /// number, delivery store, expected date, lines and totals. Every value is
    /// HTML-encoded; the organisation's branding frames it.
    /// </summary>
    public static string OrderEmailHtml(PoDetail d)
    {
        static string H(string? s) => System.Net.WebUtility.HtmlEncode(s ?? string.Empty);
        static string Money(decimal v) => H(Formatters.MoneyWithPaise(v));
        var o = d.Order;
        var sb = new System.Text.StringBuilder();
        sb.Append($"<p>Dear {H(o.VendorName)},</p><p>Please supply the items below against purchase order <strong>{H(o.PoNo)}</strong>.</p>");
        sb.Append("<table cellpadding=\"6\" cellspacing=\"0\" style=\"border-collapse:collapse;font-size:13px\">");
        sb.Append($"<tr><td style=\"color:#6b7280\">Order date</td><td>{H(Formatters.Date(o.OrderDate ?? DateTime.UtcNow))}</td></tr>");
        if (o.ExpectedDate is { } expected) sb.Append($"<tr><td style=\"color:#6b7280\">Needed by</td><td>{H(Formatters.Date(expected))}</td></tr>");
        sb.Append($"<tr><td style=\"color:#6b7280\">Deliver to</td><td>{H(d.StoreAddress)}</td></tr></table>");
        sb.Append("<table cellpadding=\"8\" cellspacing=\"0\" style=\"border-collapse:collapse;width:100%;margin-top:14px;font-size:13px\">");
        sb.Append("<tr style=\"background:#f3f4f6;text-align:left\"><th>Item</th><th style=\"text-align:right\">Quantity</th><th style=\"text-align:right\">Rate</th><th style=\"text-align:right\">Amount</th></tr>");
        foreach (var l in d.Lines)
            sb.Append($"<tr style=\"border-bottom:1px solid #e5e7eb\"><td>{H(l.Description)}{(string.IsNullOrEmpty(l.Sku) ? "" : $"<br><span style=\"color:#6b7280\">{H(l.Sku)}</span>")}</td>")
              .Append($"<td style=\"text-align:right\">{H(Formatters.Number(l.Quantity))} {H(l.Unit)}</td><td style=\"text-align:right\">{Money(l.UnitCost)}</td>")
              .Append($"<td style=\"text-align:right\">{Money(l.Quantity * l.UnitCost)}</td></tr>");
        sb.Append($"<tr><td colspan=\"3\" style=\"text-align:right\">Subtotal</td><td style=\"text-align:right\">{Money(o.Subtotal)}</td></tr>");
        sb.Append($"<tr><td colspan=\"3\" style=\"text-align:right\">GST {H(o.TaxPercent.ToString("0.##"))}%</td><td style=\"text-align:right\">{Money(o.TaxAmount)}</td></tr>");
        sb.Append($"<tr><td colspan=\"3\" style=\"text-align:right\"><strong>Total</strong></td><td style=\"text-align:right\"><strong>{Money(o.Total)}</strong></td></tr></table>");
        if (!string.IsNullOrWhiteSpace(o.Notes)) sb.Append($"<p><strong>Notes:</strong> {H(o.Notes)}</p>");
        sb.Append($"<p>Please quote {H(o.PoNo)} on your delivery note and invoice.</p><p>Regards,<br>{H(d.OrgName)}</p>");
        return sb.ToString();
    }

    /// <summary>Why the order cannot be emailed, or null when it can.</summary>
    private string? EmailBlocked(PoListItem o) =>
        !mailOptions.Enabled ? "Outgoing mail is not set up, so orders cannot be emailed yet. Print it or save it as PDF instead."
        : string.IsNullOrWhiteSpace(o.VendorEmail) ? $"{o.VendorName} has no email address. Add one in Vendors first."
        : null;

    public async Task<ServiceResult<PoDetail>> CancelOrderAsync(Guid orgId, Guid id, Guid userId, CancellationToken ct = default)
    {
        var changed = await factory.ExecuteAsync("""
            UPDATE purchase_orders SET status = 'cancelled'
            WHERE id = @Id AND org_id = @OrgId AND status IN ('draft','sent')
              AND NOT EXISTS (SELECT 1 FROM purchase_order_lines l WHERE l.po_id = @Id AND l.received_qty > 0)
            """, new { Id = id, OrgId = orgId }, ct);
        if (changed == 0) return ServiceResult<PoDetail>.Fail("state", "Orders with received goods cannot be cancelled.", 409);
        await factory.ExecuteAsync("UPDATE purchase_requests SET status = 'approved' WHERE id = (SELECT pr_id FROM purchase_orders WHERE id = @Id) AND status = 'ordered'",
            new { Id = id }, ct);
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "purchase_orders", id, "Purchase order cancelled", ct: ct);
        return await GetOrderAsync(orgId, id, ct);
    }

    /// <summary>
    /// Goods received (in part or in full): a numbered receipt, stock into the
    /// order's store at the order price, and the order status follows.
    /// </summary>
    public async Task<ServiceResult<PoDetail>> ReceiveAsync(Guid orgId, Guid id, ReceiveRequest request, Guid userId, CancellationToken ct = default)
    {
        var detail = await GetOrderAsync(orgId, id, ct);
        if (!detail.Ok) return detail;
        var po = detail.Value!.Order;
        if (po.Status is not ("sent" or "partially_received")) return ServiceResult<PoDetail>.Fail("state", "Send the order before receiving goods.", 409);
        var wanted = request.Lines.Where(l => l.Quantity > 0).ToList();
        if (wanted.Count == 0) return ServiceResult<PoDetail>.Fail("validation", "Enter what arrived.", 400);
        foreach (var line in wanted)
        {
            var poLine = detail.Value.Lines.FirstOrDefault(l => l.Id == line.PoLineId);
            if (poLine is null) return ServiceResult<PoDetail>.Fail("validation", "A line does not belong to this order.", 400);
            if (line.Quantity > poLine.Quantity - poLine.ReceivedQty)
                return ServiceResult<PoDetail>.Fail("validation", $"{poLine.Description}: only {poLine.Quantity - poLine.ReceivedQty:0.##} still to come.", 400);
        }
        if (request.InvoiceFileId is { } invoice && await files.OrgOfAsync(invoice, ct) != orgId)
            return ServiceResult<PoDetail>.Fail("validation", "Upload the invoice again.", 400);

        var receiptNo = await numbering.NextAsync(orgId, "goods_receipts", "receipt_no", "GRN", 5, false, ct);
        var result = await inventory.InTransactionAsync(async (db, tx) =>
        {
            var receiptId = Guid.NewGuid();
            await db.ExecuteAsync("""
                INSERT INTO goods_receipts (id, org_id, receipt_no, po_id, received_at, received_by, note, invoice_file_id)
                VALUES (@Id, @OrgId, @No, @PoId, (NOW() AT TIME ZONE 'UTC'), @User, @Note, @Invoice)
                """, new { Id = receiptId, OrgId = orgId, No = receiptNo, PoId = id, User = userId, Note = Trim(request.Note, 400), Invoice = request.InvoiceFileId }, tx);
            foreach (var line in wanted)
            {
                var poLine = detail.Value.Lines.First(l => l.Id == line.PoLineId);
                // Guard against a second receipt at the same moment.
                var updated = await db.ExecuteAsync(
                    "UPDATE purchase_order_lines SET received_qty = received_qty + @Qty WHERE id = @Id AND received_qty + @Qty <= quantity",
                    new { Qty = line.Quantity, Id = line.PoLineId }, tx);
                if (updated == 0) throw new StockException($"{poLine.Description} was already received by someone else.");
                await db.ExecuteAsync("INSERT INTO goods_receipt_lines (id, org_id, receipt_id, po_line_id, quantity) VALUES (gen_random_uuid()::text, @OrgId, @Receipt, @Line, @Qty)",
                    new { OrgId = orgId, Receipt = receiptId, Line = line.PoLineId, Qty = line.Quantity }, tx);
                if (poLine.ItemId is { } itemId)
                    await InventoryService.MoveAsync(db, tx, orgId, itemId, po.StoreId, "receipt", line.Quantity, 0, poLine.UnitCost, null, id,
                        $"{po.PoNo} / {receiptNo}", userId);
            }
            var remaining = await db.ExecuteScalarAsync<decimal>("SELECT COALESCE(SUM(quantity - received_qty), 0) FROM purchase_order_lines WHERE po_id = @Id", new { Id = id }, tx);
            await db.ExecuteAsync("UPDATE purchase_orders SET status = @Status WHERE id = @Id",
                new { Status = remaining <= 0 ? "received" : "partially_received", Id = id }, tx);
        }, ct);
        if (!result.Ok) return ServiceResult<PoDetail>.Fail(result.Code!, result.Message!, result.Status ?? 409);
        await audit.WriteAsync(orgId, userId, "inventory", "updated", "purchase_orders", id, $"Goods received on {po.PoNo} ({receiptNo})", ct: ct);
        return await GetOrderAsync(orgId, id, ct);
    }

    // --------------------------------------------------------------- helpers

    private sealed class ItemRef
    {
        public string Name { get; set; } = string.Empty;
        public string Sku { get; set; } = string.Empty;
        public string Unit { get; set; } = "pcs";
    }

    private sealed record CleanLine(Guid? ItemId, string Description, decimal Quantity, string Unit, decimal UnitCost);

    private async Task<(List<CleanLine> Lines, string? Error)> CleanLinesAsync(Guid orgId, List<PurchaseLineRequest> input, CancellationToken ct)
    {
        var lines = new List<CleanLine>();
        if (input.Count == 0) return (lines, "Add at least one line.");
        if (input.Count > 200) return (lines, "Up to 200 lines.");
        foreach (var line in input)
        {
            if (line.Quantity <= 0) return (lines, "Each line needs a quantity.");
            if (line.UnitCost < 0) return (lines, "Prices cannot be negative.");
            string description;
            string unit = string.IsNullOrWhiteSpace(line.Unit) ? "pcs" : line.Unit.Trim()[..Math.Min(16, line.Unit.Trim().Length)];
            if (line.ItemId is { } itemId)
            {
                var item = await factory.QuerySingleAsync<ItemRef>(
                    "SELECT name, sku, unit FROM inventory_items WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL", new { Id = itemId, OrgId = orgId }, ct);
                if (item is null) return (lines, "A line refers to an item that does not exist.");
                description = string.IsNullOrWhiteSpace(line.Description) ? $"{item.Name} ({item.Sku})" : line.Description.Trim();
                unit = item.Unit;
            }
            else
            {
                if (string.IsNullOrWhiteSpace(line.Description)) return (lines, "Describe each line or pick an item.");
                description = line.Description.Trim();
            }
            lines.Add(new CleanLine(line.ItemId, description.Length > 240 ? description[..240] : description, line.Quantity, unit, line.UnitCost));
        }
        return (lines, null);
    }

    private async Task<PagedResult<T>> PageAsync<T>(string select, string fromMarker, string where, string order, PurchaseListQuery query,
        DynamicParameters p, CancellationToken ct)
    {
        var pageSize = query.PageSize is 5 or 10 or 20 or 50 or 100 ? query.PageSize : 20;
        var page = Math.Max(1, query.Page);
        p.Add("Limit", pageSize);
        p.Add("Offset", (page - 1) * pageSize);
        var from = select[select.IndexOf(fromMarker, StringComparison.Ordinal)..];
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(1) {from} WHERE {where}", p, ct);
        var rows = await factory.QueryAsync<T>($"{select} WHERE {where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        return new PagedResult<T> { Items = rows.ToList(), Total = (int)total, Page = page, PageSize = pageSize };
    }

    private static string? Trim(string? value, int max)
    {
        var v = value?.Trim();
        return string.IsNullOrEmpty(v) ? null : v.Length > max ? v[..max] : v;
    }
}
