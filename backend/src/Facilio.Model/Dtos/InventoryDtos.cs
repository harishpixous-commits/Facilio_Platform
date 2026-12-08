namespace Facilio.Model.Dtos;

// Inventory and purchasing (/api/v1/inventory, V018). PascalCase JSON.

public sealed class ItemQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? Category { get; set; }
    public Guid? StoreId { get; set; }
    /// <summary>low (at or below reorder level), out (nothing available), in (above).</summary>
    public string? Stock { get; set; }
    public bool? Active { get; set; }
    /// <summary>name, sku, available, value.</summary>
    public string? Sort { get; set; }
}

public sealed class ItemListItem
{
    public Guid Id { get; set; }
    public string Sku { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Category { get; set; }
    public string Unit { get; set; } = "pcs";
    public decimal UnitCost { get; set; }
    public decimal ReorderLevel { get; set; }
    public decimal ReorderQty { get; set; }
    public Guid? PreferredVendorId { get; set; }
    public string? PreferredVendorName { get; set; }
    public decimal OnHand { get; set; }
    public decimal Reserved { get; set; }
    public decimal Available { get; set; }
    /// <summary>Ordered on open purchase orders and not yet received.</summary>
    public decimal OnOrder { get; set; }
    public decimal StockValue { get; set; }
    public bool Low { get; set; }
    public bool Active { get; set; }
    public Guid? PhotoFileId { get; set; }
}

public sealed class ItemRequest
{
    public string? Sku { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Category { get; set; }
    public string Unit { get; set; } = "pcs";
    public string? Description { get; set; }
    public decimal UnitCost { get; set; }
    public decimal ReorderLevel { get; set; }
    public decimal ReorderQty { get; set; }
    public Guid? PreferredVendorId { get; set; }
    public Guid? PhotoFileId { get; set; }
    public bool Active { get; set; } = true;
    /// <summary>Opening stock when the item is created.</summary>
    public Guid? OpeningStoreId { get; set; }
    public decimal OpeningQuantity { get; set; }
}

public sealed class StockLevel
{
    public Guid StoreId { get; set; }
    public string StoreName { get; set; } = string.Empty;
    public string StoreCode { get; set; } = string.Empty;
    public decimal OnHand { get; set; }
    public decimal Reserved { get; set; }
    public decimal Available { get; set; }
    public string? Bin { get; set; }
}

public sealed class MovementDto
{
    public Guid Id { get; set; }
    public Guid ItemId { get; set; }
    public string? Sku { get; set; }
    public string? ItemName { get; set; }
    public string? Unit { get; set; }
    public Guid StoreId { get; set; }
    public string? StoreName { get; set; }
    public string Kind { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public decimal Balance { get; set; }
    public Guid? TaskId { get; set; }
    public string? TaskNo { get; set; }
    public Guid? PoId { get; set; }
    public string? PoNo { get; set; }
    public string? Note { get; set; }
    public string? ByName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ItemDetail
{
    public ItemListItem Item { get; set; } = new();
    public string? Description { get; set; }
    public string? PhotoUrl { get; set; }
    public IReadOnlyList<StockLevel> Stock { get; set; } = [];
    public IReadOnlyList<MovementDto> Movements { get; set; } = [];
}

/// <summary>receipt (add stock), count (set on-hand to Quantity after a stock count), transfer (to ToStoreId).</summary>
public sealed class StockChangeRequest
{
    public string Kind { get; set; } = "receipt";
    public Guid StoreId { get; set; }
    public Guid? ToStoreId { get; set; }
    public decimal Quantity { get; set; }
    public decimal? UnitCost { get; set; }
    public string? Bin { get; set; }
    public string? Note { get; set; }
}

public sealed class MovementQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 50;
    public Guid? ItemId { get; set; }
    public Guid? StoreId { get; set; }
    public string? Kind { get; set; }
}

public sealed class StoreDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string? Location { get; set; }
    public bool Active { get; set; }
    public int Items { get; set; }
    public decimal StockValue { get; set; }
}

public sealed class StoreRequest
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? BuildingId { get; set; }
    public string? Location { get; set; }
    public bool Active { get; set; } = true;
}

public sealed class InventoryKpis
{
    public int Items { get; set; }
    public int LowStock { get; set; }
    public int OutOfStock { get; set; }
    public decimal StockValue { get; set; }
    public int OpenPurchaseOrders { get; set; }
    public decimal OpenPurchaseValue { get; set; }
    public int PendingApprovals { get; set; }
    public int DraftRequests { get; set; }
}

public sealed class InventoryOptions
{
    public IReadOnlyList<OptionItem> Stores { get; set; } = [];
    /// <summary>Detail = "SKU · unit"; ParentId unused.</summary>
    public IReadOnlyList<OptionItem> Items { get; set; } = [];
    public IReadOnlyList<OptionItem> Vendors { get; set; } = [];
    public IReadOnlyList<OptionItem> Buildings { get; set; } = [];
    public IReadOnlyList<string> Categories { get; set; } = [];
}

// ---- Parts on work orders ----

public sealed class WorkOrderPartDto
{
    public Guid Id { get; set; }
    public Guid ItemId { get; set; }
    public string? Sku { get; set; }
    public string? ItemName { get; set; }
    public string? Unit { get; set; }
    public Guid StoreId { get; set; }
    public string? StoreName { get; set; }
    public decimal Quantity { get; set; }
    public decimal IssuedQty { get; set; }
    public decimal ReturnedQty { get; set; }
    public decimal UnitCost { get; set; }
    /// <summary>(issued - returned) x unit cost.</summary>
    public decimal Cost { get; set; }
    public string Status { get; set; } = "reserved";
}

public sealed class PartRequest
{
    public Guid ItemId { get; set; }
    public Guid StoreId { get; set; }
    public decimal Quantity { get; set; }
}

public sealed class PartQuantityRequest
{
    /// <summary>For issue: how many were used (default: all reserved). For return: how many came back.</summary>
    public decimal? Quantity { get; set; }
}

// ---- Purchase requests ----

public sealed class PurchaseLineRequest
{
    public Guid? ItemId { get; set; }
    public string? Description { get; set; }
    public decimal Quantity { get; set; }
    public string? Unit { get; set; }
    public decimal UnitCost { get; set; }
}

public sealed class PrRequest
{
    public Guid? BuildingId { get; set; }
    public Guid? StoreId { get; set; }
    public Guid? TaskId { get; set; }
    public DateTime? NeededBy { get; set; }
    public string? Reason { get; set; }
    public List<PurchaseLineRequest> Lines { get; set; } = [];
}

public sealed class PurchaseLineDto
{
    public Guid Id { get; set; }
    public Guid? ItemId { get; set; }
    public string? Sku { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string Unit { get; set; } = "pcs";
    public decimal UnitCost { get; set; }
    public decimal ReceivedQty { get; set; }
    public decimal Amount => Quantity * UnitCost;
}

public sealed class PrListItem
{
    public Guid Id { get; set; }
    public string PrNo { get; set; } = string.Empty;
    public string Status { get; set; } = "draft";
    public string Source { get; set; } = "manual";
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? StoreId { get; set; }
    public string? StoreName { get; set; }
    public Guid? TaskId { get; set; }
    public string? TaskNo { get; set; }
    public DateTime? NeededBy { get; set; }
    public string? Reason { get; set; }
    public decimal TotalEstimate { get; set; }
    public int LineCount { get; set; }
    public Guid? RequestedBy { get; set; }
    public string? RequestedByName { get; set; }
    public Guid? ApprovalRequestId { get; set; }
    public string? DecidedNote { get; set; }
    public Guid? PoId { get; set; }
    public string? PoNo { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class PrDetail
{
    public PrListItem Request { get; set; } = new();
    public IReadOnlyList<PurchaseLineDto> Lines { get; set; } = [];
    /// <summary>submit, edit, cancel, decide, order.</summary>
    public IReadOnlyList<string> Actions { get; set; } = [];
}

public sealed class DecisionRequest
{
    /// <summary>approved or rejected.</summary>
    public string Decision { get; set; } = "approved";
    public string? Note { get; set; }
}

public sealed class PrToPoRequest
{
    public Guid VendorId { get; set; }
    public Guid? StoreId { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public decimal TaxPercent { get; set; } = 18;
}

// ---- Purchase orders ----

public sealed class PoRequest
{
    public Guid VendorId { get; set; }
    public Guid StoreId { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public decimal TaxPercent { get; set; } = 18;
    public string? Notes { get; set; }
    public List<PurchaseLineRequest> Lines { get; set; } = [];
}

public sealed class PoListItem
{
    public Guid Id { get; set; }
    public string PoNo { get; set; } = string.Empty;
    public string Status { get; set; } = "draft";
    public Guid VendorId { get; set; }
    public string? VendorName { get; set; }
    public string? VendorEmail { get; set; }
    public Guid StoreId { get; set; }
    public string? StoreName { get; set; }
    public Guid? PrId { get; set; }
    public string? PrNo { get; set; }
    public DateTime? OrderDate { get; set; }
    public DateTime? ExpectedDate { get; set; }
    public decimal TaxPercent { get; set; }
    public decimal Subtotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal Total { get; set; }
    public string? Notes { get; set; }
    public int LineCount { get; set; }
    public bool Late { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class ReceiptDto
{
    public Guid Id { get; set; }
    public string ReceiptNo { get; set; } = string.Empty;
    public DateTime ReceivedAt { get; set; }
    public string? ReceivedByName { get; set; }
    public string? Note { get; set; }
    public Guid? InvoiceFileId { get; set; }
    public string? InvoiceUrl { get; set; }
    public int LineCount { get; set; }
}

public sealed class PoDetail
{
    public PoListItem Order { get; set; } = new();
    public IReadOnlyList<PurchaseLineDto> Lines { get; set; } = [];
    public IReadOnlyList<ReceiptDto> Receipts { get; set; } = [];
    /// <summary>edit, send, receive, cancel.</summary>
    public IReadOnlyList<string> Actions { get; set; } = [];
    public string? OrgName { get; set; }
    public string? StoreAddress { get; set; }
    /// <summary>A draft order can be emailed to the vendor (mail is set up and the vendor has an email).</summary>
    public bool CanEmail { get; set; }
    /// <summary>Why it cannot be emailed, for the button's hint.</summary>
    public string? EmailBlockedReason { get; set; }
}

public sealed class PoSendRequest
{
    /// <summary>Email the order to the vendor before marking it sent (owner question 12).</summary>
    public bool Email { get; set; }
}

public sealed class ReceiveLineRequest
{
    public Guid PoLineId { get; set; }
    public decimal Quantity { get; set; }
}

public sealed class ReceiveRequest
{
    public List<ReceiveLineRequest> Lines { get; set; } = [];
    public string? Note { get; set; }
    public Guid? InvoiceFileId { get; set; }
}

public sealed class PurchaseListQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Status { get; set; }
    public Guid? VendorId { get; set; }
    public string? Search { get; set; }
}
