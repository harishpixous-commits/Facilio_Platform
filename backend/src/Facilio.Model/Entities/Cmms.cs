using Facilio.Model.Common;

namespace Facilio.Model.Entities;

// Connected CMMS (V015): teams, SLA policies, work order checklists and labour.

[Table("maintenance_teams")]
public sealed class MaintenanceTeam : Entity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool Active { get; set; } = true;
}

[Table("maintenance_team_members", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class MaintenanceTeamMember : Entity
{
    public Guid TeamId { get; set; }
    public Guid UserId { get; set; }
    public bool IsLead { get; set; }
}

[Table("sla_policies")]
public sealed class SlaPolicy : Entity
{
    public string Name { get; set; } = string.Empty;
    public string Priority { get; set; } = "medium";
    public int ResponseMinutes { get; set; }
    public int ResolutionMinutes { get; set; }
    public bool Active { get; set; } = true;
}

[Table("work_order_checklist_items")]
public sealed class WorkOrderChecklistItem : Entity
{
    public Guid TaskId { get; set; }
    public int SortOrder { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool Required { get; set; }
    public bool Done { get; set; }
    public Guid? DoneBy { get; set; }
    public DateTime? DoneAt { get; set; }
    public string? Remark { get; set; }
}

[Table("work_order_labour", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class WorkOrderLabour : Entity
{
    public Guid TaskId { get; set; }
    public Guid UserId { get; set; }
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public int Minutes { get; set; }
    public decimal HourlyRate { get; set; }
    public decimal Cost { get; set; }
    public string? Note { get; set; }
}

// Assets (V017): meters, readings and documents.

[Table("asset_meters")]
public sealed class AssetMeter : Entity
{
    public Guid AssetId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    /// <summary>cumulative (only goes up) or gauge.</summary>
    public string ReadingType { get; set; } = "cumulative";
    public decimal? LatestValue { get; set; }
    public DateTime? LatestReadAt { get; set; }
    public bool Active { get; set; } = true;
}

[Table("asset_meter_readings", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class AssetMeterReading : Entity
{
    public Guid MeterId { get; set; }
    public decimal Value { get; set; }
    public DateTime ReadAt { get; set; }
    public string Source { get; set; } = "manual";
    public Guid? ByUser { get; set; }
    public string? Note { get; set; }
}

[Table("asset_documents", EntityTraits.OrgScoped | EntityTraits.CreatedOnly | EntityTraits.CreatedBy)]
public sealed class AssetDocument : Entity
{
    public Guid AssetId { get; set; }
    public Guid FileId { get; set; }
    public string Kind { get; set; } = "other";
    public string Title { get; set; } = string.Empty;
    public DateTime? ExpiresOn { get; set; }
}
