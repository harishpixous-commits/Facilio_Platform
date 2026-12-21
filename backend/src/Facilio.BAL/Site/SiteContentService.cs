using System.Data.Common;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Utils.Mail;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Facilio.Utils.Formatting;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Site;

/// <summary>
/// The public website: pages, header navigation, settings, forms and the
/// assistant. Reads come from MySQL and fall back to the seed files when the
/// database is not configured or not reachable, so the site stays up.
/// </summary>
public sealed class SiteContentService(
    MySqlConnectionFactory factory,
    SiteRepository repo,
    SiteSeedStore seeds,
    DemoService demo,
    IMemoryCache cache,
    SiteOptions options,
    IEmailSender emailSender,
    ILogger<SiteContentService> logger)
{
    public static readonly string[] Statuses = ["published", "draft", "archived"];
    public static readonly string[] SubmissionStatuses = ["new", "contacted", "closed", "spam"];

    private static readonly HashSet<string> Kinds = new(StringComparer.OrdinalIgnoreCase)
    {
        "demo", "pricing", "contact", "partner", "webinar", "newsletter", "roi", "event"
    };

    private const string ConfigCacheKey = "site:config";
    private const int MaxBodyLength = 4 * 1024 * 1024;

    private bool HasDatabase => !string.IsNullOrWhiteSpace(factory.Options.ConnectionString);
    private TimeSpan CacheFor => TimeSpan.FromSeconds(Math.Max(0, options.CacheSeconds));

    // ── Public reads ────────────────────────────────────────────────────────

    public async Task<SiteConfigDto> ConfigAsync(CancellationToken ct = default)
    {
        if (cache.TryGetValue(ConfigCacheKey, out SiteConfigDto? cached) && cached is not null) return cached;

        var config = new SiteConfigDto
        {
            Settings = seeds.Settings?.Value ?? new SiteSettings(),
            Navigation = seeds.Navigation?.Value ?? []
        };

        if (HasDatabase)
        {
            try
            {
                var settings = await repo.SettingAsync(SiteSeedStore.SettingsKey, ct);
                var navigation = await repo.SettingAsync(SiteSeedStore.NavigationKey, ct);
                if (settings is not null)
                    config.Settings = Deserialize<SiteSettings>(settings.ValueJson) ?? config.Settings;
                if (navigation is not null)
                    config.Navigation = Deserialize<List<SiteNavItem>>(navigation.ValueJson) ?? config.Navigation;
            }
            catch (DbException ex)
            {
                logger.LogWarning(ex, "Site config read failed; serving the seed copy.");
            }
        }

        Remember(ConfigCacheKey, config);
        return config;
    }

    /// <summary>A published page with replaced media applied, or null.</summary>
    public async Task<SitePageDocument?> PublishedPageAsync(string? rawPath, CancellationToken ct = default)
    {
        var path = SitePaths.Normalize(rawPath);
        if (path is null || SitePaths.IsAppPath(path) || SitePaths.IsV3Path(path)) return null;

        var key = $"site:page:{path}";
        if (cache.TryGetValue(key, out SitePageDocument? cached) && cached is not null) return cached;

        SitePageDocument? page = null;
        var fromDatabase = false;
        if (HasDatabase)
        {
            try
            {
                var record = await repo.PageByPathAsync(path, ct);
                fromDatabase = true;
                if (record is not null && record.Status == "published") page = ToDocument(record);
            }
            catch (DbException ex)
            {
                logger.LogWarning(ex, "Site page read failed for {Path}; serving the seed copy.", path);
            }
        }
        if (!fromDatabase) page = Clone(seeds.Page(path)?.Value);

        if (page is not null)
        {
            var config = await ConfigAsync(ct);
            page.BodyHtml = SiteHtml.ApplyMedia(page.BodyHtml, config.Settings.Media ?? []);
        }

        if (page is not null) Remember(key, page);
        return page;
    }

    /// <summary>Where an old address now lives (Settings redirects), or null.</summary>
    public async Task<string?> RedirectAsync(string? rawPath, CancellationToken ct = default)
    {
        var path = SitePaths.Normalize(rawPath);
        if (path is null) return null;
        var redirects = (await ConfigAsync(ct)).Settings.Redirects;
        if (redirects is null || redirects.Count == 0) return null;
        foreach (var (oldPath, newPath) in redirects)
        {
            if (SitePaths.Normalize(oldPath) == path && !string.IsNullOrWhiteSpace(newPath) &&
                SitePaths.Normalize(newPath) != path)
                return newPath.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? newPath : SitePaths.Normalize(newPath);
        }
        return null;
    }

    public async Task<IReadOnlyList<(string Path, DateTime? UpdatedAt)>> PublishedPathsAsync(
        CancellationToken ct = default)
    {
        if (HasDatabase)
        {
            try
            {
                var index = await repo.PageIndexAsync(ct);
                return index.Where(p => p.Status == "published")
                    .Select(p => (p.Path, (DateTime?)p.UpdatedAt)).ToList();
            }
            catch (DbException ex)
            {
                logger.LogWarning(ex, "Site index read failed; listing the seed pages.");
            }
        }
        return seeds.Pages.Keys.Order(StringComparer.Ordinal).Select(p => (p, (DateTime?)null)).ToList();
    }

    // ── Forms ──────────────────────────────────────────────────────────────

    public async Task<ServiceResult<SiteSubmissionResult>> SubmitAsync(SiteSubmissionRequest input,
        string? ip, string? userAgent, CancellationToken ct = default)
    {
        // Bots fill the hidden field; tell them it worked and keep nothing.
        if (!string.IsNullOrWhiteSpace(input.Website))
            return ServiceResult<SiteSubmissionResult>.Success(new SiteSubmissionResult
            {
                Id = Guid.NewGuid(),
                Message = "Thanks. We'll be in touch shortly."
            });

        var email = Clip(input.Email, 190);
        if (!IsEmail(email))
            return ServiceResult<SiteSubmissionResult>.Fail("invalid_email", "Enter a valid business email.", 400,
                new Dictionary<string, string> { ["email"] = "Enter a valid business email." });

        if (!HasDatabase)
            return ServiceResult<SiteSubmissionResult>.Fail("database_unavailable",
                "We couldn't send the form right now. Please try again in a few minutes.", 503);

        var ipHash = Hash("facilio-site|" + (ip ?? string.Empty));
        if (await repo.RecentSubmissionsAsync(ipHash, TimeSpan.FromMinutes(10), ct) >= 20)
            return ServiceResult<SiteSubmissionResult>.Fail("too_many_requests",
                "Too many forms from this connection. Please try again later.", 429);

        var first = Clip(input.FirstName, 80);
        var last = Clip(input.LastName, 80);
        if (first.Length == 0 && last.Length == 0 && !string.IsNullOrWhiteSpace(input.FullName))
        {
            var parts = input.FullName.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            first = Clip(parts[0], 80);
            last = parts.Length > 1 ? Clip(parts[1], 80) : string.Empty;
        }

        var kind = Kinds.Contains(input.Kind) ? input.Kind.ToLowerInvariant() : "contact";
        var pagePath = SitePaths.Normalize(input.PagePath) ?? string.Empty;
        var fields = (input.Fields ?? [])
            .Where(f => !string.IsNullOrWhiteSpace(f.Key))
            .Take(30)
            .ToDictionary(f => Clip(f.Key, 60), f => Clip(f.Value, 500));

        var submission = new SiteSubmission
        {
            Id = Guid.NewGuid(),
            Kind = kind,
            FormId = Clip(input.FormId, 80),
            PagePath = pagePath,
            FirstName = first,
            LastName = last,
            Email = email,
            Phone = Clip(input.Phone, 40),
            Company = Clip(input.Company, 190),
            Source = Clip(input.Source, 120),
            Message = Clip(input.Message, 4000),
            FieldsJson = fields.Count == 0 ? null : JsonSerializer.Serialize(fields, SiteJson.Options),
            Status = "new",
            IpHash = ipHash,
            UserAgent = Clip(userAgent, 400),
            CreatedAt = DateTime.UtcNow
        };

        // Demo and pricing requests with a full name join the console's demo-request queue.
        if (kind is "demo" or "pricing" && first.Length > 0 && last.Length > 0 && submission.Company.Length > 0)
        {
            var created = await demo.CreateRequestAsync(new DemoCreateRequest
            {
                FirstName = first,
                LastName = last,
                Email = email,
                Phone = submission.Phone,
                Company = submission.Company,
                Source = Clip($"Website {pagePath} {submission.Source}".Trim(), 80),
                Interest = kind == "pricing" ? "Pricing" : "Full platform",
                Note = Clip(submission.Message, 1000)
            }, ct);
            if (created.Ok && created.Value is not null) submission.DemoRequestId = created.Value.Id;
        }

        await repo.InsertSubmissionAsync(submission, ct);
        logger.LogInformation("Website {Kind} form from {Page} ({FormId})", kind, pagePath, submission.FormId);

        if (!string.IsNullOrWhiteSpace(options.NotificationEmail))
        {
            var body = $"<p><strong>Kind:</strong> {kind}</p>" +
                       $"<p><strong>Name:</strong> {first} {last}</p>" +
                       $"<p><strong>Email:</strong> {email}</p>" +
                       $"<p><strong>Company:</strong> {submission.Company}</p>" +
                       $"<p><strong>Page:</strong> {pagePath}</p>" +
                       $"<p><strong>Message:</strong> {submission.Message}</p>";
            _ = emailSender.SendAsync(options.NotificationEmail,
                $"Website {kind} form: {first} {last}".Trim(),
                MailHelper.Layout("New website form", body), ct);
        }

        var thanks = first.Length > 0 ? $"Thanks, {first}." : "Thanks.";
        var message = kind switch
        {
            "demo" => $"{thanks} Our team will be in touch to schedule your demo.",
            "pricing" => $"{thanks} Our team will follow up with pricing for your portfolio.",
            "partner" => $"{thanks} Our partnerships team will be in touch.",
            "webinar" => $"{thanks} You're registered.",
            "newsletter" => $"{thanks} You're subscribed.",
            _ => $"{thanks} We'll be in touch shortly."
        };
        return ServiceResult<SiteSubmissionResult>.Success(new SiteSubmissionResult { Id = submission.Id, Message = message });
    }

    // ── Assistant ──────────────────────────────────────────────────────────

    public async Task<SiteAssistantReply> AskAsync(SiteAssistantRequest request, CancellationToken ct = default)
    {
        var assistant = (await ConfigAsync(ct)).Settings.Assistant;
        var question = (request.Question ?? string.Empty).Trim().ToLowerInvariant();
        if (question.Length > 500) question = question[..500];

        var best = assistant.Knowledge
            .Select(entry => (entry, score: entry.Keywords.Count(k =>
                !string.IsNullOrWhiteSpace(k) && question.Contains(k.Trim().ToLowerInvariant(), StringComparison.Ordinal))))
            .Where(x => x.score > 0)
            .OrderByDescending(x => x.score)
            .Select(x => x.entry)
            .FirstOrDefault();

        return best is not null
            ? new SiteAssistantReply { Answer = best.Answer, Link = best.Link }
            : new SiteAssistantReply
            {
                Answer = string.IsNullOrWhiteSpace(assistant.Fallback)
                    ? "I can point you to Facilio's products, pricing and AI agents, or you can book a demo to talk to the team."
                    : assistant.Fallback,
                Link = assistant.SecondaryLink
            };
    }

    // ── Console: pages ─────────────────────────────────────────────────────

    public async Task<ServiceResult<IReadOnlyList<SitePageSummary>>> PagesAsync(CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<IReadOnlyList<SitePageSummary>>();
        var index = await repo.PageIndexAsync(ct);
        return ServiceResult<IReadOnlyList<SitePageSummary>>.Success(index.Select(p => new SitePageSummary
        {
            Id = p.Id,
            Path = p.Path,
            Title = p.Title,
            Template = p.Template,
            Status = p.Status,
            Version = p.Version,
            Edited = p.UpdatedBy.HasValue,
            UpdatedAt = p.UpdatedAt
        }).ToList());
    }

    public async Task<ServiceResult<SitePageAdminDto>> PageAsync(Guid id, CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SitePageAdminDto>();
        var record = await repo.PageAsync(id, ct);
        return record is null
            ? ServiceResult<SitePageAdminDto>.Fail("not_found", "Page not found.", 404)
            : ServiceResult<SitePageAdminDto>.Success(ToAdmin(record));
    }

    public async Task<ServiceResult<SitePageAdminDto>> UpdatePageAsync(Guid id, SitePageUpdateRequest input,
        Guid userId, CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SitePageAdminDto>();
        var record = await repo.PageAsync(id, ct);
        if (record is null) return ServiceResult<SitePageAdminDto>.Fail("not_found", "Page not found.", 404);
        if (input.ExpectedVersion != record.Version)
            return ServiceResult<SitePageAdminDto>.Fail("version_conflict",
                "Someone saved this page after you opened it. Reload it, then make your change again.", 409);

        var errors = new Dictionary<string, string>();
        var document = ToDocument(record);
        if (input.Title is not null)
        {
            if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Length > 300)
                errors["title"] = "A title is required (300 characters at most).";
            else document.Title = input.Title.Trim();
        }
        if (input.Description is not null)
        {
            if (input.Description.Length > 1000) errors["description"] = "1000 characters at most.";
            else document.Description = input.Description.Trim();
        }
        if (input.Status is not null && !Statuses.Contains(input.Status))
            errors["status"] = "Status must be published, draft or archived.";
        if (input.BodyHtml is not null && input.BodyHtml.Length > MaxBodyLength)
            errors["bodyHtml"] = "The page body is larger than 4 MB.";
        if (record.Path == "/" && input.Status is not null && input.Status != "published")
            errors["status"] = "The home page has to stay published.";
        if (errors.Count > 0)
            return ServiceResult<SitePageAdminDto>.Fail("invalid_page", "Check the highlighted fields.", 400, errors);

        if (input.Meta is not null)
        {
            document.Meta = input.Meta
                .Where(m => !string.IsNullOrWhiteSpace(m.Name) || !string.IsNullOrWhiteSpace(m.Property))
                .Select(m => new SiteMetaTag
                {
                    Name = m.Name?.Trim(),
                    Property = m.Property?.Trim(),
                    Content = (m.Content ?? string.Empty).Trim()
                }).ToList();
        }
        else
        {
            SyncMeta(document);
        }

        if (input.ShowAnnouncement.HasValue) document.ShowAnnouncement = input.ShowAnnouncement.Value;
        if (input.ShowHeader.HasValue) document.ShowHeader = input.ShowHeader.Value;
        if (input.BodyHtml is not null) document.BodyHtml = SiteHtml.Sanitize(input.BodyHtml);

        var updated = FromDocument(document, record.Id, input.Status ?? record.Status, record.SeedHash);
        updated.UpdatedBy = userId;
        if (await repo.UpdatePageAsync(updated, record.Version, ct) == 0)
            return ServiceResult<SitePageAdminDto>.Fail("version_conflict",
                "Someone saved this page after you opened it. Reload it, then make your change again.", 409);

        Invalidate(record.Path);
        return await PageAsync(id, ct);
    }

    /// <summary>Puts a page back to its seed copy and hands it back to seed refreshes.</summary>
    public async Task<ServiceResult<SitePageAdminDto>> RestorePageAsync(Guid id, CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SitePageAdminDto>();
        var record = await repo.PageAsync(id, ct);
        if (record is null) return ServiceResult<SitePageAdminDto>.Fail("not_found", "Page not found.", 404);
        var seed = seeds.Page(record.Path);
        if (seed is null)
            return ServiceResult<SitePageAdminDto>.Fail("no_original", "This page has no original copy to restore.", 404);

        var restored = FromDocument(seed.Value, record.Id, "published", seed.Hash);
        restored.UpdatedBy = null;
        await repo.UpdatePageAsync(restored, record.Version, ct);
        Invalidate(record.Path);
        return await PageAsync(id, ct);
    }

    // ── Console: settings, navigation, media ─────────────────────────────────

    public async Task<ServiceResult<SiteConfigDto>> UpdateSettingsAsync(SiteSettings settings, Guid userId,
        CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SiteConfigDto>();
        settings.Announcement ??= new SiteAnnouncement();
        settings.PrimaryCta ??= new SiteLink();
        settings.SecondaryCta ??= new SiteSecondaryLink();
        settings.PricingLink ??= new SiteLink();
        settings.Agents ??= [];
        settings.Assistant ??= new SiteAssistantSettings();
        settings.Analytics ??= new SiteAnalytics();
        settings.Media ??= [];
        settings.Redirects ??= [];
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(settings.PrimaryCta.Label) || string.IsNullOrWhiteSpace(settings.PrimaryCta.Href))
            errors["primaryCta"] = "The header button needs a label and a link.";
        if (settings.Announcement.Enabled &&
            (string.IsNullOrWhiteSpace(settings.Announcement.Text) || string.IsNullOrWhiteSpace(settings.Announcement.Href)))
            errors["announcement"] = "An announcement needs text and a link, or switch it off.";
        if (settings.Media.Keys.Any(k => !k.StartsWith('/')))
            errors["media"] = "Replaced files are matched by their site path, which starts with /.";
        if (!string.IsNullOrWhiteSpace(settings.Analytics.GtmId) &&
            !System.Text.RegularExpressions.Regex.IsMatch(settings.Analytics.GtmId, "^GTM-[A-Z0-9]{4,12}$"))
            errors["analytics"] = "A Tag Manager ID looks like GTM-XXXXXXX.";
        if (errors.Count > 0)
            return ServiceResult<SiteConfigDto>.Fail("invalid_settings", "Check the highlighted fields.", 400, errors);

        settings.Media = settings.Media
            .Where(m => !string.IsNullOrWhiteSpace(m.Value))
            .ToDictionary(m => m.Key.Trim(), m => m.Value.Trim());
        await repo.UpsertSettingAsync(SiteSeedStore.SettingsKey,
            JsonSerializer.Serialize(settings, SiteJson.Options), seeds.Settings?.Hash, userId, ct);
        InvalidateAll();
        return ServiceResult<SiteConfigDto>.Success(await ConfigAsync(ct));
    }

    public async Task<ServiceResult<SiteConfigDto>> UpdateNavigationAsync(List<SiteNavItem> navigation, Guid userId,
        CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SiteConfigDto>();
        if (navigation.Count == 0 || navigation.Any(n => string.IsNullOrWhiteSpace(n.Label)))
            return ServiceResult<SiteConfigDto>.Fail("invalid_navigation", "Every menu needs a label.", 400);
        await repo.UpsertSettingAsync(SiteSeedStore.NavigationKey,
            JsonSerializer.Serialize(navigation, SiteJson.Options), seeds.Navigation?.Hash, userId, ct);
        InvalidateAll();
        return ServiceResult<SiteConfigDto>.Success(await ConfigAsync(ct));
    }

    public async Task<IReadOnlyList<SiteMediaItem>> MediaAsync(CancellationToken ct = default)
    {
        if (HasDatabase)
        {
            var stored = await repo.SettingAsync(SiteSeedStore.MediaKey, ct);
            if (stored is not null) return Deserialize<List<SiteMediaItem>>(stored.ValueJson) ?? [];
        }
        return seeds.Media?.Value ?? [];
    }

    // ── Console: submissions ─────────────────────────────────────────────────

    public async Task<ServiceResult<SiteSubmissionPage>> SubmissionsAsync(string? kind, string? status,
        string? search, int page, int pageSize, CancellationToken ct = default)
    {
        if (!HasDatabase) return NoDatabase<SiteSubmissionPage>();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 200);
        var (items, total) = await repo.SubmissionsAsync(kind, status, search, page, pageSize, ct);
        return ServiceResult<SiteSubmissionPage>.Success(new SiteSubmissionPage
        {
            Items = items, Total = total, Page = page, PageSize = pageSize
        });
    }

    public async Task<ServiceResult> SetSubmissionStatusAsync(Guid id, string status, CancellationToken ct = default)
    {
        if (!HasDatabase) return ServiceResult.Fail("database_unavailable", "Connect the database first.", 503);
        if (!SubmissionStatuses.Contains(status))
            return ServiceResult.Fail("invalid_status", "Status must be new, contacted, closed or spam.");
        return await repo.SetSubmissionStatusAsync(id, status, ct) == 0
            ? ServiceResult.Fail("not_found", "Submission not found.", 404)
            : ServiceResult.Success();
    }

    public async Task<byte[]> ExportSubmissionsAsync(string? kind, string? status, string? search,
        CancellationToken ct = default)
    {
        var (items, _) = await repo.SubmissionsAsync(kind, status, search, 1, 10_000, ct);
        var headers = new[] { "Date", "Kind", "Page", "First name", "Last name", "Email", "Phone", "Company", "Source", "Message", "Status" };
        var rows = items.Select(s => (IReadOnlyDictionary<string, object?>)new Dictionary<string, object?>
        {
            ["Date"] = s.CreatedAt.ToString("yyyy-MM-dd HH:mm"),
            ["Kind"] = s.Kind,
            ["Page"] = s.PagePath,
            ["First name"] = s.FirstName,
            ["Last name"] = s.LastName,
            ["Email"] = s.Email,
            ["Phone"] = s.Phone,
            ["Company"] = s.Company,
            ["Source"] = s.Source,
            ["Message"] = s.Message,
            ["Status"] = s.Status
        });
        return CsvExport.Build(headers, rows);
    }

    // ── Mapping ──────────────────────────────────────────────────────────────

    public static SitePageDocument ToDocument(SitePageRecord record)
    {
        var document = new SitePageDocument
        {
            Path = record.Path,
            Title = record.Title,
            Description = record.Description,
            Template = record.Template,
            ShowAnnouncement = record.ShowAnnouncement,
            ShowHeader = record.ShowHeader,
            LayoutClass = record.LayoutClass,
            BodyHtml = record.BodyHtml,
            UpdatedAt = record.UpdatedAt
        };
        document.ApplyHead(Deserialize<SiteHead>(record.HeadJson) ?? new SiteHead());
        return document;
    }

    public static SitePageRecord FromDocument(SitePageDocument document, Guid id, string status, string? seedHash) => new()
    {
        Id = id,
        Path = SitePaths.Normalize(document.Path) ?? "/",
        Title = document.Title,
        Description = document.Description,
        Template = document.Template is "standard" or "landing" or "article" ? document.Template : "standard",
        ShowAnnouncement = document.ShowAnnouncement,
        ShowHeader = document.ShowHeader,
        LayoutClass = document.LayoutClass,
        HeadJson = JsonSerializer.Serialize(document.ToHead(), SiteJson.Options),
        BodyHtml = SiteHtml.Sanitize(document.BodyHtml),
        Status = status,
        SeedHash = seedHash
    };

    private SitePageAdminDto ToAdmin(SitePageRecord record) => new()
    {
        Id = record.Id,
        Status = record.Status,
        Version = record.Version,
        Edited = record.UpdatedBy.HasValue,
        HasSeed = seeds.Page(record.Path) is not null,
        Page = ToDocument(record)
    };

    /// <summary>Keeps the social and search tags in step with the edited title and description.</summary>
    private static void SyncMeta(SitePageDocument page)
    {
        void Set(string? name, string? property, string value)
        {
            var tag = page.Meta.FirstOrDefault(m =>
                (name is not null && m.Name == name) || (property is not null && m.Property == property));
            if (tag is not null) tag.Content = value;
        }

        Set("description", null, page.Description);
        Set(null, "og:description", page.Description);
        Set("twitter:description", null, page.Description);
        Set(null, "og:title", page.Title);
        Set("twitter:title", null, page.Title);
    }

    private void Remember<T>(string key, T value)
    {
        if (options.CacheSeconds > 0) cache.Set(key, value, CacheFor);
    }

    private void Invalidate(string path)
    {
        cache.Remove($"site:page:{path}");
        cache.Remove(ConfigCacheKey);
    }

    /// <summary>Settings (replaced media) change every page; drop them all.</summary>
    private void InvalidateAll()
    {
        cache.Remove(ConfigCacheKey);
        if (cache is MemoryCache memory) memory.Clear();
    }

    private static T? Deserialize<T>(string json) where T : class
    {
        try { return JsonSerializer.Deserialize<T>(json, SiteJson.Options); }
        catch (JsonException) { return null; }
    }

    private static SitePageDocument? Clone(SitePageDocument? page) =>
        page is null ? null : Deserialize<SitePageDocument>(JsonSerializer.Serialize(page, SiteJson.Options));

    private static ServiceResult<T> NoDatabase<T>() =>
        ServiceResult<T>.Fail("database_unavailable",
            "Website editing needs the database. Set Database:ConnectionString and restart the API.", 503);

    private static bool IsEmail(string value) =>
        value.Length is > 3 and <= 190 && MailAddress.TryCreate(value, out var address) && address.Address == value &&
        value.Contains('.', StringComparison.Ordinal);

    private static string Clip(string? value, int max)
    {
        var text = (value ?? string.Empty).Trim();
        return text.Length <= max ? text : text[..max];
    }

    private static string Hash(string text) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
}
