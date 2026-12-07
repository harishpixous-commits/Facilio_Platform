using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>
/// Inspection templates and inspections (V019, V022). Templates are managed by
/// people who can create maintenance work; inspections follow the maintenance
/// scope, so a technician sees and works only the inspections given to them.
/// </summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class InspectionsController(InspectionService inspections, WorkOrderService workOrders, AuthRepository auth) : ControllerBase
{
    // ----------------------------------------------------------- templates

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspection-templates")]
    public async Task<IActionResult> Templates([FromQuery] InspectionTemplateQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.ListTemplatesAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspection-templates/{id:guid}")]
    public async Task<IActionResult> Template(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await inspections.GetTemplateAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspection-templates/{id:guid}/items")]
    public async Task<IActionResult> TemplateItems(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.TemplateItemsAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("inspection-templates")]
    public async Task<IActionResult> CreateTemplate([FromBody] InspectionTemplateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.SaveTemplateAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPut("inspection-templates/{id:guid}")]
    public async Task<IActionResult> UpdateTemplate(Guid id, [FromBody] InspectionTemplateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.SaveTemplateAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpDelete("inspection-templates/{id:guid}")]
    public async Task<IActionResult> DeleteTemplate(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.DeleteTemplateAsync(orgId, id, userId, ct));
    }

    // --------------------------------------------------------- inspections

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections")]
    public async Task<IActionResult> Runs([FromQuery] InspectionRunQuery query, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await inspections.ListRunsAsync(orgId, query, await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct), ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections/kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return Ok(await inspections.KpisAsync(orgId, await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct), ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections/options")]
    public async Task<IActionResult> Options(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.OptionsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections/{id:guid}")]
    public async Task<IActionResult> Run(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (!await inspections.IsVisibleAsync(orgId, id, await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct), ct)) return NotVisible();
        return await DetailAsync(orgId, userId, await inspections.GetRunAsync(orgId, id, ct), ct);
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("inspections")]
    public async Task<IActionResult> CreateRun([FromBody] InspectionRunCreateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.CreateRunAsync(orgId, userId, request, ct), 201);
    }

    /// <summary>Save results while inspecting (the inspection starts on the first save).</summary>
    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPut("inspections/{id:guid}/findings")]
    public async Task<IActionResult> SaveFindings(Guid id, [FromBody] InspectionFindingsSaveRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (!await inspections.IsVisibleAsync(orgId, id, await ScopeAsync(orgId, userId, Permissions.MaintenanceEdit, ct), ct)) return NotVisible();
        return await DetailAsync(orgId, userId, await inspections.SaveFindingsAsync(orgId, id, request, userId, ct), ct);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("inspections/{id:guid}/{verb:regex(^(start|complete|cancel|reopen)$)}")]
    public async Task<IActionResult> Act(Guid id, string verb, [FromBody] InspectionRunActionRequest? request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (!await inspections.IsVisibleAsync(orgId, id, await ScopeAsync(orgId, userId, Permissions.MaintenanceEdit, ct), ct)) return NotVisible();
        return await DetailAsync(orgId, userId, await inspections.ActAsync(orgId, id, verb, request ?? new(), userId, ct), ct);
    }

    /// <summary>Marks the work orders of failed items the viewer cannot open (not yet assigned to them).</summary>
    private async Task<IActionResult> DetailAsync(Guid orgId, Guid userId, Model.Common.ServiceResult<InspectionRunDetail> result, CancellationToken ct)
    {
        if (result.Ok && result.Value is { } detail)
        {
            var scope = await ScopeAsync(orgId, userId, Permissions.MaintenanceView, ct);
            if (scope.Rule != "all")
                foreach (var f in detail.Findings)
                    if (f.WorkOrderId is { } wo) f.WorkOrderVisible = await workOrders.IsVisibleAsync(orgId, wo, scope, ct);
        }
        return ApiResult.From(result);
    }

    private async Task<WorkOrderScope> ScopeAsync(Guid orgId, Guid userId, string key, CancellationToken ct) =>
        new(userId, await auth.GetScopeAsync(orgId, userId, key, ct) ?? "assigned");

    private IActionResult NotVisible() => ApiResult.From(Model.Common.ServiceResult.Fail("not_found", "Inspection not found.", 404));

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
