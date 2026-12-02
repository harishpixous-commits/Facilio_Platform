# Facilio — Property Leasing & Building Operations Platform

> By **PIXOUS Technologies**

A complete enterprise platform for commercial building management: leasing, tenant operations, assets, maintenance, billing, and AI-powered insights.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Angular 22 + SCSS + PrimeNG v22 + Bootstrap (grid only) |
| **Backend** | .NET 10 (API, BAL, DAL, Model, Utils) |
| **Database** | MySQL with versioned migrations |
| **Hosting** | IIS-ready (serves API + Angular together) |

## Project Structure

```
src/
├── app/
│   ├── core/           # Guards, interceptors, services, models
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

## Development

```bash
npm install
ng serve          # http://localhost:4200
ng build          # Production build to dist/
```

## Build Phases

1. **Phase 1**: Complete Angular UI (all 33 pages) ← Current
2. **Phase 2**: Backend (.NET 10 + MySQL)
3. **Phase 3**: AI features (lead scoring, search)
4. **Phase 4**: Integration (live data, SignalR)
5. **Phase 5**: Testing (all roles, all requirements)

---

*Confidential — PIXOUS Technologies, December 2026*
