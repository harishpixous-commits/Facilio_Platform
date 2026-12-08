> **Superseded (08 Dec 2026):** use [`docs/CODEBUFF_PROMPT.md`](docs/CODEBUFF_PROMPT.md), the up-to-date prompt for finishing the project.

# Facilio — Continuation Prompt

## Copy this ENTIRE prompt into a new Claude session to continue the work

---

## HOW TO START

**Step 1:** Connect GitHub in the new session (if not already):
```
Go to: https://claude.ai/customize/connectors → Connect GitHub
```

**Step 2:** Clone and set up:
```bash
git clone https://github.com/harishpixous-commits/Facilio_Platform.git /home/claude/facilio_platform
cd /home/claude/facilio_platform
npm install
npx ng build --configuration=development
```

**Step 3:** Read the CLAUDE.md in the repo — it has the full project context.

**Step 4:** Read the specification PDFs (they should be attached or downloaded):
- Download from: https://drive.google.com/file/d/1bUqUHXS_fJA9-xMevco5TwKL_XJxUvri/view
- Unzip and read in order: README → SRS → UI Spec → Database Design → Admin Config → API Doc → Test Plan

---

## THE PROMPT (paste this)

```
GitHub repo: https://github.com/harishpixous-commits/Facilio_Platform.git

Continue building the Facilio platform. This is a property leasing and building operations platform by PIXOUS Technologies. The repo already has the CLAUDE.md with full instructions — read it first.

WHAT IS ALREADY DONE (Phase 1 — UI):
- Angular 22 project with 37 standalone components, all 33 pages from the UI specification
- Full design system: SCSS tokens (#0e3aab navy primary, Inter/Poppins fonts, PrimeNG v22)
- Layout shell: collapsible sidebar (7 nav groups), sticky topbar (AI search, building selector, notifications, user menu)
- Pages built: Login (split layout with carousel + QR scan), Forgot Password, Accept Invite, Onboarding Wizard, Dashboard (8 KPIs, attention list, charts, activity feed), Business Hub (pipeline bar, leads table), Buildings (tabs for overview/floors/rooms/staff/devices), Spaces (KPIs, filters, table, layout toggle, allocate wizard), Parking (slot table, allocate flow), Lead Upload (image/PDF upload, AI review queue), Companies (list + detail with 8 tabs), Assets (inventory/purchase), Maintenance (task table, create/detail), Quotations (pipeline, create form), Billing (invoice table, create bill), Payments (collection tracking), Reports (5 tabs with dynamic columns), Notifications (grouped, All/Unread/Read), Settings home (10 cards), and all 10 settings sub-pages (Building Profile, Users, Roles, Approval, Channels, Space Config, Billing Config, Audit, Archive, Contact Upload)
- All pages compile and build successfully

WHAT TO DO NEXT — Phase 2: UI Polish + Backend

PART A — UI POLISH (do first):
1. Review every page and ensure ALL interactive elements work: every button opens something, every filter actually filters, every toggle toggles, every tab switches content, every form validates inline, every table sorts and paginates
2. Add proper loading skeleton states to every page
3. Add empty states with friendly messages and primary action buttons
4. Add success/error toast notifications for all actions (save, create, delete, send)
5. Make the Allocate Space wizard fully functional with all 4 steps (Customer details → Space selection → Documents → Review)
6. Make the Onboarding wizard fully functional with all 7 steps
7. Make the Create Quotation form fully functional with line items, totals calculation, discount, tax, preview, and send
8. Make the Create Bill form fully functional with billing items, auto-calculation, preview
9. Add the AI Search panel as a right-side overlay accessible from every page (Cmd+K shortcut)
10. Ensure all navigation links work correctly between pages
11. Test responsive layout on all breakpoints
12. After polish, push to GitHub with detailed commit messages

PART B — Backend (.NET 10):
1. Create the .NET solution with the same layer split as PixCart:
   - Facilio.API (Controllers, Configurations, Helpers, Infrastructure, Middleware, Service)
   - Facilio.BAL (Interfaces, BusinessLogic, BackgroundWorkers)
   - Facilio.DAL (DatabaseHelpers, Migrations starting from V001__schema.sql)
   - Facilio.Model (DomainModels, Constants, Mapping)
   - Facilio.Utils (MySqlHelper, MailHelper, SmsHelper, FileHelper, EncryptionHelper, TokenHelper, JsonHelper, DateHelper)

2. Database: Read the Database Design document (04) and create all 64 MySQL tables with:
   - V001__schema.sql: All CREATE TABLE statements with foreign keys, indexes
   - V002__seed_data.sql: Default roles, permissions, space types, parking types, billing defaults
   - DatabaseMigrator that runs versioned scripts on startup

3. Authentication:
   - Argon2id password hashing
   - JWT access tokens (15 min lifetime) + refresh tokens (14 days, 7 days with Remember Me off)
   - 5-attempt lockout for 15 minutes
   - Forgot password with time-limited email reset links
   - Organisation isolation (org_id on every query)

4. Roles & Permissions:
   - 6 default roles: Owner, Admin, Facility Manager, Accountant, Technician, Viewer
   - Permission matrix by module × action (view, create, edit, delete, approve, export) × scope (all, own, assigned)
   - Custom roles support

5. All APIs from the API document (06):
   - RESTful CRUD for every entity
   - Filter, sort, paginate on every list endpoint
   - Export to CSV/XLSX on report endpoints
   - Approval workflow for quotation discounts, maintenance costs, refunds, space reallocation

6. Background jobs:
   - Monthly bill generation on billing day
   - Overdue status checker (runs nightly)
   - Notification digest (real-time, daily, weekly based on user setting)
   - Lease renewal alerts (90 days, 30 days before expiry)
   - Preventive maintenance scheduler

7. After backend is complete, push to GitHub

PART C — Integration:
- Connect Angular frontend to .NET backend APIs
- Replace all mock/sample data with real API calls
- Add SignalR for live dashboard updates and notifications
- Every button, filter, export, wizard must work end-to-end against real database

PART D — AI Features:
- Lead upload: AI reads business cards, PDFs, images → extracts contacts
- Lead scoring: AI scores buying intent per lead
- AI search: natural language queries against org data
- Use a free AI provider (keys will be given separately, never in chat)

PART E — Testing:
- Test as every role (Owner, Admin, Facility Manager, Accountant, Technician, Viewer)
- Verify cross-role data isolation
- Run acceptance checklist from document 07
- Keep bug log: id, module, description, steps, expected, actual, severity, status

STRICT RULES:
- Read the CLAUDE.md in the repo first
- Complete all work without excuses; if something fails, find root cause and fix it
- No credentials in chat; keep in local config files only
- Small commits with full SHA reported after every push
- Do not deploy anything public until owner verifies
- Wherever the HTML reference differs from the specification documents, documents win
- Use Indian number formatting (₹2,38,450), dates as DD Mon YYYY
- Push all code to: https://github.com/harishpixous-commits/Facilio_Platform.git

Start with Part A (UI polish) now.
```

---

## SPECIFICATION DOCUMENTS

If the new session doesn't have the documents, download and attach them:
- **Google Drive link:** https://drive.google.com/file/d/1bUqUHXS_fJA9-xMevco5TwKL_XJxUvri/view
- **UI reference:** https://faciliomanage.netlify.app/login.html

The document set contains:
1. README (reading order guide)
2. SRS (142 requirements, business rules, workflows)
3. User Stories and Use Cases (61 stories, 17 use cases)
4. UI Page Specification (all 33 pages with every field, filter, action, state)
5. Database Design (64 tables, ER diagrams, data dictionary, indexes, seed data)
6. Admin Configuration (roles, permissions matrix, approval rules, notification defaults)
7. API, Jobs and Integrations (all REST endpoints, background jobs, external services)
8. Acceptance and Test Plan (checklist mapped to every requirement)

---

## CURRENT PROJECT STATE

| Item | Status |
|------|--------|
| Angular 22 scaffold | ✅ Done |
| Design system (tokens, mixins) | ✅ Done |
| Layout shell (sidebar, topbar) | ✅ Done |
| Routing (37 lazy routes) | ✅ Done |
| All 33 UI pages | ✅ Done (needs polish) |
| Interactive features | ⏳ Needs work (filters, wizards, forms) |
| .NET backend | ❌ Not started |
| Database (64 tables) | ❌ Not started |
| API endpoints | ❌ Not started |
| AI features | ❌ Not started |
| Integration | ❌ Not started |
| Testing | ❌ Not started |
