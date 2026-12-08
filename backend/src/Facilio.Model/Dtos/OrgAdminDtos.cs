namespace Facilio.Model.Dtos;

// ---- Settings › Organisation (/api/v1/organisation, milestone L, V053) ----

public sealed class OrgModuleDto
{
    public string Key { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    /// <summary>The screens it covers, for the person deciding.</summary>
    public string Covers { get; set; } = string.Empty;
    public bool Enabled { get; set; }
}

public sealed class OrgModulesRequest
{
    public List<OrgModuleToggle> Items { get; set; } = [];
}

public sealed class OrgModuleToggle
{
    public string? Key { get; set; }
    public bool Enabled { get; set; }
}

public sealed class NumberFormatDto
{
    /// <summary>"table.column", e.g. maintenance_tasks.task_no.</summary>
    public string DocType { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public string Prefix { get; set; } = string.Empty;
    public int Pad { get; set; }
    public bool Yearly { get; set; }
    /// <summary>True when the organisation changed it from the default.</summary>
    public bool Custom { get; set; }
    public string Example { get; set; } = string.Empty;
    public string? LastIssued { get; set; }
}

public sealed class NumberFormatRequest
{
    public string? DocType { get; set; }
    public string? Prefix { get; set; }
    public int? Pad { get; set; }
    public bool? Yearly { get; set; }
    /// <summary>Go back to the built-in format.</summary>
    public bool Reset { get; set; }
}

public sealed class BrandingDto
{
    public string DisplayName { get; set; } = string.Empty;
    public string? LegalName { get; set; }
    public string? Gstin { get; set; }
    public string? Address { get; set; }
    public string? SupportEmail { get; set; }
    public string? SupportPhone { get; set; }
    public string? Website { get; set; }
    public Guid? LogoFileId { get; set; }
    public string? LogoUrl { get; set; }
    public string AccentColor { get; set; } = "#0e3aab";
    public string? EmailFooter { get; set; }
}

public sealed class BrandingRequest
{
    public string? DisplayName { get; set; }
    public string? LegalName { get; set; }
    public string? Gstin { get; set; }
    public string? Address { get; set; }
    public string? SupportEmail { get; set; }
    public string? SupportPhone { get; set; }
    public string? Website { get; set; }
    public Guid? LogoFileId { get; set; }
    public bool RemoveLogo { get; set; }
    public string? AccentColor { get; set; }
    public string? EmailFooter { get; set; }
}

/// <summary>What emails and passes are dressed in.</summary>
public sealed record EmailBrand(string Name, string Accent, string? Footer);
