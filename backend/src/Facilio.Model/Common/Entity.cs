namespace Facilio.Model.Common;

/// <summary>
/// Persistence traits of a table. The repository uses them to decide which
/// standard columns exist, so one implementation covers all 64 tables.
/// </summary>
[Flags]
public enum EntityTraits
{
    None = 0,
    /// <summary>Table has org_id and every query is scoped by it.</summary>
    OrgScoped = 1,
    /// <summary>Table has archived_at and deleted_at; delete is a soft delete.</summary>
    SoftDelete = 2,
    /// <summary>Table has created_at and updated_at.</summary>
    Audit = 4,
    /// <summary>Table has created_by.</summary>
    CreatedBy = 8,
    /// <summary>Table keeps its own human number (code, quote_no...).</summary>
    Numbered = 16,
    /// <summary>Table has created_at but no updated_at (event and log rows).</summary>
    CreatedOnly = 32
}

[AttributeUsage(AttributeTargets.Class, AllowMultiple = false)]
public sealed class TableAttribute(string name, EntityTraits traits = EntityTraits.OrgScoped | EntityTraits.Audit) : Attribute
{
    public string Name { get; } = name;
    public EntityTraits Traits { get; } = traits;
    public bool Has(EntityTraits trait) => Traits.HasFlag(trait);
}

/// <summary>Excludes a property from the generated column list.</summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class IgnoreColumnAttribute : Attribute;

/// <summary>Base for every persisted record. Only the columns declared by the
/// table's <see cref="EntityTraits"/> are written or read.</summary>
public abstract class Entity
{
    public Guid Id { get; set; }
    public Guid OrgId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public Guid? CreatedBy { get; set; }
    public DateTime? ArchivedAt { get; set; }
    public DateTime? DeletedAt { get; set; }
}

/// <summary>One page of a list endpoint (API doc 06 section 1).</summary>
public sealed class PagedResult<T>
{
    public IReadOnlyList<T> Items { get; set; } = [];
    public int Total { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }
    public int Pages => PageSize <= 0 ? 0 : (int)Math.Ceiling(Total / (double)PageSize);
}

/// <summary>Filter, sort and paginate parameters shared by every list endpoint.</summary>
public sealed class ListQuery
{
    private static readonly int[] AllowedSizes = [5, 10, 20, 50];

    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
    public string? Sort { get; set; }
    public string? Dir { get; set; }
    public string? Search { get; set; }
    public Guid? BuildingId { get; set; }
    /// <summary>Column -> value filters; unknown columns are ignored by the repository.</summary>
    public Dictionary<string, string> Filters { get; set; } = [];

    public int SafePage => Page < 1 ? 1 : Page;
    public int SafePageSize => AllowedSizes.Contains(PageSize) ? PageSize : 20;
    public bool Descending => string.Equals(Dir, "desc", StringComparison.OrdinalIgnoreCase);
}

/// <summary>Uniform error payload: code, message, field errors (API doc 06 section 1).</summary>
public sealed class ApiError
{
    public string Code { get; set; } = "error";
    public string Message { get; set; } = string.Empty;
    public IDictionary<string, string>? FieldErrors { get; set; }
    public string? TraceId { get; set; }
}
