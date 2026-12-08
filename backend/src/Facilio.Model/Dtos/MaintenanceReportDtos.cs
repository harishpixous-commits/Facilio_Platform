namespace Facilio.Model.Dtos;

// ---- Maintenance reports (/api/v1/maintenance-reports, milestone K, V050) ----

/// <summary>Report period and filters. Dates are the organisation's own calendar days, both ends included.</summary>
public sealed class MaintenanceReportQuery
{
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
    public Guid? BuildingId { get; set; }
    public string? Category { get; set; }
    public string? Priority { get; set; }
}

public sealed class MaintenanceReportSummary
{
    /// <summary>Work orders raised in the period.</summary>
    public int Created { get; set; }
    /// <summary>Work orders finished (completed or verified) in the period.</summary>
    public int Completed { get; set; }
    public int OpenNow { get; set; }
    public int OverdueNow { get; set; }
    /// <summary>Mean time to repair: hours from raised to finished, for work finished in the period.</summary>
    public decimal? MttrHours { get; set; }
    /// <summary>Hours from raised to first response, for work raised in the period.</summary>
    public decimal? FirstResponseHours { get; set; }
    /// <summary>Finished on or before the SLA due time, out of finished work that had an SLA.</summary>
    public decimal? SlaCompliance { get; set; }
    public int SlaMeasured { get; set; }
    /// <summary>Responded on time, out of work raised in the period that had a response target.</summary>
    public decimal? ResponseCompliance { get; set; }
    /// <summary>Preventive work due in the period that was finished by its due date.</summary>
    public decimal? PmCompliance { get; set; }
    public int PmDue { get; set; }
    public int PmOnTime { get; set; }
    public decimal LabourHours { get; set; }
    public decimal LabourCost { get; set; }
    public decimal PartsCost { get; set; }
    public decimal OtherCost { get; set; }
    public decimal TotalCost { get; set; }
    public decimal? AverageRating { get; set; }
}

public sealed class ReportTrendPoint
{
    /// <summary>First day of the bucket (day, week starting Monday, or month).</summary>
    public DateTime Bucket { get; set; }
    public string Label { get; set; } = string.Empty;
    public int Created { get; set; }
    public int Completed { get; set; }
}

/// <summary>One row of a breakdown (category, building, asset or vendor).</summary>
public sealed class ReportBreakdownRow
{
    public string Key { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int WorkOrders { get; set; }
    public int Completed { get; set; }
    public int Open { get; set; }
    public decimal? AvgHours { get; set; }
    /// <summary>Finished on time, out of finished work with a due time (SLA, else due date).</summary>
    public decimal? OnTime { get; set; }
    public decimal Cost { get; set; }
}

public sealed class TechnicianWorkloadRow
{
    public Guid UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public int OpenNow { get; set; }
    public int OverdueNow { get; set; }
    public int Completed { get; set; }
    public decimal? AvgHours { get; set; }
    public decimal? OnTime { get; set; }
    public decimal LabourHours { get; set; }
}

public sealed class PartsUsageRow
{
    public Guid ItemId { get; set; }
    public string Sku { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Unit { get; set; }
    /// <summary>Issued minus returned, in the item's unit.</summary>
    public decimal Quantity { get; set; }
    public decimal Cost { get; set; }
    public int WorkOrders { get; set; }
}

public sealed class MaintenanceReport
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    /// <summary>day, week or month: how the trend is grouped.</summary>
    public string Grouping { get; set; } = "day";
    /// <summary>False when the person sees only their own work orders (technician scope).</summary>
    public bool AllWork { get; set; }
    public MaintenanceReportSummary Summary { get; set; } = new();
    public IReadOnlyList<ReportTrendPoint> Trend { get; set; } = [];
    public IReadOnlyList<ReportBreakdownRow> Categories { get; set; } = [];
    public IReadOnlyList<ReportBreakdownRow> Buildings { get; set; } = [];
    public IReadOnlyList<ReportBreakdownRow> Assets { get; set; } = [];
    public IReadOnlyList<ReportBreakdownRow> Vendors { get; set; } = [];
    public IReadOnlyList<TechnicianWorkloadRow> Technicians { get; set; } = [];
    public IReadOnlyList<PartsUsageRow> Parts { get; set; } = [];
}

public sealed class ReportSubscriptionDto
{
    public bool Subscribed { get; set; }
    public string Frequency { get; set; } = "weekly";
    public Guid? BuildingId { get; set; }
    public DateTime? LastSentOn { get; set; }
    /// <summary>False when outgoing mail is not set up, so the email will only be logged.</summary>
    public bool MailConfigured { get; set; }
}

public sealed class ReportSubscriptionRequest
{
    public bool Subscribed { get; set; }
    public string? Frequency { get; set; }
    public Guid? BuildingId { get; set; }
}
