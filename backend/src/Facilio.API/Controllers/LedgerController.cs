using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>
/// General ledger endpoints. Ported from MetanicPlatform's
/// <c>capabilities/accounts/ledger/router.py</c>: reads need billing.view,
/// postings need billing.edit, and entries are only ever reversed.
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1/ledger")]
public sealed class LedgerController(LedgerService ledger) : ControllerBase
{
    // ── Chart of accounts ────────────────────────────────────────────────
    [RequirePermission(Permissions.BillingView)]
    [HttpGet("accounts")]
    public async Task<IActionResult> Accounts([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var result = await ledger.ListAccountsAsync(orgId, new ListQuery
        {
            Page = page,
            PageSize = pageSize,
            Search = search,
            Sort = "account_code",
            Dir = "asc"
        }, ct);
        return Ok(result);
    }

    [RequirePermission(Permissions.BillingEdit)]
    [HttpPost("accounts")]
    public async Task<IActionResult> CreateAccount([FromBody] LedgerAccountCreateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await ledger.CreateAccountAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.BillingEdit)]
    [HttpPatch("accounts/{id:guid}")]
    public async Task<IActionResult> UpdateAccount(Guid id, [FromBody] LedgerAccountUpdateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await ledger.UpdateAccountAsync(orgId, userId, id, request, ct));
    }

    // ── Journal entries ─────────────────────────────────────────────────
    [RequirePermission(Permissions.BillingView)]
    [HttpGet("entries")]
    public async Task<IActionResult> Entries([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        [FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var query = new ListQuery
        {
            Page = page,
            PageSize = pageSize,
            Search = search,
            BuildingId = building_id,
            Sort = "posted_at",
            Dir = "desc"
        };
        return Ok(await ledger.ListEntriesAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("entries/{id:guid}")]
    public async Task<IActionResult> Entry(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await ledger.GetEntryAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.BillingEdit)]
    [HttpPost("entries")]
    public async Task<IActionResult> Post([FromBody] JournalEntryCreateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await ledger.PostAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.BillingEdit)]
    [HttpPost("entries/{id:guid}/reverse")]
    public async Task<IActionResult> Reverse(Guid id, [FromBody] ReverseEntryRequest? request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await ledger.ReverseAsync(orgId, userId, id, request?.Reason, ct), 201);
    }

    // ── Reports ─────────────────────────────────────────────────────────
    [RequirePermission(Permissions.BillingView)]
    [HttpGet("trial-balance")]
    public async Task<IActionResult> TrialBalance([FromQuery] DateTime? as_of = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await ledger.GetTrialBalanceAsync(orgId, as_of, ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("accounts/{id:guid}/statement")]
    public async Task<IActionResult> Statement(Guid id, [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var end = (to ?? DateTime.UtcNow).Date;
        var start = (from ?? new DateTime(end.Year, end.Month, 1)).Date;
        return ApiResult.From(await ledger.GetStatementAsync(orgId, id, start, end, ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("reports/profit-loss")]
    public async Task<IActionResult> ProfitAndLoss([FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var end = (to ?? DateTime.UtcNow).Date;
        var start = (from ?? new DateTime(end.Year, 1, 1)).Date;
        return Ok(await ledger.GetProfitAndLossAsync(orgId, start, end, ct));
    }

    [RequirePermission(Permissions.BillingView)]
    [HttpGet("reports/cash-flow")]
    public async Task<IActionResult> CashFlow([FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var end = (to ?? DateTime.UtcNow).Date;
        var start = (from ?? new DateTime(end.Year, 1, 1)).Date;
        return Ok(await ledger.GetCashFlowAsync(orgId, start, end, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
