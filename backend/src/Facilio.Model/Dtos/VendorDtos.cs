namespace Facilio.Model.Dtos;

// Vendors and contracts (V023, milestone F). PascalCase JSON.

public sealed class VendorQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public string? Status { get; set; }
    public string? ServiceType { get; set; }
    /// <summary>name (default), spend, score, open.</summary>
    public string? Sort { get; set; }
}

public sealed class VendorListItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ServiceType { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? City { get; set; }
    public string Status { get; set; } = "active";
    public int OpenWorkOrders { get; set; }
    public int CompletedWorkOrders { get; set; }
    /// <summary>Completed within the SLA, in % (null with nothing completed under an SLA).</summary>
    public decimal? OnTimeRate { get; set; }
    public decimal? AverageRating { get; set; }
    /// <summary>Work order costs plus purchase orders sent or received, last 12 months.</summary>
    public decimal Spend { get; set; }
    public int ActiveContracts { get; set; }
    public DateTime? NextContractEnd { get; set; }
}

public sealed class VendorRequest
{
    public string Name { get; set; } = string.Empty;
    public string? ServiceType { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Gstin { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public int? PaymentTerms { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = "active";
}

public sealed class VendorScorecard
{
    public int WorkOrders { get; set; }
    public int Open { get; set; }
    public int Completed { get; set; }
    public int Overdue { get; set; }
    public decimal? OnTimeRate { get; set; }
    public decimal? AverageRating { get; set; }
    public int Ratings { get; set; }
    /// <summary>Average hours from creation to completion.</summary>
    public decimal? AverageHours { get; set; }
    public decimal WorkOrderSpend { get; set; }
    public decimal PurchaseSpend { get; set; }
    public decimal ContractValue { get; set; }
}

public sealed class VendorWorkOrder
{
    public Guid Id { get; set; }
    public string TaskNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Priority { get; set; } = string.Empty;
    public string? BuildingName { get; set; }
    public DateTime? DueDate { get; set; }
    public DateTime? CompletedAt { get; set; }
    public bool? OnTime { get; set; }
    public int? Rating { get; set; }
    public decimal? ActualCost { get; set; }
}

public sealed class VendorPurchaseOrder
{
    public Guid Id { get; set; }
    public string PoNo { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime? OrderDate { get; set; }
    public decimal Total { get; set; }
}

public sealed class VendorDetail
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? ServiceType { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Gstin { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public int? PaymentTerms { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = "active";
    public DateTime CreatedAt { get; set; }
    public VendorScorecard Score { get; set; } = new();
    public IReadOnlyList<ContractDto> Contracts { get; set; } = [];
    public IReadOnlyList<VendorWorkOrder> WorkOrders { get; set; } = [];
    public IReadOnlyList<VendorPurchaseOrder> PurchaseOrders { get; set; } = [];
    public IReadOnlyList<OptionItem> Assets { get; set; } = [];
}

public sealed class ContractQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public Guid? VendorId { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Type { get; set; }
    /// <summary>active, expiring (within 60 days), expired, upcoming, renewed.</summary>
    public string? State { get; set; }
    public string? Search { get; set; }
}

public sealed class ContractDto
{
    public Guid Id { get; set; }
    public Guid VendorId { get; set; }
    public string? VendorName { get; set; }
    public string? ContractNo { get; set; }
    public string? Title { get; set; }
    public string ContractType { get; set; } = "amc";
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal AnnualCost { get; set; }
    public int? VisitsPerYear { get; set; }
    public int NoticeDays { get; set; }
    public bool AutoRenew { get; set; }
    public string? Terms { get; set; }
    public Guid? FileId { get; set; }
    public string? FileUrl { get; set; }
    /// <summary>upcoming, active, expiring (ends within 60 days), expired, renewed (a later contract continues it).</summary>
    public string State { get; set; } = "active";
    public int DaysLeft { get; set; }
    /// <summary>Last day to give notice (end date minus notice days).</summary>
    public DateTime NoticeBy { get; set; }
    public int AssetCount { get; set; }
}

public sealed class ContractRequest
{
    public Guid VendorId { get; set; }
    public string? ContractNo { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ContractType { get; set; } = "amc";
    public Guid? BuildingId { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal AnnualCost { get; set; }
    public int? VisitsPerYear { get; set; }
    public int NoticeDays { get; set; } = 30;
    public bool AutoRenew { get; set; }
    public string? Terms { get; set; }
    public Guid? FileId { get; set; }
    /// <summary>Assets covered (their AMC link is set to this contract).</summary>
    public List<Guid> AssetIds { get; set; } = [];
}

public sealed class RenewRequest
{
    public DateTime EndDate { get; set; }
    public decimal? AnnualCost { get; set; }
    public Guid? FileId { get; set; }
}

public sealed class VendorKpis
{
    public int Active { get; set; }
    public int ActiveContracts { get; set; }
    public int ExpiringContracts { get; set; }
    public int ExpiredContracts { get; set; }
    public decimal ContractValue { get; set; }
    public decimal Spend { get; set; }
    public int OpenWorkOrders { get; set; }
}
