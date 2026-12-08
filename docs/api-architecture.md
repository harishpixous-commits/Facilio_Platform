# Facilio API — architecture and the MetanicPlatform port

The backend is a .NET 10 solution with strict downward dependencies:

```
Facilio.API  →  Facilio.BAL  →  Facilio.DAL  →  Facilio.Model / Facilio.Utils
```

* **API** — controllers, the permission filter, the exception middleware, `Program.cs`.
  No SQL, no business rules.
* **BAL** — business rules and orchestration. Every method returns a
  `ServiceResult`/`ServiceResult<T>`; controllers translate it to HTTP.
* **DAL** — MySQL access only: `CrudRepository<T>` for the 64 tables,
  purpose-built repositories where a join or a transaction is unavoidable.
* **Model** — entities, table metadata (`[Table]`, `EntityTraits`), DTOs, constants.
* **Utils** — Argon2id hashing, JWT, Indian formatting, CSV/SpreadsheetML, mail.

## What was taken from MetanicPlatform

| Metanic (FastAPI + Next.js) | Facilio (.NET + Angular) |
|---|---|
| `capabilities/accounts/ledger` double-entry ledger | `V010__general_ledger.sql`, `Entities/Ledger.cs`, `DAL/LedgerRepository.cs`, `BAL/Services/LedgerService.cs` |
| Python `Decimal` + `NUMERIC(14,2)` | `decimal` + `DECIMAL(14,2)`, checked in the service and by DB `CHECK`s |
| Balanced-entry invariant (`sum(debit) == sum(credit)`) | `LedgerService.ValidateLines`, plus non-negative / one-side-per-line checks |
| Immutable entries, `post_reversing_entry` | No update or delete path for entries; `POST .../reverse` posts the mirror |
| Idempotency key + payload hash (409 on reuse with other content) | `source_idempotency_key`, `source_payload_hash`, unique key in V010 |
| `post_journal_entry` flushes, caller commits | `LedgerRepository.InsertEntryAsync` writes entry + lines in one transaction |
| Chart of accounts seeded per tenant (CASH, BANK, LOAN_RECEIVABLE…) | Seeded per org (CASH, BANK, RENT_RECEIVABLE, RENT_INCOME, GST_PAYABLE…) in V010 |
| Reports aggregate `ledger_entry_lines`, never business tables | Trial balance, statement, P&L and cash flow all aggregate lines |
| Tenant subdomain middleware (`request.state.tenant_id`) | JWT `org` claim + `PermissionFilter`; every query is org-scoped |
| `require_permission(...)` | `[RequirePermission(Permissions.BillingView)]` → `PermissionFilter` reads the DB matrix |
| Uniform error payload | `ApiError { code, message, fieldErrors, traceId }` |

Deliberately **not** ported: Metanic's lending/auto/retail domain modules,
Alembic, Next.js UI, its Postgres schema and its invite/QR flows (Facilio has its
own equivalents).

## Endpoints

All routes are under `/api/v1` and require a JWT (`Authorization: Bearer …`)
unless stated. Reads need the module's `.view` key, writes its `.create`/`.edit`,
approvals its `.approve` key.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Liveness (anonymous) |
| POST | `/auth/login` | Email + password, returns access + refresh tokens |
| POST | `/auth/refresh` | Rotates the refresh token |
| GET | `/auth/me` | Profile, roles, permissions, building scope |
| GET | `/dashboard/summary` | KPIs, attention, activity |
| GET | `/dashboard/attention`, `/activity`, `/upcoming`, `/space-selling` | Dashboard feeds |
| GET | `/dashboard/export?format=csv\|xlsx` | Spreadsheet export |
| GET/POST/PUT | `/buildings`, `/spaces`, `/companies`, `/vendors`, `/assets`, `/leases` | Master data |
| GET | `/allocations`, `/allocations/matches` | Allocation overview |
| POST | `/allocations`, `/allocations/{id}/confirm`, `/cancel` | Draft → confirm → cancel |
| GET/POST | `/quotations`, `/quotations/{id}`, `/send`, `/status`, `/items`, `/escalate`, `/followups`, `/summary` | Quotation lifecycle |
| GET/POST | `/invoices`, `/invoices/{id}`, `/send`, `/cancel`, `/generate` | Billing |
| GET/POST | `/payments`, `/payments/summary`, `/payments/{id}/receipt`, `/refund` | Collections |
| GET/POST | `/assets`, `/vendors`, `/maintenance/*` | Assets and maintenance |
| GET/POST | `/reports/{type}`, `/reports/{type}/export`, `/reports/exports`, `/reports/exports/{id}`, `/reports/saved` | Reports. Types: rooms, buildings, companies, leads, payments, quotations; filters `status` and `building_id` (building only for rooms and buildings). Each report also needs its module's view permission. `/export?format=csv\|xlsx\|pdf` is built while you wait up to 20,000 rows (PDF 10,000), otherwise 413; `POST /reports/exports` queues it (202) for the export builder; `GET /reports/exports[/{id}]` lists or reads your own exports, with a signed download link for 7 days |
| GET/POST | `/notifications`, `/read`, `/read-all`, `/settings` | Notification inbox |
| GET | `/audit` | Audit log |
| GET/POST | `/approvals`, `/approvals/{id}/decide` | Approval queue |
| GET/POST | `/ai/suggestions`, `/ai/ask`, `/ai/insights`, `/ai/insights/refresh` | Grounded AI answers |
| GET/POST/PATCH | `/ledger/accounts`, `/ledger/entries`, `/ledger/entries/{id}/reverse` | General ledger |
| GET | `/ledger/trial-balance`, `/ledger/accounts/{id}/statement`, `/ledger/reports/profit-loss`, `/ledger/reports/cash-flow` | Ledger reports |
| GET/POST/PUT | `/site/*` | Public website: pages, menus, settings, forms, assistant, and the Site content editor (see `docs/site-architecture.md`) |

## General ledger rules

1. A journal entry needs at least two lines; each line is a debit **or** a credit.
2. `sum(debit) == sum(credit)` and the entry total is non-zero.
3. Amounts are `DECIMAL(14,2)`: finite, at most two decimals, `<= 999,999,999,999.99`.
4. Every referenced account is active and belongs to the same org.
5. Entry + lines are written in one transaction.
6. Entries are immutable: corrections post a reversal that mirrors every line and
   shares the original `journal_ref`.
7. A source + idempotency key posts once; replaying it with different content is a
   `409 idempotency_conflict`, replaying it identically returns the original entry.

Postings: invoice issued (debit rent receivable, credit rent income + GST payable),
payment received (debit cash/bank, credit rent receivable), refund (debit rent
receivable, credit cash/bank). The carried-forward previous due is excluded so it is
never counted twice.

## Background jobs (V016 onwards)

All jobs run inside the API process (`JobRunnerService`). They are listed and can be run, paused and rescheduled in Settings › Background jobs. Each one is safe to run twice.

| Job | When | What it does |
|-----|------|--------------|
| `maintenance.overdue` | 01:00 | Work orders past their due date become overdue |
| `maintenance.pm` | 02:00 | Preventive plans create their work orders ahead of the due date |
| `maintenance.sla` | every 15 min | Warns before SLAs are breached and records breaches |
| `assets.expiry` | 03:00 | Warranty, AMC and certificate expiry alerts |
| `inventory.reorder` | 04:00 | Drafts purchase requests for items at their reorder level |
| `notifications.digest` | 08:00 | Daily and weekly digest of unread alerts, in the app and as one summary email (V057) |
| `maintenance.report` | 07:00 | Weekly (Mondays) and monthly (the 1st) maintenance report emails (V050) |
| `visitors.close_day` | 23:30 | Visitors who never arrived become no-shows; hosts of guests still signed in after their end time are told (V051) |
| `billing.nightly` | 01:00 | Invoices past their due date go overdue; renewal alert once, 90 days before a lease ends (the lease becomes "expiring"); ended leases expire; spaces get `vacant_since` (V052) |
| `billing.generate` | 05:00 | On each building's billing day (`billing_settings.billing_day`, default the 1st), draft invoices for the current month, using the building's GST and due days; never twice for a lease and month (V052) |
| `billing.reminders` | hourly | Up to four notices per unpaid invoice: before the due date (`remind_before_days`), then 1, 7 and 14 days late. Each is emailed to the tenant's contacts and logged in `payment_reminders`, which allows each notice once (V052) |
| `quotations.escalate` | hourly | A follow-up still open 5 days after its due date is escalated once to the owner, and the sales team is told (SRS QTN-09) (V052) |
| `archive.purge` | Sundays 02:30 | Permanently removes records deleted more than 90 days ago. Records still referenced by other data are kept (V052) |
| `notifications.email` | every minute | Emails new alerts to people on real-time with email ticked for the category; alerts for people on a digest are held for it; skipped when mail is not set up, email is off, or the alert is over a day old (V057) |
| `inspections.recurring` | hourly | Creates the inspection each repeating template owes for the organisation's day (lead days before it is due), for the default inspector, who is told. Never twice for one occurrence; occurrences missed by more than one period are skipped (V055) |
| `reports.exports` | every minute, and at once when an export is asked for | Export builder: builds queued exports (CSV, Excel, PDF), stores the file, tells the person; fails builds stuck over 30 minutes; removes files after 7 days (V054) |

Organisation-wide alerts (`NotifyOrganisationAsync`) reach only people who may open the module concerned (B-044).

## Running

```bash
cd backend
dotnet build Facilio.slnx
dotnet run --project src/Facilio.API --urls http://127.0.0.1:5080
```

`Database:ConnectionString` (or `appsettings.Development.json`) points at MySQL 8.
On boot the API applies `database/migrations/*.sql` in order, records them in
`schema_migrations`, then the seeder gives seeded owners the default password and
adds notification/billing defaults. If MySQL is unreachable the API still serves
(`/health` answers) and logs the bootstrap failure.

When an Angular build is present (`Spa:RootPath`: `dist/facilio/browser` in
Development, `wwwroot` after `npm run build:api`), the API also serves the
website and console, writing each website page's tags and content into
`index.html` (`Infrastructure/SpaHosting.cs`).

`Jwt:Secret` must be at least 32 characters; without it the process uses an
ephemeral key and logs a warning, so sessions end on restart.
