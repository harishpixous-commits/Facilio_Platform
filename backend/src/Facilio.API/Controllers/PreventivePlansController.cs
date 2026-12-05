using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Preventive plans (MNT-07, V016).</summary>
[ApiController]
[Authorize]
[Route("api/v1/pm-plans")]
public sealed class PreventivePlansController(PreventivePlanService plans) : ControllerBase
{
    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet]
    public async Task<IActionResult> List([FromQuery] PmPlanQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await plans.ListAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await plans.KpisAsync(orgId, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await plans.GetAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] PmPlanRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.SaveAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] PmPlanRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.SaveAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("{id:guid}/pause")]
    public async Task<IActionResult> Pause(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.SetActiveAsync(orgId, id, false, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("{id:guid}/resume")]
    public async Task<IActionResult> Resume(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.SetActiveAsync(orgId, id, true, userId, ct));
    }

    /// <summary>Raise the next work order now instead of waiting for the nightly job.</summary>
    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("{id:guid}/generate")]
    public async Task<IActionResult> Generate(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.GenerateNextAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceDelete)]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await plans.DeleteAsync(orgId, id, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
