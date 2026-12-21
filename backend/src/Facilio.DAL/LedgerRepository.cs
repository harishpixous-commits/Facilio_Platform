using Dapper;
using Facilio.Model.Dtos;
using Facilio.Model.Entities;
using Npgsql;

namespace Facilio.DAL;

/// <summary>Raised when an idempotency key or journal number already exists.</summary>
public sealed class DuplicateLedgerEntryException(string message, Exception? inner = null)
    : Exception(message, inner);

/// <summary>
/// Ledger reads and writes that need joins or a transaction across the three
/// ledger tables. Everything else goes through <see cref="CrudRepository{T}"/>.
/// </summary>
public sealed class LedgerRepository(DbConnectionFactory factory)
{
    private const string EntryColumns = """
        id, org_id, journal_no, journal_ref, entry_date, description, source_type,
        source_reference, source_idempotency_key, source_payload_hash, reversal_of,
        building_id, posted_by, posted_at, created_at
        """;

    public async Task<LedgerEntry?> FindBySourceAsync(Guid orgId, string sourceType,
        string? sourceReference, string idempotencyKey, CancellationToken ct = default)
    {
        const string sql = """
            SELECT id, org_id, journal_no, journal_ref, entry_date, description, source_type,
                   source_reference, source_idempotency_key, source_payload_hash, reversal_of,
                   building_id, posted_by, posted_at, created_at
            FROM ledger_entries
            WHERE org_id = @OrgId AND source_type = @SourceType
              AND source_reference = @SourceReference AND source_idempotency_key = @Key
            LIMIT 1
            """;
        return await factory.QuerySingleAsync<LedgerEntry>(sql,
            new { OrgId = orgId, SourceType = sourceType, SourceReference = sourceReference, Key = idempotencyKey }, ct);
    }

    public async Task<LedgerEntry?> FindByReferenceAsync(Guid orgId, string sourceType,
        string sourceReference, CancellationToken ct = default)
    {
        const string sql = """
            SELECT id, org_id, journal_no, journal_ref, entry_date, description, source_type,
                   source_reference, source_idempotency_key, source_payload_hash, reversal_of,
                   building_id, posted_by, posted_at, created_at
            FROM ledger_entries
            WHERE org_id = @OrgId AND source_type = @SourceType AND source_reference = @SourceReference
            ORDER BY posted_at DESC LIMIT 1
            """;
        return await factory.QuerySingleAsync<LedgerEntry>(sql,
            new { OrgId = orgId, SourceType = sourceType, SourceReference = sourceReference }, ct);
    }

    /// <summary>
    /// Writes the entry and its lines in one transaction, so a half-written
    /// journal can never be read by a report.
    /// </summary>
    public async Task InsertEntryAsync(LedgerEntry entry, IReadOnlyList<LedgerEntryLine> lines,
        CancellationToken ct = default)
    {
        const string entrySql = """
            INSERT INTO ledger_entries
              (id, org_id, journal_no, journal_ref, entry_date, description, source_type,
               source_reference, source_idempotency_key, source_payload_hash, reversal_of,
               building_id, posted_by, posted_at, created_at)
            VALUES
              (@Id, @OrgId, @JournalNo, @JournalRef, @EntryDate, @Description, @SourceType,
               @SourceReference, @SourceIdempotencyKey, @SourcePayloadHash, @ReversalOf,
               @BuildingId, @PostedBy, @PostedAt, @CreatedAt)
            """;
        const string lineSql = """
            INSERT INTO ledger_entry_lines
              (id, org_id, entry_id, account_id, line_no, debit, credit, description, created_at)
            VALUES
              (@Id, @OrgId, @EntryId, @AccountId, @LineNo, @Debit, @Credit, @Description, @CreatedAt)
            """;

        try
        {
            await using var connection = await factory.OpenAsync(ct);
            await using var tx = await connection.BeginTransactionAsync(ct);
            await connection.ExecuteAsync(entrySql, entry, tx);
            await connection.ExecuteAsync(lineSql, lines, tx);
            await tx.CommitAsync(ct);
        }
        catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            throw new DuplicateLedgerEntryException(
                "A journal entry with this idempotency key or journal number already exists.", ex);
        }
    }

    public async Task<IReadOnlyList<JournalLineDto>> LinesAsync(Guid orgId, Guid entryId,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT l.account_id AS AccountId, a.account_code AS AccountCode,
                   a.account_name AS AccountName, l.debit AS Debit, l.credit AS Credit,
                   l.description AS Description
            FROM ledger_entry_lines l
            JOIN ledger_accounts a ON a.id = l.account_id AND a.org_id = l.org_id
            WHERE l.org_id = @OrgId AND l.entry_id = @EntryId
            ORDER BY l.line_no
            """;
        var rows = await factory.QueryAsync<JournalLineDto>(sql, new { OrgId = orgId, EntryId = entryId }, ct);
        return rows.ToList();
    }

    /// <summary>Trial balance as of a date; entries after it are excluded.</summary>
    public async Task<IReadOnlyList<TrialBalanceRow>> TrialBalanceAsync(Guid orgId, DateTime asOf,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT a.id AS AccountId, a.account_code AS AccountCode, a.account_name AS AccountName,
                   a.account_type AS AccountType,
                   COALESCE(SUM(CASE WHEN e.id IS NULL THEN 0 ELSE l.debit END), 0) AS Debit,
                   COALESCE(SUM(CASE WHEN e.id IS NULL THEN 0 ELSE l.credit END), 0) AS Credit
            FROM ledger_accounts a
            LEFT JOIN ledger_entry_lines l ON l.account_id = a.id AND l.org_id = a.org_id
            LEFT JOIN ledger_entries e ON e.id = l.entry_id AND e.entry_date <= @AsOf
            WHERE a.org_id = @OrgId
            GROUP BY a.id, a.account_code, a.account_name, a.account_type
            ORDER BY a.account_code
            """;
        var rows = await factory.QueryAsync<TrialBalanceRow>(sql, new { OrgId = orgId, AsOf = asOf }, ct);
        foreach (var row in rows) row.Balance = row.Debit - row.Credit;
        return rows.ToList();
    }

    public async Task<decimal> BalanceBeforeAsync(Guid orgId, Guid accountId, DateTime from,
        CancellationToken ct = default)
    {
        const string sql = """
            SELECT COALESCE(SUM(l.debit - l.credit), 0)
            FROM ledger_entry_lines l
            JOIN ledger_entries e ON e.id = l.entry_id
            WHERE l.org_id = @OrgId AND l.account_id = @AccountId AND e.entry_date < @From
            """;
        return await factory.ScalarAsync<decimal>(sql, new { OrgId = orgId, AccountId = accountId, From = from }, ct);
    }

    public async Task<IReadOnlyList<AccountStatementRow>> StatementRowsAsync(Guid orgId, Guid accountId,
        DateTime from, DateTime to, CancellationToken ct = default)
    {
        const string sql = """
            SELECT e.id AS EntryId, e.journal_no AS JournalNo, e.entry_date AS EntryDate,
                   COALESCE(l.description, e.description) AS Description,
                   l.debit AS Debit, l.credit AS Credit
            FROM ledger_entry_lines l
            JOIN ledger_entries e ON e.id = l.entry_id AND e.org_id = l.org_id
            WHERE l.org_id = @OrgId AND l.account_id = @AccountId
              AND e.entry_date BETWEEN @From AND @To
            ORDER BY e.entry_date, e.posted_at, l.line_no
            """;
        var rows = await factory.QueryAsync<AccountStatementRow>(sql,
            new { OrgId = orgId, AccountId = accountId, From = from, To = to }, ct);
        return rows.ToList();
    }

    /// <summary>Seeds the default chart for a new org (idempotent).</summary>
    public async Task EnsureChartAsync(Guid orgId, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO ledger_accounts
              (id, org_id, account_code, account_name, account_type, category_code, is_active, is_system)
            SELECT gen_random_uuid()::text, @OrgId, c.code, c.name, c.type, c.category, 1, 1
            FROM (
              SELECT 'CASH' AS code, 'Cash on hand' AS name, 'ASSET' AS type, 'CASH' AS category
              UNION ALL SELECT 'BANK', 'Bank account', 'ASSET', 'BANK'
              UNION ALL SELECT 'RENT_RECEIVABLE', 'Rent receivable', 'ASSET', 'RECEIVABLE'
              UNION ALL SELECT 'SECURITY_DEPOSIT', 'Security deposits held', 'LIABILITY', 'DEPOSIT'
              UNION ALL SELECT 'CUSTOMER_ADVANCE', 'Customer advances', 'LIABILITY', 'ADVANCE'
              UNION ALL SELECT 'GST_PAYABLE', 'GST payable', 'LIABILITY', 'TAX'
              UNION ALL SELECT 'TDS_PAYABLE', 'TDS payable', 'LIABILITY', 'TAX'
              UNION ALL SELECT 'OWNER_CAPITAL', 'Owner capital', 'EQUITY', 'EQUITY'
              UNION ALL SELECT 'OWNER_DRAWINGS', 'Owner drawings', 'EQUITY', 'EQUITY'
              UNION ALL SELECT 'RENT_INCOME', 'Rent income', 'INCOME', 'RENT'
              UNION ALL SELECT 'PARKING_INCOME', 'Parking income', 'INCOME', 'PARKING'
              UNION ALL SELECT 'MAINTENANCE_INCOME', 'Maintenance / service income', 'INCOME', 'SERVICE'
              UNION ALL SELECT 'LATE_FEE_INCOME', 'Late fee income', 'INCOME', 'PENALTY'
              UNION ALL SELECT 'OTHER_INCOME', 'Other income', 'INCOME', 'OTHER'
              UNION ALL SELECT 'SALARY_EXPENSE', 'Salaries', 'EXPENSE', 'PAYROLL'
              UNION ALL SELECT 'RENT_EXPENSE', 'Office rent', 'EXPENSE', 'RENT'
              UNION ALL SELECT 'UTILITY_EXPENSE', 'Utilities', 'EXPENSE', 'UTILITY'
              UNION ALL SELECT 'OFFICE_EXPENSE', 'Office supplies', 'EXPENSE', 'OFFICE'
              UNION ALL SELECT 'TRAVEL_EXPENSE', 'Travel and fuel', 'EXPENSE', 'TRAVEL'
              UNION ALL SELECT 'MARKETING_EXPENSE', 'Marketing', 'EXPENSE', 'MARKETING'
              UNION ALL SELECT 'MAINTENANCE_EXPENSE', 'Repairs and maintenance', 'EXPENSE', 'MAINTENANCE'
              UNION ALL SELECT 'BAD_DEBT_EXPENSE', 'Bad debt write-off', 'EXPENSE', 'WRITE_OFF'
              UNION ALL SELECT 'MISC_EXPENSE', 'Miscellaneous expense', 'EXPENSE', 'OTHER'
            ) c
            ON CONFLICT DO NOTHING
            """;
        await factory.ExecuteAsync(sql, new { OrgId = orgId }, ct);
    }
}
