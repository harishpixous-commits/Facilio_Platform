using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>
/// Dashboard. Every answer is cut to what the signed-in person may open (B-040):
/// a technician sees only their own overdue work, never revenue or the pipeline.
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1/dashboard")]
public sealed class DashboardController(DashboardService dashboard, AuthRepository auth) : ControllerBase
{
    private async Task<DashboardAccess> AccessAsync(Guid orgId, Guid userId, CancellationToken ct)
    {
        var keys = await auth.GetPermissionsAsync(orgId, userId, ct);
        var rule = await auth.GetScopeAsync(orgId, userId, Permissions.MaintenanceView, ct) ?? "assigned";
        return new DashboardAccess(new HashSet<string>(keys, StringComparer.OrdinalIgnoreCase), new WorkOrderScope(userId, rule));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("summary")]
    public async Task<IActionResult> Summary([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await dashboard.GetSummaryAsync(orgId, building_id, await AccessAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("attention")]
    public async Task<IActionResult> Attention([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await dashboard.GetAttentionAsync(orgId, building_id, await AccessAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("activity")]
    public async Task<IActionResult> Activity([FromQuery] int limit = 20, CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await dashboard.GetActivityAsync(orgId, limit, await AccessAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("upcoming")]
    public async Task<IActionResult> Upcoming([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await dashboard.GetUpcomingAsync(orgId, building_id, await AccessAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.DashboardView)]
    [HttpGet("space-selling")]
    public async Task<IActionResult> SpaceSelling([FromQuery] int? year = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        // Lease income is commercial data: only people who see companies get the chart.
        if (!await auth.HasPermissionAsync(orgId, userId, Permissions.CompaniesView, ct)) return Ok(Array.Empty<ChartPoint>());
        return Ok(await dashboard.GetSpaceSellingAsync(orgId, year ?? DateTime.UtcNow.Year, ct));
    }

    /// <summary>The KPI cards as CSV (the only format offered).</summary>
    [RequirePermission(Permissions.DashboardExport)]
    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var bytes = await dashboard.ExportAsync(orgId, building_id, await AccessAsync(orgId, userId, ct), ct);
        return File(bytes, "text/csv", "dashboard.csv");
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
