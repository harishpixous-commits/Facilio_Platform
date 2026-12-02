using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("quotations", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Quotation : Entity
{
    public string QuoteNo { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public Guid? LeadId { get; set; }
    public Guid? RequirementId { get; set; }
    public string Status { get; set; } = "draft";
    public Guid? BuildingId { get; set; }
    public Guid? SpaceId { get; set; }
    public int? LeaseTermMonths { get; set; }
    public DateTime? MoveInDate { get; set; }
    public decimal Subtotal { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal Total { get; set; }
    public DateTime? ValidUntil { get; set; }
    public Guid? OwnerId { get; set; }
    public string? SentVia { get; set; }
    public DateTime? SentAt { get; set; }
    public Guid? PdfFileId { get; set; }
    public string? AiRecommendation { get; set; }
}

[Table("quotation_items", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class QuotationItem : Entity
{
    public Guid QuotationId { get; set; }
    public string ChargeType { get; set; } = "space_rent";
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal Rate { get; set; }
    public string Frequency { get; set; } = "monthly";
    public decimal Amount { get; set; }
    public int SortOrder { get; set; }
}

[Table("quotation_followups", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class QuotationFollowup : Entity
{
    public Guid QuotationId { get; set; }
    public Guid? AssignedTo { get; set; }
    public string Action { get; set; } = "remind";
    public DateTime DueAt { get; set; }
    public DateTime? DoneAt { get; set; }
    public string? Note { get; set; }
}

[Table("leases", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Lease : Entity
{
    public string LeaseNo { get; set; } = string.Empty;
    public Guid CustomerId { get; set; }
    public Guid? QuotationId { get; set; }
    public string Status { get; set; } = "draft";
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string BillingCycle { get; set; } = "monthly";
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
    public decimal EscalationPct { get; set; }
    public Guid? AgreementFileId { get; set; }
    public Guid? RenewalOf { get; set; }
}

[Table("lease_spaces", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class LeaseSpace : Entity
{
    public Guid LeaseId { get; set; }
    public Guid SpaceId { get; set; }
    public decimal Rent { get; set; }
    public DateTime FromDate { get; set; }
    public DateTime? ToDate { get; set; }
}

[Table("space_allocations", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class SpaceAllocation : Entity
{
    public Guid CustomerId { get; set; }
    public Guid? QuotationId { get; set; }
    public Guid SpaceId { get; set; }
    public string Status { get; set; } = "draft";
    public Guid? RequirementId { get; set; }
    public Guid? ApprovalRequestId { get; set; }
    public DateTime? AllocatedAt { get; set; }
}

[Table("allocation_documents", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class AllocationDocument : Entity
{
    public Guid AllocationId { get; set; }
    public string DocType { get; set; } = "other";
    public Guid FileId { get; set; }
    public bool Verified { get; set; }
}
