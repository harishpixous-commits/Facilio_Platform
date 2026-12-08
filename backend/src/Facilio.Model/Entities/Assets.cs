using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("asset_categories", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class AssetCategory : Entity
{
    public string Name { get; set; } = string.Empty;
    public int? DefaultServiceDays { get; set; }
}

[Table("vendors", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class Vendor : Entity
{
    public string Name { get; set; } = string.Empty;
    public string? ServiceType { get; set; }
    public string? ContactName { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Gstin { get; set; }
    public string Status { get; set; } = "active";
}

[Table("amc_contracts", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class AmcContract : Entity
{
    public Guid VendorId { get; set; }
    public string? ContractNo { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public decimal AnnualCost { get; set; }
    public string? Terms { get; set; }
}

[Table("assets", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Asset : Entity
{
    /// <summary>Parent in the asset tree, e.g. AHU-3 under Chiller plant (V017).</summary>
    public Guid? ParentId { get; set; }
    public string AssetCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public Guid? CategoryId { get; set; }
    public Guid BuildingId { get; set; }
    public Guid? FloorId { get; set; }
    public Guid? SpaceId { get; set; }
    public string? LocationText { get; set; }
    public decimal? PinX { get; set; }
    public decimal? PinY { get; set; }
    public string? BrandModel { get; set; }
    public string? SerialNo { get; set; }
    /// <summary>active, maintenance (under service), pending (not yet installed), inactive, retired.</summary>
    public string Status { get; set; } = "active";
    public string Criticality { get; set; } = "medium";
    public Guid? AssignedTo { get; set; }
    public string? AssignedTeam { get; set; }
    public Guid? TeamId { get; set; }
    public DateTime? PurchaseDate { get; set; }
    public decimal? PurchaseValue { get; set; }
    public DateTime? WarrantyUntil { get; set; }
    public DateTime? NextServiceDue { get; set; }
    public Guid? AmcId { get; set; }
    public Guid? PhotoFileId { get; set; }
    public string? Notes { get; set; }
    /// <summary>Random token printed in the QR label (public scan page /q/{token}).</summary>
    public string QrToken { get; set; } = string.Empty;
}

[Table("asset_purchases", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class AssetPurchase : Entity
{
    public Guid AssetId { get; set; }
    public Guid? VendorId { get; set; }
    public decimal Amount { get; set; }
    public string PaymentStatus { get; set; } = "pending";
    public DateTime? PaidOn { get; set; }
    public Guid? InvoiceFileId { get; set; }
}

[Table("pm_schedules", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class PmSchedule : Entity
{
    /// <summary>Optional since V016: a plan can cover a location without one asset.</summary>
    public Guid? AssetId { get; set; }
    public Guid? BuildingId { get; set; }
    public string? LocationText { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string MaintenanceType { get; set; } = "preventive";
    public string? Category { get; set; }
    public string Priority { get; set; } = "medium";
    public string FrequencyUnit { get; set; } = "month";
    public int FrequencyEvery { get; set; } = 1;
    /// <summary>time (calendar) or meter (every MeterInterval units of a meter, V017).</summary>
    public string TriggerType { get; set; } = "time";
    public Guid? MeterId { get; set; }
    public decimal? MeterInterval { get; set; }
    /// <summary>The meter value at which the next work order is raised.</summary>
    public decimal? MeterNextAt { get; set; }
    public int LeadDays { get; set; } = 7;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? NextDue { get; set; }
    public DateTime? LastGeneratedDue { get; set; }
    public Guid? LastTaskId { get; set; }
    public Guid? DefaultAssignee { get; set; }
    public Guid? TeamId { get; set; }
    public Guid? VendorId { get; set; }
    public decimal? EstimatedCost { get; set; }
    /// <summary>JSON array of { "title": "...", "required": true }.</summary>
    public string? ChecklistJson { get; set; }
    public bool Active { get; set; } = true;
}

[Table("maintenance_tasks", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class MaintenanceTask : Entity
{
    public string TaskNo { get; set; } = string.Empty;
    /// <summary>Short subject of the work order (V015).</summary>
    public string? Title { get; set; }
    public Guid? AssetId { get; set; }
    public Guid BuildingId { get; set; }
    public string? LocationText { get; set; }
    public string MaintenanceType { get; set; } = "repair";
    public string? Category { get; set; }
    /// <summary>manual, portal, email, whatsapp, phone, qr, pm, inspection, ai, api (V015).</summary>
    public string Source { get; set; } = "manual";
    public string? RequesterName { get; set; }
    public string? RequesterEmail { get; set; }
    public string? RequesterPhone { get; set; }
    public string Priority { get; set; } = "medium";
    public string Status { get; set; } = "scheduled";
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    public Guid? VendorId { get; set; }
    public DateTime? DueDate { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public Guid? VerifiedBy { get; set; }
    public int? Rating { get; set; }
    public decimal? EstimatedCost { get; set; }
    public decimal? ActualCost { get; set; }
    public decimal LabourCost { get; set; }
    /// <summary>Issued minus returned parts at their cost (V018). Written only by the inventory service.</summary>
    [IgnoreColumn]
    public decimal PartsCost { get; set; }
    public Guid? PmScheduleId { get; set; }
    /// <summary>The plan occurrence this order was generated for (unique per plan, V016).</summary>
    public DateTime? PmDueDate { get; set; }
    public Guid? TenantRequestId { get; set; }
    public Guid? ApprovalRequestId { get; set; }
    /// <summary>Resolution target.</summary>
    public DateTime? SlaDueAt { get; set; }
    public Guid? SlaPolicyId { get; set; }
    public DateTime? ResponseDueAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public string? OnHoldReason { get; set; }
    /// <summary>When the SLA pause began; set on hold only while the organisation pauses SLA on hold (V056).</summary>
    public DateTime? OnHoldSince { get; set; }
    /// <summary>Total minutes the SLA was paused; the resolve-by time has already been moved by this much.</summary>
    public int HeldMinutes { get; set; }
    public string? Description { get; set; }
}

[Table("maintenance_updates", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class MaintenanceUpdate : Entity
{
    public Guid TaskId { get; set; }
    public string? Note { get; set; }
    public Guid? FileId { get; set; }
    public string? StatusAfter { get; set; }
    public Guid? ByUser { get; set; }
}
