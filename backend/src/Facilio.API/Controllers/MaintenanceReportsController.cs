using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Utils.Mail;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>
/// Maintenance reports (milestone K). People with reports.view see all work;
/// anyone else with maintenance.view sees a report of the work in their own
/// scope (a technician's own work). Exports need reports.export or maintenance.export.
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1/maintenance-reports")]
public sealed class MaintenanceReportsController(MaintenanceReportService reports, AuthRepository auth, MailOptions mail) : ControllerBase
{
    private async Task<WorkOrderScope> ScopeAsync(Guid orgId, Guid userId, CancellationToken ct)
    {
        // Reports are a read-only view across the organisation for report users (Viewer, Accountant);
        // otherwise the person's work order scope applies.
        if (await auth.HasPermissionAsync(orgId, userId, Permissions.ReportsView, ct))
            return new WorkOrderScope(userId, "all");
        var rule = await auth.GetScopeAsync(orgId, userId, Permissions.MaintenanceView, ct) ?? "assigned";
        return new WorkOrderScope(userId, rule);
    }

    [RequirePermission(Permissions.ReportsView, Permissions.MaintenanceView)]
    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] MaintenanceReportQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await reports.GetAsync(orgId, query, await ScopeAsync(orgId, userId, ct), ct));
    }

    [RequirePermission(Permissions.ReportsExport, Permissions.MaintenanceExport)]
    [HttpGet("export")]
    public async Task<IActionResult> Export([FromQuery] MaintenanceReportQuery query, [FromQuery] string section = "summary",
        CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var result = await reports.ExportAsync(orgId, query, await ScopeAsync(orgId, userId, ct), section, ct);
        if (!result.Ok) return ApiResult.From(result);
        return File(result.Value!, "text/csv", $"maintenance-{section.Trim().ToLowerInvariant()}.csv");
    }

    [RequirePermission(Permissions.ReportsView, Permissions.MaintenanceView)]
    [HttpGet("subscription")]
    public async Task<IActionResult> Subscription(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await reports.GetSubscriptionAsync(orgId, userId, mail.Enabled, ct));
    }

    [RequirePermission(Permissions.ReportsView, Permissions.MaintenanceView)]
    [HttpPut("subscription")]
    public async Task<IActionResult> SaveSubscription([FromBody] ReportSubscriptionRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await reports.SaveSubscriptionAsync(orgId, userId, request, mail.Enabled, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
