using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class PropertyController(DirectoryService directory, AllocationService allocations)
    : ControllerBase
{
    // ── Buildings ──────────────────────────────────────────────────────
    // The list is also the source of the top-bar building picker, so a role that
    // may see a dashboard gets the read-only list too (question 18: Viewers).
    // Creating or changing buildings still needs buildings.*.
    [RequirePermission(Permissions.BuildingsView, Permissions.DashboardView)]
    [HttpGet("buildings")]
    public async Task<IActionResult> Buildings([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListBuildingsAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.BuildingsView)]
    [HttpGet("buildings/{id:guid}")]
    public async Task<IActionResult> Building(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var building = await directory.GetBuildingAsync(orgId, id, ct);
        return building is null ? NotFound() : Ok(building);
    }

    [RequirePermission(Permissions.BuildingsCreate)]
    [HttpPost("buildings")]
    public async Task<IActionResult> CreateBuilding([FromBody] Building building, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateBuildingAsync(orgId, userId, building, ct), 201);
    }

    [RequirePermission(Permissions.BuildingsEdit)]
    [HttpPut("buildings/{id:guid}")]
    public async Task<IActionResult> UpdateBuilding(Guid id, [FromBody] Building building,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.UpdateBuildingAsync(orgId, userId, id, building, ct));
    }

    // ── Spaces ────────────────────────────────────────────────────────
    [RequirePermission(Permissions.SpacesView)]
    [HttpGet("spaces")]
    public async Task<IActionResult> Spaces([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        [FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var query = CrmController.Query(page, pageSize, search);
        query.BuildingId = building_id;
        return Ok(await directory.ListSpacesAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.SpacesView)]
    [HttpGet("spaces/{id:guid}")]
    public async Task<IActionResult> Space(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var space = await directory.GetSpaceAsync(orgId, id, ct);
        return space is null ? NotFound() : Ok(space);
    }

    [RequirePermission(Permissions.SpacesCreate)]
    [HttpPost("spaces")]
    public async Task<IActionResult> CreateSpace([FromBody] Space space, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateSpaceAsync(orgId, userId, space, ct), 201);
    }

    [RequirePermission(Permissions.SpacesEdit)]
    [HttpPut("spaces/{id:guid}")]
    public async Task<IActionResult> UpdateSpace(Guid id, [FromBody] Space space, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.UpdateSpaceAsync(orgId, userId, id, space, ct));
    }

    // ── Allocations ──────────────────────────────────────────────────
    [RequirePermission(Permissions.AllocationsView)]
    [HttpGet("allocations")]
    public async Task<IActionResult> AllocationSummary(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await allocations.SummarizeAsync(orgId, ct));
    }

    [RequirePermission(Permissions.AllocationsView)]
    [HttpGet("allocations/matches")]
    public async Task<IActionResult> Matches([FromQuery] decimal area = 0,
        [FromQuery] Guid? space_type_id = null, [FromQuery] Guid? floor_id = null,
        [FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await allocations.GetMatchesAsync(orgId, area, space_type_id, floor_id, building_id, ct));
    }

    [RequirePermission(Permissions.AllocationsCreate)]
    [HttpPost("allocations")]
    public async Task<IActionResult> CreateDraft([FromBody] AllocationDraftRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await allocations.CreateDraftAsync(orgId, userId, request.CustomerId,
            request.SpaceId, request.QuotationId, request.RequirementId, ct), 201);
    }

    [RequirePermission(Permissions.AllocationsApprove)]
    [HttpPost("allocations/{id:guid}/confirm")]
    public async Task<IActionResult> Confirm(Guid id, [FromBody] AllocationConfirmRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await allocations.ConfirmAsync(orgId, userId, id, request, ct));
    }

    [RequirePermission(Permissions.AllocationsEdit)]
    [HttpPost("allocations/{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await allocations.CancelAsync(orgId, userId, id, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
