# Facilio — Property Leasing & Building Operations Platform

> By **PIXOUS Technologies**

A complete enterprise platform for commercial building management: leasing, tenant operations, assets, maintenance, billing, and AI-powered insights.

## Status

What is finished and what remains is listed in [docs/REMAINING.md](docs/REMAINING.md). Open questions for the owner are in [docs/questions.md](docs/questions.md).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Angular 22 + SCSS + PrimeNG v22 + Bootstrap (grid only) |
| **Backend** | .NET 10 (API, BAL, DAL, Model, Utils) |
| **Database** | MySQL with versioned migrations |
| **Hosting** | IIS-ready (serves API + Angular together) |

## Public website

The facilio.com pages (home, products, AI agents, industries, pricing, case
studies, blog, Knowledge Hub…) are an Angular feature (`src/app/site`) backed
by the .NET API and MySQL (`site_pages`, `site_settings`, `site_submissions`).
Edit them in the console under **Settings › Site content**; website forms land
there too. `npm run site:capture` (on a machine with internet access) brings in
every remaining facilio.com page with its images and videos stored locally.
See `docs/site-architecture.md`.

## Project Structure

```
src/
├── app/
│   ├── site/           # Public website: page renderer, header, assistant, behaviours
│   ├── core/           # API config, PrimeNG setup, demo services, models
│   ├── shared/         # Reusable components, pipes, layouts
│   │   └── layouts/    # Main layout (sidebar+topbar), Auth layout
│   └── features/       # Lazy-loaded feature modules
│       ├── auth/       # Login, forgot password, invite, onboarding
│       ├── dashboard/  # Main dashboard
│       ├── business-hub/  # Lead pipeline (CRM)
│       ├── buildings/  # Building management
│       ├── spaces/     # Space inventory & allocation
│       ├── parking/    # Parking management
│       ├── companies/  # Tenant companies
│       ├── assets/     # Asset register
│       ├── maintenance/ # Work orders
│       ├── quotations/ # Quote creation & pipeline
│       ├── billing/    # Invoice management
│       ├── payments/   # Payment collection
│       ├── reports/    # Reporting module
│       ├── notifications/ # Notification centre
│       └── settings/   # 10 admin config pages
├── scss/               # Design tokens & mixins
└── assets/             # Images, icons
```

## Modules (33 Pages)

1. **Auth**: Login (email+QR), Forgot Password, Accept Invite, Onboarding Wizard
2. **Dashboard**: KPI cards, Attention list, Insights, Calendar, Activity feed
3. **Business Hub**: Lead pipeline (8 stages), Opportunities table, Charts
4. **Buildings**: Overview, Floors, Rooms, Staff, Devices, Documents, Utilities
5. **Spaces**: Inventory list, Layout view, Allocation wizard (4 steps)
6. **Parking**: Slot management, Layout view, Allocation flow
7. **Companies**: Tenant list, Detail page with 8 tabs
8. **Assets**: Inventory, Purchase tracking, Floor plan pinning
9. **Maintenance**: Task management, Preventive schedules, Approval workflows
10. **Quotations**: Pipeline, Create quotation, AI recommendations
11. **Billing**: Invoice management, Create bill, Status tracking
12. **Payments**: Collection tracking, Receipt generation
13. **Reports**: 5 report tabs with filters and export
14. **Notifications**: Grouped by time, categorized, mark as read
15. **Settings**: Building, Users, Roles, Approval, Channels, Spaces, Billing, Audit, Archive

## Roles

| Role | Access |
|------|--------|
| Owner | Full access including billing and settings |
| Admin | Day-to-day operations, all modules |
| Facility Manager | Buildings, spaces, parking, assets, maintenance |
| Accountant | Billing, payments, quotations (read-only elsewhere) |
| Technician | Assigned maintenance tasks only |
| Viewer | Read-only access to reports and dashboards |

## Running the console

Angular 22 needs **Node 22.22.3+, 24.15+ or 26+**.

```bash
npm install
npm start            # dev server on http://127.0.0.1:4200
npm run build        # production build to dist/
```

`npm start` proxies `/api` to the API on `http://127.0.0.1:5143`
(`proxy.conf.json`). Open `http://127.0.0.1:4200/` for the website,
`/login` for the sign-in screen and `/app` for the console. PrimeNG 22 is a licensed
release: without a PrimeUI licence the library shows its "Invalid PrimeUI
License" badge in the corner. It does not affect the pages.

## Running the API

```bash
dotnet build backend/Facilio.slnx          # all five projects
dotnet run --project backend/src/Facilio.API
```

To host everything from the API (one IIS site), run `npm run build:api` first:
it copies the Angular build into `backend/src/Facilio.API/wwwroot`, and the API
serves the website, the console and `/api/v1` together.

The API reads `ConnectionStrings:Facilio` (MySQL 8) and `Jwt:Secret` from
`backend/src/Facilio.API/appsettings.Development.json`. On first start it
applies `backend/database/migrations/*.sql` in order and records each applied
version in `schema_migrations`. Migrations `V001`–`V007` create the 64 tables,
`V008` seeds roles, the 150 permission keys and lookups, `V009` seeds a demo
organisation, `V014` adds the website tables and `settings_site.*` permissions;
the website content is then seeded from `backend/database/site`. Never commit
credentials.

## Build Phases

1. **Phase 1**: Complete Angular UI (all 33 pages) ✅
2. **Phase 2**: Backend (.NET 10 + MySQL) — 64-table schema plus a
   double-entry general ledger (V010), migrations runner, metadata-driven CRUD
   repository, Argon2id auth with refresh rotation, roles and the 150-key
   permission matrix, audit, notifications, numbering, dashboard, approvals,
   leads, quotations, leases, allocations, billing, payments, assets,
   maintenance, AI search and reports, and the REST controllers behind them
   (`docs/api-architecture.md`). Background workers and the Angular-to-API wiring
   next.
3. **Phase 3**: AI features (lead scoring, search)
4. **Phase 4**: Integration (live data, SignalR)
5. **Phase 5**: Testing (all roles, all requirements)

---

*Confidential — PIXOUS Technologies, December 2026*
