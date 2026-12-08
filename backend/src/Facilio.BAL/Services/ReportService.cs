using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Formatting;

namespace Facilio.BAL.Services;

/// <summary>
/// Reports module (API doc 06): GET /reports/{type}, POST /exports and
/// GET /exports/{id}. Queries are hand-written per report type so column names
/// are never taken from the request, and every value is bound as a parameter.
/// </summary>
public sealed class ReportService(
    CrudRepository<SavedReport> saved,
    CrudRepository<ExportJob> jobs,
    MySqlConnectionFactory factory)
{
    public static readonly string[] Types = ["rooms", "companies", "leads", "payments", "quotations", "buildings"];

    private static (string Sql, string[] Headers) Query(string type, Dictionary<string, string> filters)
    {
        var where = new List<string>();
        if (filters.TryGetValue("status", out var status) && !string.IsNullOrWhiteSpace(status))
            where.Add("s.status = @Status");
        if (filters.TryGetValue("building", out var building) && !string.IsNullOrWhiteSpace(building))
            where.Add("s.building_id = @BuildingId");
        var extra = where.Count == 0 ? string.Empty : " AND " + string.Join(" AND ", where);

        return type switch
        {
            "rooms" => ($"""
                SELECT s.code AS Code, b.name AS Building, s.area_sqft AS Area, s.base_rent AS Rent,
                       s.status AS Status
                FROM spaces s JOIN buildings b ON b.id = s.building_id
                WHERE s.org_id = @OrgId AND s.deleted_at IS NULL{extra}
                ORDER BY b.name, s.code
                """, ["Code", "Building", "Area", "Rent", "Status"]),
            "companies" => ($"""
                SELECT c.customer_no AS Number, c.name AS Company, c.industry AS Industry,
                       c.status AS Status, c.payment_standing AS Standing,
                       COALESCE(SUM(i.balance_due), 0) AS Outstanding
                FROM customers c LEFT JOIN invoices i ON i.customer_id = c.id AND i.deleted_at IS NULL
                WHERE c.org_id = @OrgId AND c.deleted_at IS NULL
                GROUP BY c.id, c.customer_no, c.name, c.industry, c.status, c.payment_standing
                ORDER BY c.name
                """, ["Number", "Company", "Industry", "Status", "Standing", "Outstanding"]),
            "leads" => ($"""
                SELECT l.company_name AS Company, l.contact_name AS Contact, l.stage AS Stage,
                       l.estimated_value AS Value, l.ai_score AS Score, l.next_follow_up_at AS FollowUp
                FROM leads l
                WHERE l.org_id = @OrgId AND l.deleted_at IS NULL
                ORDER BY l.estimated_value DESC
                """, ["Company", "Contact", "Stage", "Value", "Score", "FollowUp"]),
            "payments" => ($"""
                SELECT p.payment_no AS Number, c.name AS Company, p.payment_for AS For,
                       p.method AS Method, p.amount AS Amount, p.status AS Status, p.paid_on AS PaidOn
                FROM payments p JOIN customers c ON c.id = p.customer_id
                WHERE p.org_id = @OrgId AND p.deleted_at IS NULL
                ORDER BY p.created_at DESC
                """, ["Number", "Company", "For", "Method", "Amount", "Status", "PaidOn"]),
            "quotations" => ($"""
                SELECT q.quote_no AS Number, c.name AS Company, q.status AS Status,
                       q.subtotal AS Subtotal, q.discount_pct AS Discount, q.tax_amount AS Tax,
                       q.total AS Total, q.valid_until AS ValidUntil
                FROM quotations q JOIN customers c ON c.id = q.customer_id
                WHERE q.org_id = @OrgId AND q.deleted_at IS NULL
                ORDER BY q.created_at DESC
                """, ["Number", "Company", "Status", "Subtotal", "Discount", "Tax", "Total", "ValidUntil"]),
            "buildings" => ($"""
                SELECT b.code AS Code, b.name AS Building, b.type AS Type, b.status AS Status,
                       b.total_floors AS Floors, b.saleable_area_sqft AS SaleableArea,
                       SUM(s.status = 'occupied') AS Occupied, COUNT(s.id) AS Spaces
                FROM buildings b LEFT JOIN spaces s ON s.building_id = b.id AND s.deleted_at IS NULL
                WHERE b.org_id = @OrgId AND b.deleted_at IS NULL
                GROUP BY b.id, b.code, b.name, b.type, b.status, b.total_floors, b.saleable_area_sqft
                ORDER BY b.name
                """, ["Code", "Building", "Type", "Status", "Floors", "SaleableArea", "Occupied", "Spaces"]),
            _ => throw new ArgumentException("Unknown report type", nameof(type))
        };
    }

    public async Task<IReadOnlyList<IReadOnlyDictionary<string, object?>>> RunAsync(Guid orgId, string type,
        Dictionary<string, string>? filters, CancellationToken ct = default)
    {
        if (!Types.Contains(type)) throw new ArgumentException("Unknown report type", nameof(type));
        var (sql, _) = Query(type, filters ?? []);
        var rows = await factory.QueryAsync<dynamic>(sql, new
        {
            OrgId = orgId,
            Status = filters is not null && filters.TryGetValue("status", out var s) ? s : null,
            BuildingId = filters is not null && filters.TryGetValue("building", out var b) && Guid.TryParse(b, out var id)
                ? id : (Guid?)null
        }, ct);

        var result = new List<IReadOnlyDictionary<string, object?>>();
        foreach (var row in rows)
        {
            var dictionary = (IDictionary<string, object>)row;
            result.Add(dictionary.ToDictionary(kv => kv.Key, kv => (object?)(kv.Value is DateTime dt
                ? Formatters.Date(dt) : kv.Value)));
        }
        return result;
    }

    public async Task<byte[]> ExportAsync(Guid orgId, Guid userId, string type, string format,
        Dictionary<string, string>? filters, CancellationToken ct = default)
    {
        var (_, headers) = Query(type, filters ?? []);
        var rows = await RunAsync(orgId, type, filters, ct);

        if (format.Equals("xlsx", StringComparison.OrdinalIgnoreCase))
        {
            // A single-sheet SpreadsheetML workbook opens in Excel; avoids a
            // native dependency for the handful of report exports we serve.
            var xml = new System.Text.StringBuilder();
            xml.Append("""
                <?xml version="1.0"?>
                <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
                          xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
                <Worksheet ss:Name="Report"><Table>
                """).AppendLine();
            xml.Append("<Row>").AppendJoin("", headers.Select(h => $"<Cell><Data ss:Type=\"String\">{h}</Data></Cell>"))
                .AppendLine("</Row>");
            foreach (var row in rows)
            {
                xml.Append("<Row>");
                foreach (var header in headers)
                {
                    var value = row.TryGetValue(header, out var v) ? v : null;
                    var numeric = value is decimal or int or long or double;
                    var text = CsvExport.Escape(value);
                    xml.Append($"<Cell><Data ss:Type=\"{(numeric ? "Number" : "String")}\">{text}</Data></Cell>");
                }
                xml.AppendLine("</Row>");
            }
            xml.AppendLine("</Table></Worksheet></Workbook>");
            return System.Text.Encoding.UTF8.GetBytes(xml.ToString());
        }

        return CsvExport.Build(headers, rows);
    }

    public async Task<ExportJob> StartExportAsync(Guid orgId, Guid userId, ExportRequest request,
        CancellationToken ct = default)
    {
        var job = await jobs.InsertAsync(new ExportJob
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            RequestedBy = userId,
            ReportType = request.ReportType,
            Format = request.Format,
            Status = "queued"
        }, ct);

        // Exports of these sizes are fast enough to finish inline; the row still
        // exists so GET /exports/{id} reports the same shape as a background job.
        _ = await ExportAsync(orgId, userId, request.ReportType, request.Format, request.Filters, ct);
        job.Status = "done";
        await jobs.UpdateAsync(job, ct);
        return job;
    }

    public async Task<PagedResult<ExportJob>> ListExportsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => await jobs.ListAsync(orgId, query, ct: ct);

    public Task<PagedResult<SavedReport>> ListSavedAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => saved.ListAsync(orgId, query, ct: ct);

    public async Task<ServiceResult<SavedReport>> SaveAsync(Guid orgId, Guid userId, SavedReportRequest request,
        CancellationToken ct = default)
    {
        if (!Types.Contains(request.ReportType))
            return ServiceResult<SavedReport>.Fail("invalid_type", "Unknown report type.", 400);

        var report = await saved.InsertAsync(new SavedReport
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            ReportType = request.ReportType,
            Name = request.Name,
            FiltersJson = request.Filters is null ? null : System.Text.Json.JsonSerializer.Serialize(request.Filters),
            OwnerId = userId
        }, ct);
        return ServiceResult<SavedReport>.Success(report);
    }
}

public sealed class StartupSeeder(
    CrudRepository<User> users,
    MySqlConnectionFactory factory,
    DatabaseOptions options)
{
    /// <summary>
    /// Runs after migrations: gives the seeded accounts a password, default
    /// notification channel rows and billing defaults for every building.
    /// </summary>
    public async Task SeedAsync(CancellationToken ct = default)
    {
        await SeedDemoUsersAsync(ct);

        var owners = await factory.QueryAsync<User>(
            "SELECT * FROM users WHERE status = 'active' AND deleted_at IS NULL AND (password_hash IS NULL OR password_hash = '')",
            null, ct);

        foreach (var user in owners)
        {
            user.PasswordHash = Utils.Security.PasswordHasher.Hash(options.DefaultOwnerPassword);
            await users.UpdateAsync(user, ct);
        }

        const string prefs = """
            INSERT IGNORE INTO notification_preferences (id, org_id, user_id, category, email, sms, push, in_app)
            SELECT UUID(), u.org_id, u.id, c.category,
                   c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations'),
                   0, c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations'),
                   c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations')
            FROM users u
            CROSS JOIN (SELECT 'payments' AS category UNION ALL SELECT 'maintenance' UNION ALL SELECT 'leads'
                        UNION ALL SELECT 'quotations' UNION ALL SELECT 'operations' UNION ALL
                        SELECT 'documents' UNION ALL SELECT 'companies') c
            WHERE u.deleted_at IS NULL
            """;
        await factory.ExecuteAsync(prefs, null, ct);

        const string settings = """
            INSERT IGNORE INTO notification_settings (id, org_id, user_id, digest)
            SELECT UUID(), u.org_id, u.id, 'realtime' FROM users u WHERE u.deleted_at IS NULL
            """;
        await factory.ExecuteAsync(settings, null, ct);

        const string billing = """
            INSERT IGNORE INTO billing_settings
              (id, org_id, building_id, billing_cycle, invoice_prefix, next_invoice_no, payment_due_days,
               late_fee_pct, gst_pct, auto_reminders, remind_before_days, accepted_methods)
            SELECT UUID(), b.org_id, b.id, 'monthly', 'INV', 1, 10, 0, 18, 1, 3,
                   '["bank_transfer","upi"]'
            FROM buildings b WHERE b.deleted_at IS NULL
            """;
        await factory.ExecuteAsync(billing, null, ct);
    }

    /// <summary>
    /// The demo personas in demo_accounts (V011) become real users of the first
    /// organisation, with the role of the same name across all buildings and an
    /// Argon2id hash of the demo password, so they sign in through /auth/login
    /// and see exactly what that role may see. Changing a demo password in
    /// demo_accounts rehashes it on the next start.
    /// </summary>
    private async Task SeedDemoUsersAsync(CancellationToken ct)
    {
        const string createUsers = """
            INSERT INTO users (id, org_id, email, full_name, title, status)
            SELECT d.id, o.id, d.email, d.full_name, d.role, 'active'
            FROM demo_accounts d
            CROSS JOIN (SELECT id FROM organizations ORDER BY created_at, id LIMIT 1) o
            WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.email = d.email COLLATE utf8mb4_unicode_ci)
            """;
        const string grantRoles = """
            INSERT INTO user_building_roles (id, org_id, user_id, building_id, role_id)
            SELECT UUID(), u.org_id, u.id, NULL, r.id
            FROM demo_accounts d
            JOIN users u ON u.email = d.email COLLATE utf8mb4_unicode_ci
            JOIN roles r ON r.org_id = u.org_id AND r.name = d.role COLLATE utf8mb4_unicode_ci
            WHERE NOT EXISTS (SELECT 1 FROM user_building_roles x WHERE x.user_id = u.id)
            """;
        try
        {
            await factory.ExecuteAsync(createUsers, null, ct);
            await factory.ExecuteAsync(grantRoles, null, ct);
        }
        catch (MySqlConnector.MySqlException ex) when (ex.ErrorCode == MySqlConnector.MySqlErrorCode.NoSuchTable)
        {
            return; // demo_accounts not migrated: nothing to seed
        }

        var demo = await factory.QueryAsync<(Guid Id, Guid OrgId, string Password)>(
            "SELECT u.id, u.org_id, d.password FROM demo_accounts d JOIN users u ON u.email = d.email COLLATE utf8mb4_unicode_ci",
            null, ct);
        foreach (var (id, orgId, password) in demo)
        {
            var user = await users.GetAsync(orgId, id, ct);
            if (user is null) continue;
            if (!string.IsNullOrEmpty(user.PasswordHash) && Utils.Security.PasswordHasher.Verify(password, user.PasswordHash))
                continue;
            user.PasswordHash = Utils.Security.PasswordHasher.Hash(password);
            user.Status = "active";
            await users.UpdateAsync(user, ct);
        }
    }
}
