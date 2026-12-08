using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Facilio.API.Controllers;

/// <summary>
/// Visitors and space booking (milestone J, V051). Visitors follow the visitors.view
/// scope (all, or "own": guests I host or registered). Everyone with bookings.create
/// books rooms and desks and cancels their own; bookings.edit manages rooms and may
/// cancel anyone's booking (with a reason the booker is told).
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class WorkplaceController(VisitorService visitors, BookingService bookings, AuthRepository auth) : ControllerBase
{
    private async Task<VisitorScope> VisitorScopeAsync(Guid orgId, Guid userId, CancellationToken ct) =>
        new(userId, await auth.GetScopeAsync(orgId, userId, Permissions.VisitorsView, ct) ?? "own");

    // -------------------------------------------------------------- visitors

    [RequirePermission(Permissions.VisitorsView)]
    [HttpGet("visitors")]
    public async Task<IActionResult> Visitors([FromQuery] VisitorQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await visitors.ListAsync(orgId, query, await VisitorScopeAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.VisitorsView)]
    [HttpGet("visitors/kpis")]
    public async Task<IActionResult> VisitorKpis([FromQuery] Guid? buildingId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await visitors.KpisAsync(orgId, buildingId, await VisitorScopeAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.VisitorsCreate)]
    [HttpGet("visitors/options")]
    public async Task<IActionResult> VisitorOptions(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await visitors.OptionsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.VisitorsExport)]
    [HttpGet("visitors/export")]
    public async Task<IActionResult> ExportVisitors([FromQuery] VisitorQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var bytes = await visitors.ExportAsync(orgId, query, await VisitorScopeAsync(orgId, userId, ct), ct);
        return File(bytes, "text/csv", "visitors.csv");
    }

    [RequirePermission(Permissions.VisitorsView)]
    [HttpGet("visitors/{id:guid}")]
    public async Task<IActionResult> Visitor(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var v = await visitors.GetAsync(orgId, id, await VisitorScopeAsync(orgId, userId, ct), ct);
        return v is null ? NotFound(new ApiError { Code = "not_found", Message = "Visitor not found." }) : Ok(v);
    }

    [RequirePermission(Permissions.VisitorsCreate)]
    [HttpPost("visitors")]
    public async Task<IActionResult> Register([FromBody] VisitorRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var canCheckIn = await auth.HasPermissionAsync(orgId, userId, Permissions.VisitorsEdit, ct);
        return ApiResult.From(await visitors.CreateAsync(orgId, userId, request, await VisitorScopeAsync(orgId, userId, ct), canCheckIn, ct), 201);
    }

    /// <summary>check-in, check-out (front desk, visitors.edit) and cancel (the host or the desk).</summary>
    [RequirePermission(Permissions.VisitorsCreate, Permissions.VisitorsEdit)]
    [HttpPost("visitors/{id:guid}/{verb:regex(^(check-in|check-out|cancel)$)}")]
    public async Task<IActionResult> Act(Guid id, string verb, [FromBody] VisitorActionRequest? request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (verb != "cancel" && !await auth.HasPermissionAsync(orgId, userId, Permissions.VisitorsEdit, ct))
            return ApiResult.Forbidden("Only the front desk can check visitors in and out.");
        return ApiResult.From(await visitors.ActAsync(orgId, id, verb.Replace('-', '_'), request ?? new VisitorActionRequest(), userId,
            await VisitorScopeAsync(orgId, userId, ct), ct));
    }

    // -------------------------------------------------------------- bookings

    [RequirePermission(Permissions.BookingsView)]
    [HttpGet("booking-resources")]
    public async Task<IActionResult> Resources([FromQuery] Guid? buildingId, [FromQuery] string? kind, [FromQuery] bool all = false,
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var includeInactive = all && await auth.HasPermissionAsync(orgId, userId, Permissions.BookingsEdit, ct);
        return Ok(await bookings.ResourcesAsync(orgId, buildingId, kind, includeInactive, ct));
    }

    [RequirePermission(Permissions.BookingsEdit)]
    [HttpPost("booking-resources")]
    public async Task<IActionResult> CreateResource([FromBody] ResourceRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await bookings.SaveResourceAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.BookingsEdit)]
    [HttpPut("booking-resources/{id:guid}")]
    public async Task<IActionResult> UpdateResource(Guid id, [FromBody] ResourceRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await bookings.SaveResourceAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.BookingsView)]
    [HttpGet("bookings")]
    public async Task<IActionResult> Day([FromQuery] BookingQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (query.Mine) return Ok(await bookings.MineAsync(orgId, userId, ct));
        var canManage = await auth.HasPermissionAsync(orgId, userId, Permissions.BookingsEdit, ct);
        return Ok(await bookings.DayAsync(orgId, query, userId, canManage, ct));
    }

    [RequirePermission(Permissions.BookingsView)]
    [HttpGet("bookings/kpis")]
    public async Task<IActionResult> BookingKpis([FromQuery] Guid? buildingId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await bookings.KpisAsync(orgId, buildingId, userId, ct));
    }

    [RequirePermission(Permissions.BookingsCreate)]
    [HttpPost("bookings")]
    public async Task<IActionResult> Book([FromBody] BookingRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await bookings.CreateAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.BookingsCreate, Permissions.BookingsEdit)]
    [HttpPost("bookings/{id:guid}/cancel")]
    public async Task<IActionResult> CancelBooking(Guid id, [FromBody] VisitorActionRequest? request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var canManage = await auth.HasPermissionAsync(orgId, userId, Permissions.BookingsEdit, ct);
        return ApiResult.From(await bookings.CancelAsync(orgId, id, userId, canManage, request?.Reason, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}

/// <summary>The pass a visitor opens on their phone (/visit/{token}); no contact details.</summary>
[ApiController]
[AllowAnonymous]
[Route("api/v1/public/visit")]
public sealed class PublicVisitorPassController(VisitorService visitors) : ControllerBase
{
    [HttpGet("{token}")]
    [EnableRateLimiting(SiteRateLimits.Assistant)]
    public async Task<IActionResult> Pass(string token, CancellationToken ct)
    {
        var pass = await visitors.PassAsync(token, ct);
        return pass is null
            ? NotFound(new ApiError { Code = "not_found", Message = "This visitor pass is not valid." })
            : Ok(pass);
    }
}
