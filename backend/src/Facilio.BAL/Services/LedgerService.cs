using System.Security.Cryptography;
using System.Text;
using Facilio.DAL;
using Facilio.Model.Common;
using Facilio.Model.Constants;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;

namespace Facilio.BAL.Services;

/// <summary>
/// Double-entry general ledger, ported from MetanicPlatform
/// (capabilities/accounts/ledger) onto the Facilio org/building model.
///
/// Invariants enforced here, on top of the DB constraints in V010:
///  * sum(debit) == sum(credit) per journal entry, and the entry is non-zero
///  * every account referenced belongs to the same org and is active
///  * amounts fit DECIMAL(14,2): finite, two decimals, |value| <= 999,999,999,999.99
///  * entries are immutable: corrections post a reversing entry
///  * a source + idempotency key can post at most once, and replaying it with
///    different content is rejected
/// </summary>
public sealed class LedgerService(
    CrudRepository<LedgerAccount> accounts,
    CrudRepository<LedgerEntry> entries,
    LedgerRepository ledger,
    NumberingService numbering,
    AuditService audit)
{
    private const decimal MaxAmount = 999999999999.99m;
    private static readonly string[] AccountTypes = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

    // ── Chart of accounts ──────────────────────────────────────────────────
    public Task<PagedResult<LedgerAccount>> ListAccountsAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => accounts.ListAsync(orgId, query, ct: ct);

    public async Task<ServiceResult<LedgerAccount>> CreateAccountAsync(Guid orgId, Guid userId,
        LedgerAccountCreateRequest request, CancellationToken ct = default)
    {
        var code = (request.AccountCode ?? string.Empty).Trim().ToUpperInvariant();
        var name = (request.AccountName ?? string.Empty).Trim();
        var type = (request.AccountType ?? string.Empty).Trim().ToUpperInvariant();

        if (code.Length is 0 or > 24)
            return ServiceResult<LedgerAccount>.Fail("invalid_code", "Account code is required (max 24 characters).", 400);
        if (name.Length is 0 or > 120)
            return ServiceResult<LedgerAccount>.Fail("invalid_name", "Account name is required (max 120 characters).", 400);
        if (!AccountTypes.Contains(type))
            return ServiceResult<LedgerAccount>.Fail("invalid_type",
                "Account type must be ASSET, LIABILITY, EQUITY, INCOME or EXPENSE.", 400,
                new Dictionary<string, string> { ["account_type"] = "Unsupported account type." });

        if (request.ParentAccountId is { } parentId &&
            await accounts.GetAsync(orgId, parentId, ct) is null)
            return ServiceResult<LedgerAccount>.Fail("invalid_parent", "Parent account not found.", 404);

        var existing = await accounts.ListAsync(orgId,
            new ListQuery { PageSize = 5, Filters = { ["account_code"] = code } }, ct: ct);
        if (existing.Total > 0)
            return ServiceResult<LedgerAccount>.Fail("code_taken", $"Account code {code} already exists.", 409,
                new Dictionary<string, string> { ["account_code"] = "Already used." });

        var account = await accounts.InsertAsync(new LedgerAccount
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            AccountCode = code,
            AccountName = name,
            AccountType = type,
            CategoryCode = code,
            ParentAccountId = request.ParentAccountId,
            IsActive = true,
            CreatedBy = userId
        }, ct);

        await audit.WriteAsync(orgId, userId, "ledger", "created", "ledger_accounts", account.Id,
            $"Added ledger account {code} — {name}", ct: ct);
        return ServiceResult<LedgerAccount>.Success(account);
    }

    /// <summary>Light edit only: code and type are immutable once journaled.</summary>
    public async Task<ServiceResult<LedgerAccount>> UpdateAccountAsync(Guid orgId, Guid userId, Guid id,
        LedgerAccountUpdateRequest request, CancellationToken ct = default)
    {
        var account = await accounts.GetAsync(orgId, id, ct);
        if (account is null) return ServiceResult<LedgerAccount>.Fail("not_found", "Account not found.", 404);

        var name = (request.AccountName ?? string.Empty).Trim();
        if (name.Length is 0 or > 120)
            return ServiceResult<LedgerAccount>.Fail("invalid_name", "Account name is required.", 400);
        if (account.IsSystem && !request.IsActive)
            return ServiceResult<LedgerAccount>.Fail("system_account",
                "System accounts are used by automatic postings and cannot be deactivated.", 409);

        account.AccountName = name;
        account.IsActive = request.IsActive;
        await accounts.UpdateAsync(account, ct);
        await audit.WriteAsync(orgId, userId, "ledger", "updated", "ledger_accounts", account.Id,
            $"Edited ledger account {account.AccountCode}", ct: ct);
        return ServiceResult<LedgerAccount>.Success(account);
    }

    // ── Journal entries ────────────────────────────────────────────────────
    public Task<PagedResult<LedgerEntry>> ListEntriesAsync(Guid orgId, ListQuery query,
        CancellationToken ct = default) => entries.ListAsync(orgId, query, ct: ct);

    public async Task<ServiceResult<JournalEntryDto>> GetEntryAsync(Guid orgId, Guid id,
        CancellationToken ct = default)
    {
        var entry = await entries.GetAsync(orgId, id, ct);
        if (entry is null) return ServiceResult<JournalEntryDto>.Fail("not_found", "Journal entry not found.", 404);
        return ServiceResult<JournalEntryDto>.Success(await ToDtoAsync(orgId, entry, ct));
    }

    public async Task<ServiceResult<JournalEntryDto>> PostAsync(Guid orgId, Guid userId,
        JournalEntryCreateRequest request, CancellationToken ct = default)
    {
        var entryDate = (request.EntryDate ?? DateTime.UtcNow.Date).Date;
        var sourceType = (request.SourceType ?? "manual").Trim().ToLowerInvariant();
        var sourceReference = string.IsNullOrWhiteSpace(request.SourceReference) ? null : request.SourceReference.Trim();
        var idempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey) ? null : request.IdempotencyKey.Trim();

        var lines = request.Lines ?? [];
        var validation = ValidateLines(lines);
        if (validation is not null) return validation;

        foreach (var line in lines)
            if (await ResolveAccountAsync(orgId, line.AccountId, ct) is null)
                return ServiceResult<JournalEntryDto>.Fail("invalid_account",
                    "Every journal line needs an active account in this organisation.", 400);

        var payloadHash = PayloadHash(entryDate, request.Description, lines);

        if (idempotencyKey is not null && sourceReference is not null)
        {
            var prior = await ledger.FindBySourceAsync(orgId, sourceType, sourceReference, idempotencyKey, ct);
            if (prior is not null)
            {
                if (!string.Equals(prior.SourcePayloadHash, payloadHash, StringComparison.Ordinal))
                    return ServiceResult<JournalEntryDto>.Fail("idempotency_conflict",
                        "That idempotency key was already used with different journal content.", 409);
                return ServiceResult<JournalEntryDto>.Success(await ToDtoAsync(orgId, prior, ct));
            }
        }

        var written = await WriteAsync(orgId, userId, new LedgerEntry
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            EntryDate = entryDate,
            Description = request.Description?.Trim(),
            SourceType = sourceType,
            SourceReference = sourceReference,
            SourceIdempotencyKey = idempotencyKey,
            SourcePayloadHash = payloadHash,
            BuildingId = request.BuildingId,
            PostedBy = userId,
            PostedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        }, lines, ct: ct);

        if (!written.Ok) return ServiceResult<JournalEntryDto>.Fail(written.Code!, written.Message!, written.Status ?? 400);
        return ServiceResult<JournalEntryDto>.Success(await ToDtoAsync(orgId, written.Value!, ct));
    }

    /// <summary>
    /// Posts the mirror of a journal entry. The original row is never changed;
    /// both entries carry the same journal_ref so the pair stays traceable.
    /// </summary>
    public async Task<ServiceResult<JournalEntryDto>> ReverseAsync(Guid orgId, Guid userId, Guid id,
        string? reason = null, CancellationToken ct = default)
    {
        var original = await entries.GetAsync(orgId, id, ct);
        if (original is null) return ServiceResult<JournalEntryDto>.Fail("not_found", "Journal entry not found.", 404);
        if (original.ReversalOf is not null)
            return ServiceResult<JournalEntryDto>.Fail("reversal_of_reversal",
                "A reversing entry cannot itself be reversed; post a correcting entry instead.", 409);

        var existing = await entries.ListAsync(orgId,
            new ListQuery { PageSize = 5, Filters = { ["reversal_of"] = id.ToString() } }, ct: ct);
        if (existing.Total > 0)
            return ServiceResult<JournalEntryDto>.Fail("already_reversed",
                "This entry already has a reversing entry.", 409);

        var lines = (await ledger.LinesAsync(orgId, id, ct))
            .Select(l => new JournalLineInput
            {
                AccountId = l.AccountId,
                Debit = l.Credit,
                Credit = l.Debit,
                Description = l.Description
            }).ToList();

        var wrote = await WriteAsync(orgId, userId, new LedgerEntry
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            JournalRef = original.JournalRef,
            EntryDate = DateTime.UtcNow.Date,
            Description = string.IsNullOrWhiteSpace(reason)
                ? $"Reversal of {original.JournalNo}"
                : $"Reversal of {original.JournalNo}: {reason.Trim()}",
            SourceType = "reversal",
            SourceReference = original.Id.ToString(),
            ReversalOf = original.Id,
            BuildingId = original.BuildingId,
            PostedBy = userId,
            PostedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        }, lines, ct: ct);

        if (!wrote.Ok) return ServiceResult<JournalEntryDto>.Fail(wrote.Code!, wrote.Message!, wrote.Status ?? 400);
        return ServiceResult<JournalEntryDto>.Success(await ToDtoAsync(orgId, wrote.Value!, ct));
    }

    // ── Reports ───────────────────────────────────────────────────────────
    public async Task<TrialBalanceReport> GetTrialBalanceAsync(Guid orgId, DateTime? asOf = null,
        CancellationToken ct = default)
    {
        var date = (asOf ?? DateTime.UtcNow.Date).Date;
        var rows = await ledger.TrialBalanceAsync(orgId, date, ct);
        var report = new TrialBalanceReport
        {
            AsOf = date,
            Rows = rows.ToList(),
            TotalDebit = rows.Sum(r => r.Debit),
            TotalCredit = rows.Sum(r => r.Credit)
        };
        report.Balanced = Math.Round(report.TotalDebit, 2) == Math.Round(report.TotalCredit, 2);
        return report;
    }

    public async Task<ServiceResult<AccountStatementReport>> GetStatementAsync(Guid orgId, Guid accountId,
        DateTime from, DateTime to, CancellationToken ct = default)
    {
        var account = await accounts.GetAsync(orgId, accountId, ct);
        if (account is null) return ServiceResult<AccountStatementReport>.Fail("not_found", "Account not found.", 404);

        var start = from.Date;
        var end = to.Date;
        if (end < start)
            return ServiceResult<AccountStatementReport>.Fail("invalid_range", "The end date is before the start date.", 400);

        var opening = await ledger.BalanceBeforeAsync(orgId, accountId, start, ct);
        var running = opening;
        var rows = new List<AccountStatementRow>();
        foreach (var row in await ledger.StatementRowsAsync(orgId, accountId, start, end, ct))
        {
            running += row.Debit - row.Credit;
            row.RunningBalance = running;
            rows.Add(row);
        }

        return ServiceResult<AccountStatementReport>.Success(new AccountStatementReport
        {
            AccountId = accountId,
            AccountCode = account.AccountCode,
            AccountName = account.AccountName,
            From = start,
            To = end,
            OpeningBalance = opening,
            ClosingBalance = running,
            Rows = rows
        });
    }

    public async Task<ProfitAndLossReport> GetProfitAndLossAsync(Guid orgId, DateTime from, DateTime to,
        CancellationToken ct = default)
    {
        var rows = await ledger.TrialBalanceAsync(orgId, to.Date, ct);
        var income = rows.Where(r => r.AccountType == "INCOME" && r.Balance != 0)
            .Select(r => WithBalance(r, -r.Balance)).ToList();
        var expense = rows.Where(r => r.AccountType == "EXPENSE" && r.Balance != 0)
            .Select(r => WithBalance(r, r.Balance)).ToList();

        return new ProfitAndLossReport
        {
            From = from.Date,
            To = to.Date,
            Income = income,
            Expense = expense,
            TotalIncome = income.Sum(r => r.Balance),
            TotalExpense = expense.Sum(r => r.Balance),
            NetProfit = income.Sum(r => r.Balance) - expense.Sum(r => r.Balance)
        };
    }

    public async Task<CashFlowReport> GetCashFlowAsync(Guid orgId, DateTime from, DateTime to,
        CancellationToken ct = default)
    {
        var rows = await ledger.TrialBalanceAsync(orgId, to.Date, ct);
        var cash = rows.Where(r => r.AccountType == "ASSET" &&
            (r.AccountCode == "CASH" || r.AccountCode == "BANK")).ToList();
        return new CashFlowReport
        {
            From = from.Date,
            To = to.Date,
            Inflow = cash.Sum(r => r.Debit) - cash.Sum(r => r.Credit) + cash.Sum(r => r.Credit),
            Outflow = cash.Sum(r => r.Credit),
            Net = cash.Sum(r => r.Balance),
            CashAccounts = cash
        };
    }

    // ── Posting rules (Metanic's ledger postings, in Facilio terms) ────────
    /// <summary>
    /// Invoice issued: debit rent receivable for the billed amount, credit the
    /// income account for the net of discount and GST payable for the tax. The
    /// carried-forward previous due is excluded so it is never counted twice.
    /// </summary>
    public async Task<ServiceResult<JournalEntryDto>> PostInvoiceIssuedAsync(Guid orgId, Guid userId,
        Invoice invoice, CancellationToken ct = default)
    {
        var amount = invoice.GrandTotal - invoice.PreviousDue;
        if (amount <= 0) return ServiceResult<JournalEntryDto>.Success(new JournalEntryDto());

        var receivable = await RequireAccountAsync(orgId, "RENT_RECEIVABLE", ct);
        var income = await RequireAccountAsync(orgId, "RENT_INCOME", ct);
        var gst = await RequireAccountAsync(orgId, "GST_PAYABLE", ct);
        if (receivable is null || income is null || gst is null)
            return ServiceResult<JournalEntryDto>.Fail("chart_incomplete",
                "The chart of accounts is missing a posting account for invoices.", 409);

        var lines = new List<JournalLineInput> { new() { AccountId = receivable.Id, Debit = amount } };
        if (invoice.TaxAmount > 0) lines.Add(new() { AccountId = gst.Id, Credit = invoice.TaxAmount });
        lines.Add(new() { AccountId = income.Id, Credit = amount - invoice.TaxAmount });

        return await PostAsync(orgId, userId, new JournalEntryCreateRequest
        {
            EntryDate = invoice.BillDate,
            Description = $"Invoice {invoice.InvoiceNo}",
            SourceType = "invoice",
            SourceReference = invoice.Id.ToString(),
            IdempotencyKey = "issued",
            BuildingId = invoice.BuildingId,
            Lines = lines
        }, ct);
    }

    /// <summary>Payment received: debit cash (or bank) and credit receivable.</summary>
    public async Task<ServiceResult<JournalEntryDto>> PostPaymentReceivedAsync(Guid orgId, Guid userId,
        Payment payment, CancellationToken ct = default)
    {
        if (payment.Amount <= 0) return ServiceResult<JournalEntryDto>.Success(new JournalEntryDto());

        var cashCode = payment.Method is "cash" or "upi" ? "CASH" : "BANK";
        var cash = await RequireAccountAsync(orgId, cashCode, ct);
        var receivable = await RequireAccountAsync(orgId, "RENT_RECEIVABLE", ct);
        if (cash is null || receivable is null)
            return ServiceResult<JournalEntryDto>.Fail("chart_incomplete",
                "The chart of accounts is missing a posting account for payments.", 409);

        return await PostAsync(orgId, userId, new JournalEntryCreateRequest
        {
            EntryDate = payment.PaidOn ?? DateTime.UtcNow.Date,
            Description = $"Payment {payment.PaymentNo}",
            SourceType = "payment",
            SourceReference = payment.Id.ToString(),
            IdempotencyKey = "received",
            Lines =
            [
                new() { AccountId = cash.Id, Debit = payment.Amount },
                new() { AccountId = receivable.Id, Credit = payment.Amount }
            ]
        }, ct);
    }

    /// <summary>Refund: debit receivable and credit the refunding cash account.</summary>
    public async Task<ServiceResult<JournalEntryDto>> PostRefundAsync(Guid orgId, Guid userId, Refund refund,
        string cashCode = "CASH", CancellationToken ct = default)
    {
        if (refund.Amount <= 0) return ServiceResult<JournalEntryDto>.Success(new JournalEntryDto());

        var cash = await RequireAccountAsync(orgId, cashCode, ct);
        var receivable = await RequireAccountAsync(orgId, "RENT_RECEIVABLE", ct);
        if (cash is null || receivable is null)
            return ServiceResult<JournalEntryDto>.Fail("chart_incomplete",
                "The chart of accounts is missing a posting account for refunds.", 409);

        return await PostAsync(orgId, userId, new JournalEntryCreateRequest
        {
            EntryDate = DateTime.UtcNow.Date,
            Description = $"Refund {refund.Id}",
            SourceType = "refund",
            SourceReference = refund.Id.ToString(),
            IdempotencyKey = "refunded",
            Lines =
            [
                new() { AccountId = receivable.Id, Debit = refund.Amount },
                new() { AccountId = cash.Id, Credit = refund.Amount }
            ]
        }, ct);
    }

    // ── Internals ─────────────────────────────────────────────────────────
    private async Task<ServiceResult<LedgerEntry>> WriteAsync(Guid orgId, Guid userId, LedgerEntry entry,
        List<JournalLineInput> lines, CancellationToken ct = default)
    {
        var journalNo = await numbering.NextAsync(orgId, "ledger_entries", "journal_no", "JE", 6, false, ct);
        entry.JournalNo = journalNo;
        if (string.IsNullOrWhiteSpace(entry.JournalRef)) entry.JournalRef = journalNo;

        var rows = lines.Select((line, index) => new LedgerEntryLine
        {
            Id = Guid.NewGuid(),
            OrgId = orgId,
            EntryId = entry.Id,
            AccountId = line.AccountId,
            LineNo = index + 1,
            Debit = line.Debit,
            Credit = line.Credit,
            Description = line.Description?.Trim(),
            CreatedAt = DateTime.UtcNow
        }).ToList();

        try
        {
            await ledger.InsertEntryAsync(entry, rows, ct);
        }
        catch (DuplicateLedgerEntryException)
        {
            return ServiceResult<LedgerEntry>.Fail("duplicate_entry",
                "This journal entry was already posted.", 409);
        }

        var total = lines.Sum(l => l.Debit);
        await audit.WriteAsync(orgId, userId, "ledger", "posted", "ledger_entries", entry.Id,
            $"Posted {journalNo} for ₹{total:N2} ({entry.SourceType})", ct: ct);
        return ServiceResult<LedgerEntry>.Success(entry);
    }

    private static ServiceResult<JournalEntryDto>? ValidateLines(List<JournalLineInput> lines)
    {
        if (lines.Count < 2)
            return ServiceResult<JournalEntryDto>.Fail("too_few_lines",
                "A journal entry needs at least two lines.", 400);

        foreach (var line in lines)
        {
            foreach (var amount in new[] { line.Debit, line.Credit })
            {
                if (Math.Abs(amount) > MaxAmount)
                    return ServiceResult<JournalEntryDto>.Fail("amount_too_large",
                        "A journal amount must be at most 999,999,999,999.99.", 400);
                if (decimal.Round(amount, 2) != amount)
                    return ServiceResult<JournalEntryDto>.Fail("too_many_decimals",
                        "Journal amounts are limited to two decimals.", 400);
                if (amount < 0)
                    return ServiceResult<JournalEntryDto>.Fail("negative_amount",
                        "Debit and credit amounts cannot be negative.", 400);
            }
            if (line.Debit > 0 && line.Credit > 0)
                return ServiceResult<JournalEntryDto>.Fail("both_sides",
                    "A line is either a debit or a credit, never both.", 400);
            if (line.Debit == 0 && line.Credit == 0)
                return ServiceResult<JournalEntryDto>.Fail("zero_line",
                    "Every line needs a debit or a credit amount.", 400);
        }

        var debit = Math.Round(lines.Sum(l => l.Debit), 2);
        var credit = Math.Round(lines.Sum(l => l.Credit), 2);
        if (debit != credit)
            return ServiceResult<JournalEntryDto>.Fail("unbalanced",
                $"Debits (₹{debit:N2}) and credits (₹{credit:N2}) must be equal.", 400);
        if (debit == 0)
            return ServiceResult<JournalEntryDto>.Fail("zero_entry",
                "A journal entry cannot be zero.", 400);
        return null;
    }

    private async Task<LedgerAccount?> ResolveAccountAsync(Guid orgId, Guid accountId, CancellationToken ct)
    {
        var account = await accounts.GetAsync(orgId, accountId, ct);
        return account is { IsActive: true } ? account : null;
    }

    private async Task<LedgerAccount?> RequireAccountAsync(Guid orgId, string code, CancellationToken ct)
    {
        var found = await accounts.ListAsync(orgId,
            new ListQuery { PageSize = 5, Filters = { ["account_code"] = code } }, ct: ct);
        if (found.Items.FirstOrDefault() is { } account) return account;

        await ledger.EnsureChartAsync(orgId, ct);
        found = await accounts.ListAsync(orgId,
            new ListQuery { PageSize = 5, Filters = { ["account_code"] = code } }, ct: ct);
        return found.Items.FirstOrDefault();
    }

    private async Task<JournalEntryDto> ToDtoAsync(Guid orgId, LedgerEntry entry, CancellationToken ct)
    {
        var lines = await ledger.LinesAsync(orgId, entry.Id, ct);
        return new JournalEntryDto
        {
            Id = entry.Id,
            JournalNo = entry.JournalNo,
            JournalRef = entry.JournalRef,
            EntryDate = entry.EntryDate,
            Description = entry.Description,
            SourceType = entry.SourceType,
            SourceReference = entry.SourceReference,
            BuildingId = entry.BuildingId,
            ReversalOf = entry.ReversalOf,
            PostedAt = entry.PostedAt,
            TotalDebit = lines.Sum(l => l.Debit),
            TotalCredit = lines.Sum(l => l.Credit),
            Lines = lines.ToList()
        };
    }

    private static TrialBalanceRow WithBalance(TrialBalanceRow row, decimal amount) => new()
    {
        AccountId = row.AccountId,
        AccountCode = row.AccountCode,
        AccountName = row.AccountName,
        AccountType = row.AccountType,
        Debit = row.Debit,
        Credit = row.Credit,
        Balance = amount
    };

    private static string PayloadHash(DateTime date, string? description, IEnumerable<JournalLineInput> lines)
    {
        var body = string.Join(";", lines.Select(l =>
            $"{l.AccountId:N}|{l.Debit:F2}|{l.Credit:F2}|{l.Description}"));
        var payload = $"{date:yyyy-MM-dd}|{description}|{body}";
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
    }
}
