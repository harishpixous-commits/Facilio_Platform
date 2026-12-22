using System.Globalization;
using System.Net;
using System.Text;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Utils.Formatting;

namespace Facilio.BAL.Services;

/// <summary>
/// Maintenance reports (milestone K): work done, mean time to repair, first
/// response, SLA and preventive compliance, cost by category, building, asset
/// and vendor, technician workload and parts used. Every figure is read live
/// from maintenance_tasks, work_order_labour and stock_movements, and follows the
/// person's work order scope (a technician's report covers only their work).
///
/// Periods are the organisation's calendar days, both ends included; they are
/// turned into UTC bounds once, so indexes on created_at / completed_at are used.
/// </summary>
public sealed class MaintenanceReportService(DbConnectionFactory factory)
{
    public const int MaxDays = 366;
    private const string Done = "t.status IN ('completed','verified')";
    private const string OpenStatus = "t.status NOT IN ('completed','verified','cancelled')";

    /// <summary>Period, UTC bounds and the shared WHERE for one report request.</summary>
    private sealed class Window
    {
        public DateTime From { get; init; }
        public DateTime To { get; init; }
        public string Grouping { get; init; } = "day";
        public string Filter { get; init; } = string.Empty;
        public DynamicParameters Args { get; init; } = new();
    }

    private async Task<ServiceResult<Window>> WindowAsync(Guid orgId, MaintenanceReportQuery query, WorkOrderScope scope,
        CancellationToken ct)
    {
        var zoneId = await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct);
        var zone = Jobs.Zones.Find(zoneId);
        var today = Jobs.Zones.Today(zoneId, DateTime.UtcNow);
        var to = (query.To ?? today).Date;
        var from = (query.From ?? to.AddDays(-29)).Date;
        if (from > to)
            return ServiceResult<Window>.Fail("validation_failed", "The start date must be on or before the end date.", 400,
                new Dictionary<string, string> { ["From"] = "Must be on or before the end date." });
        if ((to - from).TotalDays + 1 > MaxDays)
            return ServiceResult<Window>.Fail("validation_failed", $"Choose a period of at most {MaxDays} days.", 400,
                new Dictionary<string, string> { ["From"] = $"At most {MaxDays} days." });

        var days = (to - from).TotalDays + 1;
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("FromUtc", TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(from, DateTimeKind.Unspecified), zone));
        p.Add("ToUtc", TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(to.AddDays(1), DateTimeKind.Unspecified), zone));
        p.Add("FromDate", from);
        p.Add("ToDate", to);
        p.Add("Today", today);
        // Local time = UTC + offset; used only to put rows into day/week/month buckets.
        p.Add("Offset", (int)zone.GetUtcOffset(DateTime.UtcNow).TotalMinutes);

        var filter = new StringBuilder(" AND t.org_id = @OrgId AND t.deleted_at IS NULL");
        if (query.BuildingId.HasValue) { filter.Append(" AND t.building_id = @BuildingId"); p.Add("BuildingId", query.BuildingId); }
        if (!string.IsNullOrWhiteSpace(query.Category)) { filter.Append(" AND t.category = @Category"); p.Add("Category", query.Category.Trim()); }
        if (!string.IsNullOrWhiteSpace(query.Priority)) { filter.Append(" AND t.priority = @Priority"); p.Add("Priority", query.Priority.Trim().ToLowerInvariant()); }
        filter.Append(WorkOrderService.ScopeClause(scope, p, "t."));

        return ServiceResult<Window>.Success(new Window
        {
            From = from,
            To = to,
            Grouping = days <= 31 ? "day" : days <= 120 ? "week" : "month",
            Filter = filter.ToString(),
            Args = p
        });
    }

    public async Task<ServiceResult<MaintenanceReport>> GetAsync(Guid orgId, MaintenanceReportQuery query, WorkOrderScope scope,
        CancellationToken ct = default)
    {
        var window = await WindowAsync(orgId, query, scope, ct);
        if (!window.Ok) return Carry<MaintenanceReport>(window);
        var w = window.Value!;

        return ServiceResult<MaintenanceReport>.Success(new MaintenanceReport
        {
            From = w.From,
            To = w.To,
            Grouping = w.Grouping,
            AllWork = scope.Unrestricted,
            Summary = await SummaryAsync(w, ct),
            Trend = await TrendAsync(w, ct),
            Categories = await BreakdownAsync(w, "COALESCE(NULLIF(t.category, ''), 'other')", "COALESCE(NULLIF(t.category, ''), 'Other')", null, ct),
            Buildings = await BreakdownAsync(w, "t.building_id", "COALESCE(b.name, 'No building')", "LEFT JOIN buildings b ON b.id = t.building_id", ct),
            Assets = await BreakdownAsync(w, "t.asset_id", "a.name", "JOIN assets a ON a.id = t.asset_id", ct, limit: 15),
            Vendors = await BreakdownAsync(w, "t.vendor_id", "v.name", "JOIN vendors v ON v.id = t.vendor_id", ct),
            Technicians = await TechniciansAsync(w, ct),
            Parts = await PartsAsync(w, ct)
        });
    }

    private sealed class SummaryRow
    {
        public int Created { get; set; }
        public decimal? FirstResponseHours { get; set; }
        public int ResponseMeasured { get; set; }
        public int ResponseOnTime { get; set; }
    }

    private sealed class DoneRow
    {
        public int Completed { get; set; }
        public decimal? MttrHours { get; set; }
        public int SlaMeasured { get; set; }
        public int SlaOnTime { get; set; }
        public decimal LabourCost { get; set; }
        public decimal PartsCost { get; set; }
        public decimal ActualCost { get; set; }
        public decimal? AverageRating { get; set; }
    }

    private sealed class NowRow
    {
        public int OpenNow { get; set; }
        public int OverdueNow { get; set; }
    }

    private sealed class PmRow
    {
        public int PmDue { get; set; }
        public int PmOnTime { get; set; }
    }

    private async Task<MaintenanceReportSummary> SummaryAsync(Window w, CancellationToken ct)
    {
        var raised = await factory.QuerySingleAsync<SummaryRow>($"""
            SELECT COUNT(1) AS Created,
                   ROUND(AVG(CASE WHEN t.responded_at IS NOT NULL
                                  THEN FLOOR(EXTRACT(EPOCH FROM ((t.responded_at) - (t.created_at))) / 60)::bigint / 60 END), 1) AS FirstResponseHours,
                   SUM((t.response_due_at IS NOT NULL AND t.responded_at IS NOT NULL)::int) AS ResponseMeasured,
                   SUM((t.response_due_at IS NOT NULL AND t.responded_at IS NOT NULL AND t.responded_at <= t.response_due_at)::int) AS ResponseOnTime
            FROM maintenance_tasks t
            WHERE t.created_at >= @FromUtc AND t.created_at < @ToUtc{w.Filter}
            """, w.Args, ct) ?? new SummaryRow();

        var done = await factory.QuerySingleAsync<DoneRow>($"""
            SELECT COUNT(1) AS Completed,
                   ROUND(AVG(FLOOR(EXTRACT(EPOCH FROM ((t.completed_at) - (t.created_at))) / 60)::bigint / 60), 1) AS MttrHours,
                   SUM((t.sla_due_at IS NOT NULL)::int) AS SlaMeasured,
                   SUM((t.sla_due_at IS NOT NULL AND t.completed_at <= t.sla_due_at)::int) AS SlaOnTime,
                   COALESCE(SUM(t.labour_cost), 0) AS LabourCost,
                   COALESCE(SUM(t.parts_cost), 0) AS PartsCost,
                   COALESCE(SUM(t.actual_cost), 0) AS ActualCost,
                   ROUND(AVG(t.rating), 1) AS AverageRating
            FROM maintenance_tasks t
            WHERE {Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc{w.Filter}
            """, w.Args, ct) ?? new DoneRow();

        var now = await factory.QuerySingleAsync<NowRow>($"""
            SELECT COUNT(1) AS OpenNow,
                   SUM((t.status = 'overdue' OR t.due_date < @Today OR (t.sla_due_at < (NOW() AT TIME ZONE 'UTC') AND t.on_hold_since IS NULL))::int) AS OverdueNow
            FROM maintenance_tasks t
            WHERE {OpenStatus}{w.Filter}
            """, w.Args, ct) ?? new NowRow();

        // Preventive work due in the period; on time = finished by the end of its due day.
        var pm = await factory.QuerySingleAsync<PmRow>($"""
            SELECT COUNT(1) AS PmDue,
                   SUM(({Done} AND ((t.completed_at + (@Offset) * INTERVAL '1 minute'))::date <= COALESCE(t.pm_due_date, t.due_date))::int) AS PmOnTime
            FROM maintenance_tasks t
            WHERE t.pm_schedule_id IS NOT NULL AND t.status <> 'cancelled'
              AND COALESCE(t.pm_due_date, t.due_date) BETWEEN @FromDate AND @ToDate{w.Filter}
            """, w.Args, ct) ?? new PmRow();

        var labourHours = await factory.ScalarAsync<decimal?>($"""
            SELECT ROUND(SUM(l.minutes) / 60, 1)
            FROM work_order_labour l JOIN maintenance_tasks t ON t.id = l.task_id
            WHERE l.org_id = @OrgId AND l.started_at >= @FromUtc AND l.started_at < @ToUtc{w.Filter}
            """, w.Args, ct) ?? 0m;

        // actual_cost is the total when it is set; otherwise labour + parts are the cost.
        var other = Math.Max(0, done.ActualCost - done.LabourCost - done.PartsCost);
        return new MaintenanceReportSummary
        {
            Created = raised.Created,
            Completed = done.Completed,
            OpenNow = now.OpenNow,
            OverdueNow = now.OverdueNow,
            MttrHours = done.MttrHours,
            FirstResponseHours = raised.FirstResponseHours,
            SlaMeasured = done.SlaMeasured,
            SlaCompliance = Percent(done.SlaOnTime, done.SlaMeasured),
            ResponseCompliance = Percent(raised.ResponseOnTime, raised.ResponseMeasured),
            PmDue = pm.PmDue,
            PmOnTime = pm.PmOnTime,
            PmCompliance = Percent(pm.PmOnTime, pm.PmDue),
            LabourHours = labourHours,
            LabourCost = done.LabourCost,
            PartsCost = done.PartsCost,
            OtherCost = other,
            TotalCost = done.LabourCost + done.PartsCost + other,
            AverageRating = done.AverageRating
        };
    }

    /// <summary>Passes a failure on with its code, message, status and field errors.</summary>
    private static ServiceResult<T> Carry<T>(ServiceResult failed) =>
        ServiceResult<T>.Fail(failed.Code ?? "error", failed.Message ?? "The report could not be built.", failed.Status ?? 400, failed.FieldErrors);

    private static decimal? Percent(int part, int whole) =>
        whole == 0 ? null : Math.Round(part * 100m / whole, 1);

    private sealed class BucketRow
    {
        public DateTime Bucket { get; set; }
        public int Count { get; set; }
    }

    private static string BucketSql(string grouping, string column)
    {
        var local = $"(({column} + @Offset * INTERVAL '1 minute')::date)";
        return grouping switch
        {
            "week" => $"(date_trunc('week', {local})::date)",
            "month" => $"(date_trunc('month', {local})::date)",
            _ => local
        };
    }

    private async Task<IReadOnlyList<ReportTrendPoint>> TrendAsync(Window w, CancellationToken ct)
    {
        var created = await factory.QueryAsync<BucketRow>($"""
            SELECT {BucketSql(w.Grouping, "t.created_at")} AS Bucket, COUNT(1) AS Count
            FROM maintenance_tasks t
            WHERE t.created_at >= @FromUtc AND t.created_at < @ToUtc{w.Filter}
            GROUP BY Bucket
            """, w.Args, ct);
        var completed = await factory.QueryAsync<BucketRow>($"""
            SELECT {BucketSql(w.Grouping, "t.completed_at")} AS Bucket, COUNT(1) AS Count
            FROM maintenance_tasks t
            WHERE {Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc{w.Filter}
            GROUP BY Bucket
            """, w.Args, ct);

        // Every bucket in the period appears, so the chart has no gaps.
        var points = new List<ReportTrendPoint>();
        var start = w.Grouping switch
        {
            "week" => w.From.AddDays(-(((int)w.From.DayOfWeek + 6) % 7)),
            "month" => new DateTime(w.From.Year, w.From.Month, 1),
            _ => w.From
        };
        for (var d = start; d <= w.To; d = w.Grouping == "week" ? d.AddDays(7) : w.Grouping == "month" ? d.AddMonths(1) : d.AddDays(1))
        {
            points.Add(new ReportTrendPoint
            {
                Bucket = d,
                Label = w.Grouping == "month" ? d.ToString("MMM yyyy", CultureInfo.InvariantCulture) : d.ToString("dd MMM", CultureInfo.InvariantCulture),
                Created = created.Where(r => r.Bucket.Date == d).Sum(r => r.Count),
                Completed = completed.Where(r => r.Bucket.Date == d).Sum(r => r.Count)
            });
        }
        return points;
    }

    /// <summary>Work raised in the period, grouped; cost and times use the work finished among it.</summary>
    private async Task<IReadOnlyList<ReportBreakdownRow>> BreakdownAsync(Window w, string keyExpr, string nameExpr,
        string? join, CancellationToken ct, int limit = 50)
    {
        var sql = $"""
            SELECT CAST({keyExpr} AS TEXT) AS `Key`, {nameExpr} AS Name,
                   COUNT(1) AS WorkOrders,
                   SUM(({Done})::int) AS Completed,
                   SUM(({OpenStatus})::int) AS Open,
                   ROUND(AVG(CASE WHEN {Done} THEN FLOOR(EXTRACT(EPOCH FROM ((t.completed_at) - (t.created_at))) / 60)::bigint / 60 END), 1) AS AvgHours,
                   ROUND(100 * SUM(({Done} AND t.completed_at <= COALESCE(t.sla_due_at, (t.due_date + TIME '23:59:59')))::int)
                         / NULLIF(SUM(({Done} AND t.completed_at IS NOT NULL AND COALESCE(t.sla_due_at, t.due_date) IS NOT NULL)::int), 0), 1) AS OnTime,
                   COALESCE(SUM(GREATEST(COALESCE(t.actual_cost, 0), COALESCE(t.labour_cost, 0) + COALESCE(t.parts_cost, 0))), 0) AS Cost
            FROM maintenance_tasks t
            {join ?? string.Empty}
            WHERE t.created_at >= @FromUtc AND t.created_at < @ToUtc{w.Filter}
            GROUP BY `Key`, Name
            ORDER BY Cost DESC, WorkOrders DESC
            LIMIT {limit}
            """;
        return await factory.QueryAsync<ReportBreakdownRow>(sql, w.Args, ct);
    }

    private async Task<IReadOnlyList<TechnicianWorkloadRow>> TechniciansAsync(Window w, CancellationToken ct)
    {
        // Everyone who had work assigned: open now, or finished in the period.
        var sql = $"""
            SELECT u.id AS UserId, u.full_name AS Name,
                   SUM(({OpenStatus})::int) AS OpenNow,
                   SUM(({OpenStatus} AND (t.status = 'overdue' OR t.due_date < @Today OR (t.sla_due_at < (NOW() AT TIME ZONE 'UTC') AND t.on_hold_since IS NULL)))::int) AS OverdueNow,
                   SUM(({Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc)::int) AS Completed,
                   ROUND(AVG(CASE WHEN {Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc
                                  THEN FLOOR(EXTRACT(EPOCH FROM ((t.completed_at) - (t.created_at))) / 60)::bigint / 60 END), 1) AS AvgHours,
                   ROUND(100 * SUM(({Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc
                                   AND t.completed_at <= COALESCE(t.sla_due_at, (t.due_date + TIME '23:59:59')))::int)
                         / NULLIF(SUM(({Done} AND t.completed_at >= @FromUtc AND t.completed_at < @ToUtc
                                      AND COALESCE(t.sla_due_at, t.due_date) IS NOT NULL)::int), 0), 1) AS OnTime,
                   COALESCE((SELECT ROUND(SUM(l.minutes) / 60, 1) FROM work_order_labour l
                             WHERE l.org_id = @OrgId AND l.user_id = u.id
                               AND l.started_at >= @FromUtc AND l.started_at < @ToUtc), 0) AS LabourHours
            FROM maintenance_tasks t
            JOIN users u ON u.id = t.assigned_to
            WHERE ({OpenStatus} OR (t.completed_at >= @FromUtc AND t.completed_at < @ToUtc)){w.Filter}
            GROUP BY u.id, u.full_name
            ORDER BY OpenNow DESC, Completed DESC
            """;
        return await factory.QueryAsync<TechnicianWorkloadRow>(sql, w.Args, ct);
    }

    private async Task<IReadOnlyList<PartsUsageRow>> PartsAsync(Window w, CancellationToken ct)
    {
        var sql = $"""
            SELECT i.id AS ItemId, i.sku AS Sku, i.name AS Name, i.unit AS Unit,
                   SUM(CASE m.kind WHEN 'issue' THEN ABS(m.quantity) WHEN 'return' THEN -ABS(m.quantity) ELSE 0 END) AS Quantity,
                   ROUND(SUM(CASE m.kind WHEN 'issue' THEN ABS(m.quantity) WHEN 'return' THEN -ABS(m.quantity) ELSE 0 END * m.unit_cost), 2) AS Cost,
                   COUNT(DISTINCT m.task_id) AS WorkOrders
            FROM stock_movements m
            JOIN inventory_items i ON i.id = m.item_id
            JOIN maintenance_tasks t ON t.id = m.task_id
            WHERE m.org_id = @OrgId AND m.kind IN ('issue','return')
              AND m.created_at >= @FromUtc AND m.created_at < @ToUtc{w.Filter}
            GROUP BY i.id, i.sku, i.name, i.unit
            HAVING Quantity <> 0
            ORDER BY Cost DESC
            LIMIT 50
            """;
        return await factory.QueryAsync<PartsUsageRow>(sql, w.Args, ct);
    }

    // ------------------------------------------------------------------ export

    public static readonly string[] Sections = ["summary", "categories", "buildings", "assets", "vendors", "technicians", "parts", "work-orders"];

    /// <summary>One section of the report as CSV (Excel opens it directly).</summary>
    public async Task<ServiceResult<byte[]>> ExportAsync(Guid orgId, MaintenanceReportQuery query, WorkOrderScope scope,
        string section, CancellationToken ct = default)
    {
        section = (section ?? "summary").Trim().ToLowerInvariant();
        if (!Sections.Contains(section))
            return ServiceResult<byte[]>.Fail("validation_failed", $"Unknown report section '{section}'.", 400);

        if (section == "work-orders")
        {
            var window = await WindowAsync(orgId, query, scope, ct);
            if (!window.Ok) return Carry<byte[]>(window);
            return ServiceResult<byte[]>.Success(await WorkOrdersCsvAsync(window.Value!, ct));
        }

        var result = await GetAsync(orgId, query, scope, ct);
        if (!result.Ok) return Carry<byte[]>(result);
        var r = result.Value!;

        byte[] Rows<T>(IReadOnlyList<T> rows, params (string Header, Func<T, object?> Value)[] cols) =>
            CsvExport.Build(cols.Select(c => c.Header),
                rows.Select(x => (IReadOnlyDictionary<string, object?>)cols.ToDictionary(c => c.Header, c => c.Value(x))));

        IReadOnlyList<ReportBreakdownRow> breakdown = section switch
        {
            "categories" => r.Categories,
            "buildings" => r.Buildings,
            "assets" => r.Assets,
            "vendors" => r.Vendors,
            _ => []
        };

        var bytes = section switch
        {
            "summary" => Rows(SummaryLines(r), ("Measure", x => x.Label), ("Value", x => x.Value)),
            "technicians" => Rows(r.Technicians, ("Technician", x => x.Name), ("Open now", x => x.OpenNow), ("Overdue now", x => x.OverdueNow),
                ("Completed", x => x.Completed), ("Average hours", x => x.AvgHours), ("On time %", x => x.OnTime), ("Labour hours", x => x.LabourHours)),
            "parts" => Rows(r.Parts, ("SKU", x => x.Sku), ("Item", x => x.Name), ("Unit", x => x.Unit), ("Quantity used", x => x.Quantity),
                ("Cost (INR)", x => x.Cost), ("Work orders", x => x.WorkOrders)),
            _ => Rows(breakdown, ("Name", x => x.Name), ("Work orders", x => x.WorkOrders), ("Completed", x => x.Completed), ("Open", x => x.Open),
                ("Average hours", x => x.AvgHours), ("On time %", x => x.OnTime), ("Cost (INR)", x => x.Cost))
        };
        return ServiceResult<byte[]>.Success(bytes);
    }

    public sealed record SummaryLine(string Label, string Value);

    /// <summary>The summary as label/value lines, shared by the CSV and the email.</summary>
    public static IReadOnlyList<SummaryLine> SummaryLines(MaintenanceReport r)
    {
        var s = r.Summary;
        string Hours(decimal? h) => h.HasValue ? $"{h:0.#} h" : "-";
        string Pct(decimal? v, int n) => v.HasValue ? $"{v:0.#}% of {n}" : "-";
        var india = CultureInfo.GetCultureInfo("en-IN");
        string Money(decimal v) => "₹" + v.ToString("#,##,##0", india);
        return
        [
            new("Period", $"{r.From:dd MMM yyyy} to {r.To:dd MMM yyyy}"),
            new("Work orders raised", s.Created.ToString(CultureInfo.InvariantCulture)),
            new("Work orders finished", s.Completed.ToString(CultureInfo.InvariantCulture)),
            new("Open now", s.OpenNow.ToString(CultureInfo.InvariantCulture)),
            new("Overdue now", s.OverdueNow.ToString(CultureInfo.InvariantCulture)),
            new("Mean time to repair", Hours(s.MttrHours)),
            new("Average first response", Hours(s.FirstResponseHours)),
            new("Finished within SLA", Pct(s.SlaCompliance, s.SlaMeasured)),
            new("Preventive work on time", Pct(s.PmCompliance, s.PmDue)),
            new("Labour hours", $"{s.LabourHours:0.#}"),
            new("Labour cost", Money(s.LabourCost)),
            new("Parts cost", Money(s.PartsCost)),
            new("Other cost", Money(s.OtherCost)),
            new("Total cost", Money(s.TotalCost)),
            new("Average rating", s.AverageRating.HasValue ? $"{s.AverageRating:0.#} / 5" : "-")
        ];
    }

    private sealed class WorkOrderLine
    {
        public string TaskNo { get; set; } = string.Empty;
        public string? Title { get; set; }
        public string? Building { get; set; }
        public string? Asset { get; set; }
        public string? Category { get; set; }
        public string Priority { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? AssignedTo { get; set; }
        public string? Vendor { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
        public decimal? Hours { get; set; }
        public string? Sla { get; set; }
        public decimal Cost { get; set; }
    }

    private async Task<byte[]> WorkOrdersCsvAsync(Window w, CancellationToken ct)
    {
        var rows = await factory.QueryAsync<WorkOrderLine>($"""
            SELECT t.task_no AS TaskNo, COALESCE(t.title, t.location_text) AS Title, b.name AS Building, a.name AS Asset,
                   t.category AS Category, t.priority AS Priority, t.status AS Status, u.full_name AS AssignedTo, v.name AS Vendor,
                   (t.created_at + (@Offset) * INTERVAL '1 minute') AS CreatedAt,
                   (t.completed_at + (@Offset) * INTERVAL '1 minute') AS CompletedAt,
                   ROUND(FLOOR(EXTRACT(EPOCH FROM ((t.completed_at) - (t.created_at))) / 60)::bigint / 60, 1) AS Hours,
                   CASE WHEN t.sla_due_at IS NULL THEN NULL
                        WHEN COALESCE(t.completed_at, (NOW() AT TIME ZONE 'UTC')) <= t.sla_due_at THEN 'met' ELSE 'missed' END AS Sla,
                   GREATEST(COALESCE(t.actual_cost, 0), COALESCE(t.labour_cost, 0) + COALESCE(t.parts_cost, 0)) AS Cost
            FROM maintenance_tasks t
            LEFT JOIN buildings b ON b.id = t.building_id
            LEFT JOIN assets a ON a.id = t.asset_id
            LEFT JOIN users u ON u.id = t.assigned_to
            LEFT JOIN vendors v ON v.id = t.vendor_id
            WHERE t.created_at >= @FromUtc AND t.created_at < @ToUtc{w.Filter}
            ORDER BY t.created_at
            LIMIT 20000
            """, w.Args, ct);
        string[] headers = ["Work order", "Title", "Building", "Asset", "Category", "Priority", "Status", "Assigned to", "Vendor",
            "Raised", "Finished", "Hours to finish", "SLA", "Cost (INR)"];
        return CsvExport.Build(headers, rows.Select(x => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
        {
            ["Work order"] = x.TaskNo, ["Title"] = x.Title, ["Building"] = x.Building, ["Asset"] = x.Asset,
            ["Category"] = x.Category, ["Priority"] = x.Priority, ["Status"] = x.Status, ["Assigned to"] = x.AssignedTo,
            ["Vendor"] = x.Vendor, ["Raised"] = x.CreatedAt.ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture),
            ["Finished"] = x.CompletedAt?.ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture),
            ["Hours to finish"] = x.Hours, ["SLA"] = x.Sla, ["Cost (INR)"] = x.Cost
        }));
    }

    // ------------------------------------------------------------ subscriptions

    private sealed class SubscriptionRow
    {
        public string Frequency { get; set; } = "weekly";
        public Guid? BuildingId { get; set; }
        public DateTime? LastSentOn { get; set; }
    }

    public async Task<ReportSubscriptionDto> GetSubscriptionAsync(Guid orgId, Guid userId, bool mailConfigured, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<SubscriptionRow>("""
            SELECT frequency AS Frequency, building_id AS BuildingId, last_sent_on AS LastSentOn
            FROM maintenance_report_subscriptions WHERE org_id = @OrgId AND user_id = @UserId
            """, new { OrgId = orgId, UserId = userId }, ct);
        return new ReportSubscriptionDto
        {
            Subscribed = row is not null,
            Frequency = row?.Frequency ?? "weekly",
            BuildingId = row?.BuildingId,
            LastSentOn = row?.LastSentOn,
            MailConfigured = mailConfigured
        };
    }

    public async Task<ServiceResult<ReportSubscriptionDto>> SaveSubscriptionAsync(Guid orgId, Guid userId, ReportSubscriptionRequest request,
        bool mailConfigured, CancellationToken ct = default)
    {
        if (!request.Subscribed)
        {
            await factory.ExecuteAsync("DELETE FROM maintenance_report_subscriptions WHERE org_id = @OrgId AND user_id = @UserId",
                new { OrgId = orgId, UserId = userId }, ct);
            return ServiceResult<ReportSubscriptionDto>.Success(await GetSubscriptionAsync(orgId, userId, mailConfigured, ct));
        }

        var frequency = (request.Frequency ?? "weekly").Trim().ToLowerInvariant();
        if (frequency is not ("weekly" or "monthly"))
            return ServiceResult<ReportSubscriptionDto>.Fail("validation_failed", "Choose weekly or monthly.", 400,
                new Dictionary<string, string> { ["Frequency"] = "Choose weekly or monthly." });
        if (request.BuildingId.HasValue)
        {
            var exists = await factory.ScalarAsync<int>(
                "SELECT COUNT(1) FROM buildings WHERE id = @Id AND org_id = @OrgId AND deleted_at IS NULL",
                new { Id = request.BuildingId, OrgId = orgId }, ct);
            if (exists == 0)
                return ServiceResult<ReportSubscriptionDto>.Fail("validation_failed", "That building does not exist.", 400,
                    new Dictionary<string, string> { ["BuildingId"] = "Choose one of your buildings." });
        }

        await factory.ExecuteAsync("""
            INSERT INTO maintenance_report_subscriptions (id, org_id, user_id, frequency, building_id)
            VALUES (gen_random_uuid()::text, @OrgId, @UserId, @Frequency, @BuildingId)
            ON CONFLICT (org_id, user_id) DO UPDATE SET frequency = EXCLUDED.frequency, building_id = EXCLUDED.building_id
            """, new { OrgId = orgId, UserId = userId, Frequency = frequency, request.BuildingId }, ct);
        return ServiceResult<ReportSubscriptionDto>.Success(await GetSubscriptionAsync(orgId, userId, mailConfigured, ct));
    }

    /// <summary>The report as a short HTML email: summary table and the top costs.</summary>
    public static string EmailHtml(MaintenanceReport r, string? buildingName)
    {
        static string E(string? v) => WebUtility.HtmlEncode(v ?? string.Empty);
        var sb = new StringBuilder();
        sb.Append("<div style=\"font-family:Inter,Arial,sans-serif;color:#111827;max-width:640px\">");
        sb.Append($"<h2 style=\"color:#0e3aab;margin:0 0 4px\">Maintenance report</h2>");
        sb.Append($"<p style=\"margin:0 0 16px;color:#6b7280\">{E($"{r.From:dd MMM yyyy} to {r.To:dd MMM yyyy}")}{(buildingName is null ? "" : " · " + E(buildingName))}</p>");
        sb.Append("<table style=\"border-collapse:collapse;width:100%\">");
        foreach (var line in SummaryLines(r).Skip(1))
            sb.Append($"<tr><td style=\"padding:6px 8px;border-bottom:1px solid #e5e7eb\">{E(line.Label)}</td><td style=\"padding:6px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:600\">{E(line.Value)}</td></tr>");
        sb.Append("</table>");
        if (r.Assets.Count > 0)
        {
            sb.Append("<h3 style=\"margin:20px 0 6px\">Costliest assets</h3><ul style=\"padding-left:18px;margin:0\">");
            foreach (var a in r.Assets.Take(5))
                sb.Append($"<li>{E(a.Name)}: {a.WorkOrders} work order(s), ₹{a.Cost.ToString("#,##,##0", CultureInfo.GetCultureInfo("en-IN"))}</li>");
            sb.Append("</ul>");
        }
        sb.Append("<p style=\"margin-top:20px;color:#6b7280;font-size:12px\">You get this because you subscribed in Maintenance › Reports. Unsubscribe there at any time.</p></div>");
        return sb.ToString();
    }
}
