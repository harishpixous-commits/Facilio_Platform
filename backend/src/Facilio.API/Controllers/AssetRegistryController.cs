using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Utils.Formatting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Facilio.API.Controllers;

/// <summary>Asset register (AST-01..07, V017).</summary>
[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class AssetRegistryController(AssetService assets) : ControllerBase
{
    public sealed class FilePointer { public Guid FileId { get; set; } }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("assets")]
    public async Task<IActionResult> List([FromQuery] AssetQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await assets.ListAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("assets/kpis")]
    public async Task<IActionResult> Kpis([FromQuery(Name = "building_id")] Guid? buildingId, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await assets.KpisAsync(orgId, buildingId, ct));
    }

    [RequirePermission(Permissions.AssetsView, Permissions.MaintenanceView)]
    [HttpGet("assets/options")]
    public async Task<IActionResult> Options(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await assets.OptionsAsync(orgId, ct));
    }

    [RequirePermission(Permissions.AssetsExport, Permissions.AssetsView)]
    [HttpGet("assets/export.csv")]
    public async Task<IActionResult> Export([FromQuery] AssetQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        string[] headers = ["ID", "Name", "Category", "Status", "Criticality", "Building", "Floor", "Location", "Parent", "Brand/model",
            "Serial", "Assigned to", "Team", "Purchase date", "Value", "Warranty until", "Next service", "Maintenance", "Open work orders", "Pending payment"];
        var rows = new List<IReadOnlyDictionary<string, object?>>();
        query.PageSize = 100;
        for (query.Page = 1; rows.Count < 20_000; query.Page++)
        {
            var page = await assets.ListAsync(orgId, query, ct);
            rows.AddRange(page.Items.Select(a => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
            {
                ["ID"] = a.AssetCode, ["Name"] = a.Name, ["Category"] = a.CategoryName, ["Status"] = a.Status, ["Criticality"] = a.Criticality,
                ["Building"] = a.BuildingName, ["Floor"] = a.FloorLabel, ["Location"] = a.LocationText, ["Parent"] = a.ParentName,
                ["Brand/model"] = a.BrandModel, ["Serial"] = a.SerialNo, ["Assigned to"] = a.AssigneeName, ["Team"] = a.TeamName,
                ["Purchase date"] = a.PurchaseDate, ["Value"] = a.PurchaseValue, ["Warranty until"] = a.WarrantyUntil,
                ["Next service"] = a.NextServiceDue, ["Maintenance"] = a.MaintenanceState, ["Open work orders"] = a.OpenWorkOrders,
                ["Pending payment"] = a.PendingPayment
            }));
            if (page.Page >= page.Pages) break;
        }
        return File(CsvExport.Build(headers, rows), "text/csv", $"assets-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv");
    }

    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("assets/{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.GetAsync(orgId, id, ct));
    }

    /// <summary>Staff scanning a QR label: which asset is it?</summary>
    [RequirePermission(Permissions.AssetsView, Permissions.MaintenanceView)]
    [HttpGet("assets/scan/{token}")]
    public async Task<IActionResult> Scan(string token, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        var id = await assets.AssetIdForTokenAsync(orgId, token, ct);
        return id is null ? NotFound(new ApiError { Code = "not_found", Message = "This label does not belong to an asset here." }) : Ok(new { AssetId = id });
    }

    [RequirePermission(Permissions.AssetsCreate)]
    [HttpPost("assets")]
    public async Task<IActionResult> Create([FromBody] AssetRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.SaveAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("assets/{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] AssetRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.SaveAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.AssetsDelete)]
    [HttpDelete("assets/{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.DeleteAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPost("assets/{id:guid}/qr")]
    public async Task<IActionResult> NewQr(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.RegenerateQrAsync(orgId, id, userId, ct));
    }

    // ── Meters ──────────────────────────────────────────────────────
    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPost("assets/{id:guid}/meters")]
    public async Task<IActionResult> AddMeter(Guid id, [FromBody] MeterRequest request, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.SaveMeterAsync(orgId, id, null, request, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("assets/{id:guid}/meters/{meterId:guid}")]
    public async Task<IActionResult> UpdateMeter(Guid id, Guid meterId, [FromBody] MeterRequest request, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.SaveMeterAsync(orgId, id, meterId, request, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpDelete("assets/{id:guid}/meters/{meterId:guid}")]
    public async Task<IActionResult> DeleteMeter(Guid id, Guid meterId, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.DeleteMeterAsync(orgId, id, meterId, ct));
    }

    /// <summary>Technicians record readings on their rounds, as well as asset managers.</summary>
    [RequirePermission(Permissions.AssetsEdit, Permissions.MaintenanceEdit)]
    [HttpPost("meters/{meterId:guid}/readings")]
    public async Task<IActionResult> Reading(Guid meterId, [FromBody] ReadingRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.RecordReadingAsync(orgId, meterId, request, userId, "manual", ct), 201);
    }

    // ── Documents ───────────────────────────────────────────────────
    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPost("assets/{id:guid}/documents")]
    public async Task<IActionResult> AddDocument(Guid id, [FromBody] DocumentRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.AddDocumentAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpDelete("assets/{id:guid}/documents/{documentId:guid}")]
    public async Task<IActionResult> RemoveDocument(Guid id, Guid documentId, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.RemoveDocumentAsync(orgId, id, documentId, ct));
    }

    // ── Purchases (AST-05) ──────────────────────────────────────────
    [RequirePermission(Permissions.AssetsView, Permissions.PaymentsView)]
    [HttpGet("asset-purchases")]
    public async Task<IActionResult> Purchases([FromQuery] PurchaseQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await assets.ListPurchasesAsync(orgId, query, null, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPost("asset-purchases")]
    public async Task<IActionResult> AddPurchase([FromBody] PurchaseRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.SavePurchaseAsync(orgId, null, request, userId, ct), 201);
    }

    /// <summary>Accountants mark vendor payments as paid ("Pay vendor").</summary>
    [RequirePermission(Permissions.AssetsEdit, Permissions.PaymentsEdit)]
    [HttpPut("asset-purchases/{id:guid}")]
    public async Task<IActionResult> UpdatePurchase(Guid id, [FromBody] PurchaseRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.SavePurchaseAsync(orgId, id, request, userId, ct));
    }

    // ── Floor plans ─────────────────────────────────────────────────
    [RequirePermission(Permissions.AssetsView)]
    [HttpGet("floors/{floorId:guid}/plan")]
    public async Task<IActionResult> FloorPlan(Guid floorId, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await assets.FloorPlanAsync(orgId, floorId, ct));
    }

    [RequirePermission(Permissions.AssetsEdit)]
    [HttpPut("floors/{floorId:guid}/plan")]
    public async Task<IActionResult> SetFloorPlan(Guid floorId, [FromBody] FilePointer body, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await assets.SetFloorPlanAsync(orgId, floorId, body.FileId, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}

/// <summary>The page behind a printed QR label: anyone can see the label and report a problem.</summary>
[ApiController]
[AllowAnonymous]
[Route("api/v1/public/assets")]
public sealed class PublicAssetController(AssetService assets) : ControllerBase
{
    [HttpGet("{token}")]
    [EnableRateLimiting(SiteRateLimits.Assistant)]
    public async Task<IActionResult> Info(string token, CancellationToken ct)
    {
        var info = await assets.PublicInfoAsync(token, ct);
        return info is null ? NotFound(new ApiError { Code = "not_found", Message = "This label is not valid any more." }) : Ok(info);
    }

    [HttpPost("{token}/requests")]
    [EnableRateLimiting(SiteRateLimits.Forms)]
    public async Task<IActionResult> Submit(string token, [FromBody] PublicRequest request, CancellationToken ct) =>
        ApiResult.From(await assets.PublicRequestAsync(token, request, ct), 201);
}
