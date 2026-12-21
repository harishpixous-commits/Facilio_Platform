using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Facilio.BAL.Site;
using Facilio.Model.Common;
using Facilio.Model.Dtos;
using Microsoft.Extensions.FileProviders;
using Microsoft.Net.Http.Headers;

namespace Facilio.API.Infrastructure;

public sealed class SpaOptions
{
    /// <summary>Folder holding the Angular build (index.html and bundles), relative to the API project.</summary>
    public string RootPath { get; set; } = "wwwroot";

    /// <summary>Write each website page's title, meta tags, styles and content into index.html.</summary>
    public bool Prerender { get; set; } = true;
}

/// <summary>
/// Serves the Angular build from the API, so one IIS site (or one Kestrel
/// process) hosts the website, the console and /api/v1 together.
///
/// For website addresses the fallback writes the page into index.html before
/// sending it: title, meta and canonical tags for search engines and link
/// previews, the page stylesheets so nothing flashes unstyled, the body for
/// crawlers that do not run JavaScript, and a JSON state block the Angular app
/// renders from on first load without a second request.
/// </summary>
public static partial class SpaHosting
{
    private static readonly object IndexLock = new();
    private static (DateTime Stamp, string Html)? indexCache;

    public static bool UseSpaFiles(this WebApplication app)
    {
        var root = RootFolder(app);
        if (!File.Exists(Path.Combine(root, "index.html")))
        {
            app.Logger.LogInformation(
                "No Angular build at {Root}; the API serves /api only. Run `npm run build:api` to host the website and console here.",
                root);
            return false;
        }

        app.UseStaticFiles(new StaticFileOptions
        {
            FileProvider = new PhysicalFileProvider(root),
            OnPrepareResponse = context =>
            {
                var name = context.File.Name;
                var path = context.Context.Request.Path.Value ?? string.Empty;
                context.Context.Response.Headers[HeaderNames.CacheControl] =
                    name.EndsWith(".html", StringComparison.OrdinalIgnoreCase) ? "no-cache"
                    // The service worker and its manifest must be checked on every visit so updates arrive (question 16).
                    : name is "ngsw-worker.js" or "ngsw.json" or "safety-worker.js" or "worker-basic.min.js" ? "no-cache"
                    : HashedBundle().IsMatch(name) ? "public, max-age=31536000, immutable"
                    : path.StartsWith("/site-assets/", StringComparison.OrdinalIgnoreCase) ? "public, max-age=86400"
                    : "public, max-age=3600";
            }
        });
        return true;
    }

    public static void MapSpaFallback(this WebApplication app)
    {
        var root = RootFolder(app);
        var spa = app.Services.GetRequiredService<SpaOptions>();

        app.MapFallback(async context =>
        {
            var path = context.Request.Path.Value ?? "/";
            if (path.Equals("/api", StringComparison.OrdinalIgnoreCase) ||
                path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                await context.Response.WriteAsJsonAsync(new ApiError
                {
                    Code = "not_found", Message = "There is no API endpoint at this address."
                });
                return;
            }

            if (!HttpMethods.IsGet(context.Request.Method) && !HttpMethods.IsHead(context.Request.Method))
            {
                context.Response.StatusCode = StatusCodes.Status405MethodNotAllowed;
                return;
            }

            // A missing file (/site-assets/x.png, /main-ABC.js) is a 404, not the app shell.
            if (Path.HasExtension(path))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }

            var index = ReadIndex(root);
            if (index is null)
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                await context.Response.WriteAsync("The Angular build is missing. Run `npm run build:api`.");
                return;
            }

            var html = index;
            var status = StatusCodes.Status200OK;
            var normalized = SitePaths.Normalize(path);
            if (spa.Prerender && normalized is not null && !SitePaths.IsAppPath(normalized) && !SitePaths.IsV3Path(normalized))
            {
                var site = context.RequestServices.GetRequiredService<SiteContentService>();
                var ct = context.RequestAborted;
                var config = await site.ConfigAsync(ct);
                var page = await site.PublishedPageAsync(normalized, ct);
                if (page is null)
                {
                    var moved = await site.RedirectAsync(normalized, ct);
                    if (moved is not null)
                    {
                        context.Response.StatusCode = StatusCodes.Status301MovedPermanently;
                        context.Response.Headers.Location = moved + context.Request.QueryString;
                        return;
                    }
                    status = StatusCodes.Status404NotFound;
                }
                html = SitePrerender.Render(index, normalized, page, config);
            }

            context.Response.StatusCode = status;
            context.Response.ContentType = "text/html; charset=utf-8";
            context.Response.Headers[HeaderNames.CacheControl] = "no-cache";
            await context.Response.WriteAsync(html, context.RequestAborted);
        });
    }

    private static string RootFolder(WebApplication app)
    {
        var options = app.Services.GetRequiredService<SpaOptions>();
        return Path.GetFullPath(Path.IsPathRooted(options.RootPath)
            ? options.RootPath
            : Path.Combine(app.Environment.ContentRootPath, options.RootPath));
    }

    private static string? ReadIndex(string root)
    {
        var file = Path.Combine(root, "index.html");
        if (!File.Exists(file)) return null;
        var stamp = File.GetLastWriteTimeUtc(file);
        lock (IndexLock)
        {
            if (indexCache is { } cached && cached.Stamp == stamp) return cached.Html;
            var html = File.ReadAllText(file, Encoding.UTF8);
            indexCache = (stamp, html);
            return html;
        }
    }

    [GeneratedRegex(@"-[A-Z0-9]{8}\.(js|css|mjs)$")]
    private static partial Regex HashedBundle();
}

/// <summary>Writes a website page into the Angular index.html (see <see cref="SpaHosting"/>).</summary>
public static partial class SitePrerender
{
    /// <summary>Id of the JSON block the Angular app reads on first load (SiteApiService).</summary>
    public const string StateElementId = "site-state";

    public static string Render(string index, string path, SitePageDocument? page, SiteConfigDto config)
    {
        var head = new StringBuilder();
        var state = JsonSerializer.Serialize(new { path, page, config }, SiteJson.Options);

        // Console element styles stand aside on website pages (styles.scss, .site-mode).
        index = HtmlTag().Replace(index, m => m.Value.Contains("class=", StringComparison.OrdinalIgnoreCase)
            ? m.Value
            : m.Value[..^1] + " class=\"site-mode\">", 1);

        if (page is not null)
        {
            var title = $"<title>{Encode(page.Title)}</title>";
            index = TitleTag().Replace(index, _ => title, 1);
            if (!page.Meta.Any(m => m.Name == "description") && page.Description.Length > 0)
                head.Append($"""<meta name="description" content="{Encode(page.Description)}" data-site>""");
            foreach (var meta in page.Meta)
            {
                var key = meta.Property is not null
                    ? $"property=\"{Encode(meta.Property)}\""
                    : $"name=\"{Encode(meta.Name ?? string.Empty)}\"";
                head.Append($"""<meta {key} content="{Encode(meta.Content)}" data-site>""");
            }
            if (page.Canonical.Length > 0)
                head.Append($"""<link rel="canonical" href="{Encode(page.Canonical)}" data-site>""");
            foreach (var link in page.Links)
            {
                head.Append($"""<link rel="{Encode(link.Rel)}" href="{Encode(link.Href)}" """);
                if (link.Hreflang is not null) head.Append($"""hreflang="{Encode(link.Hreflang)}" """);
                if (link.Type is not null) head.Append($"""type="{Encode(link.Type)}" """);
                if (link.Sizes is not null) head.Append($"""sizes="{Encode(link.Sizes)}" """);
                head.Append("data-site>");
            }
            foreach (var style in page.Styles)
                head.Append($"""<link rel="stylesheet" href="{Encode(style)}" data-site-style>""");
            if (page.InlineCss.Length > 0)
                head.Append($"<style data-site-inline>{page.InlineCss.Replace("</", "<\\/")}</style>");
            foreach (var schema in page.JsonLd)
                head.Append($"""<script type="application/ld+json" data-site>{schema.Replace("</", "<\\/")}</script>""");
        }
        else
        {
            head.Append("""<meta name="robots" content="noindex" data-site>""");
        }

        head.Append($"""<script id="{StateElementId}" type="application/json">{state}</script>""");
        index = index.Replace("</head>", head + "</head>");

        if (page is not null)
        {
            var attrs = new StringBuilder();
            foreach (var (name, value) in page.LayoutAttrs)
                if (SafeAttribute().IsMatch(name)) attrs.Append($" {name}=\"{Encode(value)}\"");
            var body = $"<div class=\"site-prerender {Encode(page.LayoutClass)}\"{attrs}>{page.BodyHtml}</div>";
            index = AppRoot().Replace(index, m => m.Groups[1].Value + body + m.Groups[2].Value, 1);
        }

        return index;
    }

    private static string Encode(string value) => WebUtility.HtmlEncode(value);

    [GeneratedRegex(@"<title>[\s\S]*?</title>", RegexOptions.IgnoreCase)]
    private static partial Regex TitleTag();

    [GeneratedRegex(@"(<app-root[^>]*>)(</app-root>)", RegexOptions.IgnoreCase)]
    private static partial Regex AppRoot();

    [GeneratedRegex(@"<html\b[^>]*>", RegexOptions.IgnoreCase)]
    private static partial Regex HtmlTag();

    [GeneratedRegex(@"^data-[a-z0-9-]+$")]
    private static partial Regex SafeAttribute();
}
