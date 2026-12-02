/* ==========================================================================
   FACILIO — 08 · Management - Asset
   Shared data module (window.FacilioAsset) + page logic for asset.html
   (#asset-app) and asset-create.html (#asset-create-app).
   ========================================================================== */

window.FacilioAsset = (function () {
  const TODAY = new Date('2026-09-21T09:00:00');

  /* ---- Floor-plan zone geometry (percent of the canvas). Shared by the
     drawn zone rectangles and the live "which zone is the pin in" lookup. */
  const ZONES = [
    { name: 'Main Lobby',        left: 0,  top: 0,  width: 30, height: 100 },
    { name: 'Conference Room',   left: 30, top: 0,  width: 25, height: 45 },
    { name: 'Cafeteria',         left: 30, top: 45, width: 25, height: 55 },
    { name: 'Open Workspace A',  left: 55, top: 0,  width: 23, height: 100 },
    { name: 'Office B',          left: 78, top: 0,  width: 22, height: 55 },
    { name: 'Server Room',       left: 78, top: 55, width: 22, height: 45 }
  ];
  function zoneAt(xPct, yPct) {
    return ZONES.find(z => xPct >= z.left && xPct <= z.left + z.width && yPct >= z.top && yPct <= z.top + z.height) || ZONES[0];
  }
  function latLngFromPct(xPct, yPct) {
    return {
      lat: (11.0168 + (50 - yPct) * 0.00035).toFixed(4),
      lng: (76.9558 + (xPct - 50) * 0.00035).toFixed(4)
    };
  }

  /* ---- Authoritative asset dataset (self-consistent; every stat on
     asset.html is computed live from this array, never hardcoded). */
  const ASSETS = [
    { id: 'ast-1028', assetId: 'AST-1028', name: 'Dell Latitude 5420', category: 'IT Equipment', building: 'A', floor: 'Floor 4', area: 'Room 402', assignedTo: 'Rahul Kumar', status: 'Active', priority: 'Low',
      maintText: 'Due in 12 days', maintClass: 'muted', payment: { status: 'Paid' },
      brand: 'Dell', model: 'Latitude 5420', serial: 'DL-2024-5521', purchaseDate: '2024-11-02', purchaseCost: 68000, vendor: 'Dell Technologies India',
      installDate: '2024-11-10', installedBy: 'IT Support', installCost: 500, installNotes: 'Standard desk setup, asset tag affixed.', warrantyExpiry: '2027-11-02',
      pin: { zone: 'Open Workspace A', x: 64, y: 38 } },
    { id: 'ast-1029', assetId: 'AST-1029', name: 'CCTV Camera', category: 'Security', building: 'A', floor: 'Floor 1', area: 'Lobby', assignedTo: 'Security Team', status: 'Maintenance', priority: 'High',
      maintText: 'Maintenance', maintClass: 'danger', payment: { status: 'Paid' },
      brand: 'Hikvision', model: 'DS-2CD2143', serial: 'HK-2024-78432', purchaseDate: '2024-02-14', purchaseCost: 12500, vendor: 'SecureView Systems',
      installDate: '2024-02-20', installedBy: 'Security Team', installCost: 800, installNotes: 'Mounted at main lobby entrance, angled toward reception.', warrantyExpiry: '2026-10-05',
      pin: { zone: 'Main Lobby', x: 14, y: 30 } },
    { id: 'ast-1030', assetId: 'AST-1030', name: 'Air Conditioner', category: 'HVAC', building: 'B', floor: 'Floor 3', area: 'Room 301', assignedTo: 'Facilities Team', status: 'Active', priority: 'Medium',
      maintText: 'Service Due', maintClass: 'warning', payment: { status: 'Pending', amount: 18500 },
      brand: 'Daikin', model: 'FTKF50TV', serial: 'DK-2023-11029', purchaseDate: '2023-05-18', purchaseCost: 52000, vendor: 'CoolTech HVAC Services',
      installDate: '2023-05-25', installedBy: 'CoolTech HVAC Services', installCost: 3500, installNotes: 'Split AC installed, drainage routed to external wall.', warrantyExpiry: '2026-11-18',
      pin: { zone: 'Office B', x: 86, y: 22 } },
    { id: 'ast-1031', assetId: 'AST-1031', name: 'Conference Room Display', category: 'AV Media', building: 'A', floor: 'Floor 2', area: 'Board Room', assignedTo: 'AV Support', status: 'Active', priority: 'Medium',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Samsung', model: 'QM75B', serial: 'SM-2024-33012', purchaseDate: '2024-06-01', purchaseCost: 185000, vendor: 'AV Solutions Pvt Ltd',
      installDate: '2024-06-08', installedBy: 'AV Support', installCost: 6000, installNotes: 'Wall-mounted 75" display with wireless casting module.', warrantyExpiry: '2027-06-01',
      pin: { zone: 'Conference Room', x: 42, y: 22 } },
    { id: 'ast-1032', assetId: 'AST-1032', name: 'Water Purifier', category: 'Appliance', building: 'A', floor: 'Floor 4', area: 'Cafeteria', assignedTo: 'Pantry Staff', status: 'Active', priority: 'Low',
      maintText: 'Filter Due', maintClass: 'warning', payment: { status: 'Paid' },
      brand: 'Kent', model: 'Grand Plus', serial: 'KT-2023-88213', purchaseDate: '2023-09-10', purchaseCost: 18500, vendor: 'Kent RO Systems',
      installDate: '2023-09-14', installedBy: 'Pantry Staff', installCost: 500, installNotes: 'Installed near pantry sink; filter due for quarterly replacement.', warrantyExpiry: '2026-10-12',
      pin: { zone: 'Cafeteria', x: 42, y: 75 } },
    { id: 'ast-1033', assetId: 'AST-1033', name: 'Fire Extinguisher', category: 'Safety', building: 'C', floor: 'Floor 5', area: 'Corridor', assignedTo: 'EHS Marshal', status: 'Pending', priority: 'Critical',
      maintText: 'Overdue', maintClass: 'danger', payment: { status: 'Paid' },
      brand: 'Ceasefire', model: 'ABC-4kg', serial: 'CF-2022-45011', purchaseDate: '2022-03-05', purchaseCost: 3200, vendor: 'Ceasefire Industries',
      installDate: '2022-03-08', installedBy: 'EHS Marshal', installCost: 100, installNotes: 'Mounted at corridor fire point; inspection tag attached.', warrantyExpiry: '2026-10-01',
      pin: { zone: 'Server Room', x: 88, y: 75 } },
    { id: 'ast-1034', assetId: 'AST-1034', name: 'Office Chair Batch', category: 'Furniture', building: 'B', floor: 'Floor 2', area: 'Open Workspace', assignedTo: 'Facilities Team', status: 'Active', priority: 'Low',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Godrej Interio', model: 'Ergo Task Chair', serial: 'GI-2024-90211', purchaseDate: '2024-01-20', purchaseCost: 145000, vendor: 'Godrej Interio',
      installDate: '2024-01-28', installedBy: 'Facilities Team', installCost: 2000, installNotes: 'Batch of 20 ergonomic chairs for the open workspace.', warrantyExpiry: '2027-01-20',
      pin: { zone: 'Open Workspace A', x: 64, y: 65 } },
    { id: 'ast-1035', assetId: 'AST-1035', name: 'UPS Battery Bank', category: 'Power', building: 'A', floor: 'Floor 6', area: 'Server Room', assignedTo: 'Suresh Patel', status: 'Active', priority: 'High',
      maintText: 'Due in 5 days', maintClass: 'warning', payment: { status: 'Pending', amount: 9200 },
      brand: 'APC', model: 'Smart-UPS 3000VA', serial: 'APC-2023-77012', purchaseDate: '2023-08-12', purchaseCost: 95000, vendor: 'PowerSafe Systems',
      installDate: '2023-08-18', installedBy: 'PowerSafe Systems', installCost: 4000, installNotes: 'Supports server rack during outages; health check due.', warrantyExpiry: '2026-08-12',
      pin: { zone: 'Server Room', x: 88, y: 80 } },
    { id: 'ast-1036', assetId: 'AST-1036', name: 'Network Switch', category: 'Networking', building: 'A', floor: 'Floor 3', area: 'IT Room', assignedTo: 'IT Support', status: 'Active', priority: 'Medium',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Cisco', model: 'Catalyst 2960', serial: 'CS-2024-10098', purchaseDate: '2024-04-02', purchaseCost: 42000, vendor: 'NetGear Solutions',
      installDate: '2024-04-06', installedBy: 'IT Support', installCost: 1500, installNotes: '24-port managed switch, rack-mounted in the IT room.', warrantyExpiry: '2027-04-02',
      pin: { zone: 'Open Workspace A', x: 64, y: 15 } },
    { id: 'ast-1037', assetId: 'AST-1037', name: 'Elevator Motor', category: 'Mechanical', building: 'A', floor: 'All floors', area: 'Core Lift Shaft', assignedTo: 'Ravi Shankar', status: 'Maintenance', priority: 'Critical',
      maintText: 'Maintenance', maintClass: 'danger', payment: { status: 'Pending', amount: 22000 },
      brand: 'Otis', model: 'Gen2 Comfort', serial: 'OT-2021-30044', purchaseDate: '2021-07-15', purchaseCost: 850000, vendor: 'Otis Elevators India',
      installDate: '2021-08-01', installedBy: 'Otis Elevators India', installCost: 25000, installNotes: 'Traction motor overhaul in progress; lift out of service.', warrantyExpiry: '2026-07-15',
      pin: { zone: 'Main Lobby', x: 14, y: 70 } },
    { id: 'ast-1038', assetId: 'AST-1038', name: 'Projector', category: 'AV Media', building: 'B', floor: 'Floor 1', area: 'Training Room', assignedTo: 'AV Support', status: 'Active', priority: 'Low',
      maintText: 'Due in 20 days', maintClass: 'muted', payment: { status: 'Paid' },
      brand: 'Epson', model: 'EB-2250U', serial: 'EP-2023-56021', purchaseDate: '2023-11-01', purchaseCost: 78000, vendor: 'AV Solutions Pvt Ltd',
      installDate: '2023-11-06', installedBy: 'AV Support', installCost: 1800, installNotes: 'Ceiling-mounted projector in the training room.', warrantyExpiry: '2026-11-01',
      pin: { zone: 'Conference Room', x: 42, y: 12 } },
    { id: 'ast-1039', assetId: 'AST-1039', name: 'CCTV Camera', category: 'Security', building: 'B', floor: 'Floor 2', area: 'Corridor', assignedTo: 'Security Team', status: 'Active', priority: 'Medium',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Hikvision', model: 'DS-2CD2143', serial: 'HK-2024-78433', purchaseDate: '2024-02-14', purchaseCost: 12500, vendor: 'SecureView Systems',
      installDate: '2024-02-20', installedBy: 'Security Team', installCost: 800, installNotes: 'Mounted at the Tower B second-floor corridor junction.', warrantyExpiry: '2026-02-14',
      pin: { zone: 'Open Workspace A', x: 64, y: 88 } },
    { id: 'ast-1040', assetId: 'AST-1040', name: 'Water Pump', category: 'Mechanical', building: 'A', floor: 'Basement', area: 'Pump Room', assignedTo: 'Suresh Patel', status: 'Active', priority: 'Medium',
      maintText: 'Service Due', maintClass: 'warning', payment: { status: 'Pending', amount: 6500 },
      brand: 'Kirloskar', model: 'Chotu 0.5HP', serial: 'KL-2022-40091', purchaseDate: '2022-09-20', purchaseCost: 24000, vendor: 'AquaFlow Engineering',
      installDate: '2022-09-26', installedBy: 'AquaFlow Engineering', installCost: 1200, installNotes: 'Booster pump for basement water supply; seal check due.', warrantyExpiry: '2025-09-20',
      pin: { zone: 'Server Room', x: 94, y: 60 } },
    { id: 'ast-1041', assetId: 'AST-1041', name: 'Laptop — Finance Dept', category: 'IT Equipment', building: 'A', floor: 'Floor 4', area: 'Room 410', assignedTo: 'Rahul Kumar', status: 'Active', priority: 'Low',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Dell', model: 'Latitude 5420', serial: 'DL-2024-5522', purchaseDate: '2024-11-02', purchaseCost: 68000, vendor: 'Dell Technologies India',
      installDate: '2024-11-10', installedBy: 'IT Support', installCost: 500, installNotes: 'Assigned to the Finance department, standard desk setup.', warrantyExpiry: '2027-11-02',
      pin: { zone: 'Open Workspace A', x: 70, y: 20 } },
    { id: 'ast-1042', assetId: 'AST-1042', name: 'Smoke Detector Panel', category: 'Safety', building: 'C', floor: 'Floor 5', area: 'Corridor', assignedTo: 'EHS Marshal', status: 'Pending', priority: 'Critical',
      maintText: 'Overdue', maintClass: 'danger', payment: { status: 'Paid' },
      brand: 'Honeywell', model: 'FS90 Panel', serial: 'HW-2021-20087', purchaseDate: '2021-12-01', purchaseCost: 65000, vendor: 'Honeywell Fire Systems',
      installDate: '2021-12-10', installedBy: 'EHS Marshal', installCost: 2500, installNotes: 'Central fire alarm panel; annual inspection overdue.', warrantyExpiry: '2025-12-01',
      pin: { zone: 'Server Room', x: 88, y: 65 } },
    { id: 'ast-1043', assetId: 'AST-1043', name: 'Reception Desk', category: 'Furniture', building: 'A', floor: 'Floor 1', area: 'Lobby', assignedTo: 'Facilities Team', status: 'Active', priority: 'Low',
      maintText: 'Up to date', maintClass: 'success', payment: { status: 'Paid' },
      brand: 'Godrej Interio', model: 'Custom Reception Unit', serial: 'GI-2023-10044', purchaseDate: '2023-03-15', purchaseCost: 95000, vendor: 'Godrej Interio',
      installDate: '2023-03-22', installedBy: 'Facilities Team', installCost: 3000, installNotes: 'Custom-built reception desk with storage.', warrantyExpiry: '2026-03-15',
      pin: { zone: 'Main Lobby', x: 14, y: 15 } }
  ];

  /* ---- Dropdown option pools ---------------------------------------------- */
  const BUILDING_OPTIONS = [
    { value: 'A', label: 'Building A' },
    { value: 'B', label: 'Building B' },
    { value: 'C', label: 'Building C' }
  ];
  const FLOOR_OPTIONS = ['Ground Floor', 'Floor 1', 'Floor 2', 'Floor 3', 'Floor 4', 'Floor 5', 'Floor 6', 'Basement', 'All floors'];
  const AREA_OPTIONS = ['Lobby', 'Room 301', 'Room 402', 'Room 410', 'Board Room', 'Cafeteria', 'Corridor', 'Open Workspace', 'IT Room', 'Server Room', 'Pump Room', 'Training Room', 'Core Lift Shaft'];
  const ASSET_TYPE_OPTIONS = ['Laptop', 'Desktop', 'CCTV Camera', 'Access Control Door', 'Air Conditioner', 'HVAC Unit', 'Conference Room Display', 'Projector', 'Water Purifier', 'Fire Extinguisher', 'Smoke Detector Panel', 'Office Chair', 'Reception Desk', 'UPS Battery Bank', 'Network Switch', 'Elevator Motor', 'Water Pump', 'Generator'];
  const CATEGORY_OPTIONS = ['IT Equipment', 'Security', 'HVAC', 'AV Media', 'Appliance', 'Safety', 'Furniture', 'Power', 'Networking', 'Mechanical'];
  const STATUS_OPTIONS = ['Active', 'Maintenance', 'Pending', 'Inactive'];
  const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];
  const VENDOR_OPTIONS = ['Dell Technologies India', 'SecureView Systems', 'CoolTech HVAC Services', 'AV Solutions Pvt Ltd', 'Kent RO Systems', 'Ceasefire Industries', 'Godrej Interio', 'PowerSafe Systems', 'NetGear Solutions', 'Otis Elevators India', 'AquaFlow Engineering', 'Honeywell Fire Systems'];
  const INSTALLER_OPTIONS = ['IT Support', 'Security Team', 'CoolTech HVAC Services', 'AV Support', 'Pantry Staff', 'EHS Marshal', 'Facilities Team', 'PowerSafe Systems', 'Otis Elevators India', 'AquaFlow Engineering'];

  /* ---- helpers ------------------------------------------------------------- */
  function byId(id) { return ASSETS.find(a => a.id === id); }
  function fmtDate(iso) { if (!iso) return '—'; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function daysUntil(iso) { if (!iso) return Infinity; const d = new Date(iso + 'T00:00:00'); return Math.round((d - TODAY) / 86400000); }
  function fmtCurrency(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  function fmtLarge(n) {
    n = Number(n || 0);
    if (n >= 1e7) return '₹' + (n / 1e7).toFixed(n % 1e7 === 0 ? 0 : 1) + ' Cr';
    if (n >= 1e5) return '₹' + (n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 1) + ' L';
    return fmtCurrency(n);
  }
  function buildingLabel(b) { const opt = BUILDING_OPTIONS.find(o => o.value === b); return opt ? opt.label : b; }
  function locLabel(a) { return `${a.floor} · ${a.area}`; }

  function statusBadgeClass(status) {
    const map = { Active: 'room-badge--available', Maintenance: 'room-badge--maintenance', Pending: 'room-badge--reserved', Inactive: 'room-badge--blocked' };
    return map[status] || 'room-badge--allocated';
  }
  function statusBadge(status) { return `<span class="room-badge ${statusBadgeClass(status)}">${status}</span>`; }
  function maintStatusHtml(a) { return `<span class="maint-status maint-status--${a.maintClass}">${a.maintText}</span>`; }
  function paymentHtml(a) {
    if (a.payment.status === 'Paid') return `<span class="payment-cell__status" style="color:var(--color-success);font-weight:600;">Paid</span>`;
    return `<div class="payment-cell"><span class="payment-cell__amount">${fmtCurrency(a.payment.amount)}</span><span class="payment-cell__status" style="color:var(--color-warning);">Pending</span></div>`;
  }

  function computeStats() {
    const total = ASSETS.length;
    const categories = new Set(ASSETS.map(a => a.category));
    const active = ASSETS.filter(a => a.status === 'Active');
    const underService = ASSETS.filter(a => a.status === 'Maintenance');
    const underServiceAttention = underService.filter(a => a.priority === 'High' || a.priority === 'Critical');
    const warrantyExpiring = ASSETS.filter(a => { const d = daysUntil(a.warrantyExpiry); return d >= 0 && d <= 30; });
    const assetValue = ASSETS.reduce((s, a) => s + a.purchaseCost, 0);
    const pending = ASSETS.filter(a => a.payment.status === 'Pending');
    const pendingAmount = pending.reduce((s, a) => s + (a.payment.amount || 0), 0);
    return {
      total, categoriesCount: categories.size,
      active: active.length, activePct: Math.round((active.length / total) * 100),
      underService: underService.length, underServiceAttention: underServiceAttention.length,
      warrantyExpiring: warrantyExpiring.length,
      assetValue, pendingAmount, pendingCount: pending.length
    };
  }

  const FA = {
    ASSETS, ZONES, BUILDING_OPTIONS, FLOOR_OPTIONS, AREA_OPTIONS, ASSET_TYPE_OPTIONS, CATEGORY_OPTIONS,
    STATUS_OPTIONS, PRIORITY_OPTIONS, VENDOR_OPTIONS, INSTALLER_OPTIONS,
    byId, fmtDate, daysUntil, fmtCurrency, fmtLarge, buildingLabel, locLabel,
    statusBadgeClass, statusBadge, maintStatusHtml, paymentHtml, computeStats, zoneAt, latLngFromPct
  };

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* =========================================================================
     OVERVIEW PAGE (#asset-app)
  ========================================================================= */
  if (document.getElementById('asset-app')) {
    function applyUpdateFromQuery() {
      const params = new URLSearchParams(location.search);
      const payload = params.get('newAssetData');
      if (payload) {
        try {
          const newAsset = JSON.parse(decodeURIComponent(payload));
          ASSETS.unshift(newAsset);
          Facilio.toast.success(
            newAsset.status === 'Pending' && newAsset.maintClass === 'muted' ? 'Draft saved' : 'Asset added',
            `${newAsset.name} (${newAsset.assetId}) has been added to the inventory.`
          );
        } catch (err) { /* malformed payload — ignore silently */ }
        const url = new URL(location.href);
        url.searchParams.delete('newAssetData');
        history.replaceState({}, '', url);
      }
    }

    function renderStats() {
      const s = computeStats();
      $('#stat-total').textContent = s.total;
      $('#stat-total-foot').textContent = `Across ${s.categoriesCount} categories`;
      $('#stat-active').textContent = s.active;
      $('#stat-active-foot').textContent = `${s.activePct}% of total →`;
      $('#stat-service').textContent = s.underService;
      $('#stat-service-foot').textContent = `${s.underServiceAttention} require attention →`;
      $('#stat-warranty').textContent = s.warrantyExpiring;
      $('#stat-value').textContent = fmtLarge(s.assetValue);
      $('#stat-pending').textContent = fmtLarge(s.pendingAmount);
      $('#stat-pending-foot').textContent = `${s.pendingCount} assets pending →`;
    }

    /* ---- Inventory table view ------------------------------------------ */
    const MAINT = { due: 'muted', service: 'warning', overdue: 'danger', uptodate: 'success' };
    const warrantyState = (a) => { const d = daysUntil(a.warrantyExpiry); return d < 0 ? 'expired' : d <= 30 ? 'exp30' : 'valid'; };
    const refresh = () => { renderStats(); invTV.render(); if (purTV) purTV.render(); };
    const focus = (on) => $('#asset-app').classList.toggle('is-tv-focus', on);

    const invTV = Facilio.tableView({
      mount: $('#asset-tv'), title: 'Assets', noun: 'assets', pageSize: 10, expandable: true,
      data: () => ASSETS, search: ['name', 'assetId', 'category', 'assignedTo', 'area'], searchPlaceholder: 'Search assets…',
      exportName: 'asset-inventory', empty: 'No assets yet. Add your first asset.',
      columns: [
        { label: 'ASSET', strong: true, render: a => `<span class="as-name"><svg class="icon"><use href="#i-box"></use></svg>${a.name}</span>`, exportValue: a => a.name },
        { label: 'ASSET ID', key: 'assetId' },
        { label: 'CATEGORY', key: 'category' },
        { label: 'LOCATION', render: a => locLabel(a), exportValue: a => locLabel(a) },
        { label: 'ASSIGNED TO', key: 'assignedTo' },
        { label: 'MAINTENANCE', render: a => maintStatusHtml(a), exportValue: a => a.maintText },
        { label: 'PAYMENT', render: a => paymentHtml(a), exportValue: a => a.payment.status === 'Paid' ? 'Paid' : fmtCurrency(a.payment.amount) + ' Pending' },
        { label: 'STATUS', render: a => statusBadge(a.status), exportValue: a => a.status }
      ],
      filters: [
        { key: 'floor', label: 'All floors', options: FLOOR_OPTIONS.filter(f => ASSETS.some(a => a.floor === f)) },
        { key: 'category', label: 'All categories', options: CATEGORY_OPTIONS },
        { key: 'status', label: 'All status', options: STATUS_OPTIONS },
        { key: 'maint', label: 'All maintenance', options: [{ value: 'due', label: 'Due soon' }, { value: 'service', label: 'Service due' }, { value: 'overdue', label: 'Overdue / in repair' }, { value: 'uptodate', label: 'Up to date' }], match: (a, v) => a.maintClass === MAINT[v] },
        { key: 'payment', label: 'All payments', options: ['Paid', 'Pending'], match: (a, v) => a.payment.status === v },
        { key: 'warranty', label: 'Warranty', hidden: true, clearable: true, options: ['exp30', 'expired', 'valid'], match: (a, v) => warrantyState(a) === v },
        { key: 'value', label: 'Value', hidden: true, clearable: true, options: ['high', 'low'], match: (a, v) => (a.purchaseCost >= 50000) === (v === 'high') }
      ],
      action: {
        label: a => a.payment.status === 'Pending' ? 'Pay vendor' : (a.maintClass === 'danger' || a.maintClass === 'warning') ? 'Schedule' : 'View',
        onClick: (a) => {
          if (a.payment.status === 'Pending') {
            Facilio.confirm({ title: `Pay ${fmtCurrency(a.payment.amount)} to ${a.vendor}?`, message: `Marks the pending payment for ${a.name} (${a.assetId}) as paid.`, confirmLabel: 'Record payment',
              onConfirm: () => { a.payment = { status: 'Paid' }; refresh(); Facilio.toast.success('Payment recorded', `${a.name} is fully paid.`); } });
            return;
          }
          if (a.maintClass === 'danger' || a.maintClass === 'warning') {
            a.maintText = 'Scheduled · 3 days'; a.maintClass = 'muted'; refresh();
            Facilio.toast.success('Service scheduled', `${a.name} service booked with ${a.installedBy} in 3 days.`); return;
          }
          openViewModal(a.id);
        }
      },
      menu: (a) => {
        const items = [
          { label: 'View details', run: (r) => openViewModal(r.id) },
          { label: 'Edit asset', run: () => { window.location.href = 'asset-create.html'; } },
          { label: 'Raise maintenance', run: (r) => { window.location.href = 'maintenance-create.html?asset=' + r.assetId; } },
          { label: 'Reassign', run: (r) => Facilio.toast.info('Reassign', `Choose a new owner for ${r.name} — currently ${r.assignedTo}.`) }
        ];
        if (a.status === 'Maintenance') items.push({ label: 'Mark as active', run: (r) => { r.status = 'Active'; r.maintText = 'Up to date'; r.maintClass = 'success'; refresh(); Facilio.toast.success('Back in service', `${r.name} is active again.`); } });
        else items.push({ label: 'Mark under maintenance', run: (r) => { r.status = 'Maintenance'; r.maintText = 'Maintenance'; r.maintClass = 'danger'; refresh(); Facilio.toast.warning('Under maintenance', `${r.name} moved to maintenance.`); } });
        items.push('-');
        items.push({ label: 'Archive asset', danger: true, run: (r) => Facilio.confirm({ title: `Archive ${r.name}?`, message: `${r.assetId} will be removed from the active inventory.`, variant: 'danger', confirmLabel: 'Archive',
          onConfirm: () => { const i = ASSETS.indexOf(r); if (i > -1) ASSETS.splice(i, 1); refresh(); Facilio.toast.success('Archived', `${r.name} moved to archive.`); } }) });
        return items;
      },
      onExpand: focus
    });

    Facilio.kpiFilter({
      pro: true, cards: '#asset-app [data-kpi]', tv: invTV,
      keys: ['floor', 'category', 'status', 'maint', 'payment', 'warranty', 'value'],
      map: { total: {}, active: { status: 'Active' }, service: { status: 'Maintenance' }, warranty: { warranty: 'exp30' }, value: { value: 'high' }, pending: { payment: 'Pending' } },
      labels: { active: 'Showing active assets', service: 'Showing assets under service', warranty: 'Showing warranties expiring in 30 days', value: 'Showing high-value assets (₹50,000+)', pending: 'Showing assets with payment pending' }
    });
    $$('#asset-app [data-kpi]').forEach(c => c.addEventListener('click', () => {
      const inv = $('[data-tab-btn="inventory"]'); if (!inv.classList.contains('is-active')) inv.click();
    }, true));

    /* ---- Purchase table view ------------------------------------------- */
    let purTV = null;
    function renderPurchaseTab() {
      if (purTV) { purTV.render(); return; }
      const years = Array.from(new Set(ASSETS.map(a => a.purchaseDate.slice(0, 4)))).sort().reverse();
      purTV = Facilio.tableView({
        mount: $('#purchase-tv'), title: 'Purchase & Installation Cost Breakdown', noun: 'purchases', pageSize: 10, expandable: true,
        data: () => ASSETS.slice().sort((a, b) => new Date(b.purchaseDate) - new Date(a.purchaseDate)),
        search: ['name', 'assetId', 'vendor'], searchPlaceholder: 'Search asset or vendor…', exportName: 'asset-purchases',
        columns: [
          { label: 'ASSET', strong: true, key: 'name' },
          { label: 'ASSET ID', key: 'assetId' },
          { label: 'VENDOR', key: 'vendor' },
          { label: 'PURCHASE DATE', render: a => fmtDate(a.purchaseDate), exportValue: a => a.purchaseDate },
          { label: 'PURCHASE COST', render: a => `<span class="as-num">${fmtCurrency(a.purchaseCost)}</span>`, exportValue: a => a.purchaseCost },
          { label: 'INSTALL COST', render: a => `<span class="as-num">${fmtCurrency(a.installCost)}</span>`, exportValue: a => a.installCost },
          { label: 'TOTAL', render: a => `<strong>${fmtCurrency(a.purchaseCost + a.installCost)}</strong>`, exportValue: a => a.purchaseCost + a.installCost }
        ],
        filters: [
          { key: 'vendor', label: 'All vendors', options: VENDOR_OPTIONS.filter(v => ASSETS.some(a => a.vendor === v)) },
          { key: 'category', label: 'All categories', options: CATEGORY_OPTIONS },
          { key: 'year', label: 'Any year', options: years, match: (a, v) => a.purchaseDate.slice(0, 4) === v },
          { key: 'cost', label: 'Any cost', options: [{ value: 'lt25', label: 'Under ₹25,000' }, { value: '25to1l', label: '₹25,000 – ₹1L' }, { value: 'gt1l', label: 'Above ₹1L' }],
            match: (a, v) => { const t = a.purchaseCost + a.installCost; return v === 'lt25' ? t < 25000 : v === 'gt1l' ? t > 100000 : t >= 25000 && t <= 100000; } }
        ],
        action: { label: () => 'View invoice', onClick: (a) => Facilio.toast.info('Invoice', `${a.vendor} · ${fmtCurrency(a.purchaseCost + a.installCost)} · ${fmtDate(a.purchaseDate)}`) },
        menu: () => [
          { label: 'View asset', run: (r) => openViewModal(r.id) },
          { label: 'Download invoice', run: (r) => Facilio.toast.success('Downloaded', `Invoice for ${r.name} (${r.assetId}) saved.`) },
          { label: 'Contact vendor', run: (r) => Facilio.toast.info('Vendor', `Opening a message to ${r.vendor}.`) }
        ],
        onExpand: focus
      });
    }

    /* ---- View-detail modal (no dedicated Figma detail page — light modal) */
    function openViewModal(id) {
      const a = byId(id);
      if (!a) return;
      const idx = ASSETS.indexOf(a);
      const lastUpdated = a.lastUpdated || `2026-09-${String(8 + (idx % 12)).padStart(2, '0')}`;
      const row = (k, v) => `<div class="info-row"><span class="info-row__label">${k}</span><span class="info-row__value">${v}</span></div>`;
      $('#view-modal-body').innerHTML = `
        <div class="asset-view-modal__head">
          <h2>${a.name}</h2>
          ${statusBadge(a.status)}
        </div>
        <p class="asset-view-modal__sub">${a.assetId} · ${a.category}</p>
        <div class="info-row-list">
          ${row('Asset ID', a.assetId)}
          ${row('Type', a.name)}
          ${row('Status', statusBadge(a.status))}
          ${row('Location', `${buildingLabel(a.building)} · ${a.area}`)}
          ${row('Floor', a.floor)}
          ${row('Room / Area', a.area)}
          ${row('Installation Date', fmtDate(a.installDate))}
          ${row('Last Updated', fmtDate(lastUpdated))}
        </div>
        <div class="av-notes"><span>Notes</span><p>${a.installNotes || 'No notes added yet.'}</p></div>
        <div class="info-row-list av-more" id="av-more" hidden>
          ${row('Assigned To', a.assignedTo)}
          ${row('Brand / Model', `${a.brand} ${a.model}`)}
          ${row('Serial Number', a.serial)}
          ${row('Purchase Date', fmtDate(a.purchaseDate))}
          ${row('Purchase Cost', fmtCurrency(a.purchaseCost))}
          ${row('Vendor', a.vendor)}
          ${row('Warranty Until', fmtDate(a.warrantyExpiry))}
          ${row('Maintenance', maintStatusHtml(a))}
          ${row('Payment', paymentHtml(a))}
          ${row('Pinned Location', a.pin ? `${a.pin.zone} (${a.pin.x}%, ${a.pin.y}%)` : '— not pinned —')}
        </div>
        <button type="button" class="av-toggle" id="av-toggle" aria-expanded="false" aria-controls="av-more">Show all details <svg class="icon" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`;
      $('#av-toggle').addEventListener('click', () => {
        const more = $('#av-more'); const on = more.hidden;
        more.hidden = !on; $('#av-toggle').setAttribute('aria-expanded', String(on));
        $('#av-toggle').firstChild.textContent = on ? 'Show fewer details ' : 'Show all details ';
      });
      $('#view-modal-edit').onclick = () => { window.location.href = 'asset-create.html?edit=' + a.assetId; };
      $('#view-modal-delete').onclick = () => {
        $('#view-modal-overlay').classList.remove('is-open');
        Facilio.confirm({ title: `Delete ${a.name}?`, message: `${a.assetId} will be removed from the inventory. This can’t be undone.`, variant: 'danger', confirmLabel: 'Delete',
          onConfirm: () => { const i = ASSETS.indexOf(a); if (i > -1) ASSETS.splice(i, 1); refresh(); Facilio.toast.success('Asset deleted', `${a.name} (${a.assetId}) removed.`); } });
      };
      $('#view-modal-overlay').classList.add('is-open');
    }
    $('#close-view-modal').addEventListener('click', () => $('#view-modal-overlay').classList.remove('is-open'));
    $('#view-modal-overlay').addEventListener('click', (e) => { if (e.target.id === 'view-modal-overlay') $('#view-modal-overlay').classList.remove('is-open'); });

    /* ---- Tab switching (Inventory / Purchase / Summarize) ----------------- */
    $$('[data-tab-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-tab-btn]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        $$('[data-tab-panel]').forEach(p => { p.style.display = p.dataset.tabPanel === btn.dataset.tabBtn ? 'block' : 'none'; });
        if (invTV.el.classList.contains('is-expanded')) invTV.collapse();
        if (purTV && purTV.el.classList.contains('is-expanded')) purTV.collapse();
        if (btn.dataset.tabBtn === 'purchase') renderPurchaseTab();
        Facilio.motion.swap($(`[data-tab-panel="${btn.dataset.tabBtn}"]`));
      });
    });
    $('#header-summarize').addEventListener('click', () => {
      const s = computeStats();
      Facilio.toast.info('AI Summary', `${s.total} assets tracked · ${s.active} active (${s.activePct}%) · ${s.underService} under service · ${fmtLarge(s.assetValue)} total value.`);
    });

    applyUpdateFromQuery();
    renderStats();
    invTV.render();
    { const v = new URLSearchParams(location.search).get('view'); if (v && byId(v)) { setTimeout(() => openViewModal(v), 350); const u = new URL(location.href); u.searchParams.delete('view'); history.replaceState({}, '', u); } }
    Facilio.motion.init($('#asset-app'));
  }

  /* =========================================================================
     CREATE ASSET PAGE (#asset-create-app)
  ========================================================================= */
  if (document.getElementById('asset-create-app')) {
    const form = {
      assetType: '', name: '', assetTag: '', status: 'Active', priority: 'Medium',
      brand: '', model: '', serial: '', category: '', purchaseDate: '', purchaseCost: '', vendor: '',
      building: 'A', floor: 'Ground Floor', area: '',
      installDate: '', installedBy: '', installCost: '', installNotes: '',
      pin: null /* { zone, x, y, lat, lng } once placed */
    };

    function populateDropdowns() {
      $('#f-asset-type').innerHTML = '<option value="">Select asset type</option>' + ASSET_TYPE_OPTIONS.map(t => `<option value="${t}">${t}</option>`).join('');
      $('#f-status').innerHTML = STATUS_OPTIONS.map(s => `<option value="${s}" ${s === form.status ? 'selected' : ''}>${s}</option>`).join('');
      $('#f-priority').innerHTML = PRIORITY_OPTIONS.map(p => `<option value="${p}" ${p === form.priority ? 'selected' : ''}>${p}</option>`).join('');
      $('#f-category').innerHTML = '<option value="">Select category</option>' + CATEGORY_OPTIONS.map(c => `<option value="${c}">${c}</option>`).join('');
      $('#f-vendor').innerHTML = '<option value="">Select vendor / supplier</option>' + VENDOR_OPTIONS.map(v => `<option value="${v}">${v}</option>`).join('');
      $('#f-building').innerHTML = BUILDING_OPTIONS.map(b => `<option value="${b.value}" ${b.value === form.building ? 'selected' : ''}>${b.label}</option>`).join('');
      $('#f-floor').innerHTML = FLOOR_OPTIONS.map(f => `<option value="${f}" ${f === form.floor ? 'selected' : ''}>${f}</option>`).join('');
      $('#f-area').innerHTML = '<option value="">Select room / area</option>' + AREA_OPTIONS.map(a => `<option value="${a}">${a}</option>`).join('');
      $('#f-installed-by').innerHTML = '<option value="">Select installer</option>' + INSTALLER_OPTIONS.map(i => `<option value="${i}">${i}</option>`).join('');
    }

    function updateProgress() {
      const fields = [form.assetType, form.name, form.assetTag, form.brand, form.model, form.category, form.purchaseDate, form.building];
      const done = fields.filter(v => v !== '' && v != null).length;
      $('#form-progress-text').textContent = `${done} of 8 completed`;
    }

    function refreshPinLinkLabel() {
      const link = $('#pin-location-link');
      if (form.pin) {
        link.innerHTML = `<svg class="icon" style="width:12px;height:12px;color:var(--color-success);"><use href="#i-check"></use></svg> Location pinned — ${form.pin.zone}`;
      } else {
        link.textContent = 'Add asset and pin asset location';
      }
    }

    populateDropdowns();
    updateProgress();
    refreshPinLinkLabel();

    $('#f-asset-type').addEventListener('change', (e) => { form.assetType = e.target.value; if (!form.name) { $('#f-name').value = e.target.value; form.name = e.target.value; } updateProgress(); });
    $('#f-name').addEventListener('input', (e) => { form.name = e.target.value; updateProgress(); });
    $('#f-asset-tag').addEventListener('input', (e) => { form.assetTag = e.target.value; updateProgress(); });
    $('#f-status').addEventListener('change', (e) => { form.status = e.target.value; });
    $('#f-priority').addEventListener('change', (e) => { form.priority = e.target.value; });
    $('#f-brand').addEventListener('input', (e) => { form.brand = e.target.value; updateProgress(); });
    $('#f-model').addEventListener('input', (e) => { form.model = e.target.value; updateProgress(); });
    $('#f-serial').addEventListener('input', (e) => { form.serial = e.target.value; });
    $('#f-category').addEventListener('change', (e) => { form.category = e.target.value; updateProgress(); });
    $('#f-purchase-date').addEventListener('input', (e) => { form.purchaseDate = e.target.value; updateProgress(); });
    $('#f-purchase-cost').addEventListener('input', (e) => { form.purchaseCost = e.target.value; });
    $('#f-vendor').addEventListener('change', (e) => { form.vendor = e.target.value; });
    $('#f-building').addEventListener('change', (e) => { form.building = e.target.value; updateProgress(); });
    $('#f-floor').addEventListener('change', (e) => { form.floor = e.target.value; });
    $('#f-area').addEventListener('change', (e) => { form.area = e.target.value; });
    $('#f-install-date').addEventListener('input', (e) => { form.installDate = e.target.value; });
    $('#f-installed-by').addEventListener('change', (e) => { form.installedBy = e.target.value; });
    $('#f-install-cost').addEventListener('input', (e) => { form.installCost = e.target.value; });
    $('#f-install-notes').addEventListener('input', (e) => { form.installNotes = e.target.value; });

    /* =====================================================================
       Pin Location modal — fully functional click-to-place + drag-to-move,
       matching the Figma "Add Asset (Pin Location)" interaction.
    ===================================================================== */
    const pinState = { x: null, y: null, confirmed: false, dragging: false, enabled: false };
    const canvas = $('#floor-plan-canvas');
    const pinLayer = $('#floor-plan-pins');
    const PIN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h13l3 3-3 3H3Z"/><path d="M7 13v4H4M16 10h.01"/></svg>';
    const idPrefix = (t) => { const w = (t || 'Asset').split(/\s+/); return (w[0].length <= 5 && /^[A-Z]+$/.test(w[0]) ? w[0] : w.map(x => x[0]).join('')).toUpperCase().slice(0, 5); };
    const zoneCode = (z) => z.split(/\s+/).map(x => x[0]).join('').toUpperCase().slice(0, 2);
    const displayName = () => `${idPrefix(form.assetType)} – ${form.name || form.assetType || 'New Asset'}`;

    function ensureAssetId() {
      if (!form.assetTag) {
        const pre = idPrefix(form.assetType);
        const n = ASSETS.filter(x => (x.assetId || '').startsWith(pre + '-')).length + 1;
        form.assetTag = `${pre}-${String(n).padStart(3, '0')}`;
        const tag = $('#f-asset-tag'); if (tag) tag.value = form.assetTag;
      }
      $('#pm-id').value = form.assetTag;
    }

    function buildZones() {
      canvas.querySelectorAll('.floor-plan__zone, .floor-plan__dot').forEach(z => z.remove());
      ZONES.forEach(z => {
        const div = document.createElement('div');
        div.className = 'floor-plan__zone';
        div.dataset.zoneName = z.name;
        div.style.left = z.left + '%'; div.style.top = z.top + '%'; div.style.width = z.width + '%'; div.style.height = z.height + '%';
        div.innerHTML = `<span class="floor-plan__zone-label">${z.name}</span>`;
        canvas.insertBefore(div, pinLayer);
      });
      [{ x: 14, y: 30 }, { x: 18, y: 70 }].forEach(pt => {
        const dot = document.createElement('div');
        dot.className = 'floor-plan__dot';
        dot.style.left = pt.x + '%'; dot.style.top = pt.y + '%';
        canvas.insertBefore(dot, pinLayer);
      });
    }
    function highlightZone(name) { $$('.floor-plan__zone', canvas).forEach(z => z.classList.toggle('is-current', z.dataset.zoneName === name)); }

    function setMode() {
      const m = $('#pin-modal');
      m.classList.toggle('is-confirmed', pinState.confirmed);
      $('#pin-modal-head-title').textContent = pinState.confirmed ? 'Asset added' : 'Add asset';
      ['pm-type', 'pm-name', 'pm-brand', 'pm-serial', 'pm-status', 'pm-floor'].forEach(id => { $('#' + id).disabled = pinState.confirmed; });
      canvas.classList.toggle('is-locked', !pinState.enabled && !pinState.confirmed);
      $('#pm-pin-btn').classList.toggle('is-on', pinState.enabled && !pinState.confirmed);
      $('#pm-pin-btn span').textContent = pinState.confirmed ? 'Move pin' : (pinState.enabled ? 'Placing…' : 'Pin Location');
      $('#pm-hint').textContent = pinState.confirmed ? 'Location confirmed. Use Move to reposition the pin.' : (pinState.enabled ? 'Click anywhere on the floor plan to set the asset location, then drag the pin to adjust.' : 'Click “Pin Location”, then click anywhere on the floor plan to set the asset location.');
    }

    function cardPos(w, h) {
      const cw = canvas.clientWidth, ch = canvas.clientHeight, m = 18;
      const px = (pinState.x / 100) * cw, py = (pinState.y / 100) * ch;
      const left = (px + m + w <= cw) ? px + m : Math.max(8, px - m - w);
      const top = Math.min(Math.max(py - 20, 8), Math.max(8, ch - h - 8));
      return { left, top };
    }

    function renderPin(opts) {
      opts = opts || {};
      pinLayer.innerHTML = '';
      if (pinState.x == null) { highlightZone(null); return; }
      const zone = zoneAt(pinState.x, pinState.y);
      highlightZone(zone.name);
      const { lat, lng } = latLngFromPct(pinState.x, pinState.y);

      const pinEl = document.createElement('div');
      pinEl.className = 'floor-plan__pin pm-pin' + (opts.drop ? ' anim-drop' : '');
      pinEl.style.left = pinState.x + '%'; pinEl.style.top = pinState.y + '%';
      pinEl.innerHTML = PIN_ICON;
      pinEl.title = pinState.confirmed ? '' : 'Drag to adjust';
      pinLayer.appendChild(pinEl);

      const label = document.createElement('div');
      label.className = 'pm-pin-label';
      label.style.left = pinState.x + '%'; label.style.top = pinState.y + '%';
      label.textContent = pinState.confirmed ? `${idPrefix(form.assetType)}-${zoneCode(zone.name)}-01` : idPrefix(form.assetType);
      pinLayer.appendChild(label);

      if (!pinState.confirmed) {
        const pos = cardPos(176, 150);
        const popup = document.createElement('div');
        popup.className = 'pm-pop anim-pop-in';
        popup.style.left = pos.left + 'px'; popup.style.top = pos.top + 'px';
        popup.innerHTML = `
          <p class="pm-pop__title"><i></i> Location Selected</p>
          <div class="pm-pop__rows"><span>Floor:</span><b>${form.floor}</b><span>Area:</span><b>${zone.name}</b></div>
          <div class="pm-pop__rows"><span>Latitude:</span><b>${lat}</b><span>Longitude:</span><b>${lng}</b></div>
          <p class="pm-pop__hint">Drag the pin to adjust position</p>
          <div class="pm-pop__actions"><button type="button" class="pm-pop__btn" id="pin-change-btn">Change</button><button type="button" class="pm-pop__btn pm-pop__btn--primary" id="pin-confirm-btn">Confirm</button></div>`;
        pinLayer.appendChild(popup);
        $('#pin-change-btn', popup).addEventListener('click', () => { pinState.x = null; pinState.y = null; renderPin(); });
        $('#pin-confirm-btn', popup).addEventListener('click', () => {
          pinState.confirmed = true; pinState.enabled = false;
          form.pin = { zone: zone.name, x: Math.round(pinState.x), y: Math.round(pinState.y), lat, lng };
          if (!form.area) form.area = zone.name;
          setMode(); renderPin();
        });
      } else {
        const pos = cardPos(190, 150);
        const card = document.createElement('div');
        card.className = 'pm-done-card anim-pop-in';
        card.style.left = pos.left + 'px'; card.style.top = pos.top + 'px';
        card.innerHTML = `
          <div class="pm-done-card__head"><span class="pm-done-card__ico">${PIN_ICON}</span><div><strong>${displayName()}</strong><small>${form.assetTag}</small></div></div>
          <div class="pm-done-card__status"><span>Status</span><b><i></i>${form.status}</b></div>
          <p class="pm-done-card__loc">${form.floor} • ${zone.name}</p>
          <div class="pm-done-card__actions"><a href="#" id="pin-view-details">View Details</a><a href="#" id="pin-edit">Edit</a><a href="#" id="pin-move">Move</a></div>`;
        pinLayer.appendChild(card);
        $('#pin-view-details', card).addEventListener('click', (e) => { e.preventDefault(); showAddedCard(); });
        $('#pin-edit', card).addEventListener('click', (e) => { e.preventDefault(); pinState.confirmed = false; pinState.enabled = true; setMode(); renderPin(); $('#pm-name').focus(); });
        $('#pin-move', card).addEventListener('click', (e) => { e.preventDefault(); pinState.confirmed = false; pinState.enabled = true; setMode(); renderPin(); });
      }
    }

    function placePinAt(clientX, clientY, opts) {
      const rect = canvas.getBoundingClientRect();
      pinState.x = Math.min(97, Math.max(3, ((clientX - rect.left) / rect.width) * 100));
      pinState.y = Math.min(95, Math.max(5, ((clientY - rect.top) / rect.height) * 100));
      renderPin(opts);
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.pm-pop, .pm-done-card')) return;
      if (pinState.confirmed) return;
      if (!pinState.enabled) { $('#pm-pin-btn').classList.add('is-nudge'); setTimeout(() => $('#pm-pin-btn').classList.remove('is-nudge'), 600); return; }
      const hitPin = e.target.closest('.floor-plan__pin');
      if (hitPin) { pinState.dragging = true; hitPin.classList.add('is-dragging'); return; }
      placePinAt(e.clientX, e.clientY, { drop: pinState.x == null });
    });
    canvas.addEventListener('pointermove', (e) => { if (pinState.dragging) placePinAt(e.clientX, e.clientY); });
    const endDrag = () => { pinState.dragging = false; };
    window.addEventListener('pointerup', endDrag);

    /* ---- modal fields mirror the main form ---------------------------- */
    const opt = (list, cur) => list.map(o => `<option ${o === cur ? 'selected' : ''}>${o}</option>`).join('');
    function fillFields() {
      $('#pm-type').innerHTML = '<option value="">Select type</option>' + opt(ASSET_TYPE_OPTIONS, form.assetType);
      $('#pm-status').innerHTML = opt(STATUS_OPTIONS, form.status);
      $('#pm-floor').innerHTML = opt(FLOOR_OPTIONS, form.floor);
      $('#pm-name').value = form.name || '';
      $('#pm-brand').value = [form.brand, form.model].filter(Boolean).join(' ');
      $('#pm-serial').value = form.serial || '';
      ensureAssetId();
    }
    const sync = (id, key, mainId) => $('#' + id).addEventListener('input', (e) => {
      form[key] = e.target.value; const m = $('#' + mainId); if (m) m.value = e.target.value;
      if (key === 'assetType') { form.assetTag = ''; ensureAssetId(); }
      if (pinState.x != null) renderPin();
    });
    sync('pm-type', 'assetType', 'f-asset-type'); sync('pm-name', 'name', 'f-name'); sync('pm-serial', 'serial', 'f-serial');
    sync('pm-status', 'status', 'f-status'); sync('pm-floor', 'floor', 'f-floor');
    $('#pm-brand').addEventListener('input', (e) => { const [b, ...rest] = e.target.value.split(' '); form.brand = b || ''; form.model = rest.join(' '); if ($('#f-brand')) $('#f-brand').value = form.brand; if ($('#f-model')) $('#f-model').value = form.model; });

    $('#pm-pin-btn').addEventListener('click', () => {
      if (!form.assetType) { Facilio.toast.error('Asset type required', 'Choose an asset type before pinning its location.'); $('#pm-type').focus(); return; }
      if (pinState.confirmed) { pinState.confirmed = false; }
      pinState.enabled = true;
      if (pinState.x == null) {
        const z = ZONES.find(x => x.name === form.area) || ZONES[1];
        pinState.x = z.left + z.width * 0.3; pinState.y = z.top + z.height * 0.35;
        setMode(); renderPin({ drop: true });
      } else { setMode(); renderPin(); }
    });

    function openPinModal() {
      pinState.confirmed = !!form.pin; pinState.enabled = false;
      pinState.x = form.pin ? form.pin.x : null; pinState.y = form.pin ? form.pin.y : null;
      fillFields(); buildZones(); setMode(); renderPin();
      $('#pin-modal-overlay').classList.add('is-open');
    }
    function closePinModal() { $('#pin-modal-overlay').classList.remove('is-open'); }

    /* ---- Component / Confirmation Card ------------------------------- */
    function showAddedCard() {
      $('#aa-title').textContent = `${form.assetType || 'Asset'} Added ✓`;
      $('#aa-sub').textContent = displayName();
      $('#aa-id').textContent = form.assetTag;
      $('#aa-loc').textContent = `${form.floor} • ${form.pin ? form.pin.zone : '—'}`;
      $('#aa-status').textContent = form.status;
      closePinModal();
      $('#asset-added-overlay').classList.add('is-open');
    }

    $('#pin-location-link').addEventListener('click', (e) => { e.preventDefault(); openPinModal(); });
    $('#close-pin-modal').addEventListener('click', closePinModal);
    $('#pin-modal-overlay').addEventListener('click', (e) => { if (e.target.id === 'pin-modal-overlay') closePinModal(); });
    $('#pin-done-btn').addEventListener('click', () => {
      if (!form.assetType || !form.name) { Facilio.toast.error('Details missing', 'Add an asset type and name first.'); return; }
      if (pinState.x == null) { Facilio.toast.error('No location set', 'Click “Pin Location” and place the pin on the floor plan.'); return; }
      if (!pinState.confirmed) {
        const zone = zoneAt(pinState.x, pinState.y); const { lat, lng } = latLngFromPct(pinState.x, pinState.y);
        form.pin = { zone: zone.name, x: Math.round(pinState.x), y: Math.round(pinState.y), lat, lng };
      }
      refreshPinLinkLabel();
      showAddedCard();
    });
    $('#aa-done').addEventListener('click', () => { $('#asset-added-overlay').classList.remove('is-open'); saveAction('add'); });
    $('#aa-view').addEventListener('click', () => { $('#asset-added-overlay').classList.remove('is-open'); saveAction('add', { view: true }); });
    $('#asset-added-overlay').addEventListener('click', (e) => { if (e.target.id === 'asset-added-overlay') $('#asset-added-overlay').classList.remove('is-open'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePinModal(); $('#asset-added-overlay').classList.remove('is-open'); } });

    /* ---- Save draft / Add Asset: mutate + toast + button state + redirect */
    function saveAction(mode, extra) {
      if (!form.assetType) { Facilio.toast.error('Asset type required', 'Select an asset type before saving.'); return; }
      if (!form.name) { Facilio.toast.error('Asset name required', 'Enter a name for this asset.'); return; }
      const btn = mode === 'add' ? $('#add-asset-btn') : $('#save-draft-btn');
      const otherBtn = mode === 'add' ? $('#save-draft-btn') : $('#add-asset-btn');
      btn.disabled = true; otherBtn.disabled = true;
      btn.classList.add('is-saved');
      btn.innerHTML = mode === 'add'
        ? '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Added ✓'
        : '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Saved ✓';

      const newId = 'ast-new-' + Date.now();
      const category = form.category || CATEGORY_OPTIONS[0];
      const maintText = mode === 'add' ? 'Up to date' : 'Not yet scheduled';
      const maintClass = mode === 'add' ? 'success' : 'muted';
      const newAsset = {
        id: newId, assetId: form.assetTag || `AST-${1044 + Math.floor(Math.random() * 900)}`, name: form.name,
        category, building: form.building, floor: form.floor, area: form.area || (form.pin ? form.pin.zone : '—'),
        assignedTo: form.installedBy || '—', status: mode === 'add' ? form.status : 'Pending', priority: form.priority,
        maintText, maintClass, payment: { status: 'Pending', amount: Number(form.installCost || 0) },
        brand: form.brand || '—', model: form.model || '—', serial: form.serial || '—',
        purchaseDate: form.purchaseDate || null, purchaseCost: Number(form.purchaseCost || 0), vendor: form.vendor || '—',
        installDate: form.installDate || null, installedBy: form.installedBy || '—', installCost: Number(form.installCost || 0),
        installNotes: form.installNotes || '', warrantyExpiry: null,
        pin: form.pin || null
      };

      Facilio.toast.success(
        mode === 'add' ? 'Asset added' : 'Draft saved',
        mode === 'add' ? `${newAsset.name} (${newAsset.assetId}) has been added to inventory.` : `${newAsset.name} saved as draft.`
      );
      /* "real stage" handoff: the full new record travels to asset.html via
         the query string and is unshifted into its live dataset on load —
         a brand-new record (unlike editing an existing one) can't be
         reconciled by id lookup alone, so the whole object rides along. */
      const params = new URLSearchParams();
      params.set('newAssetData', encodeURIComponent(JSON.stringify(newAsset)));
      if (extra && extra.view) params.set('view', newAsset.id);
      setTimeout(() => { location.href = `asset.html?${params.toString()}`; }, 900);
    }
    $('#save-draft-btn').addEventListener('click', () => saveAction('draft'));
    $('#add-asset-btn').addEventListener('click', () => saveAction('add'));
    $('#cancel-create').addEventListener('click', () => { location.href = 'asset.html'; });
  }

  return FA;
})();
