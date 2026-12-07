using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("customers", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy | EntityTraits.Numbered)]
public sealed class Customer : Entity
{
    public string CustomerNo { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Industry { get; set; }
    public string Status { get; set; } = "prospect";
    public int? Employees { get; set; }
    public string? RegistrationId { get; set; }
    public string VerificationStatus { get; set; } = "pending";
    public Guid? VerifiedBy { get; set; }
    public string? Gstin { get; set; }
    public string? Pan { get; set; }
    public string? BillingAddress { get; set; }
    public DateTime? RenewalDate { get; set; }
    public string PaymentStanding { get; set; } = "pending";
}

[Table("customer_contacts", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class CustomerContact : Entity
{
    public Guid CustomerId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Designation { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public bool IsPrimary { get; set; }
}

[Table("customer_registrations", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class CustomerRegistration : Entity
{
    public string CompanyName { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? DocumentsJson { get; set; }
    public string Status { get; set; } = "pending";
    public Guid? ReviewedBy { get; set; }
    public string? ReviewNote { get; set; }
    public Guid? CustomerId { get; set; }
}

[Table("lead_sources", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class LeadSource : Entity
{
    public string Name { get; set; } = string.Empty;
    public string? Channel { get; set; }
}

[Table("leads", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class Lead : Entity
{
    public Guid? CustomerId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string ContactName { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Requirement { get; set; }
    public decimal EstimatedValue { get; set; }
    public string Stage { get; set; } = "new";
    public string? LostReason { get; set; }
    public Guid? SourceId { get; set; }
    public Guid? OwnerId { get; set; }
    public short? AiScore { get; set; }
    public DateTime? NextFollowUpAt { get; set; }
    public Guid? ConvertedCustomerId { get; set; }
}

[Table("lead_activities", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class LeadActivity : Entity
{
    public Guid LeadId { get; set; }
    public string ActivityType { get; set; } = "note";
    public string Summary { get; set; } = string.Empty;
    public DateTime OccurredAt { get; set; }
    public Guid? ByUser { get; set; }
}

[Table("lead_import_items", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class LeadImportItem : Entity
{
    public string SourceKind { get; set; } = "business_card";
    public Guid? FileId { get; set; }
    public string? ExtractedJson { get; set; }
    public string AiStatus { get; set; } = "ready";
    public string? Recommendation { get; set; }
    public Guid? MatchedLeadId { get; set; }
    public Guid? MatchedCustomerId { get; set; }
    public string ReviewState { get; set; } = "new";
}

[Table("site_visits", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class SiteVisit : Entity
{
    public Guid LeadId { get; set; }
    public Guid? SpaceId { get; set; }
    public DateTime ScheduledAt { get; set; }
    public Guid? HostUserId { get; set; }
    public string Status { get; set; } = "scheduled";
    public string? Notes { get; set; }
}

[Table("tenant_requests", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class TenantRequest : Entity
{
    /// <summary>Null for public portal requests where the tenant is not a known customer.</summary>
    public Guid? CustomerId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? SpaceId { get; set; }
    public string Category { get; set; } = "other";
    /// <summary>console, portal, email, whatsapp, phone (V021).</summary>
    public string Source { get; set; } = "console";
    public string Priority { get; set; } = "medium";
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = "open";
    /// <summary>The reference shown to the tenant (usually the raised work order number).</summary>
    public string? ReferenceNo { get; set; }
    public string? RequesterName { get; set; }
    public string? RequesterEmail { get; set; }
    public string? RequesterPhone { get; set; }
    public Guid? AttachmentFileId { get; set; }
    public Guid? MaintenanceTaskId { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
