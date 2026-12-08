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
public sealed class SystemController(
    ReportService reports,
    NotificationService notifications,
    AuditService audit,
    ApprovalService approvals,
    AiService ai) : ControllerBase
{
    // ── Reports and exports ──────────────────────────────────────────
    [RequirePermission(Permissions.ReportsView)]
    [HttpGet("reports/{type}")]
    public async Task<IActionResult> Report(string type, [FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();

        var filters = new Dictionary<string, string>();
        if (building_id is { } id) filters["building_id"] = id.ToString();
        return Ok(await reports.RunAsync(orgId, type, filters, ct));
    }

    [RequirePermission(Permissions.ReportsExport)]
    [HttpGet("reports/{type}/export")]
    public async Task<IActionResult> Export(string type, [FromQuery] string format = "csv",
        [FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();

        var filters = new Dictionary<string, string>();
        if (building_id is { } id) filters["building_id"] = id.ToString();

        var bytes = await reports.ExportAsync(orgId, userId, type, format, filters, ct);
        return format.Equals("xlsx", StringComparison.OrdinalIgnoreCase)
            ? File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                $"{type}.xlsx")
            : File(bytes, "text/csv", $"{type}.csv");
    }

    [RequirePermission(Permissions.ReportsExport)]
    [HttpPost("reports/exports")]
    public async Task<IActionResult> StartExport([FromBody] ExportRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return StatusCode(201, await reports.StartExportAsync(orgId, userId, request, ct));
    }

    [RequirePermission(Permissions.ReportsView)]
    [HttpGet("reports/exports")]
    public async Task<IActionResult> Exports([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await reports.ListExportsAsync(orgId, CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.ReportsView)]
    [HttpGet("reports/saved")]
    public async Task<IActionResult> Saved([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await reports.ListSavedAsync(orgId, CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.ReportsCreate)]
    [HttpPost("reports/saved")]
    public async Task<IActionResult> Save([FromBody] SavedReportRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await reports.SaveAsync(orgId, userId, request, ct), 201);
    }

    // ── Notifications ───────────────────────────────────────────────
    [RequirePermission(Permissions.NotificationsView)]
    [HttpGet("notifications")]
    public async Task<IActionResult> Inbox([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await notifications.ListAsync(orgId, userId,
            CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.NotificationsView)]
    [HttpGet("notifications/settings")]
    public async Task<IActionResult> NotificationSettings(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await notifications.GetSettingAsync(orgId, userId, ct));
    }

    [RequirePermission(Permissions.NotificationsView)]
    [HttpPost("notifications/read")]
    public async Task<IActionResult> Read([FromBody] NotificationReadRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(new { updated = await notifications.MarkReadAsync(orgId, userId, request.Ids, ct) });
    }

    [RequirePermission(Permissions.NotificationsView)]
    [HttpPost("notifications/read-all")]
    public async Task<IActionResult> ReadAll(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(new { updated = await notifications.MarkAllReadAsync(orgId, userId, ct) });
    }

    [RequirePermission(Permissions.NotificationsView)]
    [HttpGet("notifications/unread-count")]
    public async Task<IActionResult> UnreadCount(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(new { Count = await notifications.UnreadCountAsync(orgId, userId, ct) });
    }

    // Each person sets their own channels (UI spec 3.29, B-038).
    [RequirePermission(Permissions.NotificationsView)]
    [HttpPut("notifications/settings")]
    public async Task<IActionResult> SaveNotificationSettings([FromBody] NotificationDigestRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await notifications.SetDigestAsync(orgId, userId, request.Digest, ct));
    }

    [RequirePermission(Permissions.NotificationsView)]
    [HttpGet("notifications/preferences")]
    public async Task<IActionResult> Preferences(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await notifications.PreferencesAsync(orgId, userId, ct));
    }

    // Each person sets their own channels (UI spec 3.29, B-038).
    [RequirePermission(Permissions.NotificationsView)]
    [HttpPut("notifications/preferences")]
    public async Task<IActionResult> SavePreferences([FromBody] NotificationPreferencesRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await notifications.SavePreferencesAsync(orgId, userId, request.Items, ct));
    }

    // ── Audit ──────────────────────────────────────────────────────
    [RequirePermission(Permissions.SettingsAuditView)]
    [HttpGet("audit")]
    public async Task<IActionResult> AuditLog([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await audit.ListAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    // ── Approvals ─────────────────────────────────────────────────
    [RequirePermission(Permissions.SettingsApprovalView)]
    [HttpGet("approvals")]
    public async Task<IActionResult> ApprovalQueue([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await approvals.ListAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.SettingsApprovalEdit)]
    [HttpPost("approvals/{id:guid}/decide")]
    public async Task<IActionResult> Decide(Guid id, [FromBody] ApprovalDecisionRequest decision,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await approvals.DecideAsync(orgId, id, userId, decision, ct));
    }

    // ── AI ────────────────────────────────────────────────────────
    [RequirePermission(Permissions.AiView)]
    [HttpGet("ai/suggestions")]
    public async Task<IActionResult> Suggestions() => Ok(await ai.SuggestionsAsync());

    [RequirePermission(Permissions.AiCreate)]
    [HttpPost("ai/ask")]
    public async Task<IActionResult> Ask([FromBody] AiAskRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await ai.AskAsync(orgId, userId, request, ct));
    }

    [RequirePermission(Permissions.AiView)]
    [HttpGet("ai/insights")]
    public async Task<IActionResult> Insights([FromQuery] string? module = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await ai.InsightsAsync(orgId, module, ct));
    }

    [RequirePermission(Permissions.AiCreate)]
    [HttpPost("ai/insights/refresh")]
    public async Task<IActionResult> RefreshInsights(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(new { generated = await ai.RefreshInsightsAsync(orgId, ct) });
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
