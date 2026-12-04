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
    /// <summary>today, week, overdue.</summary>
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
    /// <summary>on_track, at_risk, breached, met, none.</summary>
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
    public Guid? ApprovalRequestId { get; set; }
    public Guid? PmScheduleId { get; set; }
    public IReadOnlyList<WorkOrderChecklistDto> Checklist { get; set; } = [];
    public IReadOnlyList<WorkOrderLabourDto> Labour { get; set; } = [];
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
    public List<string> Checklist { get; set; } = [];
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
