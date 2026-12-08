import { expect, test } from "@playwright/test";
import { Api } from "./lib/api";
import { query } from "./lib/db";
import { unique } from "./lib/env";

// Background jobs from API document 06 (V052): nightly status, payment reminders,
// follow-up escalation. Data is prepared directly in the database (these jobs act on
// leases and invoices whose screens are still being connected), then each job is run
// twice to prove a second run changes nothing.

const ORG = "11111111-1111-4111-8111-111111111111";

function isoDay(offset: number): string {
  const d = new Date(Date.now() + 330 * 60000); // the demo organisation's calendar (India)
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

async function newLease(customerId: string, spaceId: string, endOffset: number): Promise<{ id: string; no: string }> {
  const id = crypto.randomUUID();
  const no = unique("LSE-E2E");
  await query(
    "INSERT INTO leases (id, org_id, lease_no, customer_id, status, start_date, end_date, billing_cycle, monthly_rent) VALUES (?, ?, ?, ?, 'active', ?, ?, 'monthly', 100000)",
    [id, ORG, no, customerId, isoDay(-200), isoDay(endOffset)],
  );
  await query("INSERT INTO lease_spaces (id, org_id, lease_id, space_id, from_date) VALUES (UUID(), ?, ?, ?, ?)", [ORG, id, spaceId, isoDay(-200)]);
  return { id, no };
}

test.describe("Business jobs", () => {
  test("nightly: renewal alert once at 90 days, ended leases expire, late invoices go overdue", async () => {
    const owner = await Api.as("owner");
    const [customer] = await query<any>("SELECT id FROM customers WHERE org_id = ? LIMIT 1", [ORG]);
    const [space] = await query<any>("SELECT id FROM spaces WHERE org_id = ? LIMIT 1", [ORG]);
    const ending = await newLease(customer.id, space.id, 45);
    const ended = await newLease(customer.id, space.id, -1);
    const [invoice] = await query<any>("SELECT id FROM invoices WHERE org_id = ? AND deleted_at IS NULL LIMIT 1", [ORG]);
    await query("UPDATE invoices SET status = 'sent', balance_due = 1000, due_date = ? WHERE id = ?", [isoDay(-3), invoice.id]);

    await owner.runJob("billing.nightly");
    const leases = await query<any>("SELECT id, status, renewal_alerted_at FROM leases WHERE id IN (?, ?)", [ending.id, ended.id]);
    expect(leases.find(l => l.id === ending.id).status).toBe("expiring");
    expect(leases.find(l => l.id === ending.id).renewal_alerted_at).toBeTruthy();
    expect(leases.find(l => l.id === ended.id).status).toBe("expired");
    const [inv] = await query<any>("SELECT status FROM invoices WHERE id = ?", [invoice.id]);
    expect(inv.status).toBe("overdue");

    const alerts = async () => (await query<any>(
      "SELECT COUNT(*) AS n FROM notifications WHERE entity_id = ? AND title LIKE 'Lease % ends in %'", [ending.id]))[0].n;
    const first = Number(await alerts());
    expect(first, "the renewal alert went out").toBeGreaterThan(0);
    await owner.runJob("billing.nightly");
    expect(Number(await alerts()), "a second run sends no new alert").toBe(first);
  });

  test("organisation alerts reach only people who may open the module (B-044)", async () => {
    const owner = await Api.as("owner");
    const tech = await Api.as("technician");
    const [customer] = await query<any>("SELECT id FROM customers WHERE org_id = ? LIMIT 1", [ORG]);
    const [space] = await query<any>("SELECT id FROM spaces WHERE org_id = ? LIMIT 1", [ORG]);
    const ending = await newLease(customer.id, space.id, 30);
    await owner.runJob("billing.nightly");
    const forOwner = await query<any>("SELECT 1 FROM notifications WHERE entity_id = ? AND user_id = ?", [ending.id, owner.profile.Id]);
    const forTech = await query<any>("SELECT 1 FROM notifications WHERE entity_id = ? AND user_id = ?", [ending.id, tech.profile.Id]);
    expect(forOwner.length, "the owner hears about lease renewals").toBe(1);
    expect(forTech.length, "a technician does not").toBe(0);
  });

  test("payment reminders: one notice before the due date, never repeated", async () => {
    const owner = await Api.as("owner");
    const [invoice] = await query<any>("SELECT id FROM invoices WHERE org_id = ? AND deleted_at IS NULL ORDER BY invoice_no DESC LIMIT 1", [ORG]);
    await query("UPDATE invoices SET status = 'sent', balance_due = 2500, due_date = ? WHERE id = ?", [isoDay(1), invoice.id]);
    await query("DELETE FROM payment_reminders WHERE invoice_id = ?", [invoice.id]);

    await owner.runJob("billing.reminders");
    await owner.runJob("billing.reminders");
    const rows = await query<any>("SELECT notice_no FROM payment_reminders WHERE invoice_id = ?", [invoice.id]);
    expect(rows.map(r => r.notice_no)).toEqual([1]);
  });

  test("a quotation follow-up 5 days overdue is escalated once", async () => {
    const owner = await Api.as("owner");
    const [customer] = await query<any>("SELECT id FROM customers WHERE org_id = ? LIMIT 1", [ORG]);
    const quotation = crypto.randomUUID();
    await query("INSERT INTO quotations (id, org_id, quote_no, customer_id, status, total) VALUES (?, ?, ?, ?, 'sent', 400000)",
      [quotation, ORG, unique("QT-E2E"), customer.id]);
    await query("INSERT INTO quotation_followups (id, org_id, quotation_id, action, due_at) VALUES (UUID(), ?, ?, 'call', UTC_TIMESTAMP() - INTERVAL 6 DAY)",
      [ORG, quotation]);
    await query("INSERT INTO quotation_followups (id, org_id, quotation_id, action, due_at) VALUES (UUID(), ?, ?, 'call', UTC_TIMESTAMP() - INTERVAL 2 DAY)",
      [ORG, quotation]);

    await owner.runJob("quotations.escalate");
    await owner.runJob("quotations.escalate");
    const escalations = await query<any>("SELECT 1 FROM quotation_followups WHERE quotation_id = ? AND action = 'escalate'", [quotation]);
    expect(escalations.length, "only the follow-up 6 days late, and only once").toBe(1);
  });
});
