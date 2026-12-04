using System.Text;
using Facilio.API.Infrastructure;
using Facilio.BAL.Site;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Facilio.API.Controllers;

/// <summary>
/// The public website (Angular, /), and its editor in the console
/// (Settings > Site content). Public reads are anonymous and cached briefly;
/// everything under admin/ needs the settings_site permissions (V014).
/// Responses use camelCase (<see cref="SiteJson"/>).
/// </summary>
[ApiController]
[Route("api/v1/site")]
public sealed class SiteController(SiteContentService site) : ControllerBase
{
    // ── Public ──────────────────────────────────────────────────────────────

    [AllowAnonymous]
    [HttpGet("config")]
    public async Task<IActionResult> Config(CancellationToken ct)
    {
        Response.Headers.CacheControl = "public, max-age=60";
        return Json(await site.ConfigAsync(ct));
    }

    [AllowAnonymous]
    [HttpGet("pages")]
    public async Task<IActionResult> Page([FromQuery] string? path, CancellationToken ct)
    {
        var page = await site.PublishedPageAsync(path, ct);
        if (page is null)
        {
            var moved = await site.RedirectAsync(path, ct);
            return NotFound(new ApiError
            {
                Code = moved is null ? "page_not_found" : "page_moved",
                Message = moved ?? "There is no page at this address."
            });
        }
        Response.Headers.CacheControl = "public, max-age=60";
        return Json(page);
    }

    [AllowAnonymous]
    [EnableRateLimiting(SiteRateLimits.Forms)]
    [HttpPost("submissions")]
    public async Task<IActionResult> Submit([FromBody] SiteSubmissionRequest request, CancellationToken ct)
    {
        var result = await site.SubmitAsync(request, HttpContext.Connection.RemoteIpAddress?.ToString(),
            Request.Headers.UserAgent.ToString(), ct);
        return result.Ok ? Json(result.Value, 201) : ApiResult.From(result);
    }

    [AllowAnonymous]
    [EnableRateLimiting(SiteRateLimits.Assistant)]
    [HttpPost("assistant")]
    public async Task<IActionResult> Ask([FromBody] SiteAssistantRequest request, CancellationToken ct) =>
        Json(await site.AskAsync(request, ct));

    // ── Console ────────────────────────────────────────────────────────────

    [RequirePermission(Permissions.SettingsSiteView)]
    [HttpGet("admin/pages")]
    public async Task<IActionResult> Pages(CancellationToken ct) => Result(await site.PagesAsync(ct));

    [RequirePermission(Permissions.SettingsSiteView)]
    [HttpGet("admin/pages/{id:guid}")]
    public async Task<IActionResult> EditablePage(Guid id, CancellationToken ct) =>
        Result(await site.PageAsync(id, ct));

    [RequirePermission(Permissions.SettingsSiteEdit)]
    [HttpPut("admin/pages/{id:guid}")]
    public async Task<IActionResult> UpdatePage(Guid id, [FromBody] SitePageUpdateRequest request,
        CancellationToken ct)
    {
        if (!User.TryGetUserId(out var userId)) return ApiResult.Unauthorized("invalid_token", "Sign in again.");
        return Result(await site.UpdatePageAsync(id, request, userId, ct));
    }

    [RequirePermission(Permissions.SettingsSiteEdit)]
    [HttpPost("admin/pages/{id:guid}/restore")]
    public async Task<IActionResult> RestorePage(Guid id, CancellationToken ct) =>
        Result(await site.RestorePageAsync(id, ct));

    [RequirePermission(Permissions.SettingsSiteView)]
    [HttpGet("admin/config")]
    public async Task<IActionResult> AdminConfig(CancellationToken ct) => Json(await site.ConfigAsync(ct));

    [RequirePermission(Permissions.SettingsSiteEdit)]
    [HttpPut("admin/settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] SiteSettings settings, CancellationToken ct)
    {
        if (!User.TryGetUserId(out var userId)) return ApiResult.Unauthorized("invalid_token", "Sign in again.");
        return Result(await site.UpdateSettingsAsync(settings, userId, ct));
    }

    [RequirePermission(Permissions.SettingsSiteEdit)]
    [HttpPut("admin/navigation")]
    public async Task<IActionResult> UpdateNavigation([FromBody] List<SiteNavItem> navigation, CancellationToken ct)
    {
        if (!User.TryGetUserId(out var userId)) return ApiResult.Unauthorized("invalid_token", "Sign in again.");
        return Result(await site.UpdateNavigationAsync(navigation, userId, ct));
    }

    [RequirePermission(Permissions.SettingsSiteView)]
    [HttpGet("admin/media")]
    public async Task<IActionResult> Media(CancellationToken ct) => Json(await site.MediaAsync(ct));

    [RequirePermission(Permissions.SettingsSiteView)]
    [HttpGet("admin/submissions")]
    public async Task<IActionResult> Submissions([FromQuery] string? kind, [FromQuery] string? status,
        [FromQuery] string? search, [FromQuery] int page = 1, [FromQuery] int pageSize = 25,
        CancellationToken ct = default) =>
        Result(await site.SubmissionsAsync(kind, status, search, page, pageSize, ct));

    [RequirePermission(Permissions.SettingsSiteEdit)]
    [HttpPost("admin/submissions/{id:guid}/status")]
    public async Task<IActionResult> SubmissionStatus(Guid id, [FromBody] SiteSubmissionStatusRequest request,
        CancellationToken ct) => ApiResult.From(await site.SetSubmissionStatusAsync(id, request.Status, ct));

    [RequirePermission(Permissions.SettingsSiteExport)]
    [HttpGet("admin/submissions/export")]
    public async Task<IActionResult> ExportSubmissions([FromQuery] string? kind, [FromQuery] string? status,
        [FromQuery] string? search, CancellationToken ct)
    {
        var csv = await site.ExportSubmissionsAsync(kind, status, search, ct);
        return File(csv, "text/csv", $"website-forms-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv");
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    private static JsonResult Json(object? value, int status = 200) =>
        new(value, SiteJson.Options) { StatusCode = status };

    private static IActionResult Result<T>(ServiceResult<T> result) =>
        result.Ok ? Json(result.Value) : ApiResult.From(result);
}

/// <summary>sitemap.xml and robots.txt for the public website.</summary>
[ApiController]
[AllowAnonymous]
public sealed class SiteSeoController(SiteContentService site, SiteOptions options) : ControllerBase
{
    [HttpGet("/sitemap.xml")]
    public async Task<IActionResult> Sitemap(CancellationToken ct)
    {
        var origin = Origin();
        var xml = new StringBuilder();
        xml.AppendLine("""<?xml version="1.0" encoding="UTF-8"?>""");
        xml.AppendLine("""<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">""");
        foreach (var (path, updatedAt) in await site.PublishedPathsAsync(ct))
        {
            xml.Append("  <url><loc>").Append(System.Security.SecurityElement.Escape(origin + (path == "/" ? "/" : path)))
                .Append("</loc>");
            if (updatedAt.HasValue) xml.Append("<lastmod>").Append(updatedAt.Value.ToString("yyyy-MM-dd")).Append("</lastmod>");
            xml.AppendLine("</url>");
        }
        xml.AppendLine("</urlset>");
        Response.Headers.CacheControl = "public, max-age=3600";
        return Content(xml.ToString(), "application/xml", Encoding.UTF8);
    }

    [HttpGet("/robots.txt")]
    public IActionResult Robots()
    {
        Response.Headers.CacheControl = "public, max-age=3600";
        return Content($"""
            User-agent: *
            Allow: /
            Disallow: /app
            Disallow: /api/
            Disallow: /login
            Disallow: /demo

            Sitemap: {Origin()}/sitemap.xml

            """, "text/plain", Encoding.UTF8);
    }

    private string Origin() => string.IsNullOrWhiteSpace(options.PublicOrigin)
        ? $"{Request.Scheme}://{Request.Host}"
        : options.PublicOrigin.TrimEnd('/');
}
