/* Facilio — Parking module (05 · Parking) shared script.
   Serves both parking.html (Overview) and parking-allocate.html (Allocate Parking).
   Self-guards on each page's root id so it's safe to include on both pages. */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---- Authoritative dataset -------------------------------------------
     Figma's Parking overview mock had internally inconsistent numbers
     (header said "Total slot 250" / "Across 2 Basements" while the sample
     table rows referenced a "Level G" and only 4 of "120" spots). As with
     Buildings and Spaces, one consistent 40-slot dataset drives every
     stat and table row here; every header figure is computed live from it. */

  const slots = [
    // ---- Level B1 · Zone A (2 Wheeler) ----
    { id: 'B1-A01', label: 'A01', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'available', isEV: false, priceHour: 25 },
    { id: 'B1-A02', label: 'A02', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'available', isEV: true, priceHour: 25 },
    { id: 'B1-A03', label: 'A03', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'available', isEV: false, priceHour: 25 },
    { id: 'B1-A04', label: 'A04', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 25, tenant: 'Ravi Kumar', allocatedDate: '2026-03-12', paymentStatus: 'pending' },
    { id: 'B1-A05', label: 'A05', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 25, tenant: 'Anjali Verma', allocatedDate: '2026-02-18', paymentStatus: 'paid' },
    { id: 'B1-A06', label: 'A06', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'reserved', isEV: false, priceHour: 25, requestedBy: 'Rahul Sen (pending)' },
    { id: 'B1-A07', label: 'A07', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'available', isEV: true, priceHour: 25 },
    { id: 'B1-A08', label: 'A08', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'blocked', isEV: false, priceHour: 25, blockedReason: 'Ceiling leak repair' },
    { id: 'B1-A09', label: 'A09', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 25, tenant: 'Suresh Babu', allocatedDate: '2026-04-02', paymentStatus: 'pending' },
    { id: 'B1-A10', label: 'A10', zoneId: 'P-A', level: 'B1', levelLabel: 'Level B1', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 25, tenant: 'Meena Iyer', allocatedDate: '2026-01-22', paymentStatus: 'paid' },

    // ---- Level B1 · Zone C (4 Wheeler) ----
    { id: 'B1-C01', label: 'C01', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'available', isEV: false, priceHour: 50 },
    { id: 'B1-C02', label: 'C02', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'available', isEV: false, priceHour: 50 },
    { id: 'B1-C03', label: 'C03', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 50, tenant: 'Nova Tech', allocatedDate: '2026-02-05', paymentStatus: 'paid' },
    { id: 'B1-C04', label: 'C04', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 50, tenant: 'Vertex Systems', allocatedDate: '2026-01-14', paymentStatus: 'paid' },
    { id: 'B1-C05', label: 'C05', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 50, tenant: 'XYZ Ltd', allocatedDate: '2026-03-30', paymentStatus: 'paid' },
    { id: 'B1-C06', label: 'C06', zoneId: 'P-C', level: 'B1', levelLabel: 'Level B1', vehicleType: '4w', status: 'maintenance', isEV: false, priceHour: 50, maintenanceNote: 'Resurfacing works' },

    // ---- Level B2 · Zone B (2 Wheeler) ----
    { id: 'B2-B01', label: 'B01', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'available', isEV: false, priceHour: 20 },
    { id: 'B2-B02', label: 'B02', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'available', isEV: false, priceHour: 20 },
    { id: 'B2-B03', label: 'B03', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 20, tenant: 'Vikram Shah', allocatedDate: '2026-05-08', paymentStatus: 'paid' },
    { id: 'B2-B04', label: 'B04', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 20, tenant: 'Pooja Nair', allocatedDate: '2026-06-01', paymentStatus: 'pending' },
    { id: 'B2-B05', label: 'B05', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 20, tenant: 'Arjun Rao', allocatedDate: '2026-04-19', paymentStatus: 'paid' },
    { id: 'B2-B06', label: 'B06', zoneId: 'P-B', level: 'B2', levelLabel: 'Level B2', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 20, tenant: 'Kiran Das', allocatedDate: '2026-05-27', paymentStatus: 'paid' },

    // ---- Level B2 · Zone D (4 Wheeler) ----
    { id: 'B2-D01', label: 'D01', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'available', isEV: false, priceHour: 40 },
    { id: 'B2-D02', label: 'D02', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'available', isEV: false, priceHour: 40 },
    { id: 'B2-D03', label: 'D03', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 40, tenant: 'Coral Wave Media', allocatedDate: '2026-02-27', paymentStatus: 'paid' },
    { id: 'B2-D04', label: 'D04', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 40, tenant: 'Global Freight Co.', allocatedDate: '2026-03-16', paymentStatus: 'pending' },
    { id: 'B2-D05', label: 'D05', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 40, tenant: 'Bright Solutions', allocatedDate: '2026-01-30', paymentStatus: 'paid' },
    { id: 'B2-D06', label: 'D06', zoneId: 'P-D', level: 'B2', levelLabel: 'Level B2', vehicleType: '4w', status: 'reserved', isEV: false, priceHour: 40, requestedBy: 'Silverline Exports (pending)' },

    // ---- Level G · Zone E (2 Wheeler) ----
    { id: 'G-E01', label: 'E01', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'available', isEV: false, priceHour: 15 },
    { id: 'G-E02', label: 'E02', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 15, tenant: 'Neha Joshi', allocatedDate: '2026-04-11', paymentStatus: 'paid' },
    { id: 'G-E03', label: 'E03', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'occupied', isEV: false, priceHour: 15, tenant: 'Rohit Malhotra', allocatedDate: '2026-05-03', paymentStatus: 'paid' },
    { id: 'G-E04', label: 'E04', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'maintenance', isEV: false, priceHour: 15, maintenanceNote: 'Line re-painting' },
    { id: 'G-E05', label: 'E05', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'maintenance', isEV: false, priceHour: 15, maintenanceNote: 'Line re-painting' },
    { id: 'G-E06', label: 'E06', zoneId: 'P-E', level: 'G', levelLabel: 'Level G', vehicleType: '2w', status: 'reserved', isEV: false, priceHour: 15, requestedBy: 'Divya Menon (pending)' },

    // ---- Level G · Zone F (4 Wheeler) ----
    { id: 'G-F01', label: 'F01', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'available', isEV: false, priceHour: 35 },
    { id: 'G-F02', label: 'F02', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 35, tenant: 'Nimbus Retail', allocatedDate: '2026-06-09', paymentStatus: 'pending' },
    { id: 'G-F03', label: 'F03', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'occupied', isEV: false, priceHour: 35, tenant: 'ABC Technologies Pvt. Ltd.', allocatedDate: '2026-02-14', paymentStatus: 'paid' },
    { id: 'G-F04', label: 'F04', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'reserved', isEV: false, priceHour: 35, requestedBy: 'Prime Capital Partners (pending)' },
    { id: 'G-F05', label: 'F05', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'blocked', isEV: false, priceHour: 35, blockedReason: 'Fire exit clearance issue' },
    { id: 'G-F06', label: 'F06', zoneId: 'P-F', level: 'G', levelLabel: 'Level G', vehicleType: '4w', status: 'vip', isEV: false, priceHour: 60, tenant: 'Reserved — Executive parking' },
  ];

  const STATUS_LABEL = {
    available: 'Available', occupied: 'Occupied', maintenance: 'Maintenance',
    reserved: 'Reserved', blocked: 'Blocked', vip: 'VIP'
  };
  const MONTHLY_RATE = { '2w': 800, '4w': 2000 };

  function statusBadge(status) {
    const cls = { available: 'available', occupied: 'occupied', maintenance: 'maintenance', reserved: 'reserved', blocked: 'blocked', vip: 'vip' }[status] || 'available';
    return `<span class="room-badge room-badge--${cls}">${STATUS_LABEL[status]}</span>`;
  }
  function vehicleLabel(vt) { return vt === '2w' ? '2 Wheeler' : '4 Wheeler'; }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  }
  function fmtCurrency(n) { return '₹' + n.toLocaleString('en-IN'); }

  function computeStats() {
    const total = slots.length;
    const by = (pred) => slots.filter(pred);
    const twoW = by(s => s.vehicleType === '2w');
    const fourW = by(s => s.vehicleType === '4w');
    const available = by(s => s.status === 'available');
    const occupied = by(s => s.status === 'occupied');
    const reserved = by(s => s.status === 'reserved');
    const pendingPayment = by(s => s.status === 'occupied' && s.paymentStatus === 'pending');
    const pendingAmount = pendingPayment.reduce((sum, s) => sum + MONTHLY_RATE[s.vehicleType], 0);
    const occupancyRate = total ? Math.round((occupied.length / total) * 1000) / 10 : 0;
    return {
      total, twoWTotal: twoW.length, fourWTotal: fourW.length,
      available, occupied, reserved, pendingPayment, pendingAmount, occupancyRate,
      availableTwoW: available.filter(s => s.vehicleType === '2w').length,
      availableFourW: available.filter(s => s.vehicleType === '4w').length,
      occupiedTwoW: occupied.filter(s => s.vehicleType === '2w').length,
      occupiedFourW: occupied.filter(s => s.vehicleType === '4w').length,
      reservedTwoW: reserved.filter(s => s.vehicleType === '2w').length,
      reservedFourW: reserved.filter(s => s.vehicleType === '4w').length,
    };
  }

  window.FacilioParking = { slots, STATUS_LABEL, MONTHLY_RATE, statusBadge, vehicleLabel, fmtDate, fmtCurrency, computeStats };

  /* =======================================================================
     OVERVIEW PAGE (#parking-app)
  ======================================================================= */
  if ($('#parking-app')) {
    let ovLevel = 'all', ovType = 'all', ovStatus = 'all', ovVehicle = 'all', ovSearch = '';

    function applyAllocationFromQuery() {
      const params = new URLSearchParams(location.search);
      const allocated = params.get('allocated');
      const customer = params.get('customer');
      if (allocated) {
        const ids = allocated.split(',');
        ids.forEach(id => {
          const sp = slots.find(s => s.id === id);
          if (sp) {
            sp.status = 'occupied';
            sp.tenant = customer || sp.tenant;
            sp.allocatedDate = new Date().toISOString().slice(0, 10);
            sp.paymentStatus = 'pending';
          }
        });
        Facilio.toast.success('Parking allocated', `${ids.length} slot${ids.length > 1 ? 's' : ''} allocated to ${customer || 'the customer'}.`);
        const url = new URL(location.href);
        url.searchParams.delete('allocated');
        url.searchParams.delete('customer');
        history.replaceState({}, '', url);
      }
    }

    function renderOverviewStats() {
      const s = computeStats();
      $('#stat-total-slot').textContent = s.total;
      $('#stat-requested').textContent = s.reserved.length;
      $('#stat-requested-2w').textContent = s.reservedTwoW;
      $('#stat-requested-4w').textContent = s.reservedFourW;
      $('#stat-available').textContent = s.available.length;
      $('#stat-available-2w').textContent = s.availableTwoW;
      $('#stat-available-4w').textContent = s.availableFourW;
      $('#stat-occupied').textContent = s.occupied.length;
      $('#stat-occupied-2w').textContent = s.occupiedTwoW;
      $('#stat-occupied-4w').textContent = s.occupiedFourW;
      $('#stat-payment-pending').textContent = fmtCurrency(s.pendingAmount);
      $('#stat-payment-note').textContent = `${s.pendingPayment.length} slot${s.pendingPayment.length === 1 ? '' : 's'} due`;
      $('#stat-occupancy-rate').textContent = s.occupancyRate + '%';
    }

    let parkTV = null;
    const KPI_FILTER = { all: {}, reserved: { status: 'reserved' }, available: { status: 'available' }, occupied: { status: 'occupied' }, pending: { status: 'occupied', payment: 'pending' }, rate: { status: 'occupied' } };
    function renderOverviewTable() {
      if (parkTV) { parkTV.render(); return; }
      const mount = $('#parking-tv'); if (!mount || !Facilio.tableView) return;
      parkTV = Facilio.tableView({
        mount, title: 'Parking spots', noun: 'parking spots', exportName: 'skyline-parking', pageSize: 10, expandable: true,
        onExpand: (on) => { $('#parking-app').classList.toggle('is-tv-focus', on); },
        data: () => slots, search: ['label', 'zoneId', 'tenant'], searchPlaceholder: 'Search slot, zone or tenant…',
        columns: [
          { label: 'ZONE ID', key: 'zoneId', strong: true },
          { label: 'LEVEL', key: 'levelLabel' },
          { label: 'VEHICLE TYPE', key: 'vehicleType', render: (sp) => vehicleLabel(sp.vehicleType), exportValue: (sp) => vehicleLabel(sp.vehicleType) },
          { label: 'SLOT NO', key: 'label', strong: true, render: (sp) => `${sp.label}${sp.isEV ? ' <span class="ev-tag">EV</span>' : ''}` },
          { label: 'STATUS', key: 'status', render: (sp) => statusBadge(sp.status), exportValue: (sp) => STATUS_LABEL[sp.status] },
          { label: 'ALLOCATED TO', key: 'tenant', render: (sp) => sp.tenant ? `<span class="tv-strong" style="font-weight:500">${sp.tenant}</span>${sp.paymentStatus === 'pending' ? '<br><small style="color:var(--color-warning);font-weight:600">Payment pending</small>' : ''}` : (sp.requestedBy ? `<small style="color:var(--color-text-soft)">${sp.requestedBy}</small>` : '<span style="color:var(--color-text-faint)">—</span>'), exportValue: (sp) => sp.tenant || sp.requestedBy || '—' },
          { label: 'ALLOCATED DATE', key: 'allocatedDate', render: (sp) => fmtDate(sp.allocatedDate), exportValue: (sp) => fmtDate(sp.allocatedDate) },
          { label: 'PRICING', key: 'priceHour', render: (sp) => `${fmtCurrency(sp.priceHour)}/hr`, exportValue: (sp) => `${fmtCurrency(sp.priceHour)}/hr` }
        ],
        filters: [
          { key: 'level', hidden: true, label: 'All levels', options: ['G', 'B1', 'B2'] },
          { key: 'status', label: 'All status', options: Object.keys(STATUS_LABEL).filter((k) => slots.some((x) => x.status === k)).map((k) => ({ value: k, label: STATUS_LABEL[k] })) },
          { key: 'vehicleType', label: 'All vehicles', options: [{ value: '2w', label: '2 Wheeler' }, { value: '4w', label: '4 Wheeler' }] },
          { key: 'payment', label: 'Any payment', options: [{ value: 'pending', label: 'Payment pending' }, { value: 'paid', label: 'Paid' }], match: (sp, v) => sp.paymentStatus === v },
          { key: 'ev', label: 'EV & regular', options: [{ value: 'ev', label: 'EV charging only' }, { value: 'regular', label: 'Regular only' }], match: (sp, v) => v === 'ev' ? !!sp.isEV : !sp.isEV }
        ],
        action: {
          label: (sp) => sp.status === 'available' ? 'Allocate' : sp.status === 'reserved' ? 'Approve' : sp.paymentStatus === 'pending' ? 'Collect' : 'View',
          onClick: (sp, b, api) => {
            if (sp.status === 'available') { window.location.href = `parking-allocate.html?slot=${sp.id}`; return; }
            if (sp.status === 'reserved') { sp.status = 'occupied'; sp.tenant = (sp.requestedBy || 'Tenant').replace(' (pending)', ''); delete sp.requestedBy; sp.allocatedDate = new Date().toISOString().slice(0, 10); sp.paymentStatus = 'pending'; renderOverviewStats(); api.render(); Facilio.toast.success('Request approved', `Slot ${sp.label} allocated to ${sp.tenant}.`); return; }
            if (sp.paymentStatus === 'pending') { sp.paymentStatus = 'paid'; renderOverviewStats(); api.render(); Facilio.toast.success('Payment recorded', `${fmtCurrency(MONTHLY_RATE[sp.vehicleType])} received for slot ${sp.label}.`); return; }
            let detail = STATUS_LABEL[sp.status];
            if (sp.tenant) detail += ` · ${sp.tenant}`;
            if (sp.blockedReason) detail += ` · ${sp.blockedReason}`;
            if (sp.maintenanceNote) detail += ` · ${sp.maintenanceNote}`;
            Facilio.toast.info(`Slot ${sp.label} · ${sp.zoneId}`, `${sp.levelLabel}, ${vehicleLabel(sp.vehicleType)} — ${detail}.`);
          }
        },
        menu: (sp) => {
          const upd = (fn, msg) => (row, api) => { fn(); renderOverviewStats(); api.render(); Facilio.toast.success('Updated', msg); };
          const items = [{ label: 'View details', run: () => Facilio.toast.info(`Slot ${sp.label}`, `${sp.levelLabel} · ${vehicleLabel(sp.vehicleType)} · ${fmtCurrency(sp.priceHour)}/hr${sp.isEV ? ' · EV charging' : ''}`) }];
          if (sp.status === 'occupied') {
            items.push({ label: 'Reassign slot', run: () => { window.location.href = 'parking-allocate.html'; } });
            if (sp.paymentStatus === 'pending') items.push({ label: 'Send payment reminder', run: () => Facilio.toast.success('Reminder sent', `${sp.tenant} was reminded about slot ${sp.label}.`) });
            items.push({ label: 'Release slot', run: upd(() => { sp.status = 'available'; delete sp.tenant; delete sp.allocatedDate; delete sp.paymentStatus; }, `Slot ${sp.label} is free again.`) });
          }
          if (sp.status === 'blocked' || sp.status === 'maintenance') items.push({ label: 'Mark as available', run: upd(() => { sp.status = 'available'; delete sp.blockedReason; }, `Slot ${sp.label} is available.`) });
          else if (sp.status !== 'occupied') items.push({ label: 'Mark under maintenance', run: upd(() => { sp.status = 'maintenance'; }, `Slot ${sp.label} moved to maintenance.`) });
          items.push('-');
          if (sp.status !== 'blocked') items.push({ label: 'Block slot', danger: true, run: (row, api) => Facilio.confirm({ title: `Block slot ${sp.label}?`, message: 'It won’t be offered for allocation until you unblock it.', variant: 'danger', confirmLabel: 'Block', onConfirm: upd(() => { sp.status = 'blocked'; sp.blockedReason = 'Blocked by admin'; delete sp.tenant; }, `Slot ${sp.label} blocked.`).bind(null, row, api) }) });
          return items;
        }
      });
    }

    function wireOverviewControls() {
      const topLevel = $('#parking-top-level-filter');
      if (topLevel) topLevel.addEventListener('change', (e) => parkTV && parkTV.setFilter('level', e.target.value));
      Facilio.kpiFilter({
        pro: true, cards: '#parking-app [data-kpi]', tv: parkTV,
        keys: ['status', 'vehicleType', 'payment', 'ev'], map: KPI_FILTER
      });
      /* Bike / car pills inside a KPI card: filter by that card's status + vehicle type */
      const subs = $$('#parking-app [data-sub-status]');
      subs.forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const on = !b.classList.contains('is-active');
        subs.forEach((x) => x.classList.remove('is-active'));
        $$('#parking-app [data-kpi]').forEach((c) => c.classList.remove('is-active'));
        parkTV.setFilter('payment', 'all'); parkTV.setFilter('ev', 'all');
        parkTV.setFilter('status', on ? b.dataset.subStatus : 'all');
        parkTV.setFilter('vehicleType', on ? b.dataset.subVeh : 'all');
        if (on) { b.classList.add('is-active'); b.closest('[data-kpi]').classList.add('is-active'); }
        const tv = $('#parking-tv'); tv.classList.remove('is-revealing-pro'); void tv.offsetWidth; tv.classList.add('is-revealing-pro');
        tv.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
      $('#parking-tv').addEventListener('change', (e) => { if (e.target.matches('[data-tv-filter]')) subs.forEach((x) => x.classList.remove('is-active')); });
      $$('#parking-app [data-kpi]').forEach((c) => c.addEventListener('click', () => subs.forEach((x) => x.classList.remove('is-active'))));
    }

    document.addEventListener('DOMContentLoaded', () => {
      applyAllocationFromQuery();
      renderOverviewStats();
      renderOverviewTable();
      wireOverviewControls();
      Facilio.motion.init($('#parking-app'));
    });
  }

  /* =======================================================================
     ALLOCATE PARKING PAGE (#parking-allocate-app)
  ======================================================================= */
  if ($('#parking-allocate-app')) {
    const request = {
      id: 'PK-2026-0182',
      company: 'ABC Technologies Pvt. Ltd.',
      verified: true,
      phone: '+91 98450 12233',
      email: 'facilities@abctech.com',
      required: { '2w': 1, '4w': 0 },
    };

    const state = {
      activeType: '2w',
      activeLevel: 'B1',
      selected: { '2w': [], '4w': [] }, confirmed: { '2w': '', '4w': '' },
    };

    function getParam(name) { return new URLSearchParams(location.search).get(name); }

    function levelsForType(type) {
      const set = new Set(slots.filter(s => s.vehicleType === type).map(s => s.level));
      return Array.from(set);
    }

    function renderRequiredCounts() {
      $('#required-2w').textContent = request.required['2w'];
      $('#required-4w').textContent = request.required['4w'];
    }

    function tileClass(sp) {
      if (state.selected[sp.vehicleType].includes(sp.id)) return 'selected';
      if (sp.status === 'available') return sp.isEV ? 'ev' : 'available';
      if (sp.status === 'occupied') return 'allocated';
      return sp.status; // reserved | blocked | vip | maintenance
    }
    function isSelectable(sp) { return sp.status === 'available'; }

    /* ---- Map view (2D blueprint / 3D tilt) of the same slots ---- */
    function realVeh(type, cx, cy, row) {
      const r = row ? 180 : 0;
      if (type === '2w') return `<g class="pa-real-only pa-rveh" transform="translate(${cx} ${cy}) rotate(${r})" filter="url(#pa-shadow)"><rect x="-6" y="-30" width="12" height="60" rx="6" fill="#2b2f36"/><rect x="-9" y="-12" width="18" height="26" rx="8" fill="var(--car)"/><rect x="-11" y="-24" width="22" height="4" rx="2" fill="#1b1e23"/><circle cx="0" cy="3" r="4" fill="#111"/></g>`;
      return `<g class="pa-real-only pa-rveh" transform="translate(${cx} ${cy}) rotate(${r})" filter="url(#pa-shadow)"><rect x="-23" y="-46" width="46" height="92" rx="12" fill="var(--car)"/><rect x="-19" y="-30" width="38" height="18" rx="5" fill="#1d2733"/><rect x="-18" y="-10" width="36" height="30" rx="4" fill="rgba(0,0,0,.12)"/><rect x="-19" y="22" width="38" height="12" rx="4" fill="#1d2733"/><rect x="-21" y="-45" width="8" height="4" rx="2" fill="#fff6c7"/><rect x="13" y="-45" width="8" height="4" rx="2" fill="#fff6c7"/><rect x="-21" y="41" width="8" height="3" rx="1.5" fill="#c0392b"/><rect x="13" y="41" width="8" height="3" rx="1.5" fill="#c0392b"/></g>`;
    }
    function renderSlotMap(list, type) {
      const host = $('#slot-map'); if (!host) return;
      const n = list.length, perRow = Math.ceil(n / 2) || 1;
      const bw = type === '2w' ? 58 : 84, bh = type === '2w' ? 96 : 130, gap = 10, lane = 90, pad = 70;
      const W = pad * 2 + perRow * bw + (perRow - 1) * gap, H = 60 + bh * 2 + lane + 60;
      const y1 = 60, y2 = y1 + bh + lane;
      const CARS = ['#c0392b', '#f4f4f4', '#2c3e50', '#7f8c8d', '#1f5fa8', '#d4ac0d', '#6c3483'];
      const bay = (sp, i) => {
        const row = i < perRow ? 0 : 1, col = row ? i - perRow : i;
        const x = pad + col * (bw + gap), y = row ? y2 : y1;
        const sel = state.selected[type].includes(sp.id);
        const k = sel ? 'sel' : sp.status === 'available' ? 'av' : sp.status === 'occupied' ? 'occ' : sp.status === 'reserved' ? 'res' : 'blk';
        const car = type === '2w'
          ? `<g transform="translate(${x + bw / 2} ${y + bh / 2 + (row ? 12 : -12)}) scale(.72)"><rect x="-8" y="-30" width="16" height="60" rx="8"/><circle cx="0" cy="-26" r="6"/><circle cx="0" cy="26" r="6"/></g>`
          : `<g transform="translate(${x + bw / 2} ${y + bh / 2 + (row ? 12 : -12)}) scale(.78)"><rect x="-24" y="-44" width="48" height="88" rx="12"/><rect x="-18" y="-28" width="36" height="18" rx="4" class="pa-glass"/><rect x="-18" y="16" width="36" height="14" rx="4" class="pa-glass"/></g>`;
        const carCol = CARS[(sp.label.charCodeAt(1) + i) % CARS.length];
        return `<g class="pa-bay pa-bay--${k}" style="--car:${carCol}" data-map-slot="${sp.id}" tabindex="0" role="button" aria-label="Slot ${sp.label}, ${sel ? 'selected' : STATUS_LABEL[sp.status]}">
          <rect x="${x}" y="${y}" width="${bw}" height="${bh}" class="pa-bay__box"/>
          ${k === 'occ' || k === 'res' ? `<g class="pa-veh pa-bp-only">${car}</g>${realVeh(type, x + bw / 2, y + bh / 2 + (row ? 10 : -10), row)}` : ''}
          <text x="${x + bw / 2}" y="${row ? y + 18 : y + bh - 8}" class="pa-bay__id">${sp.label}</text>
          ${sp.isEV ? `<path d="M${x + 14} ${row ? y + bh - 22 : y + 8} l-5 8 h5 l-3 8 l8 -10 h-5 l3 -6z" class="pa-ev"/>` : ''}
          ${sel ? `<g transform="translate(${x + bw - 12} ${row ? y + bh - 12 : y + 12})"><circle r="8" class="pa-tick"/><path d="M-3.5 0 l2.5 2.5 l4.5 -4.5" class="pa-tick__m"/></g>` : ''}
        </g>`;
      };
      host.innerHTML = `<div class="pa-base" style="aspect-ratio:${W + 80} / ${H + 80};max-width:min(100%, ${Math.round(380 * W / H)}px)"><i></i><i></i><i></i></div><svg viewBox="0 0 ${W} ${H}" class="pa-svg" style="max-width:min(100%, ${Math.round(380 * W / H)}px)" xmlns="http://www.w3.org/2000/svg">
        <defs><pattern id="pa-g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.08)"/></pattern></defs>
        <pattern id="pa-grass" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#6aa83a"/><path d="M2 4l1-3M7 11l1-3M11 6l1-3M4 12l-1-2" stroke="#5a9530" stroke-width="1.2"/><circle cx="10" cy="11" r=".8" fill="#7cbb46"/></pattern>
        <pattern id="pa-asph" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#5d626a"/><circle cx="2" cy="3" r=".6" fill="#6c7179"/><circle cx="6" cy="6" r=".5" fill="#50555c"/></pattern>
        <pattern id="pa-pave" width="24" height="12" patternUnits="userSpaceOnUse"><rect width="24" height="12" fill="#9aa0a8"/><path d="M0 0H24M12 0V6M0 6H24M6 6V12M18 6V12" stroke="#838991" stroke-width="1"/></pattern>
        <filter id="pa-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="4" stdDeviation="2.4" flood-color="#000" flood-opacity=".35"/></filter>
        <rect width="${W}" height="${H}" fill="url(#pa-g)" class="pa-bp-only"/>
        <g class="pa-real-only">
          <rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" rx="60" fill="url(#pa-grass)"/>
          <rect x="${pad - 34}" y="${y1 - 34}" width="${W - (pad - 34) * 2}" height="${H - (y1 - 34) * 2}" rx="10" fill="url(#pa-pave)"/>
          <rect x="${pad - 20}" y="${y1 - 20}" width="${W - (pad - 20) * 2}" height="${H - (y1 - 20) * 2}" rx="4" fill="url(#pa-asph)"/>
          ${Array.from({ length: Math.ceil(W / 46) }, (_, k) => `<circle cx="${20 + k * 46}" cy="16" r="10" fill="#3f7a2c"/><circle cx="${26 + k * 46}" cy="${H - 16}" r="10" fill="#3f7a2c"/>`).join('')}
          ${[[18, H / 2 - 60], [W - 18, H / 2 + 60]].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="14" fill="#4f8a33"/><circle cx="${cx + 4}" cy="${cy - 4}" r="8" fill="#66a444"/>`).join('')}
        </g>
        <rect x="${pad - 20}" y="${y1 - 20}" width="${W - (pad - 20) * 2}" height="${H - (y1 - 20) * 2}" class="pa-wall"/>
        <rect x="${pad - 20}" y="${y1 + bh + 16}" width="${W - (pad - 20) * 2}" height="${lane - 32}" class="pa-lane"/>
        <path d="M${pad} ${y1 + bh + lane / 2} H${W - pad}" class="pa-lane__dash"/>
        <path d="M${pad + 10} ${y1 + bh + lane / 2 - 10} l14 10 l-14 10" class="pa-arrow"/><path d="M${W / 2} ${y1 + bh + lane / 2 - 10} l14 10 l-14 10" class="pa-arrow"/>
        <text x="${pad - 36}" y="${y1 + bh + lane / 2 + 4}" class="pa-gate" transform="rotate(-90 ${pad - 36} ${y1 + bh + lane / 2})">ENTRY</text>
        <text x="${W - pad + 36}" y="${y1 + bh + lane / 2 + 4}" class="pa-gate" transform="rotate(90 ${W - pad + 36} ${y1 + bh + lane / 2})">EXIT</text>
        ${list.map(bay).join('')}
      </svg>`;
    }
    /* ---- map camera: spin 360° · tilt · zoom · pan ---- */
    const cam = { spin: 0, tilt: 0, zoom: 1, tx: 0, ty: 0, mode: '2d' };
    let paMoved = false, autoT = 0;
    function applyCam() {
      const pl = $('#slot-map'); if (!pl) return;
      pl.style.transform = `translate(${cam.tx}px, ${cam.ty}px) scale(${cam.zoom}) rotateX(${cam.tilt}deg) rotateZ(${cam.spin}deg)`;
      const sp = ((Math.round(cam.spin) % 360) + 360) % 360;
      $('#pa-spin').value = sp; $('#pa-spin-out').textContent = sp + '°';
      $('#pa-tilt').value = Math.round(cam.tilt); $('#pa-tilt-out').textContent = Math.round(cam.tilt) + '°';
      $('#pa-zoom').textContent = Math.round(cam.zoom * 100) + '%';
      $('#pa-compass').style.transform = `rotate(${cam.spin}deg)`;
    }
    function animCam(to, ms) {
      const from = { ...cam }; const t0 = performance.now(); const pl = $('#slot-map');
      const step = (t) => { const k = Math.min(1, (t - t0) / (ms || 500)); const e = 1 - Math.pow(1 - k, 3);
        Object.keys(to).forEach((q) => { cam[q] = from[q] + (to[q] - from[q]) * e; }); applyCam(); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    function stopAuto() { if (autoT) { cancelAnimationFrame(autoT); autoT = 0; $('#pa-auto').setAttribute('aria-pressed', 'false'); } }
    function setMode(mode) {
      cam.mode = mode; stopAuto(); $('#slot-map-stage').classList.toggle('is-real', mode === '3d');
      animCam(mode === '3d' ? { tilt: 55, spin: -20, zoom: 1.08, tx: 0, ty: 0 } : { tilt: 0, spin: 0, zoom: 1, tx: 0, ty: 0 }, 650);
    }
    function wireCam() {
      const stage = $('#slot-map-stage'); let drag = null;
      stage.addEventListener('pointerdown', (e) => { if (e.button !== 0 && e.pointerType === 'mouse') return; drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey }; paMoved = false; stopAuto(); });
      window.addEventListener('pointermove', (e) => {
        if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!paMoved && Math.abs(dx) + Math.abs(dy) < 4) return;
        paMoved = true; stage.classList.add('is-dragging'); drag.x = e.clientX; drag.y = e.clientY;
        if (drag.pan) { cam.tx += dx; cam.ty += dy; } else { cam.spin += dx * .45; cam.tilt = Math.max(0, Math.min(70, cam.tilt - dy * .35)); }
        applyCam();
      });
      window.addEventListener('pointerup', () => { if (drag) { drag = null; stage.classList.remove('is-dragging'); setTimeout(() => { paMoved = false; }, 30); } });
      stage.addEventListener('wheel', (e) => { e.preventDefault(); stopAuto(); cam.zoom = Math.max(.5, Math.min(3, cam.zoom * Math.exp(-e.deltaY * .0015))); applyCam(); }, { passive: false });
      $('#pa-spin').addEventListener('input', (e) => { stopAuto(); cam.spin = Number(e.target.value); applyCam(); });
      $('#pa-tilt').addEventListener('input', (e) => { cam.tilt = Number(e.target.value); applyCam(); });
      $('.pa-ctrls').addEventListener('click', (e) => {
        const b = e.target.closest('[data-pa]'); if (!b) return; const a = b.dataset.pa;
        if (a === 'spin') { if (autoT) { stopAuto(); return; } b.setAttribute('aria-pressed', 'true'); const loop = () => { cam.spin += .35; applyCam(); autoT = requestAnimationFrame(loop); }; loop(); return; }
        stopAuto();
        if (a === 'rotl') animCam({ spin: cam.spin - 15 }, 300); if (a === 'rotr') animCam({ spin: cam.spin + 15 }, 300);
        if (a === 'zin') animCam({ zoom: Math.min(3, cam.zoom * 1.25) }, 250); if (a === 'zout') animCam({ zoom: Math.max(.5, cam.zoom / 1.25) }, 250);
        if (a === 'top') animCam({ tilt: 0 }, 450);
        if (a === 'reset') animCam(cam.mode === '3d' ? { tilt: 55, spin: -20, zoom: 1.08, tx: 0, ty: 0 } : { tilt: 0, spin: 0, zoom: 1, tx: 0, ty: 0 }, 550);
      });
      applyCam();
    }
    function wireSlotMap() {
      wireCam();
      const btn = $('#slot-view-toggle'); if (!btn) return;
      btn.addEventListener('click', () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', String(on)); btn.querySelector('span').textContent = on ? 'Grid' : 'Layout';
        btn.title = on ? 'Switch to grid view' : 'Switch to map view';
        $('#slot-grid-view').hidden = on; $('#slot-map-view').hidden = !on;
      });
      $('#slot-map-view').addEventListener('click', (e) => {
        const m = e.target.closest('[data-map-mode]');
        if (m) { $$('[data-map-mode]').forEach(b => b.classList.toggle('is-active', b === m)); setMode(m.dataset.mapMode); return; }
        if (paMoved) return;
        const g = e.target.closest('[data-map-slot]'); if (!g) return;
        const cell = $(`[data-slot-cell="${g.dataset.mapSlot}"]`); if (cell) cell.click();
      });
      $('#slot-map-view').addEventListener('keydown', (e) => { const g = e.target.closest('[data-map-slot]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const c = $(`[data-slot-cell="${g.dataset.mapSlot}"]`); if (c) c.click(); } });
    }

    function renderSlotGrid() {
      const type = state.activeType;
      const level = state.activeLevel;
      $('#slot-grid-title').textContent = `${vehicleLabel(type)} parking - ${slots.find(s => s.level === level)?.levelLabel || level}`;
      const levelSel = $('#slot-level-filter');
      const wantLevels = levelsForType(type);
      levelSel.innerHTML = wantLevels.map(l => {
        const lbl = slots.find(s => s.level === l).levelLabel;
        return `<option value="${l}" ${l === level ? 'selected' : ''}>${lbl}</option>`;
      }).join('');

      const grid = $('#slot-grid');
      const statusFilterVal = $('#slot-status-filter').value;
      const searchVal = $('#slot-search').value.trim().toLowerCase();
      const list = slots.filter(s => s.vehicleType === type && s.level === level)
        .filter(s => statusFilterVal === 'all' || s.status === statusFilterVal)
        .filter(s => !searchVal || s.label.toLowerCase().includes(searchVal));

      grid.innerHTML = list.map(sp => {
        const cls = tileClass(sp);
        const isSelected = cls === 'selected';
        return `
        <div class="space-tile space-tile--${cls}" data-slot-cell="${sp.id}" data-selectable="${isSelectable(sp)}">
          ${isSelected ? '<span class="space-tile__check"><svg class="icon" style="width:12px;height:12px;"><use href="#i-check"></use></svg></span>' : ''}
          <div class="space-tile__id">${sp.label}</div>
          <div class="space-tile__meta">${sp.isEV && sp.status === 'available' ? 'EV' : STATUS_LABEL[sp.status].toUpperCase()}</div>
        </div>`;
      }).join('');

      renderSlotMap(list, type);
      $$('[data-slot-cell]', grid).forEach(cell => {
        cell.addEventListener('click', () => {
          const sp = slots.find(s => s.id === cell.dataset.slotCell);
          if (!isSelectable(sp) && !state.selected[type].includes(sp.id)) {
            Facilio.toast.warning('Not available', `Slot ${sp.label} is ${STATUS_LABEL[sp.status].toLowerCase()} and can't be selected.`);
            return;
          }
          const arr = state.selected[type];
          const idx = arr.indexOf(sp.id);
          if (idx >= 0) arr.splice(idx, 1); else arr.push(sp.id);
          renderSlotGrid();
          renderSelectionSummary();
          renderRequiredCounts();
          renderPayment();
        });
      });

      renderLegend(list);
    }

    function renderLegend(list) {
      if (!$('#legend-available')) return;
      const count = (pred) => list.filter(pred).length;
      $('#legend-available').textContent = count(s => s.status === 'available' && !state.selected[s.vehicleType].includes(s.id));
      $('#legend-selected').textContent = count(s => state.selected[s.vehicleType].includes(s.id));
      $('#legend-allocated').textContent = count(s => s.status === 'occupied');
      $('#legend-reserved').textContent = count(s => s.status === 'reserved');
      $('#legend-blocked').textContent = count(s => s.status === 'blocked' || s.status === 'maintenance');
    }

    function renderSelectionSummary() {
      const type = state.activeType;
      const ids = state.selected[type];
      const labels = ids.map(id => slots.find(s => s.id === id).label);
      $('#selection-summary').textContent = labels.length ? `Selected: ${labels.join(', ')}` : 'No slots selected yet';
      const required = request.required[type] || 0;
      $('#selection-hint').textContent = `(${labels.length}/${required || labels.length || 1}) ${vehicleLabel(type)} slots selected`;
      const cb = $('#confirm-slot-btn'); const key = ids.slice().sort().join(',');
      const done = !!labels.length && state.confirmed[type] === key;
      cb.classList.toggle('is-confirmed', done);
      cb.querySelector('span').textContent = done ? `${labels.length} slot${labels.length > 1 ? 's' : ''} confirmed` : labels.length ? `Confirm ${labels.length} slot${labels.length > 1 ? 's' : ''}` : 'Confirm slot';
      cb.disabled = labels.length === 0;
      renderVehicleToggle();
      updateAllocateButton();
    }

    function renderVehicleToggle() {
      $('#toggle-2w-count').textContent = state.selected['2w'].length;
      $('#toggle-4w-count').textContent = state.selected['4w'].length;
    }

    function renderPayment() {
      const twoWCount = state.selected['2w'].length;
      const fourWCount = state.selected['4w'].length;
      const twoWTotal = twoWCount * MONTHLY_RATE['2w'];
      const fourWTotal = fourWCount * MONTHLY_RATE['4w'];
      $('#payment-2w-row').style.display = twoWCount ? 'flex' : 'none';
      $('#payment-4w-row').style.display = fourWCount ? 'flex' : 'none';
      $('#payment-2w-label').textContent = `2-Wheeler — ${twoWCount} × ${fmtCurrency(MONTHLY_RATE['2w'])}`;
      $('#payment-2w-value').textContent = fmtCurrency(twoWTotal);
      $('#payment-4w-label').textContent = `4-Wheeler — ${fourWCount} × ${fmtCurrency(MONTHLY_RATE['4w'])}`;
      $('#payment-4w-value').textContent = fmtCurrency(fourWTotal);
      $('#payment-total').textContent = fmtCurrency(twoWTotal + fourWTotal);
      const empty = twoWCount === 0 && fourWCount === 0;
      $('#payment-empty-row').style.display = empty ? 'block' : 'none';
    }

    function updateAllocateButton() {
      const totalSelected = state.selected['2w'].length + state.selected['4w'].length;
      $('#allocate-parking-btn').disabled = totalSelected === 0;
    }

    function wireVehicleToggle() {
      $('#tab-2w').addEventListener('click', () => {
        state.activeType = '2w';
        state.activeLevel = levelsForType('2w')[0] || 'B1';
        $('#tab-2w').classList.add('is-active'); $('#tab-4w').classList.remove('is-active');
        renderSlotGrid(); renderSelectionSummary(); renderPayment();
      });
      $('#tab-4w').addEventListener('click', () => {
        state.activeType = '4w';
        state.activeLevel = levelsForType('4w')[0] || 'B1';
        $('#tab-4w').classList.add('is-active'); $('#tab-2w').classList.remove('is-active');
        renderSlotGrid(); renderSelectionSummary(); renderPayment();
      });
    }

    function wireFilters() {
      $('#slot-level-filter').addEventListener('change', (e) => { state.activeLevel = e.target.value; renderSlotGrid(); renderSelectionSummary(); });
      $('#slot-status-filter').addEventListener('change', renderSlotGrid);
      $('#slot-search').addEventListener('input', renderSlotGrid);
    }

    function wireConfirmButton() {
      $('#confirm-slot-btn').addEventListener('click', () => {
        const type = state.activeType;
        const count = state.selected[type].length;
        if (!count) return;
        state.confirmed[type] = state.selected[type].slice().sort().join(',');
        renderSelectionSummary();
        Facilio.toast.success('Selection confirmed', `${count} ${vehicleLabel(type).toLowerCase()} slot${count > 1 ? 's' : ''} locked in — review the payment below.`);
        const pay = $('#payment-section');
        if (pay) { pay.scrollIntoView({ behavior: 'smooth', block: 'center' }); pay.classList.remove('is-flash'); void pay.offsetWidth; pay.classList.add('is-flash'); }
      });
    }

    function wireCustomerCard() {
      const btn = $('#customer-toggle');
      const detail = $('#customer-detail');
      btn.addEventListener('click', () => {
        detail.classList.toggle('is-open');
        btn.classList.toggle('is-open');
      });
    }

    function wireAIRecommendation() {
      const btn = $('#ai-recommend-toggle');
      const detail = $('#ai-recommend-detail');
      btn.addEventListener('click', () => {
        detail.classList.toggle('is-open');
        btn.classList.toggle('is-open');
      });
    }

    function wirePaymentButton() {
      const btn = $('#add-payment-btn');
      btn.addEventListener('click', () => {
        const badge = $('#payment-status-badge');
        if (badge.dataset.status === 'paid') {
          Facilio.toast.info('Already paid', 'Payment has already been recorded for this allocation.');
          return;
        }
        badge.dataset.status = 'paid';
        badge.textContent = 'Paid';
        badge.className = 'room-badge room-badge--available';
        Facilio.toast.success('Payment recorded', 'Payment details saved and marked as paid.');
      });
    }

    function wireSaveDraft() {
      $('#save-draft-btn').addEventListener('click', () => {
        Facilio.toast.info('Draft saved', 'This allocation has been saved as a draft.');
      });
    }

    function wireAllocate() {
      $('#allocate-parking-btn').addEventListener('click', () => {
        const ids = [...state.selected['2w'], ...state.selected['4w']];
        if (!ids.length) return;
        showSuccess(ids);
      });
      const close = () => Facilio.modal.close('pa-success-modal');
      $('#pa-done').addEventListener('click', () => {
        const ids = [...state.selected['2w'], ...state.selected['4w']]; close();
        location.href = `parking.html?allocated=${ids.join(',')}&customer=${encodeURIComponent(request.company)}`;
      });
      $('#pa-download').addEventListener('click', () => {
        const txt = $('#pa-bill').innerText; const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([`Parking allocation receipt\n${request.company} · ${request.id}\n\n${txt}\n`], { type: 'text/plain' }));
        a.download = `parking-receipt-${request.id}.txt`; document.body.appendChild(a); a.click(); a.remove();
        Facilio.toast.success('Receipt downloaded', 'Saved to your downloads.');
      });
    }

    function showSuccess(ids) {
      const picked = ids.map(id => slots.find(s => s.id === id)).filter(Boolean);
      const n = picked.length;
      const twoW = picked.filter(s => s.vehicleType === '2w'), fourW = picked.filter(s => s.vehicleType === '4w');
      const sub = twoW.length * MONTHLY_RATE['2w'] + fourW.length * MONTHLY_RATE['4w'];
      const gst = Math.round(sub * .18), total = sub + gst;
      const paid = $('#payment-status-badge').dataset.status === 'paid';
      const start = new Date(); const due = new Date(start.getFullYear(), start.getMonth() + 1, 5);
      const d = (x) => x.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      $('#pa-success-sub').textContent = `${n} parking slot${n > 1 ? 's' : ''} booked for ${request.company.replace(/\.$/, "")}.`;
      /* map of the level(s) where slots were booked */
      const levels = [...new Set(picked.map(s => s.level))];
      $('#pa-map').innerHTML = levels.map(lv => {
        const ls = slots.filter(s => s.level === lv);
        return `<div class="pa-map__level"><div class="pa-map__head"><b>${ls[0].levelLabel || 'Level ' + lv}</b><span>Entry ↓</span></div>
          <div class="pa-map__grid">${ls.map(s => { const booked = ids.includes(s.id); const cls = booked ? 'is-booked' : 'is-taken'; return `<span class="pa-map__slot ${cls}" title="${s.label}">${booked ? s.label : ''}</span>`; }).join('')}</div>
          <div class="pa-map__lane">Drive lane · Exit →</div></div>`;
      }).join('');
      const row = (l, v, c) => `<div class="pa-bill__row ${c || ''}"><span>${l}</span><b>${v}</b></div>`;
      $('#pa-bill').innerHTML =
        row('Customer', request.company) + row('Request ID', request.id) +
        row('Slots', picked.map(s => `${s.label} (${s.vehicleType === '2w' ? '2W' : '4W'})`).join(', ')) +
        (twoW.length ? row(`2-Wheeler · ${twoW.length} × ${fmtCurrency(MONTHLY_RATE['2w'])}`, fmtCurrency(twoW.length * MONTHLY_RATE['2w'])) : '') +
        (fourW.length ? row(`4-Wheeler · ${fourW.length} × ${fmtCurrency(MONTHLY_RATE['4w'])}`, fmtCurrency(fourW.length * MONTHLY_RATE['4w'])) : '') +
        row('GST 18%', fmtCurrency(gst)) + row('Total per month', fmtCurrency(total), 'is-total') +
        row('Start date', d(start)) + row('Next billing', d(due)) +
        `<div class="pa-bill__row"><span>Payment status</span><span class="room-badge ${paid ? 'room-badge--available' : 'room-badge--maintenance'}">${paid ? 'Paid' : 'Pending'}</span></div>`;
      Facilio.modal.open('pa-success-modal');
    }

    function init() {
      wireSlotMap();
      $('#request-company').textContent = request.company;
      $('#request-id').textContent = `Request ID: ${request.id}`;
      $('#request-phone').textContent = request.phone;
      $('#request-email').textContent = request.email;
      $('#customer-initials').textContent = request.company.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

      const preselect = getParam('slot');
      if (preselect) {
        const sp = slots.find(s => s.id === preselect);
        if (sp && sp.status === 'available') {
          state.activeType = sp.vehicleType;
          state.activeLevel = sp.level;
          state.selected[sp.vehicleType] = [sp.id];
          $(`#tab-${sp.vehicleType}`).classList.add('is-active');
          $(`#tab-${sp.vehicleType === '2w' ? '4w' : '2w'}`).classList.remove('is-active');
        }
      }

      renderRequiredCounts();
      renderSlotGrid();
      renderSelectionSummary();
      renderPayment();
      wireVehicleToggle();
      wireFilters();
      wireConfirmButton();
      wireCustomerCard();
      wireAIRecommendation();
      wirePaymentButton();
      wireSaveDraft();
      wireAllocate();
    }

    document.addEventListener('DOMContentLoaded', init);
  }
})();
