namespace Facilio.Model.Dtos;

// Connected CMMS work orders (/api/v1/work-orders). PascalCase JSON like the rest of the API.

public sealed class WorkOrderQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>Comma list of statuses, or "active" (everything not closed).</summary>
    public string? Status { get; set; }
    public string? Priority { get; set; }
    public string? Type { get; set; }
    public string? Source { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    /// <summary>Only work given to the signed-in person or to a team they belong to (My work).</summary>
    public bool Mine { get; set; }
    /// <summary>Orders raised by one preventive plan.</summary>
    public Guid? PmScheduleId { get; set; }
    /// <summary>today, tomorrow, week, overdue, stale (no update for 3 days).</summary>
    public string? Due { get; set; }
    public string? Search { get; set; }
    /// <summary>created, due, priority, updated.</summary>
    public string? Sort { get; set; }
}

public sealed class WorkOrderListItem
{
    public Guid Id { get; set; }
    public string TaskNo { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string MaintenanceType { get; set; } = string.Empty;
    public string? Category { get; set; }
    public string Source { get; set; } = "manual";
    public string Priority { get; set; } = "medium";
    public string Status { get; set; } = "open";
    public Guid BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public string? LocationText { get; set; }
    public Guid? AssetId { get; set; }
    public string? AssetName { get; set; }
    public string? AssetCode { get; set; }
    public Guid? AssignedTo { get; set; }
    public string? AssigneeName { get; set; }
    public Guid? TeamId { get; set; }
    public string? TeamName { get; set; }
    public Guid? VendorId { get; set; }
    public string? VendorName { get; set; }
    public DateTime? DueDate { get; set; }
    public DateTime? ResponseDueAt { get; set; }
    public DateTime? RespondedAt { get; set; }
    public DateTime? SlaDueAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    /// <summary>When the SLA clock was paused for the current hold (V056); null when it is running.</summary>
    public DateTime? OnHoldSince { get; set; }
    /// <summary>Minutes the SLA has been paused on earlier holds.</summary>
    public int HeldMinutes { get; set; }
    /// <summary>on_track, at_risk, breached, met, paused, none.</summary>
    public string SlaState { get; set; } = "none";
    public bool Overdue { get; set; }
}

public sealed class WorkOrderTimelineEntry
{
    public Guid Id { get; set; }
    public string? Note { get; set; }
    public string? StatusAfter { get; set; }
    public Guid? FileId { get; set; }
    public Guid? ByUser { get; set; }
    public string? ByName { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class WorkOrderChecklistDto
{
    public Guid Id { get; set; }
    public int SortOrder { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool Required { get; set; }
    public bool Done { get; set; }
    public string? DoneByName { get; set; }
    public DateTime? DoneAt { get; set; }
    public string? Remark { get; set; }
}

public sealed class WorkOrderLabourDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? UserName { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public int Minutes { get; set; }
    public decimal HourlyRate { get; set; }
    public decimal Cost { get; set; }
    public string? Note { get; set; }
}

public sealed class WorkOrderDetail
{
    public WorkOrderListItem Summary { get; set; } = new();
    public string? Description { get; set; }
    public string? RequesterName { get; set; }
    public string? RequesterEmail { get; set; }
    public string? RequesterPhone { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? VerifiedAt { get; set; }
    public int? Rating { get; set; }
    public string? OnHoldReason { get; set; }
    public decimal? EstimatedCost { get; set; }
    public decimal? ActualCost { get; set; }
    public decimal LabourCost { get; set; }
    /// <summary>Parts issued minus returned, at cost (V018).</summary>
    public decimal PartsCost { get; set; }
    public Guid? ApprovalRequestId { get; set; }
    public Guid? PmScheduleId { get; set; }
    public IReadOnlyList<WorkOrderChecklistDto> Checklist { get; set; } = [];
    public IReadOnlyList<WorkOrderLabourDto> Labour { get; set; } = [];
    public IReadOnlyList<WorkOrderPartDto> Parts { get; set; } = [];
    public IReadOnlyList<WorkOrderTimelineEntry> Timeline { get; set; } = [];
    /// <summary>Actions the current status allows: assign, start, hold, resume, complete, verify, reopen, cancel.</summary>
    public IReadOnlyList<string> Actions { get; set; } = [];
}

public sealed class WorkOrderCreateRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public string? LocationText { get; set; }
    public string MaintenanceType { get; set; } = "repair";
    public string? Category { get; set; }
    public string Priority { get; set; } = "medium";
    public string Source { get; set; } = "manual";
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    public Guid? VendorId { get; set; }
    public DateTime? DueDate { get; set; }
    public decimal? EstimatedCost { get; set; }
    public string? RequesterName { get; set; }
    public string? RequesterEmail { get; set; }
    public string? RequesterPhone { get; set; }
    /// <summary>Checklist steps as plain titles (none required).</summary>
    public List<string> Checklist { get; set; } = [];
    /// <summary>Checklist steps with the required flag (used by preventive plans).</summary>
    public List<ChecklistItemRequest> ChecklistItems { get; set; } = [];
}

/// <summary>One state change: assign, start, hold, resume, complete, verify, reopen, cancel.</summary>
public sealed class WorkOrderActionRequest
{
    public string? Note { get; set; }
    public string? Reason { get; set; }
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    public Guid? VendorId { get; set; }
    public DateTime? DueDate { get; set; }
    public decimal? ActualCost { get; set; }
    public int? Rating { get; set; }
    public Guid? FileId { get; set; }
}

public sealed class ChecklistItemRequest
{
    public string Title { get; set; } = string.Empty;
    public bool Required { get; set; }
}

public sealed class ChecklistToggleRequest
{
    public bool Done { get; set; }
    public string? Remark { get; set; }
}

public sealed class LabourRequest
{
    /// <summary>Worker; defaults to the signed-in user.</summary>
    public Guid? UserId { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    /// <summary>Used when no start/end is given.</summary>
    public int? Minutes { get; set; }
    public decimal HourlyRate { get; set; }
    public string? Note { get; set; }
}

public sealed class WorkOrderKpis
{
    public int Active { get; set; }
    public int Unassigned { get; set; }
    public int Overdue { get; set; }
    public int DueToday { get; set; }
    public int InProgress { get; set; }
    public int OnHold { get; set; }
    public int AwaitingApproval { get; set; }
    public int CompletedThisMonth { get; set; }
    /// <summary>Mean time to resolve, hours, last 30 days.</summary>
    public double? MttrHours { get; set; }
    /// <summary>Share of work orders closed within the resolution target, last 30 days.</summary>
    public double? SlaMetPercent { get; set; }
    /// <summary>Preventive work orders completed by their due date, last 30 days.</summary>
    public double? PmCompliancePercent { get; set; }
    public decimal CostThisMonth { get; set; }
}

public sealed class OptionItem
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Detail { get; set; }
    public Guid? ParentId { get; set; }
}

public sealed class WorkOrderOptions
{
    public IReadOnlyList<OptionItem> Buildings { get; set; } = [];
    public IReadOnlyList<OptionItem> Assets { get; set; } = [];
    public IReadOnlyList<OptionItem> People { get; set; } = [];
    public IReadOnlyList<OptionItem> Teams { get; set; } = [];
    public IReadOnlyList<OptionItem> Vendors { get; set; } = [];
}

public sealed class TeamRequest
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Active { get; set; } = true;
    public List<Guid> Members { get; set; } = [];
    public Guid? LeadId { get; set; }
}

public sealed class TeamDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Active { get; set; }
    public IReadOnlyList<OptionItem> Members { get; set; } = [];
    public Guid? LeadId { get; set; }
}

public sealed class SlaPolicyRequest
{
    public string Name { get; set; } = string.Empty;
    public string Priority { get; set; } = "medium";
    public int ResponseMinutes { get; set; }
    public int ResolutionMinutes { get; set; }
    public bool Active { get; set; } = true;
}

/// <summary>
/// Which work orders a user may see or change, from role_permissions.scope_rule:
/// "all"; "own" (created by them or assigned to them); "assigned" (assigned to
/// them or to a team they belong to).
/// </summary>
public sealed record WorkOrderScope(Guid UserId, string Rule)
{
    public bool Unrestricted => Rule == "all";
}

// ---- Preventive plans (/api/v1/pm-plans, V016) ----

public sealed class PmPlanQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    /// <summary>true, false or empty for both.</summary>
    public bool? Active { get; set; }
    /// <summary>week, month: plans whose next due date falls in that window.</summary>
    public string? Due { get; set; }
}

public sealed class PmPlanRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public string? LocationText { get; set; }
    public string MaintenanceType { get; set; } = "preventive";
    public string? Category { get; set; }
    public string Priority { get; set; } = "medium";
    /// <summary>day, week, month, year.</summary>
    public string FrequencyUnit { get; set; } = "month";
    public int FrequencyEvery { get; set; } = 1;
    /// <summary>time (calendar) or meter (every MeterInterval units of a meter).</summary>
    public string TriggerType { get; set; } = "time";
    public Guid? MeterId { get; set; }
    public decimal? MeterInterval { get; set; }
    /// <summary>How many days before the due date the work order is created.</summary>
    public int LeadDays { get; set; } = 7;
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public Guid? AssignedTo { get; set; }
    public Guid? TeamId { get; set; }
    public Guid? VendorId { get; set; }
    public decimal? EstimatedCost { get; set; }
    public List<ChecklistItemRequest> Checklist { get; set; } = [];
    public bool Active { get; set; } = true;
}

public sealed class PmPlanDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? AssetId { get; set; }
    public string? AssetName { get; set; }
    public string? AssetCode { get; set; }
    public string? LocationText { get; set; }
    public string MaintenanceType { get; set; } = "preventive";
    public string? Category { get; set; }
    public string Priority { get; set; } = "medium";
    public string FrequencyUnit { get; set; } = "month";
    public int FrequencyEvery { get; set; } = 1;
    public string TriggerType { get; set; } = "time";
    public Guid? MeterId { get; set; }
    public string? MeterName { get; set; }
    public string? MeterUnit { get; set; }
    public decimal? MeterInterval { get; set; }
    public decimal? MeterNextAt { get; set; }
    public decimal? MeterLatest { get; set; }
    public int LeadDays { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public DateTime? NextDue { get; set; }
    public DateTime? LastGeneratedDue { get; set; }
    public Guid? LastTaskId { get; set; }
    public string? LastTaskNo { get; set; }
    public string? LastTaskStatus { get; set; }
    public Guid? DefaultAssignee { get; set; }
    public string? AssigneeName { get; set; }
    public Guid? TeamId { get; set; }
    public string? TeamName { get; set; }
    public Guid? VendorId { get; set; }
    public string? VendorName { get; set; }
    public decimal? EstimatedCost { get; set; }
    public string? ChecklistJson { get; set; }
    public bool Active { get; set; }
    public int OpenOrders { get; set; }
    public int ChecklistCount { get; set; }
}

public sealed class PmPlanDetail
{
    public PmPlanDto Plan { get; set; } = new();
    public IReadOnlyList<ChecklistItemRequest> Checklist { get; set; } = [];
    /// <summary>The next due dates (up to 6) and the day each work order will be created.</summary>
    public IReadOnlyList<PmOccurrence> Upcoming { get; set; } = [];
    public IReadOnlyList<WorkOrderListItem> RecentOrders { get; set; } = [];
}

public sealed class PmOccurrence
{
    public DateTime DueDate { get; set; }
    public DateTime CreateOn { get; set; }
}

public sealed class PmKpis
{
    public int ActivePlans { get; set; }
    public int DueThisWeek { get; set; }
    public int GeneratedThisMonth { get; set; }
    public int OpenPreventive { get; set; }
}

// ---- Inspections (V019, milestone G) ----

public sealed class InspectionTemplateQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Search { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public bool? Active { get; set; }
}

public sealed class InspectionTemplateItemRequest
{
    public string Title { get; set; } = string.Empty;
    public bool Required { get; set; }
    public string? ExpectedResult { get; set; }
}

public sealed class InspectionTemplateRequest
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public string? LocationText { get; set; }
    public string? Category { get; set; }
    public bool Active { get; set; } = true;
    public List<InspectionTemplateItemRequest> Items { get; set; } = [];
    /// <summary>Repeat on a schedule: day, week, month or year. Null or empty: made by hand only.</summary>
    public string? RepeatUnit { get; set; }
    public int? RepeatEvery { get; set; }
    public DateTime? RepeatStart { get; set; }
    public DateTime? RepeatEnd { get; set; }
    /// <summary>HH:MM, local time; 09:00 when not given.</summary>
    public string? RepeatTime { get; set; }
    public int LeadDays { get; set; }
    public Guid? DefaultInspectorId { get; set; }
}

public sealed class InspectionTemplateItemDto
{
    public Guid Id { get; set; }
    public int SortOrder { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool Required { get; set; }
    public string? ExpectedResult { get; set; }
}

public sealed class InspectionTemplateDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? AssetId { get; set; }
    public string? AssetName { get; set; }
    public string? LocationText { get; set; }
    public string? Category { get; set; }
    public bool Active { get; set; }
    public int ItemCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public string? RepeatUnit { get; set; }
    public int? RepeatEvery { get; set; }
    public DateTime? RepeatStart { get; set; }
    public DateTime? RepeatEnd { get; set; }
    public string? RepeatTime { get; set; }
    public int LeadDays { get; set; }
    public Guid? DefaultInspectorId { get; set; }
    public string? DefaultInspectorName { get; set; }
    /// <summary>The next occurrence still to be created; null when it does not repeat or the schedule has ended.</summary>
    public DateTime? NextDue { get; set; }
}

public sealed class InspectionRunQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    /// <summary>Comma-separated statuses, or "overdue".</summary>
    public string? Status { get; set; }
    public Guid? InspectorId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public Guid? TemplateId { get; set; }
    public string? Search { get; set; }
}

/// <summary>One item's result while inspecting (by finding id), or a new ad-hoc item when Id is empty.</summary>
public sealed class InspectionFindingRequest
{
    public Guid? Id { get; set; }
    public Guid? ItemId { get; set; }
    public string ItemTitle { get; set; } = string.Empty;
    public string Result { get; set; } = "pending";
    public string? Remark { get; set; }
    public Guid? PhotoFileId { get; set; }
}

public sealed class InspectionRunCreateRequest
{
    public string Title { get; set; } = string.Empty;
    public Guid? TemplateId { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? AssetId { get; set; }
    public string? LocationText { get; set; }
    public DateTime? ScheduledFor { get; set; }
    public Guid? InspectorId { get; set; }
    public string? Notes { get; set; }
    /// <summary>Extra items when there is no template (or on top of it).</summary>
    public List<InspectionFindingRequest> Findings { get; set; } = [];
}

public sealed class InspectionFindingsSaveRequest
{
    public List<InspectionFindingRequest> Findings { get; set; } = [];
}

public sealed class InspectionRunActionRequest
{
    public string? Notes { get; set; }
    public Guid? InspectorId { get; set; }
    public List<InspectionFindingRequest>? Findings { get; set; }
}

public sealed class InspectionFindingDto
{
    public Guid Id { get; set; }
    public Guid? ItemId { get; set; }
    public string ItemTitle { get; set; } = string.Empty;
    public bool Required { get; set; }
    public int SortOrder { get; set; }
    public string Result { get; set; } = "pending";
    public string? Remark { get; set; }
    public Guid? PhotoFileId { get; set; }
    public string? PhotoUrl { get; set; }
    public Guid? WorkOrderId { get; set; }
    public string? WorkOrderNo { get; set; }
    public string? WorkOrderStatus { get; set; }
    /// <summary>False when the viewer's scope does not include that work order (shown as text, not a link).</summary>
    public bool WorkOrderVisible { get; set; } = true;
    public DateTime? CheckedAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class InspectionRunListItem
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid? TemplateId { get; set; }
    public string? TemplateName { get; set; }
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? AssetId { get; set; }
    public string? AssetName { get; set; }
    public string? LocationText { get; set; }
    public string Status { get; set; } = "scheduled";
    public DateTime? ScheduledFor { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public Guid? InspectorId { get; set; }
    public string? InspectorName { get; set; }
    public int FindingsTotal { get; set; }
    public int PassCount { get; set; }
    public int FailCount { get; set; }
    public int PendingCount { get; set; }
    public bool Overdue { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class InspectionRunDetail
{
    public InspectionRunListItem Summary { get; set; } = new();
    public string? Notes { get; set; }
    public IReadOnlyList<InspectionFindingDto> Findings { get; set; } = [];
    /// <summary>start, record (save results), complete, cancel, reopen.</summary>
    public IReadOnlyList<string> Actions { get; set; } = [];
}

public sealed class InspectionKpis
{
    public int Total { get; set; }
    public int Scheduled { get; set; }
    public int InProgress { get; set; }
    public int Completed { get; set; }
    public int Overdue { get; set; }
    public int FailedFindings { get; set; }
    /// <summary>Failed items whose work order is still open.</summary>
    public int OpenFindings { get; set; }
    /// <summary>Checked items that passed in the last 90 days, in %.</summary>
    public decimal PassRate { get; set; }
}

public sealed class InspectionOptions
{
    public IReadOnlyList<OptionItem> Templates { get; set; } = [];
    public IReadOnlyList<OptionItem> Buildings { get; set; } = [];
    public IReadOnlyList<OptionItem> Assets { get; set; } = [];
    public IReadOnlyList<OptionItem> Inspectors { get; set; } = [];
}

/// <summary>Organisation-wide maintenance settings (V056).</summary>
public sealed class MaintenanceSettingsDto
{
    /// <summary>Owner question 7, default on: time on hold does not count against the SLA.</summary>
    public bool PauseSlaOnHold { get; set; } = true;
}
