using Facilio.Model.Entities;

namespace Facilio.DAL;

/// <summary>Public website storage: pages, settings documents and form submissions (V014).</summary>
public sealed class SiteRepository(DbConnectionFactory factory)
{
    private const string PageColumns = """
        id, path, title, description, template, show_announcement, show_header, layout_class,
        head_json, body_html, status, seed_hash, version, created_at, updated_at, updated_by
        """;

    // ── Pages ─────────────────────────────────────────────────────────────

    public Task<SitePageRecord?> PageByPathAsync(string path, CancellationToken ct = default) =>
        factory.QuerySingleAsync<SitePageRecord>(
            $"SELECT {PageColumns} FROM site_pages WHERE path = @Path LIMIT 1", new { Path = path }, ct);

    public Task<SitePageRecord?> PageAsync(Guid id, CancellationToken ct = default) =>
        factory.QuerySingleAsync<SitePageRecord>(
            $"SELECT {PageColumns} FROM site_pages WHERE id = @Id LIMIT 1", new { Id = id }, ct);

    /// <summary>Every page without its body, for lists and the seeder.</summary>
    public Task<IReadOnlyList<SitePageRecord>> PageIndexAsync(CancellationToken ct = default) =>
        factory.QueryAsync<SitePageRecord>("""
            SELECT id, path, title, description, template, show_announcement, show_header, layout_class,
                   '{}' AS head_json, '' AS body_html, status, seed_hash, version, created_at, updated_at,
                   updated_by
            FROM site_pages
            ORDER BY path
            """, ct: ct);

    public Task InsertPageAsync(SitePageRecord page, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO site_pages
              (id, path, title, description, template, show_announcement, show_header, layout_class,
               head_json, body_html, status, seed_hash, version, created_at, updated_at, updated_by)
            VALUES
              (@Id, @Path, @Title, @Description, @Template, @ShowAnnouncement, @ShowHeader, @LayoutClass,
               @HeadJson, @BodyHtml, @Status, @SeedHash, @Version, (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'),
               @UpdatedBy)
            """, page, ct);

    /// <summary>Replaces a page's content when the stored version still matches.</summary>
    public Task<int> UpdatePageAsync(SitePageRecord page, int expectedVersion, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            UPDATE site_pages
            SET title = @Title, description = @Description, template = @Template,
                show_announcement = @ShowAnnouncement, show_header = @ShowHeader,
                layout_class = @LayoutClass, head_json = @HeadJson, body_html = @BodyHtml,
                status = @Status, seed_hash = @SeedHash, version = version + 1,
                updated_at = (NOW() AT TIME ZONE 'UTC'), updated_by = @UpdatedBy
            WHERE id = @Id AND version = @ExpectedVersion
            """,
            new
            {
                page.Id, page.Title, page.Description, page.Template, page.ShowAnnouncement,
                page.ShowHeader, page.LayoutClass, page.HeadJson, page.BodyHtml, page.Status,
                page.SeedHash, page.UpdatedBy, ExpectedVersion = expectedVersion
            }, ct);

    // ── Settings documents ──────────────────────────────────────────────────

    public Task<SiteSettingRecord?> SettingAsync(string key, CancellationToken ct = default) =>
        factory.QuerySingleAsync<SiteSettingRecord>(
            "SELECT setting_key, value_json, seed_hash, updated_at, updated_by FROM site_settings WHERE setting_key = @Key",
            new { Key = key }, ct);

    public Task<int> UpsertSettingAsync(string key, string valueJson, string? seedHash, Guid? updatedBy,
        CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO site_settings (setting_key, value_json, seed_hash, updated_at, updated_by)
            VALUES (@Key, @Value, @SeedHash, (NOW() AT TIME ZONE 'UTC'), @UpdatedBy)
            ON CONFLICT (setting_key) DO UPDATE SET
              value_json = EXCLUDED.value_json, seed_hash = EXCLUDED.seed_hash,
              updated_at = (NOW() AT TIME ZONE 'UTC'), updated_by = EXCLUDED.updated_by
            """, new { Key = key, Value = valueJson, SeedHash = seedHash, UpdatedBy = updatedBy }, ct);

    // ── Submissions ─────────────────────────────────────────────────────────

    public Task InsertSubmissionAsync(SiteSubmission submission, CancellationToken ct = default) =>
        factory.ExecuteAsync("""
            INSERT INTO site_submissions
              (id, kind, form_id, page_path, first_name, last_name, email, phone, company, source,
               message, fields_json, demo_request_id, status, ip_hash, user_agent, created_at)
            VALUES
              (@Id, @Kind, @FormId, @PagePath, @FirstName, @LastName, @Email, @Phone, @Company, @Source,
               @Message, @FieldsJson, @DemoRequestId, @Status, @IpHash, @UserAgent, @CreatedAt)
            """, submission, ct);

    public async Task<(IReadOnlyList<SiteSubmission> Items, int Total)> SubmissionsAsync(string? kind,
        string? status, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        const string where = """
            WHERE (@Kind IS NULL OR kind = @Kind)
              AND (@Status IS NULL OR status = @Status)
              AND (@Search IS NULL OR email ILIKE @Search OR company ILIKE @Search
                   OR CONCAT(first_name, ' ', last_name) ILIKE @Search)
            """;
        var args = new
        {
            Kind = string.IsNullOrWhiteSpace(kind) ? null : kind,
            Status = string.IsNullOrWhiteSpace(status) ? null : status,
            Search = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%",
            Limit = pageSize,
            Offset = (page - 1) * pageSize
        };
        var items = await factory.QueryAsync<SiteSubmission>(
            $"SELECT * FROM site_submissions {where} ORDER BY created_at DESC LIMIT @Limit OFFSET @Offset",
            args, ct);
        var total = await factory.ScalarAsync<long>($"SELECT COUNT(*) FROM site_submissions {where}", args, ct);
        return (items, (int)total);
    }

    public Task<int> SetSubmissionStatusAsync(Guid id, string status, CancellationToken ct = default) =>
        factory.ExecuteAsync("UPDATE site_submissions SET status = @Status WHERE id = @Id",
            new { Id = id, Status = status }, ct);

    /// <summary>Submissions from one address in the last window; a second line behind the rate limiter.</summary>
    public async Task<int> RecentSubmissionsAsync(string ipHash, TimeSpan window, CancellationToken ct = default) =>
        (int)await factory.ScalarAsync<long>(
            "SELECT COUNT(*) FROM site_submissions WHERE ip_hash = @IpHash AND created_at > @Since",
            new { IpHash = ipHash, Since = DateTime.UtcNow - window }, ct);
}
