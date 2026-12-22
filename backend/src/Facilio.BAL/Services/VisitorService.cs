using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Utils.Formatting;
using Facilio.Utils.Mail;

namespace Facilio.BAL.Services;

/// <summary>
/// Visitors (milestone J, V051). A host or the front desk registers a guest, the
/// desk checks them in (the host is told) and out, and a badge or phone pass
/// carries a QR code that opens the visit. The "own" scope (Accountant) covers
/// guests they host or registered. Times are stored in UTC; "today" is the
/// organisation's calendar day.
/// </summary>
public sealed class VisitorService(DbConnectionFactory factory, NumberingService numbering,
    NotificationService notifications, AuditService audit, IEmailSender mail, OrgAdminService admin, FileService files)
{
    public static readonly string[] Purposes = ["meeting", "interview", "delivery", "contractor", "vendor", "guest", "other"];
    public static readonly string[] Statuses = ["expected", "checked_in", "checked_out", "cancelled", "no_show"];

    private static IReadOnlyList<string> ActionsFor(string status) => status switch
    {
        "expected" => ["check_in", "cancel"],
        "no_show" => ["check_in"],
        "checked_in" => ["check_out"],
        _ => []
    };

    private const string Select = """
        SELECT v.id AS Id, v.visitor_no AS VisitorNo, v.building_id AS BuildingId, b.name AS BuildingName,
               v.full_name AS FullName, v.phone AS Phone, v.email AS Email, v.company_name AS CompanyName,
               v.purpose AS Purpose, v.host_user_id AS HostUserId, v.host_customer_id AS HostCustomerId,
               TRIM(BOTH ' · ' FROM CONCAT_WS(' · ', COALESCE(hu.full_name, v.host_name), hc.name)) AS HostLabel,
               v.expected_at AS ExpectedAt, v.expected_until AS ExpectedUntil, v.status AS Status,
               v.vehicle_no AS VehicleNo, v.notes AS Notes, v.checked_in_at AS CheckedInAt, v.checked_out_at AS CheckedOutAt,
               v.cancel_reason AS CancelReason, v.badge_token AS BadgeToken,
               (v.status = 'checked_in' AND v.expected_until IS NOT NULL AND v.expected_until < (NOW() AT TIME ZONE 'UTC')) AS Overstaying,
               (v.status = 'expected' AND v.expected_at < ((NOW() AT TIME ZONE 'UTC') - (15) * INTERVAL '1 minute')) AS Late
        FROM visitors v
        JOIN buildings b ON b.id = v.building_id
        LEFT JOIN users hu ON hu.id = v.host_user_id
        LEFT JOIN customers hc ON hc.id = v.host_customer_id
        """;

    private sealed class Day
    {
        public DateTime Date { get; init; }
        public DateTime StartUtc { get; init; }
        public DateTime EndUtc { get; init; }
    }

    private async Task<(TimeZoneInfo Zone, Day Today)> TodayAsync(Guid orgId, CancellationToken ct)
    {
        var zoneId = await factory.ScalarAsync<string>("SELECT timezone FROM organizations WHERE id = @Id", new { Id = orgId }, ct);
        var zone = Jobs.Zones.Find(zoneId);
        var date = Jobs.Zones.Today(zoneId, DateTime.UtcNow);
        return (zone, DayOf(zone, date));
    }

    private static Day DayOf(TimeZoneInfo zone, DateTime date) => new()
    {
        Date = date.Date,
        StartUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(date.Date, DateTimeKind.Unspecified), zone),
        EndUtc = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(date.Date.AddDays(1), DateTimeKind.Unspecified), zone)
    };

    private static string Scope(VisitorScope scope, DynamicParameters p)
    {
        if (scope.Rule == "all") return string.Empty;
        p.Add("ScopeUser", scope.UserId);
        return " AND (v.host_user_id = @ScopeUser OR v.created_by = @ScopeUser)";
    }

    public async Task<PagedResult<VisitorListItem>> ListAsync(Guid orgId, VisitorQuery query, VisitorScope scope, CancellationToken ct = default)
    {
        var (zone, today) = await TodayAsync(orgId, ct);
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("DayStart", today.StartUtc);
        p.Add("DayEnd", today.EndUtc);
        var where = new StringBuilder(" WHERE v.org_id = @OrgId AND v.deleted_at IS NULL");
        var view = (query.View ?? "today").Trim().ToLowerInvariant();
        var order = "v.expected_at ASC";
        switch (view)
        {
            case "upcoming":
                where.Append(" AND v.status = 'expected' AND v.expected_at >= @DayEnd");
                break;
            case "onsite":
                where.Append(" AND v.status = 'checked_in'");
                order = "v.checked_in_at ASC";
                break;
            case "history":
                order = "v.expected_at DESC";
                if (query.From.HasValue) { where.Append(" AND v.expected_at >= @From"); p.Add("From", DayOf(zone, query.From.Value).StartUtc); }
                if (query.To.HasValue) { where.Append(" AND v.expected_at < @To"); p.Add("To", DayOf(zone, query.To.Value).EndUtc); }
                break;
            default:
                // Today: everyone expected today, plus anyone still on site from an earlier day.
                where.Append(" AND ((v.expected_at >= @DayStart AND v.expected_at < @DayEnd) OR v.status = 'checked_in')");
                break;
        }
        if (query.BuildingId.HasValue) { where.Append(" AND v.building_id = @BuildingId"); p.Add("BuildingId", query.BuildingId); }
        if (!string.IsNullOrWhiteSpace(query.Status) && Statuses.Contains(query.Status.Trim()))
        {
            where.Append(" AND v.status = @Status");
            p.Add("Status", query.Status.Trim());
        }
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append(" AND (v.full_name ILIKE @Search OR v.company_name ILIKE @Search OR v.phone ILIKE @Search OR v.visitor_no ILIKE @Search OR v.vehicle_no ILIKE @Search)");
            p.Add("Search", "%" + query.Search.Trim() + "%");
        }
        where.Append(Scope(scope, p));

        var size = Math.Clamp(query.PageSize, 5, 200);
        var page = Math.Max(1, query.Page);
        p.Add("Limit", size);
        p.Add("Offset", (page - 1) * size);
        var total = await factory.ScalarAsync<int>($"SELECT COUNT(1) FROM visitors v{where}", p, ct);
        var items = await factory.QueryAsync<VisitorListItem>($"{Select}{where} ORDER BY {order} LIMIT @Limit OFFSET @Offset", p, ct);
        foreach (var item in items) item.Actions = ActionsFor(item.Status);
        return new PagedResult<VisitorListItem> { Items = items, Total = total, Page = page, PageSize = size };
    }

    public async Task<VisitorKpis> KpisAsync(Guid orgId, Guid? buildingId, VisitorScope scope, CancellationToken ct = default)
    {
        var (_, today) = await TodayAsync(orgId, ct);
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("DayStart", today.StartUtc);
        p.Add("DayEnd", today.EndUtc);
        p.Add("WeekStart", today.StartUtc.AddDays(-6));
        var where = " WHERE v.org_id = @OrgId AND v.deleted_at IS NULL";
        if (buildingId.HasValue) { where += " AND v.building_id = @BuildingId"; p.Add("BuildingId", buildingId); }
        where += Scope(scope, p);
        return await factory.QuerySingleAsync<VisitorKpis>($"""
            SELECT COALESCE(SUM((v.status = 'expected' AND v.expected_at >= @DayStart AND v.expected_at < @DayEnd)::int), 0) AS ExpectedToday,
                   COALESCE(SUM((v.status = 'checked_in')::int), 0) AS OnSite,
                   COALESCE(SUM((v.status = 'checked_out' AND v.checked_out_at >= @DayStart AND v.checked_out_at < @DayEnd)::int), 0) AS CheckedOutToday,
                   COALESCE(SUM((v.status = 'checked_in' AND v.expected_until IS NOT NULL AND v.expected_until < (NOW() AT TIME ZONE 'UTC'))::int), 0) AS Overstaying,
                   COALESCE(SUM((v.status = 'no_show' AND v.expected_at >= @WeekStart)::int), 0) AS NoShowsThisWeek
            FROM visitors v{where}
            """, p, ct) ?? new VisitorKpis();
    }

    public async Task<VisitorListItem?> GetAsync(Guid orgId, Guid id, VisitorScope scope, CancellationToken ct = default)
    {
        var p = new DynamicParameters();
        p.Add("OrgId", orgId);
        p.Add("Id", id);
        var item = await factory.QuerySingleAsync<VisitorListItem>(
            $"{Select} WHERE v.org_id = @OrgId AND v.id = @Id AND v.deleted_at IS NULL{Scope(scope, p)}", p, ct);
        if (item is not null) item.Actions = ActionsFor(item.Status);
        return item;
    }

    public async Task<VisitorOptions> OptionsAsync(Guid orgId, CancellationToken ct = default) => new()
    {
        Buildings = await factory.QueryAsync<OptionItem>(
            "SELECT id AS Id, name AS Name FROM buildings WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name", new { OrgId = orgId }, ct),
        Hosts = await factory.QueryAsync<OptionItem>(
            "SELECT id AS Id, full_name AS Name, email AS Detail FROM users WHERE org_id = @OrgId AND status = 'active' AND deleted_at IS NULL ORDER BY full_name",
            new { OrgId = orgId }, ct),
        Companies = await factory.QueryAsync<OptionItem>(
            "SELECT id AS Id, name AS Name FROM customers WHERE org_id = @OrgId AND deleted_at IS NULL ORDER BY name LIMIT 500", new { OrgId = orgId }, ct)
    };

    public async Task<ServiceResult<VisitorListItem>> CreateAsync(Guid orgId, Guid userId, VisitorRequest r, VisitorScope scope,
        bool canCheckIn, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        // An "own" user hosts the guest themselves unless they named another host.
        if (scope.Rule != "all" && r.HostUserId is null && r.HostCustomerId is null) r.HostUserId = userId;
        var name = r.FullName?.Trim();
        if (string.IsNullOrEmpty(name)) errors["FullName"] = "Enter the visitor's name.";
        else if (name.Length > 160) errors["FullName"] = "At most 160 characters.";
        if (r.BuildingId is null) errors["BuildingId"] = "Choose the building they are visiting.";
        var purpose = string.IsNullOrWhiteSpace(r.Purpose) ? "meeting" : r.Purpose.Trim().ToLowerInvariant();
        if (!Purposes.Contains(purpose)) errors["Purpose"] = "Choose a purpose from the list.";
        var email = r.Email?.Trim();
        if (!string.IsNullOrEmpty(email) && !IsEmail(email)) errors["Email"] = "Enter a valid email address.";
        var phone = r.Phone?.Trim();
        if (!string.IsNullOrEmpty(phone) && !IsPhone(phone)) errors["Phone"] = "Enter a valid phone number.";
        if (r.HostUserId is null && r.HostCustomerId is null && string.IsNullOrWhiteSpace(r.HostName))
            errors["HostUserId"] = "Choose who they are visiting.";
        if (r.SendPass && string.IsNullOrEmpty(email)) errors["Email"] = "Add the visitor's email to send them a pass.";

        var now = DateTime.UtcNow;
        var walkIn = r.CheckInNow || r.ExpectedAt is null;
        var expectedAt = walkIn ? now : DateTime.SpecifyKind(r.ExpectedAt!.Value, DateTimeKind.Utc);
        var until = r.ExpectedUntil.HasValue ? DateTime.SpecifyKind(r.ExpectedUntil.Value, DateTimeKind.Utc) : (DateTime?)null;
        if (!walkIn && expectedAt < now.AddMinutes(-30)) errors["ExpectedAt"] = "The visit cannot start in the past.";
        if (!walkIn && expectedAt > now.AddDays(180)) errors["ExpectedAt"] = "Register visits at most 180 days ahead.";
        if (until.HasValue && until <= expectedAt) errors["ExpectedUntil"] = "The visit must end after it starts.";
        if (r.CheckInNow && !canCheckIn) errors["CheckInNow"] = "Only the front desk can check visitors in.";
        if (errors.Count > 0) return ServiceResult<VisitorListItem>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        var refs = await factory.QuerySingleAsync<RefCheck>("""
            SELECT (SELECT COUNT(1) FROM buildings WHERE id = @BuildingId AND org_id = @OrgId AND deleted_at IS NULL) AS Building,
                   (SELECT COUNT(1) FROM users WHERE id = @HostUserId AND org_id = @OrgId AND deleted_at IS NULL) AS HostUser,
                   (SELECT COUNT(1) FROM customers WHERE id = @HostCustomerId AND org_id = @OrgId AND deleted_at IS NULL) AS HostCustomer
            """, new { OrgId = orgId, r.BuildingId, r.HostUserId, r.HostCustomerId }, ct) ?? new RefCheck();
        if (refs.Building == 0) errors["BuildingId"] = "That building does not exist.";
        if (r.HostUserId.HasValue && refs.HostUser == 0) errors["HostUserId"] = "That person is not in your organisation.";
        if (r.HostCustomerId.HasValue && refs.HostCustomer == 0) errors["HostCustomerId"] = "That company is not one of your tenants.";
        if (errors.Count > 0) return ServiceResult<VisitorListItem>.Fail("validation_failed", "Check the highlighted fields.", 400, errors);

        var id = Guid.NewGuid();
        var number = await numbering.NextAsync(orgId, "visitors", "visitor_no", "VIS", 5, false, ct);
        await factory.ExecuteAsync("""
            INSERT INTO visitors (id, org_id, visitor_no, building_id, full_name, phone, email, company_name, purpose,
                                  host_user_id, host_customer_id, host_name, expected_at, expected_until, status, vehicle_no, notes,
                                  badge_token, checked_in_at, checked_in_by, created_by)
            VALUES (@Id, @OrgId, @No, @BuildingId, @Name, @Phone, @Email, @Company, @Purpose,
                    @HostUserId, @HostCustomerId, @HostName, @ExpectedAt, @Until, @Status, @Vehicle, @Notes,
                    @Token, @CheckedInAt, @CheckedInBy, @UserId)
            """, new
        {
            Id = id, OrgId = orgId, No = number, r.BuildingId, Name = name, Phone = NullIfEmpty(phone), Email = NullIfEmpty(email),
            Company = NullIfEmpty(r.CompanyName?.Trim()), Purpose = purpose, r.HostUserId, r.HostCustomerId,
            HostName = NullIfEmpty(r.HostName?.Trim()), ExpectedAt = expectedAt, Until = until,
            Status = r.CheckInNow ? "checked_in" : "expected", Vehicle = NullIfEmpty(r.VehicleNo?.Trim().ToUpperInvariant()),
            Notes = NullIfEmpty(r.Notes?.Trim()), Token = RandomNumberGenerator.GetHexString(24, lowercase: true),
            CheckedInAt = r.CheckInNow ? now : (DateTime?)null, CheckedInBy = r.CheckInNow ? userId : (Guid?)null, UserId = userId
        }, ct);

        await audit.WriteAsync(orgId, userId, "visitors", r.CheckInNow ? "check_in" : "create", "visitors", id,
            r.CheckInNow ? $"{number} {name} walked in" : $"{number} {name} registered", ct: ct);
        var saved = (await GetAsync(orgId, id, new VisitorScope(userId, "all"), ct))!;
        if (r.CheckInNow) await TellHostAsync(orgId, saved, ct);
        else if (r.HostUserId.HasValue && r.HostUserId != userId)
            await notifications.NotifyAsync(orgId, r.HostUserId.Value, "operations", $"Visitor expected: {saved.FullName}",
                $"{saved.VisitorNo} at {saved.BuildingName}", "visitors", id, ct);
        if (r.SendPass) await SendPassAsync(orgId, saved, ct);
        return ServiceResult<VisitorListItem>.Success(saved);
    }

    private sealed class RefCheck
    {
        public int Building { get; set; }
        public int HostUser { get; set; }
        public int HostCustomer { get; set; }
    }

    private static string? NullIfEmpty(string? v) => string.IsNullOrEmpty(v) ? null : v;

    private static readonly Regex EmailPattern = new(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", RegexOptions.Compiled);
    private static bool IsEmail(string v) => v.Length <= 190 && EmailPattern.IsMatch(v);
    /// <summary>7–15 digits, with an optional + and spaces or dashes.</summary>
    private static bool IsPhone(string v)
    {
        var digits = v.Count(char.IsDigit);
        return digits is >= 7 and <= 15 && v.All(c => char.IsDigit(c) || c is '+' or ' ' or '-' or '(' or ')');
    }

    public async Task<ServiceResult<VisitorListItem>> ActAsync(Guid orgId, Guid id, string action, VisitorActionRequest request,
        Guid userId, VisitorScope scope, CancellationToken ct = default)
    {
        var visitor = await GetAsync(orgId, id, scope, ct);
        if (visitor is null) return ServiceResult<VisitorListItem>.Fail("not_found", "Visitor not found.", 404);
        action = action.Trim().ToLowerInvariant();
        if (!visitor.Actions.Contains(action))
            return ServiceResult<VisitorListItem>.Fail("invalid_state",
                $"{visitor.FullName} is {visitor.Status.Replace('_', ' ')}, so you cannot {action.Replace('_', ' ')} now.", 409);

        var reason = request.Reason?.Trim();
        int changed;
        switch (action)
        {
            case "check_in":
                changed = await factory.ExecuteAsync("""
                    UPDATE visitors SET status = 'checked_in', checked_in_at = (NOW() AT TIME ZONE 'UTC'), checked_in_by = @UserId
                    WHERE id = @Id AND org_id = @OrgId AND status IN ('expected','no_show')
                    """, new { Id = id, OrgId = orgId, UserId = userId }, ct);
                break;
            case "check_out":
                changed = await factory.ExecuteAsync("""
                    UPDATE visitors SET status = 'checked_out', checked_out_at = (NOW() AT TIME ZONE 'UTC'), checked_out_by = @UserId
                    WHERE id = @Id AND org_id = @OrgId AND status = 'checked_in'
                    """, new { Id = id, OrgId = orgId, UserId = userId }, ct);
                break;
            default:
                if (string.IsNullOrEmpty(reason))
                    return ServiceResult<VisitorListItem>.Fail("validation_failed", "Say why the visit is cancelled.", 400,
                        new Dictionary<string, string> { ["Reason"] = "Enter a reason." });
                changed = await factory.ExecuteAsync("""
                    UPDATE visitors SET status = 'cancelled', cancel_reason = @Reason
                    WHERE id = @Id AND org_id = @OrgId AND status = 'expected'
                    """, new { Id = id, OrgId = orgId, Reason = reason.Length > 300 ? reason[..300] : reason }, ct);
                break;
        }
        // Someone else changed it a moment ago.
        if (changed == 0) return ServiceResult<VisitorListItem>.Fail("invalid_state", "This visit was just updated by someone else. Refresh and try again.", 409);

        await audit.WriteAsync(orgId, userId, "visitors", action, "visitors", id, $"{visitor.VisitorNo} {visitor.FullName}: {action.Replace('_', ' ')}", ct: ct);
        var updated = (await GetAsync(orgId, id, new VisitorScope(userId, "all"), ct))!;
        if (action == "check_in") await TellHostAsync(orgId, updated, ct);
        return ServiceResult<VisitorListItem>.Success(updated);
    }

    private async Task TellHostAsync(Guid orgId, VisitorListItem v, CancellationToken ct)
    {
        if (v.HostUserId is null) return;
        await notifications.NotifyAsync(orgId, v.HostUserId.Value, "operations", $"{v.FullName} has arrived",
            $"{v.VisitorNo}{(string.IsNullOrEmpty(v.CompanyName) ? "" : " from " + v.CompanyName)} is at {v.BuildingName} reception.", "visitors", v.Id, ct);
    }

    private async Task SendPassAsync(Guid orgId, VisitorListItem v, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(v.Email)) return;
        var brand = await admin.EmailBrandAsync(orgId, ct);
        static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);
        var html = OrgAdminService.Frame(brand, $"""
            <h2 style="margin:0 0 8px">Your visitor pass</h2>
            <p>Hello {E(v.FullName)}, you are expected at <strong>{E(v.BuildingName)}</strong>{(string.IsNullOrEmpty(v.HostLabel) ? "" : " to meet " + E(v.HostLabel))}
               on <strong>{v.ExpectedAt:dd MMM yyyy, HH:mm} UTC</strong>.</p>
            <p>Show this pass at reception: <strong>{E(v.VisitorNo)}</strong>. Open it on your phone: /visit/{E(v.BadgeToken)}</p>
            """);
        await mail.SendAsync(v.Email, $"Visitor pass {v.VisitorNo}", html, ct);
    }

    /// <summary>The pass a visitor shows on their phone (no contact details).</summary>
    private sealed class PassRow
    {
        public Guid OrgId { get; set; }
        public Guid? LogoFileId { get; set; }
        public string? AccentColor { get; set; }
    }

    public async Task<VisitorPass?> PassAsync(string token, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(token) || token.Length != 24 || !token.All(Uri.IsHexDigit)) return null;
        const string sql = """
            SELECT v.id AS Id, v.visitor_no AS VisitorNo, v.full_name AS FullName, v.company_name AS CompanyName,
                   TRIM(BOTH ' · ' FROM CONCAT_WS(' · ', COALESCE(hu.full_name, v.host_name), hc.name)) AS HostLabel,
                   b.name AS BuildingName, COALESCE(NULLIF(ob.display_name, ''), o.name) AS OrgName, v.expected_at AS ExpectedAt,
                   v.expected_until AS ExpectedUntil, v.status AS Status, v.badge_token AS BadgeToken,
                   v.org_id AS OrgId, ob.logo_file_id AS LogoFileId, COALESCE(ob.accent_color, '#0e3aab') AS AccentColor
            FROM visitors v
            JOIN buildings b ON b.id = v.building_id
            JOIN organizations o ON o.id = v.org_id
            LEFT JOIN org_branding ob ON ob.org_id = v.org_id
            LEFT JOIN users hu ON hu.id = v.host_user_id
            LEFT JOIN customers hc ON hc.id = v.host_customer_id
            WHERE v.badge_token = @Token AND v.deleted_at IS NULL
            """;
        var args = new { Token = token.ToLowerInvariant() };
        var pass = await factory.QuerySingleAsync<VisitorPass>(sql, args, ct);
        if (pass is null) return null;
        var brand = await factory.QuerySingleAsync<PassRow>(sql, args, ct);
        pass.AccentColor = brand?.AccentColor ?? "#0e3aab";
        if (brand?.LogoFileId is Guid logo) pass.LogoUrl = files.SignedUrl(brand.OrgId, logo);
        return pass;
    }

    public async Task<byte[]> ExportAsync(Guid orgId, VisitorQuery query, VisitorScope scope, CancellationToken ct = default)
    {
        query.Page = 1;
        query.PageSize = 200;
        var rows = new List<VisitorListItem>();
        while (true)
        {
            var page = await ListAsync(orgId, query, scope, ct);
            rows.AddRange(page.Items);
            if (rows.Count >= page.Total || page.Items.Count == 0 || rows.Count >= 20000) break;
            query.Page++;
        }
        string Time(DateTime? t) => t.HasValue ? t.Value.ToString("dd MMM yyyy HH:mm", CultureInfo.InvariantCulture) + " UTC" : "";
        string[] headers = ["Visitor no", "Name", "Company", "Phone", "Purpose", "Host", "Building", "Expected", "Checked in", "Checked out", "Status", "Vehicle"];
        return CsvExport.Build(headers, rows.Select(v => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
        {
            ["Visitor no"] = v.VisitorNo, ["Name"] = v.FullName, ["Company"] = v.CompanyName, ["Phone"] = v.Phone,
            ["Purpose"] = v.Purpose, ["Host"] = v.HostLabel, ["Building"] = v.BuildingName, ["Expected"] = Time(v.ExpectedAt),
            ["Checked in"] = Time(v.CheckedInAt), ["Checked out"] = Time(v.CheckedOutAt), ["Status"] = v.Status.Replace('_', ' '),
            ["Vehicle"] = v.VehicleNo
        }));
    }
}

/// <summary>Row scope for visitors: all, or own (guests I host or registered).</summary>
public sealed record VisitorScope(Guid UserId, string Rule);
