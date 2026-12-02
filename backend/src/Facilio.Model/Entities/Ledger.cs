using Facilio.Model.Common;

namespace Facilio.Model.Entities;

/// <summary>
/// Per-org chart of accounts (V010). account_code and account_type are
/// immutable after creation; only the display name and active flag change.
/// </summary>
[Table("ledger_accounts", EntityTraits.OrgScoped | EntityTraits.Audit | EntityTraits.CreatedBy)]
public sealed class LedgerAccount : Entity
{
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    /// <summary>ASSET, LIABILITY, EQUITY, INCOME or EXPENSE.</summary>
    public string AccountType { get; set; } = "ASSET";
    public string? CategoryCode { get; set; }
    public Guid? ParentAccountId { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsSystem { get; set; }
}

/// <summary>
/// A posted journal entry. Rows are immutable: corrections are made by posting
/// a reversing entry (<see cref="ReversalOf"/>), never by editing or deleting.
/// </summary>
[Table("ledger_entries", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class LedgerEntry : Entity
{
    public string JournalNo { get; set; } = string.Empty;
    /// <summary>Stable reference carried by a reversal pair.</summary>
    public string JournalRef { get; set; } = string.Empty;
    public DateTime EntryDate { get; set; }
    public string? Description { get; set; }
    /// <summary>manual, invoice, payment, refund, expense, transfer or reversal.</summary>
    public string SourceType { get; set; } = "manual";
    public string? SourceReference { get; set; }
    public string? SourceIdempotencyKey { get; set; }
    public string? SourcePayloadHash { get; set; }
    public Guid? ReversalOf { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? PostedBy { get; set; }
    public DateTime PostedAt { get; set; }
}

[Table("ledger_entry_lines", EntityTraits.OrgScoped | EntityTraits.CreatedOnly)]
public sealed class LedgerEntryLine : Entity
{
    public Guid EntryId { get; set; }
    public Guid AccountId { get; set; }
    public int LineNo { get; set; }
    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    public string? Description { get; set; }
}
