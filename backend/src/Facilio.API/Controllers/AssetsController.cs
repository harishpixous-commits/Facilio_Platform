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
    // Asset endpoints moved to AssetRegistryController (V017).

    // Vendor endpoints moved to VendorsController (V023).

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
