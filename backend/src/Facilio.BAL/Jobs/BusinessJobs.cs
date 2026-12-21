using System.Net;
using Facilio.BAL.Services;
using Facilio.DAL;
using Facilio.Model.Dtos;
using Facilio.Utils.Mail;
using Npgsql;

namespace Facilio.BAL.Jobs;

/// <summary>Shared look-ups for the business jobs (V052).</summary>
internal static class JobOrgs
{
    internal sealed class Org
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string? Timezone { get; set; }
        /// <summary>The longest-standing active Owner: the "by" on records a job creates.</summary>
        public Guid? OwnerId { get; set; }
    }

    internal static Task<IReadOnlyList<Org>> AllAsync(DbConnectionFactory factory, CancellationToken ct) =>
        factory.QueryAsync<Org>("""
            SELECT o.id AS Id, o.name AS Name, o.timezone AS Timezone,
                   (SELECT u.id FROM users u
                    JOIN user_building_roles ubr ON ubr.user_id = u.id
                    JOIN roles r ON r.id = ubr.role_id AND r.name = 'Owner'
                    WHERE u.org_id = o.id AND u.status = 'active' AND u.deleted_at IS NULL
                    ORDER BY u.created_at LIMIT 1) AS OwnerId
            FROM organizations o
            """, null, ct);
}

/// <summary>
/// Nightly status job (doc 06, 01:00), per organisation and in its own calendar:
/// unpaid invoices past their due date become overdue; leases ending within 90
/// days become "expiring" and their renewal alert goes out once (SRS: no lease ends
/// unnoticed); leases past their end date become "expired"; and spaces record the
/// day they became vacant (vacancy days are counted from it).
/// </summary>
public sealed class NightlyStatusJob(DbConnectionFactory factory, NotificationService notifications) : IBackgroundJob
{
    public string Key => "billing.nightly";

    private sealed class Renewal
    {
        public Guid Id { get; set; }
        public string LeaseNo { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public DateTime EndDate { get; set; }
    }

    private sealed class LateFeeCandidate
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public decimal Subtotal { get; set; }
        public decimal DiscountPct { get; set; }
        public decimal GrandTotal { get; set; }
        public decimal BalanceDue { get; set; }
        public decimal LateFeePct { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        int overdue = 0, lateFees = 0, expiring = 0, expired = 0, vacancies = 0;
        foreach (var org in await JobOrgs.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var args = new { OrgId = org.Id, Today = today };

            overdue += await factory.ExecuteAsync("""
                UPDATE invoices SET status = 'overdue', updated_at = (NOW() AT TIME ZONE 'UTC')
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('sent','due','partially_paid')
                  AND balance_due > 0 AND due_date < @Today
                """, args, ct);

            // Late fee (BIL-09): when a building's late_fee_pct > 0, add a one-time
            // late-fee line item to each newly overdue invoice and update its totals.
            var lateCandidates = await factory.QueryAsync<LateFeeCandidate>("""
                SELECT i.id AS Id, i.org_id AS OrgId, i.subtotal AS Subtotal,
                       i.discount_pct AS DiscountPct, i.grand_total AS GrandTotal,
                       i.balance_due AS BalanceDue, s.late_fee_pct AS LateFeePct
                FROM invoices i
                JOIN billing_settings s ON s.building_id = i.building_id AND s.org_id = i.org_id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.status = 'overdue'
                  AND i.late_fee_applied_at IS NULL AND s.late_fee_pct > 0
                """, args, ct);
            foreach (var inv in lateCandidates)
            {
                var feeAmount = Math.Round(inv.Subtotal * inv.LateFeePct / 100m, 2);
                if (feeAmount <= 0) continue;
                var claimed = await factory.ExecuteAsync("""
                    UPDATE invoices SET late_fee_applied_at = (NOW() AT TIME ZONE 'UTC')
                    WHERE id = @Id AND late_fee_applied_at IS NULL
                    """, new { inv.Id }, ct);
                if (claimed == 0) continue;
                await factory.ExecuteAsync("""
                    INSERT INTO invoice_items (id, org_id, invoice_id, charge_type, description, quantity, rate, amount, sort_order)
                    VALUES (gen_random_uuid()::text, @OrgId, @InvoiceId, 'late_fee', @Desc, 1, @Rate, @Rate, 999)
                    """, new { inv.OrgId, InvoiceId = inv.Id, Rate = feeAmount, Desc = $"Late fee ({inv.LateFeePct}%)" }, ct);
                await factory.ExecuteAsync("""
                    UPDATE invoices SET subtotal = subtotal + @Fee, grand_total = grand_total + @Fee,
                           balance_due = balance_due + @Fee, updated_at = (NOW() AT TIME ZONE 'UTC')
                    WHERE id = @Id
                    """, new { inv.Id, Fee = feeAmount }, ct);
                lateFees++;
            }

            expired += await factory.ExecuteAsync("""
                UPDATE leases SET status = 'expired', updated_at = (NOW() AT TIME ZONE 'UTC')
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('active','expiring') AND end_date < @Today
                """, args, ct);

            var renewals = await factory.QueryAsync<Renewal>("""
                SELECT l.id AS Id, l.lease_no AS LeaseNo, c.name AS CustomerName, l.end_date AS EndDate
                FROM leases l JOIN customers c ON c.id = l.customer_id
                WHERE l.org_id = @OrgId AND l.deleted_at IS NULL AND l.status IN ('active','expiring')
                  AND l.end_date BETWEEN @Today AND (@Today + (90) * INTERVAL '1 day')
                  AND l.renewal_alerted_at IS NULL
                """, args, ct);
            foreach (var lease in renewals)
            {
                // Claim the alert first, so a second run (or a second server) cannot send it again.
                var claimed = await factory.ExecuteAsync("""
                    UPDATE leases SET status = 'expiring', renewal_alerted_at = (NOW() AT TIME ZONE 'UTC')
                    WHERE id = @Id AND renewal_alerted_at IS NULL
                    """, new { lease.Id }, ct);
                if (claimed == 0) continue;
                var days = (lease.EndDate.Date - today).Days;
                await notifications.NotifyOrganisationAsync(org.Id, "companies", $"Lease {lease.LeaseNo} ends in {days} days",
                    $"{lease.CustomerName}'s lease ends on {lease.EndDate:dd MMM yyyy}. Start the renewal conversation.", "leases", lease.Id, ct);
                expiring++;
            }

            // Vacancy: available spaces get the day they became vacant; let spaces lose it.
            vacancies += await factory.ExecuteAsync("""
                UPDATE spaces SET vacant_since = @Today
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status = 'available' AND vacant_since IS NULL
                """, args, ct);
            await factory.ExecuteAsync("""
                UPDATE spaces SET vacant_since = NULL
                WHERE org_id = @OrgId AND deleted_at IS NULL AND status IN ('occupied','reserved') AND vacant_since IS NOT NULL
                """, args, ct);
        }
        var total = overdue + lateFees + expiring + expired + vacancies;
        return new JobResult(total, total == 0
            ? "Nothing changed tonight."
            : $"{overdue} invoice(s) overdue, {lateFees} late fee(s), {expiring} renewal alert(s), {expired} lease(s) ended, {vacancies} space(s) newly vacant.");
    }
}

/// <summary>
/// Monthly bill generator (doc 06): on a building's billing day (Settings ›
/// Billing, default the 1st), draft invoices for the current month are created for
/// its active leases through BillingService, which never bills a lease twice for
/// one month. Runs daily so a missed day is caught up on the next run.
/// </summary>
public sealed class MonthlyBillJob(DbConnectionFactory factory, BillingService billing) : IBackgroundJob
{
    public string Key => "billing.generate";

    private sealed class Due
    {
        public Guid? BuildingId { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var created = 0;
        var notes = new List<string>();
        foreach (var org in await JobOrgs.AllAsync(factory, ct))
        {
            if (org.OwnerId is null) { notes.Add($"{org.Name}: no active Owner to issue bills as"); continue; }
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            // Buildings whose billing day has come this month (no settings row: the 1st).
            var buildings = await factory.QueryAsync<Due>("""
                SELECT b.id AS BuildingId
                FROM buildings b LEFT JOIN billing_settings s ON s.building_id = b.id AND s.org_id = b.org_id
                WHERE b.org_id = @OrgId AND b.deleted_at IS NULL AND COALESCE(s.billing_day, 1) <= @Day
                """, new { OrgId = org.Id, Day = today.Day }, ct);
            foreach (var b in buildings)
            {
                var result = await billing.GenerateMonthlyAsync(org.Id, org.OwnerId.Value, new InvoiceGenerateRequest
                {
                    BillingMonth = new DateTime(today.Year, today.Month, 1),
                    BuildingId = b.BuildingId
                }, ct);
                if (result.Ok && result.Value is not null) created += result.Value.Count;
            }
        }
        var message = created == 0 ? "No bills were due." : $"Created {created} draft invoice(s).";
        if (notes.Count > 0) message += " " + string.Join("; ", notes) + ".";
        return new JobResult(created, message);
    }
}

/// <summary>
/// Payment reminders (doc 06, hourly; SRS BIL-08 and SET-07). Where a building has
/// automatic reminders on, each unpaid invoice gets at most four notices, each sent
/// once: before the due date (the building's "days before due"), the day after it
/// is missed, and 7 and 14 days late. They go by email to the tenant's contacts,
/// and the billing team sees each one in the app. Every notice is logged in
/// payment_reminders; its unique (invoice, notice) key stops repeats.
/// </summary>
public sealed class PaymentReminderJob(DbConnectionFactory factory, NotificationService notifications, IEmailSender mail,
    OrgAdminService admin)
    : IBackgroundJob
{
    public string Key => "billing.reminders";

    private sealed class DueInvoice
    {
        public Guid Id { get; set; }
        public Guid CustomerId { get; set; }
        public string InvoiceNo { get; set; } = string.Empty;
        public string CustomerName { get; set; } = string.Empty;
        public string? BuildingName { get; set; }
        public DateTime DueDate { get; set; }
        public decimal BalanceDue { get; set; }
        public int RemindBeforeDays { get; set; }
    }

    private sealed class Contact
    {
        public string Email { get; set; } = string.Empty;
        public string? Name { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var sent = 0;
        foreach (var org in await JobOrgs.AllAsync(factory, ct))
        {
            var today = Zones.Today(org.Timezone, DateTime.UtcNow);
            var invoices = await factory.QueryAsync<DueInvoice>("""
                SELECT i.id AS Id, i.customer_id AS CustomerId, i.invoice_no AS InvoiceNo, c.name AS CustomerName, b.name AS BuildingName,
                       i.due_date AS DueDate, i.balance_due AS BalanceDue, COALESCE(s.remind_before_days, 3) AS RemindBeforeDays
                FROM invoices i
                JOIN customers c ON c.id = i.customer_id
                LEFT JOIN buildings b ON b.id = i.building_id
                LEFT JOIN billing_settings s ON s.building_id = i.building_id AND s.org_id = i.org_id
                WHERE i.org_id = @OrgId AND i.deleted_at IS NULL AND i.balance_due > 0
                  AND i.status IN ('sent','due','partially_paid','overdue')
                  AND COALESCE(s.auto_reminders, 1) = 1
                """, new { OrgId = org.Id }, ct);

            foreach (var inv in invoices)
            {
                var daysLate = (today - inv.DueDate.Date).Days;
                var notice = daysLate >= 14 ? 4 : daysLate >= 7 ? 3 : daysLate >= 1 ? 2
                    : (inv.DueDate.Date - today).Days <= inv.RemindBeforeDays ? 1 : 0;
                if (notice == 0) continue;

                // Claim the notice; the unique key makes a second run a no-op.
                var claimed = await factory.ExecuteAsync("""
                    INSERT INTO payment_reminders (id, org_id, invoice_id, channel, notice_no, sent_at, status)
                    VALUES (gen_random_uuid()::text, @OrgId, @InvoiceId, 'email', @Notice, (NOW() AT TIME ZONE 'UTC'), 'sent')
                    ON CONFLICT DO NOTHING
                    """, new { OrgId = org.Id, InvoiceId = inv.Id, Notice = notice }, ct);
                if (claimed == 0) continue;

                var contacts = await factory.QueryAsync<Contact>("""
                    SELECT email AS Email, name AS Name FROM customer_contacts
                    WHERE customer_id = @CustomerId AND deleted_at IS NULL AND email IS NOT NULL AND email <> ''
                    ORDER BY is_primary DESC LIMIT 3
                    """, new { inv.CustomerId }, ct);
                var subject = notice == 1
                    ? $"Invoice {inv.InvoiceNo} is due on {inv.DueDate:dd MMM yyyy}"
                    : $"Invoice {inv.InvoiceNo} is {daysLate} day{(daysLate == 1 ? "" : "s")} overdue";
                var brand = await admin.EmailBrandAsync(org.Id, ct);
                foreach (var contact in contacts)
                    await mail.SendAsync(contact.Email, subject, OrgAdminService.Frame(brand, Html(brand.Name, inv, contact.Name, notice, daysLate)), ct);

                await notifications.NotifyOrganisationAsync(org.Id, "payments", notice == 1 ? "Payment reminder sent" : "Overdue reminder sent",
                    $"{inv.InvoiceNo} · {inv.CustomerName} · ₹{inv.BalanceDue:N0} · {(contacts.Count == 0 ? "no contact email on file" : $"emailed {contacts.Count} contact(s)")}",
                    "invoices", inv.Id, ct);
                sent++;
            }
        }
        return new JobResult(sent, sent == 0 ? "No reminders were due." : $"Sent {sent} payment reminder(s).");
    }

    private static string Html(string org, DueInvoice inv, string? contactName, int notice, int daysLate)
    {
        static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);
        var line = notice == 1
            ? $"This is a reminder that invoice <strong>{E(inv.InvoiceNo)}</strong> for <strong>₹{inv.BalanceDue:N0}</strong> is due on <strong>{inv.DueDate:dd MMM yyyy}</strong>."
            : $"Invoice <strong>{E(inv.InvoiceNo)}</strong> for <strong>₹{inv.BalanceDue:N0}</strong> was due on {inv.DueDate:dd MMM yyyy} and is now {daysLate} day(s) overdue.";
        return $"""
            <div>
              <p>Dear {E(contactName ?? inv.CustomerName)},</p>
              <p>{line}</p>
              <p>{E(inv.BuildingName)} · {E(org)}</p>
              <p style="color:#6b7280;font-size:12px">If you have already paid, please ignore this message.</p>
            </div>
            """;
    }
}

/// <summary>
/// Follow-up escalation (doc 06, hourly; SRS QTN-09): a quotation follow-up still
/// open 5 days after it was due is escalated once, through QuotationService (a new
/// escalate follow-up for the owner), and the sales team is told.
/// </summary>
public sealed class FollowUpEscalationJob(DbConnectionFactory factory, QuotationService quotations,
    NotificationService notifications) : IBackgroundJob
{
    public string Key => "quotations.escalate";
    public const int OverdueDays = 5;

    private sealed class Overdue
    {
        public Guid Id { get; set; }
        public Guid OrgId { get; set; }
        public Guid QuotationId { get; set; }
        public string QuoteNo { get; set; } = string.Empty;
        public DateTime DueAt { get; set; }
    }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        var owners = (await JobOrgs.AllAsync(factory, ct)).ToDictionary(o => o.Id, o => o.OwnerId);
        var due = await factory.QueryAsync<Overdue>("""
            SELECT f.id AS Id, f.org_id AS OrgId, f.quotation_id AS QuotationId, q.quote_no AS QuoteNo, f.due_at AS DueAt
            FROM quotation_followups f
            JOIN quotations q ON q.id = f.quotation_id AND q.deleted_at IS NULL
            WHERE f.done_at IS NULL AND f.escalated_at IS NULL AND f.action <> 'escalate'
              AND f.due_at < ((NOW() AT TIME ZONE 'UTC') - (@Days) * INTERVAL '1 day')
              AND q.status NOT IN ('accepted','rejected','expired')
            LIMIT 500
            """, new { Days = OverdueDays }, ct);

        var escalated = 0;
        foreach (var f in due)
        {
            var claimed = await factory.ExecuteAsync(
                "UPDATE quotation_followups SET escalated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = @Id AND escalated_at IS NULL", new { f.Id }, ct);
            if (claimed == 0 || owners.GetValueOrDefault(f.OrgId) is not Guid by) continue;
            var days = (int)(DateTime.UtcNow - f.DueAt).TotalDays;
            var result = await quotations.EscalateAsync(f.OrgId, f.QuotationId, by,
                $"Follow-up overdue by {days} days; escalated automatically.", ct);
            if (!result.Ok) continue;
            await notifications.NotifyOrganisationAsync(f.OrgId, "quotations", $"Quotation {f.QuoteNo} escalated",
                $"A follow-up has been overdue for {days} days.", "quotations", f.QuotationId, ct);
            escalated++;
        }
        return new JobResult(escalated, escalated == 0 ? "No follow-ups to escalate." : $"Escalated {escalated} follow-up(s).");
    }
}

/// <summary>
/// Archive purge (doc 06, weekly on Sundays): records deleted more than 90 days ago
/// are removed for good, table by table. A record that other data still points to
/// (for example a quotation behind a lease) is kept; the result says how many.
/// </summary>
public sealed class ArchivePurgeJob(DbConnectionFactory factory) : IBackgroundJob
{
    public string Key => "archive.purge";
    public const int KeepDays = 90;

    /// <summary>Soft-deleted tables, children before parents. Users, roles and buildings are never purged.</summary>
    private static readonly string[] Tables =
    [
        "visitors", "site_visits", "lead_import_items", "space_requirements", "customer_contacts", "building_contacts",
        "building_documents", "tenant_requests", "inspection_templates", "pm_schedules", "maintenance_tasks",
        "space_allocations", "parking_allocations", "quotations", "leads", "invoices", "payments", "asset_purchases",
        "assets", "amc_contracts", "inventory_items", "vendors", "saved_reports", "bookable_resources"
    ];

    private sealed class IdRow { public Guid Id { get; set; } }

    public async Task<JobResult> RunAsync(CancellationToken ct)
    {
        if (DateTime.UtcNow.DayOfWeek != DayOfWeek.Sunday) return new JobResult(0, "The purge runs on Sundays.");
        int purged = 0, kept = 0;
        foreach (var table in Tables)
        {
            IReadOnlyList<IdRow> ids;
            try
            {
                ids = await factory.QueryAsync<IdRow>($"""
                    SELECT id AS Id FROM {table}
                    WHERE deleted_at IS NOT NULL AND deleted_at < ((NOW() AT TIME ZONE 'UTC') - ({KeepDays}) * INTERVAL '1 day')
                    LIMIT 1000
                    """, null, ct);
            }
            catch (Npgsql.PostgresException) { continue; } // table not present in this installation
            foreach (var row in ids)
            {
                try
                {
                    purged += await factory.ExecuteAsync($"DELETE FROM {table} WHERE id = @Id AND deleted_at IS NOT NULL", new { row.Id }, ct);
                }
                catch (Npgsql.PostgresException ex) when (ex.SqlState == PostgresErrorCodes.ForeignKeyViolation)
                {
                    kept++; // still referenced: keep it
                }
            }
        }
        purged += await factory.ExecuteAsync(
            "DELETE FROM record_archive WHERE state = 'deleted' AND purge_after IS NOT NULL AND purge_after < (NOW() AT TIME ZONE 'UTC')", null, ct);
        return new JobResult(purged, purged + kept == 0
            ? "Nothing old enough to purge."
            : $"Removed {purged} record(s) deleted over {KeepDays} days ago; kept {kept} still in use.");
    }
}
