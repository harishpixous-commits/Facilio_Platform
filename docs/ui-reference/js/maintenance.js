/* ==========================================================================
   FACILIO — 07 · Management - Maintenance
   Shared data module (window.FacilioMaintenance) + page logic for
   maintenance.html (#maintenance-app), maintenance-create.html
   (#maintenance-create-app) and maintenance-detail.html (#maintenance-detail-app).
   ========================================================================== */

window.FacilioMaintenance = (function () {
  const TODAY = new Date('2026-09-21T09:00:00');

  /* ---- Authoritative asset + maintenance-task dataset (self-consistent;
     every stat on maintenance.html is computed live from this array). Each
     record is both an asset and its current/most-recent maintenance task —
     the Figma "Overview" table and "Task Detail" frame both read from the
     same record so numbers never disagree across pages. Buildings reuse the
     A / B / C property already established in Buildings/Spaces/Companies. */
  const TASKS = [
    { id: 'cctv-001', assetId: 'CCTV-001', name: 'CCTV Camera', instance: 'CCTV – Main Lobby', building: 'A', floor: 'Ground', area: 'Main Lobby',
      maintenanceType: 'Repair', issue: 'Camera feed intermittently drops out', description: 'Night-vision feed cuts out every few minutes; needs sensor/cable inspection.',
      priority: 'High', assignedTech: 'Arun Kumar', techRole: 'Facility Technician', external: false, vendor: null,
      scheduledDate: '2026-09-18', scheduledTime: '10:00 AM', expectedCompletion: '2026-09-22', frequency: 'One-time', status: 'In Progress',
      estCost: 2500, actualCost: 2300, paidAmount: 2300, paymentStatus: 'Paid', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2028-08-24', vendor: 'ABC Services Ltd.', contact: '+91 98450 11234', nextService: '2026-11-30' },
      lastMaint: '2026-06-14', dueDate: '2026-09-22', progressStep: 3, progressPct: 60,
      documents: [{ name: 'cctv_lobby_initial_report.pdf' }], notes: 'Technician confirmed loose BNC connector; replacement cable ordered.',
      activityLog: [
        { text: 'Task reported by Security Desk', date: '2026-09-16' },
        { text: 'Assigned to Arun Kumar (Facility Technician)', date: '2026-09-17' },
        { text: 'Initial inspection completed — cable fault identified', date: '2026-09-18' },
        { text: 'Repair in progress — replacement cable ordered', date: '2026-09-19' }
      ] },
    { id: 'lift-004', assetId: 'LIFT-004', name: 'Elevator', instance: 'Lift – Building A', building: 'A', floor: 'All floors', area: 'Core Lift Shaft',
      maintenanceType: 'Preventive Maintenance', issue: 'Quarterly preventive service due', description: 'Routine quarterly inspection of cables, brakes and door sensors.',
      priority: 'Medium', assignedTech: 'Ravi Shankar', techRole: 'Elevator Technician', external: true, vendor: 'Otis Elevators India',
      scheduledDate: '2026-09-25', scheduledTime: '09:00 AM', expectedCompletion: '2026-09-25', frequency: 'Quarterly', status: 'Scheduled',
      estCost: 8000, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Pending',
      amc: { active: true, validTill: '2027-05-10', vendor: 'Otis Elevators India', contact: '+91 80 4012 5566', nextService: '2026-09-25' },
      lastMaint: '2026-06-20', dueDate: '2026-09-25', progressStep: 1, progressPct: 20,
      documents: [{ name: 'lift_a_amc_contract.pdf' }], notes: 'Vendor confirmed slot for 25 Sep morning.',
      activityLog: [
        { text: 'Quarterly service auto-scheduled from AMC', date: '2026-09-10' },
        { text: 'Assigned to Otis Elevators India', date: '2026-09-12' }
      ] },
    { id: 'gen-002', assetId: 'GEN-002', name: 'Generator', instance: 'Generator – Basement', building: 'A', floor: 'Basement', area: 'Generator Room',
      maintenanceType: 'Repair', issue: 'Generator maintenance overdue', description: 'Monthly load-test overdue by 6 days; fuel filter also due for replacement.',
      priority: 'Critical', assignedTech: 'Suresh Patel', techRole: 'Electrical Technician', external: false, vendor: null,
      scheduledDate: '2026-09-10', scheduledTime: '11:00 AM', expectedCompletion: '2026-09-15', frequency: 'Monthly', status: 'Overdue',
      estCost: 15000, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Pending',
      amc: { active: true, validTill: '2027-02-01', vendor: 'Kirloskar Power Services', contact: '+91 98220 44112', nextService: '2026-10-10' },
      lastMaint: '2026-08-10', dueDate: '2026-09-15', progressStep: 0, progressPct: 10,
      documents: [], notes: 'Awaiting technician availability; escalated to facility manager.',
      activityLog: [
        { text: 'Monthly load-test flagged overdue', date: '2026-09-15' },
        { text: 'Escalated to Facility Manager', date: '2026-09-18' }
      ] },
    { id: 'cctv-014', assetId: 'CCTV-014', name: 'CCTV Camera', instance: 'CCTV – Tower B Corridor', building: 'B', floor: '2', area: 'Tower B Corridor',
      maintenanceType: 'Repair', issue: 'CCTV repair awaiting approval', description: 'Camera housing damaged; repair quote submitted for approval.',
      priority: 'Medium', assignedTech: 'Arun Kumar', techRole: 'Facility Technician', external: false, vendor: null,
      scheduledDate: '2026-09-20', scheduledTime: '02:00 PM', expectedCompletion: '2026-09-24', frequency: 'One-time', status: 'Awaiting Approval',
      estCost: 4500, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Pending',
      amc: { active: true, validTill: '2026-12-10', vendor: 'ABC Services Ltd.', contact: '+91 98450 11234', nextService: '2026-12-10' },
      lastMaint: '2026-05-02', dueDate: '2026-09-24', progressStep: 1, progressPct: 25,
      documents: [{ name: 'cctv_014_repair_quote.pdf' }], notes: 'Quote of ₹4,500 sent to admin for approval.',
      activityLog: [
        { text: 'Damage reported by Tower B security', date: '2026-09-19' },
        { text: 'Repair quote submitted for approval', date: '2026-09-20' }
      ] },
    { id: 'fe-023', assetId: 'FE-023', name: 'Fire Extinguisher', instance: 'Fire Extinguisher – Floor 3', building: 'A', floor: '3', area: 'Floor 3 Corridor',
      maintenanceType: 'Inspection', issue: 'Fire extinguisher inspection due tomorrow', description: 'Annual safety inspection and pressure gauge check.',
      priority: 'High', assignedTech: 'Meena Iyer', techRole: 'Safety Officer', external: false, vendor: null,
      scheduledDate: '2026-09-22', scheduledTime: '11:30 AM', expectedCompletion: '2026-09-22', frequency: 'Annual', status: 'Scheduled',
      estCost: 800, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Approved',
      amc: { active: false, validTill: null, vendor: null, contact: null, nextService: null },
      lastMaint: '2025-09-22', dueDate: '2026-09-22', progressStep: 1, progressPct: 20,
      documents: [], notes: 'Part of building-wide fire safety compliance sweep.',
      activityLog: [
        { text: 'Inspection auto-scheduled (annual compliance)', date: '2026-09-08' },
        { text: 'Assigned to Meena Iyer (Safety Officer)', date: '2026-09-10' }
      ] },
    { id: 'ac-018', assetId: 'AC-018', name: 'AC Unit', instance: 'AC – Conference Room', building: 'B', floor: '1', area: 'Main Conference Room',
      maintenanceType: 'Repair', issue: 'AC service technician no update', description: 'Cooling insufficient; technician assigned but no status update in 3 days.',
      priority: 'Medium', assignedTech: 'Karthik Raj', techRole: 'HVAC Technician', external: false, vendor: null,
      scheduledDate: '2026-09-16', scheduledTime: '03:00 PM', expectedCompletion: '2026-09-20', frequency: 'One-time', status: 'In Progress',
      estCost: 3200, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2027-06-30', vendor: 'CoolTech HVAC Services', contact: '+91 96630 77812', nextService: '2026-12-01' },
      lastMaint: '2026-03-11', dueDate: '2026-09-20', progressStep: 2, progressPct: 40,
      documents: [], notes: 'Follow-up needed — no technician update since 16 Sep.',
      activityLog: [
        { text: 'Issue reported by front-office staff', date: '2026-09-15' },
        { text: 'Assigned to Karthik Raj (HVAC Technician)', date: '2026-09-16' },
        { text: 'Site inspection completed', date: '2026-09-17' }
      ] },
    { id: 'pump-011', assetId: 'PUMP-011', name: 'Water Pump', instance: 'Pump – Basement', building: 'A', floor: 'Basement', area: 'Pump Room',
      maintenanceType: 'Preventive Maintenance', issue: 'Routine motor lubrication and seal check', description: 'Scheduled preventive service completed on time.',
      priority: 'Low', assignedTech: 'Suresh Patel', techRole: 'Electrical Technician', external: false, vendor: null,
      scheduledDate: '2026-09-04', scheduledTime: '10:00 AM', expectedCompletion: '2026-09-05', frequency: 'Quarterly', status: 'Completed',
      estCost: 2000, actualCost: 1800, paidAmount: 1800, paymentStatus: 'Paid', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2027-03-20', vendor: 'AquaFlow Engineering', contact: '+91 90080 33221', nextService: '2026-12-04' },
      lastMaint: '2026-09-05', dueDate: '2026-09-05', progressStep: 5, progressPct: 100,
      documents: [{ name: 'pump_011_service_report.pdf' }], notes: 'No issues found; next service in Dec.',
      activityLog: [
        { text: 'Preventive service scheduled', date: '2026-08-28' },
        { text: 'Service completed — no issues found', date: '2026-09-05' }
      ] },
    { id: 'ups-007', assetId: 'UPS-007', name: 'UPS System', instance: 'UPS – Server Room', building: 'A', floor: '6', area: 'Server Room',
      maintenanceType: 'AMC Service', issue: 'Annual AMC health check', description: 'Battery health and load test as part of active AMC coverage.',
      priority: 'Low', assignedTech: 'PowerSafe Systems', techRole: 'AMC Vendor', external: true, vendor: 'PowerSafe Systems',
      scheduledDate: '2027-01-10', scheduledTime: '—', expectedCompletion: '2027-01-10', frequency: 'Annual', status: 'Under AMC',
      estCost: 0, actualCost: 0, paidAmount: 0, paymentStatus: 'Covered', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2026-11-15', vendor: 'PowerSafe Systems', contact: '+91 22 6612 9080', nextService: '2027-01-10' },
      lastMaint: '2026-01-10', dueDate: '2027-01-10', progressStep: 5, progressPct: 100,
      documents: [{ name: 'ups_007_amc_certificate.pdf' }], notes: 'Fully covered under active AMC; no action needed until next cycle.',
      activityLog: [ { text: 'Last AMC health check completed', date: '2026-01-10' } ] },
    { id: 'hvac-009', assetId: 'HVAC-009', name: 'HVAC Unit', instance: 'HVAC – Rooftop A', building: 'A', floor: 'Rooftop', area: 'Rooftop Plant Room',
      maintenanceType: 'Preventive Maintenance', issue: 'Filter cleaning and coolant check', description: 'Routine preventive maintenance completed ahead of schedule.',
      priority: 'Low', assignedTech: 'Karthik Raj', techRole: 'HVAC Technician', external: false, vendor: null,
      scheduledDate: '2026-09-01', scheduledTime: '09:00 AM', expectedCompletion: '2026-09-02', frequency: 'Quarterly', status: 'Completed',
      estCost: 5000, actualCost: 4600, paidAmount: 4600, paymentStatus: 'Paid', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2027-06-30', vendor: 'CoolTech HVAC Services', contact: '+91 96630 77812', nextService: '2026-12-01' },
      lastMaint: '2026-09-02', dueDate: '2026-09-02', progressStep: 5, progressPct: 100,
      documents: [{ name: 'hvac_009_service_report.pdf' }], notes: 'Filters replaced; system running within normal range.',
      activityLog: [
        { text: 'Preventive service scheduled', date: '2026-08-25' },
        { text: 'Service completed', date: '2026-09-02' }
      ] },
    { id: 'door-005', assetId: 'DOOR-005', name: 'Access Control Door', instance: 'Access Door – Main Entrance', building: 'A', floor: 'Ground', area: 'Main Entrance',
      maintenanceType: 'Repair', issue: 'Card reader responding slowly', description: 'Access card reader has intermittent delay of 5-8 seconds.',
      priority: 'Low', assignedTech: 'Arun Kumar', techRole: 'Facility Technician', external: false, vendor: null,
      scheduledDate: '2026-09-23', scheduledTime: '01:00 PM', expectedCompletion: '2026-09-24', frequency: 'One-time', status: 'In Progress',
      estCost: 1200, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Approved',
      amc: { active: false, validTill: null, vendor: null, contact: null, nextService: null },
      lastMaint: '2026-04-18', dueDate: '2026-09-24', progressStep: 2, progressPct: 35,
      documents: [], notes: 'Firmware update scheduled to resolve latency.',
      activityLog: [
        { text: 'Issue reported by reception', date: '2026-09-21' },
        { text: 'Assigned to Arun Kumar (Facility Technician)', date: '2026-09-21' }
      ] },
    { id: 'plmb-003', assetId: 'PLMB-003', name: 'Plumbing', instance: 'Plumbing – Floor 2 Restroom', building: 'B', floor: '2', area: 'Floor 2 Restroom',
      maintenanceType: 'Repair', issue: 'Leaking pipe under washbasin', description: 'Minor leak reported by housekeeping; needs washer replacement.',
      priority: 'Medium', assignedTech: 'Suresh Patel', techRole: 'Electrical Technician', external: false, vendor: null,
      scheduledDate: '2026-09-26', scheduledTime: '10:30 AM', expectedCompletion: '2026-09-26', frequency: 'One-time', status: 'Scheduled',
      estCost: 1500, actualCost: 0, paidAmount: 0, paymentStatus: 'Pending', approvalStatus: 'Approved',
      amc: { active: false, validTill: null, vendor: null, contact: null, nextService: null },
      lastMaint: '2026-02-14', dueDate: '2026-09-26', progressStep: 1, progressPct: 20,
      documents: [], notes: 'Low priority; housekeeping placed a temporary bucket.',
      activityLog: [
        { text: 'Leak reported by housekeeping', date: '2026-09-20' },
        { text: 'Assigned to Suresh Patel (Electrical Technician)', date: '2026-09-21' }
      ] },
    { id: 'light-021', assetId: 'LIGHT-021', name: 'Lighting System', instance: 'Lighting – Parking Level', building: 'C', floor: 'B1', area: 'Parking Level',
      maintenanceType: 'AMC Service', issue: 'Quarterly AMC lighting check', description: 'Routine bulb and circuit check under lighting AMC contract.',
      priority: 'Low', assignedTech: 'BrightGlow Electricals', techRole: 'AMC Vendor', external: true, vendor: 'BrightGlow Electricals',
      scheduledDate: '2026-12-05', scheduledTime: '—', expectedCompletion: '2026-12-05', frequency: 'Quarterly', status: 'Under AMC',
      estCost: 0, actualCost: 0, paidAmount: 0, paymentStatus: 'Covered', approvalStatus: 'Approved',
      amc: { active: true, validTill: '2027-09-30', vendor: 'BrightGlow Electricals', contact: '+91 90360 22119', nextService: '2026-12-05' },
      lastMaint: '2026-09-05', dueDate: '2026-12-05', progressStep: 5, progressPct: 100,
      documents: [], notes: 'Fully covered under active AMC.',
      activityLog: [ { text: 'Last quarterly check completed', date: '2026-09-05' } ] }
  ];

  /* ---- Maintenance Attention Required (4 rows, each tied to a real asset) */
  const ATTENTION_ITEMS = [
    { taskId: 'gen-002', label: 'Generator maintenance overdue', meta: (t) => `${t.assetId} · Basement | Due ${-daysUntil(t.dueDate)} days ago`, action: 'Assign Technician', icon: 'i-user', done: 'Technician assigned to Generator GEN-002.' },
    { taskId: 'cctv-014', label: 'CCTV repair awaiting approval', meta: (t) => `${t.assetId} · Tower B | Estimated cost ${fmtCurrency(t.estCost)}`, action: 'Review Approval', icon: 'i-file-text', done: 'Repair quote approved for CCTV-014.' },
    { taskId: 'fe-023', label: 'Fire extinguisher inspection due tomorrow', meta: (t) => `${t.assetId} · Floor 3`, action: 'Schedule Inspection', icon: 'i-check', done: 'Inspection scheduled for FE-023.' },
    { taskId: 'ac-018', label: 'AC service technician has not updated progress', meta: (t) => `${t.assetId} · Conference Room | No update for 3 days`, action: 'Request Update', icon: 'i-alert-triangle', done: 'Progress update requested for AC-018.' },
    { taskId: 'lift-004', label: 'Lift preventive maintenance in 4 days', meta: (t) => `${t.assetId} · Core Lift Shaft | Notify Building A tenants`, action: 'Notify Tenants', icon: 'i-bell', done: 'Lift downtime notice sent to Building A tenants.' },
    { taskId: 'ups-007', label: 'UPS battery health below 70%', meta: (t) => `${t.assetId} · Server Room | Under AMC`, action: 'Raise Order', icon: 'i-wrench', done: 'Battery replacement order raised for UPS-007.' }
  ];

  /* ---- Dropdown option pools (populated across Overview filters + Create form) */
  const BUILDING_OPTIONS = [
    { value: 'A', label: 'Building A' },
    { value: 'B', label: 'Building B' },
    { value: 'C', label: 'Building C' }
  ];
  const ASSET_TYPE_OPTIONS = ['CCTV Camera', 'Elevator', 'Generator', 'Fire Extinguisher', 'AC Unit', 'Water Pump', 'UPS System', 'HVAC Unit', 'Access Control Door', 'Plumbing', 'Lighting System'];
  const MAINTENANCE_TYPE_OPTIONS = ['Repair', 'Preventive Maintenance', 'Inspection', 'AMC Service', 'Replacement', 'Calibration'];
  const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];
  const STATUS_OPTIONS = ['Scheduled', 'In Progress', 'Overdue', 'Awaiting Approval', 'Completed', 'Under AMC'];
  const FREQUENCY_OPTIONS = ['One-time', 'Weekly', 'Monthly', 'Quarterly', 'Annual'];
  const PAYMENT_STATUS_OPTIONS = ['Pending', 'Paid', 'Partial', 'Covered'];
  const APPROVAL_STATUS_OPTIONS = ['Pending', 'Approved', 'Rejected'];
  const TECHNICIANS = [
    { name: 'Arun Kumar', role: 'Facility Technician' },
    { name: 'Ravi Shankar', role: 'Elevator Technician' },
    { name: 'Suresh Patel', role: 'Electrical Technician' },
    { name: 'Meena Iyer', role: 'Safety Officer' },
    { name: 'Karthik Raj', role: 'HVAC Technician' }
  ];

  /* ---- helpers ------------------------------------------------------------ */
  function byId(id) { return TASKS.find(t => t.id === id); }
  function byAssetId(assetId) { return TASKS.find(t => t.assetId === assetId); }
  function fmtDate(iso) { if (!iso) return '—'; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function daysUntil(iso) { if (!iso) return Infinity; const d = new Date(iso + 'T00:00:00'); return Math.round((d - TODAY) / 86400000); }
  function fmtCurrency(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  function buildingLabel(b) { const opt = BUILDING_OPTIONS.find(o => o.value === b); return opt ? opt.label : b; }
  function locLabel(t) { return `${buildingLabel(t.building)} · ${t.area}`; }
  function initials(name) { return (name || '').split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase(); }

  function statusClass(status) {
    const map = {
      'Scheduled': 'scheduled', 'In Progress': 'inprogress', 'Overdue': 'overdue',
      'Awaiting Approval': 'awaitingapproval', 'Completed': 'completed', 'Under AMC': 'underamc'
    };
    return map[status] || 'scheduled';
  }
  function statusRoomBadgeClass(status) {
    const map = {
      'Scheduled': 'room-badge--reserved', 'In Progress': 'room-badge--maintenance', 'Overdue': 'room-badge--blocked',
      'Awaiting Approval': 'room-badge--maintenance', 'Completed': 'room-badge--available', 'Under AMC': 'room-badge--allocated'
    };
    return map[status] || 'room-badge--allocated';
  }
  function statusBadge(status) { return `<span class="room-badge ${statusRoomBadgeClass(status)}">${status}</span>`; }
  function priorityBadge(priority) {
    const cls = { Low: 'priority-badge--low', Medium: 'priority-badge--medium', High: 'priority-badge--high', Critical: 'priority-badge--critical' }[priority] || 'priority-badge--medium';
    return `<span class="priority-badge ${cls}"><span class="dot"></span>${priority} Priority</span>`;
  }

  function computeStats() {
    const total = TASKS.length;
    const buildings = new Set(TASKS.map(t => t.building));
    const notCompleted = TASKS.filter(t => t.status !== 'Completed' && t.status !== 'Under AMC');
    const due = notCompleted.filter(t => daysUntil(t.dueDate) <= 14);
    const dueThisWeek = notCompleted.filter(t => daysUntil(t.dueDate) <= 7 && daysUntil(t.dueDate) >= 0);
    const inProgress = TASKS.filter(t => t.status === 'In Progress');
    const inProgressHigh = inProgress.filter(t => t.priority === 'High' || t.priority === 'Critical');
    const overdue = TASKS.filter(t => t.status === 'Overdue');
    const overdueCost = overdue.reduce((s, t) => s + t.estCost, 0);
    const underAmc = TASKS.filter(t => t.amc.active);
    const completed = TASKS.filter(t => t.status === 'Completed');
    const awaitingApproval = TASKS.filter(t => t.status === 'Awaiting Approval');
    const amcExpiring = TASKS.filter(t => t.amc.active && daysUntil(t.amc.validTill) >= 0 && daysUntil(t.amc.validTill) <= 90);
    const highPriorityPending = TASKS.filter(t => (t.priority === 'High' || t.priority === 'Critical') && t.status !== 'Completed');
    return {
      total, buildingsCount: buildings.size, due: due.length, dueThisWeek: dueThisWeek.length,
      inProgress: inProgress.length, inProgressHigh: inProgressHigh.length,
      overdue: overdue.length, overdueCost, underAmc: underAmc.length, underAmcPct: Math.round((underAmc.length / total) * 100),
      completed: completed.length, awaitingApproval: awaitingApproval.length,
      amcExpiring: amcExpiring.length, highPriorityPending: highPriorityPending.length
    };
  }

  function paymentBadge(status) {
    const map = { Paid: 'room-badge--available', Pending: 'room-badge--maintenance', Partial: 'room-badge--reserved', Covered: 'room-badge--allocated' };
    return `<span class="room-badge ${map[status] || 'room-badge--allocated'}">${status}</span>`;
  }

  const FM = {
    TASKS, ATTENTION_ITEMS, BUILDING_OPTIONS, ASSET_TYPE_OPTIONS, MAINTENANCE_TYPE_OPTIONS,
    PRIORITY_OPTIONS, STATUS_OPTIONS, FREQUENCY_OPTIONS, PAYMENT_STATUS_OPTIONS, APPROVAL_STATUS_OPTIONS, TECHNICIANS,
    byId, byAssetId, fmtDate, daysUntil, fmtCurrency, buildingLabel, locLabel, initials,
    statusClass, statusRoomBadgeClass, statusBadge, priorityBadge, paymentBadge, computeStats
  };

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* ---- Shared attention list + AI insight cards (overview + attention page) */
  const ARROW = '<svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg>';
  const arrowBtn = (label, attrs) => `<button type="button" class="btn-action" ${attrs}>${label} ${ARROW}</button>`;
  const openItems = () => ATTENTION_ITEMS.filter(i => !i.resolved).length;
  function renderAttentionBlock(opts) {
    const list = $(opts.list), ai = $(opts.ai), counter = $(opts.count);
    const items = ATTENTION_ITEMS.slice(0, opts.limit || ATTENTION_ITEMS.length);
    const sync = () => { if (counter) counter.textContent = `${openItems()} open`; const badge = $('#need-attention-badge'); if (badge) badge.textContent = openItems(); };
    list.innerHTML = items.map((item, i) => {
      const t = byId(item.taskId);
      return `<div class="insight-row mt-row">
        <div class="insight-row__left"><span class="mt-row__ico"><svg class="icon"><use href="#${item.icon}"></use></svg></span>
          <span class="mt-row__text"><strong>${item.label}</strong><span>${item.meta(t)}</span></span></div>
        ${item.resolved ? '<button type="button" class="btn-action is-done" disabled>Done</button>' : arrowBtn(item.action, `data-attn="${i}"`)}</div>`;
    }).join('');
    list.querySelectorAll('[data-attn]').forEach(b => b.addEventListener('click', () => {
      const item = items[Number(b.dataset.attn)]; item.resolved = true;
      b.classList.add('is-done'); b.disabled = true; b.innerHTML = 'Done <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
      sync(); Facilio.toast.success('Done', item.done);
    }));
    sync();
    const s = computeStats();
    const cards = [
      { t: `${ATTENTION_ITEMS.length} Assets Need Attention Today`, d: `${s.overdue} overdue and ${s.awaitingApproval} awaiting approval right now.`, a: 'Show priority', m: 'Priority maintenance items opened.' },
      { t: `${s.amcExpiring} Assets Approaching AMC Expiry`, d: 'Coverage ends within the next 90 days.', a: 'View assets', m: 'Assets nearing AMC expiry opened.' },
      { t: `${s.highPriorityPending} High-Priority Tasks Pending`, d: 'Review and prioritise them before they become overdue.', a: 'View tasks', m: 'High-priority tasks opened.' },
      { t: `${fmtCurrency(s.overdueCost)} Estimated Cost on Overdue Work`, d: 'Clearing overdue repairs this week avoids emergency call-out charges.', a: 'Plan budget', m: 'Overdue cost breakdown opened.' }
    ].slice(0, opts.cards || 4);
    ai.innerHTML = cards.map((c, i) => `<div class="ai-card" style="align-items:center;"><span class="ai-card__accent"></span>
      <div class="ai-card__body" style="flex:1;"><p class="ai-card__title" style="text-transform:none;">${c.t}</p><p class="ai-card__text">${c.d}</p></div>
      <div class="ca-ai-btn">${arrowBtn(c.a, `data-ai="${i}"`)}</div></div>`).join('');
    ai.querySelectorAll('[data-ai]').forEach(b => b.addEventListener('click', () => { b.classList.add('is-done'); b.disabled = true; Facilio.toast.success('Opened', cards[Number(b.dataset.ai)].m); }));
  }

  /* =========================================================================
     OVERVIEW PAGE (#maintenance-app)
  ========================================================================= */
  if (document.getElementById('maintenance-app')) {
    function applyUpdateFromQuery() {
      const params = new URLSearchParams(location.search);
      const assetId = params.get('taskAsset');
      const mode = params.get('mode');
      if (assetId) {
        const t = byAssetId(assetId);
        if (t) {
          if (params.get('maintenanceType')) t.maintenanceType = params.get('maintenanceType');
          if (params.get('priority')) t.priority = params.get('priority');
          if (params.get('assignedTech')) t.assignedTech = params.get('assignedTech');
          if (params.get('scheduledDate')) { t.scheduledDate = params.get('scheduledDate'); t.dueDate = params.get('scheduledDate'); }
          if (params.get('estCost')) t.estCost = Number(params.get('estCost'));
          if (mode === 'order') { t.status = 'Scheduled'; t.approvalStatus = 'Approved'; }
          Facilio.toast.success(
            mode === 'order' ? 'Maintenance order created' : 'Draft saved',
            mode === 'order' ? `${t.instance} (${t.assetId}) has been scheduled for maintenance.` : `Draft saved for ${t.instance} (${t.assetId}).`
          );
        }
        const url = new URL(location.href);
        ['taskAsset', 'mode', 'maintenanceType', 'priority', 'assignedTech', 'scheduledDate', 'estCost'].forEach(k => url.searchParams.delete(k));
        history.replaceState({}, '', url);
      }
    }

    function renderStats() {
      const s = computeStats();
      $('#stat-total').textContent = s.total;
      $('#stat-total-foot').textContent = `Across ${s.buildingsCount} buildings`;
      $('#stat-due').textContent = s.due;
      $('#stat-due-foot').textContent = `${s.dueThisWeek} due this week`;
      $('#stat-inprogress').textContent = s.inProgress;
      $('#stat-inprogress-foot').textContent = `${s.inProgressHigh} high priority`;
      $('#stat-overdue').textContent = s.overdue;
      $('#stat-overdue-foot').textContent = `${fmtCurrency(s.overdueCost)} est. cost`;
      $('#stat-amc').textContent = s.underAmc;
      $('#stat-amc-foot').textContent = `${s.underAmcPct}% of assets`;
      $('#stat-completed').textContent = s.completed;
      $('#stat-completed-foot').textContent = `On schedule this month`;
      $('#need-attention-badge').textContent = ATTENTION_ITEMS.filter(i => !i.resolved).length;
    }

    function renderReportPanel() {
      const s = computeStats();
      $('#report-panel').innerHTML = `
        <div class="opportunity-grid" style="margin-bottom:14px;">
          <div class="opportunity-tile"><div class="opportunity-tile__value">${s.total}</div><div class="opportunity-tile__label">Total Assets</div></div>
          <div class="opportunity-tile"><div class="opportunity-tile__value" style="color:var(--color-error);">${s.overdue}</div><div class="opportunity-tile__label">Overdue Tasks</div></div>
          <div class="opportunity-tile"><div class="opportunity-tile__value" style="color:var(--color-success);">${s.completed}</div><div class="opportunity-tile__label">Completed</div></div>
          <div class="opportunity-tile"><div class="opportunity-tile__value">${s.underAmcPct}%</div><div class="opportunity-tile__label">Under Active AMC</div></div>
        </div>
        <div class="callout" style="flex-direction:column;align-items:flex-start;gap:8px;">
          <span style="display:flex;align-items:center;gap:6px;font-weight:700;"><svg class="icon icon--fill" style="width:14px;height:14px;"><use href="#i-sparkle"></use></svg> Maintenance Report</span>
          <span>Generate a full maintenance report covering asset health, cost and AMC coverage across all ${s.total} assets.</span>
          <button type="button" class="btn btn--primary" id="export-report-btn" style="margin-top:4px;"><svg class="icon icon--fill" style="width:13px;height:13px;color:#fff;"><use href="#i-download"></use></svg> Export pdf</button>
        </div>`;
      $('#export-report-btn').addEventListener('click', () => Facilio.toast.success('Report exported', 'Maintenance report generated as PDF.'));
    }

    /* ---- Maintenance table view ---------------------------------------- */
    const due = (t) => daysUntil(t.dueDate);
    const refresh = () => { renderStats(); mTV.render(); };
    const mTV = Facilio.tableView({
      mount: $('#maintenance-tv'), title: 'Maintenance tasks', noun: 'tasks', pageSize: 10, expandable: true,
      data: () => TASKS, search: ['instance', 'assetId', 'assignedTech', 'area', 'maintenanceType'], searchPlaceholder: 'Search asset, ID or technician…',
      exportName: 'maintenance-tasks', empty: 'No maintenance tasks yet.',
      columns: [
        { label: 'ASSET / ID', strong: true, render: t => `<a class="co-link" href="maintenance-detail.html?id=${t.id}">${t.instance}</a><span class="co-sub">${t.assetId}</span>`, exportValue: t => `${t.instance} (${t.assetId})` },
        { label: 'BUILDING / LOCATION', render: t => locLabel(t), exportValue: t => locLabel(t) },
        { label: 'MAINTENANCE TYPE', key: 'maintenanceType' },
        { label: 'PRIORITY', render: t => `<span class="mt-pri mt-pri--${t.priority.toLowerCase()}">${t.priority}</span>`, exportValue: t => t.priority },
        { label: 'ASSIGNED TO', key: 'assignedTech' },
        { label: 'STATUS', render: t => statusBadge(t.status), exportValue: t => t.status },
        { label: 'DUE DATE', render: t => { const d = due(t); const open = t.status !== 'Completed' && t.status !== 'Under AMC';
            const tag = !open ? '' : d < 0 ? `<span class="co-sub mt-late">${-d} day${d === -1 ? "" : "s"} late</span>` : d <= 7 ? `<span class="co-sub co-sub--warn">in ${d} day${d === 1 ? '' : 's'}</span>` : '';
            return `${fmtDate(t.dueDate)}${tag}`; }, exportValue: t => t.dueDate }
      ],
      filters: [
        { key: 'building', label: 'All buildings', options: BUILDING_OPTIONS.map(b => ({ value: b.value, label: b.label })) },
        { key: 'name', label: 'All asset types', options: ASSET_TYPE_OPTIONS.filter(o => TASKS.some(t => t.name === o)) },
        { key: 'status', label: 'All status', options: STATUS_OPTIONS },
        { key: 'priority', label: 'All priority', options: PRIORITY_OPTIONS },
        { key: 'due', label: 'All due dates', options: [{ value: 'overdue', label: 'Overdue' }, { value: 'week', label: 'Due this week' }, { value: 'month', label: 'Due this month' }],
          match: (t, v) => v === 'overdue' ? t.status === 'Overdue' : v === 'week' ? due(t) >= 0 && due(t) <= 7 : due(t) >= 0 && due(t) <= 30 },
        { key: 'kpi', label: 'Card', hidden: true, clearable: true, options: ['due', 'amc'],
          match: (t, v) => v === 'amc' ? t.amc.active : (t.status !== 'Completed' && t.status !== 'Under AMC' && due(t) <= 14) }
      ],
      action: {
        label: t => ({ 'Overdue': 'Assign', 'Awaiting Approval': 'Approve', 'Scheduled': 'Start', 'In Progress': 'Complete' }[t.status] || 'View'),
        onClick: (t) => {
          const go = () => { window.location.href = `maintenance-detail.html?id=${t.id}`; };
          if (t.status === 'Overdue') { t.status = 'Scheduled'; t.dueDate = '2026-09-30'; refresh(); Facilio.toast.success('Technician assigned', `${t.assignedTech} scheduled for ${t.instance} on 30 Sep 2026.`); return; }
          if (t.status === 'Awaiting Approval') { Facilio.confirm({ title: `Approve ${fmtCurrency(t.estCost)} for ${t.instance}?`, message: 'The technician can start work once approved.', confirmLabel: 'Approve',
            onConfirm: () => { t.status = 'Scheduled'; t.approvalStatus = 'Approved'; refresh(); Facilio.toast.success('Approved', `${t.assetId} repair approved.`); } }); return; }
          if (t.status === 'Scheduled') { t.status = 'In Progress'; refresh(); Facilio.toast.info('Work started', `${t.instance} is now in progress.`); return; }
          if (t.status === 'In Progress') { t.status = 'Completed'; t.progressPct = 100; refresh(); Facilio.toast.success('Completed', `${t.instance} marked complete.`); return; }
          go();
        }
      },
      menu: (t) => [
        { label: 'View details', run: (r) => { window.location.href = `maintenance-detail.html?id=${r.id}`; } },
        { label: 'Reassign technician', run: (r) => Facilio.toast.info('Reassign', `Pick a new technician for ${r.instance} — currently ${r.assignedTech}.`) },
        { label: 'Reschedule', run: (r) => { const d = new Date(r.dueDate + 'T00:00:00'); d.setDate(d.getDate() + 7); r.dueDate = d.toISOString().slice(0, 10); if (r.status === 'Overdue') r.status = 'Scheduled'; refresh(); Facilio.toast.success('Rescheduled', `${r.instance} moved to ${fmtDate(r.dueDate)}.`); } },
        { label: 'Create follow-up task', run: (r) => { window.location.href = 'maintenance-create.html?asset=' + r.assetId; } },
        '-',
        { label: 'Cancel task', danger: true, run: (r) => Facilio.confirm({ title: `Cancel maintenance for ${r.instance}?`, message: `${r.assetId} will be removed from the task list.`, variant: 'danger', confirmLabel: 'Cancel task',
          onConfirm: () => { const i = TASKS.indexOf(r); if (i > -1) TASKS.splice(i, 1); refresh(); Facilio.toast.warning('Task cancelled', `${r.instance} removed.`); } }) }
      ],
      onExpand: (on) => $('#maintenance-app').classList.toggle('is-tv-focus', on)
    });

    applyUpdateFromQuery();
    renderStats();
    mTV.render();
    renderAttentionBlock({ list: '#mt-attn-list', ai: '#mt-ai-list', count: '#mt-open-count', limit: 4, cards: 3 });

    Facilio.kpiFilter({
      pro: true, cards: '#maintenance-app [data-kpi]', tv: mTV,
      keys: ['building', 'name', 'status', 'priority', 'due', 'kpi'],
      map: { total: {}, due: { kpi: 'due' }, inprogress: { status: 'In Progress' }, overdue: { status: 'Overdue' }, amc: { kpi: 'amc' }, completed: { status: 'Completed' } }
    });
    Facilio.motion.init($('#maintenance-app'));

    $('#segment-report').addEventListener('click', () => {
      const wrap = $('#report-panel-wrap'); const on = wrap.style.display === 'none';
      if (on) renderReportPanel();
      wrap.style.display = on ? '' : 'none';
      $('#segment-report').classList.toggle('is-active', on); $('#segment-report').setAttribute('aria-expanded', String(on));
    });
  }

  /* =========================================================================
     NEED ATTENTION PAGE (#maintenance-attention-app)
  ========================================================================= */
  if (document.getElementById('maintenance-attention-app')) {
    renderAttentionBlock({ list: '#ma-list', ai: '#ma-insights', count: '#ma-open-count' });
    $('#ma-back').addEventListener('click', (e) => { if (document.referrer && document.referrer.indexOf(location.host) > -1 && history.length > 1) { e.preventDefault(); history.back(); } });
  }

  /* =========================================================================
     CREATE MAINTENANCE PAGE (#maintenance-create-app)
  ========================================================================= */
  if (document.getElementById('maintenance-create-app')) {
    function getParam(name) { return new URLSearchParams(location.search).get(name); }
    const presetId = getParam('id');
    const preset = presetId ? byId(presetId) : null;

    const form = {
      taskId: preset ? preset.id : null,
      assetId: preset ? preset.assetId : '',
      maintenanceType: preset ? preset.maintenanceType : '',
      issue: preset ? preset.issue : '',
      description: preset ? preset.description : '',
      priority: preset ? preset.priority : 'Medium',
      assignedTech: preset ? preset.assignedTech : '',
      external: false,
      vendorName: '',
      scheduledDate: preset ? preset.scheduledDate : '',
      scheduledTime: preset ? preset.scheduledTime : '',
      expectedCompletion: preset ? preset.expectedCompletion : '',
      frequency: preset ? preset.frequency : 'One-time',
      estCost: preset ? preset.estCost : '',
      actualCost: preset ? preset.actualCost : '',
      paymentStatus: preset ? preset.paymentStatus : 'Pending',
      approvalStatus: preset ? preset.approvalStatus : 'Pending',
      notes: preset ? preset.notes : ''
    };
    let docs = preset ? preset.documents.slice() : [];

    function populateDropdowns() {
      $('#f-asset').innerHTML = '<option value="">Select an asset…</option>' + TASKS.map(t => `<option value="${t.assetId}" ${form.assetId === t.assetId ? 'selected' : ''}>${t.instance} · ${t.assetId}</option>`).join('');
      $('#f-maintenance-type').innerHTML = '<option value="">Select type…</option>' + MAINTENANCE_TYPE_OPTIONS.map(o => `<option ${form.maintenanceType === o ? 'selected' : ''}>${o}</option>`).join('');
      $('#f-assigned-tech').innerHTML = '<option value="">Select technician…</option>' + TECHNICIANS.map(t => `<option value="${t.name}" ${form.assignedTech === t.name ? 'selected' : ''}>${t.name} (${t.role})</option>`).join('');
      $('#f-frequency').innerHTML = FREQUENCY_OPTIONS.map(o => `<option ${form.frequency === o ? 'selected' : ''}>${o}</option>`).join('');
      $('#f-payment-status').innerHTML = PAYMENT_STATUS_OPTIONS.map(o => `<option ${form.paymentStatus === o ? 'selected' : ''}>${o}</option>`).join('');
      $('#f-approval-status').innerHTML = APPROVAL_STATUS_OPTIONS.map(o => `<option ${form.approvalStatus === o ? 'selected' : ''}>${o}</option>`).join('');
    }

    function renderAssetInfo() {
      const t = byAssetId(form.assetId);
      const card = $('#asset-info-card');
      if (!t) { card.innerHTML = `<p style="font-family:var(--font-ui);font-size:12.5px;color:var(--color-text-faint);margin:0;">Select an asset above to auto-fill its details.</p>`; return; }
      card.innerHTML = `
        <div class="kv-grid kv-grid--2">
          <div class="kv-item"><span class="kv-item__label">Asset Type</span><span class="kv-item__value">${t.name}</span></div>
          <div class="kv-item"><span class="kv-item__label">Building</span><span class="kv-item__value">${buildingLabel(t.building)}</span></div>
          <div class="kv-item"><span class="kv-item__label">Floor / Area</span><span class="kv-item__value">${t.floor} · ${t.area}</span></div>
          <div class="kv-item"><span class="kv-item__label">Last Maintenance</span><span class="kv-item__value">${fmtDate(t.lastMaint)}</span></div>
        </div>`;
    }

    function renderAmcCard() {
      const t = byAssetId(form.assetId);
      const card = $('#amc-info-card');
      if (!t || !t.amc.active) { card.innerHTML = `<p style="font-family:var(--font-ui);font-size:12.5px;color:var(--color-text-soft);margin:0;">No active AMC coverage on file for this asset.</p>`; card.classList.remove('readonly-card--amc'); return; }
      card.classList.add('readonly-card--amc');
      card.innerHTML = `
        <div class="kv-grid kv-grid--2">
          <div class="kv-item"><span class="kv-item__label">Coverage</span><span class="kv-item__value" style="color:var(--color-success);">Active until ${fmtDate(t.amc.validTill)}</span></div>
          <div class="kv-item"><span class="kv-item__label">Status</span><span class="kv-item__value"><span class="room-badge room-badge--available">Active Coverage</span></span></div>
          <div class="kv-item"><span class="kv-item__label">AMC Vendor</span><span class="kv-item__value">${t.amc.vendor}</span></div>
          <div class="kv-item"><span class="kv-item__label">Next Service</span><span class="kv-item__value">${fmtDate(t.amc.nextService)}</span></div>
        </div>
        <a href="#" id="view-coverage-link" style="display:inline-flex;align-items:center;gap:4px;margin-top:10px;font-family:var(--font-ui);font-size:12px;font-weight:600;color:var(--color-primary);">View Coverage <svg class="icon" style="width:11px;height:11px;"><use href="#i-arrow-right"></use></svg></a>`;
      $('#view-coverage-link').addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('AMC Coverage', `${t.amc.vendor} — contact ${t.amc.contact}.`); });
    }

    function renderDocs() {
      const wrap = $('#docs-list');
      wrap.innerHTML = docs.map((d, i) => `
        <div class="doc-row">
          <div class="doc-row__left"><svg class="icon" style="width:16px;height:16px;"><use href="#i-file-text"></use></svg><span>${d.name}</span></div>
          <div class="doc-row__actions">
            <button type="button" class="icon-btn" data-view-doc="${i}" aria-label="View ${d.name}"><svg class="icon" style="width:14px;height:14px;"><use href="#i-eye"></use></svg></button>
            <button type="button" class="icon-btn" data-delete-doc="${i}" aria-label="Delete ${d.name}"><svg class="icon" style="width:14px;height:14px;"><use href="#i-trash-2"></use></svg></button>
          </div>
        </div>`).join('') || `<p style="font-family:var(--font-ui);font-size:12.5px;color:var(--color-text-faint);margin:0;">No documents uploaded yet.</p>`;
      $$('[data-view-doc]', wrap).forEach(b => b.addEventListener('click', () => Facilio.toast.info('Opening', `${docs[Number(b.dataset.viewDoc)].name} opened.`)));
      $$('[data-delete-doc]', wrap).forEach(b => b.addEventListener('click', () => {
        const removed = docs[Number(b.dataset.deleteDoc)];
        docs.splice(Number(b.dataset.deleteDoc), 1);
        renderDocs();
        Facilio.toast.warning('Removed', `${removed.name} deleted.`);
      }));
    }

    function updateProgress() {
      const fields = [form.assetId, form.maintenanceType, form.issue, form.priority, form.assignedTech, form.scheduledDate, form.estCost, form.paymentStatus];
      const done = fields.filter(v => v !== '' && v != null).length;
      $('#form-progress-text').textContent = `${done} of 8 completed`;
    }

    function renderAssignee() {
      const wrap = $('#assignee-card-wrap');
      if (form.external) {
        wrap.innerHTML = `
          <div class="assignee-card">
            <div class="assignee-card__avatar"><svg class="icon" style="width:18px;height:18px;"><use href="#i-briefcase"></use></svg></div>
            <div class="assignee-card__body"><strong>${form.vendorName || 'External Vendor'}</strong><span>External maintenance vendor</span></div>
            <span class="tech-badge">Vendor</span>
          </div>`;
        return;
      }
      const t = TECHNICIANS.find(x => x.name === form.assignedTech);
      if (!t) { wrap.innerHTML = ''; return; }
      wrap.innerHTML = `
        <div class="assignee-card">
          <div class="assignee-card__avatar">${initials(t.name)}</div>
          <div class="assignee-card__body"><strong>${t.name}</strong><span>${t.role}</span></div>
          <span class="tech-badge">Tech</span>
        </div>`;
    }

    function renderPriorityButtons() {
      $$('.priority-btn').forEach(btn => btn.classList.toggle('is-active', btn.dataset.priority === form.priority));
    }

    function renderAll() { renderAssetInfo(); renderAmcCard(); renderDocs(); renderAssignee(); renderPriorityButtons(); updateProgress(); }

    populateDropdowns();
    renderAll();

    $('#f-asset').addEventListener('change', (e) => { form.assetId = e.target.value; const t = byAssetId(form.assetId); if (t && !form.maintenanceType) { form.maintenanceType = t.maintenanceType; populateDropdowns(); } renderAll(); });
    $('#f-maintenance-type').addEventListener('change', (e) => { form.maintenanceType = e.target.value; updateProgress(); });
    $('#f-issue').addEventListener('input', (e) => { form.issue = e.target.value; updateProgress(); });
    $('#f-description').addEventListener('input', (e) => { form.description = e.target.value; });
    $$('.priority-btn').forEach(btn => btn.addEventListener('click', () => { form.priority = btn.dataset.priority; renderPriorityButtons(); updateProgress(); }));
    $('#f-assigned-tech').addEventListener('change', (e) => { form.assignedTech = e.target.value; renderAssignee(); updateProgress(); });
    $('#f-vendor-name').addEventListener('input', (e) => { form.vendorName = e.target.value; renderAssignee(); });
    $('#f-external-toggle').addEventListener('change', (e) => {
      form.external = e.target.checked;
      $('#f-assigned-tech-group').style.display = form.external ? 'none' : '';
      $('#f-vendor-name-group').style.display = form.external ? '' : 'none';
      renderAssignee();
    });
    $('#f-scheduled-date').addEventListener('input', (e) => { form.scheduledDate = e.target.value; updateProgress(); });
    $('#f-scheduled-time').addEventListener('input', (e) => { form.scheduledTime = e.target.value; });
    $('#f-expected-completion').addEventListener('input', (e) => { form.expectedCompletion = e.target.value; });
    $('#f-frequency').addEventListener('change', (e) => { form.frequency = e.target.value; });
    $('#f-est-cost').addEventListener('input', (e) => { form.estCost = e.target.value; updateProgress(); });
    $('#f-actual-cost').addEventListener('input', (e) => { form.actualCost = e.target.value; });
    $('#f-payment-status').addEventListener('change', (e) => { form.paymentStatus = e.target.value; updateProgress(); });
    $('#f-approval-status').addEventListener('change', (e) => { form.approvalStatus = e.target.value; });
    $('#f-notes').addEventListener('input', (e) => { form.notes = e.target.value; });
    $('#upload-doc-trigger').addEventListener('click', () => {
      const n = docs.length + 1;
      docs.push({ name: `maintenance_document_${n}.pdf` });
      renderDocs();
      Facilio.toast.success('Uploaded', `maintenance_document_${n}.pdf uploaded.`);
    });

    /* ---- Preview modal ---------------------------------------------------- */
    function openPreview() {
      const t = byAssetId(form.assetId);
      const techLabel = form.external ? (form.vendorName || 'External Vendor') : (form.assignedTech || '—');
      $('#preview-body').innerHTML = `
        <div class="preview-modal__section">
          <h3>Asset</h3>
          <div class="info-row-list">
            <div class="info-row"><span class="info-row__label">Asset</span><span class="info-row__value">${t ? `${t.instance} · ${t.assetId}` : '— not selected —'}</span></div>
            <div class="info-row"><span class="info-row__label">Building</span><span class="info-row__value">${t ? buildingLabel(t.building) : '—'}</span></div>
          </div>
        </div>
        <div class="preview-modal__section">
          <h3>Maintenance Details</h3>
          <div class="info-row-list">
            <div class="info-row"><span class="info-row__label">Type</span><span class="info-row__value">${form.maintenanceType || '—'}</span></div>
            <div class="info-row"><span class="info-row__label">Issue / Reason</span><span class="info-row__value">${form.issue || '—'}</span></div>
            <div class="info-row"><span class="info-row__label">Priority</span><span class="info-row__value">${form.priority}</span></div>
          </div>
        </div>
        <div class="preview-modal__section">
          <h3>Assignment &amp; Schedule</h3>
          <div class="info-row-list">
            <div class="info-row"><span class="info-row__label">Assigned To</span><span class="info-row__value">${techLabel}</span></div>
            <div class="info-row"><span class="info-row__label">Scheduled Date</span><span class="info-row__value">${form.scheduledDate ? fmtDate(form.scheduledDate) : '—'} ${form.scheduledTime || ''}</span></div>
            <div class="info-row"><span class="info-row__label">Frequency</span><span class="info-row__value">${form.frequency}</span></div>
          </div>
        </div>
        <div class="preview-modal__section">
          <h3>Cost &amp; Approval</h3>
          <div class="info-row-list">
            <div class="info-row"><span class="info-row__label">Estimated Cost</span><span class="info-row__value">${form.estCost ? fmtCurrency(form.estCost) : '—'}</span></div>
            <div class="info-row"><span class="info-row__label">Payment Status</span><span class="info-row__value">${form.paymentStatus}</span></div>
            <div class="info-row"><span class="info-row__label">Approval Status</span><span class="info-row__value">${form.approvalStatus}</span></div>
          </div>
        </div>
        ${form.notes ? `<div class="preview-modal__section"><h3>Notes</h3><p style="font-family:var(--font-ui);font-size:13px;color:var(--color-text-body);margin:0;">${form.notes}</p></div>` : ''}`;
      $('#preview-overlay').classList.add('is-open');
    }
    function closePreview() { $('#preview-overlay').classList.remove('is-open'); }
    $('#open-preview').addEventListener('click', openPreview);
    $('#close-preview').addEventListener('click', closePreview);
    $('#preview-overlay').addEventListener('click', (e) => { if (e.target.id === 'preview-overlay') closePreview(); });

    /* ---- Save draft / Create order: mutate + toast + button state + redirect */
    function saveAction(mode) {
      if (!form.assetId) { Facilio.toast.error('Select an asset', 'Choose an asset before saving this maintenance task.'); return; }
      if (!form.maintenanceType) { Facilio.toast.error('Maintenance type required', 'Select a maintenance type to continue.'); return; }
      const btn = mode === 'order' ? $('#create-order-btn') : $('#save-draft-btn');
      const otherBtn = mode === 'order' ? $('#save-draft-btn') : $('#create-order-btn');
      btn.disabled = true; otherBtn.disabled = true;
      btn.classList.add('is-saved');
      btn.innerHTML = mode === 'order'
        ? '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Created ✓'
        : '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Saved ✓';
      const t = byAssetId(form.assetId);
      Facilio.toast.success(
        mode === 'order' ? 'Maintenance order created' : 'Draft saved',
        mode === 'order' ? `${t.instance} (${t.assetId}) order created successfully.` : `${t.instance} (${t.assetId}) saved as draft.`
      );
      const params = new URLSearchParams();
      params.set('taskAsset', form.assetId);
      params.set('mode', mode);
      if (form.maintenanceType) params.set('maintenanceType', form.maintenanceType);
      if (form.priority) params.set('priority', form.priority);
      const techVal = form.external ? (form.vendorName || 'External Vendor') : form.assignedTech;
      if (techVal) params.set('assignedTech', techVal);
      if (form.scheduledDate) params.set('scheduledDate', form.scheduledDate);
      if (form.estCost) params.set('estCost', form.estCost);
      setTimeout(() => { location.href = `maintenance.html?${params.toString()}`; }, 900);
    }
    $('#save-draft-btn').addEventListener('click', () => saveAction('draft'));
    $('#create-order-btn').addEventListener('click', () => saveAction('order'));
    $('#cancel-create').addEventListener('click', () => { location.href = 'maintenance.html'; });
  }

  /* =========================================================================
     TASK DETAIL PAGE (#maintenance-detail-app)
  ========================================================================= */
  if (document.getElementById('maintenance-detail-app')) {
    function getParam(name) { return new URLSearchParams(location.search).get(name); }
    const t = byId(getParam('id')) || TASKS[0];
    let editing = false;

    const STEPS = ['Reported', 'Assigned', 'Inspection', 'Repair', 'Testing', 'Completed'];
    const STEP_SUB = {
      Reported: 'Issue logged in the system', Assigned: 'Technician assigned to the task',
      Inspection: 'On-site inspection completed', Repair: 'Repair / service work in progress',
      Testing: 'Post-repair testing & verification', Completed: 'Task closed and signed off'
    };

    function renderHeader() {
      $('#detail-breadcrumb-name').textContent = t.instance;
      $('#detail-title').textContent = t.instance;
      $('#detail-id-text').textContent = t.assetId;
      $('#detail-priority-badge').innerHTML = priorityBadge(t.priority);
      const sel = $('#detail-status-select');
      sel.innerHTML = STATUS_OPTIONS.map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('');
      sel.className = `status-select-badge status-select-badge--${statusClass(t.status)}`;
      sel.disabled = !editing;
    }

    function renderOverview() {
      $('#task-overview-list').innerHTML = `
        <div class="info-row"><span class="info-row__label">Asset Name</span><span class="info-row__value">${t.instance}</span></div>
        <div class="info-row"><span class="info-row__label">Asset Type</span><span class="info-row__value">${t.name}</span></div>
        <div class="info-row"><span class="info-row__label">Asset ID</span><span class="info-row__value">${t.assetId}</span></div>
        <div class="info-row"><span class="info-row__label">Location</span><span class="info-row__value">${locLabel(t)}</span></div>
        <div class="info-row"><span class="info-row__label">Maintenance Type</span><span class="info-row__value">${t.maintenanceType}</span></div>
        <div class="info-row"><span class="info-row__label">Reported Issue</span><span class="info-row__value">${t.issue}</span></div>
        <div class="info-row"><span class="info-row__label">Assigned Tech</span><span class="info-row__value" id="ov-assigned-tech">${t.assignedTech}</span></div>
        <div class="info-row"><span class="info-row__label">Scheduled Date</span><span class="info-row__value">${fmtDate(t.scheduledDate)}</span></div>
        <div class="info-row"><span class="info-row__label">Expected Completion</span><span class="info-row__value">${fmtDate(t.expectedCompletion)}</span></div>
        <div class="info-row"><span class="info-row__label">Status</span><span class="info-row__value">${t.status}</span></div>`;
      if (editing) {
        const cell = $('#ov-assigned-tech');
        cell.innerHTML = `<select class="select-field" id="edit-assigned-tech" style="margin-top:0;height:30px;min-width:170px;">${TECHNICIANS.map(x => `<option value="${x.name}" ${t.assignedTech === x.name ? 'selected' : ''}>${x.name} (${x.role})</option>`).join('')}</select>`;
      }
    }

    function renderStepper() {
      $('#work-stepper').innerHTML = STEPS.map((label, i) => {
        const done = i < t.progressStep;
        const current = i === t.progressStep;
        return `
        <div class="stepper-v-step ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}">
          <div class="stepper-v-step__dot">${done ? '<svg class="icon" style="width:13px;height:13px;"><use href="#i-check"></use></svg>' : (i + 1)}</div>
          <div class="stepper-v-step__body"><strong>${label}</strong><span>${STEP_SUB[label]}</span></div>
        </div>`;
      }).join('');
      $('#progress-pct-label').textContent = `${t.progressPct}%`;
      $('#progress-fill').style.width = `${t.progressPct}%`;
      if (editing) {
        $('#progress-edit-row').style.display = '';
        $('#edit-progress-pct').value = t.progressPct;
      } else {
        $('#progress-edit-row').style.display = 'none';
      }
    }

    function renderCost() {
      const basis = t.actualCost > 0 ? t.actualCost : t.estCost;
      const outstanding = Math.max(0, basis - t.paidAmount);
      $('#cost-summary').innerHTML = `
        <div class="cost-summary-box"><span class="cost-summary-box__label">Estimated Cost</span><span class="cost-summary-box__value">${fmtCurrency(t.estCost)}</span></div>
        <div class="cost-summary-box"><span class="cost-summary-box__label">Actual Cost</span><span class="cost-summary-box__value">${fmtCurrency(t.actualCost)}</span></div>
        <div class="cost-summary-box"><span class="cost-summary-box__label">Amount Paid</span><span class="cost-summary-box__value">${fmtCurrency(t.paidAmount)}</span></div>
        <div class="cost-summary-box"><span class="cost-summary-box__label">Outstanding</span><span class="cost-summary-box__value">${fmtCurrency(outstanding)}</span></div>
        <div class="cost-summary-box"><span class="cost-summary-box__label">Status</span><span class="cost-summary-box__value">${paymentBadge(t.paymentStatus)}</span></div>`;
    }

    function renderActivity() {
      $('#activity-log').innerHTML = t.activityLog.map(a => `
        <div class="log-row"><span class="log-row__text">${a.text}</span><span class="log-row__date">${fmtDate(a.date)}</span></div>`).join('');
    }

    function renderAll() { renderHeader(); renderOverview(); renderStepper(); renderCost(); renderActivity(); }
    renderAll();

    $('#detail-status-select').addEventListener('change', (e) => {
      if (!editing) return;
      e.target.className = `status-select-badge status-select-badge--${statusClass(e.target.value)}`;
    });

    $('#edit-task-btn').addEventListener('click', () => {
      editing = true;
      $('#edit-task-btn').style.display = 'none';
      $('#save-task-btn').style.display = '';
      $('#save-task-btn').disabled = false;
      $('#save-task-btn').classList.remove('is-saved');
      $('#save-task-btn').innerHTML = '<svg class="icon" style="width:13px;height:13px;"><use href="#i-save"></use></svg> Save';
      renderAll();
    });

    $('#save-task-btn').addEventListener('click', () => {
      const statusSel = $('#detail-status-select');
      if (statusSel) t.status = statusSel.value;
      const techSel = $('#edit-assigned-tech');
      if (techSel) t.assignedTech = techSel.value;
      const progInput = $('#edit-progress-pct');
      if (progInput) {
        t.progressPct = Math.max(0, Math.min(100, Number(progInput.value) || 0));
        t.progressStep = Math.min(5, Math.round((t.progressPct / 100) * 5));
      }
      editing = false;
      $('#edit-task-btn').style.display = '';
      $('#save-task-btn').classList.add('is-saved');
      $('#save-task-btn').innerHTML = '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Saved ✓';
      $('#save-task-btn').disabled = true;
      Facilio.toast.success('Task updated', `${t.instance} (${t.assetId}) changes saved.`);
      renderAll();
    });

    $('#download-pdf-link').addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Downloading', `${t.assetId} maintenance report downloaded as PDF.`); });
  }

  return FM;
})();
