using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Facilio.API.Controllers;

/// <summary>The public tenant portal behind a building link (/portal/{token}).</summary>
[ApiController]
[AllowAnonymous]
[Route("api/v1/public/portal")]
public sealed class PublicServicePortalController(ServicePortalService portal) : ControllerBase
{
    [HttpGet("{token}")]
    [EnableRateLimiting(SiteRateLimits.Assistant)]
    public async Task<IActionResult> Info(string token, CancellationToken ct)
    {
        var info = await portal.InfoAsync(token, ct);
        return info is null
            ? NotFound(new ApiError { Code = "not_found", Message = "This portal link is not valid any more." })
            : Ok(info);
    }

    [HttpPost("{token}/attachments")]
    [EnableRateLimiting(SiteRateLimits.Forms)]
    [RequestSizeLimit(15 * 1024 * 1024)]
    public async Task<IActionResult> Upload(string token, IFormFile? file, CancellationToken ct)
    {
        if (file is null) return BadRequest(new ApiError { Code = "validation", Message = "Choose a file to upload." });
        await using var stream = file.OpenReadStream();
        return ApiResult.From(await portal.UploadAttachmentAsync(token, stream, file.FileName, file.Length, ct), 201);
    }

    /// <summary>A requester checks their request: reference plus the email or phone they gave.</summary>
    [HttpGet("{token}/requests/{reference}")]
    [EnableRateLimiting(SiteRateLimits.Forms)]
    public async Task<IActionResult> Status(string token, string reference, [FromQuery] string? contact, CancellationToken ct) =>
        ApiResult.From(await portal.StatusAsync(token, reference, contact ?? string.Empty, ct));

    [HttpPost("{token}/requests")]
    [EnableRateLimiting(SiteRateLimits.Forms)]
    public async Task<IActionResult> Submit(string token, [FromBody] PortalRequest request, CancellationToken ct) =>
        ApiResult.From(await portal.SubmitAsync(token, request, ct), 201);
}

/// <summary>Console inbox for service requests plus the building portal link.</summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class ServiceRequestsController(ServicePortalService portal) : ControllerBase
{
    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("service-requests")]
    public async Task<IActionResult> List([FromQuery] ServiceRequestQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await portal.ListAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("service-requests/kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await portal.KpisAsync(orgId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("service-requests/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await portal.GetAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPut("service-requests/{id:guid}/status")]
    public async Task<IActionResult> Status(Guid id, [FromBody] ServiceRequestStatusRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await portal.SetStatusAsync(orgId, id, request.Status, userId, ct));
    }

    /// <summary>Returns (and first-time creates) the public link for a building.</summary>
    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpGet("buildings/{id:guid}/portal")]
    public async Task<IActionResult> PortalLink(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await portal.EnsurePortalAsync(orgId, id, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
