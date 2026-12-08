namespace Facilio.Model.Dtos;

// Assets (/api/v1/assets, V017). PascalCase JSON like the rest of the API.

public sealed class AssetQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? FloorId { get; set; }
    public Guid? CategoryId { get; set; }
    /// <summary>Comma list of statuses.</summary>
    public string? Status { get; set; }
    /// <summary>AST-04: overdue, service_due (7 days), due_soon (30 days), up_to_date.</summary>
    public string? Maintenance { get; set; }
    /// <summary>AST-04: paid or pending (any purchase with that payment status).</summary>
    public string? Payment { get; set; }
    /// <summary>warranty_30: warranty ends within 30 days.</summary>
    public string? Warranty { get; set; }
    /// <summary>Children of one asset; "root" for top-level assets only.</summary>
    public string? Parent { get; set; }
    public string? Criticality { get; set; }
    /// <summary>name, code, next_service, value, updated.</summary>
    public string? Sort { get; set; }
}

public sealed class AssetListItem
{
    public Guid Id { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? ParentId { get; set; }
    public string? ParentName { get; set; }
    public int ChildCount { get; set; }
    public Guid? CategoryId { get; set; }
    public string? CategoryName { get; set; }
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? FloorId { get; set; }
    public string? FloorLabel { get; set; }
    public string? LocationText { get; set; }
    public decimal? PinX { get; set; }
    public decimal? PinY { get; set; }
    public string? BrandModel { get; set; }
    public string? SerialNo { get; set; }
    public string Status { get; set; } = "active";
    public string Criticality { get; set; } = "medium";
    public Guid? AssignedTo { get; set; }
    public string? AssigneeName { get; set; }
    public Guid? TeamId { get; set; }
    public string? TeamName { get; set; }
    public DateTime? PurchaseDate { get; set; }
    public decimal? PurchaseValue { get; set; }
    public DateTime? WarrantyUntil { get; set; }
    public DateTime? NextServiceDue { get; set; }
    public Guid? AmcId { get; set; }
    public string? AmcNo { get; set; }
    public DateTime? AmcEnds { get; set; }
    public Guid? PhotoFileId { get; set; }
    public int OpenWorkOrders { get; set; }
    public decimal PendingPayment { get; set; }
    /// <summary>overdue, service_due, due_soon, up_to_date, none.</summary>
    public string MaintenanceState { get; set; } = "none";
    public DateTime UpdatedAt { get; set; }
}

public sealed class AssetKpis
{
    public int Total { get; set; }
    public int Categories { get; set; }
    public int Active { get; set; }
    public int UnderService { get; set; }
    public int WarrantyExpiring30 { get; set; }
    public int ServiceOverdue { get; set; }
    public decimal AssetValue { get; set; }
    public decimal PaymentPending { get; set; }
}

public sealed class AssetRequest
{
    public string? AssetCode { get; set; }
    public string Name { get; set; } = string.Empty;
    public Guid? ParentId { get; set; }
    public Guid? CategoryId { get; set; }
    public Guid BuildingId { get; set; }
    public Guid? FloorId { get; set; }
    public Guid? SpaceId { get; set; }
    public string? LocationText { get; set; }
    public decimal? PinX { get; set; }
    public decimal? PinY { get; set; }
    public string? BrandModel { get; set; }
    public string? SerialNo { get; set; }
    public string Status { get; set; } = "active";
    public string Criticality { get; set; } = "medium";
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    public DateTime? PurchaseDate { get; set; }
    public decimal? PurchaseValue { get; set; }
    public DateTime? WarrantyUntil { get; set; }
    public Guid? AmcId { get; set; }
    public Guid? PhotoFileId { get; set; }
    public string? Notes { get; set; }
}

public sealed class AssetMeterDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string ReadingType { get; set; } = "cumulative";
    public decimal? LatestValue { get; set; }
    public DateTime? LatestReadAt { get; set; }
    public bool Active { get; set; }
    public IReadOnlyList<MeterReadingDto> Recent { get; set; } = [];
    /// <summary>Meter plans on this meter: when the next work order is raised.</summary>
    public IReadOnlyList<MeterPlanDto> Plans { get; set; } = [];
}

public sealed class MeterReadingDto
{
    public Guid Id { get; set; }
    public decimal Value { get; set; }
    public DateTime ReadAt { get; set; }
    public string Source { get; set; } = "manual";
    public string? ByName { get; set; }
    public string? Note { get; set; }
}

public sealed class MeterPlanDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public decimal? MeterInterval { get; set; }
    public decimal? MeterNextAt { get; set; }
    public bool Active { get; set; }
}

public sealed class AssetDocumentDto
{
    public Guid Id { get; set; }
    public Guid FileId { get; set; }
    public string Kind { get; set; } = "other";
    public string Title { get; set; } = string.Empty;
    public DateTime? ExpiresOn { get; set; }
    public string Filename { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? Url { get; set; }
}

public sealed class AssetPurchaseDto
{
    public Guid Id { get; set; }
    public Guid AssetId { get; set; }
    public string? AssetCode { get; set; }
    public string? AssetName { get; set; }
    public Guid? VendorId { get; set; }
    public string? VendorName { get; set; }
    public decimal Amount { get; set; }
    public string PaymentStatus { get; set; } = "pending";
    public DateTime? PaidOn { get; set; }
    public Guid? InvoiceFileId { get; set; }
    public string? InvoiceUrl { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AssetCostSummary
{
    public decimal Purchase { get; set; }
    public decimal Maintenance { get; set; }
    public decimal Labour { get; set; }
    public int WorkOrders { get; set; }
    public int OpenWorkOrders { get; set; }
    public decimal Total => Purchase + Maintenance;
}

public sealed class AssetDetail
{
    public AssetListItem Asset { get; set; } = new();
    public string? Notes { get; set; }
    public Guid? SpaceId { get; set; }
    public string QrToken { get; set; } = string.Empty;
    public string? PhotoUrl { get; set; }
    public IReadOnlyList<OptionItem> Path { get; set; } = [];
    public IReadOnlyList<AssetListItem> Children { get; set; } = [];
    public IReadOnlyList<AssetMeterDto> Meters { get; set; } = [];
    public IReadOnlyList<AssetDocumentDto> Documents { get; set; } = [];
    public IReadOnlyList<AssetPurchaseDto> Purchases { get; set; } = [];
    public IReadOnlyList<WorkOrderListItem> WorkOrders { get; set; } = [];
    public IReadOnlyList<PmPlanDto> Plans { get; set; } = [];
    public AssetCostSummary Cost { get; set; } = new();
    /// <summary>Spare parts used on this asset's work orders (owner question 9): issued minus returned.</summary>
    public IReadOnlyList<AssetPartUsed> Parts { get; set; } = [];
}

public sealed class AssetPartUsed
{
    public Guid ItemId { get; set; }
    public string Sku { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = "pcs";
    public decimal Quantity { get; set; }
    public decimal Cost { get; set; }
    public int WorkOrders { get; set; }
    public DateTime LastUsedAt { get; set; }
}

public sealed class MeterRequest
{
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public string ReadingType { get; set; } = "cumulative";
    public bool Active { get; set; } = true;
}

public sealed class ReadingRequest
{
    public decimal Value { get; set; }
    public DateTime? ReadAt { get; set; }
    public string? Note { get; set; }
}

public sealed class ReadingResult
{
    public AssetMeterDto Meter { get; set; } = new();
    /// <summary>Work orders raised by meter plans because of this reading.</summary>
    public IReadOnlyList<string> RaisedWorkOrders { get; set; } = [];
}

public sealed class DocumentRequest
{
    public Guid FileId { get; set; }
    public string Kind { get; set; } = "other";
    public string? Title { get; set; }
    public DateTime? ExpiresOn { get; set; }
}

public sealed class PurchaseRequest
{
    public Guid AssetId { get; set; }
    public Guid? VendorId { get; set; }
    public decimal Amount { get; set; }
    public string PaymentStatus { get; set; } = "pending";
    public DateTime? PaidOn { get; set; }
    public Guid? InvoiceFileId { get; set; }
}

public sealed class PurchaseQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Payment { get; set; }
    public Guid? VendorId { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Search { get; set; }
}

public sealed class FloorPlanDto
{
    public Guid FloorId { get; set; }
    public string Label { get; set; } = string.Empty;
    public Guid BuildingId { get; set; }
    public Guid? PlanFileId { get; set; }
    public string? PlanUrl { get; set; }
    public IReadOnlyList<AssetListItem> Assets { get; set; } = [];
}

public sealed class AssetOptions
{
    public IReadOnlyList<OptionItem> Buildings { get; set; } = [];
    /// <summary>ParentId = building.</summary>
    public IReadOnlyList<OptionItem> Floors { get; set; } = [];
    public IReadOnlyList<OptionItem> Categories { get; set; } = [];
    public IReadOnlyList<OptionItem> People { get; set; } = [];
    public IReadOnlyList<OptionItem> Teams { get; set; } = [];
    public IReadOnlyList<OptionItem> Vendors { get; set; } = [];
    /// <summary>Detail = contract end date.</summary>
    public IReadOnlyList<OptionItem> Amcs { get; set; } = [];
    /// <summary>ParentId = building; for choosing a parent asset.</summary>
    public IReadOnlyList<OptionItem> Assets { get; set; } = [];
}

/// <summary>What the public QR page shows: no internal data beyond the label.</summary>
public sealed class PublicAssetInfo
{
    public string Name { get; set; } = string.Empty;
    public string AssetCode { get; set; } = string.Empty;
    public string? BuildingName { get; set; }
    public string? FloorLabel { get; set; }
    public string? LocationText { get; set; }
    public int OpenRequests { get; set; }
    public string OrgName { get; set; } = string.Empty;
}

public sealed class PublicRequest
{
    public string Description { get; set; } = string.Empty;
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    /// <summary>Honeypot: real people leave it empty.</summary>
    public string? Website { get; set; }
}

public sealed class PublicRequestResult
{
    public string Reference { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}
