using Dapper;
using Facilio.DAL;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;

namespace Facilio.BAL.Services;

/// <summary>
/// Dashboard endpoints (API doc 06): summary KPIs, attention list, activity feed,
/// upcoming calendar and the space-selling chart. All queries are org scoped,
/// follow the building chosen in the top bar, and leave out modules the person
/// cannot open (B-040). Links are console routes.
/// </summary>
public sealed class DashboardService(DbConnectionFactory factory)
{
    private const string OpenTask = "t.status NOT IN ('completed','verified','cancelled')";
    /// <summary>The same overdue rule as the Maintenance list and its KPI (B-039).</summary>
    private const string OverdueTask = OpenTask +
        " AND (t.status = 'overdue' OR t.due_date < @Today OR (t.sla_due_at < (NOW() AT TIME ZONE 'UTC') AND t.on_hold_since IS NULL))";

    /// <summary>Audit module → the permission that opens it.</summary>
    private static readonly Dictionary<string, string> ModulePermission = new(StringComparer.OrdinalIgnoreCase)
    {
        ["allocations"] = Permissions.AllocationsView,
        ["assets"] = Permissions.AssetsView,
        ["vendors"] = Permissions.AssetsView,
        ["billing"] = Permissions.BillingView,
        ["ledger"] = Permissions.BillingView,
        ["payments"] = Permissions.PaymentsView,
        ["buildings"] = Permissions.BuildingsView,
        ["spaces"] = Permissions.SpacesView,
        ["companies"] = Permissions.CompaniesView,
        ["leases"] = Permissions.CompaniesView,
        ["leads"] = Permissions.LeadsView,
        ["quotations"] = Permissions.QuotationsView,
        ["inventory"] = Permissions.InventoryView,
        ["visitors"] = Permissions.VisitorsView,
        ["bookings"] = Permissions.BookingsView,
        ["approvals"] = Permissions.SettingsApprovalView,
        ["settings"] = Permissions.SettingsAuditView,
        ["auth"] = Permissions.SettingsAuditView
    };

    private static string Building(Guid? buildingId, string column) =>
        buildingId.HasValue ? $" AND {column} = @BuildingId" : string.Empty;

    private async Task<DateTime> TodayAsync(Guid orgId, CancellationToken ct)
    {
        var zone = await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct);
        return Jobs.Zones.Today(zone, DateTime.UtcNow);
    }

    private static DynamicParameters Args(Guid orgId, Guid? buildingId, DateTime today, DashboardAccess access)
    {
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("BuildingId", buildingId);
        p.Add("Today", today);
        p.Add("Me", access.Maintenance.UserId);
        return p;
    }

    public async Task<DashboardSummary> GetSummaryAsync(Guid orgId, Guid? buildingId, DashboardAccess access,
        CancellationToken ct = default)
    {
        var today = await TodayAsync(orgId, ct);
        var args = Args(orgId, buildingId, today, access);
        var kpis = new List<DashboardKpi>();

        if (access.Can(Permissions.SpacesView))
        {
            var b = Building(buildingId, "building_id");
            var totalSpaces = await factory.ScalarAsync<int>(
                $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL{b}", args, ct);
            var occupied = await factory.ScalarAsync<int>(
                $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'occupied'{b}", args, ct);
            var available = await factory.ScalarAsync<int>(
                $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'available'{b}", args, ct);
            var occupancy = totalSpaces == 0 ? 0 : Math.Round(occupied * 100m / totalSpaces, 1);
            kpis.Add(new DashboardKpi { Key = "occupancy", Label = "Occupancy", Value = occupancy, Unit = "%",
                Hint = $"{occupied} of {totalSpaces} spaces let", Link = "/app/spaces" });
            kpis.Add(new DashboardKpi { Key = "available_spaces", Label = "Available spaces", Value = available,
                Unit = "count", Hint = "Ready to let today", Link = "/app/spaces?status=available" });
        }

        if (access.Can(Permissions.PaymentsView))
        {
            var collected = await factory.ScalarAsync<decimal>("""
                SELECT COALESCE(SUM(amount), 0) FROM payments
                WHERE org_id = @OrgId AND status = 'paid' AND deleted_at IS NULL
                  AND paid_on >= date_trunc('month', (@Today))::date
                """, args, ct);
            kpis.Add(new DashboardKpi { Key = "collected", Label = "Collected this month", Value = collected, Unit = "INR",
                Hint = "Payments received since the 1st", Link = "/app/payments" });
        }

        if (access.Can(Permissions.BillingView))
        {
            var b = Building(buildingId, "building_id");
            var outstanding = await factory.ScalarAsync<decimal>($"""
                SELECT COALESCE(SUM(balance_due), 0) FROM invoices
                WHERE org_id = @OrgId AND deleted_at IS NULL
                  AND status IN ('sent','due','overdue','partially_paid'){b}
                """, args, ct);
            var overdueInvoices = await factory.ScalarAsync<int>(
                $"SELECT COUNT(1) FROM invoices WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'overdue'{b}", args, ct);
            kpis.Add(new DashboardKpi { Key = "outstanding", Label = "Outstanding", Value = outstanding, Unit = "INR",
                Hint = $"{overdueInvoices} invoice(s) overdue", Link = "/app/billing" });
        }

        if (access.Can(Permissions.LeadsView))
        {
            var activeLeads = await factory.ScalarAsync<int>(
                "SELECT COUNT(1) FROM leads WHERE org_id = @OrgId AND deleted_at IS NULL AND stage NOT IN ('won','lost')", args, ct);
            var pipelineValue = await factory.ScalarAsync<decimal>(
                "SELECT COALESCE(SUM(estimated_value), 0) FROM leads WHERE org_id = @OrgId AND deleted_at IS NULL AND stage NOT IN ('won','lost')",
                args, ct);
            kpis.Add(new DashboardKpi { Key = "pipeline", Label = "Pipeline value", Value = pipelineValue, Unit = "INR",
                Hint = $"{activeLeads} active leads", Link = "/app/business-hub" });
        }

        if (access.Can(Permissions.MaintenanceView))
        {
            var overdueTasks = await factory.ScalarAsync<int>($"""
                SELECT COUNT(1) FROM maintenance_tasks t
                WHERE t.org_id = @OrgId AND t.deleted_at IS NULL AND {OverdueTask}
                {Building(buildingId, "t.building_id")}{MaintenanceScope(access)}
                """, args, ct);
            kpis.Add(new DashboardKpi { Key = "overdue_tasks", Label = "Overdue work orders", Value = overdueTasks, Unit = "count",
                Hint = access.Maintenance.Unrestricted ? "Past their due date or SLA" : "Yours, past their due date or SLA",
                Link = "/app/maintenance?due=overdue" });
        }

        if (access.Can(Permissions.CompaniesView))
        {
            var expiringLeases = await factory.ScalarAsync<int>("""
                SELECT COUNT(1) FROM leases
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('active','expiring')
                  AND end_date BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                """, args, ct);
            kpis.Add(new DashboardKpi { Key = "expiring_leases", Label = "Leases expiring", Value = expiringLeases,
                Unit = "count", Hint = "Within the next 90 days", Link = "/app/companies" });
        }

        if (access.Can(Permissions.SettingsApprovalView))
        {
            var openApprovals = await factory.ScalarAsync<int>(
                "SELECT COUNT(1) FROM approval_requests WHERE org_id = @OrgId AND status = 'pending'", args, ct);
            kpis.Add(new DashboardKpi { Key = "approvals", Label = "Awaiting approval", Value = openApprovals,
                Unit = "count", Hint = "Your decision is needed", Link = "/app/settings/approval" });
        }

        return new DashboardSummary
        {
            Kpis = kpis,
            Attention = await GetAttentionAsync(orgId, buildingId, access, ct),
            Activity = await GetActivityAsync(orgId, 12, access, ct)
        };
    }

    /// <summary>Technicians count only work given to them or their team.</summary>
    private static string MaintenanceScope(DashboardAccess access) =>
        access.Maintenance.Unrestricted
            ? string.Empty
            : access.Maintenance.Rule == "own"
                ? " AND (t.created_by = @Me OR t.assigned_to = @Me)"
                : " AND (t.assigned_to = @Me OR t.team_id IN (SELECT tm.team_id FROM maintenance_team_members tm WHERE tm.user_id = @Me))";

    public async Task<IReadOnlyList<AttentionItem>> GetAttentionAsync(Guid orgId, Guid? buildingId,
        DashboardAccess access, CancellationToken ct = default)
    {
        var parts = new List<string>();
        if (access.Can(Permissions.BillingView))
            parts.Add($"""
                SELECT 'payments' AS Category, CONCAT('Invoice ', i.invoice_no, ' is overdue') AS Title,
                       CONCAT('₹', to_char(i.balance_due, 'FM999,999,999,990'), ' pending from ', c.name) AS Detail,
                       'high' AS Severity, 'invoices' AS EntityType, i.id AS EntityId, '/app/billing' AS Link,
                       i.due_date AS SortDate
                FROM invoices i JOIN customers c ON c.id = i.customer_id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.status = 'overdue'{Building(buildingId, "i.building_id")}
                """);
        if (access.Can(Permissions.MaintenanceView))
            parts.Add($"""
                SELECT 'maintenance' AS Category, CONCAT('Work order ', t.task_no, ' is overdue') AS Title,
                       CONCAT(COALESCE(t.title, t.location_text, 'Work order'), COALESCE(CONCAT(' - due ', to_char((t.due_date), 'DD Mon YYYY')), '')) AS Detail,
                       CASE WHEN t.priority IN ('critical','high') THEN 'high' ELSE 'medium' END AS Severity,
                       'maintenance_tasks' AS EntityType, t.id AS EntityId, CONCAT('/app/maintenance/', t.id) AS Link,
                       COALESCE(t.due_date, (t.sla_due_at)::date) AS SortDate
                FROM maintenance_tasks t
                WHERE t.org_id = @OrgId AND t.deleted_at IS NULL AND {OverdueTask}
                {Building(buildingId, "t.building_id")}{MaintenanceScope(access)}
                """);
        if (access.Can(Permissions.CompaniesView))
            parts.Add("""
                SELECT 'companies' AS Category, CONCAT('Lease ', l.lease_no, ' expires soon') AS Title,
                       CONCAT(c.name, ' - ends ', to_char((l.end_date), 'DD Mon YYYY')) AS Detail,
                       'medium' AS Severity, 'leases' AS EntityType, l.id AS EntityId, CONCAT('/app/companies/', c.id) AS Link,
                       l.end_date AS SortDate
                FROM leases l JOIN customers c ON c.id = l.customer_id
                WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND l.status IN ('active','expiring')
                  AND l.end_date BETWEEN @Today AND (@Today + (30) * INTERVAL '1 day')
                """);
        if (access.Can(Permissions.BuildingsView))
            parts.Add($"""
                SELECT 'documents' AS Category, CONCAT(d.title, ' expires soon') AS Title,
                       CONCAT('Valid until ', to_char((d.valid_to), 'DD Mon YYYY')) AS Detail,
                       'medium' AS Severity, 'building_documents' AS EntityType, d.id AS EntityId, '/app/buildings' AS Link,
                       d.valid_to AS SortDate
                FROM building_documents d
                WHERE d.org_id = @OrgId AND d.deleted_at IS NULL
                  AND d.valid_to BETWEEN @Today AND (@Today + (30) * INTERVAL '1 day'){Building(buildingId, "d.building_id")}
                """);
        if (parts.Count == 0) return [];

        // Every part names its columns, because any of them can come first.
        // High first, then the oldest problem first, so overdue invoices cannot crowd out everything else.
        var sql = "SELECT Category, Title, Detail, Severity, EntityType, EntityId, Link FROM (" +
                  string.Join(" UNION ALL ", parts) +
                  ") x ORDER BY array_position(ARRAY['high','medium','low'], Severity), SortDate ASC LIMIT 20";
        var today = await TodayAsync(orgId, ct);
        var items = await factory.QueryAsync<AttentionItem>(sql, Args(orgId, buildingId, today, access), ct);
        return items.ToList();
    }

    public async Task<IReadOnlyList<ActivityItem>> GetActivityAsync(Guid orgId, int limit, DashboardAccess access,
        CancellationToken ct = default)
    {
        var modules = ModulePermission.Where(m => access.Can(m.Value)).Select(m => m.Key).ToList();
        // Work order and inspection history only for people who see all work orders.
        if (access.Can(Permissions.MaintenanceView) && access.Maintenance.Unrestricted)
            modules.AddRange(["maintenance", "inspections"]);
        if (modules.Count == 0) return [];

        const string sql = """
            SELECT a.id, a.module, a.action, a.summary, u.full_name AS actor, a.occurred_at
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.user_id
            WHERE a.org_id = @OrgId AND a.module IN @Modules
            ORDER BY a.occurred_at DESC
            LIMIT @Limit
            """;
        var items = await factory.QueryAsync<ActivityItem>(sql,
            new { OrgId = orgId, Modules = modules, Limit = Math.Clamp(limit, 1, 100) }, ct);
        return items.ToList();
    }

    /// <summary>What is coming up from today: site visits, lease renewals (90 days) and preventive work.</summary>
    public async Task<IReadOnlyList<UpcomingItem>> GetUpcomingAsync(Guid orgId, Guid? buildingId,
        DashboardAccess access, CancellationToken ct = default)
    {
        var parts = new List<string>();
        if (access.Can(Permissions.LeadsView))
            parts.Add("""
                SELECT CONCAT('Site visit - ', l.company_name) AS Title, 'visit' AS Kind, v.scheduled_at AS At,
                       v.notes AS Detail, v.id AS EntityId
                FROM site_visits v JOIN leads l ON l.id = v.lead_id
                WHERE v.org_id = @OrgId AND v.deleted_at IS NULL AND v.status = 'scheduled' AND v.scheduled_at >= @Today
                """);
        if (access.Can(Permissions.CompaniesView))
            parts.Add("""
                SELECT CONCAT('Lease renewal - ', c.name) AS Title, 'lease' AS Kind, CAST(l.end_date AS DATETIME) AS At,
                       l.lease_no AS Detail, l.id AS EntityId
                FROM leases l JOIN customers c ON c.id = l.customer_id
                WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND l.status IN ('active','expiring')
                  AND l.end_date BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                """);
        if (access.Can(Permissions.MaintenanceView) && access.Maintenance.Unrestricted)
            parts.Add($"""
                SELECT CONCAT('Preventive - ', p.title) AS Title, 'maintenance' AS Kind, CAST(p.next_due AS DATETIME) AS At,
                       COALESCE(a.name, p.location_text) AS Detail, p.id AS EntityId
                FROM pm_schedules p LEFT JOIN assets a ON a.id = p.asset_id
                WHERE p.org_id = @OrgId AND p.deleted_at IS NULL AND p.active = 1
                  AND p.next_due BETWEEN @Today AND (@Today + (30) * INTERVAL '1 day'){Building(buildingId, "p.building_id")}
                """);
        if (parts.Count == 0) return [];

        var sql = string.Join(" UNION ALL ", parts) + " ORDER BY At ASC LIMIT 25";
        var today = await TodayAsync(orgId, ct);
        var items = await factory.QueryAsync<UpcomingItem>(sql, Args(orgId, buildingId, today, access), ct);
        return items.ToList();
    }

    public async Task<IReadOnlyList<ChartPoint>> GetSpaceSellingAsync(Guid orgId, int year,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT to_char((l.start_date), 'Mon') AS Label,
                   COALESCE(SUM(l.monthly_rent), 0) AS Value,
                   COUNT(l.id) AS Secondary,
                   EXTRACT(MONTH FROM (l.start_date)) AS MonthNo
            FROM leases l
            WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND EXTRACT(YEAR FROM (l.start_date)) = @Year
            GROUP BY EXTRACT(MONTH FROM (l.start_date)), to_char((l.start_date), 'Mon')
            ORDER BY MonthNo
            """;
        var rows = await factory.QueryAsync<ChartPoint>(sql, new { OrgId = orgId, Year = year }, ct);
        return rows.ToList();
    }

    public async Task<byte[]> ExportAsync(Guid orgId, Guid? buildingId, DashboardAccess access, CancellationToken ct = default)
    {
        var summary = await GetSummaryAsync(orgId, buildingId, access, ct);
        var headers = new[] { "Metric", "Value", "Hint" };
        var rows = summary.Kpis.Select(k => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
        {
            ["Metric"] = k.Label,
            ["Value"] = k.Value,
            ["Hint"] = k.Hint
        });
        return Utils.Formatting.CsvExport.Build(headers, rows);
    }
}
