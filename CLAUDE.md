# FACILIO — Build Instructions for Claude

## What this project is

Facilio is a **property leasing and building operations platform** by PIXOUS Technologies. It is a single product that covers: buildings, floors, spaces, parking, companies (tenants), leads/pipeline, quotations, leases, allocations, billing, payments, assets, maintenance, reports, notifications, AI features, and full admin configuration with roles and permissions.

## Repository

- **GitHub:** `https://github.com/harishpixous-commits/Facilio_Platform.git`
- **Branch:** `main`
- **Last state:** Phase 1 UI complete (all 33 pages). Phase 2 backend has the 64-table schema plus a double-entry general ledger (`V010__general_ledger.sql`, ported from MetanicPlatform), the metadata-driven Dapper repository, Argon2id auth, roles + 150-key permission matrix, and every service from auth through reports. The REST API is built on top of them: JWT bearer auth, the DB-backed permission filter, uniform `ApiError` responses, controllers for auth, dashboard, CRM, property, sales, billing, assets and system (see `docs/api-architecture.md`). `dotnet build backend/Facilio.slnx` succeeds and `/health` answers. The public website (formerly the static `public/mirror` copy of facilio.com) is now Angular (`src/app/site`) on the .NET API and MySQL (`V014__site_cms.sql`, `SiteController`, seed in `backend/database/site`), edited in Settings › Site content — see `docs/site-architecture.md`. Connected CMMS Phase 1 has started: V015 work orders (SLA policies, teams, checklists, labour, status flow), `WorkOrdersController`, real console sign-in with token refresh and a route guard, live Maintenance list/create/detail screens and Settings › Maintenance setup — see `docs/cmms-architecture.md`, `docs/bug-log.md`, `docs/questions.md`. Milestone C adds the background job runner (V016: overdue, preventive generator, SLA watch, Settings › Background jobs), preventive plans, role scope for work orders and permission-checked navigation. Milestone D adds file storage with signed links, the live asset register (V017: hierarchy, floor-plan pins, meters and usage-based preventive plans, documents, purchases, QR labels with a public request page, warranty/AMC/certificate alerts). Milestone E adds inventory and purchasing (V018: stores, items, per-store stock with a movement ledger and average cost, parts reserved/issued/returned on work orders, purchase requests with approval, purchase orders with goods receipts and print, daily reorder check) and fixes the work order cost approval outcome (B-021). Milestones F–I add vendors and contracts with renewal (V023), inspections with phone checklists and failed items raising work orders (V019, V022), the tenant service portal with QR poster and status check (V021), atomic numbering (V020) and the technician's phone-first My work screen. Live notifications (V024: inbox, badge, channels, digest job), the top bar building picker and the live dashboard followed; the dashboard is cut to each role's permissions (B-037 to B-040). The open work list is `docs/REMAINING.md`. Step 0 of `docs/CODEBUFF_PROMPT.md` is done: the C# compiles and runs against MySQL 8, V001–V025 apply on an empty database, all six accounts sign in, and `npm run test:e2e` runs 44 Playwright tests against that database (see `docs/running-locally.md` and `tests/e2e/README.md`). That baseline fixed B-041 (no buildings list for a Viewer's picker) and B-042 (expiry alerts switched off by a seeded default, repaired by V025). Milestone K adds maintenance reports (V050: summary, trend, breakdowns, technicians, parts, CSV/Excel export, weekly/monthly email subscriptions). Milestone J adds visitors (pre-registration, walk-in check-in, QR pass, day-close job) and room/desk booking with a locked clash check (V051). Step 2 adds the business jobs (V052: nightly status, monthly bills from billing settings, payment reminders, quotation follow-up escalation, archive purge; B-044, B-045). Milestone L adds Settings › Organisation (V053: module switches that remove a module's permissions, numbering formats, branding with logo and accent colour used on passes and emails). The export builder (V054, Insights › Exports) builds large CSV, Excel and PDF exports in the background (B-046 to B-050). Inspection templates can repeat on a schedule (V055, question 14), the SLA clock pauses while work is on hold (V056, question 7), assets list the parts used on their work orders (question 9) purchase orders can be emailed to the vendor (question 12), alerts are emailed with digests holding them back (V057, question 17, B-054), and My work works offline with a service worker and a synced queue (question 16, B-055). Next: Codebuff connects the leasing and finance screens and the remaining Settings sub-pages (CODEBUFF_PROMPT Step 1), then Steps 4–8.

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | Angular + SCSS + PrimeNG + Bootstrap (grid only) | Angular 22, PrimeNG v22 |
| Backend | .NET (API, BAL, DAL, Model, Utils) | .NET 10 |
| Database | MySQL with versioned migrations | MySQL 8+ |
| Hosting | IIS-ready (API + Angular together) | |

## Project Structure

```
src/
├── scss/
│   ├── _tokens.scss        # Brand colors, fonts, spacing, shadows
│   ├── _mixins.scss         # Responsive, card, status badge, skeleton mixins
│   └── _page-shared.scss    # Shared page patterns (KPI, table, filter, pipeline)
├── app/
│   ├── core/models/nav.model.ts   # Sidebar navigation structure
│   ├── shared/layouts/
│   │   ├── auth-layout/           # No sidebar (login, forgot, invite, onboarding)
│   │   └── main-layout/          # Sidebar + topbar shell
│   │       ├── sidebar/
│   │       └── topbar/
│   ├── site/                      # Public website (Angular renderer, header, assistant, behaviours)
│   └── features/                  # All 37 lazy-loaded components
│       ├── auth/ (login, forgot-password, accept-invite, onboarding)
│       ├── dashboard/
│       ├── business-hub/
│       ├── buildings/
│       ├── spaces/ (+ allocate/)
│       ├── parking/ (+ allocate/)
│       ├── lead-upload/
│       ├── companies/ (+ company-detail/)
│       ├── assets/ (+ asset-create/)
│       ├── maintenance/ (+ maintenance-create/, maintenance-detail/)
│       ├── quotations/ (+ quotation-create/)
│       ├── billing/ (+ bill-create/)
│       ├── payments/
│       ├── reports/
│       ├── notifications/
│       └── settings/ (+ 10 sub-pages)
```

## Design System

- **Primary:** `#0e3aab` (navy), Accent: `#3d39ae`, Primary dark: `#1d197d`
- **Fonts:** Inter (body/headings), Poppins (UI/brand)
- **Status colors:** Green `#15803d` (success), Amber `#a27d17` (warning), Red `#dc2626` (error), Blue `#0e3aab` (info), Grey `#6b7280` (inactive)
- **Surfaces:** Page bg `#fcfdff`, Cards `#ffffff`, Border `#e5e7eb`
- **Responsive:** Mobile 576px, Tablet 768px, Desktop 1100px
- **Number format:** Indian grouping (2,38,450), Rupee symbol (₹), Dates DD Mon YYYY

## Roles (6)

| Role | Access |
|------|--------|
| Owner | Full access including billing config and settings |
| Admin | Day-to-day operations, all modules, cannot edit billing config |
| Facility Manager | Buildings, spaces, parking, assets, maintenance |
| Accountant | Billing, payments, quotations; read-only elsewhere |
| Technician | Assigned maintenance tasks only |
| Viewer | Read-only reports and dashboards |

## Build Phases

### Phase 1: UI ✅ COMPLETE
All 33 pages from the UI specification built in Angular. Every page has KPI cards, filters, tables, status badges, action buttons, empty states, and responsive layout.

### Phase 2: Backend

Layout as built:

```
backend/
├── Facilio.slnx
├── database/
│   ├── migrations/V001..V009 (7 schema files, 2 seeds)
│   └── tools/generate_seed.py, generate_demo.py
├── src/Facilio.Model      domain entities, table metadata, DTOs, constants
├── src/Facilio.Utils      Argon2id hashing, JWT, Indian formatting, CSV, mail
├── src/Facilio.DAL        MySQL factory, migration runner, CRUD repository, auth queries
├── src/Facilio.BAL        services: auth, permissions, audit, notifications,
│                          numbering, dashboard, approvals, leads, quotations,
│                          allocations, billing, maintenance, AI, reports, seeder
└── src/Facilio.API        controllers, permission filter, exception middleware, host
```

Per scope:

Build the .NET 10 backend following the PixCart architecture:
- **Solution structure:** API project (Controllers, Middleware, Service, Configurations), BAL (interfaces, business logic, background workers), DAL (database helpers, versioned SQL migrations starting from V001__schema.sql), Model (domain models, constants, Mapster mapping), Utils (MySQL access, mail, SMS, file handling, encryption, tokens, JSON, dates)
- **Database:** 64 MySQL tables from the Database Design document (7 domains: auth, building, leasing, finance, maintenance, system, AI)
- **Auth:** Argon2id password hashing, JWT access tokens (15 min), refresh tokens (14 days), 5-attempt lockout, forgot password with email reset links
- **Roles & Permissions:** 6 roles, module permission matrix with scope (all, own, assigned)
- **APIs:** RESTful endpoints from the API document, all CRUD + filters + pagination + export
- **Background jobs:** billing generation, overdue status checker, notification digest, lease renewal alerts, preventive maintenance scheduler

### Phase 3: AI Features
- Lead upload with AI extraction (business cards, PDFs, images)
- Lead scoring with buying intent
- AI search panel (natural language queries against organisation data)
- AI recommendations for quotations (space matching)
- AI maintenance insights

### Phase 4: Integration
- Connect frontend to live backend APIs
- SignalR for real-time notifications and dashboard updates
- All buttons, filters, exports, wizards working end-to-end
- No mock data, no placeholders

### Phase 5: Testing
- Test under all 6 roles
- Cross-role data consistency
- Acceptance checklist from document 07
- Bug log with severity tracking

## Specification Documents

The full specification set is in `/home/claude/src_docs/Facilio-Build-Documents-v1.0/PDF/`:
1. `00-Facilio-README.pdf` — Document guide and reading order
2. `01-Facilio-SRS.pdf` — 142 requirements, business rules, workflows, statuses
3. `02-Facilio-User-Stories-and-Use-Cases.pdf` — 61 user stories, 17 use cases
4. `03-Facilio-UI-Page-Specification.pdf` — All 33 pages with fields, filters, actions, states
5. `04-Facilio-Database-Design.pdf` — 64 tables, ER diagrams, data dictionary, indexes, seed data
6. `05-Facilio-Admin-Configuration-Roles-Permissions.pdf` — Setup order, permission matrix
7. `06-Facilio-API-Jobs-Integrations.pdf` — REST endpoints, background jobs, integrations
8. `07-Facilio-Acceptance-and-Test-Plan.pdf` — Acceptance checklist mapped to requirements

The HTML UI reference is in `/home/claude/src_ui/` and the live reference at `https://faciliomanage.netlify.app/login.html`.

Backup of full document set: `https://drive.google.com/file/d/1bUqUHXS_fJA9-xMevco5TwKL_XJxUvri/view`

## Rules

- Complete all work without excuses
- No credentials in chat; keep them in local config files only
- Small commits with full 40-char SHA reported after each push
- Do not push to shared/company repos or deploy publicly until owner verifies
- Keep a bug log: id, module, description, steps, expected, actual, severity, status
- Fix bugs at root cause, run regression after major fixes
- Where the UI HTML reference differs from the documents, documents win
- Where a document marks something as "proposed", collect it in a question list
