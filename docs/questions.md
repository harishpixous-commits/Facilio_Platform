# Questions for the owner

Open decisions and anything a document marks "proposed" (CLAUDE.md rule).

1. **PrimeNG licence (bug B-008).** PrimeNG 22 shows "Invalid PrimeUI License" on every console page. Do you have a PrimeTek licence key? If so, it goes in local config only, not in git. If not, the console components can be moved off PrimeNG.
2. **Demo passwords (bug B-009).** Proposed: keep only a hash in `demo_accounts` and show the demo password on the login page from config. OK to change?
3. **Building the .NET backend.** This workspace cannot reach api.nuget.org, so the C# is reviewed and its SQL is tested but it is not compiled here. Allow `api.nuget.org` and `globalcdn.nuget.org` (Settings › Capabilities), or run `dotnet build backend/Facilio.slnx` on your machine.
4. **AI agent channels (later phase).** These need your accounts: email (Microsoft 365, Gmail or SMTP/IMAP), WhatsApp Business (Meta), voice (Twilio or similar) and an LLM provider key.
5. **Older work orders.** Should the MR-xxxx work orders created before V015 be given SLA targets backdated to when they were created? Most would show as breached.
6. **Who controls background jobs?** Jobs run for every organisation on the server. Today the Owner and Admin of the organisation can change them in Settings › Background jobs. If you host several customer organisations on one server, should only your platform team see this page?
7. **SLA clock while on hold.** Work on hold (for example, waiting for a part) gets no SLA alerts, but the clock keeps counting, so it can show as breached once resumed. Should the clock pause while on hold?
8. **QR requests from the public.** Anyone who scans a label can report a problem without signing in. A phone number or email is optional. Should one be required? (Requests are rate-limited per device, and a hidden field blocks simple bots.)
9. **Inventory tab on Assets (AST-05).** Spare parts, stock and purchase orders are now a separate Inventory module (milestone E). Do you also want an Inventory tab inside each asset (for example, its spare parts list)?
10. **Purchase approval limit.** Purchase requests above ₹25,000 need approval, by Admin. Is that the right limit and approver? Change it in Settings › Approval workflow, or tell us.
11. **Default GST on purchase orders.** New orders start at 18% GST, editable per order. Should the default be different, or should GST be set per item (for example, 5%, 12% or 28%)?
12. **Sending purchase orders by email.** Today the order is printed or saved as PDF and sent by you, then marked as sent. Should Facilio email it to the vendor directly? This needs an outgoing mail account, as in question 4.
13. **Vendor portal and quotes (RFQ).** Vendors cannot yet sign in to see their work orders, or send quotes against a request. Do you want a vendor portal, and should vendors quote on purchase requests, on work orders, or on both?
14. **Recurring inspections.** Inspections are scheduled one at a time today. Should templates repeat on a schedule (for example, a weekly fire round), in the same way as preventive plans?
15. **Scanning in the browser.** The in-page QR scanner works in Chrome on Android. On iPhone, the technician uses the phone's camera app, which opens the same asset page. Is that acceptable, or do you want a native app later?
16. **Offline work.** Technicians in basements often have no signal. Should My work keep working offline and sync later? This is a larger change (a service worker and a local queue).
17. **What a digest means.** Today a daily or weekly digest is an extra in-app summary, and alerts still arrive one by one. Should choosing a digest hold back the individual alerts, and send the summary by email? Sending email needs the outgoing mail account from question 4.
18. **Building picker for Viewers.** The building list comes from the maintenance options, which Viewers cannot open, so their picker stays on "All buildings". Should Viewers be able to pick a building?


## Defaults in use (master prompt §7)

Where a question above is still open, the product builds the agreed default until the owner says otherwise. Built so far:

- **Q18 — Viewer building picker:** built. `GET /buildings` accepts `buildings.view` or `dashboard.view`, so a Viewer can use the top-bar picker; creating or editing a building still needs `buildings.*`.
- **Q7 — SLA clock on hold:** built (V056). Settings › Maintenance setup › "Pause the SLA clock while work is on hold", on by default. Resuming moves the resolve-by time later by the time on hold; paused work is not counted as late.
- **Q9 — Parts on assets:** built. Each asset page has a read-only "Parts used" card: spare parts issued on the asset's work orders, net of returns, with cost, number of work orders and last use. Stock itself stays in Inventory.
- **Q12 — Emailing purchase orders:** built. A draft purchase order has "Email to vendor", which emails the order (branded, every value escaped) to the vendor's address and marks it sent. It is enabled only when outgoing mail is configured (`Mail:Enabled`) and the vendor has an email; otherwise the reason is shown. If the email fails the order stays a draft.
- **Q17 — Digests:** built (V057). On real-time, each alert is emailed where email is ticked for its category. On a daily or weekly digest, alerts are not emailed one by one; the digest sends one summary email (counts and the latest ten titles) and the in-app alerts are unchanged. Emails go out only once outgoing mail is configured.
- **Q16 — Offline My work:** built. A service worker caches the console so it opens without signal; My work keeps the last list per user on the phone and shows it with an "offline, as of" note; Start, Resume and Complete tapped offline are kept and sent in order when the connection returns, and anything the server refuses (for example a required checklist item still open) is reported. Sign-out removes the copy. Other screens still need a connection.
- **Q14 — Recurring inspections:** built (V055). A template can repeat every n days, weeks, months or years from a first date, with a due time (default 09:00), an optional last date, a default inspector and a lead time; the hourly `inspections.recurring` job creates each occurrence once. Inactive templates stop repeating.
- **Q6 — Background jobs page:** currently Owner and Admin of the organisation (default). A platform-admin flag for multi-tenant hosting is not built yet.

Not started: Q1 (PrimeNG key), Q2 (hash-only demo passwords), Q4 (AI and channel accounts), Q10–Q11 (approval limit and GST: defaults kept, editable), Q13, Q15 (vendor portal, iPhone scanning). Each will be built with its default when its step is reached.
19. **Visitors and booking were not in the documents.** They were built from the website's "Connected People" product: pre-registered and walk-in visitors, a badge with a QR code, check-in and check-out, the host being told, and room and desk booking. Should visitors also sign an NDA, have a photo taken, or show ID at check-in?
20. **Tenant self-service.** Tenant companies cannot yet register their own visitors or book shared rooms themselves. Today staff do it for them. Should tenants get a log-in or a portal page for this, and should shared rooms be charged to the tenant's bill?
21. **Booking limits.** The defaults are: up to 90 days ahead, a maximum length per room (4 hours for meeting rooms, 8 for the board room, 10 for desks), and no approval step. Do any rooms need approval or a per-person weekly limit?
22. **When monthly bills are raised.** Bills are drafted for the current month on each building's billing day (default the 1st), so rent is billed in advance. The manual "Generate" button still defaults to last month. Which do you use: in advance or in arrears?
23. **Late fees (SRS BIL-09).** The late fee percentage is stored in the billing settings but is not yet added to overdue invoices. Should it be charged once when an invoice becomes overdue, or every month it stays unpaid? It also changes the ledger.

