namespace Facilio.Model.Dtos;

public sealed class DashboardKpi
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public decimal Value { get; set; }
    public string? Unit { get; set; }
    public decimal? DeltaPct { get; set; }
    public string? Hint { get; set; }
    public string? Link { get; set; }
}

public sealed class AttentionItem
{
    public string Category { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? Detail { get; set; }
    public string Severity { get; set; } = "medium";
    public string? EntityType { get; set; }
    public Guid? EntityId { get; set; }
    public string? Link { get; set; }
}

public sealed class ActivityItem
{
    public Guid Id { get; set; }
    public string Module { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string? Actor { get; set; }
    public DateTime OccurredAt { get; set; }
}

public sealed class UpcomingItem
{
    public string Title { get; set; } = string.Empty;
    public string Kind { get; set; } = "visit";
    public DateTime At { get; set; }
    public string? Detail { get; set; }
    public Guid? EntityId { get; set; }
}

public sealed class ChartPoint
{
    public string Label { get; set; } = string.Empty;
    public decimal Value { get; set; }
    public decimal? Secondary { get; set; }
}

/// <summary>
/// What the signed-in person may see on the dashboard: their permission keys and
/// their work order scope. Cards, lists and activity for modules they cannot open
/// are left out, so a technician never sees revenue or the pipeline.
/// </summary>
public sealed record DashboardAccess(IReadOnlySet<string> Permissions, WorkOrderScope Maintenance)
{
    public bool Can(string key) => Permissions.Contains(key);
}

public sealed class DashboardSummary
{
    public IReadOnlyList<DashboardKpi> Kpis { get; set; } = [];
    public IReadOnlyList<AttentionItem> Attention { get; set; } = [];
    public IReadOnlyList<ActivityItem> Activity { get; set; } = [];
}

public sealed class LeadStageChangeRequest
{
    public string Stage { get; set; } = string.Empty;
    public string? Note { get; set; }
    public string? LostReason { get; set; }
}

public sealed class LeadActivityRequest
{
    public string ActivityType { get; set; } = "note";
    public string Summary { get; set; } = string.Empty;
    public DateTime? OccurredAt { get; set; }
}

public sealed class SiteVisitRequest
{
    public DateTime ScheduledAt { get; set; }
    public Guid? SpaceId { get; set; }
    public Guid? HostUserId { get; set; }
    public string? Notes { get; set; }
}

public sealed class PipelineSummary
{
    public IReadOnlyList<ChartPoint> Stages { get; set; } = [];
    public decimal PipelineValue { get; set; }
    public decimal WonValue { get; set; }
    public decimal ConversionPct { get; set; }
    public int TotalLeads { get; set; }
}

public sealed class QuotationSendRequest
{
    public string Channel { get; set; } = "email";
    public string? Message { get; set; }
}

public sealed class QuotationStatusRequest
{
    public string Status { get; set; } = string.Empty;
    public string? Note { get; set; }
}

public sealed class QuotationItemDto
{
    public Guid? Id { get; set; }
    public string ChargeType { get; set; } = "space_rent";
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; } = 1;
    public decimal Rate { get; set; }
    public string Frequency { get; set; } = "monthly";
    public int SortOrder { get; set; }
}

public sealed class QuotationCreateRequest
{
    public Guid CustomerId { get; set; }
    public Guid? LeadId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? SpaceId { get; set; }
    public int? LeaseTermMonths { get; set; }
    public DateTime? MoveInDate { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal TaxPct { get; set; } = 18;
    public DateTime? ValidUntil { get; set; }
    public List<QuotationItemDto> Items { get; set; } = [];
}

public sealed class InvoiceItemDto
{
    public string ChargeType { get; set; } = "rent";
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; } = 1;
    public decimal Rate { get; set; }
    public string Frequency { get; set; } = "monthly";
    public Guid? SpaceId { get; set; }
    public int SortOrder { get; set; }
}

public sealed class InvoiceCreateRequest
{
    public Guid CustomerId { get; set; }
    public Guid BuildingId { get; set; }
    public Guid? LeaseId { get; set; }
    public DateTime? BillDate { get; set; }
    public DateTime? DueDate { get; set; }
    public DateTime? PeriodStart { get; set; }
    public DateTime? PeriodEnd { get; set; }
    public decimal DiscountPct { get; set; }
    public decimal TaxPct { get; set; } = 18;
    public decimal PreviousDue { get; set; }
    public string? NotesInternal { get; set; }
    public List<InvoiceItemDto> Items { get; set; } = [];
}

public sealed class InvoiceGenerateRequest
{
    public DateTime? BillingMonth { get; set; }
    public Guid? BuildingId { get; set; }
    public bool DryRun { get; set; }
}

public sealed class PaymentCreateRequest
{
    public Guid CustomerId { get; set; }
    public Guid? InvoiceId { get; set; }
    public string PaymentFor { get; set; } = "monthly_rent";
    public string Method { get; set; } = "bank_transfer";
    public decimal Amount { get; set; }
    public string Status { get; set; } = "paid";
    public DateTime? PaidOn { get; set; }
    public string? TransactionRef { get; set; }
    public string? NotesInternal { get; set; }
}

public sealed class PaymentSummaryDto
{
    public decimal Collected { get; set; }
    public decimal Pending { get; set; }
    public decimal Overdue { get; set; }
    public int Count { get; set; }
}

public sealed class AllocationConfirmRequest
{
    public bool CreateLease { get; set; } = true;
    public int LeaseTermMonths { get; set; } = 36;
    public DateTime? StartDate { get; set; }
    public decimal MonthlyRent { get; set; }
    public decimal SecurityDeposit { get; set; }
}

public sealed class MaintenanceAssignRequest
{
    public Guid? AssignedTo { get; set; }
    public Guid? VendorId { get; set; }
    public DateTime? DueDate { get; set; }
}

public sealed class MaintenanceCompleteRequest
{
    public decimal? ActualCost { get; set; }
    public string? Note { get; set; }
    public Guid? FileId { get; set; }
}

public sealed class MaintenanceUpdateRequest
{
    public string? Note { get; set; }
    public string? StatusAfter { get; set; }
    public Guid? FileId { get; set; }
}

public sealed class ApprovalDecisionRequest
{
    public string Decision { get; set; } = "approved";
    public string? Note { get; set; }
}

public sealed class AiAskRequest
{
    public string Question { get; set; } = string.Empty;
    public string? Module { get; set; }
    public bool CreateTask { get; set; }
}

public sealed class AiAskResponse
{
    public string Answer { get; set; } = string.Empty;
    public IReadOnlyList<string> ToolsUsed { get; set; } = [];
    public IReadOnlyList<AiFact> Facts { get; set; } = [];
    public string? SuggestedAction { get; set; }
    public string? Link { get; set; }
}

public sealed class AiFact
{
    public string Label { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
}

public sealed class AiChatMessage
{
    public string Role { get; set; } = "user";
    public string Content { get; set; } = string.Empty;
}

public sealed class AiChatRequest
{
    public List<AiChatMessage> Messages { get; set; } = [];
}

public sealed class SavedReportRequest
{
    public string ReportType { get; set; } = "rooms";
    public string Name { get; set; } = string.Empty;
    public Dictionary<string, string>? Filters { get; set; }
}

public sealed class ExportRequest
{
    public string ReportType { get; set; } = "rooms";
    public string Format { get; set; } = "csv";
    public Dictionary<string, string>? Filters { get; set; }
}

/// <summary>One export as the person who asked for it sees it (V054).</summary>
public sealed record ExportJobView(Guid Id, string ReportType, string Format, string Status, int? RowCount,
    string? Error, DateTime CreatedAt, DateTime? FinishedAt, DateTime? ExpiresAt, string? FileName, string? DownloadUrl);

/// <summary>A finished export file, returned directly by the small (instant) exports.</summary>
public sealed record ExportFile(byte[] Content, string ContentType, string FileName);

public sealed class RolePermissionsRequest
{
    public List<RolePermissionEntry> Permissions { get; set; } = [];
}

public sealed class RolePermissionEntry
{
    public Guid PermissionId { get; set; }
    public string ScopeRule { get; set; } = "all";
}

public sealed class InviteUserRequest
{
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public Guid RoleId { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Phone { get; set; }
}

public sealed class NotificationReadRequest
{
    public List<Guid> Ids { get; set; } = [];
}

public sealed class NotificationDigestRequest
{
    public string? Digest { get; set; }
}

public sealed class NotificationPreferenceRequest
{
    public string Category { get; set; } = string.Empty;
    public bool Email { get; set; } = true;
    public bool Sms { get; set; }
    public bool Push { get; set; } = true;
    public bool InApp { get; set; } = true;
}

public sealed class NotificationPreferencesRequest
{
    public List<NotificationPreferenceRequest> Items { get; set; } = [];
}

public sealed class SpaceMatch
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public Guid BuildingId { get; set; }
    public decimal AreaSqft { get; set; }
    public decimal BaseRent { get; set; }
    public string Status { get; set; } = string.Empty;
    public int Score { get; set; }
    public string? Reason { get; set; }
}

public sealed class LookupItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal? Rate { get; set; }
}
