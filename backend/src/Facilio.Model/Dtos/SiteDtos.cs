using System.Text.Json;
using System.Text.Json.Serialization;

namespace Facilio.Model.Dtos;

/// <summary>
/// JSON conventions for the public website API and its seed files: camelCase,
/// nulls left out. The rest of the API keeps PascalCase, so the site controller
/// serializes with these options explicitly.
/// </summary>
public static class SiteJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = false
    };
}

// ── Pages ─────────────────────────────────────────────────────────────────

public sealed class SiteMetaTag
{
    public string? Name { get; set; }
    public string? Property { get; set; }
    public string Content { get; set; } = string.Empty;
}

public sealed class SiteLinkTag
{
    public string Rel { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
    public string? Hreflang { get; set; }
    public string? Type { get; set; }
    public string? Sizes { get; set; }
}

/// <summary>What goes in &lt;head&gt; for a page, plus its layout wrapper attributes.</summary>
public sealed class SiteHead
{
    public string Canonical { get; set; } = string.Empty;
    public List<SiteMetaTag> Meta { get; set; } = [];
    public List<SiteLinkTag> Links { get; set; } = [];
    public List<string> Styles { get; set; } = [];
    public string InlineCss { get; set; } = string.Empty;
    public List<string> JsonLd { get; set; } = [];
    public Dictionary<string, string> LayoutAttrs { get; set; } = [];
}

/// <summary>
/// A page as the Angular site renders it. The seed files under
/// backend/database/site/pages use the same shape.
/// </summary>
public sealed class SitePageDocument
{
    public string Path { get; set; } = "/";
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Template { get; set; } = "standard";
    public bool ShowAnnouncement { get; set; } = true;
    public bool ShowHeader { get; set; } = true;
    public string LayoutClass { get; set; } = string.Empty;
    public Dictionary<string, string> LayoutAttrs { get; set; } = [];
    public string Canonical { get; set; } = string.Empty;
    public List<SiteMetaTag> Meta { get; set; } = [];
    public List<SiteLinkTag> Links { get; set; } = [];
    public List<string> Styles { get; set; } = [];
    public string InlineCss { get; set; } = string.Empty;
    public List<string> JsonLd { get; set; } = [];
    public string BodyHtml { get; set; } = string.Empty;
    public DateTime? UpdatedAt { get; set; }

    public SiteHead ToHead() => new()
    {
        Canonical = Canonical,
        Meta = Meta,
        Links = Links,
        Styles = Styles,
        InlineCss = InlineCss,
        JsonLd = JsonLd,
        LayoutAttrs = LayoutAttrs
    };

    public void ApplyHead(SiteHead head)
    {
        Canonical = head.Canonical;
        Meta = head.Meta;
        Links = head.Links;
        Styles = head.Styles;
        InlineCss = head.InlineCss;
        JsonLd = head.JsonLd;
        LayoutAttrs = head.LayoutAttrs;
    }
}

public sealed class SitePageSummary
{
    public Guid Id { get; set; }
    public string Path { get; set; } = "/";
    public string Title { get; set; } = string.Empty;
    public string Template { get; set; } = "standard";
    public string Status { get; set; } = "published";
    public int Version { get; set; }
    public bool Edited { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class SitePageAdminDto
{
    public Guid Id { get; set; }
    public string Status { get; set; } = "published";
    public int Version { get; set; }
    public bool Edited { get; set; }
    public bool HasSeed { get; set; }
    public SitePageDocument Page { get; set; } = new();
}

public sealed class SitePageUpdateRequest
{
    /// <summary>The version the editor loaded; a newer stored version rejects the save.</summary>
    public int ExpectedVersion { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? Status { get; set; }
    public bool? ShowAnnouncement { get; set; }
    public bool? ShowHeader { get; set; }
    public string? BodyHtml { get; set; }
    public List<SiteMetaTag>? Meta { get; set; }
}

// ── Settings and navigation ─────────────────────────────────────────────────

public sealed class SiteLink
{
    public string Label { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteSecondaryLink
{
    public string Label { get; set; } = string.Empty;
    public string MobileLabel { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteAnnouncement
{
    public bool Enabled { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public string CtaLabel { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteAgent
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteAssistantCard
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteAssistantAnswer
{
    public List<string> Keywords { get; set; } = [];
    public string Answer { get; set; } = string.Empty;
    public SiteLink? Link { get; set; }
}

public sealed class SiteAssistantSettings
{
    public bool Enabled { get; set; } = true;
    public string LauncherLabel { get; set; } = "Ask Facilio AI";
    public string Title { get; set; } = "Facilio AI";
    public string Subtitle { get; set; } = "AI assistant";
    public string Heading { get; set; } = "What can I help with?";
    public string Intro { get; set; } = string.Empty;
    public List<SiteAssistantCard> Cards { get; set; } = [];
    public SiteLink? PrimaryLink { get; set; }
    public SiteLink? SecondaryLink { get; set; }
    public string PrivacyHref { get; set; } = "/privacy-policy";

    /// <summary>Keyword answers the public assistant gives; edited in Site content.</summary>
    public List<SiteAssistantAnswer> Knowledge { get; set; } = [];
    public string Fallback { get; set; } = string.Empty;
}

public sealed class SiteAnalytics
{
    public string GtmId { get; set; } = string.Empty;

    /// <summary>Tag Manager only loads on these hosts, so local and staging traffic stays out.</summary>
    public List<string> Hosts { get; set; } = [];
}

public sealed class SiteSettings
{
    public string Logo { get; set; } = string.Empty;
    public string LogoAlt { get; set; } = "Facilio";
    public SiteAnnouncement Announcement { get; set; } = new();
    public SiteLink PrimaryCta { get; set; } = new() { Label = "Book a demo", Href = "/request-demo" };
    public SiteSecondaryLink SecondaryCta { get; set; } = new() { Label = "Contact us", MobileLabel = "Contact", Href = "/contact" };
    public SiteLink PricingLink { get; set; } = new() { Label = "Pricing", Href = "/pricing" };
    public List<SiteAgent> Agents { get; set; } = [];
    public SiteAssistantSettings Assistant { get; set; } = new();
    public SiteAnalytics Analytics { get; set; } = new();

    /// <summary>Replaced files: original path → new URL, applied to every page.</summary>
    public Dictionary<string, string> Media { get; set; } = [];

    /// <summary>Old addresses → current page path (from the live site's redirects). Answered with a 301.</summary>
    public Dictionary<string, string> Redirects { get; set; } = [];
}

public sealed class SiteNavPage
{
    public string Name { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteNavLink
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
    public string Icon { get; set; } = string.Empty;
    public string? Tile { get; set; }
    public string? Badge { get; set; }
    public string? BadgeKind { get; set; }
    public int? IconSize { get; set; }
    public List<SiteNavPage>? Pages { get; set; }
}

public sealed class SiteNavMore
{
    public string Label { get; set; } = "Learn more";
    public string SrLabel { get; set; } = string.Empty;
    public string Href { get; set; } = string.Empty;
}

public sealed class SiteNavSection
{
    public string Label { get; set; } = string.Empty;
    public string Icon { get; set; } = string.Empty;
    public string? Badge { get; set; }
    public string? BadgeKind { get; set; }
    public List<SiteNavLink> Links { get; set; } = [];
    public List<SiteNavLink>? Agents { get; set; }
    public SiteNavMore? More { get; set; }
}

public sealed class SiteNavGroup
{
    public string Overline { get; set; } = string.Empty;
    public bool Ruled { get; set; }
    public List<SiteNavSection> Sections { get; set; } = [];
}

/// <summary>A top-level header entry: a plain link, a link list, or grouped menus.</summary>
public sealed class SiteNavItem
{
    public string Label { get; set; } = string.Empty;
    public string? Href { get; set; }
    public List<SiteNavLink>? Links { get; set; }
    public List<SiteNavGroup>? Groups { get; set; }
}

/// <summary>Everything the header, announcement bar and assistant need, in one call.</summary>
public sealed class SiteConfigDto
{
    public SiteSettings Settings { get; set; } = new();
    public List<SiteNavItem> Navigation { get; set; } = [];
}

public sealed class SiteMediaItem
{
    public string Url { get; set; } = string.Empty;
    public long Size { get; set; }
    public string Type { get; set; } = "image";
}

// ── Forms and assistant ──────────────────────────────────────────────────

public sealed class SiteSubmissionRequest
{
    public string Kind { get; set; } = "contact";
    public string FormId { get; set; } = string.Empty;
    public string PagePath { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public Dictionary<string, string>? Fields { get; set; }

    /// <summary>Honeypot: a field people never see. Bots fill it in.</summary>
    public string? Website { get; set; }
}

public sealed class SiteSubmissionResult
{
    public Guid Id { get; set; }
    public string Message { get; set; } = string.Empty;
}

public sealed class SiteSubmissionStatusRequest
{
    public string Status { get; set; } = "new";
}

public sealed class SiteSubmissionPage
{
    public IReadOnlyList<Entities.SiteSubmission> Items { get; set; } = [];
    public int Total { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
}

public sealed class SiteAssistantRequest
{
    public string Question { get; set; } = string.Empty;
}

public sealed class SiteAssistantReply
{
    public string Answer { get; set; } = string.Empty;
    public SiteLink? Link { get; set; }
}
