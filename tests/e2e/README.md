# End-to-end tests (Playwright, real API, real MySQL)

These tests drive the product the way a person does: some through the browser,
most through the same REST API the screens call. They run against the real
.NET API and a real MySQL 8 database — there is no stand-in server.

## One command

From the repository root:

```
npm run test:e2e
```

That command (`tests/e2e/run-e2e.mjs`):

1. recreates an empty `facilio_e2e` database (drop + create),
2. builds the API if `dist/` or the API binaries are missing,
3. starts the API on port 5143 with that database; the API applies V001…V0nn
   and seeds the demo accounts on boot,
4. waits for `/health`, then runs Playwright,
5. stops the API and exits with Playwright's exit code.

The Angular app is served by the same API (the API hosts `dist/facilio/browser`),
so the browser tests open `http://127.0.0.1:5143/login` — no second server.

## Requirements

- .NET 10 SDK (`dotnet --version`)
- a MySQL 8 server on `127.0.0.1:3306` with a user that may create databases.
  Point at another server with:
  - `E2E_DB_HOST`, `E2E_DB_PORT`, `E2E_DB_USER`, `E2E_DB_PASSWORD`
- Playwright's Chromium: `npx playwright install chromium`

## Reset the database only

```
npm run test:e2e:reset
```

## Layout

| File | What it proves |
|------|----------------|
| `tests/auth.spec.ts` | Sign-in, wrong password, lockout, refresh, logout revokes, route guard, technician landing, permission-checked menu |
| `tests/work-orders.spec.ts` | Create → assign → start → complete (blocked by a required checklist item) → verify, SLA state, overdue KPI matches the list, technician scope |
| `tests/preventive.spec.ts` | Generator creates one order, re-run creates no duplicate, pause and resume |
| `tests/assets.spec.ts` | Create, hierarchy cycle guard, meter reading goes down, threshold raises work order, QR + public scan, expiry job is idempotent |
| `tests/inventory.spec.ts` | Receive, transfer, transfer too much refused, reserve/issue/return on a work order, purchase request approval, partial and full receipt, reorder job |
| `tests/vendors.spec.ts` | Scorecard, delete only when never used, contract renewal stops the expiry alert |
| `tests/inspections.spec.ts` | Template with required items, fail needs a remark, failed item becomes a work order with its photo, technician sees only own |
| `tests/portal.spec.ts` | Tenant request, status follows the work order, status check with contact, honeypot blocks bots |
| `tests/dashboard.spec.ts` | Each role sees only its own cards, technician sees no money, overdue card matches Maintenance |
| `tests/notifications.spec.ts` | Unread badge, mark read, channel preferences per role, building picker for a viewer |
| `tests/maintenance-reports.spec.ts` | Figures for one category, week/month grouping and bad periods, CSV exports, technician and viewer scope, email subscription, the reports page |
| `tests/workplace.spec.ts` | Visitors: register, check in/out, validation, cancel reason, public pass, accountant and technician scope. Booking: clash, capacity, opening hours, length, two people booking at once, cancel rules, rooms |
| `tests/business-jobs.spec.ts` | Nightly status (renewal alert, lease expiry, overdue invoices), alerts only to people who may open the module, payment reminders once, follow-up escalation once |
| `tests/organisation.spec.ts` | Module switches for every role, Owner-only changes, custom number formats and reset, branding contrast rule |
| `tests/recurring-inspections.spec.ts` | Weekly template creates today's inspection once for its inspector, next date moves on, inactive stops; schedule validation |
| `tests/sla-pause.spec.ts` | On hold the SLA pauses and is not overdue; resume moves resolve-by later by the time on hold; setting off keeps the clock running; only Owner and Admin change it |
| `tests/cmms-defaults.spec.ts` | Parts used on an asset net of returns (Q9); a purchase order cannot be emailed while mail is not set up, and still can be marked sent (Q12); new alerts queued for email and skipped without mail (Q17) |
| `tests/exports.spec.ts` | Queued Excel export built, announced and downloadable; payments report and PDF; exports private to their owner; bad requests; billing switched off stops the payments export |

Tests create their own records with a unique suffix, so they can be re-run
without a reset. A reset is still the cleanest starting point.
