using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class BillingController(BillingService billing, DirectoryService directory)
    : ControllerBase
{
    // ── Invoices ─────────────────────────────────────────────────────
    [RequirePermission(Permissions.BillingView)]
    [HttpGet("invoices")]
    public async Task<IActionResult> Invoices([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListInvoicesAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("invoices/{id:guid}")]
    public async Task<IActionResult> Invoice(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await billing.GetDetailAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.BillingCreate)]
    [HttpPost("invoices")]
    public async Task<IActionResult> CreateInvoice([FromBody] InvoiceCreateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await billing.CreateAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.BillingEdit)]
    [HttpPost("invoices/{id:guid}/send")]
    public async Task<IActionResult> SendInvoice(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await billing.SendAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.BillingApprove)]
    [HttpPost("invoices/{id:guid}/cancel")]
    public async Task<IActionResult> CancelInvoice(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await billing.CancelAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.BillingCreate)]
    [HttpPost("invoices/generate")]
    public async Task<IActionResult> GenerateInvoices([FromBody] InvoiceGenerateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await billing.GenerateMonthlyAsync(orgId, userId, request, ct));
    }

    // ── Payments ─────────────────────────────────────────────────────
    [RequirePermission(Permissions.PaymentsView)]
    [HttpGet("payments")]
    public async Task<IActionResult> Payments([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListPaymentsAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.PaymentsView)]
    [HttpGet("payments/summary")]
    public async Task<IActionResult> PaymentSummary(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await billing.GetSummaryAsync(orgId, ct));
    }

    [RequirePermission(Permissions.PaymentsCreate)]
    [HttpPost("payments")]
    public async Task<IActionResult> RecordPayment([FromBody] PaymentCreateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await billing.RecordPaymentAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.PaymentsView)]
    [HttpGet("payments/{id:guid}/receipt")]
    public async Task<IActionResult> Receipt(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await billing.GetReceiptAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.PaymentsApprove)]
    [HttpPost("payments/{id:guid}/refund")]
    public async Task<IActionResult> Refund(Guid id, [FromBody] RefundRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(
            await billing.RequestRefundAsync(orgId, userId, id, request.Amount, request.Reason ?? "", ct),
            201);
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
