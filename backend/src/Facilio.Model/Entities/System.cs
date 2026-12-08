using Facilio.Model.Common;

namespace Facilio.Model.Entities;

[Table("notifications", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class Notification : Entity
{
    public Guid UserId { get; set; }
    public string Category { get; set; } = "operations";
    public string Title { get; set; } = string.Empty;
    public string? Body { get; set; }
    public string? EntityType { get; set; }
    public Guid? EntityId { get; set; }
    public DateTime? ReadAt { get; set; }
}

[Table("notification_preferences", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class NotificationPreference : Entity
{
    public Guid UserId { get; set; }
    public string Category { get; set; } = "operations";
    public bool Email { get; set; } = true;
    public bool Sms { get; set; }
    public bool Push { get; set; } = true;
    public bool InApp { get; set; } = true;
}

[Table("notification_settings", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class NotificationSetting : Entity
{
    public Guid UserId { get; set; }
    public string Digest { get; set; } = "realtime";
}

[Table("ai_insights", EntityTraits.OrgScoped)]
public sealed class AiInsight : Entity
{
    public string Module { get; set; } = "dashboard";
    public string Title { get; set; } = string.Empty;
    public string Detail { get; set; } = string.Empty;
    public string? ActionLink { get; set; }
    public DateTime GeneratedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}

[Table("ai_queries", EntityTraits.OrgScoped)]
public sealed class AiQuery : Entity
{
    public Guid UserId { get; set; }
    public string Question { get; set; } = string.Empty;
    public string? Answer { get; set; }
    public string? ToolsUsed { get; set; }
    public string? CreatedTask { get; set; }
    public DateTime AskedAt { get; set; }
}

[Table("saved_reports", EntityTraits.OrgScoped | EntityTraits.SoftDelete | EntityTraits.Audit)]
public sealed class SavedReport : Entity
{
    public string ReportType { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? FiltersJson { get; set; }
    public Guid OwnerId { get; set; }
}

[Table("export_jobs", EntityTraits.OrgScoped | EntityTraits.Audit)]
public sealed class ExportJob : Entity
{
    public Guid RequestedBy { get; set; }
    public string ReportType { get; set; } = string.Empty;
    public string Format { get; set; } = "csv";
    public string Status { get; set; } = "queued";
    public string? FiltersJson { get; set; }
    public Guid? FileId { get; set; }
    public int? RowCount { get; set; }
    public string? Error { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public DateTime? ExpiresAt { get; set; }
}
