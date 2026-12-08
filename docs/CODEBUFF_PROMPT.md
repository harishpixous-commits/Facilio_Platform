# Facilio — master prompt to finish the whole project

> Paste this whole file into Codebuff, or tell it: "Read `docs/CODEBUFF_PROMPT.md` and carry it out from Step 0." It replaces the older `CONTINUATION_PROMPT.md`.

---

## 0. Work split (updated 08 Dec 2026 — read this first)

Two agents are working on this repository at the same time:

- **Codebuff:** Step 1 (leasing and finance screens on the live API), then Steps 4–8.
- **Claude:** Step 3 (K maintenance reports, J visitors and booking, L admin panel) and Step 2 (missing background jobs).

So that the two of you don't collide:

- **Migration numbers:** Codebuff uses `V026`–`V049` and Claude uses `V050`–`V069`. The runner applies any file it hasn't seen yet, sorted by name, so gaps are fine.
- **Pull before you start each item**, and rebase before every push. Never force-push.
- **Don't edit the other agent's screens or services** while that item is in progress. If you find a bug there, log it in `docs/bug-log.md` and fix it only if it blocks you.
- **Bug numbers:** keep one sequence. Pull the bug log first and take the next free number.

---

## 1. Your role and your goal

You are the lead engineer finishing **Facilio**, the property leasing and building operations platform by PIXOUS Technologies, in the repository `harishpixous-commits/Facilio_Platform`.

**Goal:** every module in the specification works end to end against the real .NET 10 API and MySQL, for all 6 roles. That means:
- no sample data in any screen and no placeholder buttons;
- every filter, export and wizard works;
- it is proven by automated tests that are committed to the repository.

The owner is not a programmer. They judge the product by using it, so "it compiles" is not done. **Done means a person can click through it and it works.**

---

## 2. Read these first, in this order (sources of truth)

1. `CLAUDE.md`: project rules, stack, design system, roles. Its rules are mandatory.
2. `docs/REMAINING.md`: the open work list. Keep it up to date as you finish items.
3. `docs/questions.md`: owner decisions that are still open (§7 says how to handle them).
4. `docs/bug-log.md`: B-001 to B-040. Continue the numbering from B-041.
5. `docs/api-architecture.md`, `docs/cmms-architecture.md`, `docs/site-architecture.md`: how the existing code is built. **Follow these patterns; do not invent parallel ones.**
6. The specification PDFs in `docs/`:
   - `01-Facilio-SRS.pdf`: 142 requirements.
   - `03-Facilio-UI-Page-Specification.pdf`: 33 pages.
   - `04-Facilio-Database-Design.pdf`.
   - `05-Facilio-Admin-Configuration-Roles-Permissions.pdf`.
   - `06-Facilio-API-Jobs-Integrations.pdf`.
   - `07-Facilio-Acceptance-and-Test-Plan.pdf`: 107 requirement IDs such as AUTH-01 and AST-06.

**Precedence when sources disagree:**
1. The specification documents.
2. The existing architecture docs.
3. The HTML UI reference in `docs/ui-reference`.

Anything a document marks "proposed" goes into `docs/questions.md`. Do not build it silently.

---

## 3. Non-negotiable rules (breaking any of these means the work is rejected)

1. **No mock or sample data** in any screen, service or API. Delete Phase 1 sample arrays as you connect each screen. Demo data lives only in the seed migrations.
2. **Never weaken security to make something work.**
   - Every endpoint has `[RequirePermission(...)]` with the correct key from `Facilio.Model/Constants/Permissions.cs`.
   - Row scope (`all` / `own` / `assigned` in `role_permissions.scope_rule`) is applied in list, KPI, export, detail and every action. Copy the work order scope pattern (`WorkOrderScope`, `AuthRepository.GetScopeAsync`).
   - A record outside scope answers 404, not 403.
   - Numbers a role must not see (revenue, pipeline and so on) are left out by the API, not hidden by CSS. See `DashboardAccess` for the pattern.
3. **Never edit an existing migration** (V001–V024). Each schema change is a new file: `V025__...sql`, `V026__...sql` and so on, with matching entity, DTO and seed changes. Migrations must run on a fresh database and on the current demo database.
4. **Do not change behaviour that tests already cover** unless the spec requires it. If you must, log it in the bug log with the reason.
5. **No credentials in git or chat.**
   - SMTP, SMS, payment, AI and maps keys go in `appsettings.Local.json` (git-ignored) or environment variables.
   - Commit an `appsettings.Local.example.json` with empty values.
   - Without a key, the feature shows a clear "not configured" state in Settings and never fakes a result.
6. **Small commits**: one feature or one fix each, with a clear message. After every push, report the full 40-character SHA.
7. **Do not deploy anywhere public, and do not push to any repository other than this one.** Push to `main` and also to `feature/angular-website`:
   - `git push origin main`
   - `git push origin main:feature/angular-website`
8. **Fix bugs at the root cause**, log each one (id, module, description, steps, expected, actual, severity, status), and run the full regression after any major fix.
9. **Honest reporting.** Never claim something works unless a test you ran proves it. If you could not run something, say so in plain words.

---

## 4. Technical rules for this codebase (learned the hard way, do not repeat these mistakes)

### Backend (.NET 10)
- **Layers:** API (controllers, filters) → BAL (services, jobs) → DAL (`CrudRepository<T>`, `MySqlConnectionFactory`) → Model (entities, DTOs, constants) → Utils.
- **Entities** use `[Table(name, traits)]`. The traits are OrgScoped, SoftDelete, Audit, CreatedBy, Numbered and CreatedOnly. Use `[IgnoreColumn]` for computed fields.
- **Return values:** services return `ServiceResult` / `ServiceResult<T>`, and controllers return `ApiResult.From(...)`. Errors use the uniform `ApiError` shape with field errors, and messages are plain sentences a user can act on.
- **Record numbers** come from `NumberingService.NextAsync` (an atomic upsert, V020). Never use `MAX()+1`.
- **"Today"** is the organisation's date: `WorkOrderService.OrgTodayAsync` / `Jobs.Zones.Today`. Never use `UTC_DATE()` for business dates.
- **Files** are stored only through `FileService`, with signed links. Never expose raw paths.
- **MySQL 8 pitfalls:**
  - Do not use reserved words as column names (for example `last_value` broke V020).
  - In a `UNION`, **give every part full column aliases**, because any part can end up first when parts are added by permission.
  - TINYINT(1) maps to bool.
  - JSON column names are PascalCase.
- **Dapper:** do not map into nullable tuples; use small classes. Use parameters only; never put user input into SQL text.
- **Background jobs** implement `IBackgroundJob` and are registered with `AddBackgroundJob<T>("key")`. Each needs a `job_schedules` seed row in a migration and appears in Settings › Background jobs. Jobs must be safe to re-run (idempotent) and must not send duplicate alerts.
- **Audit:** every create, update or delete writes `audit.WriteAsync(...)` with the module name. **Notifications:** use `NotificationService.NotifyAsync` with a valid category plus `entity_type` and `entity_id`, and add the route to the notification `LINKS` map in `notifications.component.ts`.

### Frontend (Angular 22)
- **Components:** standalone components, signals, `@if` / `@for`, lazy routes in `console.routes.ts`, each with `data: { permission: ... }`. Add sidebar entries in `core/models/nav.model.ts` with a permission.
- **API clients:** each feature has an `*.api.ts` client using `API_BASE_URL`. Error messages come from `apiErrorMessage(err, fallback)`.
- **Building scope:** list screens that have a building filter follow the top bar picker (`BuildingScope` service): apply the saved choice on load, follow `changes`, and never override an explicit `?buildingId=` deep link.
- **Styles:** use the console look: `@use "scss/console" as c; @include c.blocks;` and tokens from `src/scss/_tokens.scss`. Reuse the existing classes (page-header, kpi-row/kpi-card, filter-bar, table-card/data-table, pill tone-*, dialog, notice, empty-state). No new colours outside the tokens.
- **Formatting:**
  - Indian number grouping and ₹, using the helpers in `core/format/format.ts`.
  - Dates as DD Mon YYYY.
  - All links stay inside `/app/...`. A link that carries a filter uses `routerLink` plus `queryParams`.
- **Every screen has:**
  - loading skeletons;
  - an empty state with a next step;
  - an error notice;
  - a working layout at 390 px (phone), 768 px and 1440 px, with no sideways scroll;
  - keyboard access, and labels or `aria-label` on every control.
- **Every action button:** disables while busy, shows the server's message, and refreshes the data afterwards.
- **Bundle:** the initial bundle must stay under the 500 kB budget. It is about 507 kB today, so fix that in Step 7.

---

## 5. Step 0 — build a trustworthy baseline (do this before any new feature)

This is the most important step. The C# backend has **never been compiled in the environment that wrote it**, and the earlier end-to-end tests ran against a Python stand-in that is not in the repository.

1. **Build everything:**
   - `dotnet build backend/Facilio.slnx`. Fix every compile error and warning that points to a real bug, and log each real bug.
   - `npm ci && npx ng build`.
2. **Database:** create an empty MySQL 8 database and run the migration runner for V001–V024. Confirm the demo seed loads. Write the exact commands in `docs/running-locally.md`.
3. **Run the app:** start the API and Angular together (`npm run build:api`, or `ng serve` with `proxy.conf.json`). Sign in as each demo account:
   - `demo.owner@facilio.dev`, `demo.fm@facilio.dev`, `demo.accountant@facilio.dev`, `demo.tech@facilio.dev`, `demo.viewer@facilio.dev`;
   - passwords are in the `demo_accounts` seed; never write them in docs.
4. **Create a real end-to-end test suite** in the repository at `tests/e2e/`, using Playwright with TypeScript, against the real API and a freshly migrated, seeded database.
   - Add `npm run test:e2e`.
   - Add a script `tests/e2e/reset-db.(sh|ps1)` that recreates the database and runs the migrations.
5. **Port the existing behaviour into that suite first**, so you have a regression net before you change anything. At minimum it must cover:
   - **Sign-in:** wrong password message, lockout after 5 attempts, token refresh, sign-out revokes the session, route guard redirect, and the technician landing on `/app/my-work`.
   - **Work orders:** create; assign, start, hold, resume, complete, verify; the required checklist item blocks completion; SLA state; the overdue KPI matches the overdue list; the technician sees only their own and their team's work.
   - **Preventive plans:** generator run once, no duplicate on re-run, pause and resume.
   - **Assets:** create, hierarchy and cycle guard, meter readings (a reading lower than the last is rejected), a threshold raises a work order, QR label, public scan request, staff scan opens the asset, expiry alerts with no duplicates.
   - **Inventory:**
     - receive, transfer (moving more than is in stock is refused), count;
     - reserve, issue and return stock on a work order;
     - a purchase request needs approval above the limit, then becomes an order with partial and full receipts;
     - the reorder job.
   - **Vendors:**
     - scorecard;
     - only a vendor that was never used can be deleted;
     - a contract with assets, renewal, and no alert from a renewed contract.
   - **Inspections:** template with required items; completing needs a remark on every fail; each failed item becomes a work order with its photo; a technician sees only their own inspections.
   - **Service portal:** tenant request with a photo; the request status follows the work order; status check with phone or email; the honeypot field blocks bots.
   - **Dashboard:** each role sees only its own cards (a technician sees no money). The overdue card matches Maintenance. Links stay in `/app`.
   - **Notifications:** badge count, a link for each type, mark read, own channel settings for every role, the building picker filters screens.
6. Run the suite **green** and commit it. From now on, every feature adds its own tests to this suite, and the **whole** suite must pass before each push.

---

## 6. The work, in order

Work through these steps in order. Each item is finished only when it meets the **Definition of Done** in §8.

### Step 1 — Leasing and finance screens on the live API (Phase 4)

**These screens still show Phase 1 sample data:** Buildings, Spaces, Parking, Companies, Business Hub, Lead upload, Quotations, Billing, Payments and Reports, plus most Settings sub-pages.

Endpoints that already exist:
- **Property:** `buildings`, `spaces`, `allocations`, `allocations/matches`, confirm and cancel.
- **CRM:** `leads/pipeline`, lead stage, activities, site visits; `companies` CRUD.
- **Sales:** `quotations` with summary, follow-ups, items, send, status and escalate; `leases`.
- **Billing:** `invoices` with send, cancel and generate; `payments` with summary, receipt and refund.
- **Ledger:** `accounts`, `entries`, trial balance, statements, profit and loss, cash flow.
- **System:** reports (`reports/{type}` and export, saved reports, export jobs), audit, approvals and decide.

For each screen: read its page in UI spec doc 03 and its requirements in doc 01, then connect every KPI, filter, column, action and empty state. Add the backend pieces that are missing:

1. **Buildings** (with Overview, Floors, Rooms, Staff and Devices tabs):
   - add floor and room CRUD where it is missing;
   - documents with expiry;
   - floor plans should reuse `floors/{id}/plan`.
2. **Spaces and the allocate wizard:**
   - the space list, filters and layout toggle;
   - the wizard flows matches → allocation → approval → confirm, and updates space status.
3. **Parking and parking allocation.** There is **no parking API yet**:
   - add `V025__parking.sql` if the tables in doc 04 are missing;
   - add the service, controller and permission `parking.*`;
   - slots, EV slots, allocation to a company or lease, and occupancy.
4. **Companies and the company detail page** (all 8 tabs in doc 03):
   - leases, allocations, invoices, payments, contacts, documents, requests and activity.
5. **Business Hub:**
   - add leads list, create, update, assign and import endpoints, because only the pipeline exists today;
   - pipeline stages, activities, site visits and follow-ups.
6. **Lead upload:**
   - upload a business card, PDF or image through `FileService`;
   - extraction goes through an **AI provider interface** (Step 5). With no key configured, items land in the review queue for manual entry, marked "AI not configured". Never fake extracted data.
   - deduplicate on email and phone.
7. **Quotations and quotation create:**
   - line items, taxes, PDF and print;
   - send (by email when SMTP is configured);
   - statuses, follow-ups, escalation;
   - accepting a quotation creates a lease.
8. **Billing and bill create:**
   - invoices from leases, GST, statuses, send, cancel, generate;
   - post to the general ledger (`V010` double entry).
9. **Payments:**
   - record a payment, part payments, receipt PDF, refund, summary;
   - post to the ledger;
   - the invoice balance updates.
10. **Reports** (5 tabs in doc 03): dynamic columns, filters, CSV/XLSX export through `reports/{type}/export` and the export job, and saved reports.
11. **Settings sub-pages:**
    - **Building profile.**
    - **Users:** invite by email → accept-invite page → set password; deactivate; reset password; assign roles per building.
    - **Roles and privileges:** a permission matrix editor with scope (`all` / `own` / `assigned`); system roles are protected; the last Owner can never be removed.
    - **Approval workflow:** rules and limits; the purchase approval limit lives here.
    - **Space and parking configuration:** rates.
    - **Billing configuration:** Owner edits, Admin reads only.
    - **Audit log viewer:** filters and export.
    - **Archive:** restore and purge.
    - **Contact upload.**
12. **Auth pages:**
    - forgot password → email reset link (needs SMTP) → reset;
    - accept invite;
    - the onboarding wizard (doc 05 setup order).

### Step 2 — Background jobs from doc 06 that are missing

The runner has `maintenance.overdue`, `maintenance.pm`, `maintenance.sla`, `assets.expiry`, `inventory.reorder` and `notifications.digest`. Add these:

- **Nightly status job** (01:00):
  - marks overdue invoices, expiring leases and expiring documents;
  - refreshes vacancy days.
- **Monthly bill generator** (on the billing day): creates draft invoices for active leases, once per period. Re-running it never creates duplicates.
- **Reminder sender** (hourly): payment reminders before the due date and after it is overdue, using each user's channel preferences.
- **Follow-up escalator** (hourly): quotation follow-ups that are overdue by the configured number of days.
- **Archive purge** (weekly): records deleted more than 90 days ago.
- **Export builder** (on demand): large CSV, XLSX and PDF files.
- **Insight builder** (every 6 hours): AI insight cards, once Step 5 is done.

### Step 3 — Maintenance milestones J, K, L

- **J. Visitors and space booking:**
  - **Visitors:** pre-registration by a tenant or staff, check-in and check-out, a printable badge with a QR code, a visitor log, and the host is notified.
  - **Bookings:** meeting room and desk booking with clash checks, a calendar view, and cancellation.
- **K. Maintenance reports and exports:**
  - mean time to repair (MTTR), first-response time, SLA compliance %, preventive maintenance (PM) compliance %;
  - cost by asset, building and vendor; parts used; technician workload;
  - CSV/XLSX export;
  - a scheduled email report (needs SMTP).
- **L. Admin panel:**
  - turn modules on or off per organisation, and hide the sidebar entries of modules that are off;
  - numbering prefixes and formats;
  - branding (logo and colours within the design tokens), used in emails and PDFs;
  - teams management;
  - background job visibility, following the answer to question 6 (§7).

### Step 4 — Real-time updates (SignalR)

- A hub that authenticates with the same JWT.
- Push new notifications (the badge updates instantly), work order changes and dashboard refreshes.
- Keep the one-minute poll as a fallback when the connection drops.
- Groups are per organisation and per user. Never send another organisation's events.

### Step 5 — AI features (Phase 3)

Build the AI features behind one `IAiProvider` interface. The key, model and monthly cost cap per organisation are set in Settings › AI agent and stored encrypted. Every call logs tokens and cost.

- Lead extraction from cards, PDFs and images.
- Lead scoring with buying intent.
- The AI search panel (Ctrl/Cmd+K is already wired to `/ai/ask`): answers must quote real organisation data and link to the records.
- Space recommendations for quotations.
- Maintenance insights.

**With no key configured**, every AI surface says "AI is not configured — add a key in Settings › AI agent" and the rest of the product still works. Never return invented answers.

**Agent channels** (email, WhatsApp, voice): build the integration layer and settings only. Leave them switched off until the owner adds accounts (question 4).

### Step 6 — Website pixel match

This machine has internet access, so do the following:
1. Run `npm run site:capture` to capture facilio.com.
2. Import the result.
3. Run `npm run site:compare` and fix the differences until `build/site-compare/report.html` shows that every page matches at 1440, 768 and 390 px.
4. Commit the capture data and the report summary, not the screenshots.

### Step 7 — Hardening

- **B-009:** store a hash of each demo password, not the password itself (follow question 2).
- **Bundle:** get the initial bundle under 500 kB by lazy-loading heavy libraries and checking the imports in the shell.
- **Security pass:**
  - authorisation on every endpoint, with a test that lists every route and its permission;
  - organisation isolation, tested with a second organisation;
  - rate limits on public endpoints;
  - file upload type and size checks;
  - HTML escaping in PDFs and emails.
- **Hosting:**
  - an IIS deployment guide: `docs/deploy-iis.md`, covering publish, the app pool, the URL rewrite for Angular, connection strings from environment variables, and HTTPS;
  - an `appsettings.Production.example.json`.
- **Performance:** add indexes for every new list filter, and check with `EXPLAIN` that the main lists do not scan whole tables at 10,000 rows.

### Step 8 — Acceptance (Phase 5)

- **Acceptance report:** write `docs/acceptance-report.md`. It has one row for each of the 107 requirement IDs in doc 07, with:
  - the test that proves it (file and test name),
  - the result,
  - notes.

  Any requirement that is not covered is listed as **not covered**, with the reason. Never mark one done without a test.
- **Role coverage:** run the full suite under all 6 roles. For each module, check that the numbers match across roles; for example, the dashboard overdue count equals the Maintenance overdue count for a role with full scope.
- **Close-out:** update `CLAUDE.md` "Last state", `docs/REMAINING.md` (which should be empty or contain only owner-blocked items), `docs/bug-log.md` and `docs/questions.md`.

---

## 7. Open owner decisions: do not stop, use these defaults

Build the default below. Make it configurable where that is cheap, and note "default used, awaiting owner" against the question in `docs/questions.md`.

| Q | Default to build |
|---|------------------|
| 1 PrimeNG licence | Keep PrimeNG. Read the licence key from config if one is present. If B-008 still shows, replace the few PrimeNG components in the console with the existing console blocks. |
| 2 Demo passwords | Store only hashes. The login page shows the demo passwords from server config. |
| 4 AI and channels | Build the provider interfaces and settings; leave them switched off with no keys. |
| 5 Old work orders' SLA | Do not backfill. |
| 6 Background jobs page | Owner only per organisation; a platform-admin flag for multi-tenant hosting. |
| 7 SLA clock on hold | Add an organisation setting "Pause SLA while on hold", default **on**. |
| 8 Public QR requests | Contact optional (keep as is). |
| 9 Inventory tab on assets | Add a read-only "Parts" tab listing items used on the asset's work orders. |
| 10–11 Approval limit and GST | Keep ₹25,000 and Admin as approver, and 18% GST. Both editable in Settings. |
| 12 Emailing purchase orders | "Email to vendor" button, enabled when SMTP is configured. |
| 13 Vendor portal | Build a basic vendor portal (sign in, see assigned work orders, update status, upload invoice) and quotes on purchase requests. |
| 14 Recurring inspections | Templates can repeat on a schedule, like preventive plans. |
| 15 iPhone scanning | Keep the camera-app fallback. |
| 16 Offline My work | Read-only offline cache of My work (service worker). Queue Start and Complete and sync them when back online. |
| 17 Digests | A digest holds back individual email alerts, sends one email summary, and keeps in-app alerts. |
| 18 Viewer building picker | Give Viewers a read-only buildings list endpoint so the picker works. |

---

## 8. Definition of Done (for every screen and feature)

A screen or feature is done only when **all** of these are true:

- [ ] Real API and real database. Zero sample data. No `TODO`, "coming soon" or dead buttons.
- [ ] Permission key on every endpoint, row scope applied, and a role without access gets a hidden menu entry plus a 403 or 404 from the API, proven by a test.
- [ ] Validation on the server, with field errors shown next to the fields, and plain-language messages.
- [ ] List screens have search, filters, sort, paging and CSV export, and their KPI cards match the list when clicked.
- [ ] Audit entries are written. Notifications go out where the spec says, and each one opens its record.
- [ ] Loading, empty and error states. Works at 390, 768 and 1440 px with no sideways scroll. No console errors.
- [ ] Playwright tests for the main flow plus at least one refusal or validation case, run under each role that matters.
- [ ] `dotnet build`, `ng build` and `npm run test:e2e` are all green, and the migrations run on a fresh database.
- [ ] Docs updated: architecture note, `REMAINING.md`, bug log, and questions if anything was "proposed".

---

## 9. Working loop and reporting

For each item:
1. Read the spec.
2. Write or extend the tests.
3. Build the backend.
4. Build the frontend.
5. Run the full suite.
6. Fix any failure at its root cause.
7. Update the docs.
8. Make small commits, then push to both branches.

After each push, report in this format (plain English, short):

```
Done: <what a user can now do>
Tests: <suite results, e.g. 214 passed, 0 failed>
Bugs found/fixed: <B-0xx …>
Commits: <full 40-char SHAs>
Not done / blocked: <anything left, and why>
Next: <next item>
```

**Stop only when** `docs/REMAINING.md` contains nothing but items blocked on the owner, such as accounts and keys. Each of those must state exactly what the owner must provide.

**Do not stop to ask questions** that §7 already answers. Ask the owner only about something irreversible or costly, such as spending money on a provider account, deleting real data, or deploying publicly.
