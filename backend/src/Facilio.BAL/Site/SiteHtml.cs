using System.Text.RegularExpressions;

namespace Facilio.BAL.Site;

/// <summary>Path rules for public pages.</summary>
public static partial class SitePaths
{
    /// <summary>
    /// Paths that belong to the console, sign-in and demo flows, never to the website.
    /// Keep in step with CONSOLE_ROOTS in src/app/app.routes.ts (the old console links included).
    /// </summary>
    public static readonly string[] AppPrefixes =
    [
        "/app", "/login", "/forgot", "/reset", "/invite", "/onboarding", "/demo", "/products", "/api", "/q", "/portal", "/visit",
        "/business-hub", "/buildings", "/spaces", "/parking", "/lead-upload", "/companies", "/assets",
        "/vendors", "/maintenance", "/inspections", "/service-requests", "/quotations", "/billing", "/payments", "/reports",
        "/notifications", "/settings"
    ];

    /// <summary>
    /// "/Product/CMMS-Software/?x=1#a" → "/product/cmms-software". Returns null for anything that
    /// cannot be a page path (too long, odd characters, "..").
    /// </summary>
    public static string? Normalize(string? path)
    {
        if (string.IsNullOrWhiteSpace(path)) return "/";
        var value = path.Trim();
        var cut = value.IndexOfAny(['?', '#']);
        if (cut >= 0) value = value[..cut];
        try { value = Uri.UnescapeDataString(value); } catch (UriFormatException) { return null; }
        value = value.ToLowerInvariant();
        if (!value.StartsWith('/')) value = "/" + value;
        if (value.EndsWith("/index.html", StringComparison.Ordinal)) value = value[..^"/index.html".Length];
        value = value.TrimEnd('/');
        if (value.Length == 0) return "/";
        if (value.Length > 255 || value.Contains("..", StringComparison.Ordinal) || !PathPattern().IsMatch(value))
            return null;
        return value;
    }

    /// <summary>
    /// Addresses served by the new public website (site v3). Keep in step with
    /// SITE_V3_ROUTES in src/app/site/v3/site-v3.routes.ts. The API answers them with the
    /// plain app shell and 200, even when a legacy CMS page exists at the same address, so
    /// the old page is not prerendered into the new one and direct visits never return 404.
    /// </summary>
    public static readonly string[] V3Paths =
    [
        "/", "/platform", "/platform-overview", "/demos", "/video-library", "/solutions", "/pricing",
        "/customers", "/company", "/about", "/contact", "/request-demo", "/integrations", "/security",
        "/roi", "/careers", "/partners", "/resources"
    ];

    public static bool IsV3Path(string path) =>
        V3Paths.Contains(path, StringComparer.OrdinalIgnoreCase);

    public static bool IsAppPath(string path) =>
        AppPrefixes.Any(prefix => path.Equals(prefix, StringComparison.OrdinalIgnoreCase) ||
                                  path.StartsWith(prefix + "/", StringComparison.OrdinalIgnoreCase));

    [GeneratedRegex(@"^(/[a-z0-9][a-z0-9._~:-]*)+$")]
    private static partial Regex PathPattern();
}

/// <summary>
/// HTML clean-up for page bodies. Editors are trusted console users, but a body
/// is injected into the server-rendered index.html, so scripts and inline event
/// handlers never survive a save. The Angular renderer strips them again.
/// </summary>
public static partial class SiteHtml
{
    public static string Sanitize(string html)
    {
        if (string.IsNullOrEmpty(html)) return string.Empty;
        var clean = ScriptBlock().Replace(html, string.Empty);
        clean = ScriptOpen().Replace(clean, string.Empty);
        // Remove on*="..." attributes inside tags; repeat while a tag still carries one.
        string previous;
        do
        {
            previous = clean;
            clean = EventHandler().Replace(clean, "$1");
        } while (previous != clean);
        clean = ScriptUrl().Replace(clean, "$1=$2#$2");
        return clean;
    }

    /// <summary>Swaps replaced media files (original path → new URL) wherever a page uses them.</summary>
    public static string ApplyMedia(string html, IReadOnlyDictionary<string, string> media)
    {
        if (media.Count == 0 || string.IsNullOrEmpty(html)) return html;
        foreach (var (original, replacement) in media)
        {
            if (string.IsNullOrWhiteSpace(original) || string.IsNullOrWhiteSpace(replacement) || original == replacement)
                continue;
            var pattern = $@"(?<=[""'\s(,=]){Regex.Escape(original.Trim())}(?=[""'\s),?#]|$)";
            html = Regex.Replace(html, pattern, replacement.Trim().Replace("$", "$$"));
        }
        return html;
    }

    /// <summary>Plain-text excerpt, used when a page has no description.</summary>
    public static string Text(string html, int max = 300)
    {
        var text = Tags().Replace(html, " ");
        text = System.Net.WebUtility.HtmlDecode(Spaces().Replace(text, " ")).Trim();
        return text.Length <= max ? text : text[..max].TrimEnd() + "…";
    }

    [GeneratedRegex(@"<script\b[^>]*>[\s\S]*?</script\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex ScriptBlock();

    [GeneratedRegex(@"<script\b[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex ScriptOpen();

    [GeneratedRegex(@"(<[a-zA-Z][^>]*?)\s+on[a-zA-Z]+\s*=\s*(?:""[^""]*""|'[^']*'|[^\s>]+)", RegexOptions.IgnoreCase)]
    private static partial Regex EventHandler();

    [GeneratedRegex(@"\b(href|src|action|formaction)\s*=\s*([""'])\s*javascript:[^""']*\2", RegexOptions.IgnoreCase)]
    private static partial Regex ScriptUrl();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
