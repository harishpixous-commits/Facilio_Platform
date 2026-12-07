using System.Text.Json;
using Dapper;
using Facilio.DAL;
using Facilio.Model.Common;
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
    CrudRepository<NotificationSetting> settings)
{
    public async Task NotifyAsync(Guid orgId, Guid userId, string category, string title, string? body,
        string? entityType = null, Guid? entityId = null, CancellationToken ct = default)
    {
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
    }

    /// <summary>Notifies every active user of the organisation in one insert.</summary>
    public async Task NotifyOrganisationAsync(Guid orgId, string category, string title, string? body,
        string? entityType = null, Guid? entityId = null, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO notifications (id, org_id, user_id, category, title, body, entity_type, entity_id, created_at)
            SELECT UUID(), @OrgId, u.id, @Category, @Title, @Body, @EntityType, @EntityId, UTC_TIMESTAMP(6)
            FROM users u
            WHERE u.org_id = @OrgId AND u.status = 'active' AND u.deleted_at IS NULL
            """;
        await factory.ExecuteAsync(sql, new
        {
            OrgId = orgId, Category = category, Title = title, Body = body,
            EntityType = entityType, EntityId = entityId
        }, ct);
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
}

/// <summary>
/// Human-readable document numbers (INV-2091, QR-2026-0233, PAY-10284...).
/// Numbers are per organisation, as doc 04 section 1 requires.
/// </summary>
public sealed class NumberingService(MySqlConnectionFactory factory)
{
    public async Task<string> NextAsync(Guid orgId, string table, string column, string prefix, int pad,
        bool yearly, CancellationToken ct = default)
    {
        if (!table.All(c => char.IsLetterOrDigit(c) || c == '_') ||
            !column.All(c => char.IsLetterOrDigit(c) || c == '_'))
            throw new ArgumentException("Unsafe identifier");

        var year = yearly ? DateTime.UtcNow.Year.ToString() : null;
        var scopeKey = yearly ? $"{table}:{column}:{prefix}:{year}" : $"{table}:{column}:{prefix}";
        var scope = yearly ? $"{prefix}-{year}-" : $"{prefix}-";

        // Seed from existing max so a freshly created sequence doesn't collide with
        // numbers already issued before this migration (one-time, best effort).
        var seedSql = $"""
            SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX({column}, '-', -1) AS UNSIGNED)), 0)
            FROM {table}
            WHERE org_id = @OrgId AND {column} LIKE @Pattern
            """;
        long seed;
        try { seed = await factory.ScalarAsync<long>(seedSql, new { OrgId = orgId, Pattern = scope + "%" }, ct); }
        catch { seed = 0; }
        seed += 1;

        await using var conn = await factory.OpenAsync(ct);
        const string upsert = """
            INSERT INTO numbering_sequences (org_id, scope, last_value)
            VALUES (@OrgId, @Scope, @Seed)
            ON DUPLICATE KEY UPDATE last_value = LAST_INSERT_ID(last_value + 1)
            """;
        await conn.ExecuteAsync(new Dapper.CommandDefinition(upsert,
            new { OrgId = orgId, Scope = scopeKey, Seed = seed }, cancellationToken: ct));
        var next = await conn.ExecuteScalarAsync<long>(
            new Dapper.CommandDefinition("SELECT LAST_INSERT_ID()", cancellationToken: ct));
        // If the row pre-existed, LAST_INSERT_ID() is 0 after a plain update without LAST_INSERT_ID expr;
        // the upsert above sets it via LAST_INSERT_ID(last_value+1), so it is populated.
        if (next == 0)
        {
            // Fallback: read the stored value.
            next = await conn.ExecuteScalarAsync<long>(
                new Dapper.CommandDefinition("SELECT last_value FROM numbering_sequences WHERE org_id=@OrgId AND scope=@Scope",
                    new { OrgId = orgId, Scope = scopeKey }, cancellationToken: ct));
        }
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
