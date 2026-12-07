using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class InspectionsController(InspectionService inspections) : ControllerBase
{
    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspection-templates")]
    public async Task<IActionResult> ListTemplates([FromQuery] InspectionTemplateQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.ListTemplatesAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspection-templates/{id:guid}")]
    public async Task<IActionResult> GetTemplate(Guid id, CancellationToken ct)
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

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPut("inspection-templates/{id:guid}")]
    public async Task<IActionResult> UpdateTemplate(Guid id, [FromBody] InspectionTemplateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.SaveTemplateAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpDelete("inspection-templates/{id:guid}")]
    public async Task<IActionResult> DeleteTemplate(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.DeleteTemplateAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections")]
    public async Task<IActionResult> ListRuns([FromQuery] InspectionRunQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.ListRunsAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections/kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inspections.KpisAsync(orgId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("inspections/{id:guid}")]
    public async Task<IActionResult> GetRun(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await inspections.GetRunAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("inspections")]
    public async Task<IActionResult> CreateRun([FromBody] InspectionRunCreateRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inspections.CreateRunAsync(orgId, userId, request, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("inspections/{id:guid}/{verb}")]
    public async Task<IActionResult> Act(Guid id, string verb, [FromBody] InspectionRunActionRequest? request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        if (verb is not ("start" or "complete" or "cancel" or "reopen"))
            return NotFound();
        return ApiResult.From(await inspections.ActAsync(orgId, id, verb, request ?? new(), userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}