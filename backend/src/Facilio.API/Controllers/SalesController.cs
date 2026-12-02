using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class SalesController(QuotationService quotations, DirectoryService directory)
    : ControllerBase
{
    // ── Quotations ───────────────────────────────────────────────────
    [RequirePermission(Permissions.QuotationsView)]
    [HttpGet("quotations")]
    public async Task<IActionResult> List([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListQuotationsAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.QuotationsView)]
    [HttpGet("quotations/summary")]
    public async Task<IActionResult> Summary(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await quotations.GetSummaryAsync(orgId, ct));
    }

    [RequirePermission(Permissions.QuotationsView)]
    [HttpGet("quotations/followups")]
    public async Task<IActionResult> Followups([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await quotations.GetFollowupsAsync(orgId, CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.QuotationsView)]
    [HttpGet("quotations/{id:guid}")]
    public async Task<IActionResult> Detail(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await quotations.GetDetailAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.QuotationsCreate)]
    [HttpPost("quotations")]
    public async Task<IActionResult> Create([FromBody] QuotationCreateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await quotations.CreateAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.QuotationsEdit)]
    [HttpPut("quotations/{id:guid}/items")]
    public async Task<IActionResult> ReplaceItems(Guid id, [FromBody] QuotationItemsRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await quotations.ReplaceItemsAsync(orgId, id, request.Items,
            request.DiscountPct, request.TaxPct, userId, ct));
    }

    [RequirePermission(Permissions.QuotationsEdit)]
    [HttpPost("quotations/{id:guid}/send")]
    public async Task<IActionResult> Send(Guid id, [FromBody] QuotationSendRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await quotations.SendAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.QuotationsEdit)]
    [HttpPost("quotations/{id:guid}/status")]
    public async Task<IActionResult> SetStatus(Guid id, [FromBody] QuotationStatusRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await quotations.SetStatusAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.QuotationsApprove)]
    [HttpPost("quotations/{id:guid}/escalate")]
    public async Task<IActionResult> Escalate(Guid id, [FromBody] ReasonNoteRequest? request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await quotations.EscalateAsync(orgId, id, userId, request?.Note, ct));
    }

    // ── Leases ───────────────────────────────────────────────────────
    [RequirePermission(Permissions.BillingView)]
    [HttpGet("leases")]
    public async Task<IActionResult> Leases([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListLeasesAsync(orgId, CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("leases/{id:guid}")]
    public async Task<IActionResult> Lease(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var lease = await directory.GetLeaseAsync(orgId, id, ct);
        return lease is null ? NotFound() : Ok(lease);
    }

    [RequirePermission(Permissions.BillingCreate)]
    [HttpPost("leases")]
    public async Task<IActionResult> CreateLease([FromBody] Lease lease, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateLeaseAsync(orgId, userId, lease, ct), 201);
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
