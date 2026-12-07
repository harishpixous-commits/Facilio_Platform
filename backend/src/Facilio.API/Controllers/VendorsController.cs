using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Vendors, their contracts and scorecards (V023). Uses the asset permissions, like the vendor screen.</summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class VendorsController(VendorService vendors) : ControllerBase
{
    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("vendors")]
    public async Task<IActionResult> List([FromQuery] VendorQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await vendors.ListAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("vendors/kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await vendors.KpisAsync(orgId, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("vendors/service-types")]
    public async Task<IActionResult> ServiceTypes(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await vendors.ServiceTypesAsync(orgId, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("vendors/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await vendors.GetAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.AssetsCreate)]
    [HttpPost("vendors")]
    public async Task<IActionResult> Create([FromBody] VendorRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.SaveAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("vendors/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] VendorRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.SaveAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpDelete("vendors/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.DeleteAsync(orgId, id, userId, ct));
    }

    // ---------------------------------------------------------- contracts

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("contracts")]
    public async Task<IActionResult> Contracts([FromQuery] ContractQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await vendors.ListContractsAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("contracts/{id:guid}")]
    public async Task<IActionResult> Contract(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await vendors.GetContractAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("contracts/{id:guid}/assets")]
    public async Task<IActionResult> ContractAssets(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await vendors.ContractAssetsAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.AssetsCreate)]
    [HttpPost("contracts")]
    public async Task<IActionResult> CreateContract([FromBody] ContractRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.SaveContractAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("contracts/{id:guid}")]
    public async Task<IActionResult> UpdateContract(Guid id, [FromBody] ContractRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.SaveContractAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPost("contracts/{id:guid}/renew")]
    public async Task<IActionResult> Renew(Guid id, [FromBody] RenewRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.RenewAsync(orgId, id, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpDelete("contracts/{id:guid}")]
    public async Task<IActionResult> DeleteContract(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await vendors.DeleteContractAsync(orgId, id, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
