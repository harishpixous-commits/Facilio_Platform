namespace Facilio.Model.Dtos;

// Milestone H — public service portal (tenant requests) and the console inbox.

public sealed class PortalCategoryOption
{
    public string Value { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

/// <summary>What the public portal page shows for a building link.</summary>
public sealed class PortalInfo
{
    public string OrgName { get; set; } = string.Empty;
    public string BuildingName { get; set; } = string.Empty;
    public string? Address { get; set; }
    public IReadOnlyList<PortalCategoryOption> Categories { get; set; } = [];
}

public sealed class PortalRequest
{
    public string Category { get; set; } = "other";
    public string Description { get; set; } = string.Empty;
    public string Priority { get; set; } = "medium";
    public Guid? SpaceId { get; set; }
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    /// <summary>Optional photo or document uploaded through the portal attachment endpoint.</summary>
    public Guid? AttachmentFileId { get; set; }
    /// <summary>Honeypot: real people leave it empty.</summary>
    public string? Website { get; set; }
}

public sealed class PortalRequestResult
{
    public string Reference { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

/// <summary>What a requester sees when they check their request (no internal notes or names).</summary>
public sealed class PortalStatus
{
    public string Reference { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    /// <summary>open, in_progress, resolved or closed.</summary>
    public string Status { get; set; } = "open";
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime? ScheduledFor { get; set; }
    public string? LastUpdate { get; set; }
    public DateTime? LastUpdateAt { get; set; }
}

public sealed class ServiceRequestQuery
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Status { get; set; }
    public string? Category { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Search { get; set; }
}

public sealed class ServiceRequestListItem
{
    public Guid Id { get; set; }
    public string? ReferenceNo { get; set; }
    public string Category { get; set; } = "other";
    public string Priority { get; set; } = "medium";
    public string Status { get; set; } = "open";
    public string Source { get; set; } = "portal";
    public string Description { get; set; } = string.Empty;
    public Guid? BuildingId { get; set; }
    public string? BuildingName { get; set; }
    public Guid? SpaceId { get; set; }
    public string? SpaceCode { get; set; }
    public string? RequesterName { get; set; }
    public string? RequesterEmail { get; set; }
    public string? RequesterPhone { get; set; }
    public Guid? MaintenanceTaskId { get; set; }
    public string? WorkOrderNo { get; set; }
    public string? WorkOrderStatus { get; set; }
    public Guid? AttachmentFileId { get; set; }
    public string? AttachmentUrl { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
}

public sealed class ServiceRequestKpis
{
    public int Total { get; set; }
    public int Open { get; set; }
    public int InProgress { get; set; }
    public int Resolved { get; set; }
}

public sealed class ServiceRequestStatusRequest
{
    /// <summary>open, in_progress, resolved, closed.</summary>
    public string Status { get; set; } = "open";
}

public sealed class PortalLinkDto
{
    public Guid BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string Token { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;
}
