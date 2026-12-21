# Facilio — what is done and what remains

Last updated: 21 Dec 2026 (after Step 1 API integration, site v3 redesign, B-053 overflow fix, bundle size fix). This page is the single list of open work. Questions that need the owner's decision are in [questions.md](questions.md), and bugs are in [bug-log.md](bug-log.md). The step-by-step brief for finishing everything is [CODEBUFF_PROMPT.md](CODEBUFF_PROMPT.md).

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
| Maintenance reports | Summary, trend, breakdowns, technicians, parts, CSV/Excel, email subscriptions | Milestone K (V050) |
| Visitors and room booking | Pre-registration, walk-in, QR pass, host told; rooms and desks with a locked clash check | Milestone J (V051) |
| Settings › Organisation | Modules on/off, numbering formats, branding on passes and emails | Milestone L (V053) |
| Exports | Insights › Exports: CSV, Excel and PDF built in the background, kept 7 days | V054, B-046 to B-050 |
| Owner-question defaults | SLA pause on hold (Q7), parts on assets (Q9), emailing purchase orders (Q12), recurring inspections (Q14), offline My work (Q16), alert emails and digests (Q17) | V055–V057 |
| Step 1 API integration | Business Hub, Buildings, Spaces, Parking, Companies, Company Detail, Quotations, Billing, Payments, Reports, all Settings sub-pages (Users, Roles, Audit, Archive, Approval, Spaces Config, Billing Config, Contact Upload) connected to real APIs | 7 API service files, 42 component files rewritten |
| Public website v3 | New design with scroll motion, AI agents, premium sections; lazy-loaded (363 kB initial bundle, down from 642 kB) | Site v3 shell, 14 page components |

The backend services and REST endpoints for leasing, billing, payments, quotations, CRM, reports and system also exist (Phase 2).

**Regression suite (Step 0).** `npm run test:e2e` recreates a throwaway MySQL database, builds, starts the API, waits for `/health`, runs the Playwright suite (79 tests in 18 files) and stops the API. The tests drive the same REST API the screens use: sign-in, lockout, refresh and logout; work orders end to end; preventive plans; assets, meters, QR and the public scan page; inventory, parts, purchase requests and receipts; vendors and contracts; inspections; the tenant portal; the dashboard per role; notifications; maintenance reports; visitors and booking; business jobs; organisation settings; exports; recurring inspections; the SLA pause; parts on assets, purchase-order email and alert emails. `docs/running-locally.md` has the exact commands for a fresh database, and `tests/e2e/README.md` maps each file to what it proves. Every feature from here on adds its tests to this suite.

## Remaining work

### 1. Connect the leasing and finance screens to the API (Phase 4)

Most screens are now connected to the real API with signals, loading skeletons, error notices, pagination and filters. What remains:

- [x] Business Hub: pipeline stages, leads table, follow-ups, KPI cards from API.
- [x] Buildings, Spaces, Parking: connected with KPIs, filters, allocation summary.
- [x] Companies and company detail: list with search, detail with tabs (overview, contacts, spaces, leases, invoices).
- [x] Quotations: summary KPIs, status filter, paginated table.
- [x] Billing and Payments: invoice and payment tables with status filters, payment summary KPIs.
- [x] Reports: dynamic columns from API, tab switching, CSV export.
- [x] Settings sub-pages: Users, Roles, Audit, Archive, Approval, Spaces Config, Billing Config, Contact Upload.
- [ ] Lead upload: AI extraction needs LLM provider (Phase 3).
- [x] Real-time push with SignalR. NotificationHub with JWT auth, IRealtimePush interface, SignalRPush implementation, Angular SignalRService with auto-reconnect; polling reduced to 5-min fallback.
- [x] Quotation create, bill create, allocate wizards: fully wired to POST /quotations, POST /invoices, POST /allocations with validation, field errors and navigation.

### 2. Maintenance product (CMMS) milestones still to build (Claude is working on these)

- [x] **J — Visitors and space booking:** done (V051, `/app/visitors`, `/app/bookings`, `/visit/{token}`). See questions 19–21.
- [x] **K — Maintenance reports and exports:** done (V050, `/app/maintenance/reports`).
- [x] **L — Admin panel (Claude's part):** modules on or off, numbering formats and branding are done (V053, Settings › Organisation). Users, the roles editor and the audit viewer are Settings pages in Step 1 (Codebuff). Teams are already in Settings › Maintenance setup.
- [ ] Vendor portal and quotes (RFQ). See question 13. Next for Claude.
- [x] Recurring inspections (V055): templates repeat every n days, weeks, months or years, with a due time, a default inspector, a lead time and an end date; job `inspections.recurring`. Question 14 default.
- [x] Offline My work (question 16): service worker for the app shell, per-user saved copy, queued Start/Resume/Complete synced when back online.

### 2b. Background jobs from doc 06

- [x] Nightly status, monthly bills, payment reminders, follow-up escalation and archive purge (V052). Done by Claude.
- [x] Export builder (doc 06 "on demand"): V054, job `reports.exports`, Insights › Exports screen. Real Excel and PDF files; B-046 to B-050. Done by Claude.
- [ ] Insight builder (every 6 hours). Needs the AI provider (Phase 3).
- [x] Late fee on overdue invoices (BIL-09). V058, nightly job adds a late-fee line item when billing_settings.late_fee_pct > 0; one-time per invoice via late_fee_applied_at guard.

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

- [x] B-008: PrimeNG removed entirely (no components were used). Provider replaced with empty stub; `primeicons` kept for icon CSS.
- [x] B-041: a Viewer had no buildings list for the picker (fixed in Step 0).
- [x] B-042: warranty/AMC expiry alerts reached nobody because of a bad seeded preference (fixed in Step 0, V025).
- [ ] B-009: demo passwords are stored in plain text.
- [ ] B-012: work orders made before V015 have no SLA targets. Open by design; they can be backfilled if wanted (question 5).
- [x] The initial bundle was 642 kB (504 kB before site v3). Fixed: lazy-load site v3 components and CMS page. Now 363 kB, well under the 500 kB budget.
- [x] B-053: tables cut off and tab rows past the screen edge at phone width on Lead upload, Business Hub, Buildings, Reports, Settings › Users and Settings › Audit. Fixed: `overflow-x: auto` on `.table-card` in all 20 component SCSS files plus the shared `_page-shared.scss`; horizontal scroll on `.tabs-bar` and `.hub-tabs`; `white-space: nowrap` on tab buttons.
