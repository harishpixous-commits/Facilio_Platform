using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Facilio.Model.Dtos;
using Microsoft.Extensions.Logging;

namespace Facilio.BAL.Site;

public sealed class SiteOptions
{
    /// <summary>Folder with pages/*.json, navigation.json, settings.json and media.json.</summary>
    public string SeedPath { get; set; } = "../../database/site";

    /// <summary>Overwrite pages and settings from the seed files on start, edited or not.</summary>
    public bool ReseedFromFiles { get; set; }

    /// <summary>How long the public API keeps a page or the config in memory.</summary>
    public int CacheSeconds { get; set; } = 60;

    /// <summary>Public origin used in absolute links (sitemap). Empty = the request's own origin.</summary>
    public string PublicOrigin { get; set; } = string.Empty;

    /// <summary>Address that receives a copy of every website form submission. Empty = no email.</summary>
    public string NotificationEmail { get; set; } = string.Empty;
}

/// <summary>A seed file plus the hash of its bytes, so the seeder can tell what changed.</summary>
public sealed record SiteSeed<T>(T Value, string Hash);

/// <summary>
/// Reads the website seed exported by tools/extract_site.py. The seeder copies
/// it into MySQL; without a database the public API serves it read-only.
/// </summary>
public sealed class SiteSeedStore
{
    public const string SettingsKey = "settings";
    public const string NavigationKey = "navigation";
    public const string MediaKey = "media";

    private readonly string root;
    private readonly ILogger<SiteSeedStore> logger;
    private readonly Lazy<IReadOnlyDictionary<string, SiteSeed<SitePageDocument>>> pages;
    private readonly Lazy<SiteSeed<SiteSettings>?> settings;
    private readonly Lazy<SiteSeed<List<SiteNavItem>>?> navigation;
    private readonly Lazy<SiteSeed<List<SiteMediaItem>>?> media;

    public SiteSeedStore(SiteOptions options, string contentRoot, ILogger<SiteSeedStore> logger)
    {
        this.logger = logger;
        root = Path.IsPathRooted(options.SeedPath)
            ? options.SeedPath
            : Path.GetFullPath(Path.Combine(contentRoot, options.SeedPath));
        pages = new Lazy<IReadOnlyDictionary<string, SiteSeed<SitePageDocument>>>(LoadPages);
        settings = new Lazy<SiteSeed<SiteSettings>?>(() => Load<SiteSettings>("settings.json"));
        navigation = new Lazy<SiteSeed<List<SiteNavItem>>?>(() => Load<List<SiteNavItem>>("navigation.json"));
        media = new Lazy<SiteSeed<List<SiteMediaItem>>?>(() => Load<List<SiteMediaItem>>("media.json"));
    }

    public string Root => root;
    public bool Exists => Directory.Exists(root);

    public IReadOnlyDictionary<string, SiteSeed<SitePageDocument>> Pages => pages.Value;
    public SiteSeed<SiteSettings>? Settings => settings.Value;
    public SiteSeed<List<SiteNavItem>>? Navigation => navigation.Value;
    public SiteSeed<List<SiteMediaItem>>? Media => media.Value;

    public SiteSeed<SitePageDocument>? Page(string path) =>
        Pages.TryGetValue(path, out var page) ? page : null;

    public static string Hash(string text) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));

    private IReadOnlyDictionary<string, SiteSeed<SitePageDocument>> LoadPages()
    {
        var result = new Dictionary<string, SiteSeed<SitePageDocument>>(StringComparer.Ordinal);
        var folder = Path.Combine(root, "pages");
        if (!Directory.Exists(folder))
        {
            logger.LogWarning("Site seed folder not found: {Folder}. The public site has no pages until it is created.",
                folder);
            return result;
        }

        foreach (var file in Directory.EnumerateFiles(folder, "*.json").Order(StringComparer.Ordinal))
        {
            try
            {
                var text = File.ReadAllText(file);
                var page = JsonSerializer.Deserialize<SitePageDocument>(text, SiteJson.Options);
                if (page is null) continue;
                page.Path = SitePaths.Normalize(page.Path) ?? "/";
                result[page.Path] = new SiteSeed<SitePageDocument>(page, Hash(text));
            }
            catch (Exception ex) when (ex is JsonException or IOException)
            {
                logger.LogError(ex, "Skipped unreadable site seed page {File}", file);
            }
        }

        return result;
    }

    private SiteSeed<T>? Load<T>(string name) where T : class
    {
        var file = Path.Combine(root, name);
        if (!File.Exists(file)) return null;
        try
        {
            var text = File.ReadAllText(file);
            var value = JsonSerializer.Deserialize<T>(text, SiteJson.Options);
            return value is null ? null : new SiteSeed<T>(value, Hash(text));
        }
        catch (Exception ex) when (ex is JsonException or IOException)
        {
            logger.LogError(ex, "Skipped unreadable site seed {File}", file);
            return null;
        }
    }
}
