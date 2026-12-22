using Facilio.BAL.Jobs;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Formatting;
using Npgsql;

namespace Facilio.BAL.Services;

/// <summary>
/// Reports module (API doc 06): GET /reports/{type}, GET /reports/{type}/export,
/// POST /reports/exports and GET /reports/exports/{id}. Queries are hand-written
/// per report type so column names are never taken from the request, and every
/// value is bound as a parameter.
///
/// Small exports are built while the person waits (up to <see cref="InstantLimit"/>
/// rows). Larger ones are queued: the reports.exports job builds the file, stores
/// it, and tells the person it is ready (V054). Files are kept for 7 days.
/// </summary>
public sealed class ReportService(
    CrudRepository<SavedReport> saved,
    CrudRepository<ExportJob> jobs,
    DbConnectionFactory factory,
    FileService files,
    NotificationService notifications,
    AuditService audit,
    JobStore jobStore,
    AuthRepository auth)
{
    public static readonly string[] Types = ["rooms", "companies", "leads", "payments", "quotations", "buildings"];
    public static readonly string[] Formats = ["csv", "xlsx", "pdf"];

    /// <summary>Exports up to this many rows are built while the person waits.</summary>
    public const int InstantLimit = 20_000;
    /// <summary>A queued export stops at this many rows.</summary>
    public const int QueuedLimit = 500_000;
    /// <summary>A PDF beyond this many rows is unreadable; CSV or Excel is offered instead.</summary>
    public const int PdfLimit = 10_000;
    public const int KeepDays = 7;

    private static readonly Dictionary<string, string> Titles = new()
    {
        ["rooms"] = "Rooms", ["companies"] = "Companies", ["leads"] = "Leads", ["payments"] = "Payments",
        ["quotations"] = "Quotations", ["buildings"] = "Buildings"
    };

    /// <summary>Which column each filter means for each report; filters a report does not have are ignored.</summary>
    private static readonly Dictionary<string, (string? Status, string? Building)> FilterColumns = new()
    {
        ["rooms"] = ("s.status", "s.building_id"),
        ["buildings"] = ("b.status", "b.id"),
        ["companies"] = ("c.status", null),
        ["leads"] = ("l.stage", null),
        ["payments"] = ("p.status", null),
        ["quotations"] = ("q.status", null)
    };

    /// <summary>
    /// The module a report reads from: a report is only for people who may open that
    /// module, so a custom role or a module switched off in Settings › Organisation
    /// (which removes its permissions) also stops its report and exports.
    /// </summary>
    private static readonly Dictionary<string, string> ModulePermission = new()
    {
        ["rooms"] = "spaces.view", ["buildings"] = "buildings.view", ["companies"] = "companies.view",
        ["leads"] = "leads.view", ["payments"] = "payments.view", ["quotations"] = "quotations.view"
    };

    public static string Title(string type) => Titles.TryGetValue(type, out var t) ? t : type;

    private async Task<bool> MayReadAsync(Guid orgId, Guid userId, string type, CancellationToken ct) =>
        await auth.HasPermissionAsync(orgId, userId, ModulePermission[type], ct);

    private static string NoAccess(string type) =>
        $"You do not have access to {Title(type).ToLowerInvariant()}, so this report is not available to you.";

    private sealed record Filter(string? Status, Guid? BuildingId);

    /// <summary>Reads "status" and "building" (or "building_id") from the request; a bad building id is an error.</summary>
    private static ServiceResult<Filter> ReadFilters(Dictionary<string, string>? filters)
    {
        filters ??= [];
        string? Get(params string[] keys) => keys.Select(k => filters.TryGetValue(k, out var v) ? v?.Trim() : null)
            .FirstOrDefault(v => !string.IsNullOrEmpty(v));
        var status = Get("status", "stage");
        if (status is { Length: > 30 }) return ServiceResult<Filter>.Fail("validation", "That status filter is not valid.", 400);
        Guid? building = null;
        var raw = Get("building", "building_id");
        if (raw is not null)
        {
            if (!Guid.TryParse(raw, out var id))
                return ServiceResult<Filter>.Fail("validation", "That building filter is not valid.", 400);
            building = id;
        }
        return ServiceResult<Filter>.Success(new Filter(status, building));
    }

    private static (string Sql, string[] Headers) Query(string type, Filter filter)
    {
        var where = new List<string>();
        var (statusColumn, buildingColumn) = FilterColumns[type];
        if (filter.Status is not null && statusColumn is not null) where.Add($"{statusColumn} = @Status");
        if (filter.BuildingId is not null && buildingColumn is not null) where.Add($"{buildingColumn} = @BuildingId");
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
                WHERE c.org_id = @OrgId AND c.deleted_at IS NULL{extra}
                GROUP BY c.id, c.customer_no, c.name, c.industry, c.status, c.payment_standing
                ORDER BY c.name
                """, ["Number", "Company", "Industry", "Status", "Standing", "Outstanding"]),
            "leads" => ($"""
                SELECT l.company_name AS Company, l.contact_name AS Contact, l.stage AS Stage,
                       l.estimated_value AS Value, l.ai_score AS Score, l.next_follow_up_at AS FollowUp
                FROM leads l
                WHERE l.org_id = @OrgId AND l.deleted_at IS NULL{extra}
                ORDER BY l.estimated_value DESC
                """, ["Company", "Contact", "Stage", "Value", "Score", "FollowUp"]),
            "payments" => ($"""
                SELECT p.payment_no AS Number, c.name AS Company, p.payment_for AS `For`,
                       p.method AS Method, p.amount AS Amount, p.status AS Status, p.paid_on AS PaidOn
                FROM payments p JOIN customers c ON c.id = p.customer_id
                WHERE p.org_id = @OrgId AND p.deleted_at IS NULL{extra}
                ORDER BY p.created_at DESC
                """, ["Number", "Company", "For", "Method", "Amount", "Status", "PaidOn"]),
            "quotations" => ($"""
                SELECT q.quote_no AS Number, c.name AS Company, q.status AS Status,
                       q.subtotal AS Subtotal, q.discount_pct AS Discount, q.tax_amount AS Tax,
                       q.total AS Total, q.valid_until AS ValidUntil
                FROM quotations q JOIN customers c ON c.id = q.customer_id
                WHERE q.org_id = @OrgId AND q.deleted_at IS NULL{extra}
                ORDER BY q.created_at DESC
                """, ["Number", "Company", "Status", "Subtotal", "Discount", "Tax", "Total", "ValidUntil"]),
            "buildings" => ($"""
                SELECT b.code AS Code, b.name AS Building, b.type AS Type, b.status AS Status,
                       b.total_floors AS Floors, b.saleable_area_sqft AS SaleableArea,
                       SUM((s.status = 'occupied')::int) AS Occupied, COUNT(s.id) AS Spaces
                FROM buildings b LEFT JOIN spaces s ON s.building_id = b.id AND s.deleted_at IS NULL
                WHERE b.org_id = @OrgId AND b.deleted_at IS NULL{extra}
                GROUP BY b.id, b.code, b.name, b.type, b.status, b.total_floors, b.saleable_area_sqft
                ORDER BY b.name
                """, ["Code", "Building", "Type", "Status", "Floors", "SaleableArea", "Occupied", "Spaces"]),
            _ => throw new ArgumentException("Unknown report type", nameof(type))
        };
    }

    private static object Args(Guid orgId, Filter filter) =>
        new { OrgId = orgId, filter.Status, filter.BuildingId };

    public async Task<ServiceResult<IReadOnlyList<IReadOnlyDictionary<string, object?>>>> RunAsync(Guid orgId, Guid userId, string type,
        Dictionary<string, string>? filters, CancellationToken ct = default)
    {
        if (!Types.Contains(type))
            return ServiceResult<IReadOnlyList<IReadOnlyDictionary<string, object?>>>.Fail("invalid_type", "Unknown report type.", 404);
        if (!await MayReadAsync(orgId, userId, type, ct))
            return ServiceResult<IReadOnlyList<IReadOnlyDictionary<string, object?>>>.Fail("forbidden", NoAccess(type), 403);
        var filter = ReadFilters(filters);
        if (!filter.Ok) return ServiceResult<IReadOnlyList<IReadOnlyDictionary<string, object?>>>.Fail(
            filter.Code!, filter.Message!, filter.Status ?? 400);
        return ServiceResult<IReadOnlyList<IReadOnlyDictionary<string, object?>>>.Success(
            await RowsAsync(orgId, type, filter.Value!, InstantLimit, ct));
    }

    private async Task<IReadOnlyList<IReadOnlyDictionary<string, object?>>> RowsAsync(Guid orgId, string type, Filter filter,
        int limit, CancellationToken ct)
    {
        var (sql, _) = Query(type, filter);
        var rows = await factory.QueryAsync<dynamic>($"{sql}\nLIMIT {limit}", Args(orgId, filter), ct);
        var result = new List<IReadOnlyDictionary<string, object?>>(rows.Count);
        foreach (var row in rows)
        {
            var dictionary = (IDictionary<string, object>)row;
            result.Add(dictionary.ToDictionary(kv => kv.Key, kv => (object?)(kv.Value is DateTime dt
                ? Formatters.Date(dt) : kv.Value)));
        }
        return result;
    }

    private async Task<int> CountAsync(Guid orgId, string type, Filter filter, CancellationToken ct)
    {
        var (sql, _) = Query(type, filter);
        return (int)await factory.ScalarAsync<long>($"SELECT COUNT(*) FROM ({sql}) AS x", Args(orgId, filter), ct);
    }

    private static ServiceResult<T> Check<T>(string type, string format)
    {
        if (!Types.Contains(type)) return ServiceResult<T>.Fail("invalid_type", "Unknown report type.", 404);
        if (!Formats.Contains(format))
            return ServiceResult<T>.Fail("validation", "Choose CSV, Excel (xlsx) or PDF.", 400,
                new Dictionary<string, string> { ["format"] = "Choose CSV, Excel (xlsx) or PDF." });
        return ServiceResult<T>.Success(default!);
    }

    private async Task<string> OrgNameAsync(Guid orgId, CancellationToken ct) =>
        await factory.ScalarAsync<string?>("SELECT name FROM organizations WHERE id = @OrgId", new { OrgId = orgId }, ct) ?? "";

    /// <summary>Builds the file in the chosen format. Shared by the instant export and the export builder.</summary>
    private async Task<ExportFile> BuildFileAsync(Guid orgId, string type, string format, Filter filter, int limit,
        CancellationToken ct)
    {
        var (_, headers) = Query(type, filter);
        var rows = await RowsAsync(orgId, type, filter, limit, ct);
        var stamp = Formatters.FileStamp(DateTime.UtcNow);
        var name = $"{type}-{stamp}";
        switch (format)
        {
            case "xlsx":
                return new ExportFile(XlsxExport.Build(Title(type), headers, rows),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", name + ".xlsx");
            case "pdf":
                var parts = new List<string> { await OrgNameAsync(orgId, ct), $"{rows.Count:N0} rows" };
                if (filter.Status is not null) parts.Add($"status {filter.Status}");
                if (filter.BuildingId is not null)
                    parts.Add(await factory.ScalarAsync<string?>("SELECT name FROM buildings WHERE id = @Id AND org_id = @OrgId",
                        new { Id = filter.BuildingId, OrgId = orgId }, ct) ?? "one building");
                parts.Add("built " + Formatters.Date(DateTime.UtcNow) + " (UTC)");
                return new ExportFile(PdfTableExport.Build(Title(type) + " report",
                    string.Join(" · ", parts.Where(p => p.Length > 0)), headers, rows), "application/pdf", name + ".pdf");
            default:
                return new ExportFile(CsvExport.Build(headers, rows), "text/csv", name + ".csv");
        }
    }

    /// <summary>
    /// An export built while the person waits. Refused with a pointer to the
    /// export builder when it is larger than <see cref="InstantLimit"/> rows.
    /// </summary>
    public async Task<ServiceResult<ExportFile>> ExportAsync(Guid orgId, Guid userId, string type, string format,
        Dictionary<string, string>? filters, CancellationToken ct = default)
    {
        format = (format ?? "csv").Trim().ToLowerInvariant();
        var check = Check<ExportFile>(type, format);
        if (!check.Ok) return check;
        if (!await MayReadAsync(orgId, userId, type, ct)) return ServiceResult<ExportFile>.Fail("forbidden", NoAccess(type), 403);
        var filter = ReadFilters(filters);
        if (!filter.Ok) return ServiceResult<ExportFile>.Fail(filter.Code!, filter.Message!, filter.Status ?? 400);

        var count = await CountAsync(orgId, type, filter.Value!, ct);
        if (count > InstantLimit)
            return ServiceResult<ExportFile>.Fail("too_large",
                $"This export has {count:N0} rows, more than the {InstantLimit:N0} that can be built while you wait. " +
                "Ask for it with POST /reports/exports and you will be told when it is ready.", 413);
        if (format == "pdf" && count > PdfLimit)
            return ServiceResult<ExportFile>.Fail("too_large",
                $"A PDF can hold up to {PdfLimit:N0} rows; this export has {count:N0}. Choose CSV or Excel instead.", 413);

        var file = await BuildFileAsync(orgId, type, format, filter.Value!, InstantLimit, ct);
        await audit.WriteAsync(orgId, userId, "reports", "export", "reports", null,
            $"Exported the {Title(type).ToLowerInvariant()} report as {format.ToUpperInvariant()} ({count:N0} rows).", ct: ct);
        return ServiceResult<ExportFile>.Success(file);
    }

    /// <summary>Queues an export for the export builder and asks the job runner to start it now.</summary>
    public async Task<ServiceResult<ExportJobView>> StartExportAsync(Guid orgId, Guid userId, ExportRequest request,
        CancellationToken ct = default)
    {
        var type = (request.ReportType ?? string.Empty).Trim().ToLowerInvariant();
        var format = (request.Format ?? "csv").Trim().ToLowerInvariant();
        var check = Check<ExportJobView>(type, format);
        if (!check.Ok) return check;
        if (!await MayReadAsync(orgId, userId, type, ct)) return ServiceResult<ExportJobView>.Fail("forbidden", NoAccess(type), 403);
        var filter = ReadFilters(request.Filters);
        if (!filter.Ok) return ServiceResult<ExportJobView>.Fail(filter.Code!, filter.Message!, filter.Status ?? 400);

        var waiting = await factory.ScalarAsync<long>("""
            SELECT COUNT(*) FROM export_jobs
            WHERE org_id = @OrgId AND requested_by = @UserId AND status IN ('queued','running')
            """, new { OrgId = orgId, UserId = userId }, ct);
        if (waiting >= 5)
            return ServiceResult<ExportJobView>.Fail("too_many",
                "You already have 5 exports being built. Wait for one to finish, then ask again.", 429);

        var job = await jobs.InsertAsync(new ExportJob
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            RequestedBy = userId,
            ReportType = type,
            Format = format,
            Status = "queued",
            FiltersJson = System.Text.Json.JsonSerializer.Serialize(new Dictionary<string, string?>
            {
                ["status"] = filter.Value!.Status, ["building"] = filter.Value.BuildingId?.ToString()
            })
        }, ct);
        await jobStore.RequestRunAsync("reports.exports", ct);
        return (await GetExportAsync(orgId, userId, job.Id, ct))!;
    }

    private sealed class ExportRow
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public Guid RequestedBy { get; set; }
        public string ReportType { get; set; } = string.Empty;
        public string Format { get; set; } = "csv";
        public string Status { get; set; } = "queued";
        public string? FiltersJson { get; set; }
        public Guid? FileId { get; set; }
        public string? FileName { get; set; }
        public int? RowCount { get; set; }
        public string? Error { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? FinishedAt { get; set; }
        public DateTime? ExpiresAt { get; set; }
    }

    private const string ExportSelect = """
        SELECT e.id AS Id, e.org_id AS OrgId, e.requested_by AS RequestedBy, e.report_type AS ReportType,
               e.format AS Format, e.status AS Status, e.filters_json AS FiltersJson, e.file_id AS FileId,
               f.filename AS FileName, e.row_count AS RowCount, e.error AS Error, e.created_at AS CreatedAt,
               e.finished_at AS FinishedAt, e.expires_at AS ExpiresAt
        FROM export_jobs e LEFT JOIN files f ON f.id = e.file_id
        """;

    private ExportJobView View(ExportRow row)
    {
        var ready = row.Status == "done" && row.FileId is not null && row.ExpiresAt > DateTime.UtcNow;
        return new ExportJobView(row.Id, row.ReportType, row.Format, row.Status, row.RowCount, row.Error, row.CreatedAt,
            row.FinishedAt, row.ExpiresAt, ready ? row.FileName : null,
            ready ? files.SignedUrl(row.OrgId, row.FileId!.Value) + "&download=true" : null);
    }

    /// <summary>One export; only the person who asked for it can see it.</summary>
    public async Task<ServiceResult<ExportJobView>> GetExportAsync(Guid orgId, Guid userId, Guid id, CancellationToken ct = default)
    {
        var row = await factory.QuerySingleAsync<ExportRow>(
            ExportSelect + " WHERE e.org_id = @OrgId AND e.id = @Id AND e.requested_by = @UserId",
            new { OrgId = orgId, Id = id, UserId = userId }, ct);
        return row is null
            ? ServiceResult<ExportJobView>.Fail("not_found", "That export does not exist or is not yours.", 404)
            : ServiceResult<ExportJobView>.Success(View(row));
    }

    /// <summary>The person's own exports, newest first.</summary>
    public async Task<PagedResult<ExportJobView>> ListExportsAsync(Guid orgId, Guid userId, ListQuery query,
        CancellationToken ct = default)
    {
        var size = Math.Clamp(query.PageSize, 1, 50);
        var page = Math.Max(1, query.Page);
        var args = new { OrgId = orgId, UserId = userId, Size = size, Skip = (page - 1) * size };
        var total = await factory.ScalarAsync<long>(
            "SELECT COUNT(*) FROM export_jobs WHERE org_id = @OrgId AND requested_by = @UserId", args, ct);
        var rows = await factory.QueryAsync<ExportRow>(ExportSelect + """
             WHERE e.org_id = @OrgId AND e.requested_by = @UserId
            ORDER BY e.created_at DESC LIMIT @Size OFFSET @Skip
            """, args, ct);
        return new PagedResult<ExportJobView> { Items = rows.Select(View).ToList(), Total = (int)total, Page = page, PageSize = size };
    }

    /// <summary>
    /// The export builder's work for one run: fail exports stuck in "running"
    /// (the server stopped mid-build), build every queued export, then remove
    /// files past their 7 days. Returns how many exports were built.
    /// </summary>
    public async Task<(int Built, int Failed, int Expired)> BuildQueuedAsync(CancellationToken ct = default)
    {
        await factory.ExecuteAsync("""
            UPDATE export_jobs SET status = 'failed', finished_at = (NOW() AT TIME ZONE 'UTC'),
                   error = 'The export stopped before it finished. Please ask for it again.'
            WHERE status = 'running' AND started_at < (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 minute'
            """, null, ct);

        int built = 0, failed = 0;
        var deadline = DateTime.UtcNow.AddMinutes(4);
        while (DateTime.UtcNow < deadline && !ct.IsCancellationRequested)
        {
            var next = await factory.QuerySingleAsync<ExportRow>(
                ExportSelect + " WHERE e.status = 'queued' ORDER BY e.created_at LIMIT 1", null, ct);
            if (next is null) break;
            // Claim it; another server that got there first wins.
            var claimed = await factory.ExecuteAsync("""
                UPDATE export_jobs SET status = 'running', started_at = (NOW() AT TIME ZONE 'UTC')
                WHERE id = @Id AND status = 'queued'
                """, new { next.Id }, ct);
            if (claimed == 0) continue;

            if (await BuildOneAsync(next, ct)) built++; else failed++;
        }

        var stale = await factory.QueryAsync<ExportRow>(ExportSelect +
            " WHERE e.status = 'done' AND e.expires_at < (NOW() AT TIME ZONE 'UTC')", null, ct);
        foreach (var row in stale)
        {
            await factory.ExecuteAsync(
                "UPDATE export_jobs SET status = 'expired', file_id = NULL WHERE id = @Id", new { row.Id }, ct);
            if (row.FileId is { } fileId) await files.DeleteAsync(row.OrgId, fileId, ct);
        }
        return (built, failed, stale.Count);
    }

    private async Task<bool> BuildOneAsync(ExportRow job, CancellationToken ct)
    {
        var title = Title(job.ReportType);
        try
        {
            var saved = string.IsNullOrEmpty(job.FiltersJson) ? null
                : System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string?>>(job.FiltersJson);
            var filter = ReadFilters(saved?.Where(kv => kv.Value is not null).ToDictionary(kv => kv.Key, kv => kv.Value!));
            if (!filter.Ok) throw new InvalidOperationException(filter.Message);
            // Access can change between asking and building (role edited, module switched off).
            if (!await MayReadAsync(job.OrgId, job.RequestedBy, job.ReportType, ct))
                throw new InvalidOperationException(NoAccess(job.ReportType));

            var count = await CountAsync(job.OrgId, job.ReportType, filter.Value!, ct);
            if (job.Format == "pdf" && count > PdfLimit)
                throw new InvalidOperationException(
                    $"A PDF can hold up to {PdfLimit:N0} rows; this export has {count:N0}. Ask for CSV or Excel instead.");
            if (count > QueuedLimit)
                throw new InvalidOperationException(
                    $"This export has {count:N0} rows; the limit is {QueuedLimit:N0}. Narrow it with a status or building filter.");

            var file = await BuildFileAsync(job.OrgId, job.ReportType, job.Format, filter.Value!, QueuedLimit, ct);
            var stored = await files.SaveGeneratedAsync(job.OrgId, job.RequestedBy, file.Content, file.FileName, ct);
            await factory.ExecuteAsync("""
                UPDATE export_jobs SET status = 'done', file_id = @FileId, row_count = @Rows, error = NULL,
                       finished_at = (NOW() AT TIME ZONE 'UTC'), expires_at = (NOW() AT TIME ZONE 'UTC') + INTERVAL '7 day'
                WHERE id = @Id
                """, new { job.Id, FileId = stored.Id, Rows = count }, ct);
            await audit.WriteAsync(job.OrgId, job.RequestedBy, "reports", "export", "export_jobs", job.Id,
                $"Exported the {title.ToLowerInvariant()} report as {job.Format.ToUpperInvariant()} ({count:N0} rows).", ct: ct);
            await notifications.NotifyAsync(job.OrgId, job.RequestedBy, "documents", $"Your {title.ToLowerInvariant()} export is ready",
                $"{count:N0} rows as {FormatName(job.Format)}. The download stays available for {KeepDays} days.",
                "export_jobs", job.Id, ct);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var message = ex is InvalidOperationException ? ex.Message : "The export could not be built. Please try again.";
            await factory.ExecuteAsync("""
                UPDATE export_jobs SET status = 'failed', error = @Error, finished_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id
                """, new { job.Id, Error = message.Length > 400 ? message[..400] : message }, CancellationToken.None);
            await notifications.NotifyAsync(job.OrgId, job.RequestedBy, "documents",
                $"Your {title.ToLowerInvariant()} export could not be built", message, "export_jobs", job.Id, CancellationToken.None);
            return false;
        }
    }

    public static string FormatName(string format) => format switch { "xlsx" => "Excel", "pdf" => "PDF", _ => "CSV" };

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
    DbConnectionFactory factory,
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
            INSERT INTO notification_preferences (id, org_id, user_id, category, email, sms, push, in_app)
            SELECT gen_random_uuid()::text, u.org_id, u.id, c.category,
                   (c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations'))::int,
                   0, (c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations'))::int,
                   (c.category IN ('payments','maintenance','leads','quotations','documents','companies','operations'))::int
            FROM users u
            CROSS JOIN (SELECT 'payments' AS category UNION ALL SELECT 'maintenance' UNION ALL SELECT 'leads'
                        UNION ALL SELECT 'quotations' UNION ALL SELECT 'operations' UNION ALL
                        SELECT 'documents' UNION ALL SELECT 'companies') c
            WHERE u.deleted_at IS NULL
            ON CONFLICT DO NOTHING
            """;
        await factory.ExecuteAsync(prefs, null, ct);

        const string settings = """
            INSERT INTO notification_settings (id, org_id, user_id, digest)
            SELECT gen_random_uuid()::text, u.org_id, u.id, 'realtime' FROM users u WHERE u.deleted_at IS NULL
            ON CONFLICT DO NOTHING
            """;
        await factory.ExecuteAsync(settings, null, ct);

        const string billing = """
            INSERT INTO billing_settings
              (id, org_id, building_id, billing_cycle, invoice_prefix, next_invoice_no, payment_due_days,
               late_fee_pct, gst_pct, auto_reminders, remind_before_days, accepted_methods)
            SELECT gen_random_uuid()::text, b.org_id, b.id, 'monthly', 'INV', 1, 10, 0, 18, 1, 3,
                   '["bank_transfer","upi"]'
            FROM buildings b WHERE b.deleted_at IS NULL
            ON CONFLICT DO NOTHING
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
            WHERE NOT EXISTS (SELECT 1 FROM users u WHERE LOWER(u.email) = LOWER(d.email))
            """;
        const string grantRoles = """
            INSERT INTO user_building_roles (id, org_id, user_id, building_id, role_id)
            SELECT gen_random_uuid()::text, u.org_id, u.id, NULL, r.id
            FROM demo_accounts d
            JOIN users u ON LOWER(u.email) = LOWER(d.email)
            JOIN roles r ON r.org_id = u.org_id AND LOWER(r.name) = LOWER(d.role)
            WHERE NOT EXISTS (SELECT 1 FROM user_building_roles x WHERE x.user_id = u.id)
            """;
        try
        {
            await factory.ExecuteAsync(createUsers, null, ct);
            await factory.ExecuteAsync(grantRoles, null, ct);
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UndefinedTable)
        {
            return; // demo_accounts not migrated: nothing to seed
        }

        var demo = await factory.QueryAsync<(Guid Id, Guid OrgId, string Password)>(
            "SELECT u.id, u.org_id, d.password FROM demo_accounts d JOIN users u ON LOWER(u.email) = LOWER(d.email)",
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
