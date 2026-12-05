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

## Milestone C — background jobs, preventive plans, role scope

### Who sees which work orders (MNT-06)
`role_permissions.scope_rule` is applied to the list, KPIs, export, detail and every action (`WorkOrderScope`):
- **all**: every order.
- **own**: orders they created or are assigned to.
- **assigned**: orders assigned to them or to a team they belong to. This is the Technician role.

Orders outside the scope answer 404. The sidebar, Settings cards and console routes are permission-checked (`permissionGuard`, route `data.permission`); anything else goes to `/app/no-access`.

### Background jobs (V016, `Facilio.BAL/Jobs`)
- `JobRunnerService` runs inside the API. It needs no extra server or Windows service.
- Every `Jobs:PollSeconds` (default 30) it claims due jobs in `job_schedules` with a lease. That is one conditional `UPDATE`, so with several API instances only one runs each job.
- Each run is written to `job_runs`. Settings › Background jobs shows schedules and history, and has "Run now" and schedule edits (`settings_jobs.view/edit`).
- Daily times are in `Jobs:TimeZone` (default Asia/Kolkata). Set `Jobs:Enabled=false` on an instance that should not run jobs.

| Job | Default | What it does |
|-----|---------|--------------|
| `maintenance.overdue` | daily 01:00 | Open, scheduled and assigned orders past their due date (organisation time zone) become `overdue`. The assignee or creator is notified and a timeline note is added. In-progress work keeps its status and shows as late. |
| `maintenance.pm` | daily 02:00 | Raises work orders from preventive plans `lead_days` before each due date. |
| `maintenance.sla` | every 15 min | At 75% of the response or resolution time, the assignee (or team) is warned. When a target is missed, the assignee, team lead and maintenance approvers are told. Each alert goes once per target (`work_order_sla_events`). On-hold and approval-pending work is skipped. |

### Preventive plans (MNT-07)
- `pm_schedules` now holds: building or asset, location, type, priority, every N days/weeks/months/years, days ahead, start and end dates, person/team/vendor, cost and a checklist template.
- Due dates count from the first due date, so they don't drift (31 Jan → 28 Feb → 31 Mar).
- If the server was off, only the latest missed occurrence is raised and older ones are skipped and reported, so the list is never flooded. At most 31 orders per plan per run.
- Plan orders have `source = pm`, are due on the plan date, and have no response/resolution SLA clock: the due date is the target.
- `uq_tasks_pm_due` (plan, due date) makes duplicates impossible even if two runners race.
- If the plan's person has left, the order still goes to the team.
- Screens: `/app/maintenance/plans` (list and KPIs), `/app/maintenance/plans/new` and `/app/maintenance/plans/:id` (edit, next 6 due dates, orders raised, "Create next work order now", pause/resume, delete).
- API: `GET/POST /api/v1/pm-plans`, `GET /api/v1/pm-plans/kpis`, `GET/PUT/DELETE /api/v1/pm-plans/{id}`, `POST …/{id}/pause|resume|generate`.

### Work order list additions
- Needs attention (MNT-04): overdue, waiting for approval, due tomorrow, no update for 3 days. "Request update" posts a note and notifies the assignee.
- `GET /api/v1/work-orders/export.csv` (MNT-09): the same filters and scope as the list, up to 10,000 rows, UTF-8 with BOM, with formula-injection protection.
- New filters: `due=tomorrow|stale` and `pmScheduleId`.

### Tested here
- The schedule maths was checked against brute force on 3,000 random cases.
- All new SQL was run on MySQL with V001–V016 applied.
- In Chrome: plans and generation (idempotent), "create now", pause/resume, the overdue job, the SLA job (alerts once), the attention list, CSV export, and every role's sidebar, Settings cards and scope.
- Milestone B regression passed.

## Milestone D — assets, meters, QR labels, files

### Files (`FileService`, `FilesController`)
- `POST /api/v1/files` (multipart field `file`) stores a file under `Files:Root` (default `App_Data/files`, ignored by git) as `{org}/{yyyy}/{MM}/{id}{ext}`, with a SHA-256 checksum in `files`.
- Limits: 15 MB (`Files:MaxBytes`). Allowed: JPG, PNG, WEBP, GIF, PDF, DOCX, XLSX, CSV, TXT.
- The real type is checked from the first bytes, not trusted from the name. SVG and HTML are refused because they can carry scripts.
- Downloads use signed links that work in `img src` without the sign-in header: `GET /api/v1/files/{id}/content?exp=…&sig=…`. They are HMAC-signed with `Files:SigningKey` (or a key derived from the JWT secret), valid for `Files:LinkMinutes` (30), and served with `nosniff`, a sandboxing CSP and inline display for images and PDFs only.
- `GET /api/v1/files/{id}/url` gives a fresh link.

### Assets (V017, `AssetService`, `AssetRegistryController`)
- Asset tree (`parent_id`, with loops refused), criticality, team, photo, notes and the retired status. Each asset has a 96-bit random `qr_token`.
- List filters (AST-04): building, floor, category, status, maintenance state (overdue, service due within 7 days, due soon within 30 days, up to date), payment (pending or paid), warranty ending within 30 days, parent, search, sort. Plus CSV export.
- KPIs (AST-03): total and categories, active, under service, warranty expiring in 30 days, service overdue, asset value, payment pending.
- Detail (AST-07): the path in the tree, sub-assets, meters with recent readings and thresholds, documents, purchases, work order history, preventive plans, and cost (purchases + maintenance, of which labour).
- Pin location (AST-02): floor plans are images on `floors.plan_file_id`, uploaded from the asset form. Pins are stored as % of width and height.
- Purchases (AST-05): vendor, amount, pending/paid, invoice file. "Pay vendor" marks it paid (`assets.edit` or `payments.edit`).
- Deleting is refused while the asset has sub-assets or open work orders (retire it instead), and its plans are paused.
- Asset endpoints moved out of `AssetsController` (vendors and the legacy maintenance endpoints stay there).

### Meters and usage-based maintenance
- `asset_meters` are either cumulative (only go up, such as running hours or kWh) or gauges. Readings live in `asset_meter_readings`. Readings must be entered in order, and a cumulative meter cannot go down.
- Preventive plans can be `trigger_type = 'meter'`: every `meter_interval` units. A reading that reaches `meter_next_at` raises one work order (due in lead days), and the threshold moves past the reading, so a big jump raises one order, not several.
- Technicians can record readings (`maintenance.edit`), as can asset managers.

### QR labels and the public scan page
- Labels are drawn in the browser (npm `qrcode`) and printed from `/app/assets/labels?ids=…`. "Replace label" issues a new token, after which old labels stop working.
- `/q/{token}` is outside the console chunk.
  - Signed-in staff are sent to the asset.
  - Anyone else sees the asset name and location (nothing internal) and can report a problem. That becomes a work order with source `qr`, the asset's team and SLA.
  - `POST /api/v1/public/assets/{token}/requests` is rate-limited per IP and has a honeypot field.

### Warranty, AMC and certificate alerts (AST-06)
- Job `assets.expiry` runs daily at 03:00. It covers asset warranties, AMC contracts and asset documents with an expiry date.
- At 90 and 30 days it notifies everyone with `assets.edit` plus the asset's assignee.
- Each alert goes once per end date (`expiry_alerts`). Something already inside 30 days gets only the 30-day alert.

### Next service date
`assets.next_service_due` follows the earliest next due date of the asset's active calendar plans. It is updated whenever a plan is saved, paused, deleted or generates an order.

### Tested here
- All new SQL was run on MySQL with V001–V017.
- In Chrome:
  - Create with floor-plan upload (a fake image was refused) and pin.
  - Photo, QR rendering, meters (a falling reading was refused), meter plan, a reading that crossed the threshold and raised one order.
  - A certificate with expiry, a purchase with invoice, then "Pay vendor".
  - Sub-asset and loop guard, the label sheet, a public scan request and staff scan redirect.
  - The expiry job (two alerts, then no duplicates), the delete guard, and the technician and viewer limits.
- The B and C suites passed again.
