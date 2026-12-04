namespace Facilio.Model.Entities;

/// <summary>One public website page (table site_pages, V014).</summary>
public sealed class SitePageRecord
{
    public Guid Id { get; set; }
    public string Path { get; set; } = "/";
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Template { get; set; } = "standard";
    public bool ShowAnnouncement { get; set; } = true;
    public bool ShowHeader { get; set; } = true;
    public string LayoutClass { get; set; } = string.Empty;

    /// <summary>Serialized <c>SiteHead</c>: canonical, meta, links, styles, inline CSS, JSON-LD.</summary>
    public string HeadJson { get; set; } = "{}";

    public string BodyHtml { get; set; } = string.Empty;
    public string Status { get; set; } = "published";

    /// <summary>SHA-256 of the seed file this row came from; null once nothing seeded it.</summary>
    public string? SeedHash { get; set; }

    public int Version { get; set; } = 1;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    /// <summary>Set when a console user saves the page; seed refreshes stop touching it.</summary>
    public Guid? UpdatedBy { get; set; }
}

/// <summary>A JSON document such as the header navigation or the site settings.</summary>
public sealed class SiteSettingRecord
{
    public string SettingKey { get; set; } = string.Empty;
    public string ValueJson { get; set; } = "{}";
    public string? SeedHash { get; set; }
    public DateTime UpdatedAt { get; set; }
    public Guid? UpdatedBy { get; set; }
}

/// <summary>A form sent from the public website (demo, pricing, contact, webinar...).</summary>
public sealed class SiteSubmission
{
    public Guid Id { get; set; }
    public string Kind { get; set; } = "contact";
    public string FormId { get; set; } = string.Empty;
    public string PagePath { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Company { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string? FieldsJson { get; set; }
    public Guid? DemoRequestId { get; set; }
    public string Status { get; set; } = "new";
    public string IpHash { get; set; } = string.Empty;
    public string UserAgent { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}
