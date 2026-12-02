using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/dashboard")]
public sealed class DashboardController(DashboardService dashboard) : ControllerBase
{
    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await dashboard.GetSummaryAsync(orgId, building_id, ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("attention")]
    public async Task<IActionResult> Attention([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await dashboard.GetAttentionAsync(orgId, building_id, ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("activity")]
    public async Task<IActionResult> Activity([FromQuery] int limit = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await dashboard.GetActivityAsync(orgId, limit, ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("upcoming")]
    public async Task<IActionResult> Upcoming([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await dashboard.GetUpcomingAsync(orgId, building_id, ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("space-selling")]
    public async Task<IActionResult> SpaceSelling([FromQuery] int? year = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await dashboard.GetSpaceSellingAsync(orgId, year ?? DateTime.UtcNow.Year, ct));
    }

    [RequirePermission(Permissions.DashboardExport)]
    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] string format = "csv",
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var bytes = await dashboard.ExportAsync(orgId, format, ct);
        return format.Equals("xlsx", StringComparison.OrdinalIgnoreCase)
            ? File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "dashboard.xlsx")
            : File(bytes, "text/csv", "dashboard.csv");
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
