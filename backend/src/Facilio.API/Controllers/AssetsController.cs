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
public sealed class AssetsController(DirectoryService directory, MaintenanceService maintenance)
    : ControllerBase
{
    // ── Assets ──────────────────────────────────────────────────────
    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("assets")]
    public async Task<IActionResult> Assets([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        [FromQuery] Guid? building_id = null, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var query = CrmController.Query(page, pageSize, search);
        query.BuildingId = building_id;
        return Ok(await directory.ListAssetsAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("assets/{id:guid}")]
    public async Task<IActionResult> Asset(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var asset = await directory.GetAssetAsync(orgId, id, ct);
        return asset is null ? NotFound() : Ok(asset);
    }

    [RequirePermission(Permissions.AssetsCreate)]
    [HttpPost("assets")]
    public async Task<IActionResult> CreateAsset([FromBody] Asset asset, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateAssetAsync(orgId, userId, asset, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("assets/{id:guid}")]
    public async Task<IActionResult> UpdateAsset(Guid id, [FromBody] Asset asset, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.UpdateAssetAsync(orgId, userId, id, asset, ct));
    }

    // ── Vendors ─────────────────────────────────────────────────────
    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("vendors")]
    public async Task<IActionResult> Vendors([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListVendorsAsync(orgId, CrmController.Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.AssetsCreate)]
    [HttpPost("vendors")]
    public async Task<IActionResult> CreateVendor([FromBody] Vendor vendor, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateVendorAsync(orgId, userId, vendor, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("vendors/{id:guid}")]
    public async Task<IActionResult> UpdateVendor(Guid id, [FromBody] Vendor vendor,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.UpdateVendorAsync(orgId, userId, id, vendor, ct));
    }

    // ── Maintenance ─────────────────────────────────────────────────
    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("maintenance/summary")]
    public async Task<IActionResult> Summary([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await maintenance.GetSummaryAsync(orgId, building_id, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("maintenance/attention")]
    public async Task<IActionResult> Attention([FromQuery] Guid? building_id = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await maintenance.GetAttentionAsync(orgId, building_id, ct));
    }

    [RequirePermission(Permissions.MaintenanceView)]
    [HttpGet("maintenance/requests")]
    public async Task<IActionResult> Requests([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await maintenance.GetRequestsAsync(orgId, CrmController.Query(page, pageSize, null), ct));
    }

    [RequirePermission(Permissions.MaintenanceCreate)]
    [HttpPost("maintenance/tasks")]
    public async Task<IActionResult> CreateTask([FromBody] MaintenanceTask task, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.CreateAsync(orgId, userId, task, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("maintenance/tasks/{id:guid}/assign")]
    public async Task<IActionResult> Assign(Guid id, [FromBody] MaintenanceAssignRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.AssignAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("maintenance/tasks/{id:guid}/start")]
    public async Task<IActionResult> Start(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.StartAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("maintenance/tasks/{id:guid}/complete")]
    public async Task<IActionResult> Complete(Guid id, [FromBody] MaintenanceCompleteRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.CompleteAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.MaintenanceEdit)]
    [HttpPost("maintenance/tasks/{id:guid}/updates")]
    public async Task<IActionResult> AddUpdate(Guid id, [FromBody] MaintenanceUpdateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.AddUpdateAsync(orgId, id, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.MaintenanceApprove)]
    [HttpPost("maintenance/tasks/{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await maintenance.ApproveAsync(orgId, id, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
