# Connected CMMS — work orders (Phase 1, milestone B)

Everything on these screens comes from MySQL through the API. There is no sample data in the Angular code.

## Database (V015__cmms_work_orders.sql)

- `maintenance_tasks` is the work order. V015 adds: `title`, `category`, `source` (manual, portal, email, whatsapp, phone, qr, pm, inspection, ai, api), requester name/email/phone, `team_id`, `sla_policy_id`, `response_due_at`, `responded_at`, `on_hold_reason`, `verified_at`, `verified_by`, `rating` (1–5) and `labour_cost`. Statuses add `open`, `assigned`, `on_hold` and `verified`.
- `maintenance_teams`, `maintenance_team_members`: teams, with one lead.
- `sla_policies`: response and resolution minutes per priority. One policy is active per priority. Every organisation gets defaults: Critical 30 min / 4 h, High 1 h / 8 h, Medium 4 h / 24 h, Low 8 h / 3 days.
- `work_order_checklist_items`: steps, optionally required.
- `work_order_labour`: time entries (running timers have no end time) with rate and cost.
- `maintenance_updates` (existing) is the activity timeline.
- New permissions `settings_cmms.view` / `settings_cmms.edit`: Owner and Admin edit, and the Facility Manager can view.

## Status flow (WorkOrderService.ActionsFor)

| From | Allowed actions |
|------|-----------------|
| open, scheduled, overdue, assigned | assign, start, hold, cancel |
| in_progress | assign, hold, complete, cancel |
| on_hold | assign, resume, cancel |
| under_amc | assign, start, complete, cancel |
| awaiting_approval | cancel (approval continues it) |
| completed | verify, reopen |
| verified, cancelled | reopen |

- `complete` is refused while required checklist steps are open. It stops running timers, totals labour, and sends the cost for approval when it exceeds the `maintenance_expense` approval rule.
- `hold` and `cancel` need a reason. `verify` takes a 1–5 rating.
- SLA state is worked out on every read: on track, at risk (under 25% of the time left), breached (past resolve-by, or past respond-by with no response), or met.

## API (WorkOrdersController, PascalCase JSON)

| Method and path | Permission |
|-----------------|-----------|
| `GET /api/v1/work-orders` with `status` (comma list or `active`), `priority`, `type`, `source`, `buildingId`, `assetId`, `assignedTo`, `teamId`, `due` (today, week, overdue), `search`, `sort` (created, due, priority, updated), `page`, `pageSize` | maintenance.view |
| `GET /api/v1/work-orders/kpis?building_id=` (open, unassigned, overdue, due today, MTTR, SLA met %, PM compliance %, cost this month) | maintenance.view |
| `GET /api/v1/work-orders/options` (buildings, assets, people, teams, vendors for pickers) | maintenance.view |
| `GET /api/v1/work-orders/{id}` (detail with checklist, labour, timeline and allowed actions) | maintenance.view |
| `POST /api/v1/work-orders` | maintenance.create |
| `POST /api/v1/work-orders/{id}/{assign\|start\|hold\|resume\|complete\|verify\|reopen\|cancel}` | maintenance.edit |
| `POST /api/v1/work-orders/{id}/comments` | maintenance.edit |
| `POST/PUT/DELETE /api/v1/work-orders/{id}/checklist[/{itemId}]` | maintenance.edit |
| `POST /api/v1/work-orders/{id}/labour`, `POST …/labour/{entryId}/stop` | maintenance.edit |
| `GET/POST/PUT /api/v1/cmms/teams`, `/api/v1/cmms/sla-policies` | settings_cmms.view / .edit |

## Screens

- `/app/maintenance`: live KPIs (clicking one filters the list), "Needs attention", filters kept in the URL, search, sorting, paging. It refreshes every 30 seconds while the tab is visible.
- `/app/maintenance/create`: the form. Assets are filtered by the chosen building; `?asset=<id>` pre-fills the asset.
- `/app/maintenance/:id`: actions allowed by the status flow, checklist, labour timer and manual time, activity and comments, plus SLA, cost and requester panels.
- `/app/settings/maintenance`: SLA policies and teams.
- Console sign-in is real: `POST /auth/login`. The 15-minute access token is refreshed once on a 401, and `/app` requires a session. Demo personas are real users (see bug B-002).

## How it was tested here

The .NET code cannot be compiled in this environment (NuGet is blocked). Instead:
- Every SQL statement in WorkOrderService was run against MySQL 8 with V001–V015 applied.
- The Angular screens were driven in Chrome against a stand-in API that executes the same SQL, read straight from `WorkOrderService.cs`. The flow covered sign-in and guard, filters, KPIs, create, checklist gating, labour, hold/resume, complete, verify, comments, admin edits and role limits.

Run `dotnet build backend/Facilio.slnx` on a machine with NuGet access before deploying.
