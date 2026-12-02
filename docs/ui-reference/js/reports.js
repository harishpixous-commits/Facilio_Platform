/* ==========================================================================
   FACILIO — 12 · Insights - Reports
   Powers reports.html (#reports-app). Cross-module reporting hub with 5 tabs
   (Buildings, Companies, Leads, Payments, Quotations). Leads is a wholly new
   dataset (no Lead Management module exists yet in FACILIO); the other 4
   tabs are read-only report views built live from each module's own shared
   data export (window.FacilioBuildings / FacilioCompanies / FP / FacilioQuotations)
   — nothing here is a copy of another module's numbers, everything is
   recomputed from the same source arrays those modules already use.
   ========================================================================== */

(function () {
  'use strict';

  const TODAY = new Date('2026-09-22T09:00:00');
  function fmtCurrency(n) { return '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN'); }
  function fmtLakh(n) { n = Number(n || 0); return '₹' + (n / 100000).toFixed(n % 100000 === 0 ? 0 : 1) + 'L'; }
  function fmtDate(iso) { const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

  /* =========================================================================
     LEADS — self-contained dataset (Reports is the only place Leads appear
     today; a lead becomes a Company once it converts, so converted leads
     below reference names that also exist as real tenants in FacilioCompanies).
  ========================================================================= */
  const STAGE_ORDER = ['new', 'contacted', 'qualified', 'quotation', 'negotiation', 'converted'];
  const STAGE_META = {
    new:         { label: 'New',             badge: 'room-badge--allocated' },
    contacted:   { label: 'Contacted',       badge: 'room-badge--occupied' },
    qualified:   { label: 'Qualified',       badge: 'room-badge--reserved' },
    quotation:   { label: 'Quotation Sent',  badge: 'room-badge--reserved' },
    negotiation: { label: 'Negotiation',     badge: 'room-badge--vip' },
    converted:   { label: 'Converted',       badge: 'room-badge--available' },
    lost:        { label: 'Lost',            badge: 'room-badge--blocked' }
  };

  const LEADS = [
    { id: 'LD-1024', company: 'Nexora Systems', contact: 'Arjun Kumar', requirement: '3,000 sq.ft Office', building: 'Building A', space: '2F', source: 'Website', assigned: 'Kumar', valueLakh: 4.8, created: '2026-08-28', follow: '2026-09-25', stage: 'qualified' },
    { id: 'LD-1023', company: 'Trident Solutions', contact: 'Rahul Verma', requirement: '2,000 sq.ft Office', building: 'Tower A', space: '3F', source: 'WhatsApp', assigned: 'Priya', valueLakh: 3.2, created: '2026-08-27', follow: '2026-09-24', stage: 'quotation' },
    { id: 'LD-1022', company: 'Meadow Finance', contact: 'Meena Iyer', requirement: '5 Parking Slots', building: 'Main Building', space: 'B1', source: 'Referral', assigned: 'Kumar', valueLakh: 0.75, created: '2026-08-26', follow: '2026-09-23', stage: 'negotiation' },
    { id: 'LD-1021', company: 'CloudCore Systems', contact: 'Vijay Singh', requirement: '4,000 sq.ft Office', building: 'Tower B', space: '4F', source: 'Website', assigned: 'Arun', valueLakh: 6.5, created: '2026-08-25', follow: '2026-09-22', stage: 'new' },
    { id: 'LD-1020', company: 'ABC Technologies', contact: 'Suresh Nair', requirement: '2,500 sq.ft Office', building: 'Main Building', space: '1F', source: 'LinkedIn', assigned: 'Priya', valueLakh: 4.1, created: '2026-08-24', follow: '2026-09-01', stage: 'converted' },
    { id: 'LD-1019', company: 'Solstice Retail', contact: 'Anita Desai', requirement: '1,800 sq.ft Office', building: 'Building B', space: '2F', source: 'Website', assigned: 'Arun', valueLakh: 2.6, created: '2026-08-23', follow: '2026-09-21', stage: 'contacted' },
    { id: 'LD-1018', company: 'Harborline Traders', contact: 'Deepak Rao', requirement: '3 Parking Slots', building: 'Main Building', space: 'B2', source: 'Referral', assigned: 'Kumar', valueLakh: 0.45, created: '2026-08-20', follow: '2026-09-05', stage: 'lost', lostAt: 'qualified' },
    { id: 'LD-1017', company: 'Vantage Analytics', contact: 'Kavya Menon', requirement: '2,200 sq.ft Office', building: 'Tower A', space: '5F', source: 'LinkedIn', assigned: 'Priya', valueLakh: 3.5, created: '2026-08-19', follow: '2026-09-20', stage: 'qualified' },
    { id: 'LD-1016', company: 'Bluewave Media', contact: 'Rohit Shetty', requirement: '1,500 sq.ft Office', building: 'Building A', space: '3F', source: 'Walk-in', assigned: 'Arun', valueLakh: 2.1, created: '2026-08-18', follow: '2026-09-19', stage: 'new' },
    { id: 'LD-1015', company: 'Pioneer Logistics', contact: 'Farhan Ali', requirement: '6,000 sq.ft Warehouse', building: 'Tower B', space: 'G', source: 'Website', assigned: 'Kumar', valueLakh: 7.8, created: '2026-08-17', follow: '2026-09-18', stage: 'quotation' },
    { id: 'LD-1014', company: 'Starline Insurance', contact: 'Neha Joshi', requirement: '2,800 sq.ft Office', building: 'Building B', space: '1F', source: 'Referral', assigned: 'Priya', valueLakh: 3.9, created: '2026-08-16', follow: '2026-09-17', stage: 'contacted' },
    { id: 'LD-1013', company: 'Nova Tech', contact: 'Kiran Shah', requirement: '3,500 sq.ft Office', building: 'Main Building', space: '2F', source: 'Website', assigned: 'Arun', valueLakh: 5.2, created: '2026-08-15', follow: '2026-08-29', stage: 'converted' },
    { id: 'LD-1012', company: 'Everest Wellness', contact: 'Sanjay Kapoor', requirement: '2,000 sq.ft Office', building: 'Tower A', space: '6F', source: 'WhatsApp', assigned: 'Kumar', valueLakh: 2.9, created: '2026-08-14', follow: '2026-09-16', stage: 'negotiation' },
    { id: 'LD-1011', company: 'Crestview Capital', contact: 'Ritu Bhatia', requirement: '4 Parking Slots', building: 'Main Building', space: 'B1', source: 'Referral', assigned: 'Priya', valueLakh: 0.6, created: '2026-08-13', follow: '2026-09-15', stage: 'new' },
    { id: 'LD-1010', company: 'Onyx Manufacturing', contact: 'Manoj Pillai', requirement: '8,000 sq.ft Warehouse', building: 'Tower B', space: 'G', source: 'Website', assigned: 'Arun', valueLakh: 9.4, created: '2026-08-10', follow: '2026-08-24', stage: 'lost', lostAt: 'negotiation' },
    { id: 'LD-1009', company: 'Lumina Design Studio', contact: 'Pooja Nambiar', requirement: '1,200 sq.ft Office', building: 'Building A', space: '4F', source: 'Walk-in', assigned: 'Kumar', valueLakh: 1.8, created: '2026-08-09', follow: '2026-09-13', stage: 'qualified' },
    { id: 'LD-1008', company: 'Redwood Consulting', contact: 'Ashok Menon', requirement: '2,600 sq.ft Office', building: 'Building B', space: '3F', source: 'LinkedIn', assigned: 'Priya', valueLakh: 3.6, created: '2026-08-08', follow: '2026-09-12', stage: 'contacted' },
    { id: 'LD-1007', company: 'Silverline Freight', contact: 'Imran Sheikh', requirement: '5,000 sq.ft Warehouse', building: 'Tower B', space: 'G', source: 'Referral', assigned: 'Arun', valueLakh: 6.1, created: '2026-08-07', follow: '2026-09-11', stage: 'new' },
    { id: 'LD-1006', company: 'Cedarwood Realty', contact: 'Vikram Oberoi', requirement: '3,200 sq.ft Office', building: 'Main Building', space: '5F', source: 'Website', assigned: 'Kumar', valueLakh: 4.4, created: '2026-08-06', follow: '2026-09-10', stage: 'quotation' },
    { id: 'LD-1005', company: 'Coral Wave Media', contact: 'Ritika Sharma', requirement: '1,700 sq.ft Office', building: 'Tower A', space: '4F', source: 'WhatsApp', assigned: 'Priya', valueLakh: 2.3, created: '2026-08-05', follow: '2026-08-19', stage: 'converted' },
    { id: 'LD-1004', company: 'Palm Grove Hospitality', contact: 'Divya Krishnan', requirement: '2,400 sq.ft Office', building: 'Building A', space: '2F', source: 'Referral', assigned: 'Arun', valueLakh: 3.1, created: '2026-08-04', follow: '2026-09-08', stage: 'new' },
    { id: 'LD-1003', company: 'Ironclad Security', contact: 'Naveen Reddy', requirement: '1,000 sq.ft Office', building: 'Building B', space: '1F', source: 'Website', assigned: 'Kumar', valueLakh: 1.5, created: '2026-08-03', follow: '2026-09-07', stage: 'contacted' },
    { id: 'LD-1002', company: 'Windsor Textiles', contact: 'Shalini Rao', requirement: '4,500 sq.ft Warehouse', building: 'Tower B', space: 'G', source: 'LinkedIn', assigned: 'Priya', valueLakh: 5.6, created: '2026-08-02', follow: '2026-09-06', stage: 'qualified' },
    { id: 'LD-1001', company: 'Aster Biotech', contact: 'Rajeev Menon', requirement: '2,900 sq.ft Office', building: 'Main Building', space: '3F', source: 'Website', assigned: 'Arun', valueLakh: 3.8, created: '2026-08-01', follow: '2026-09-05', stage: 'new' }
  ];

  function stageIndex(l) { return STAGE_ORDER.indexOf(l.stage === 'lost' ? (l.lostAt || 'new') : l.stage); }

  function computeLeadStats() {
    const total = LEADS.length;
    const byStage = (s) => LEADS.filter(l => l.stage === s).length;
    const newLeads = byStage('new');
    const qualified = byStage('qualified');
    const converted = byStage('converted');
    const lost = LEADS.filter(l => l.stage === 'lost').length;
    const followUpsDue = LEADS.filter(l => l.stage !== 'converted' && l.stage !== 'lost' && daysBetween(TODAY, new Date(l.follow + 'T00:00:00')) <= 7).length;
    const followUpsOverdue = LEADS.filter(l => l.stage !== 'converted' && l.stage !== 'lost' && daysBetween(TODAY, new Date(l.follow + 'T00:00:00')) < 0).length;
    const funnel = STAGE_ORDER.map((stage, i) => {
      const count = LEADS.filter(l => stageIndex(l) >= i).length;
      return { stage, label: STAGE_META[stage].label.toUpperCase(), count, pct: Math.round((count / total) * 1000) / 10 };
    });
    return {
      total, newLeads, newPct: Math.round((newLeads / total) * 1000) / 10,
      qualified, qualPct: Math.round((qualified / total) * 1000) / 10,
      followUpsDue, followUpsOverdue,
      converted, convPct: Math.round((converted / total) * 1000) / 10,
      lost, lostPct: Math.round((lost / total) * 1000) / 10,
      funnel
    };
  }

  /* Exported unconditionally (like FacilioBuildings/FacilioCompanies/FP/
     FacilioQuotations) so other pages — e.g. notifications.js — can read
     real lead records without loading reports.html's DOM. */
  window.FacilioReports = { LEADS, STAGE_ORDER, STAGE_META, stageIndex, computeLeadStats };

  const root = document.getElementById('reports-app');
  if (!root) return;

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* =========================================================================
     Generic paginated-table helper shared by all 5 report tabs
  ========================================================================= */
  function makeTable(opts) {
    let page = 1;
    const perPage = opts.perPage || 10;
    function render() {
      const rows = opts.getRows();
      const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
      if (page > totalPages) page = totalPages;
      const start = (page - 1) * perPage;
      const pageRows = rows.slice(start, start + perPage);
      const tbody = $(opts.tbodySelector);
      tbody.innerHTML = pageRows.length ? pageRows.map(opts.renderRow).join('') : `<tr><td colspan="${opts.colspan}" style="text-align:center;color:var(--color-text-soft);padding:24px;">No records match these filters.</td></tr>`;
      const label = $(opts.countLabelSelector);
      if (label) label.textContent = `Showing ${pageRows.length ? start + 1 : 0}–${start + pageRows.length} of ${rows.length}`;
      renderPagination(totalPages);
      wireRowChecks();
    }
    function renderPagination(totalPages) {
      const nav = $(opts.paginationSelector);
      let html = `<button type="button" data-page="prev" ${page === 1 ? 'disabled' : ''}><svg class="icon" style="width:14px;height:14px;"><use href="#i-chevron-left"></use></svg></button>`;
      for (let i = 1; i <= totalPages; i++) html += `<button type="button" data-page="${i}" class="${i === page ? 'is-active' : ''}">${i}</button>`;
      html += `<button type="button" data-page="next" ${page === totalPages ? 'disabled' : ''}><svg class="icon" style="width:14px;height:14px;"><use href="#i-chevron-right"></use></svg></button>`;
      nav.innerHTML = html;
      $$('[data-page]', nav).forEach((btn) => btn.addEventListener('click', () => {
        const v = btn.dataset.page;
        if (v === 'prev') page = Math.max(1, page - 1);
        else if (v === 'next') page = Math.min(totalPages, page + 1);
        else page = Number(v);
        render();
      }));
    }
    function wireRowChecks() {
      const tbody = $(opts.tbodySelector);
      const selectAll = $(opts.selectAllSelector);
      const rowChecks = () => $$('input[data-row-check]', tbody);
      if (selectAll) {
        selectAll.checked = false;
        selectAll.addEventListener('change', () => {
          rowChecks().forEach((cb) => { cb.checked = selectAll.checked; cb.closest('tr').classList.toggle('is-row-selected', selectAll.checked); });
        });
      }
      rowChecks().forEach((cb) => cb.addEventListener('change', () => {
        cb.closest('tr').classList.toggle('is-row-selected', cb.checked);
        if (selectAll) selectAll.checked = rowChecks().every(c => c.checked);
      }));
    }
    return { render, resetPage: () => { page = 1; } };
  }

  /* =========================================================================
     LEADS TAB
  ========================================================================= */
  (function leadsTab() {
    const stats = computeLeadStats();
    $('#lead-stat-total').textContent = stats.total;
    $('#lead-stat-new').textContent = stats.newLeads;
    $('#lead-stat-new-foot').textContent = `${stats.newPct}% of total`;
    $('#lead-stat-qualified').textContent = stats.qualified;
    $('#lead-stat-qualified-foot').textContent = `${stats.qualPct}% qual. rate`;
    $('#lead-stat-followups').textContent = stats.followUpsDue;
    $('#lead-stat-followups-foot').textContent = stats.followUpsOverdue ? `${stats.followUpsOverdue} overdue` : 'None overdue';
    $('#lead-stat-converted').textContent = stats.converted;
    $('#lead-stat-converted-foot').textContent = `${stats.convPct}% conversion`;
    $('#lead-stat-lost').textContent = stats.lost;
    $('#lead-stat-lost-foot').textContent = `${stats.lostPct}% of total`;

    $('#lead-funnel').innerHTML = stats.funnel.map((f, i) => `
      <div class="stage-item">
        <div class="stage-card">
          <span class="stage-card__label">${f.label}</span>
          <span class="stage-card__count">${f.count}</span>
          <span class="stage-card__value">${f.pct}%</span>
        </div>
        ${i < stats.funnel.length - 1 ? '<span class="stage-chevron">›</span>' : ''}
      </div>`).join('');

    const filters = { period: 'all', building: 'all', source: 'all', assigned: 'all', status: 'all', search: '' };
    const pendingFilters = Object.assign({}, filters);

    function periodMatches(l) {
      if (pendingFilters.period === 'all') return true;
      const created = new Date(l.created + 'T00:00:00');
      const diff = daysBetween(created, TODAY);
      if (pendingFilters.period === 'month') return diff <= 31;
      if (pendingFilters.period === 'quarter') return diff <= 92;
      if (pendingFilters.period === 'year') return created.getFullYear() === TODAY.getFullYear();
      return true;
    }

    function filteredLeads() {
      return LEADS.filter((l) => {
        if (filters.building !== 'all' && l.building !== filters.building) return false;
        if (filters.source !== 'all' && l.source !== filters.source) return false;
        if (filters.assigned !== 'all' && l.assigned !== filters.assigned) return false;
        if (filters.status !== 'all' && l.stage !== filters.status) return false;
        if (filters.search && !(`${l.company} ${l.id} ${l.contact}`.toLowerCase().includes(filters.search.toLowerCase()))) return false;
        return true;
      });
    }

    const table = makeTable({
      tbodySelector: '#leads-tbody',
      paginationSelector: '#leads-pagination',
      selectAllSelector: '#leads-select-all',
      countLabelSelector: '#leads-count-label',
      colspan: 10,
      getRows: filteredLeads,
      renderRow: (l) => {
        const meta = STAGE_META[l.stage];
        return `<tr>
          <td class="col-check"><input type="checkbox" data-row-check /></td>
          <td class="strong">${l.id}</td>
          <td><strong>${l.company}</strong><br><span style="color:var(--color-text-soft);font-size:12px;">${l.contact}</span></td>
          <td>${l.requirement}</td>
          <td>${l.building} · ${l.space}</td>
          <td>${l.source}</td>
          <td>${l.assigned}</td>
          <td class="num">${fmtLakh(l.valueLakh * 100000)}</td>
          <td style="font-size:12px;">Created: ${fmtDate(l.created)}<br>Follow: ${fmtDate(l.follow)}</td>
          <td><span class="room-badge ${meta.badge}">${meta.label}</span></td>
          <td><button type="button" class="btn" data-lead-view="${l.id}">View</button></td>
        </tr>`;
      }
    });

    $('#leads-apply-filters').addEventListener('click', () => {
      Object.assign(filters, pendingFilters);
      table.resetPage(); table.render();
      Facilio.toast.success('Filters applied', `Showing ${filteredLeads().length} of ${LEADS.length} leads.`);
    });
    $('#leads-clear-filters').addEventListener('click', (e) => {
      e.preventDefault();
      ['period', 'building', 'source', 'assigned', 'status'].forEach((k) => { filters[k] = 'all'; pendingFilters[k] = 'all'; });
      filters.search = ''; pendingFilters.search = '';
      $$('#tab-panel-leads select').forEach((s) => { s.value = 'all'; });
      $('#leads-search').value = '';
      table.resetPage(); table.render();
    });
    ['#filter-lead-period', '#filter-lead-building', '#filter-lead-source', '#filter-lead-assigned', '#filter-lead-status'].forEach((sel) => {
      const key = sel.replace('#filter-lead-', '');
      $(sel).addEventListener('change', (e) => { pendingFilters[key] = e.target.value; });
    });
    $('#leads-search').addEventListener('input', (e) => { filters.search = e.target.value; table.resetPage(); table.render(); });
    $('#leads-export-csv').addEventListener('click', () => Facilio.toast.success('Exported', 'Leads report exported as CSV.'));
    (function exportMenu() {
      const btn = $('#reports-export-btn'); const menu = $('#reports-export-menu');
      const set = (on) => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
      btn.addEventListener('click', (e) => { e.stopPropagation(); set(menu.hidden); });
      document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) set(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
      menu.addEventListener('click', (e) => {
        const b = e.target.closest('[data-export]'); if (!b) return; set(false);
        const tab = (document.querySelector('.tab-item.is-active') || {}).textContent || 'Reports';
        Facilio.toast.success('Exported', `${tab.trim()} report exported as ${b.textContent.replace('Export as ', '')}.`);
      });
    })();
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lead-view]');
      if (!btn) return;
      const l = LEADS.find(x => x.id === btn.dataset.leadView);
      Facilio.toast.info(l.id, `${l.company} — ${l.requirement}, assigned to ${l.assigned}, currently ${STAGE_META[l.stage].label}.`);
    });

    table.render();
  })();

  /* =========================================================================
     BUILDINGS TAB — reads window.FacilioBuildings.rooms
  ========================================================================= */
  (function buildingsTab() {
    const FBd = window.FacilioBuildings || { rooms: [], ROOM_STATUS_LABEL: {} };
    const STATUS_BADGE = { available: 'room-badge--available', occupied: 'room-badge--occupied', maintenance: 'room-badge--maintenance', reserved: 'room-badge--reserved', blocked: 'room-badge--blocked' };
    const TODAY = new Date('2026-09-29T00:00:00');
    const TYPES = ['Office', 'Meeting Room', 'Studio', 'Co-working', 'Storage', 'Office'];
    const addDays = (n) => { const d = new Date(TODAY); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    /* Enrich each room with report fields — deterministic from the room id so
       numbers stay consistent across reloads. */
    const LEASE_OFFSETS = [24, 158, 47, -9, 212, 81, 36, 300, 132, 58];
    let occIdx = 0;
    const ROOMS = FBd.rooms.map((r) => {
      const n = Number(r.id); const slot = n % 100; const sqft = Number(String(r.area).replace(/[^\d]/g, '')) || 0;
      const occ = r.status === 'occupied';
      return Object.assign({}, r, {
        sqft,
        type: TYPES[(slot - 1) % TYPES.length],
        rent: occ ? Math.round(sqft * (58 + r.floor * 4) / 100) * 100 : 0,
        leaseEnd: occ ? addDays(LEASE_OFFSETS[(occIdx++) % LEASE_OFFSETS.length]) : '',
        tickets: r.status === 'maintenance' ? 2 + (n % 2) : (n % 5 === 0 ? 1 : 0),
        energy: Math.round(sqft * (occ ? 1.9 : r.status === 'maintenance' ? 0.9 : 0.35)),
        serviced: addDays(-((n * 13) % 150) - 3)
      });
    });
    const daysTo = (iso) => iso ? Math.round((new Date(iso + 'T00:00:00') - TODAY) / 86400000) : null;
    const inr = (v) => v ? '₹' + v.toLocaleString('en-IN') : '—';
    const dt = (iso) => iso ? fmtDate(iso) : '—';

    /* ---- Custom filter model (Zoho-CRM style "Filter By Fields") -------- */
    const opts = (list) => list.map((v) => (typeof v === 'object' ? v : { value: v, label: v }));
    const FIELDS = [
      { key: 'floor', label: 'Floor', kind: 'multi', options: opts([1, 2, 3, 4].map((f) => ({ value: String(f), label: 'Floor ' + f }))), get: (r) => String(r.floor) },
      { key: 'status', label: 'Status', kind: 'multi', options: opts(Object.keys(STATUS_BADGE).map((k) => ({ value: k, label: FBd.ROOM_STATUS_LABEL[k] || k }))), get: (r) => r.status },
      { key: 'type', label: 'Room type', kind: 'multi', options: opts([...new Set(TYPES)]), get: (r) => r.type },
      { key: 'sqft', label: 'Area (sq ft)', kind: 'number', get: (r) => r.sqft },
      { key: 'occupant', label: 'Occupant', kind: 'text', get: (r) => (r.occupant === '—' ? '' : r.occupant) },
      { key: 'rent', label: 'Monthly rent (₹)', kind: 'number', get: (r) => r.rent },
      { key: 'leaseEnd', label: 'Lease end', kind: 'date', get: (r) => daysTo(r.leaseEnd) },
      { key: 'tickets', label: 'Open tickets', kind: 'number', get: (r) => r.tickets },
      { key: 'energy', label: 'Energy use (kWh / mo)', kind: 'number', get: (r) => r.energy },
      { key: 'serviced', label: 'Last serviced', kind: 'date-past', get: (r) => -daysTo(r.serviced) }
    ];
    const PRESETS = [
      { key: 'vacant', label: 'Vacant rooms', test: (r) => r.status === 'available' },
      { key: 'leaseSoon', label: 'Leases ending in 60 days', test: (r) => { const d = daysTo(r.leaseEnd); return d !== null && d >= 0 && d <= 60; } },
      { key: 'tickets', label: 'Rooms with open tickets', test: (r) => r.tickets > 0 },
      { key: 'energy', label: 'High energy use (> 2,000 kWh)', test: (r) => r.energy > 2000 },
      { key: 'service', label: 'Not serviced in 90 days', test: (r) => -daysTo(r.serviced) > 90 }
    ];
    const OPS = {
      multi: [['is', 'is'], ['isnt', "isn't"]],
      number: [['gte', '≥'], ['lte', '≤'], ['eq', '='], ['between', 'between']],
      text: [['contains', 'contains'], ['empty', 'is empty'], ['notempty', 'is not empty']],
      date: [['next', 'in the next (days)'], ['expired', 'already expired'], ['none', 'no lease']],
      'date-past': [['within', 'within last (days)'], ['over', 'more than (days) ago']]
    };
    const needsValue = (op) => !['empty', 'notempty', 'expired', 'none'].includes(op);

    let applied = { presets: [], conds: [], match: 'all' };
    const quick = { floor: 'all', status: 'all' };

    function testCond(r, c) {
      const f = FIELDS.find((x) => x.key === c.key); const v = f.get(r);
      const a = Number(c.a), b = Number(c.b);
      switch (c.op) {
        case 'is': return c.vals.length ? c.vals.includes(v) : true;
        case 'isnt': return !c.vals.includes(v);
        case 'gte': return c.a === '' || v >= a;
        case 'lte': return c.a === '' || v <= a;
        case 'eq': return c.a === '' || v === a;
        case 'between': return (c.a === '' || v >= a) && (c.b === '' || v <= b);
        case 'contains': return !c.a || v.toLowerCase().includes(String(c.a).toLowerCase());
        case 'empty': return !v;
        case 'notempty': return !!v;
        case 'next': return v !== null && v >= 0 && (c.a === '' || v <= a);
        case 'expired': return v !== null && v < 0;
        case 'none': return v === null;
        case 'within': return c.a === '' || v <= a;
        case 'over': return c.a === '' || v > a;
      }
      return true;
    }
    function passesCustom(r) {
      const tests = applied.presets.map((k) => PRESETS.find((p) => p.key === k).test(r)).concat(applied.conds.map((c) => testCond(r, c)));
      if (!tests.length) return true;
      return applied.match === 'any' ? tests.some(Boolean) : tests.every(Boolean);
    }
    const isVisible = (r) => (quick.floor === 'all' || String(r.floor) === quick.floor) &&
      (quick.status === 'all' || r.status === quick.status) && passesCustom(r);
    const visibleRooms = () => ROOMS.filter(isVisible);
    const anyActive = () => quick.floor !== 'all' || quick.status !== 'all' || applied.presets.length || applied.conds.length;

    const tv = Facilio.tableView({
      mount: $('#bld-tv'), title: 'Room Report', noun: 'rooms', exportName: 'building-room-report',
      data: () => ROOMS, search: ['id', 'occupant', 'type'], searchPlaceholder: 'Search room, occupant or type…',
      pageSize: 10, expandable: true,
      filters: [{ key: 'custom', label: 'Custom', hidden: true, options: ['on'], match: (r) => isVisible(r) }],
      columns: [
        { label: 'Room', strong: true, render: (r) => 'Room ' + r.id, exportValue: (r) => 'Room ' + r.id },
        { label: 'Floor', render: (r) => 'Floor ' + r.floor, exportValue: (r) => r.floor },
        { label: 'Type', key: 'type' },
        { label: 'Area', key: 'area' },
        { label: 'Occupant', key: 'occupant' },
        { label: 'Rent / mo', render: (r) => inr(r.rent), exportValue: (r) => r.rent },
        { label: 'Lease ends', render: (r) => dt(r.leaseEnd), exportValue: (r) => r.leaseEnd },
        { label: 'Status', render: (r) => `<span class="room-badge ${STATUS_BADGE[r.status] || ''}">${FBd.ROOM_STATUS_LABEL[r.status] || r.status}</span>`, exportValue: (r) => r.status }
      ],
      action: { label: (r) => (r.status === 'available' ? 'Allocate' : r.status === 'maintenance' ? 'Track repair' : 'View room'), onClick: (r) => { window.location.href = `buildings-room-detail.html?room=${r.id}`; } }
    });
    const refresh = () => { tv.setFilter('custom', anyActive() ? 'on' : 'all'); renderChips(); };

    /* ---- Quick filters (the Floor / Status card) ------------------------ */
    $('#filter-bld-floor').addEventListener('change', (e) => { quick.floor = e.target.value; refresh(); });
    $('#filter-bld-status').addEventListener('change', (e) => { quick.status = e.target.value; refresh(); });
    $('#bld-clear-filters').addEventListener('click', (e) => {
      e.preventDefault(); quick.floor = quick.status = 'all';
      $('#filter-bld-floor').value = 'all'; $('#filter-bld-status').value = 'all';
      applied = { presets: [], conds: [], match: 'all' }; refresh();
    });

    function condText(c) {
      const f = FIELDS.find((x) => x.key === c.key); const op = OPS[f.kind].find((o) => o[0] === c.op)[1];
      if (f.kind === 'multi') return `${f.label} ${op} ${c.vals.map((v) => (f.options.find((o) => String(o.value) === v) || {}).label).join(', ') || 'any'}`;
      if (!needsValue(c.op)) return `${f.label} ${op}`;
      return `${f.label} ${op.replace(' (days)', '')} ${c.a}${c.op === 'between' ? ' – ' + c.b : ''}${f.kind.startsWith('date') ? ' days' : ''}`;
    }
    function renderChips() {
      const n = applied.presets.length + applied.conds.length;
      const cnt = $('#bld-more-count'); cnt.hidden = !n; cnt.textContent = n;
      const box = $('#bld-active-chips'); box.hidden = !n;
      box.innerHTML = n ? `<span class="rp-chips__lbl">Custom · match ${applied.match}</span>` +
        applied.presets.map((k) => `<span class="rp-chip">${PRESETS.find((p) => p.key === k).label}<button type="button" data-rm-preset="${k}" aria-label="Remove">×</button></span>`).join('') +
        applied.conds.map((c, i) => `<span class="rp-chip">${condText(c)}<button type="button" data-rm-cond="${i}" aria-label="Remove">×</button></span>`).join('') : '';
    }
    $('#bld-active-chips').addEventListener('click', (e) => {
      const p = e.target.closest('[data-rm-preset]'); const c = e.target.closest('[data-rm-cond]');
      if (p) applied.presets = applied.presets.filter((k) => k !== p.dataset.rmPreset);
      else if (c) applied.conds.splice(Number(c.dataset.rmCond), 1); else return;
      refresh();
    });

    /* ---- Drawer ---------------------------------------------------------- */
    const drawer = $('#rp-filter-drawer'); const overlay = $('#rp-filter-overlay'); const body = $('#rp-drawer-body');
    function condRow(f, c) {
      const ops = OPS[f.kind]; const op = c ? c.op : ops[0][0];
      const valHtml = f.kind === 'multi'
        ? `<div class="rp-cond__opts">${f.options.map((o) => `<label class="rp-opt"><input type="checkbox" value="${o.value}" ${c && c.vals.includes(String(o.value)) ? 'checked' : ''}/> ${o.label}</label>`).join('')}</div>`
        : f.kind === 'text'
          ? `<input type="text" class="rp-in" data-a placeholder="Type a name…" value="${c ? c.a : ''}" />`
          : `<div class="rp-cond__nums"><input type="number" class="rp-in" data-a placeholder="${f.kind.startsWith('date') ? 'Days' : 'Value'}" value="${c ? c.a : ''}" /><span class="rp-and" ${op === 'between' ? '' : 'hidden'}>and</span><input type="number" class="rp-in" data-b placeholder="Value" value="${c ? c.b : ''}" ${op === 'between' ? '' : 'hidden'} /></div>`;
      return `<div class="rp-cond"><select class="rp-in rp-op" data-op>${ops.map((o) => `<option value="${o[0]}" ${o[0] === op ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
        <div class="rp-cond__val" ${needsValue(op) ? '' : 'hidden'}>${valHtml}</div></div>`;
    }
    function buildDrawer() {
      body.innerHTML = `
        <section class="rp-group" data-group="presets"><h3>System defined filters</h3>
          ${PRESETS.map((p) => `<label class="rp-field" data-label="${p.label.toLowerCase()}"><input type="checkbox" data-preset="${p.key}" ${applied.presets.includes(p.key) ? 'checked' : ''}/> <span>${p.label}</span><em>${ROOMS.filter(p.test).length}</em></label>`).join('')}
        </section>
        <section class="rp-group" data-group="fields"><h3>Filter by fields</h3>
          ${FIELDS.map((f) => { const c = applied.conds.find((x) => x.key === f.key); return `<div class="rp-fieldwrap ${c ? 'is-on' : ''}" data-field="${f.key}" data-label="${f.label.toLowerCase()}">
            <label class="rp-field"><input type="checkbox" data-field-on ${c ? 'checked' : ''}/> <span>${f.label}</span></label>
            ${condRow(f, c)}</div>`; }).join('')}
        </section>
        <p class="rp-empty" hidden>No fields match your search.</p>`;
      drawer.querySelectorAll('input[name="rp-match"]').forEach((i) => { i.checked = i.value === applied.match; });
      $('#rp-field-search').value = '';
    }
    body.addEventListener('change', (e) => {
      const wrap = e.target.closest('.rp-fieldwrap');
      if (e.target.matches('[data-field-on]')) wrap.classList.toggle('is-on', e.target.checked);
      if (e.target.matches('[data-op]')) {
        const op = e.target.value; wrap.querySelector('.rp-cond__val').hidden = !needsValue(op);
        wrap.querySelectorAll('.rp-and, [data-b]').forEach((x) => { x.hidden = op !== 'between'; });
      }
    });
    $('#rp-field-search').addEventListener('input', (e) => {
      const t = e.target.value.trim().toLowerCase(); let shown = 0;
      body.querySelectorAll('[data-label]').forEach((el) => { const ok = !t || el.dataset.label.includes(t); el.hidden = !ok; if (ok) shown++; });
      body.querySelectorAll('.rp-group').forEach((g) => { g.hidden = !g.querySelector('[data-label]:not([hidden])'); });
      body.querySelector('.rp-empty').hidden = !!shown;
    });
    function openDrawer() {
      buildDrawer(); drawer.classList.add('is-open'); overlay.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden'; setTimeout(() => $('#rp-field-search').focus(), 250);
    }
    function closeDrawer() {
      drawer.classList.remove('is-open'); overlay.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = ''; $('#bld-more-filters').focus();
    }
    $('#bld-more-filters').addEventListener('click', openDrawer);
    overlay.addEventListener('click', closeDrawer);
    drawer.querySelectorAll('[data-rp-cancel]').forEach((b) => b.addEventListener('click', closeDrawer));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer(); });
    $('#rp-apply').addEventListener('click', () => {
      const presets = [...body.querySelectorAll('[data-preset]:checked')].map((i) => i.dataset.preset);
      const conds = [...body.querySelectorAll('.rp-fieldwrap.is-on')].map((w) => ({
        key: w.dataset.field, op: w.querySelector('[data-op]').value,
        vals: [...w.querySelectorAll('.rp-opt input:checked')].map((i) => i.value),
        a: (w.querySelector('[data-a]') || {}).value || '', b: (w.querySelector('[data-b]') || {}).value || ''
      }));
      applied = { presets, conds, match: (drawer.querySelector('input[name="rp-match"]:checked') || {}).value || 'all' };
      closeDrawer(); refresh();
      const n = visibleRooms().length;
      Facilio.toast.success('Filter applied', `${n} of ${ROOMS.length} rooms match your custom report.`);
    });

    refresh();
  })();

  /* =========================================================================
     COMPANIES TAB — reads window.FacilioCompanies
  ========================================================================= */
  (function companiesTab() {
    const FC = window.FacilioCompanies;
    if (!FC) return;
    const s = FC.computeStats();
    $('#cmp-stat-total').textContent = s.total;
    $('#cmp-stat-active').textContent = s.active;
    $('#cmp-stat-active-foot').textContent = `${s.activePct}% of total`;
    $('#cmp-stat-new').textContent = s.newThisMonth;
    $('#cmp-stat-pending').textContent = FC.fmtLakh(s.pendingTotal);
    $('#cmp-stat-pending-foot').textContent = `${s.pendingCount} companies`;

    const filters = { industry: 'all', status: 'all', payment: 'all', search: '' };
    function filteredCompanies() {
      return FC.COMPANIES.filter((c) => {
        if (filters.industry !== 'all' && c.industry !== filters.industry) return false;
        if (filters.status !== 'all' && c.status !== filters.status) return false;
        if (filters.payment !== 'all' && c.payment !== filters.payment) return false;
        if (filters.search && !c.name.toLowerCase().includes(filters.search.toLowerCase())) return false;
        return true;
      });
    }
    const table = makeTable({
      tbodySelector: '#cmp-tbody', paginationSelector: '#cmp-pagination', selectAllSelector: '#cmp-select-all',
      countLabelSelector: '#cmp-count-label', colspan: 7, getRows: filteredCompanies,
      renderRow: (c) => `<tr>
        <td class="col-check"><input type="checkbox" data-row-check /></td>
        <td class="strong">${c.name}</td>
        <td>${c.industry}</td>
        <td>${FC.locLabel(c)}</td>
        <td>${c.employees}</td>
        <td>${c.payment === 'pending' ? `<span class="room-badge room-badge--maintenance">Pending ${FC.fmtLakh(c.pendingLakh)}</span>` : '<span class="room-badge room-badge--available">Paid</span>'}</td>
        <td>${FC.fmtMonthYear(c.renewal)}</td>
      </tr>`
    });
    const industries = Array.from(new Set(FC.COMPANIES.map(c => c.industry))).sort();
    $('#filter-cmp-industry').innerHTML = '<option value="all">All Industries</option>' + industries.map(i => `<option value="${i}">${i}</option>`).join('');
    $('#filter-cmp-industry').addEventListener('change', (e) => { filters.industry = e.target.value; table.resetPage(); table.render(); });
    $('#filter-cmp-status').addEventListener('change', (e) => { filters.status = e.target.value; table.resetPage(); table.render(); });
    $('#filter-cmp-payment').addEventListener('change', (e) => { filters.payment = e.target.value; table.resetPage(); table.render(); });
    $('#cmp-search').addEventListener('input', (e) => { filters.search = e.target.value; table.resetPage(); table.render(); });
    $('#cmp-clear-filters').addEventListener('click', (e) => {
      e.preventDefault(); filters.industry = 'all'; filters.status = 'all'; filters.payment = 'all'; filters.search = '';
      $('#filter-cmp-industry').value = 'all'; $('#filter-cmp-status').value = 'all'; $('#filter-cmp-payment').value = 'all'; $('#cmp-search').value = '';
      table.resetPage(); table.render();
    });
    $('#cmp-export-csv').addEventListener('click', () => Facilio.toast.success('Exported', 'Companies report exported as CSV.'));
    table.render();
  })();

  /* =========================================================================
     PAYMENTS TAB — reads window.FP
  ========================================================================= */
  (function paymentsTab() {
    const FP = window.FP;
    if (!FP) return;
    const s = FP.computeStats();
    $('#pay-stat-collected').textContent = FP.fmtLakh(s.totalCollected);
    $('#pay-stat-pending').textContent = FP.fmtLakh(s.pendingAmt);
    $('#pay-stat-overdue').textContent = FP.fmtLakh(s.overdueAmt);
    $('#pay-stat-rate').textContent = `${s.collectionRate}%`;

    const filters = { status: 'all', method: 'all', search: '' };
    function filteredPayments() {
      return FP.PAYMENTS.filter((p) => {
        if (filters.status !== 'all' && p.status !== filters.status) return false;
        if (filters.method !== 'all' && p.method !== filters.method) return false;
        if (filters.search && !(`${p.tenant} ${p.id}`.toLowerCase().includes(filters.search.toLowerCase()))) return false;
        return true;
      });
    }
    const table = makeTable({
      tbodySelector: '#pay-tbody', paginationSelector: '#pay-pagination', selectAllSelector: '#pay-select-all',
      countLabelSelector: '#pay-count-label', colspan: 6, getRows: filteredPayments,
      renderRow: (p) => `<tr>
        <td class="col-check"><input type="checkbox" data-row-check /></td>
        <td class="strong">${p.id.replace('pay-', 'PAY-')}</td>
        <td>${p.tenant}</td>
        <td class="num">${FP.fmtCurrency(p.amount)}</td>
        <td>${p.method}</td>
        <td>${FP.statusBadge(p.status)}</td>
      </tr>`
    });
    $('#filter-pay-status').addEventListener('change', (e) => { filters.status = e.target.value; table.resetPage(); table.render(); });
    $('#filter-pay-method').addEventListener('change', (e) => { filters.method = e.target.value; table.resetPage(); table.render(); });
    $('#pay-search').addEventListener('input', (e) => { filters.search = e.target.value; table.resetPage(); table.render(); });
    $('#pay-clear-filters').addEventListener('click', (e) => {
      e.preventDefault(); filters.status = 'all'; filters.method = 'all'; filters.search = '';
      $('#filter-pay-status').value = 'all'; $('#filter-pay-method').value = 'all'; $('#pay-search').value = '';
      table.resetPage(); table.render();
    });
    $('#pay-export-csv').addEventListener('click', () => Facilio.toast.success('Exported', 'Payments report exported as CSV.'));
    table.render();
  })();

  /* =========================================================================
     QUOTATIONS TAB — reads window.FacilioQuotations
  ========================================================================= */
  (function quotationsTab() {
    const FQ = window.FacilioQuotations;
    if (!FQ) return;
    const s = FQ.computeStats();
    $('#quo-stat-total').textContent = s.total;
    $('#quo-stat-value').textContent = FQ.fmtLarge(s.totalValue);
    $('#quo-stat-negotiation').textContent = s.negotiations;
    $('#quo-stat-ready').textContent = s.ready;
    $('#quo-stat-conversion').textContent = `${s.conversion}%`;

    const filters = { stage: 'all', search: '' };
    function filteredQuotes() {
      return FQ.QUOTATIONS.filter((q) => {
        if (filters.stage !== 'all' && q.stage !== filters.stage) return false;
        if (filters.search && !(`${q.customer} ${q.no}`.toLowerCase().includes(filters.search.toLowerCase()))) return false;
        return true;
      });
    }
    const table = makeTable({
      tbodySelector: '#quo-tbody', paginationSelector: '#quo-pagination', selectAllSelector: '#quo-select-all',
      countLabelSelector: '#quo-count-label', colspan: 7, getRows: filteredQuotes,
      renderRow: (q) => `<tr>
        <td class="col-check"><input type="checkbox" data-row-check /></td>
        <td class="strong">${q.no}</td>
        <td>${q.customer}</td>
        <td>${q.building} · ${q.floor}</td>
        <td class="num">${FQ.fmtCurrency(FQ.computeTotals(q).grandTotal)}</td>
        <td>${FQ.stageBadge(q.stage)}</td>
        <td>${q.owner}</td>
      </tr>`
    });
    $('#filter-quo-stage').addEventListener('change', (e) => { filters.stage = e.target.value; table.resetPage(); table.render(); });
    $('#quo-search').addEventListener('input', (e) => { filters.search = e.target.value; table.resetPage(); table.render(); });
    $('#quo-clear-filters').addEventListener('click', (e) => {
      e.preventDefault(); filters.stage = 'all'; filters.search = '';
      $('#filter-quo-stage').value = 'all'; $('#quo-search').value = '';
      table.resetPage(); table.render();
    });
    $('#quo-export-csv').addEventListener('click', () => Facilio.toast.success('Exported', 'Quotations report exported as CSV.'));
    table.render();
  })();

  /* =========================================================================
     TAB SWITCHING
  ========================================================================= */
  $$('[data-tab-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('[data-tab-btn]').forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      $$('.report-tab-panel').forEach(p => p.classList.toggle('is-active', p.id === `tab-panel-${btn.dataset.tabBtn}`));
    });
  });
  /* Opens on Buildings by default; ?tab=leads (etc.) deep-links another tab. */
  const wantTab = new URLSearchParams(location.search).get('tab');
  const tabBtn = wantTab && document.querySelector(`[data-tab-btn="${wantTab}"]`);
  if (tabBtn) tabBtn.click();
})();
