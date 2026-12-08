using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Connected CMMS work orders, teams and SLA policies (V015).</summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class WorkOrdersController(WorkOrderService workOrders, InventoryService inventory, AuthRepository auth) : ControllerBase
{
    private static readonly HashSet<string> Actions =
        ["assign", "start", "hold", "resume", "complete", "verify", "reopen", "cancel"];

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("work-orders")]
    public async Task<IActionResult> List([FromQuery] WorkOrderQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var scope = await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct);
        return Ok(await workOrders.ListAsync(orgId, query, scope, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("work-orders/export.csv")]
    public async Task<IActionResult> Export([FromQuery] WorkOrderQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var scope = await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct);
        var bytes = await workOrders.ExportCsvAsync(orgId, query, scope, ct);
        return File(bytes, "text/csv", $"work-orders-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv");
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("work-orders/kpis")]
    public async Task<IActionResult> Kpis([FromQuery(Name = "building_id")] Guid? buildingId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        var scope = await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct);
        return Ok(await workOrders.KpisAsync(orgId, buildingId, scope, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("work-orders/options")]
    public async Task<IActionResult> Options(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await workOrders.OptionsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("work-orders/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceView, ct)) return NotVisible();
        return ApiResult.From(await workOrders.GetAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("work-orders")]
    public async Task<IActionResult> Create([FromBody] WorkOrderCreateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await workOrders.CreateAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/{verb}")]
    public async Task<IActionResult> Act(Guid id, string verb, [FromBody] WorkOrderActionRequest? request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        if (!Actions.Contains(verb)) return NotFound();
        return ApiResult.From(await workOrders.ActAsync(orgId, id, verb, request ?? new(), userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/comments")]
    public async Task<IActionResult> Comment(Guid id, [FromBody] WorkOrderActionRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.CommentAsync(orgId, id, request.Note, request.FileId, userId, ct));
    }

    // ── Parts (V018) ────────────────────────────────────────────────
    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/parts")]
    public async Task<IActionResult> AddPart(Guid id, [FromBody] PartRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return await AfterPart(orgId, id, await inventory.AddPartAsync(orgId, id, request, userId, ct), ct);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/parts/{partId:guid}/{step:regex(^(issue|return)$)}")]
    public async Task<IActionResult> MovePart(Guid id, Guid partId, string step, [FromBody] PartQuantityRequest? request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        var result = step == "issue"
            ? await inventory.IssuePartAsync(orgId, id, partId, request?.Quantity, userId, ct)
            : await inventory.ReturnPartAsync(orgId, id, partId, request?.Quantity, userId, ct);
        return await AfterPart(orgId, id, result, ct);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpDelete("work-orders/{id:guid}/parts/{partId:guid}")]
    public async Task<IActionResult> RemovePart(Guid id, Guid partId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return await AfterPart(orgId, id, await inventory.RemovePartAsync(orgId, id, partId, userId, ct), ct);
    }

    private async Task<IActionResult> AfterPart(Guid orgId, Guid id, ServiceResult result, CancellationToken ct) =>
        result.Ok ? ApiResult.From(await workOrders.GetAsync(orgId, id, ct)) : ApiResult.From(result);

    // ── Checklist ───────────────────────────────────────────────────
    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/checklist")]
    public async Task<IActionResult> AddChecklist(Guid id, [FromBody] ChecklistItemRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.AddChecklistItemAsync(orgId, id, request, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPut("work-orders/{id:guid}/checklist/{itemId:guid}")]
    public async Task<IActionResult> ToggleChecklist(Guid id, Guid itemId, [FromBody] ChecklistToggleRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.ToggleChecklistItemAsync(orgId, id, itemId, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpDelete("work-orders/{id:guid}/checklist/{itemId:guid}")]
    public async Task<IActionResult> RemoveChecklist(Guid id, Guid itemId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.RemoveChecklistItemAsync(orgId, id, itemId, ct));
    }

    // ── Labour ──────────────────────────────────────────────────────
    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/labour")]
    public async Task<IActionResult> AddLabour(Guid id, [FromBody] LabourRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.AddLabourAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("work-orders/{id:guid}/labour/{entryId:guid}/stop")]
    public async Task<IActionResult> StopLabour(Guid id, Guid entryId, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (await OutOfScopeAsync(orgId, userId, id, Permissions.MaintenanceEdit, ct)) return NotVisible();
        return ApiResult.From(await workOrders.StopLabourAsync(orgId, id, entryId, ct));
    }

    // ── Admin: teams and SLA policies ───────────────────────────────
    [RequirePermission(Permissions.SettingsCmmsView, Permissions.MaintenanceView)]
    [HttpGet("cmms/teams")]
    public async Task<IActionResult> Teams(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await workOrders.TeamsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsCmmsEdit)]
    [HttpPost("cmms/teams")]
    public async Task<IActionResult> CreateTeam([FromBody] TeamRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await workOrders.SaveTeamAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.SettingsCmmsEdit)]
    [HttpPut("cmms/teams/{id:guid}")]
    public async Task<IActionResult> UpdateTeam(Guid id, [FromBody] TeamRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await workOrders.UpdateTeamAsync(orgId, id, request, userId, ct));
    }

    /// <summary>Organisation maintenance settings (V056): pause the SLA clock while on hold.</summary>
    [RequirePermission(Permissions.SettingsCmmsView)]
    [HttpGet("cmms/settings")]
    public async Task<IActionResult> Settings(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await workOrders.SettingsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsCmmsEdit)]
    [HttpPut("cmms/settings")]
    public async Task<IActionResult> SaveSettings([FromBody] MaintenanceSettingsDto request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await workOrders.SaveSettingsAsync(orgId, request, userId, ct));
    }

    [RequirePermission(Permissions.SettingsCmmsView)]
    [HttpGet("cmms/sla-policies")]
    public async Task<IActionResult> SlaPolicies(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await workOrders.SlaPoliciesAsync(orgId, ct));
    }

    [RequirePermission(Permissions.SettingsCmmsEdit)]
    [HttpPost("cmms/sla-policies")]
    public async Task<IActionResult> CreateSla([FromBody] SlaPolicyRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await workOrders.SaveSlaPolicyAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.SettingsCmmsEdit)]
    [HttpPut("cmms/sla-policies/{id:guid}")]
    public async Task<IActionResult> UpdateSla(Guid id, [FromBody] SlaPolicyRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await workOrders.SaveSlaPolicyAsync(orgId, id, request, userId, ct));
    }

    private async Task<WorkOrderScope> ScopeAsync(Guid orgId, Guid userId, string key, CancellationToken ct) =>
        new(userId, await auth.GetScopeAsync(orgId, userId, key, ct) ?? "assigned");

    private async Task<bool> OutOfScopeAsync(Guid orgId, Guid userId, Guid id, string key, CancellationToken ct) =>
        !await workOrders.IsVisibleAsync(orgId, id, await ScopeAsync(orgId, userId, key, ct), ct);

    /// <summary>Out-of-scope work orders answer 404, so their existence is not revealed.</summary>
    private IActionResult NotVisible() =>
        new ObjectResult(new ApiError { Code = "not_found", Message = "Work order not found." }) { StatusCode = 404 };

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
