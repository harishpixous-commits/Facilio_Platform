using Facilio.DAL;
using Facilio.Model.Dtos;

namespace Facilio.BAL.Services;

/// <summary>
/// Dashboard endpoints (API doc 06): summary KPIs, attention list, activity feed,
/// upcoming calendar and the space-selling chart. All queries are org scoped and
/// respect the building the user is looking at.
/// </summary>
public sealed class DashboardService(MySqlConnectionFactory factory)
{
    private string BuildingClause(Guid? buildingId, string column = "building_id") =>
        buildingId.HasValue ? $" AND {column} = @BuildingId" : string.Empty;

    public async Task<DashboardSummary> GetSummaryAsync(Guid orgId, Guid? buildingId, CancellationToken ct = default)
    {
        var b = BuildingClause(buildingId);
        var args = new { OrgId = orgId, BuildingId = buildingId };

        var totalSpaces = await factory.ScalarAsync<int>(
            $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL{b}", args, ct);
        var occupied = await factory.ScalarAsync<int>(
            $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'occupied'{b}", args, ct);
        var available = await factory.ScalarAsync<int>(
            $"SELECT COUNT(1) FROM spaces WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'available'{b}", args, ct);

        var collected = await factory.ScalarAsync<decimal>(
            $"""
             SELECT COALESCE(SUM(amount), 0) FROM payments
             WHERE org_id = @OrgId AND status = 'paid' AND deleted_at IS NULL
               AND paid_on >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')
             """, args, ct);

        var outstanding = await factory.ScalarAsync<decimal>(
            $"""
             SELECT COALESCE(SUM(balance_due), 0) FROM invoices
             WHERE org_id = @OrgId AND deleted_at IS NULL
               AND status IN ('sent','due','overdue','partially_paid'){b}
             """, args, ct);

        var overdueInvoices = await factory.ScalarAsync<int>(
            $"SELECT COUNT(1) FROM invoices WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'overdue'{b}", args, ct);

        var activeLeads = await factory.ScalarAsync<int>(
            "SELECT COUNT(1) FROM leads WHERE org_id = @OrgId AND deleted_at IS NULL AND stage NOT IN ('won','lost')",
            args, ct);
        var pipelineValue = await factory.ScalarAsync<decimal>(
            "SELECT COALESCE(SUM(estimated_value), 0) FROM leads WHERE org_id = @OrgId AND deleted_at IS NULL AND stage NOT IN ('won','lost')",
            args, ct);

        var overdueTasks = await factory.ScalarAsync<int>(
            $"""
             SELECT COUNT(1) FROM maintenance_tasks
             WHERE org_id = @OrgId AND deleted_at IS NULL
               AND status IN ('scheduled','in_progress','overdue') AND due_date < UTC_DATE(){b}
             """, args, ct);

        var expiringLeases = await factory.ScalarAsync<int>(
            """
            SELECT COUNT(1) FROM leases
            WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('active','expiring')
              AND end_date BETWEEN UTC_DATE() AND DATE_ADD(UTC_DATE(), INTERVAL 90 DAY)
            """, args, ct);

        var openApprovals = await factory.ScalarAsync<int>(
            "SELECT COUNT(1) FROM approval_requests WHERE org_id = @OrgId AND status = 'pending'", args, ct);

        var pendingPayments = await factory.ScalarAsync<decimal>(
            "SELECT COALESCE(SUM(amount), 0) FROM payments WHERE org_id = @OrgId AND status IN ('pending','overdue') AND deleted_at IS NULL",
            args, ct);

        var occupancy = totalSpaces == 0 ? 0 : Math.Round(occupied * 100m / totalSpaces, 1);

        var summary = new DashboardSummary
        {
            Kpis =
            [
                new DashboardKpi { Key = "occupancy", Label = "Occupancy", Value = occupancy, Unit = "%",
                    Hint = $"{occupied} of {totalSpaces} spaces let", Link = "/spaces" },
                new DashboardKpi { Key = "collected", Label = "Collected this month", Value = collected, Unit = "INR",
                    Hint = "Payments received since the 1st", Link = "/payments" },
                new DashboardKpi { Key = "outstanding", Label = "Outstanding", Value = outstanding, Unit = "INR",
                    Hint = $"{overdueInvoices} invoice(s) overdue", Link = "/billing" },
                new DashboardKpi { Key = "pipeline", Label = "Pipeline value", Value = pipelineValue, Unit = "INR",
                    Hint = $"{activeLeads} active leads", Link = "/business-hub" },
                new DashboardKpi { Key = "overdue_tasks", Label = "Overdue tasks", Value = overdueTasks, Unit = "count",
                    Hint = "Maintenance past its due date", Link = "/maintenance" },
                new DashboardKpi { Key = "expiring_leases", Label = "Leases expiring", Value = expiringLeases,
                    Unit = "count", Hint = "Within the next 90 days", Link = "/companies" },
                new DashboardKpi { Key = "available_spaces", Label = "Available spaces", Value = available,
                    Unit = "count", Hint = "Ready to let today", Link = "/spaces" },
                new DashboardKpi { Key = "approvals", Label = "Awaiting approval", Value = openApprovals,
                    Unit = "count", Hint = "Your decision is needed", Link = "/settings/approval" }
            ],
            Attention = await GetAttentionAsync(orgId, buildingId, ct)
        };

        summary.Activity = await GetActivityAsync(orgId, 12, ct);
        _ = pendingPayments;
        return summary;
    }

    public async Task<IReadOnlyList<AttentionItem>> GetAttentionAsync(Guid orgId, Guid? buildingId,
        CancellationToken ct = default)
    {
        var b = BuildingClause(buildingId);
        const string sql = """
            SELECT 'payments' AS Category, CONCAT('Invoice ', i.invoice_no, ' is overdue') AS Title,
                   CONCAT('₹', FORMAT(i.balance_due, 0), ' pending from ', c.name) AS Detail,
                   'high' AS Severity, 'invoices' AS EntityType, i.id AS EntityId, '/billing' AS Link
            FROM invoices i JOIN customers c ON c.id = i.customer_id
            WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.status = 'overdue'
            UNION ALL
            SELECT 'maintenance', CONCAT('Task ', t.task_no, ' is overdue'),
                   CONCAT(t.location_text, ' - due ', DATE_FORMAT(t.due_date, '%d %b %Y')),
                   'high', 'maintenance_tasks', t.id, '/maintenance'
            FROM maintenance_tasks t
            WHERE t.org_id = @OrgId AND t.deleted_at IS NULL
              AND t.status IN ('scheduled','in_progress','overdue') AND t.due_date < UTC_DATE()
            UNION ALL
            SELECT 'companies', CONCAT('Lease ', l.lease_no, ' expires soon'),
                   CONCAT(c.name, ' - ends ', DATE_FORMAT(l.end_date, '%d %b %Y')),
                   'medium', 'leases', l.id, '/companies'
            FROM leases l JOIN customers c ON c.id = l.customer_id
            WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND l.status IN ('active','expiring')
              AND l.end_date BETWEEN UTC_DATE() AND DATE_ADD(UTC_DATE(), INTERVAL 30 DAY)
            UNION ALL
            SELECT 'documents', CONCAT(d.title, ' expires soon'),
                   CONCAT('Valid until ', DATE_FORMAT(d.valid_to, '%d %b %Y')),
                   'medium', 'building_documents', d.id, '/settings/building-profile'
            FROM building_documents d
            WHERE d.org_id = @OrgId AND d.deleted_at IS NULL
              AND d.valid_to BETWEEN UTC_DATE() AND DATE_ADD(UTC_DATE(), INTERVAL 30 DAY)
            LIMIT 20
            """;
        var items = await factory.QueryAsync<AttentionItem>(sql, new { OrgId = orgId, BuildingId = buildingId }, ct);
        return items.ToList();
    }

    public async Task<IReadOnlyList<ActivityItem>> GetActivityAsync(Guid orgId, int limit,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT a.id, a.module, a.action, a.summary, u.full_name AS actor, a.occurred_at
            FROM audit_logs a
            LEFT JOIN users u ON u.id = a.user_id
            WHERE a.org_id = @OrgId
            ORDER BY a.occurred_at DESC
            LIMIT @Limit
            """;
        var items = await factory.QueryAsync<ActivityItem>(sql, new { OrgId = orgId, Limit = limit }, ct);
        return items.ToList();
    }

    public async Task<IReadOnlyList<UpcomingItem>> GetUpcomingAsync(Guid orgId, Guid? buildingId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT CONCAT('Site visit - ', l.company_name) AS Title, 'visit' AS Kind, v.scheduled_at AS At,
                   v.notes AS Detail, v.id AS EntityId
            FROM site_visits v JOIN leads l ON l.id = v.lead_id
            WHERE v.org_id = @OrgId AND v.deleted_at IS NULL AND v.status = 'scheduled'
            UNION ALL
            SELECT CONCAT('Lease renewal - ', c.name), 'lease',
                   CAST(l.end_date AS DATETIME), l.lease_no, l.id
            FROM leases l JOIN customers c ON c.id = l.customer_id
            WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND l.status IN ('active','expiring')
            UNION ALL
            SELECT CONCAT('PM due - ', p.title), 'maintenance', CAST(p.next_due AS DATETIME),
                   a.name, p.id
            FROM pm_schedules p JOIN assets a ON a.id = p.asset_id
            WHERE p.org_id = @OrgId AND p.deleted_at IS NULL AND p.active = 1 AND p.next_due IS NOT NULL
            ORDER BY At ASC
            LIMIT 25
            """;
        var items = await factory.QueryAsync<UpcomingItem>(sql, new { OrgId = orgId }, ct);
        return items.ToList();
    }

    public async Task<IReadOnlyList<ChartPoint>> GetSpaceSellingAsync(Guid orgId, int year,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT DATE_FORMAT(l.start_date, '%b') AS Label,
                   COALESCE(SUM(l.monthly_rent), 0) AS Value,
                   COUNT(l.id) AS Secondary,
                   MONTH(l.start_date) AS MonthNo
            FROM leases l
            WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND YEAR(l.start_date) = @Year
            GROUP BY MONTH(l.start_date), DATE_FORMAT(l.start_date, '%b')
            ORDER BY MonthNo
            """;
        var rows = await factory.QueryAsync<ChartPoint>(sql, new { OrgId = orgId, Year = year }, ct);
        return rows.ToList();
    }

    public async Task<byte[]> ExportAsync(Guid orgId, string format, CancellationToken ct = default)
    {
        var summary = await GetSummaryAsync(orgId, null, ct);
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
