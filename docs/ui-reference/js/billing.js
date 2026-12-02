/* ==========================================================================
   FACILIO — Billing module (10 · Finance - Billing)
   Powers: billing.html (#billing-app, incl. the Create Bill popup),
           billing-preview.html (#billing-preview-app),
           billing-insights.html (#billing-insights-app)
   ========================================================================== */
(function () {
  'use strict';
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  const STATUS_META = {
    draft:   { label: 'Draft',          badge: 'room-badge--allocated' },
    sent:    { label: 'Sent',           badge: 'room-badge--reserved' },
    due:     { label: 'Due',            badge: 'room-badge--maintenance' },
    overdue: { label: 'Overdue',        badge: 'room-badge--blocked' },
    partial: { label: 'Partially Paid', badge: 'room-badge--occupied' },
    paid:    { label: 'Paid',           badge: 'room-badge--available' }
  };
  const STATUS_ORDER = ['draft', 'sent', 'due', 'overdue', 'partial', 'paid'];

  function fmtCurrency(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function fmtLakh(n) { return '₹' + (n / 100000).toFixed(1) + 'L'; }
  function statusBadge(status) {
    const m = STATUS_META[status] || STATUS_META.draft;
    return `<span class="room-badge ${m.badge}">${m.label}</span>`;
  }

  /* ---- Seed data ----------------------------------------------------------
     23 bills across the 6 statuses. Every row carries a small, internally
     consistent item breakdown so both the table and Bill Preview can render
     real, live-computed totals rather than reproducing Figma's mismatched
     sample numbers. */
  const BILLS = [
    { id: 'bl-2091', tenant: 'ABC Technologies',        invoiceId: 'INV-2091', status: 'overdue', amount: 238450, period: 'Aug 2026', due: '2026-08-15', building: 'Skyline Tower', unit: 'Unit 1204', floor: '12th Floor' },
    { id: 'bl-2094', tenant: 'Kishore Enterprises',     invoiceId: 'INV-2094', status: 'due',     amount: 45000,  period: 'Aug 2026', due: '2026-08-28', building: 'Orion Business Park', unit: 'Unit 305', floor: '3rd Floor' },
    { id: 'bl-2088', tenant: 'Silverline Exports',      invoiceId: 'INV-2088', status: 'paid',    amount: 120000, period: 'Jul 2026', due: '2026-08-05', building: 'Skyline Tower', unit: 'Unit 802', floor: '8th Floor' },
    { id: 'bl-2097', tenant: 'Prime Capital Partners',  invoiceId: 'INV-2097', status: 'draft',   amount: 95000,  period: 'Sep 2026', due: '2026-09-10', building: 'Orion Business Park', unit: 'Unit 410', floor: '4th Floor' },
    { id: 'bl-2085', tenant: 'Coral Wave Media',        invoiceId: 'INV-2085', status: 'paid',    amount: 173999, period: 'Jul 2026', due: '2026-08-01', building: 'Skyline Tower', unit: 'Unit 604', floor: '6th Floor' },
    { id: 'bl-2098', tenant: 'Bright Finance',          invoiceId: 'INV-2098', status: 'sent',    amount: 88000,  period: 'Sep 2026', due: '2026-09-22', building: 'Orion Business Park', unit: 'Unit 210', floor: '2nd Floor' },
    { id: 'bl-2099', tenant: 'Crescendo Trading Co.',   invoiceId: 'INV-2099', status: 'sent',    amount: 215200, period: 'Aug 2026', due: '2026-08-31', building: 'Skyline Tower', unit: 'Unit 1204', floor: '12th Floor' },
    { id: 'bl-2100', tenant: 'Meridian Logistics',      invoiceId: 'INV-2100', status: 'due',     amount: 62000,  period: 'Sep 2026', due: '2026-09-25', building: 'Harbor Point Complex', unit: 'Unit 118', floor: '1st Floor' },
    { id: 'bl-2101', tenant: 'Oakridge Consulting',     invoiceId: 'INV-2101', status: 'due',     amount: 54500,  period: 'Sep 2026', due: '2026-09-24', building: 'Orion Business Park', unit: 'Unit 512', floor: '5th Floor' },
    { id: 'bl-2102', tenant: 'Sunrise Retail Group',    invoiceId: 'INV-2102', status: 'overdue', amount: 76200,  period: 'Aug 2026', due: '2026-08-20', building: 'Harbor Point Complex', unit: 'Unit 205', floor: '2nd Floor' },
    { id: 'bl-2103', tenant: 'Blue Horizon Realty',     invoiceId: 'INV-2103', status: 'overdue', amount: 31500,  period: 'Aug 2026', due: '2026-08-18', building: 'Skyline Tower', unit: 'Unit 909', floor: '9th Floor' },
    { id: 'bl-2104', tenant: 'Pinnacle Software Labs',  invoiceId: 'INV-2104', status: 'partial', amount: 142000, period: 'Sep 2026', due: '2026-09-18', building: 'Orion Business Park', unit: 'Unit 601', floor: '6th Floor' },
    { id: 'bl-2105', tenant: 'Vertex Analytics',        invoiceId: 'INV-2105', status: 'partial', amount: 58000,  period: 'Sep 2026', due: '2026-09-19', building: 'Harbor Point Complex', unit: 'Unit 302', floor: '3rd Floor' },
    { id: 'bl-2106', tenant: 'Golden Gate Traders',     invoiceId: 'INV-2106', status: 'draft',   amount: 67500,  period: 'Sep 2026', due: '2026-09-30', building: 'Skyline Tower', unit: 'Unit 1108', floor: '11th Floor' },
    { id: 'bl-2107', tenant: 'Nimbus Cloud Systems',    invoiceId: 'INV-2107', status: 'paid',    amount: 199000, period: 'Jul 2026', due: '2026-08-03', building: 'Orion Business Park', unit: 'Unit 714', floor: '7th Floor' },
    { id: 'bl-2108', tenant: 'Cedarwood Interiors',     invoiceId: 'INV-2108', status: 'paid',    amount: 84500,  period: 'Jul 2026', due: '2026-08-02', building: 'Harbor Point Complex', unit: 'Unit 407', floor: '4th Floor' },
    { id: 'bl-2109', tenant: 'Starlight Hospitality',   invoiceId: 'INV-2109', status: 'paid',    amount: 156800, period: 'Jul 2026', due: '2026-08-04', building: 'Skyline Tower', unit: 'Unit 505', floor: '5th Floor' },
    { id: 'bl-2110', tenant: 'Ironclad Security Svcs',  invoiceId: 'INV-2110', status: 'paid',    amount: 47000,  period: 'Jul 2026', due: '2026-08-06', building: 'Orion Business Park', unit: 'Unit 118', floor: '1st Floor' },
    { id: 'bl-2111', tenant: 'Quantum Robotics Pvt Ltd',invoiceId: 'INV-2111', status: 'paid',    amount: 268000, period: 'Jun 2026', due: '2026-07-05', building: 'Harbor Point Complex', unit: 'Unit 901', floor: '9th Floor' },
    { id: 'bl-2112', tenant: 'Evergreen Facilities Mgmt', invoiceId: 'INV-2112', status: 'sent',  amount: 39500,  period: 'Sep 2026', due: '2026-09-27', building: 'Skyline Tower', unit: 'Unit 302', floor: '3rd Floor' },
    { id: 'bl-2113', tenant: 'Skyline Realty Partners', invoiceId: 'INV-2113', status: 'due',     amount: 91200,  period: 'Sep 2026', due: '2026-09-23', building: 'Orion Business Park', unit: 'Unit 220', floor: '2nd Floor' },
    { id: 'bl-2114', tenant: 'Riverside Textiles',      invoiceId: 'INV-2114', status: 'sent',    amount: 71000,  period: 'Sep 2026', due: '2026-09-29', building: 'Harbor Point Complex', unit: 'Unit 112', floor: '1st Floor' }
  ];

  function bill(id) { return BILLS.find(b => b.id === id); }

  function defaultItems(b) {
    const rent = Math.round(b.amount * 0.85);
    const maint = b.amount - rent;
    return [
      { charge: 'Rent', desc: `Office Space Rent — ${b.unit}`, qty: '1', rate: fmtCurrency(rent), freq: 'Monthly', amount: rent },
      { charge: 'Maintenance', desc: 'Common Area Maintenance', qty: '1', rate: fmtCurrency(maint), freq: 'Monthly', amount: maint }
    ];
  }

  function computeStats() {
    const total = BILLS.length;
    const revenue = BILLS.reduce((s, b) => s + b.amount, 0);
    const paid = BILLS.filter(b => b.status === 'paid');
    const paidAmt = paid.reduce((s, b) => s + b.amount, 0);
    const pending = BILLS.filter(b => b.status === 'due' || b.status === 'sent');
    const pendingAmt = pending.reduce((s, b) => s + b.amount, 0);
    const overdue = BILLS.filter(b => b.status === 'overdue');
    const overdueAmt = overdue.reduce((s, b) => s + b.amount, 0);
    const today = new Date('2026-09-21');
    const weekAhead = new Date('2026-09-28');
    const dueThisWeek = BILLS.filter(b => { const d = new Date(b.due); return d >= today && d <= weekAhead && b.status !== 'paid'; });
    const dueThisWeekAmt = dueThisWeek.reduce((s, b) => s + b.amount, 0);
    const collectionRate = revenue ? Math.round((paidAmt / revenue) * 1000) / 10 : 0;
    return { total, revenue, paid, paidAmt, pending, pendingAmt, overdue, overdueAmt, dueThisWeek, dueThisWeekAmt, collectionRate };
  }

  function statusCounts() {
    const counts = {};
    STATUS_ORDER.forEach(s => { counts[s] = { count: 0, value: 0 }; });
    BILLS.forEach(b => { counts[b.status].count++; counts[b.status].value += b.amount; });
    return counts;
  }

  window.FB = { BILLS, STATUS_META, STATUS_ORDER, bill, defaultItems, computeStats, statusCounts, fmtCurrency, fmtLakh, statusBadge };

  /* =========================================================================
     OVERVIEW PAGE (#billing-app)
  ========================================================================= */
  if ($('#billing-app')) {
    let statusFilter = 'all';
    let searchTerm = '';
    let page = 1;
    const perPage = 5;

    function applyUpdateFromQuery() {
      const params = new URLSearchParams(location.search);
      const createdId = params.get('newBill');
      const sentId = params.get('sentBill');
      if (createdId) {
        try {
          const b = JSON.parse(decodeURIComponent(createdId));
          BILLS.unshift(b);
          Facilio.toast.success('Bill created', `${b.invoiceId} for ${b.tenant} has been created.`);
        } catch (err) { /* ignore malformed payload */ }
        const url = new URL(location.href); url.searchParams.delete('newBill'); history.replaceState({}, '', url);
      }
      if (sentId) {
        const b = bill(sentId);
        if (b) { b.status = 'sent'; Facilio.toast.success('Bill sent', `${b.invoiceId} was sent to ${b.tenant}.`); }
        const url = new URL(location.href); url.searchParams.delete('sentBill'); history.replaceState({}, '', url);
      }
    }

    function renderStats() {
      const s = computeStats();
      $('#stat-total').textContent = s.total;
      $('#stat-revenue').textContent = fmtLakh(s.revenue);
      $('#stat-overdue-count').textContent = s.overdue.length;
      $('#stat-overdue-foot').textContent = s.overdue.length ? `${s.overdue.length} need follow-up →` : 'None outstanding';
      $('#stat-paid').textContent = fmtLakh(s.paidAmt);
      $('#stat-paid-foot').textContent = `${s.revenue ? Math.round((s.paidAmt / s.revenue) * 1000) / 10 : 0}% of total →`;
      $('#stat-pending').textContent = fmtLakh(s.pendingAmt);
      $('#stat-pending-foot').textContent = `${s.pending.length} invoices →`;
      $('#stat-due-week').textContent = fmtLakh(s.dueThisWeekAmt);
      $('#stat-due-week-foot').textContent = `${s.dueThisWeek.length} invoices →`;
      $('#stat-collection').textContent = s.collectionRate + '%';
      $('#need-attention-count').textContent = s.overdue.length;
    }

    function renderReminders() {
      const flagged = BILLS.filter(b => b.status === 'overdue' || b.status === 'sent').slice(0, 3);
      const BELL = '<svg class="icon" viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9ZM13.7 21a2 2 0 0 1-3.4 0"/></svg>';
      const UP = '<svg class="icon" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
      $('#reminder-grid').innerHTML = flagged.map(b => `
        <div class="followup-card">
          <div class="followup-card__head"><strong>${b.tenant}</strong><span class="bl-status bl-status--${b.status === 'overdue' ? 'overdue' : 'sent'}">${b.status === 'overdue' ? 'Overdue' : 'Sent'}</span></div>
          <p class="followup-card__body">${b.status === 'overdue' ? `${b.invoiceId} overdue since ${fmtDate(b.due)}` : `${b.invoiceId} sent — awaiting payment`}</p>
          <div class="followup-card__foot">
            <span class="followup-card__assignee">Assigned: ${b.status === 'overdue' ? 'Ram' : 'Arun'}</span>
            <button type="button" class="qx-pill" data-remind="${b.id}">${b.status === 'overdue' ? BELL + ' Send reminder' : UP + ' Follow up'}</button>
          </div>
        </div>`).join('') || '<p class="qx-muted">No tenants need a reminder right now.</p>';
      $$('[data-remind]', $('#reminder-grid')).forEach(btn => btn.addEventListener('click', () => {
        const b = bill(btn.dataset.remind);
        btn.classList.add('is-done'); btn.disabled = true; btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Done';
        btn.closest('.followup-card').classList.add('is-resolved');
        Facilio.toast.success(b.status === 'overdue' ? 'Reminder sent' : 'Follow-up sent', `${b.invoiceId} — notice sent to ${b.tenant}.`);
      }));
    }

    function fmtDate(iso) {
      const d = new Date(iso);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    function periodLabel(iso) {
      const d = new Date(iso);
      return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    }

    function renderStatusOverview() {
      const counts = statusCounts();
      $('#status-overview-row').innerHTML = STATUS_ORDER.map((st, i) => {
        const c = counts[st]; const isPaid = st === 'paid';
        return `${i ? '<span class="qpipe-chev" aria-hidden="true">›</span>' : ''}
        <div class="qpipe-card ${isPaid ? 'qpipe-card--ready' : ''} ${statusFilter === st ? 'is-active' : ''}" data-status-card="${st}" role="button" tabindex="0">
          <div class="qpipe-card__label">${STATUS_META[st].label.toUpperCase()}</div>
          <div class="qpipe-card__value">${c.count}</div>
          <div class="qpipe-card__foot">${fmtLakh(c.value)}${isPaid ? ' collected' : ' - Value'}</div>
        </div>`;
      }).join('');
      $('#status-filter-label').textContent = statusFilter !== 'all' ? `Filtered: ${STATUS_META[statusFilter].label}` : '';
      $$('[data-status-card]', $('#status-overview-row')).forEach(card => {
        card.addEventListener('click', () => {
          statusFilter = statusFilter === card.dataset.statusCard ? 'all' : card.dataset.statusCard;
          billTV.setFilter('status', statusFilter);
          renderStatusOverview();
          $('#billing-tv').scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
      });
    }

    function actionForStatus(b) {
      switch (b.status) {
        case 'draft': return { label: 'Send Bill', kind: 'send' };
        case 'sent': return { label: 'Follow up', kind: 'followup' };
        case 'due': return { label: 'Review', kind: 'view' };
        case 'overdue': return { label: 'Send Reminder', kind: 'remind' };
        case 'partial': return { label: 'View Balance', kind: 'view' };
        case 'paid': default: return { label: 'View Receipt', kind: 'view' };
      }
    }

    const billTV = Facilio.tableView({
      mount: $('#billing-tv'), title: 'Bills', noun: 'bills', pageSize: 5, expandable: true,
      data: () => BILLS, search: ['tenant', 'invoiceId', 'unit', 'building'], searchPlaceholder: 'Search tenant or invoice…', exportName: 'billing',
      columns: [
        { label: 'TENANT', key: 'tenant', strong: true },
        { label: 'INVOICE ID', key: 'invoiceId' },
        { label: 'STATUS', render: b => statusBadge(b.status), exportValue: b => STATUS_META[b.status].label },
        { label: 'AMOUNT', render: b => `<strong class="qx-val">${fmtCurrency(b.amount)}</strong>`, exportValue: b => b.amount },
        { label: 'BILLING PERIOD', key: 'period' },
        { label: 'DUE DATE', render: b => fmtDate(b.due), exportValue: b => b.due }
      ],
      filters: [
        { key: 'status', label: 'All status', options: STATUS_ORDER.map(st => ({ value: st, label: STATUS_META[st].label })) },
        { key: 'building', label: 'All buildings', options: Array.from(new Set(BILLS.map(b => b.building))).sort() },
        { key: 'period', label: 'Any period', options: Array.from(new Set(BILLS.map(b => b.period))) }
      ],
      action: {
        label: b => actionForStatus(b).label,
        onClick: (b, btn) => {
          const action = actionForStatus(b);
          if (action.kind === 'view') { location.href = `billing-preview.html?bill=${encodeURIComponent(b.id)}`; return; }
          if (action.kind === 'send') { b.status = 'sent'; Facilio.toast.success('Bill sent', `${b.invoiceId} was sent to ${b.tenant}.`); renderAll(); return; }
          btn.disabled = true; btn.textContent = 'Sent';
          Facilio.toast.success(action.kind === 'remind' ? 'Reminder sent' : 'Follow-up logged', `${b.invoiceId} — ${b.tenant} notified.`);
        }
      },
      menu: (b) => [
        { label: 'View bill', run: (r) => { location.href = `billing-preview.html?bill=${encodeURIComponent(r.id)}`; } },
        { label: 'Record payment', run: (r) => { location.href = 'payments.html'; } },
        { label: 'Download PDF', run: (r) => Facilio.toast.success('Downloaded', `${r.invoiceId} saved as PDF.`) },
        ...(b.status !== 'paid' ? [{ label: 'Mark as paid', run: (r) => { r.status = 'paid'; renderAll(); Facilio.toast.success('Marked paid', `${r.invoiceId} is now paid.`); } }] : [])
      ],
      onClear: () => { statusFilter = 'all'; renderStatusOverview(); },
      onExpand: (on) => $('#billing-app').classList.toggle('is-tv-focus', on)
    });
    $('#billing-tv').addEventListener('change', (e) => { if (e.target.matches('[data-tv-filter="status"]')) { statusFilter = e.target.value; renderStatusOverview(); } });
    function renderTable() { billTV.render(); }

    function renderAll() { renderStats(); renderReminders(); renderStatusOverview(); renderTable(); }

    applyUpdateFromQuery();
    renderAll();
    if (Facilio.motion) Facilio.motion.init($('#billing-app'));
    if (new URLSearchParams(location.search).get('create') === '1') setTimeout(() => { const o = document.querySelector('[data-modal-open="create-bill-modal"]'); if (o) o.click(); }, 300);

    $('#export-billing').addEventListener('click', () => Facilio.toast.success('Exported', 'Billing list exported as PDF.'));
    $('#billing-report-btn').addEventListener('click', () => Facilio.toast.success('Report generated', 'Billing report generated as PDF.'));

    /* ---- Create Bill popup (uses the shared .create-modal pattern) -------- */
    let billSeq = 200;
    const BUILDINGS = ['Skyline Tower', 'Orion Business Park', 'Harbor Point Complex'];
    const TENANT_POOL = {
      'Crescendo Trading Co.': { contact: 'Rajesh Mehta', email: 'rajesh@crescendotrading.com', phone: '+91 98765 43210', building: 'Skyline Tower', floor: '12th Floor', unit: 'Unit 1204', unitType: 'Commercial Office', area: '2,850 sq ft', parking: 'Slot B-42' },
      'ABC Technologies': { contact: 'Kavya Reddy', email: 'accounts@abctech.com', phone: '+91 90000 11122', building: 'Skyline Tower', floor: '12th Floor', unit: 'Unit 1204', unitType: 'Commercial Office', area: '2,850 sq ft', parking: 'Slot B-42' },
      'Bright Finance': { contact: 'Nisha Rao', email: 'billing@brightfinance.in', phone: '+91 90000 22233', building: 'Orion Business Park', floor: '2nd Floor', unit: 'Unit 210', unitType: 'Commercial Office', area: '1,400 sq ft', parking: 'Slot A-11' },
      'Coral Wave Media': { contact: 'Ritika Nair', email: 'ritika@coralwavemedia.com', phone: '+91 97789 12034', building: 'Skyline Tower', floor: '6th Floor', unit: 'Unit 604', unitType: 'Commercial Office', area: '1,900 sq ft', parking: 'Slot C-08' }
    };

    function newBillNumber() { billSeq++; return `BILL-2026-0${billSeq}`; }

    let modalItems = [];
    let modalDiscountPct = 5;
    let modalTaxPct = 18;
    let modalPreviousDue = 0;
    let selectedTenant = 'Crescendo Trading Co.';

    function resetModal() {
      modalItems = [
        { id: 'mi1', charge: 'Rent', desc: '', qtyArea: '', rate: 45, freq: 'Monthly', amount: 0, auto: true },
        { id: 'mi2', charge: 'Maintenance', desc: 'Common Area Maintenance', qtyArea: '1', rate: 15000, freq: 'Monthly', amount: 15000 },
        { id: 'mi3', charge: 'Electricity', desc: '', qtyArea: '3,420 units', rate: 8.5, freq: 'Monthly', amount: 29070 },
        { id: 'mi4', charge: 'Water', desc: 'Water Supply Charges', qtyArea: '1', rate: 3500, freq: 'Monthly', amount: 3500 },
        { id: 'mi5', charge: 'Parking', desc: '', qtyArea: '1', rate: 5000, freq: 'Monthly', amount: 5000 }
      ];
      modalDiscountPct = 5; modalTaxPct = 18; modalPreviousDue = 12500;
      selectedTenant = 'Crescendo Trading Co.';
      $('#mb-bill-number').value = newBillNumber();
      $('#mb-bill-date').value = '2026-09-21';
      $('#mb-due-date').value = '2026-09-30';
      $('#mb-billing-period').value = 'Sep 2026';
      $('#mb-tenant-select').value = selectedTenant;
      renderTenant();
      renderModalItems();
    }

    function renderTenant() {
      const t = TENANT_POOL[selectedTenant];
      $('#mb-tenant-card').innerHTML = `
        <div class="bill-readonly-card">
          <div class="bill-readonly-card__head"><strong>${selectedTenant}</strong><span class="room-badge room-badge--available">Verified</span></div>
          <div class="kv-grid kv-grid--2">
            <div class="kv-item"><span class="kv-item__label">Contact Person</span><span class="kv-item__value">${t.contact}</span></div>
            <div class="kv-item"><span class="kv-item__label">Email</span><span class="kv-item__value">${t.email}</span></div>
            <div class="kv-item"><span class="kv-item__label">Phone</span><span class="kv-item__value">${t.phone}</span></div>
            <div class="kv-item"><span class="kv-item__label">Parking Allocated</span><span class="kv-item__value">${t.parking}</span></div>
          </div>
        </div>
        <div class="bill-readonly-card">
          <div class="bill-readonly-card__head"><strong>Property / Unit Details</strong></div>
          <div class="kv-grid kv-grid--2">
            <div class="kv-item"><span class="kv-item__label">Building</span><span class="kv-item__value">${t.building}</span></div>
            <div class="kv-item"><span class="kv-item__label">Floor</span><span class="kv-item__value">${t.floor}</span></div>
            <div class="kv-item"><span class="kv-item__label">Unit Number</span><span class="kv-item__value">${t.unit}</span></div>
            <div class="kv-item"><span class="kv-item__label">Unit Type</span><span class="kv-item__value">${t.unitType}</span></div>
            <div class="kv-item"><span class="kv-item__label">Total Area</span><span class="kv-item__value">${t.area}</span></div>
          </div>
        </div>`;
      const rentItem = modalItems.find(i => i.id === 'mi1');
      if (rentItem) {
        rentItem.desc = `Office Space Rent — ${t.unit}`;
        rentItem.qtyArea = t.area;
        rentItem.amount = rentItem.rate * parseFloat(t.area.replace(/[^\d.]/g, '')) || 128250;
      }
    }

    function modalTotals() {
      const subtotal = modalItems.reduce((s, it) => s + (Number(it.amount) || 0), 0);
      const discount = Math.round(subtotal * (modalDiscountPct / 100));
      const taxBase = subtotal - discount;
      const tax = Math.round(taxBase * (modalTaxPct / 100));
      const roundOff = Math.round((taxBase + tax)) - (taxBase + tax);
      const grand = Math.round(taxBase + tax) + modalPreviousDue;
      return { subtotal, discount, tax, roundOff: Math.abs(roundOff) < 1 ? 1 : Math.round(roundOff), grand };
    }

    function renderModalItems() {
      $('#mb-items-tbody').innerHTML = modalItems.map((it, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${it.charge}</td>
          <td>${it.desc || '—'}</td>
          <td>${it.qtyArea || '—'}</td>
          <td class="num">₹${it.rate}</td>
          <td>${it.freq}</td>
          <td class="num strong">${fmtCurrency(it.amount)}</td>
          <td><button type="button" class="item-remove-btn" data-mb-remove="${it.id}" aria-label="Remove item"><svg class="icon" style="width:12px;height:12px;"><use href="#i-x"></use></svg></button></td>
        </tr>`).join('');
      $$('[data-mb-remove]', $('#mb-items-tbody')).forEach(btn => btn.addEventListener('click', () => {
        modalItems = modalItems.filter(it => it.id !== btn.dataset.mbRemove);
        renderModalItems();
      }));
      renderModalAmounts();
    }

    function renderModalAmounts() {
      const t = modalTotals();
      $('#mb-subtotal').textContent = fmtCurrency(t.subtotal);
      $('#mb-discount').textContent = '– ' + fmtCurrency(t.discount);
      $('#mb-tax').textContent = '+ ' + fmtCurrency(t.tax);
      $('#mb-grand').textContent = fmtCurrency(t.grand);
      $('#mb-balance-due').textContent = fmtCurrency(t.grand);
    }

    function buildBillRecord(status) {
      const t = modalTotals();
      const tenantInfo = TENANT_POOL[selectedTenant];
      return {
        id: 'bl-new-' + Date.now(),
        tenant: selectedTenant, invoiceId: $('#mb-bill-number').value, status,
        amount: t.grand, period: $('#mb-billing-period').value || 'Sep 2026',
        due: $('#mb-due-date').value || '2026-09-30',
        building: tenantInfo.building, unit: tenantInfo.unit, floor: tenantInfo.floor,
        items: modalItems.map(it => ({ charge: it.charge, desc: it.desc, qty: it.qtyArea, rate: `₹${it.rate}`, freq: it.freq, amount: it.amount })),
        billDate: $('#mb-bill-date').value, discountPct: modalDiscountPct, taxPct: modalTaxPct, previousDue: modalPreviousDue,
        notes: $('#mb-internal-notes').value || 'Bill includes revised maintenance charges effective Sep 2026. Parking charges applied as per new rate card.'
      };
    }

    $$('[data-modal-open="create-bill-modal"]').forEach(btn => btn.addEventListener('click', resetModal));

    $('#mb-tenant-select').addEventListener('change', (e) => { selectedTenant = e.target.value; renderTenant(); renderModalItems(); });
    $('#mb-add-charge').addEventListener('click', () => {
      modalItems.push({ id: 'mi' + Date.now(), charge: 'Custom Charge', desc: 'Additional charge', qtyArea: '1', rate: 0, freq: 'Monthly', amount: 0 });
      renderModalItems();
      Facilio.toast.success('Charge added', 'A new billing item was added.');
    });
    $('#mb-discount-pct').addEventListener('input', (e) => { modalDiscountPct = Number(e.target.value) || 0; renderModalAmounts(); });
    $('#mb-tax-pct').addEventListener('input', (e) => { modalTaxPct = Number(e.target.value) || 0; renderModalAmounts(); });
    $('#mb-previous-due-input').addEventListener('input', (e) => { modalPreviousDue = Number(e.target.value) || 0; renderModalAmounts(); });

    $('#mb-save-draft').addEventListener('click', () => {
      const b = buildBillRecord('draft');
      Facilio.modal.close('create-bill-modal');
      const p = new URLSearchParams(); p.set('newBill', encodeURIComponent(JSON.stringify(b)));
      location.href = `billing.html?${p.toString()}`;
    });
    $('#mb-preview').addEventListener('click', () => {
      const b = buildBillRecord('draft');
      sessionStorage.setItem('fb-preview-draft', JSON.stringify(b));
      location.href = 'billing-preview.html?draft=1';
    });
    $('#mb-create').addEventListener('click', () => {
      const b = buildBillRecord('sent');
      Facilio.modal.close('create-bill-modal');
      const p = new URLSearchParams(); p.set('newBill', encodeURIComponent(JSON.stringify(b)));
      location.href = `billing.html?${p.toString()}`;
    });
  }

  /* =========================================================================
     BILL PREVIEW PAGE (#billing-preview-app)
  ========================================================================= */
  if ($('#billing-preview-app')) {
    function getParam(name) { return new URLSearchParams(location.search).get(name); }
    let b;
    let isDraftFlow = false;
    if (getParam('draft') === '1') {
      isDraftFlow = true;
      try { b = JSON.parse(sessionStorage.getItem('fb-preview-draft')); } catch (err) { b = null; }
    } else {
      const existing = bill(getParam('bill'));
      if (existing) {
        b = {
          id: existing.id, tenant: existing.tenant, invoiceId: existing.invoiceId, status: existing.status,
          amount: existing.amount, period: existing.period, due: existing.due, building: existing.building,
          unit: existing.unit, floor: existing.floor, items: existing.items || defaultItems(existing),
          billDate: '2026-09-01', discountPct: 5, taxPct: 18, previousDue: 0,
          notes: 'Bill includes revised maintenance charges effective this period. Parking charges applied as per new rate card.'
        };
      }
    }
    if (!b) {
      $('#billing-preview-app').innerHTML = '<section class="card" style="padding:40px;text-align:center;"><p style="font-family:var(--font-ui);color:var(--color-text-soft);">This bill could not be found.</p><a href="billing.html" class="btn btn--primary" style="margin-top:12px;display:inline-flex;">Back to Billing</a></section>';
    } else {
      const subtotal = (b.items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0);
      const discount = Math.round(subtotal * ((b.discountPct || 0) / 100));
      const taxBase = subtotal - discount;
      const tax = Math.round(taxBase * ((b.taxPct || 0) / 100));
      const grand = Math.round(taxBase + tax) + (b.previousDue || 0);
      const tenantInfo = { contact: 'Rajesh Mehta', email: 'rajesh@crescendotrading.com', phone: '+91 98765 43210' };

      $('#preview-breadcrumb').textContent = 'Billing / Create Bill / Bill Preview';
      $('#preview-invoice-no').textContent = b.invoiceId;
      $('#preview-issued').textContent = 'Issued: ' + new Date(b.billDate || '2026-09-01').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      $('#preview-status-badge').innerHTML = statusBadge(b.status);
      $('#preview-tenant').textContent = b.tenant;
      $('#preview-contact').textContent = `${tenantInfo.contact} · ${tenantInfo.email}`;
      $('#preview-space').textContent = b.building;
      $('#preview-space-sub').textContent = `${b.floor} · ${b.unit}`;
      $('#preview-whatsapp').textContent = tenantInfo.phone;
      $('#preview-email').textContent = tenantInfo.email;

      $('#preview-items-tbody').innerHTML = (b.items || []).map(it => `
        <tr>
          <td><div class="item-name">${it.charge}</div><div class="item-desc">${it.desc || ''}</div></td>
          <td>${it.qty || '—'}</td>
          <td>${it.rate || '—'}</td>
          <td>${it.freq || 'Monthly'}</td>
          <td class="num strong">${fmtCurrency(it.amount)}</td>
        </tr>`).join('');

      $('#preview-subtotal').textContent = fmtCurrency(subtotal);
      $('#preview-discount').textContent = '– ' + fmtCurrency(discount);
      $('#preview-tax').textContent = '+ ' + fmtCurrency(tax);
      $('#preview-previous-due').textContent = fmtCurrency(b.previousDue || 0);
      $('#preview-grand').textContent = fmtCurrency(grand);
      $('#preview-notes').textContent = b.notes;

      $('#preview-whatsapp-send').addEventListener('click', () => Facilio.toast.success('Sent on WhatsApp', `${b.invoiceId} was sent to ${b.tenant} on WhatsApp.`));
      $('#preview-email-send').addEventListener('click', () => Facilio.toast.success('Sent by email', `${b.invoiceId} was emailed to ${b.tenant}.`));
      $('#preview-download').addEventListener('click', () => Facilio.toast.success('Downloaded', `${b.invoiceId} downloaded as PDF.`));
      $('#preview-edit').addEventListener('click', () => { location.href = 'billing.html'; });

      $('#preview-send').addEventListener('click', () => {
        const btn = $('#preview-send'); btn.disabled = true; btn.classList.add('is-saved');
        btn.innerHTML = '<svg class="icon icon--fill" style="width:13px;height:13px;"><use href="#i-check"></use></svg> Sent ✓';
        Facilio.toast.success('Bill sent', `${b.invoiceId} was sent to ${b.tenant}.`);
        const p = new URLSearchParams();
        if (isDraftFlow) { p.set('newBill', encodeURIComponent(JSON.stringify({ ...b, status: 'sent' }))); }
        else { p.set('sentBill', b.id); }
        setTimeout(() => { location.href = `billing.html?${p.toString()}`; }, 900);
      });
    }
  }

  /* =========================================================================
     NEEDS YOUR ATTENTION — BILLING INSIGHTS (#billing-insights-app)
  ========================================================================= */
  if ($('#billing-insights-app')) {
    const ACTIONS = [
      { icon: 'i-alert-triangle', text: '<strong>3 overdue invoices</strong>: ₹42,800 outstanding for more than 7 days', action: 'View Overdue', href: 'billing.html' },
      { icon: 'i-clock', text: '<strong>5 invoices due today</strong>: ₹18,500 payment expected today', action: 'Send Reminders', toast: ['Reminders sent', '5 tenants were sent a payment reminder.'] },
      { icon: 'i-file-text', text: '<strong>4 bills pending approval</strong>: Ready for admin review before sending', action: 'Review Bills', href: 'billing.html' },
      { icon: 'i-x', text: '<strong>2 failed payments</strong>: Payment attempts failed for Unit A-204 and B-302', action: 'Retry Payment', toast: ['Retrying payment', 'Payment retry initiated for 2 units.'] },
      { icon: 'i-receipt', text: '<strong>6 bills not sent</strong>: Created but not delivered to tenants', action: 'Send Bills', toast: ['Bills sent', '6 bills were delivered to their tenants.'] },
      { icon: 'i-wallet', text: '<strong>3 partial payments</strong>: Remaining balance of ₹12,600 pending', action: 'View Balances', href: 'billing.html' }
    ];
    const AI_CARDS = [
      { title: 'Overdue Amount', text: '₹42,800 outstanding across 3 invoices', link: 'View Invoices', href: 'billing.html' },
      { title: 'Collection Rate', text: `91.4% of this month's billed amount collected`, link: 'View Payments', href: 'payments.html' },
      { title: 'Upcoming Dues', text: '₹68,500 expected within the next 7 days', link: 'Review Dues', href: 'billing.html' },
      { title: 'Unbilled Revenue', text: '₹25,000 in charges are ready to be billed', link: 'Create Bills', href: 'billing.html?create=1' }
    ];

    const ARROW = '<svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg>';
    $('#attention-list').innerHTML = ACTIONS.map((a, i) => `
      <div class="attention-row" data-row>
        <div class="attention-row__left">
          <svg class="icon"><use href="#${a.icon}"></use></svg>
          <span class="attention-row__text">${a.text}</span>
        </div>
        ${a.href ? `<a href="${a.href}" class="btn-action bl-act">${a.action} ${ARROW}</a>` : `<button type="button" class="btn-action bl-act" data-attention-action="${i}">${a.action} ${ARROW}</button>`}
      </div>`).join('');
    $$('[data-attention-action]').forEach(btn => btn.addEventListener('click', () => {
      const a = ACTIONS[Number(btn.dataset.attentionAction)];
      btn.classList.add('is-done'); btn.disabled = true; btn.innerHTML = 'Done <svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
      if (a.toast) Facilio.toast.success(a.toast[0], a.toast[1]);
    }));

    $('#ai-insight-cards').innerHTML = AI_CARDS.map((c, i) => `
      <div class="qi-item" style="--am-i:${i}">
        <span class="qi-item__accent"></span>
        <div class="qi-item__body"><h3>${c.title}</h3><p>${c.text}</p></div>
        <a class="btn-action qi-item__btn" href="${c.href}">${c.link} ${ARROW}</a>
      </div>`).join('');
  }
})();
