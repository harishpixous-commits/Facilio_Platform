namespace Facilio.Model.Dtos;

public sealed class LedgerAccountCreateRequest
{
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public string AccountType { get; set; } = "ASSET";
    public Guid? ParentAccountId { get; set; }
}

public sealed class LedgerAccountUpdateRequest
{
    public string AccountName { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}

public sealed class JournalLineInput
{
    public Guid AccountId { get; set; }
    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    public string? Description { get; set; }
}

public sealed class JournalEntryCreateRequest
{
    public DateTime? EntryDate { get; set; }
    public string? Description { get; set; }
    public string SourceType { get; set; } = "manual";
    public string? SourceReference { get; set; }
    /// <summary>Replay-safe key: the same key returns the original entry.</summary>
    public string? IdempotencyKey { get; set; }
    public Guid? BuildingId { get; set; }
    public List<JournalLineInput> Lines { get; set; } = [];
}

public sealed class JournalLineDto
{
    public Guid AccountId { get; set; }
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    public string? Description { get; set; }
}

public sealed class JournalEntryDto
{
    public Guid Id { get; set; }
    public string JournalNo { get; set; } = string.Empty;
    public string JournalRef { get; set; } = string.Empty;
    public DateTime EntryDate { get; set; }
    public string? Description { get; set; }
    public string SourceType { get; set; } = string.Empty;
    public string? SourceReference { get; set; }
    public Guid? BuildingId { get; set; }
    public Guid? ReversalOf { get; set; }
    public DateTime PostedAt { get; set; }
    public decimal TotalDebit { get; set; }
    public decimal TotalCredit { get; set; }
    public List<JournalLineDto> Lines { get; set; } = [];
}

public sealed class TrialBalanceRow
{
    public Guid AccountId { get; set; }
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public string AccountType { get; set; } = string.Empty;
    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    /// <summary>Debit minus credit: positive = debit balance.</summary>
    public decimal Balance { get; set; }
}

public sealed class TrialBalanceReport
{
    public DateTime AsOf { get; set; }
    public List<TrialBalanceRow> Rows { get; set; } = [];
    public decimal TotalDebit { get; set; }
    public decimal TotalCredit { get; set; }
    public bool Balanced { get; set; }
}

public sealed class ReverseEntryRequest
{
    public string? Reason { get; set; }
}

public sealed class ReasonNoteRequest
{
    public string? Note { get; set; }
}

public sealed class QuotationItemsRequest
{
    public List<QuotationItemDto> Items { get; set; } = [];
    public decimal DiscountPct { get; set; }
    public decimal TaxPct { get; set; } = 18;
}

public sealed class RefundRequest
{
    public decimal Amount { get; set; }
    public string? Reason { get; set; }
}

public sealed class AllocationDraftRequest
{
    public Guid CustomerId { get; set; }
    public Guid SpaceId { get; set; }
    public Guid? QuotationId { get; set; }
    public Guid? RequirementId { get; set; }
}

public sealed class AccountStatementRow
{
    public Guid EntryId { get; set; }
    public string JournalNo { get; set; } = string.Empty;
    public DateTime EntryDate { get; set; }
    public string? Description { get; set; }
    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    public decimal RunningBalance { get; set; }
}

public sealed class AccountStatementReport
{
    public Guid AccountId { get; set; }
    public string AccountCode { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public decimal OpeningBalance { get; set; }
    public decimal ClosingBalance { get; set; }
    public List<AccountStatementRow> Rows { get; set; } = [];
}

public sealed class ProfitAndLossReport
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public List<TrialBalanceRow> Income { get; set; } = [];
    public List<TrialBalanceRow> Expense { get; set; } = [];
    public decimal TotalIncome { get; set; }
    public decimal TotalExpense { get; set; }
    public decimal NetProfit { get; set; }
}

public sealed class CashFlowReport
{
    public DateTime From { get; set; }
    public DateTime To { get; set; }
    public decimal Inflow { get; set; }
    public decimal Outflow { get; set; }
    public decimal Net { get; set; }
    public List<TrialBalanceRow> CashAccounts { get; set; } = [];
}
