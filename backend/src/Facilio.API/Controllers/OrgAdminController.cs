using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Settings › Organisation (milestone L): modules, numbering and branding. Owner changes; Admin looks.</summary>
[ApiController]
[Authorize]
[Route("api/v1/organisation")]
public sealed class OrgAdminController(OrgAdminService admin) : ControllerBase
{
    [RequirePermission(Permissions.SettingsOrgView)]
    [HttpGet("modules")]
    public async Task<IActionResult> Modules(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await admin.ModulesAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsOrgEdit)]
    [HttpPut("modules")]
    public async Task<IActionResult> SaveModules([FromBody] OrgModulesRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await admin.SaveModulesAsync(orgId, userId, request, ct));
    }

    [RequirePermission(Permissions.SettingsOrgView)]
    [HttpGet("numbering")]
    public async Task<IActionResult> Numbering(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await admin.NumberingAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsOrgEdit)]
    [HttpPut("numbering")]
    public async Task<IActionResult> SaveNumbering([FromBody] NumberFormatRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await admin.SaveNumberingAsync(orgId, userId, request, ct));
    }

    /// <summary>Everyone signed in reads the branding (the console shows the logo and name).</summary>
    [HttpGet("branding")]
    public async Task<IActionResult> Branding(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await admin.BrandingAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsOrgEdit)]
    [HttpPut("branding")]
    public async Task<IActionResult> SaveBranding([FromBody] BrandingRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await admin.SaveBrandingAsync(orgId, userId, request, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
