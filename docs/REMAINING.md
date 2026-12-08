# Facilio — what is done and what remains

Last updated: 08 Dec 2026 (after Step 0: the baseline build, a real MySQL run and the end-to-end suite). This page is the single list of open work. Questions that need the owner's decision are in [questions.md](questions.md), and bugs are in [bug-log.md](bug-log.md). The step-by-step brief for finishing everything is [CODEBUFF_PROMPT.md](CODEBUFF_PROMPT.md).

## Done and tested

The console screens below use the live .NET API and MySQL, with no mock data.

| Area | Screens | Notes |
|------|---------|-------|
| Sign-in | Login, token refresh, route guard, permission-checked navigation | Argon2id, JWT 15 min, refresh 14 days, lockout |
| Work orders | Maintenance list, create and detail; Settings › Maintenance | SLA, teams, checklists, labour, hold/resume, cost approval |
| Preventive maintenance | Plans, generator job, usage-based plans | Background job runner, Settings › Background jobs |
| Assets | Register, hierarchy, floor-plan pins, meters, documents, purchases, QR labels, public scan page | Warranty, AMC and certificate alerts |
| Inventory and purchasing | Stores, items, stock ledger, parts on work orders, purchase requests, orders and receipts | Daily reorder check |
| Vendors and contracts | Vendor list, detail and scorecard; contracts with renewal | Milestone F |
| Inspections | Templates, phone checklist, photo, failed items become work orders | Milestone G |
| Service portal | Tenant request page, QR poster, request inbox, status check | Milestone H |
| My work | Technician phone home: own and team work, one-tap start, inspections, asset scan | Milestone I |
| Dashboard | Live KPIs, attention list, activity, upcoming, lease income chart, export | Cut to each role's permissions (B-040) |
| Notifications | Inbox, live badge, Settings › Channels, digest job, top bar building picker | B-010 fixed; B-037, B-038 fixed |
| Public website | Angular site on the API, editable in Settings › Site content | Pixel match with facilio.com is pending (see below) |

The backend services and REST endpoints for leasing, billing, payments, quotations, CRM, reports and system also exist (Phase 2).

**Regression suite (Step 0).** `npm run test:e2e` recreates a throwaway MySQL database, builds, starts the API, waits for `/health`, runs 44 Playwright tests and stops the API. The tests drive the same REST API the screens use: sign-in, lockout, refresh and logout; work orders end to end; preventive plans; assets, meters, QR and the public scan page; inventory, parts, purchase requests and receipts; vendors and contracts; inspections; the tenant portal; the dashboard per role; notifications. `docs/running-locally.md` has the exact commands for a fresh database, and `tests/e2e/README.md` maps each file to what it proves. Every feature from here on adds its tests to this suite.

## Remaining work

### 1. Connect the leasing and finance screens to the API (Phase 4)

These screens still show the Phase 1 sample data. The API for each one is already built. Each screen still needs its client service, real filters, paging, export and actions.

- [ ] Business Hub and Lead upload: leads pipeline, plus AI extraction once an LLM key is set.
- [ ] Buildings, Spaces and allocation wizard, Parking and allocation.
- [ ] Companies and company detail (8 tabs).
- [ ] Quotations and quotation create.
- [ ] Billing, bill create and Payments.
- [ ] Reports (5 tabs) with export.
- [ ] Real-time push with SignalR. The badge checks every minute today.
- [ ] The remaining Settings sub-pages: users, roles editor, approval, space config, billing config, audit, archive, contact upload.

### 2. Maintenance product (CMMS) milestones still to build (Claude is working on these)

- [x] **J — Visitors and space booking:** done (V051, `/app/visitors`, `/app/bookings`, `/visit/{token}`). See questions 19–21.
- [x] **K — Maintenance reports and exports:** done (V050, `/app/maintenance/reports`).
- [x] **L — Admin panel (Claude's part):** modules on or off, numbering formats and branding are done (V053, Settings › Organisation). Users, the roles editor and the audit viewer are Settings pages in Step 1 (Codebuff). Teams are already in Settings › Maintenance setup.
- [ ] Vendor portal and quotes (RFQ). See question 13.
- [x] Recurring inspections (V055): templates repeat every n days, weeks, months or years, with a due time, a default inspector, a lead time and an end date; job `inspections.recurring`. Question 14 default.
- [x] Offline My work (question 16): service worker for the app shell, per-user saved copy, queued Start/Resume/Complete synced when back online.

### 2b. Background jobs from doc 06

- [x] Nightly status, monthly bills, payment reminders, follow-up escalation and archive purge (V052). Done by Claude.
- [x] Export builder (doc 06 "on demand"): V054, job `reports.exports`, Insights › Exports screen. Real Excel and PDF files; B-046 to B-050. Done by Claude.
- [ ] Insight builder (every 6 hours). Needs the AI provider (Phase 3).
- [ ] Late fee on overdue invoices (BIL-09). See question 23.

### 3. AI features (Phase 3)

- [ ] Lead extraction from business cards, PDFs and images.
- [ ] Lead scoring.
- [ ] AI search panel.
- [ ] Space recommendations for quotations.
- [ ] Maintenance insights.
- [ ] AI agents over email, WhatsApp and voice.

All of these need the owner's provider accounts. See question 4.

### 4. Testing and release (Phase 5)

- [x] Compile and run the C# backend against MySQL 8 (2 package-advisory warnings, no errors). `dotnet build backend/Facilio.slnx`.
- [x] An end-to-end suite on the real API and a fresh database: `npm run test:e2e` (44 tests, green).
- [ ] Run the whole suite under all 6 roles and compare the numbers between them, using the acceptance checklist in document 07.
- [ ] Write `docs/acceptance-report.md` (one row per requirement ID, with the test that proves it).
- [ ] IIS deployment guide and a production configuration with no credentials in git.

### 5. Website pixel match with facilio.com

- [ ] This workspace cannot reach facilio.com. To unblock it, either:
  - run `npm run site:capture` on a machine with internet and commit the capture, or
  - allow `facilio.com` in Settings › Capabilities.

  Then run `npm run site:compare`, which writes `build/site-compare/report.html`.

### 6. Known open bugs and housekeeping

- [ ] B-008: PrimeNG shows "Invalid PrimeUI License". Needs a licence key or a move off PrimeNG.
- [x] B-041: a Viewer had no buildings list for the picker (fixed in Step 0).
- [x] B-042: warranty/AMC expiry alerts reached nobody because of a bad seeded preference (fixed in Step 0, V025).
- [ ] B-009: demo passwords are stored in plain text.
- [ ] B-012: work orders made before V015 have no SLA targets. Open by design; they can be backfilled if wanted (question 5).
- [ ] The initial bundle is about 507 kB, against a 500 kB budget. This is a warning only.
