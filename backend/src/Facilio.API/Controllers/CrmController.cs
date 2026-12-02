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
[Route("api/v1/crm")]
public sealed class CrmController(LeadService leads, DirectoryService directory) : ControllerBase
{
    [RequirePermission(Permissions.LeadsView)]
    [HttpGet("leads/pipeline")]
    public async Task<IActionResult> Pipeline(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await leads.GetSummaryAsync(orgId, ct));
    }

    [RequirePermission(Permissions.LeadsEdit)]
    [HttpPost("leads/{id:guid}/stage")]
    public async Task<IActionResult> ChangeStage(Guid id, [FromBody] LeadStageChangeRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await leads.ChangeStageAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.LeadsEdit)]
    [HttpPost("leads/{id:guid}/activities")]
    public async Task<IActionResult> AddActivity(Guid id, [FromBody] LeadActivityRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await leads.AddActivityAsync(orgId, id, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.LeadsEdit)]
    [HttpPost("leads/{id:guid}/site-visits")]
    public async Task<IActionResult> AddSiteVisit(Guid id, [FromBody] SiteVisitRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await leads.AddSiteVisitAsync(orgId, id, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.CompaniesView)]
    [HttpGet("companies")]
    public async Task<IActionResult> Companies([FromQuery] int page = 1,
        [FromQuery(Name = "page_size")] int pageSize = 20, [FromQuery] string? search = null,
        CancellationToken ct = default)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await directory.ListCompaniesAsync(orgId, Query(page, pageSize, search), ct));
    }

    [RequirePermission(Permissions.CompaniesView)]
    [HttpGet("companies/{id:guid}")]
    public async Task<IActionResult> Company(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var company = await directory.GetCompanyAsync(orgId, id, ct);
        return company is null
            ? NotFound(new ApiError { Code = "not_found", Message = "Company not found." })
            : Ok(company);
    }

    [RequirePermission(Permissions.CompaniesCreate)]
    [HttpPost("companies")]
    public async Task<IActionResult> CreateCompany([FromBody] Customer customer, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.CreateCompanyAsync(orgId, userId, customer, ct), 201);
    }

    [RequirePermission(Permissions.CompaniesEdit)]
    [HttpPut("companies/{id:guid}")]
    public async Task<IActionResult> UpdateCompany(Guid id, [FromBody] Customer customer,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await directory.UpdateCompanyAsync(orgId, userId, id, customer, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");

    internal static ListQuery Query(int page, int pageSize, string? search) => new()
    {
        Page = page,
        PageSize = pageSize,
        Search = search
    };
}
