using Facilio.API.Infrastructure;
using Facilio.BAL.Services;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Utils.Formatting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Facilio.API.Controllers;

/// <summary>Inventory (stores, items, stock ledger) and purchasing (requests, orders, goods receipts), V018.</summary>
[ApiController]
[Authorize]
[Route("api/v1/inventory")]
public sealed class InventoryController(InventoryService inventory, PurchasingService purchasing) : ControllerBase
{
    // ------------------------------------------------------------- overview

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("kpis")]
    public async Task<IActionResult> Kpis(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inventory.KpisAsync(orgId, ct));
    }

    /// <summary>Also used by the work order screen to pick parts.</summary>
    [RequirePermission(Permissions.InventoryView, Permissions.MaintenanceEdit)]
    [HttpGet("options")]
    public async Task<IActionResult> Options(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inventory.OptionsAsync(orgId, ct));
    }

    // ---------------------------------------------------------------- items

    [RequirePermission(Permissions.InventoryView, Permissions.MaintenanceEdit)]
    [HttpGet("items")]
    public async Task<IActionResult> Items([FromQuery] ItemQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inventory.ListItemsAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.InventoryExport, Permissions.InventoryView)]
    [HttpGet("items/export.csv")]
    public async Task<IActionResult> ExportItems([FromQuery] ItemQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        string[] headers = ["SKU", "Item", "Category", "Unit", "On hand", "Reserved", "Available", "On order", "Reorder level", "Reorder qty",
            "Average cost", "Stock value", "Preferred vendor", "Active"];
        var rows = new List<IReadOnlyDictionary<string, object?>>();
        query.PageSize = 100;
        for (query.Page = 1; rows.Count < 20_000; query.Page++)
        {
            var page = await inventory.ListItemsAsync(orgId, query, ct);
            rows.AddRange(page.Items.Select(i => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
            {
                ["SKU"] = i.Sku, ["Item"] = i.Name, ["Category"] = i.Category, ["Unit"] = i.Unit, ["On hand"] = i.OnHand, ["Reserved"] = i.Reserved,
                ["Available"] = i.Available, ["On order"] = i.OnOrder, ["Reorder level"] = i.ReorderLevel, ["Reorder qty"] = i.ReorderQty,
                ["Average cost"] = i.UnitCost, ["Stock value"] = i.StockValue, ["Preferred vendor"] = i.PreferredVendorName, ["Active"] = i.Active ? "Yes" : "No"
            }));
            if (page.Page >= page.Pages) break;
        }
        return File(CsvExport.Build(headers, rows), "text/csv", $"inventory-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv");
    }

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("items/{id:guid}")]
    public async Task<IActionResult> Item(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await inventory.GetItemAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("items")]
    public async Task<IActionResult> CreateItem([FromBody] ItemRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inventory.SaveItemAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPut("items/{id:guid}")]
    public async Task<IActionResult> UpdateItem(Guid id, [FromBody] ItemRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inventory.SaveItemAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPost("items/{id:guid}/stock")]
    public async Task<IActionResult> ChangeStock(Guid id, [FromBody] StockChangeRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inventory.ChangeStockAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("movements")]
    public async Task<IActionResult> Movements([FromQuery] MovementQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inventory.ListMovementsAsync(orgId, query, ct));
    }

    // --------------------------------------------------------------- stores

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("stores")]
    public async Task<IActionResult> Stores(CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await inventory.StoresAsync(orgId, ct));
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPost("stores")]
    public async Task<IActionResult> CreateStore([FromBody] StoreRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inventory.SaveStoreAsync(orgId, null, request, userId, ct), 201);
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPut("stores/{id:guid}")]
    public async Task<IActionResult> UpdateStore(Guid id, [FromBody] StoreRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await inventory.SaveStoreAsync(orgId, id, request, userId, ct));
    }

    // ---------------------------------------------------- purchase requests

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("purchase-requests")]
    public async Task<IActionResult> Requests([FromQuery] PurchaseListQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await purchasing.ListRequestsAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("purchase-requests/{id:guid}")]
    public async Task<IActionResult> GetRequest(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.GetRequestAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("purchase-requests")]
    public async Task<IActionResult> CreateRequest([FromBody] PrRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SaveRequestAsync(orgId, null, request, userId, request.TaskId is null ? "manual" : "work_order", ct), 201);
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPut("purchase-requests/{id:guid}")]
    public async Task<IActionResult> UpdateRequest(Guid id, [FromBody] PrRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SaveRequestAsync(orgId, id, request, userId, ct: ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("purchase-requests/{id:guid}/submit")]
    public async Task<IActionResult> SubmitRequest(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SubmitRequestAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.InventoryApprove)]
    [HttpPost("purchase-requests/{id:guid}/decide")]
    public async Task<IActionResult> DecideRequest(Guid id, [FromBody] DecisionRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.DecideRequestAsync(orgId, id, request, userId, ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("purchase-requests/{id:guid}/cancel")]
    public async Task<IActionResult> CancelRequest(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.CancelRequestAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("purchase-requests/{id:guid}/order")]
    public async Task<IActionResult> OrderRequest(Guid id, [FromBody] PrToPoRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.OrderRequestAsync(orgId, id, request, userId, ct), 201);
    }

    // ------------------------------------------------------ purchase orders

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("purchase-orders")]
    public async Task<IActionResult> Orders([FromQuery] PurchaseListQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return Ok(await purchasing.ListOrdersAsync(orgId, query, ct));
    }

    [RequirePermission(Permissions.InventoryExport, Permissions.InventoryView)]
    [HttpGet("purchase-orders/export.csv")]
    public async Task<IActionResult> ExportOrders([FromQuery] PurchaseListQuery query, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        string[] headers = ["PO", "Status", "Vendor", "Store", "From request", "Order date", "Expected", "Subtotal", "Tax %", "Tax", "Total", "Lines"];
        var rows = new List<IReadOnlyDictionary<string, object?>>();
        query.PageSize = 100;
        for (query.Page = 1; rows.Count < 20_000; query.Page++)
        {
            var page = await purchasing.ListOrdersAsync(orgId, query, ct);
            rows.AddRange(page.Items.Select(p => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
            {
                ["PO"] = p.PoNo, ["Status"] = p.Status, ["Vendor"] = p.VendorName, ["Store"] = p.StoreName, ["From request"] = p.PrNo,
                ["Order date"] = p.OrderDate, ["Expected"] = p.ExpectedDate, ["Subtotal"] = p.Subtotal, ["Tax %"] = p.TaxPercent,
                ["Tax"] = p.TaxAmount, ["Total"] = p.Total, ["Lines"] = p.LineCount
            }));
            if (page.Page >= page.Pages) break;
        }
        return File(CsvExport.Build(headers, rows), "text/csv", $"purchase-orders-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv");
    }

    [RequirePermission(Permissions.InventoryView)]
    [HttpGet("purchase-orders/{id:guid}")]
    public async Task<IActionResult> GetOrder(Guid id, CancellationToken ct)
    {
        if (!User.TryGetOrgId(out var orgId)) return MissingOrg();
        return ApiResult.From(await purchasing.GetOrderAsync(orgId, id, ct));
    }

    [RequirePermission(Permissions.InventoryCreate)]
    [HttpPost("purchase-orders")]
    public async Task<IActionResult> CreateOrder([FromBody] PoRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SaveOrderAsync(orgId, null, request, userId, null, ct), 201);
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPut("purchase-orders/{id:guid}")]
    public async Task<IActionResult> UpdateOrder(Guid id, [FromBody] PoRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SaveOrderAsync(orgId, id, request, userId, null, ct));
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPost("purchase-orders/{id:guid}/send")]
    public async Task<IActionResult> SendOrder(Guid id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] PoSendRequest? request,
        CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.SendOrderAsync(orgId, id, userId, request?.Email ?? false, ct));
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPost("purchase-orders/{id:guid}/cancel")]
    public async Task<IActionResult> CancelOrder(Guid id, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.CancelOrderAsync(orgId, id, userId, ct));
    }

    [RequirePermission(Permissions.InventoryEdit)]
    [HttpPost("purchase-orders/{id:guid}/receive")]
    public async Task<IActionResult> Receive(Guid id, [FromBody] ReceiveRequest request, CancellationToken ct)
    {
        if (!User.TryGetIdentity(out var orgId, out var userId)) return MissingOrg();
        return ApiResult.From(await purchasing.ReceiveAsync(orgId, id, request, userId, ct));
    }

    private IActionResult MissingOrg() =>
        ApiResult.Unauthorized("invalid_token", "The access token is missing its org claim.");
}
