using System.Text.Json;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Formatting;

namespace Facilio.BAL.Services;

/// <summary>Append-only audit trail (doc 05 section 7).</summary>
public sealed class AuditService(MySqlConnectionFactory factory)
{
    private static readonly JsonSerializerOptions Json = new() { WriteIndented = false };

    public async Task WriteAsync(Guid orgId, Guid? userId, string module, string action, string entityType,
        Guid? entityId, string summary, object? before = null, object? after = null, string? ip = null,
        CancellationToken ct = default)
    {
        var sql = """
            INSERT INTO audit_logs (id, org_id, user_id, module, action, entity_type, entity_id, summary,
                                    before_json, after_json, ip, occurred_at)
            VALUES (@Id, @OrgId, @UserId, @Module, @Action, @EntityType, @EntityId, @Summary,
                    @BeforeJson, @AfterJson, @Ip, @OccurredAt)
            """;
        await factory.ExecuteAsync(sql, new
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            UserId = userId,
            Module = module,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary.Length > 400 ? summary[..400] : summary,
            BeforeJson = before is null ? null : JsonSerializer.Serialize(before, Json),
            AfterJson = after is null ? null : JsonSerializer.Serialize(after, Json),
            Ip = ip,
            OccurredAt = DateTime.UtcNow
        }, ct);
    }

    public Task<PagedResult<AuditLog>> ListAsync(Guid orgId, ListQuery query, CancellationToken ct = default) =>
        new CrudRepository<AuditLog>(factory).ListAsync(orgId, query, ct: ct);
}

/// <summary>In-app notifications plus the channel preferences behind them.</summary>
public sealed class NotificationService(
    MySqlConnectionFactory factory,
    CrudRepository<Notification> notifications,
    CrudRepository<NotificationSetting> settings,
    CrudRepository<NotificationPreference> preferences,
    IRealtimePush push)
{
    /// <summary>The categories a user can switch channels on (V007 check values).</summary>
    public static readonly string[] Categories =
        ["payments", "maintenance", "leads", "quotations", "operations", "documents", "companies"];

    public async Task NotifyAsync(Guid orgId, Guid userId, string category, string title, string? body,
        string? entityType = null, Guid? entityId = null, CancellationToken ct = default)
    {
        // A user who switched in-app alerts off for a category gets no inbox row.
        var inApp = await factory.ScalarAsync<long?>("""
            SELECT in_app FROM notification_preferences
            WHERE org_id = @OrgId AND user_id = @UserId AND category = @Category LIMIT 1
            """, new { OrgId = orgId, UserId = userId, Category = category }, ct);
        if (inApp == 0) return;

        await notifications.InsertAsync(new Notification
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            UserId = userId,
            Category = category,
            Title = title,
            Body = body,
            EntityType = entityType,
            EntityId = entityId
        }, ct);

        await push.NotifyUserAsync(userId, title, body, ct);
    }

    /// <summary>Notifies every active user of the organisation in one insert.</summary>
    /// <summary>
    /// Who may hear about each category: only people who can open that module (B-044).
    /// Before this, every user got every organisation alert, so a technician was told
    /// about invoices, payments and quotation values.
    /// </summary>
    private static readonly Dictionary<string, string[]> CategoryPermissions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["payments"] = ["billing.view", "payments.view"],
        ["quotations"] = ["quotations.view"],
        ["leads"] = ["leads.view"],
        ["companies"] = ["companies.view"],
        ["maintenance"] = ["maintenance.view"],
        ["documents"] = ["buildings.view"],
        ["operations"] = ["assets.view", "maintenance.view"]
    };

    public async Task NotifyOrganisationAsync(Guid orgId, string category, string title, string? body,
        string? entityType = null, Guid? entityId = null, CancellationToken ct = default)
    {
        var keys = CategoryPermissions.TryGetValue(category, out var k) ? k : ["dashboard.view"];
        const string sql = """
            INSERT INTO notifications (id, org_id, user_id, category, title, body, entity_type, entity_id, created_at)
            SELECT UUID(), @OrgId, u.id, @Category, @Title, @Body, @EntityType, @EntityId, UTC_TIMESTAMP(6)
            FROM users u
            LEFT JOIN notification_preferences p
              ON p.org_id = @OrgId AND p.user_id = u.id AND p.category = @Category
            WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL
              AND (p.in_app IS NULL OR p.in_app = 1)
              AND EXISTS (SELECT 1 FROM user_building_roles ubr
                          JOIN role_permissions rp ON rp.role_id = ubr.role_id
                          JOIN permissions pm ON pm.id = rp.permission_id
                          WHERE ubr.org_id = @OrgId AND ubr.user_id = u.id AND pm.perm_key IN @Keys)
            """;
        await factory.ExecuteAsync(sql, new
        {
            OrgId = orgId, Category = category, Title = title, Body = body,
            EntityType = entityType, EntityId = entityId, Keys = keys
        }, ct);

        await push.NotifyOrgAsync(orgId, title, body, entityType, entityId, ct);
    }

    public async Task<PagedResult<Notification>> ListAsync(Guid orgId, Guid userId, ListQuery query,
        CancellationToken ct = default)
    {
        var paged = await notifications.ListAsync(orgId, query, "user_id = @UserId", new { UserId = userId }, ct);
        return paged;
    }

    public async Task<int> MarkReadAsync(Guid orgId, Guid userId, IEnumerable<Guid> ids, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE notifications SET read_at = UTC_TIMESTAMP(6)
            WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
              AND id IN @Ids
            """;
        return await factory.ExecuteAsync(sql, new { OrgId = orgId, UserId = userId, Ids = ids.ToArray() }, ct);
    }

    public async Task<int> MarkAllReadAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE notifications SET read_at = UTC_TIMESTAMP(6)
            WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
            """;
        return await factory.ExecuteAsync(sql, new { OrgId = orgId, UserId = userId }, ct);
    }

    public async Task<NotificationSetting> GetSettingAsync(Guid orgId, Guid userId, CancellationToken ct = default)
    {
        var existing = (await settings.ListAsync(orgId, new ListQuery { PageSize = 5 }, "user_id = @UserId",
            new { UserId = userId }, ct)).Items.FirstOrDefault();
        if (existing is not null) return existing;

        var created = await settings.InsertAsync(new NotificationSetting
        {
            Id = Guid.NewGuid(), OrgId = orgId, UserId = userId, Digest = "realtime"
        }, ct);
        return created;
    }

    public async Task<ServiceResult<NotificationSetting>> SetDigestAsync(Guid orgId, Guid userId, string? digest,
        CancellationToken ct = default)
    {
        var value = (digest ?? string.Empty).Trim().ToLowerInvariant();
        if (value is not ("realtime" or "daily" or "weekly"))
            return ServiceResult<NotificationSetting>.Fail("validation",
                "Choose real-time, daily or weekly.", 400,
                new Dictionary<string, string> { ["Digest"] = "Choose real-time, daily or weekly." });

        var setting = await GetSettingAsync(orgId, userId, ct);
        setting.Digest = value;
        return ServiceResult<NotificationSetting>.Success(await settings.UpdateAsync(setting, ct) ?? setting);
    }

    public async Task<int> UnreadCountAsync(Guid orgId, Guid userId, CancellationToken ct = default) =>
        await factory.ScalarAsync<int>("""
            SELECT COUNT(1) FROM notifications
            WHERE org_id = @OrgId AND user_id = @UserId AND read_at IS NULL
            """, new { OrgId = orgId, UserId = userId }, ct);

    /// <summary>Every category with the user's channels; defaults when nothing is stored yet.</summary>
    public async Task<IReadOnlyList<NotificationPreference>> PreferencesAsync(Guid orgId, Guid userId,
        CancellationToken ct = default)
    {
        var stored = (await preferences.ListAsync(orgId, new ListQuery { PageSize = 50 }, "user_id = @UserId",
            new { UserId = userId }, ct)).Items;
        var byCategory = stored.ToDictionary(p => p.Category, StringComparer.OrdinalIgnoreCase);

        return Categories.Select(category => byCategory.TryGetValue(category, out var row)
            ? row
            : new NotificationPreference
            {
                OrgId = orgId, UserId = userId, Category = category,
                Email = true, Sms = false, Push = true, InApp = true
            }).ToList();
    }

    public async Task<ServiceResult<IReadOnlyList<NotificationPreference>>> SavePreferencesAsync(Guid orgId,
        Guid userId, IEnumerable<NotificationPreferenceRequest> items, CancellationToken ct = default)
    {
        const string upsert = """
            INSERT INTO notification_preferences (id, org_id, user_id, category, email, sms, push, in_app)
            VALUES (UUID(), @OrgId, @UserId, @Category, @Email, @Sms, @Push, @InApp)
            ON DUPLICATE KEY UPDATE email = VALUES(email), sms = VALUES(sms), push = VALUES(push),
              in_app = VALUES(in_app), updated_at = UTC_TIMESTAMP(6)
            """;

        foreach (var item in items)
        {
            var category = (item.Category ?? string.Empty).Trim().ToLowerInvariant();
            if (!Categories.Contains(category))
                return ServiceResult<IReadOnlyList<NotificationPreference>>.Fail("validation",
                    $"Unknown notification category '{item.Category}'.");

            await factory.ExecuteAsync(upsert, new
            {
                OrgId = orgId, UserId = userId, Category = category,
                Email = item.Email, Sms = item.Sms, Push = item.Push, InApp = item.InApp
            }, ct);
        }

        return ServiceResult<IReadOnlyList<NotificationPreference>>.Success(
            await PreferencesAsync(orgId, userId, ct));
    }
}

/// <summary>
/// Human-readable document numbers (INV-2091, QR-2026-0233, PAY-10284...).
/// Numbers are per organisation, as doc 04 section 1 requires.
/// </summary>
public sealed class NumberingService(MySqlConnectionFactory factory)
{
    private sealed class NumberFormat
    {
        public string Prefix { get; set; } = string.Empty;
        public int Pad { get; set; }
        public bool Yearly { get; set; }
    }

    public async Task<string> NextAsync(Guid orgId, string table, string column, string prefix, int pad,
        bool yearly, CancellationToken ct = default)
    {
        if (!table.All(c => char.IsLetterOrDigit(c) || c == '_') ||
            !column.All(c => char.IsLetterOrDigit(c) || c == '_'))
            throw new ArgumentException("Unsafe identifier");

        // The organisation's own format, set in Settings › Organisation (V053), wins over the default.
        var format = await factory.QuerySingleAsync<NumberFormat>(
            "SELECT prefix AS Prefix, pad AS Pad, yearly AS Yearly FROM numbering_formats WHERE org_id = @OrgId AND doc_type = @DocType",
            new { OrgId = orgId, DocType = $"{table}.{column}" }, ct);
        if (format is not null)
        {
            prefix = format.Prefix;
            pad = format.Pad;
            yearly = format.Yearly;
        }

        var year = yearly ? DateTime.UtcNow.Year.ToString() : null;
        var scopeKey = yearly ? $"{table}:{column}:{prefix}:{year}" : $"{table}:{column}:{prefix}";
        var scope = yearly ? $"{prefix}-{year}-" : $"{prefix}-";

        // Highest number already issued for this scope (numbers created before
        // V020, or by imports). The sequence never hands out anything at or below it.
        var seedSql = $"""
            SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX({column}, '-', -1) AS UNSIGNED)), 0)
            FROM {table}
            WHERE org_id = @OrgId AND {column} LIKE @Pattern
            """;
        var seed = await factory.ScalarAsync<long>(seedSql, new { OrgId = orgId, Pattern = scope + "%" }, ct) + 1;

        // One statement, atomic under concurrency: both the insert and the update
        // set LAST_INSERT_ID on this connection, so the value read back is ours.
        await using var conn = await factory.OpenAsync(ct);
        const string upsert = """
            INSERT INTO numbering_sequences (org_id, scope, current_value)
            VALUES (@OrgId, @Scope, LAST_INSERT_ID(@Seed))
            ON DUPLICATE KEY UPDATE current_value = LAST_INSERT_ID(GREATEST(current_value + 1, @Seed))
            """;
        await conn.ExecuteAsync(new CommandDefinition(upsert, new { OrgId = orgId, Scope = scopeKey, Seed = seed }, cancellationToken: ct));
        var next = await conn.ExecuteScalarAsync<long>(new CommandDefinition("SELECT LAST_INSERT_ID()", cancellationToken: ct));
        return scope + next.ToString().PadLeft(pad, '0');
    }

    public async Task<string> NextInvoiceNoAsync(Guid orgId, Guid buildingId, CancellationToken ct = default)
    {
        const string read = """
            SELECT invoice_prefix, next_invoice_no FROM billing_settings
            WHERE org_id = @OrgId AND building_id = @BuildingId LIMIT 1
            """;
        var setting = await factory.QuerySingleAsync<BillingSetting>(read, new { OrgId = orgId, BuildingId = buildingId }, ct);
        if (setting is null)
            return await NextAsync(orgId, "invoices", "invoice_no", "INV", 4, false, ct);

        await factory.ExecuteAsync(
            "UPDATE billing_settings SET next_invoice_no = next_invoice_no + 1 WHERE id = @Id",
            new { setting.Id }, ct);
        return $"{setting.InvoicePrefix}-{setting.NextInvoiceNo}";
    }

    public static string Stamp(string prefix) => $"{prefix}-{Formatters.FileStamp(DateTime.UtcNow)}";
}
