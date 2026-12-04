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
| GET/POST | `/reports/{type}`, `/reports/{type}/export`, `/reports/exports`, `/reports/saved` | Reports |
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
