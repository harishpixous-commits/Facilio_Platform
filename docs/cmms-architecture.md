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
| `GET/PUT /api/v1/cmms/settings` (pause the SLA clock on hold, V056) | settings_cmms.view / .edit |

## Screens

- `/app/maintenance`: live KPIs (clicking one filters the list), "Needs attention", filters kept in the URL, search, sorting, paging. It refreshes every 30 seconds while the tab is visible.
- `/app/maintenance/create`: the form. Assets are filtered by the chosen building; `?asset=<id>` pre-fills the asset.
- `/app/maintenance/:id`: actions allowed by the status flow, checklist, labour timer and manual time, activity and comments, plus SLA, cost and requester panels.
- `/app/settings/maintenance`: SLA policies, the SLA-clock-on-hold switch (V056) and teams.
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

## Milestone E — inventory and purchasing

### Stock (V018, `InventoryService`, `InventoryController`)
- **Stores** are places where stock is kept: a store room, a site cabin or a van. A store can belong to a building.
- **Items** have a code (ITM-00001… when left empty), unit, category, reorder level and quantity, preferred vendor and photo.
- **Stock per store** (`item_stock`) has on hand, reserved and bin.
  - A database CHECK keeps on hand ≥ 0 and reserved ≤ on hand, so stock can never go negative even if the code had a bug.
- **Every change of stock writes a row to `stock_movements`.** The row holds the signed quantity, the cost and the balance after the change.
  - Kinds: opening, receipt, issue, return, adjustment (count), transfer out and transfer in.
  - The sum of movements always equals stock on hand; the tests check this.
- **One primitive changes stock: `InventoryService.MoveAsync`.**
  - It runs inside a transaction and locks the item row first, then the store row.
  - Two people therefore cannot spend the same unit, and two opposite transfers cannot deadlock.
  - Reservations change `reserved` only and write no ledger row.
- **Unit cost is the weighted average of what was paid.**
  - Each receipt (by hand or against a purchase order) updates it.
  - Parts are costed at the average when they are reserved.
- **Stock changes on an item's page:**
  - Receive (by hand, with the price paid).
  - Move to another store.
  - Count: type what is on the shelf; the difference is booked as an adjustment.

### Parts on work orders
- **Reserve:** a part is planned from a store and held for the order.
- **Issue:** records the quantity actually used. Any reserved but unused amount goes back to free stock.
- **Return:** sends unused parts back to the store.
- **Remove:** cancels a reservation.
- Parts can only be added or issued while the order is open (not completed, cancelled or awaiting approval). Returns are allowed at any time.
- **Parts cost:** `maintenance_tasks.parts_cost` holds issued minus returned quantity, times unit cost.
  - It is written only by the inventory service. The entity property is `[IgnoreColumn]`, so saving a work order can never overwrite it.
- **Completing or cancelling an order releases parts that were only reserved.**
- **Default cost when completing** (when nothing is typed): labour + parts once anything was booked, otherwise the estimate. The approval check uses this cost.

### Purchasing (`PurchasingService`)
- **Purchase requests (PR-00001…)** move draft → submitted → approved or rejected → ordered (or cancelled).
  - Submitting checks the `purchase_request` approval rule. The seed sets the limit at ₹25,000 with Admin as approver; it is editable like the other rules.
  - Under the limit, the request is approved at once.
  - Over the limit, an approval request goes to the approver role. The shared `ApprovalService.DecideAsync` then sets the request's status; a requester cannot approve their own request.
  - Rejecting needs a reason.
- **An approved request becomes a draft purchase order** for one vendor and store.
- **Purchase orders (PO-00001…)** move draft → sent → partially received → received (or cancelled before anything arrives).
  - Totals are subtotal + GST % = total. GST defaults to 18% and can be changed per order.
  - The order page prints (or saves as PDF) as the document for the vendor.
- **Goods receipts (GRN-00001…)** record what arrived, line by line, with a note and the vendor invoice.
  - Stocked lines go into the order's store at the order price.
  - Receiving more than is still to come is refused, including when two people receive at the same moment.
  - Cancelling an order puts its request back to approved.
- **Reorder check (`inventory.reorder`, daily 04:00):**
  - Covers items whose free stock plus what is on order is at or below the reorder level and that are not already on an open request.
  - Those items go onto one draft request per organisation, and the people with `inventory.create` are told.
  - Nothing is bought until a person submits and approves it.

### Permissions (V018)
| Role | Inventory |
|------|-----------|
| Owner, Admin | Everything |
| Facility Manager | View, create, edit, export (cannot approve purchases) |
| Accountant | View, approve, export |
| Technician | View (to find parts); parts on their own work orders through `maintenance.edit` |
| Viewer | None |

### Tested here
- All new SQL was run on MySQL with V001–V018.
- An API suite (`api_e.py`) covered:
  - Opening stock and the weighted average.
  - A transfer and an over-transfer, which was refused.
  - A count and the ledger total.
  - Reserve, issue and return with the parts cost.
  - Release of a reservation on completion.
  - The B-021 approve and reject paths.
  - A request over the limit through approval, the order and partial and full receipts.
  - Self-approval and permission refusals.
  - The reorder job.
- In Chrome, the same flows through the screens as Facility Manager, Technician, Accountant and Viewer, plus the print layout and a phone-width check.
- The B, C and D suites passed again.

## Milestone F — vendors and contracts (V023)

- **Vendors** (`VendorService`, `VendorsController`, Inventory › Vendors and `/app/vendors/:id`):
  - Address, city, payment terms and notes.
  - GSTIN, email and phone are checked.
  - A vendor cannot be set inactive while it has open work orders or purchase orders.
  - Only a vendor that was never used can be deleted.
- **Scorecard:** work orders done and on time, on-time percentage, average rating, purchase order spend, and the vendor's contracts and assets.
- **Contracts** (`amc_contracts`):
  - A contract has a title, a type (AMC, service, supply or other), a building, visits per year, notice days, auto-renew and the contract file.
  - Covered assets are set in one transaction (`assets.amc_id`).
  - **Renew** creates the next contract and moves its assets. The old contract shows *Renewed* and stops raising expiry alerts.
- The expiry alert job uses the contract title in its message and skips renewed contracts.

## Milestone G — inspections (V019, V022)

- **Templates:** each template has ordered items, and an item can be marked required. Deleting a template is a soft delete, so past inspections keep their history.
- **Starting an inspection:**
  - An inspection belongs to a building, taken from its asset or its template.
  - Every item starts as *not checked*, and the inspector is notified.
  - Saving any result starts the inspection automatically.
- **On a phone**, each item has Pass, Fail and N/A buttons, a remark and a photo taken with the camera. The inspector can also add an extra failed item.
- **Completing an inspection:**
  - Every required item must be checked, and every failed item needs a remark.
  - Optional items that were not checked become N/A.
  - Each failed item raises a repair work order with the photo attached. Its priority is high when the item is required, otherwise medium.
- Cancelling an inspection needs a reason. A completed or cancelled inspection can be reopened.
- **Who sees what:**
  - A technician sees inspections where they are the inspector or the creator.
  - A work order link is shown only when the person can open that work order.
- **Overdue** is counted against the organisation's own date (`OrgTodayAsync`).

## Milestone H — service portal (V021)

- **Staff screen:** Service requests shows each building's portal link, its QR code and a printable poster. Staff see the request inbox with a detail view, the attachment (a signed link) and status buttons.
- **Tenant page** (`/portal/{token}`, no sign-in):
  - Category, description, priority and a photo. Send waits until the upload has finished.
  - A hidden field blocks simple bots, and requests are rate-limited.
- **Link to the work order:**
  - The request and its work order are linked both ways (`maintenance_tasks.tenant_request_id`), and the photo is attached to the work order.
  - The request status follows the work order (`SyncTenantRequestAsync`):
    - Done or verified gives *resolved*.
    - Cancelled gives *closed*.
    - Open or scheduled gives *open*.
    - Anything else gives *in progress*.
- **Status check:** the tenant enters the reference with the email (exact match) or the phone (last 10 digits) used on the request. This is rate-limited.

## Milestone I — My work (technician phone view)

- **The screen:** `/app/my-work`, shown in the sidebar as *My work*. Technicians land here after signing in, and everyone else lands on the dashboard.
- **What it lists:**
  - Work orders given to me or to a team I belong to, using `WorkOrderQuery.Mine`.
  - They are grouped as Overdue, Today (including work in progress), Coming up and Paused, with counter chips at the top.
  - My scheduled and in-progress inspections, with checked / total counts.
- **Actions:**
  - **Start** or **Resume** with one tap, using the same state machine and checks as the work order page.
  - **Scan asset:** where the browser has `BarcodeDetector` (Chrome on Android), the camera reads the asset QR label and opens the asset. Otherwise the person types the asset code, which searches the asset register.

### Tested here (F–I)
- All SQL was run on MySQL with V001–V023.
- Chrome suites `e2e_f`, `e2e_g`, `e2e_h` and `e2e_i` passed. `e2e_i` ran at phone width (390 px) with no sideways scrolling.
- The full regression of milestones B–I passed on the newest schema.

## Live notifications and dashboard (V024, reviewed 08 Dec)

- **Built by Codebuff in commit `765750c`:**
  - **Notifications:** an unread count, a top bar badge that checks every minute, and the inbox now reads the API.
  - **Settings › Channels:** each person's category × channel matrix and digest (real-time, daily or weekly).
  - **Digest job** (`notifications.digest`, 08:00): sends one in-app summary of unread alerts to daily and weekly subscribers. Weekly digests go out on Mondays.
  - **In-app preference:** switching in-app off for a category stops new inbox rows for that category.
  - **Building picker** in the top bar: scopes Maintenance, Assets, Inspections, Service requests and the dashboard, and is remembered in the browser.
  - **AI search panel:** Ctrl/Cmd+K, wired to `/ai/ask`.
- **Review fixes (B-037 to B-040):**
  - **Dashboard permissions:** the dashboard now follows the person's permissions (`DashboardAccess`).
    - Spaces cards need spaces.view, Collected needs payments.view, Outstanding needs billing.view, Pipeline needs leads.view, Leases needs companies.view and Approvals needs settings_approval.view.
    - Overdue work orders uses the person's work order scope.
    - Activity is limited to modules they can open. Work order history is shown only to people who see all work orders.
  - **Same overdue rule everywhere:** the dashboard uses the same overdue rule as Maintenance, against the organisation's date. The card opens `/app/maintenance?due=overdue`.
  - **Notification links:** every notification type opens its record or module.
  - **Badge:** the badge refreshes as soon as something is marked read.
  - **Own settings:** anyone with notifications.view can save their own channels and digest.
- **Tested here:**
  - New SQL was run on MySQL with V001–V024.
  - The Chrome suite `e2e_n` signed in as Owner, Technician and Facility Manager. It checked the dashboard cards, links and the match with the Maintenance count, then the technician's limited view, saving channels and digest, notification links and the badge, and building scope.

## Milestone K: maintenance reports (V050)

- **Screen:** `/app/maintenance/reports`. It is also a Reports tab on the Maintenance and Preventive plans pages, and a sidebar entry for people with reports.view or maintenance.export.
- **Filters:** period (presets or custom, at most 366 days), building (follows the top bar), category and priority. The filters are kept in the URL, so a report can be bookmarked or shared.
- **Figures** (`MaintenanceReportService`), all read live:
  - **Raised:** work orders raised in the period. **Finished:** completed or verified in the period. **Open now** and **overdue now** use the same overdue rule as the Maintenance page.
  - **Mean time to repair:** raised to finished. **First response:** raised to the first response, plus whether it met the response target.
  - **SLA compliance:** work finished by its SLA due time, out of finished work that had an SLA.
  - **Preventive compliance:** preventive work due in the period that was finished by the end of its due day.
  - **Cost:** labour, parts and other. Other is `actual_cost` beyond labour plus parts. Also labour hours and the average rating.
  - **Trend:** raised and finished per day (up to 31 days), per week (up to 120 days) or per month. Every bucket is listed, and the chart has a table view.
  - **Breakdowns:** by category, building, the 15 costliest assets, vendors, technician workload, and parts used (issued minus returned, valued at the movement's cost).
- **Who sees what:**
  - People with reports.view (Owner, Admin, Facility Manager, Accountant, Viewer) see all work.
  - Anyone else with maintenance.view sees their own scope; a technician sees "your work only".
  - Exports need reports.export or maintenance.export.
- **Export:** CSV for each section, plus a work order list with an SLA met/missed column.
- **Email:** "Email me this report" saves a weekly (Mondays, last week) or monthly (the 1st, last month) subscription. The `maintenance.report` job (07:00) sends it, using the subscriber's own scope. `last_sent_on` stops a repeat on the same day. Without SMTP settings, the email is only written to the server log, and the dialog says so.
- **Dates:** report dates are the organisation's calendar days, converted once to UTC bounds so the new indexes `ix_tasks_org_created` and `ix_tasks_org_completed` are used.
- **Tested:**
  - `tests/e2e/maintenance-reports.spec.ts` (7 tests, in the committed suite).
  - Stand-in Chrome run `e2e_k` with hand-worked figures: time to repair 17.5 h, SLA 50% of 2, preventive 1 of 2, cost ₹2,800, parts 1 pcs ₹150. It also covered the technician, the Viewer and phone width.

## Milestone J: visitors and room booking (V051)

This module is not in the specification documents; it delivers the website's "Connected People" claims. The open choices are questions 19 to 21.

### Visitors (`/app/visitors`, `VisitorService`)

- **Registering a guest:**
  - A host or the front desk registers a guest: name, company, phone, email, purpose, building, host (a person, a tenant company or a typed name), arrival and leaving time, vehicle, and notes.
  - The host is told the guest is expected.
  - "Email the visitor their pass" sends the pass when outgoing mail is set up.
- **Walk-in:** registers and checks in at once.
- **Check-in and check-out** (visitors.edit):
  - Check-in tells the host the guest has arrived, and opens a printable badge with a QR code.
  - The status flow is expected → on site → checked out. A visit can also be cancelled (a reason is needed) or become a no-show; a no-show can still be checked in if they arrive late.
  - Changes are guarded, so two desks cannot both check the same guest in.
- **Lists:** Today (including anyone still on site from earlier), On site, Upcoming and History (with dates and status). There is a search, CSV export (visitors.export), and figures for expected, on site, checked out, overstaying and no-shows.
- **Pass page** (`/visit/{token}`, public, rate-limited): shows the pass without phone or email. Front-desk staff who are signed in and scan it get Check in or Check out buttons.
- **Job** `visitors.close_day` (23:30, in each organisation's time zone): guests expected on an earlier day who never arrived become no-shows, and hosts of guests still signed in after their end time are told.
- **Who sees what:** Owner, Admin and Facility Manager see all visitors. The Accountant has the "own" scope (guests they host or registered) and cannot check anyone in. The Viewer can look only. The Technician has no access.

### Room booking (`/app/bookings`, `BookingService`)

- **Resources:** meeting rooms, desks and amenities. Each has a building, number of seats, equipment, opening hours and a maximum booking length. Seven per building are seeded for the demo.
- **Day grid:**
  - One row per room or desk, one column per hour. Closed hours are hatched, and a red line shows the current time.
  - Your bookings are dark, other people's are light.
  - Click a free slot to book it. Booking follows the top bar building picker.
- **Booking rules:**
  - A booking must fit inside the opening hours on one day, be no longer than the maximum, fit the seats, start no earlier than now and at most 90 days ahead, and not overlap another confirmed booking.
  - The overlap check runs inside a transaction that locks the room row (`SELECT … FOR UPDATE`), so simultaneous requests cannot both win. A test sends four at once and exactly one succeeds.
  - Back-to-back bookings are allowed.
- **Cancelling:** you cancel your own bookings. bookings.edit may cancel anyone's, with a reason that the person who booked is told.
- **Managing rooms:** bookings.edit adds and edits rooms and desks, and can close them for booking. Names are unique per building.
- **Figures:** bookings today, meeting rooms free now, share of open hours booked today, and your upcoming bookings.
- **Who can do what:** everyone except the Viewer books (Owner, Admin, Facility Manager, Accountant, Technician). The Viewer can look only. Owner, Admin and Facility Manager manage rooms.

### Tested

- `tests/e2e/workplace.spec.ts` (9 tests).
- Stand-in Chrome run `e2e_j`, covering the Facility Manager, Accountant and Technician:
  - visitors: register with validation, walk-in and badge, check in and out, cancel with a reason, the public pass, own scope, CSV export;
  - booking: book by clicking the grid; refusal of clashes, too many people, out-of-hours and too-long bookings; cancel with a reason (the booker is told); manage rooms;
  - phone width.
- The day-close job SQL was run on MySQL.

## Milestone L: organisation admin (V053)

The Settings › Organisation page (`/app/settings/organisation`, `OrgAdminService`) has three tabs. The Owner changes them (settings_org.edit). The Admin can look (settings_org.view).

### Modules

- **What it does:** the Owner switches product modules on or off: leads and pipeline, quotations, billing and payments, maintenance, assets and vendors, inventory, parking, visitors, room booking and AI.
- **How it works:**
  - `module_permissions` maps each module to its permission modules.
  - `AuthRepository` (the profile, the permission filter and the scope check) ignores permissions of a switched-off module.
  - So the module's menu entries, routes and API endpoints disappear together, for every role. The API answers "This module is switched off for your organisation…".
  - Nothing is deleted; switching it back on restores everything.
- **Always on:** dashboard, buildings, spaces, companies, reports, notifications and settings.

### Numbering

- **What can change:** prefix (1 to 8 capital letters or digits, starting with a letter), digits (3 to 8) and a yearly restart, for 14 document types.
- **Rules:**
  - `NumberingService` uses the organisation's format when one is set.
  - Two document types cannot share a prefix.
  - Numbers already issued never change; a new prefix starts its own sequence.
- **Not here:** invoice numbers stay in Settings › Billing, per building.

### Branding

- **What it holds:** display and legal name, GSTIN, address, support email and phone, website, logo and accent colour, plus an email footer.
- **Accent colour:** must give at least 4.5:1 contrast with white text. The page shows the ratio and a preview.
- **Where it appears:**
  - the sidebar (the organisation's logo and name, for everyone);
  - the visitor's phone pass (logo, name, colour);
  - emails: the visitor pass, payment reminders and the maintenance report are framed in the organisation's colour, name and footer.

### Tested

- `tests/e2e/organisation.spec.ts` (4 tests).
- Stand-in Chrome run `e2e_l`. The stand-in now uses `AuthRepository`'s own permission query, read fresh on every request like the API.
- It covered:
  - switching visitors and booking off and on: menu entries gone, route refused, API 403;
  - a bad prefix and a shared prefix refused, then a custom format saved and reset;
  - a too-light colour refused, a logo uploaded, and the brand shown on the sidebar and the pass;
  - the Facility Manager and Technician cannot open the page.


## Export builder (V054)

Large report exports are queued instead of built while the person waits. `POST /reports/exports` stores the request (report type, format, filters) in `export_jobs` and asks the runner for an immediate run of `reports.exports`. The job claims each queued row (`UPDATE … WHERE status = 'queued'`, so two servers never build the same one), re-checks that the person may still read that module, builds the file, stores it through `FileService.SaveGeneratedAsync`, and sends an in-app notice that opens Insights › Exports. Files are kept 7 days and then removed; a build stuck over 30 minutes is marked failed.

- Formats: CSV (UTF-8 with BOM, formula-injection guard), Excel (`XlsxExport`: a real Office Open XML package with a frozen bold header and numeric cells) and PDF (`PdfTableExport`: A4 landscape table, header on every page, Indian grouping). Both writers are in `Facilio.Utils/Formatting/TableFiles.cs` and need no package.
- Limits: 20,000 rows while you wait (`GET /reports/{type}/export`, 413 above that), 500,000 queued, 10,000 for PDF. At most 5 exports waiting per person.
- Each report needs its module's view permission as well as `reports.*` (rooms → spaces, payments → payments, …), so a custom role or a module switched off in Settings › Organisation also stops its export.

## Recurring inspections (V055)

An inspection template can repeat: every n days, weeks, months or years from a first date, due at a local time (default 09:00), until an optional last date, assigned to a default inspector, and created a number of days before it is due (shorter than one period). The schedule maths is the preventive plans' (`PreventivePlanService.OnOrAfter / NextAfter`, no month-end drift).

The hourly `inspections.recurring` job works in each organisation's own day. For every active repeating template whose `next_due` minus the lead days has arrived, it creates the inspection through the normal create path (template items copied, inspector told) with `occurrence_date` set. The unique key `(template_id, occurrence_date)` makes a second run harmless. If the server was off for longer than one period, only the latest occurrence is created and the older ones are counted as skipped. A default inspector who has left is dropped for that occurrence rather than stalling the schedule. Making a template inactive clears `next_due`; switching the schedule off returns it to "by hand".

## Compile check without NuGet

`backend/tools/compile-check` type-checks every C# file under `backend/src` in one assembly, with small stand-ins for Dapper, MySqlConnector, Argon2, JWT and OpenAPI (`Stubs.cs`). Use it in a workspace that cannot download packages: `dotnet build backend/tools/compile-check/compile-check.csproj`. It is not part of the solution and never deployed.

## SLA clock on hold (V056)

Owner question 7, default on, switched in Settings › Maintenance setup (`maintenance_settings.pause_sla_on_hold`). Putting a work order with an SLA on hold while the setting is on stores `on_hold_since`. While it is set, the work order's SLA state is `paused` and it does not count as late on its SLA anywhere (Maintenance list and its overdue filter, KPIs, dashboard, maintenance reports: every "overdue" definition has `AND on_hold_since IS NULL` on the SLA part; a passed due date still counts). Resuming moves `sla_due_at` later by the minutes on hold, adds them to `held_minutes`, clears `on_hold_since` and says so in the timeline; cancelling clears it too. Work already on hold keeps the rule it was put on hold under. The SLA watch job never chased on-hold work, so its alerts follow the moved target. The respond-by target is unaffected: putting work on hold counts as the response.

## Parts on assets and purchase orders by email (owner questions 9 and 12)

- `GET /assets/{id}` returns `Parts`: per inventory item, quantity issued minus returned on the asset's work orders, cost at the rate booked on the work order, number of work orders and last use. Shown read-only as "Parts used" on the asset page.
- `POST /inventory/purchase-orders/{id}/send` takes an optional body `{ "Email": true }`. With it, the draft order is emailed to the vendor (`PurchasingService.OrderEmailHtml`, framed with the organisation's branding) before it is marked sent; a mail failure leaves it a draft (502). The order detail carries `CanEmail` and `EmailBlockedReason` (mail not configured, or vendor has no email) for the button. Without a body it behaves as before (mark as sent).

## Alert emails and digests (V057, owner question 17)

Every new row in `notifications` starts with `email_state = 'pending'` (column default, so every insert path is covered). The `notifications.email` job, every minute: marks alerts of people on a daily or weekly digest `held`; marks `skipped` those with email off for the category, for inactive users, over a day old, or all of them while mail is not configured; then claims each remaining alert (`pending` → `sent`, so two servers never send one twice) and emails it, framed with the organisation's branding, with a link to the console's Notifications page (`Auth:ConsoleOrigin`). A failed send is marked `failed`. The digest job keeps its in-app summary and, when mail is configured and the person has email on for any category, sends one summary email (counts per category and the ten latest titles); its own inbox row is not emailed again.

## Offline My work (owner question 16)

- `@angular/service-worker` (production builds, `ngsw-config.json`) caches the app shell and assets, so the console opens without signal. It caches no API answers: navigation to `/api/**` is excluded and there are no data groups, so one person's data is never served to another on a shared phone. `App` reloads the page if the worker reports an unrecoverable cache.
- `core/offline/OfflineWorkService` keeps the last My work list in `localStorage` under `facilio.mywork.{userId}` and a queue of steps under `facilio.mywork.queue.{userId}`. "No connection" is status 0, or 504 from the service worker.
- Offline, My work shows the saved copy with its time, and Start / Resume / Complete are queued (the card shows "started, not sent yet"). On the browser's `online` event, and when My work opens, the queue is sent in order. Steps the server refuses are dropped and listed; if the connection drops again the rest stay queued. Signing out removes the saved copy but keeps the queue for the next sign-in.
- Deployment: `ngsw-worker.js`, `ngsw.json` and `safety-worker.js` are in the build output and must be served as static files from the site root over HTTPS (or localhost). Serve `ngsw-worker.js` and `ngsw.json` with `Cache-Control: no-cache`. To switch the worker off in an emergency, replace `ngsw-worker.js` with `safety-worker.js`.
