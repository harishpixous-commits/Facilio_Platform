/* Facilio — Spaces module (04 · Allocation - Spaces) */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

  /* ---- Space inventory ----------------------------------------------------
     20 leasable units across 5 floors. Areas/statuses are hand-authored so
     every header stat, filter count and table row stay mutually consistent
     (the Figma mock's per-screen numbers didn't reconcile with each other,
     so — as with the Buildings module — this build uses one authoritative
     dataset and computes every stat live from it). */
  const spaces = [
    { id: '101', floor: 1, area: 850, type: 'Retail', status: 'available', tenant: null, rent: 320000, daysVacant: 12, leaseEndsInDays: null, availableInDays: null },
    { id: '102', floor: 1, area: 1200, type: 'Retail', status: 'occupied', tenant: 'XYZ Ltd', rent: 180000, daysVacant: null, leaseEndsInDays: 90, availableInDays: null },
    { id: '103', floor: 1, area: 980, type: 'Retail', status: 'maintenance', tenant: null, rent: 350000, daysVacant: null, leaseEndsInDays: null, availableInDays: 6 },
    { id: '104', floor: 1, area: 1500, type: 'Retail', status: 'available', tenant: null, rent: 120000, daysVacant: 34, leaseEndsInDays: null, availableInDays: null },
    { id: '201', floor: 2, area: 1200, type: 'Office', status: 'available', tenant: null, rent: 240000, daysVacant: 18, leaseEndsInDays: null, availableInDays: null },
    { id: '202', floor: 2, area: 1600, type: 'Office', status: 'occupied', tenant: 'Nova Tech', rent: 280000, daysVacant: null, leaseEndsInDays: 75, availableInDays: null },
    { id: '203', floor: 2, area: 1200, type: 'Office', status: 'available', tenant: null, rent: 240000, daysVacant: 5, leaseEndsInDays: null, availableInDays: null },
    { id: '204', floor: 2, area: 900, type: 'Office', status: 'reserved', tenant: 'Bright Solutions (pending)', rent: 190000, daysVacant: null, leaseEndsInDays: 9, availableInDays: null },
    { id: '301', floor: 3, area: 2000, type: 'Office', status: 'occupied', tenant: 'ABC Technologies', rent: 420000, daysVacant: null, leaseEndsInDays: 18, availableInDays: null },
    { id: '302', floor: 3, area: 1200, type: 'Office', status: 'occupied', tenant: 'Coral Wave Media', rent: 260000, daysVacant: null, leaseEndsInDays: 60, availableInDays: null },
    { id: '303', floor: 3, area: 2000, type: 'Office', status: 'occupied', tenant: 'Bright Solutions', rent: 460000, daysVacant: null, leaseEndsInDays: 120, availableInDays: null },
    { id: '305', floor: 3, area: 5000, type: 'Office', status: 'available', tenant: null, rent: 900000, daysVacant: 2, leaseEndsInDays: null, availableInDays: null, bestMatch: true },
    { id: '306', floor: 3, area: 1100, type: 'Office', status: 'maintenance', tenant: null, rent: 210000, daysVacant: null, leaseEndsInDays: null, availableInDays: 14 },
    { id: '401', floor: 4, area: 2000, type: 'Warehouse', status: 'available', tenant: null, rent: 360000, daysVacant: 47, leaseEndsInDays: null, availableInDays: null },
    { id: '402', floor: 4, area: 1800, type: 'Warehouse', status: 'occupied', tenant: 'Global Freight Co.', rent: 320000, daysVacant: null, leaseEndsInDays: 40, availableInDays: null },
    { id: '403', floor: 4, area: 1600, type: 'Warehouse', status: 'maintenance', tenant: null, rent: 290000, daysVacant: null, leaseEndsInDays: null, availableInDays: 10 },
    { id: '404', floor: 4, area: 1400, type: 'Warehouse', status: 'available', tenant: null, rent: 250000, daysVacant: 22, leaseEndsInDays: null, availableInDays: null },
    { id: '501', floor: 5, area: 2500, type: 'Office', status: 'occupied', tenant: 'Vertex Systems', rent: 540000, daysVacant: null, leaseEndsInDays: 200, availableInDays: null },
    { id: '502', floor: 5, area: 1800, type: 'Office', status: 'available', tenant: null, rent: 330000, daysVacant: 33, leaseEndsInDays: null, availableInDays: null },
    { id: '503', floor: 5, area: 1000, type: 'Office', status: 'reserved', tenant: 'Nimbus Retail (pending)', rent: 200000, daysVacant: null, leaseEndsInDays: 25, availableInDays: null }
  ];

  const STATUS_LABEL = { available: 'Available', occupied: 'Occupied', reserved: 'Reserved', maintenance: 'Maintenance' };

  function statusBadge(status) {
    return `<span class="room-badge room-badge--${status}">${STATUS_LABEL[status] || status}</span>`;
  }

  function formatSqft(n) { return n.toLocaleString('en-IN') + ' sq ft'; }
  function formatRent(n) {
    if (n >= 100000) return '₹' + (n / 100000).toFixed(1).replace(/\.0$/, '') + 'L';
    return '₹' + n.toLocaleString('en-IN');
  }

  /* ---- Customers (Allocate Space wizard) ---------------------------------- */
  const customers = [
    {
      id: 'coral-wave', name: 'Coral Wave Media', contact: 'Ritika Sharma', phone: '+91 98200 44521',
      email: 'ritika@coralwavemedia.com', regId: 'REG-2026-1042', type: 'Media & Advertising',
      verified: true, initials: 'RS'
    },
    {
      id: 'bright-solutions', name: 'Bright Solutions', contact: 'Karan Mehta', phone: '+91 98450 11209',
      email: 'karan@brightsolutions.com', regId: 'REG-2026-0918', type: 'IT Services',
      verified: true, initials: 'KM'
    },
    {
      id: 'nimbus-retail', name: 'Nimbus Retail', contact: 'Priya Nair', phone: '+91 97400 88231',
      email: 'priya@nimbusretail.in', regId: 'REG-2026-1107', type: 'Retail & FMCG',
      verified: false, initials: 'PN'
    }
  ];

  const documents = [
    { name: 'Company registration certificate', type: 'KYC', status: 'Verified', uploaded: '2026-08-02' },
    { name: 'GST certificate', type: 'KYC', status: 'Verified', uploaded: '2026-08-02' },
    { name: 'PAN card - authorized signatory', type: 'KYC', status: 'Pending', uploaded: '2026-08-20' },
    { name: 'Lease agreement (draft)', type: 'Legal', status: 'Missing', uploaded: '—' }
  ];

  function docStatusBadge(status) {
    const map = { Verified: 'room-badge--available', Pending: 'room-badge--maintenance', Missing: 'room-badge--blocked' };
    return `<span class="room-badge ${map[status] || 'room-badge--occupied'}">${status}</span>`;
  }

  window.FacilioSpaces = { spaces, customers, documents, STATUS_LABEL, statusBadge, formatSqft, formatRent, docStatusBadge };

  /* =========================================================================
     Overview page (spaces.html)
     ========================================================================= */
  let ovFloorFilter = 'all';
  let ovTypeFilter = 'all';
  let ovStatusFilter = 'all';
  let ovSearchTerm = '';

  function computeStats() {
    const total = spaces.reduce((s, sp) => s + sp.area, 0);
    const byStatus = (st) => spaces.filter(sp => sp.status === st);
    const sumArea = (list) => list.reduce((s, sp) => s + sp.area, 0);
    const available = byStatus('available');
    const occupied = byStatus('occupied');
    const reserved = byStatus('reserved');
    const maintenance = byStatus('maintenance');
    const vacant30 = available.filter(sp => (sp.daysVacant || 0) >= 30);
    const becomingAvailable = spaces.filter(sp => sp.leaseEndsInDays !== null && sp.leaseEndsInDays !== undefined && sp.leaseEndsInDays <= 30);
    const occupancyRate = total ? Math.round((sumArea(occupied) / total) * 1000) / 10 : 0;
    const avgMaintDays = maintenance.length ? Math.round(maintenance.reduce((s, sp) => s + (sp.availableInDays || 0), 0) / maintenance.length) : 0;
    return {
      total, floors: new Set(spaces.map(sp => sp.floor)).size,
      available, occupied, reserved, maintenance,
      availableArea: sumArea(available), occupiedArea: sumArea(occupied), reservedArea: sumArea(reserved), maintenanceArea: sumArea(maintenance),
      vacant30, vacant30Area: sumArea(vacant30),
      becomingAvailable, becomingAvailableArea: sumArea(becomingAvailable),
      occupancyRate, avgMaintDays
    };
  }

  function renderOverviewStats() {
    const s = computeStats();
    const set = (id, val) => { const el = $('#' + id); if (el) el.textContent = val; };
    set('stat-total-area', formatSqft(s.total));
    set('stat-total-floors', `Across ${s.floors} floors`);
    set('stat-available-area', formatSqft(s.availableArea));
    set('stat-available-count', `${s.available.length} spaces available`);
    set('stat-occupied-area', formatSqft(s.occupiedArea));
    set('stat-occupied-count', `${s.occupied.length} spaces occupied`);
    set('stat-reserved-area', formatSqft(s.reservedArea));
    set('stat-reserved-count', `${s.reserved.length} spaces reserved`);
    set('stat-occupancy-rate', s.occupancyRate + '%');
    set('stat-occupancy-note', formatSqft(s.occupiedArea) + ' occupied');
    set('stat-vacant30-area', formatSqft(s.vacant30Area));
    set('stat-vacant30-count', `${s.vacant30.length} spaces`);
    set('stat-becoming-area', formatSqft(s.becomingAvailableArea));
    set('stat-becoming-count', `${s.becomingAvailable.length} spaces`);
    set('stat-maintenance-area', formatSqft(s.maintenanceArea));
    set('stat-maintenance-note', `${s.maintenance.length} ready in ~${s.avgMaintDays} days`);
  }

  let spacesTV = null;
  function renderOverviewTable() {
    const mount = $('#spaces-tv');
    if (!mount || !window.Facilio || !Facilio.tableView) return;
    if (spacesTV) { spacesTV.render(); return; }
    const floors = Array.from(new Set(spaces.map((x) => x.floor))).sort((x, y) => x - y);
    spacesTV = Facilio.tableView({
      mount, title: 'Spaces', noun: 'spaces', exportName: 'skyline-spaces', pageSize: 10, expandable: true,
      onExpand: (on) => { const app = $('#spaces-app'); if (app) app.classList.toggle('is-tv-focus', on); },
      data: () => spaces, search: ['id', 'tenant', 'type'], searchPlaceholder: 'Search unit, tenant or type…',
      columns: [
        { label: 'SPACE', key: 'id', strong: true, render: (sp) => `Unit ${sp.id}`, exportValue: (sp) => `Unit ${sp.id}` },
        { label: 'FLOOR', key: 'floor', render: (sp) => `Floor ${sp.floor}`, exportValue: (sp) => `Floor ${sp.floor}` },
        { label: 'AREA', key: 'area', render: (sp) => formatSqft(sp.area), exportValue: (sp) => formatSqft(sp.area) },
        { label: 'TYPE', key: 'type' },
        { label: 'STATUS', key: 'status', render: (sp) => statusBadge(sp.status), exportValue: (sp) => STATUS_LABEL[sp.status] },
        { label: 'TENANT', key: 'tenant', render: (sp) => sp.tenant ? `<span class="tv-strong" style="font-weight:500">${sp.tenant}</span>` : '<span style="color:var(--color-text-faint)">—</span>', exportValue: (sp) => sp.tenant || '—' },
        { label: 'RENT', key: 'rent', render: (sp) => formatRent(sp.rent), exportValue: (sp) => formatRent(sp.rent) }
      ],
      filters: [
        { key: 'floor', hidden: true, label: 'All floors', options: floors.map((f) => ({ value: String(f), label: `Floor ${f}` })), match: (sp, v) => String(sp.floor) === v }, /* driven by the floor dropdown at the top of the page */
        { key: 'type', label: 'All types', options: Array.from(new Set(spaces.map((x) => x.type))) },
        { key: 'status', label: 'All status', options: Object.keys(STATUS_LABEL).filter((k) => spaces.some((x) => x.status === k)).map((k) => ({ value: k, label: STATUS_LABEL[k] })) },
        { key: 'area', label: 'Any size', options: [{ value: 's', label: 'Under 1,000 sq ft' }, { value: 'm', label: '1,000–1,500 sq ft' }, { value: 'l', label: 'Over 1,500 sq ft' }],
          match: (sp, v) => v === 's' ? sp.area < 1000 : v === 'm' ? sp.area >= 1000 && sp.area <= 1500 : sp.area > 1500 },
        { key: 'kpi', label: 'Card', hidden: true, clearable: true, options: ['vacant30', 'becoming'],
          match: (sp, v) => v === 'vacant30' ? sp.status === 'available' && (sp.daysVacant || 0) >= 30 : (sp.leaseEndsInDays != null && sp.leaseEndsInDays <= 30) }
      ],
      action: {
        label: (sp) => sp.status === 'available' ? 'Allocate' : sp.status === 'maintenance' ? 'Track repair' : 'View',
        onClick: (sp) => {
          if (sp.status === 'available') { window.location.href = `spaces-allocate.html?space=${sp.id}`; return; }
          Facilio.toast.info(`Unit ${sp.id}`, `${sp.type} on Floor ${sp.floor} — ${STATUS_LABEL[sp.status]}${sp.tenant ? ' · ' + sp.tenant : ''}.`);
        }
      },
      menu: (sp) => [
        { label: 'View details', run: () => Facilio.toast.info(`Unit ${sp.id}`, `${formatSqft(sp.area)} · ${sp.type} · Floor ${sp.floor} · ${formatRent(sp.rent)}`) },
        { label: 'Edit space', run: () => Facilio.toast.info('Edit space', `Editing Unit ${sp.id} opens a form in the full build.`) },
        sp.status === 'available' ? { label: 'Split space', run: () => { window.location.href = `spaces-allocate.html?space=${sp.id}`; } } : { label: 'Allocate another space', run: () => { window.location.href = 'spaces-allocate.html'; } },
        sp.status === 'maintenance'
          ? { label: 'Mark as available', run: (row, api) => { sp.status = 'available'; renderOverviewStats(); api.render(); Facilio.toast.success('Updated', `Unit ${sp.id} is now available.`); } }
          : { label: 'Mark under maintenance', run: (row, api) => { if (sp.status === 'occupied') { Facilio.toast.warning('Occupied', `Unit ${sp.id} is occupied by ${sp.tenant}. Raise a maintenance request instead.`); return; } sp.status = 'maintenance'; renderOverviewStats(); api.render(); Facilio.toast.success('Updated', `Unit ${sp.id} moved to maintenance.`); } },
        '-',
        { label: 'Archive space', danger: true, run: (row, api) => Facilio.confirm({ title: `Archive Unit ${sp.id}?`, message: 'It will be hidden from the space list. You can restore it from Settings › Archived data.', variant: 'danger', confirmLabel: 'Archive',
          onConfirm: () => { const i = spaces.indexOf(sp); if (i > -1) spaces.splice(i, 1); renderOverviewStats(); api.render(); Facilio.toast.success('Archived', `Unit ${sp.id} moved to archive.`); } }) }
      ]
    });
  }

  function applyAllocationFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const allocatedId = params.get('allocated');
    if (!allocatedId) return;
    const customerName = params.get('customer') || 'the new tenant';
    const sp = spaces.find(s => s.id === allocatedId);
    if (sp) {
      sp.status = 'occupied';
      sp.tenant = decodeURIComponent(customerName);
      sp.daysVacant = null;
      sp.leaseEndsInDays = 365;
      Facilio.toast.success('Space allocated', `Unit ${sp.id} has been allocated to ${sp.tenant}.`);
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('allocated');
    url.searchParams.delete('customer');
    window.history.replaceState({}, '', url.pathname);
  }

  function renderSpacesOverview() {
    const root = $('#spaces-app');
    if (!root) return;
    applyAllocationFromQuery();
    renderOverviewStats();
    renderOverviewTable();

    if (spacesTV && Facilio.kpiFilter) {
      Facilio.kpiFilter({
        pro: true, cards: '#spaces-app [data-kpi]', tv: spacesTV, keys: ['type', 'status', 'area', 'kpi'],
        map: { all: {}, available: { status: 'available' }, occupied: { status: 'occupied' }, reserved: { status: 'reserved' }, vacant30: { kpi: 'vacant30' }, becoming: { kpi: 'becoming' }, maintenance: { status: 'maintenance' } }
      });
      Facilio.motion.init(root);
    }
    const topFloorSelect = $('#spaces-top-floor-filter');
    if (topFloorSelect) topFloorSelect.addEventListener('change', (e) => { if (spacesTV) spacesTV.setFilter('floor', e.target.value); });
  }

  /* =========================================================================
     Allocate Space wizard (spaces-allocate.html)
     ========================================================================= */
  const wizard = {
    step: 1,
    customerId: 'coral-wave',
    selectedSpaceId: null,
    splitOpen: false,
    confirmChecked: false,
    requiredArea: 1200,
    splitSaved: false,
    subspacesSnapshot: []
  };

  /* Step 2 space table/grid filters (floor / status / sort / search) — real
     filtering over the full inventory, not just the available subset, so the
     table can show occupied/reserved/maintenance rows for context (matching
     the Figma mock) with their checkbox disabled. */
  const spFilters = { floor: 'all', status: 'all', sort: 'none', search: '' };

  function getFilteredSpaces() {
    let list = spaces.filter(sp => {
      if (spFilters.floor !== 'all' && String(sp.floor) !== spFilters.floor) return false;
      if (spFilters.status !== 'all' && sp.status !== spFilters.status) return false;
      if (spFilters.search && !sp.id.toLowerCase().includes(spFilters.search)) return false;
      return true;
    });
    if (spFilters.sort === 'rent') list = list.slice().sort((a, b) => b.rent - a.rent);
    else if (spFilters.sort === 'sqft') list = list.slice().sort((a, b) => b.area - a.area);
    return list;
  }

  function getParam(name) { return new URLSearchParams(window.location.search).get(name); }

  function goToStep(n) {
    wizard.step = n;
    $$('.stepper-step').forEach((el) => {
      const stepNum = Number(el.dataset.step);
      el.classList.toggle('is-active', stepNum === n);
      el.classList.toggle('is-done', stepNum < n);
    });
    $$('[data-step-panel]').forEach((el) => {
      el.style.display = Number(el.dataset.stepPanel) === n ? 'block' : 'none';
    });
    if (n === 4) renderReview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderReview() {
    const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
    const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch);
    $('#review-company').textContent = c.name;
    $('#review-contact').textContent = c.contact;
    $('#review-verification').textContent = c.verified ? 'Verified' : 'Pending';
    $('#review-space').textContent = `Unit ${sp.id}`;
    $('#review-floor').textContent = `Floor ${sp.floor}`;
    if (wizard.splitSaved && wizard.splitUnitId === sp.id && wizard.subspacesSnapshot.length) {
      const allocatedSub = wizard.subspacesSnapshot.filter(s => s.status === 'occupied' || s.status === 'reserved');
      const allocatedArea = allocatedSub.reduce((s, x) => s + x.area, 0);
      $('#review-area').textContent = `${formatSqft(allocatedArea)} (split — ${allocatedSub.map(s => s.id).join(', ') || 'none'} of ${formatSqft(sp.area)} total)`;
      const perSqft = sp.rent / sp.area;
      $('#review-rent').textContent = formatRent(Math.round(perSqft * allocatedArea)) + ' / month (pro-rated for split area)';
    } else {
      $('#review-area').textContent = formatSqft(sp.area);
      $('#review-rent').textContent = formatRent(sp.rent) + ' / month';
    }
    const pendingDocs = documents.filter(d => d.status !== 'Verified').length;
    $('#review-warning-count').textContent = pendingDocs;
    $('#review-warning-banner').style.display = pendingDocs > 0 ? 'block' : 'none';
    $('#review-docs-list').innerHTML = documents.map(d => `<div class="review-row"><span>${d.name}</span>${docStatusBadge(d.status)}</div>`).join('');
  }

  function renderCustomerPreview() {
    const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
    $('#customer-select').value = c.id;
    $('#customer-initials').textContent = c.initials;
    $('#customer-contact').textContent = c.contact;
    $('#customer-phone').textContent = c.phone;
    $('#customer-email').textContent = c.email;
    $('#customer-regid').textContent = c.regId;
    $('#customer-type').textContent = c.type;
    $('#customer-verification').textContent = c.verified ? 'Verified' : 'Pending verification';
    $('#customer-verified-badge').style.display = c.verified ? 'inline-flex' : 'none';
    return c;
  }

  function renderSpaceOptions() {
    const filtered = getFilteredSpaces();
    const countLabel = $('#space-count-label');
    if (countLabel) {
      countLabel.textContent = `Showing ${filtered.length} unit${filtered.length === 1 ? '' : 's'}` + (spFilters.floor !== 'all' ? ` in Floor ${spFilters.floor}` : '');
    }

    renderSpaceTV();
    const listBody = $('#space-select-tbody');
    if (listBody) {
      listBody.innerHTML = filtered.length ? filtered.map(sp => `
        <tr${sp.status !== 'available' ? ' style="color:var(--color-text-faint);"' : ''}>
          <td class="cell-name">Unit ${sp.id}${sp.bestMatch ? '<br/><span style="font-family:var(--font-ui);font-size:11px;color:var(--color-primary);font-weight:600;">Best match</span>' : ''}</td>
          <td>Floor ${sp.floor}</td>
          <td>${formatSqft(sp.area)}</td>
          <td>${sp.status === 'available' ? formatSqft(sp.area) : '—'}</td>
          <td>${statusBadge(sp.status)}</td>
          <td>${sp.status === 'available' ? formatRent(sp.rent) : '—'}</td>
          <td>${sp.status === 'available' ? 'Available now' : (sp.availableInDays ? `In ${sp.availableInDays} days` : '—')}</td>
          <td style="text-align:center;"><input type="checkbox" data-select-space="${sp.id}" ${wizard.selectedSpaceId === sp.id ? 'checked' : ''} ${sp.status !== 'available' ? 'disabled' : ''} /></td>
        </tr>
      `).join('') : '<tr class="empty-row"><td colspan="8">No spaces match these filters.</td></tr>';
      $$('[data-select-space]', listBody).forEach(cb => {
        cb.addEventListener('change', () => {
          if (cb.checked) {
            $$('[data-select-space]', listBody).forEach(other => { if (other !== cb) other.checked = false; });
            wizard.selectedSpaceId = cb.dataset.selectSpace;
          } else if (wizard.selectedSpaceId === cb.dataset.selectSpace) {
            wizard.selectedSpaceId = null;
          }
          renderSpaceOptions();
          renderSplitBar();
        });
      });
    }

    const grid = $('#space-grid');
    if (grid) {
      // Floor map now honors the same floor/status/search filters as the list
      // view (previously a fixed Floor-3-centric slice regardless of filters).
      const gridSpaces = filtered;
      grid.innerHTML = gridSpaces.map(sp => {
        const isSelected = wizard.selectedSpaceId === sp.id;
        const cls = isSelected ? 'selected' : sp.status;
        return `
        <div class="space-tile space-tile--${cls}" data-space-cell="${sp.id}" data-available="${sp.status === 'available'}">
          ${isSelected ? '<span class="space-tile__check"><svg class="icon" style="width:12px;height:12px;"><use href="#i-check"></use></svg></span>' : ''}
          <div class="space-tile__id">${sp.id}</div>
          <div class="space-tile__meta">${sp.status === 'available' ? formatSqft(sp.area) : STATUS_LABEL[sp.status]}</div>
        </div>`;
      }).join('');
      $$('[data-space-cell]', grid).forEach(cell => {
        cell.addEventListener('click', () => {
          if (cell.dataset.available !== 'true') { Facilio.toast.warning('Not available', 'This space isn’t available to allocate right now.'); return; }
          const id = cell.dataset.spaceCell;
          wizard.selectedSpaceId = wizard.selectedSpaceId === id ? null : id;
          renderSpaceOptions();
          renderSplitBar();
        });
      });
    }
  }

  /* ---- Select space: standard table view (search · filters · export · expand) ---- */
  let spaceTV = null;
  function toggleSpace(sp) {
    if (sp.status !== 'available') { Facilio.toast.warning('Not available', `Unit ${sp.id} isn’t available to allocate right now.`); return; }
    wizard.selectedSpaceId = wizard.selectedSpaceId === sp.id ? null : sp.id;
    renderSpaceOptions(); renderSplitBar();
  }
  function renderSpaceTV() {
    const mount = $('#space-tv'); if (!mount || !window.Facilio || !Facilio.tableView) return;
    if (spaceTV) { spaceTV.render(); return; }
    const SIZE = [['s', 'Up to 1,000 sq ft', (a) => a <= 1000], ['m', '1,001 – 2,000 sq ft', (a) => a > 1000 && a <= 2000], ['l', 'Above 2,000 sq ft', (a) => a > 2000]];
    spaceTV = Facilio.tableView({
      mount, title: 'Select space', noun: 'units', exportName: 'spaces-for-allocation', pageSize: 10, expandable: true,
      data: () => spaces, search: ['id', 'type', 'tenant'], searchPlaceholder: 'Search unit or type…',
      filters: [
        { key: 'floor', label: 'All floors', options: [...new Set(spaces.map((x) => x.floor))].sort((a, b) => a - b).map((f) => ({ value: String(f), label: 'Floor ' + f })), match: (r, v) => String(r.floor) === v },
        { key: 'size', label: 'Square feet', options: SIZE.map(([v, l]) => ({ value: v, label: l })), match: (r, v) => SIZE.find((x) => x[0] === v)[2](r.area) },
        { key: 'status', label: 'Status', options: Object.keys(STATUS_LABEL).map((k) => ({ value: k, label: STATUS_LABEL[k] })) }
      ],
      columns: [
        { label: 'Space ID', strong: true, render: (sp) => `Unit ${sp.id}${sp.bestMatch ? '<span class="sa-best">Best match</span>' : ''}`, exportValue: (sp) => 'Unit ' + sp.id },
        { label: 'Floor', render: (sp) => 'Floor ' + sp.floor, exportValue: (sp) => sp.floor },
        { label: 'Total area', render: (sp) => formatSqft(sp.area), exportValue: (sp) => sp.area },
        { label: 'Available', render: (sp) => (sp.status === 'available' ? formatSqft(sp.area) : '—'), exportValue: (sp) => (sp.status === 'available' ? sp.area : '') },
        { label: 'Status', render: (sp) => statusBadge(sp.status), exportValue: (sp) => STATUS_LABEL[sp.status] },
        { label: 'Rent / month', render: (sp) => (sp.status === 'available' ? formatRent(sp.rent) : '—'), exportValue: (sp) => (sp.status === 'available' ? sp.rent : '') },
        { label: 'Available from', render: (sp) => (sp.status === 'available' ? 'Available now' : sp.availableInDays ? `In ${sp.availableInDays} days` : '—'), exportValue: (sp) => (sp.status === 'available' ? 'Now' : sp.availableInDays ? sp.availableInDays + ' days' : '') }
      ],
      onExpand: (on) => { const r = $('#spaces-allocate-app'); if (r) r.classList.toggle('is-space-focus', on); }
    });
    wireSpaceTVChecks(); decorateSpaceTV();
    const obs = new MutationObserver(decorateSpaceTV); obs.observe(mount.querySelector('[data-tv="body"]'), { childList: true });
  }
  function decorateSpaceTV() {
    const mount = $('#space-tv'); if (!mount) return;
    mount.querySelectorAll('[data-row-check]').forEach((cb) => {
      const sp = spaces[Number(cb.dataset.rowCheck.split('-').pop())]; if (!sp) return;
      cb.checked = wizard.selectedSpaceId === sp.id;
      cb.disabled = sp.status !== 'available';
      cb.title = cb.disabled ? 'Not available' : 'Select this space';
      const tr = cb.closest('tr'); if (tr) { tr.classList.toggle('is-picked', cb.checked); tr.classList.toggle('is-locked', cb.disabled); }
    });
  }
  function wireSpaceTVChecks() {
    const mount = $('#space-tv'); if (!mount || mount.dataset.wired) return; mount.dataset.wired = '1';
    mount.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-row-check]'); if (!cb) return;
      e.stopPropagation();
      const sp = spaces[Number(cb.dataset.rowCheck.split('-').pop())]; if (sp) toggleSpace(sp);
    }, true);
    mount.addEventListener('click', (e) => {
      if (e.target.closest('input, button, select, a')) return;
      const tr = e.target.closest('tbody tr'); const cb = tr && tr.querySelector('[data-row-check]');
      if (cb && !cb.disabled) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }

  function renderSplitBar() {
    const bar = $('#split-suggestion-bar');
    if (!bar) return;
    // The suggestion card sits below the Select-space table/map (not nested
    // inside it) — the table stays visible so the customer can still see
    // which unit is selected while deciding whether to split it. Once it's
    // showing, its own actions ("Continue without splitting" / "Split <id>")
    // replace the plain Back/Continue row below — no need for both.
    const actionsRow = $('#space-select-actions');
    const sp = spaces.find(s => s.id === wizard.selectedSpaceId);
    if (sp && sp.area >= 3000) {
      bar.style.display = 'flex';
      if (actionsRow) actionsRow.style.display = 'none';
      if (wizard.splitSaved && wizard.splitUnitId === sp.id) {
        const savedAllocated = wizard.subspacesSnapshot.filter(s => s.status === 'occupied' || s.status === 'reserved').reduce((s, x) => s + x.area, 0);
        const savedAvailable = wizard.subspacesSnapshot.filter(s => s.status === 'available').reduce((s, x) => s + x.area, 0);
        $('#split-suggestion-text').textContent = `Unit ${sp.id} has been split into ${wizard.subspacesSnapshot.length} sub-spaces — ${formatSqft(savedAllocated)} allocated, ${formatSqft(savedAvailable)} still available.`;
        $('#split-btn-label').textContent = `Edit split (${sp.id})`;
      } else {
        const need = Math.min(Math.max(wizard.requiredArea || Math.round(sp.area * 0.7), 1), sp.area - 100);
        $('#split-suggestion-text').textContent = `Customer needs ${formatSqft(need)}. We recommend splitting Unit ${sp.id}.`;
        $('#split-btn-label').textContent = `Split ${sp.id}`;
      }
    } else {
      bar.style.display = 'none';
      if (actionsRow) actionsRow.style.display = 'flex';
    }
  }

  function wireViewToggle() {
    const listBtn = $('#view-list-btn');
    const mapBtn = $('#view-map-btn');
    const listView = $('#space-list-view');
    const mapView = $('#space-map-view');
    if (!listBtn || !mapBtn) return;
    listBtn.addEventListener('click', () => {
      listBtn.classList.add('is-active'); mapBtn.classList.remove('is-active');
      listView.style.display = 'block'; mapView.style.display = 'none';
    });
    mapBtn.addEventListener('click', () => {
      mapBtn.classList.add('is-active'); listBtn.classList.remove('is-active');
      mapView.style.display = 'block'; listView.style.display = 'none';
    });
  }

  /* ---- Split & Allocation sub-view ----------------------------------------
     Real data model: `subspaces` is an array of genuine records (not decorative
     markup), so Add/Edit/Save/Split-Remaining all mutate the same array and
     every stat/card recomputes live from it — no hardcoded 70/10% ratios. */
  let subspaces = [];
  let subspaceKeySeq = 1;
  let subspaceSearch = '';
  let parentLayoutCompact = false;
  let aiDismissed = false;

  function newSubspaceRecord(idSuffix, area, status, allocatedTo) {
    return { _key: subspaceKeySeq++, id: idSuffix, area: Math.max(0, Math.round(area)), status: status || 'available', allocatedTo: allocatedTo || null, createdOn: '2026-08-20' };
  }

  function nextSubspaceLetter() {
    const used = subspaces.map(s => s.id.split('-').pop()).filter(Boolean);
    const letters = 'ABCDEFGHIJ';
    for (const l of letters) { if (!used.includes(l + '1') && !used.some(u => u === l)) return l; }
    return 'X' + subspaces.length;
  }

  function computeSplitStats(sp) {
    const splitTotal = subspaces.reduce((s, x) => s + x.area, 0);
    const allocated = subspaces.filter(s => s.status === 'occupied' || s.status === 'reserved').reduce((s, x) => s + x.area, 0);
    const available = subspaces.filter(s => s.status === 'available').reduce((s, x) => s + x.area, 0);
    const unsplit = Math.max(0, sp.area - splitTotal);
    return { allocated, available, unsplit };
  }

  function formatDateLabel(iso) {
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function customerOptionsHtml(selectedId) {
    let html = `<option value="" ${!selectedId ? 'selected' : ''}>— none —</option>`;
    html += customers.map(c => `<option value="${c.id}" ${selectedId === c.id ? 'selected' : ''}>${c.name}</option>`).join('');
    return html;
  }

  function renderSplitSuggestionPreview(sp) {
    const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
    const need = Math.min(Math.max(wizard.requiredArea || Math.round(sp.area * 0.7), 1), sp.area - 100);
    const remainder = sp.area - need;
    const letter = nextSubspaceLetter();
    const card = $('#split-ai-card');
    const applyBtn = $('#apply-suggestion-btn');
    if (card) card.style.display = aiDismissed ? 'none' : 'block';
    if (subspaces.length) {
      if (applyBtn) { applyBtn.disabled = true; applyBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Suggestion applied'; }
      return;
    }
    $('#split-suggestion-text-detail').innerHTML = `
      <span>Customer needs <strong>${formatSqft(need)}</strong>. We recommend splitting Unit ${sp.id} into:</span>
      <div class="ai-suggestion-list">
        <div class="ai-suggestion-row"><strong>${sp.id}-${letter}1 (${formatSqft(need)})</strong><span class="ai-suggestion-row__label ai-suggestion-row__label--allocate">Allocate to ${c.name}</span></div>
        <div class="ai-suggestion-row"><strong>${sp.id}-${letter}2 (${formatSqft(remainder)})</strong><span class="ai-suggestion-row__label ai-suggestion-row__label--available">Keep as available unit</span></div>
      </div>`;
    if (applyBtn) { applyBtn.disabled = false; applyBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Apply Suggestion'; }
  }

  function renderSplitView() {
    const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch) || spaces[0];
    $('#split-unit-title').textContent = `Unit ${sp.id} – Split & Allocation`;
    const psub = $('#split-parent-sub'); if (psub) psub.textContent = `Unit ${sp.id} is a parent space. It can be split into multiple sub-spaces and allocated.`;
    const stats = computeSplitStats(sp);
    $('#split-total-area').textContent = formatSqft(sp.area);
    $('#split-allocated-area').textContent = formatSqft(stats.allocated);
    $('#split-available-area').textContent = formatSqft(stats.available);
    $('#split-unsplit-area').textContent = formatSqft(stats.unsplit);

    renderSplitSuggestionPreview(sp);

    const filteredSubspaces = subspaceSearch ? subspaces.filter(s => s.id.toLowerCase().includes(subspaceSearch)) : subspaces;
    $('#split-subspaces-tbody').innerHTML = filteredSubspaces.length ? filteredSubspaces.map(s => `
      <tr data-subspace-row="${s._key}">
        <td class="col-check"><input type="checkbox" data-row-check="${s.id}" /></td>
        <td><input type="text" class="field-input subspace-id-input" data-field="id" value="Unit ${s.id}" /></td>
        <td><input type="number" min="0" max="${sp.area}" class="field-input subspace-area-input" data-field="area" value="${s.area}" /></td>
        <td>
          <select class="field-select subspace-status-select subspace-status-select--${s.status}" data-field="status">
            ${['available', 'occupied', 'reserved', 'maintenance'].map(st => `<option value="${st}" ${s.status === st ? 'selected' : ''}>${STATUS_LABEL[st]}</option>`).join('')}
          </select>
        </td>
        <td>
          ${s.status === 'occupied' || s.status === 'reserved'
            ? `<select class="field-select subspace-alloc-select" data-field="allocatedTo">${customerOptionsHtml(s.allocatedTo)}</select>`
            : `<button type="button" class="subspace-allocate-btn" data-allocate-subspace="${s._key}"><svg class="icon" style="width:13px;height:13px;"><use href="#i-user"></use></svg> Allocate</button>`}
        </td>
        <td><input type="date" class="field-input subspace-date-input" data-field="createdOn" value="${s.createdOn}" /></td>
        <td><button type="button" class="subspace-save-btn" data-save-subspace="${s._key}">Save</button></td>
      </tr>
    `).join('') : '<tr class="empty-row"><td colspan="7">No sub-spaces yet — apply the AI suggestion or add one manually.</td></tr>';

    const bulkBar = $('#subspace-bulk-bar');
    if (bulkBar) bulkBar.classList.remove('is-visible');
    const subspacesTable = $('#split-subspaces-tbody') ? $('#split-subspaces-tbody').closest('table') : null;
    const selectAllCb = subspacesTable ? subspacesTable.querySelector('[data-select-all]') : null;
    if (selectAllCb) { selectAllCb.checked = false; selectAllCb.indeterminate = false; }

    const layoutIcon = $('#parent-layout-icon use');
    if (layoutIcon) layoutIcon.setAttribute('href', parentLayoutCompact ? '#i-menu' : '#i-building');
    const layoutLabel = $('#parent-layout-label');
    if (layoutLabel) layoutLabel.textContent = parentLayoutCompact ? 'List layout' : 'Layout';
    const overviewGrid = $('#split-parent-overview');
    if (overviewGrid) overviewGrid.classList.toggle('parent-space-grid--compact', parentLayoutCompact);
    overviewGrid.innerHTML = subspaces.length ? subspaces.map(s => `
      <div class="parent-space-card parent-space-card--${s.status === 'occupied' || s.status === 'reserved' ? 'allocated' : 'available'}">
        <strong>${s.id}</strong><span>${formatSqft(s.area)}</span>${statusBadge(s.status)}
      </div>
    `).join('') + (stats.unsplit > 0 ? `
      <div class="parent-space-card parent-space-card--unsplit"><strong>Unsplit Area</strong><span>${formatSqft(stats.unsplit)}</span><button type="button" class="sa-split-rem" data-split-remaining>Split Remaining Space <svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button></div>
    ` : '') : `
      <div class="parent-space-card parent-space-card--unsplit" style="grid-column:1 / -1;"><strong>Unit ${sp.id}</strong><span>${formatSqft(sp.area)} — not yet split</span></div>
    `;

    wireSplitTableRows(sp);
  }

  function readSubspaceRow(tr, key, sp) {
    const rec = subspaces.find(s => s._key === key);
    if (!rec) return { clamped: false };
    const idInput = $('[data-field="id"]', tr);
    const areaInput = $('[data-field="area"]', tr);
    const statusSelect = $('[data-field="status"]', tr);
    const allocSelect = $('[data-field="allocatedTo"]', tr);
    const dateInput = $('[data-field="createdOn"]', tr);
    if (idInput && idInput.value.trim()) rec.id = idInput.value.trim().replace(/^unit\s+/i, '');
    let clamped = false;
    if (areaInput) {
      let requested = Math.max(0, Math.round(Number(areaInput.value) || 0));
      if (sp) {
        const othersTotal = subspaces.filter(s => s._key !== key).reduce((s, x) => s + x.area, 0);
        const roomLeft = Math.max(0, sp.area - othersTotal);
        if (requested > roomLeft) { requested = roomLeft; clamped = true; }
      }
      rec.area = requested;
    }
    if (statusSelect) rec.status = statusSelect.value;
    if (allocSelect) {
      const c = customers.find(cust => cust.id === allocSelect.value);
      rec.allocatedTo = c ? c.id : null;
      if (!c) rec.status = rec.status === 'occupied' || rec.status === 'reserved' ? 'available' : rec.status;
    }
    if (dateInput && dateInput.value) rec.createdOn = dateInput.value;
    return { clamped };
  }

  function wireSplitTableRows(sp) {
    $$('[data-save-subspace]').forEach(btn => btn.addEventListener('click', () => {
      const key = Number(btn.dataset.saveSubspace);
      const tr = btn.closest('tr');
      const { clamped } = readSubspaceRow(tr, key, sp);
      renderSplitView();
      if (clamped) {
        Facilio.toast.warning('Area adjusted', `Sub-spaces can’t exceed Unit ${sp.id}’s total area — this row was capped to the remaining room.`);
      } else {
        Facilio.toast.success('Sub-space saved', 'This sub-space’s details have been updated.');
      }
    }));
    /* Live-recolor the status pill as soon as a new value is picked, before Save. */
    $$('.subspace-status-select').forEach(sel => sel.addEventListener('change', () => {
      sel.className = 'field-select subspace-status-select subspace-status-select--' + sel.value;
    }));
    $$('[data-allocate-subspace]').forEach(btn => btn.addEventListener('click', () => {
      const key = Number(btn.dataset.allocateSubspace);
      const rec = subspaces.find(s => s._key === key);
      if (!rec) return;
      const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
      rec.status = 'occupied';
      rec.allocatedTo = c.id;
      renderSplitView();
      Facilio.toast.success('Sub-space allocated', `${rec.id} allocated to ${c.name}.`);
    }));
    const splitRemaining = $('[data-split-remaining]');
    if (splitRemaining) splitRemaining.addEventListener('click', () => {
      const stats = computeSplitStats(sp);
      if (stats.unsplit <= 0) return;
      Facilio.confirm({
        title: 'Split the remaining space?',
        message: `This forms the remaining ${formatSqft(stats.unsplit)} of Unit ${sp.id} into a new available sub-space.`,
        variant: 'warning',
        confirmLabel: 'Split remaining space',
        onConfirm: () => {
          subspaces.push(newSubspaceRecord(`${sp.id}-${nextSubspaceLetter()}1`, stats.unsplit, 'available', null));
          renderSplitView();
          Facilio.toast.success('Remaining area split', `${formatSqft(stats.unsplit)} formed into a new available sub-space.`);
        }
      });
    });

    /* Bulk-select bar: checkboxes are already wired app-wide (select-all +
       per-row, see js/app.js), this just reacts to that shared state. */
    const tbody = $('#split-subspaces-tbody');
    const bulkBar = $('#subspace-bulk-bar');
    const bulkCount = $('#subspace-bulk-count');
    function refreshBulkBar() {
      const checked = $$('[data-row-check]', tbody).filter(cb => cb.checked);
      if (bulkBar) bulkBar.classList.toggle('is-visible', checked.length > 0);
      if (bulkCount) bulkCount.textContent = `${checked.length} selected`;
    }
    if (tbody) {
      tbody.addEventListener('change', (e) => { if (e.target.matches('[data-row-check]')) refreshBulkBar(); });
      const table = tbody.closest('table');
      const selectAllCb = table ? table.querySelector('[data-select-all]') : null;
      if (selectAllCb) selectAllCb.addEventListener('change', refreshBulkBar);
    }
    const bulkRemoveBtn = $('#subspace-bulk-remove');
    if (bulkRemoveBtn) bulkRemoveBtn.addEventListener('click', () => {
      const checkedIds = $$('[data-row-check]', tbody).filter(cb => cb.checked).map(cb => cb.dataset.rowCheck);
      if (!checkedIds.length) return;
      Facilio.confirm({
        title: `Remove ${checkedIds.length} sub-space${checkedIds.length === 1 ? '' : 's'}?`,
        message: `${checkedIds.join(', ')} will be deleted and their area returned to Unit ${sp.id}’s unsplit total. This can’t be undone.`,
        variant: 'danger',
        confirmLabel: 'Remove',
        onConfirm: () => {
          subspaces = subspaces.filter(s => checkedIds.indexOf(s.id) === -1);
          renderSplitView();
          Facilio.toast.success('Sub-spaces removed', `${checkedIds.length} sub-space${checkedIds.length === 1 ? '' : 's'} removed.`);
        }
      });
    });
  }

  function wireAllocateWizard() {
    const root = $('#spaces-allocate-app');
    if (!root) return;

    const preselect = getParam('space');
    if (preselect && spaces.some(sp => sp.id === preselect && sp.status === 'available')) {
      wizard.selectedSpaceId = preselect;
    }

    renderCustomerPreview();
    renderSpaceOptions();
    renderSplitBar();
    wireViewToggle();
    goToStep(1);

    /* Deep links from Business Hub → Lead overview: ?step=2 opens the Space
       step directly (View Details on a proposed space), ?for=<company> says
       which lead the allocation was started from. */
    const startStep = Number(getParam('step'));
    if (startStep >= 2 && startStep <= 4) goToStep(startStep);
    const forCompany = getParam('for');
    if (forCompany) {
      const unit = preselect ? `Unit ${preselect}` : null;
      Facilio.toast.info('Allocate space', unit
        ? (wizard.selectedSpaceId ? `${unit} is selected for ${forCompany}.` : `${unit} isn't available right now — pick another space for ${forCompany}.`)
        : `Allocating a space for ${forCompany}.`);
    }

    /* Step 2 filter row: floor / sort / status / search — previously decorative */
    const floorFilter = $('#space-floor-filter');
    if (floorFilter) floorFilter.addEventListener('change', (e) => { spFilters.floor = e.target.value; renderSpaceOptions(); });
    const sortSelect = $('#space-sort-select');
    if (sortSelect) sortSelect.addEventListener('change', (e) => { spFilters.sort = e.target.value; renderSpaceOptions(); });
    const statusFilter = $('#space-status-filter');
    if (statusFilter) statusFilter.addEventListener('change', (e) => { spFilters.status = e.target.value; renderSpaceOptions(); });
    const spaceSearch = $('#space-search-input');
    if (spaceSearch) spaceSearch.addEventListener('input', (e) => { spFilters.search = e.target.value.trim().toLowerCase(); renderSpaceOptions(); });

    /* Step 1 "Required area" now feeds the AI split suggestion in Step 2 */
    const requirementInput = $('#space-requirement-input');
    if (requirementInput) {
      wizard.requiredArea = parseInt(requirementInput.value.replace(/[^\d]/g, ''), 10) || 1200;
      requirementInput.addEventListener('input', (e) => {
        wizard.requiredArea = parseInt(e.target.value.replace(/[^\d]/g, ''), 10) || 0;
      });
    }

    $('#customer-select').addEventListener('change', (e) => { wizard.customerId = e.target.value; renderCustomerPreview(); });
    const newCustomerBtn = $('#new-customer-btn');
    if (newCustomerBtn) newCustomerBtn.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Coming soon', 'Adding a new customer record isn’t wired up in this prototype yet.'); });

    $$('.stepper-step').forEach(el => {
      el.addEventListener('click', () => {
        const n = Number(el.dataset.step);
        if (n < wizard.step || el.classList.contains('is-done')) goToStep(n);
      });
    });

    $('#step1-continue').addEventListener('click', () => goToStep(2));
    $('#step2-continue').addEventListener('click', () => {
      if (!wizard.selectedSpaceId) { Facilio.toast.warning('Select a space', 'Choose a space before continuing.'); return; }
      goToStep(3);
    });
    $('#step3-continue').addEventListener('click', () => goToStep(4));
    $$('[data-step-back]').forEach(btn => btn.addEventListener('click', () => goToStep(Math.max(1, wizard.step - 1))));

    $$('[data-save-draft]').forEach(btn => btn.addEventListener('click', () => Facilio.toast.success('Draft saved', 'You can continue this allocation later from Spaces.')));

    /* Split flow */
    const splitOverlay = $('#split-overlay');
    $$('[data-open-split]').forEach(btn => btn.addEventListener('click', () => {
      const sp = spaces.find(s => s.id === wizard.selectedSpaceId);
      // Re-open the same unit's previously-saved split (if any); otherwise start fresh.
      subspaces = (sp && wizard.splitSaved && wizard.splitUnitId === sp.id) ? wizard.subspacesSnapshot.map(s => ({ ...s })) : [];
      subspaceSearch = '';
      const searchInput = $('#subspace-search-input');
      if (searchInput) searchInput.value = '';
      aiDismissed = false;
      renderSplitView();
      splitOverlay.style.display = 'block';
      $('#space-select-panel').style.display = 'none';
    }));
    const backFromSplit = $('#split-back-link');
    if (backFromSplit) backFromSplit.addEventListener('click', (e) => {
      e.preventDefault();
      splitOverlay.style.display = 'none';
      $('#space-select-panel').style.display = 'block';
      renderSplitBar();
    });
    const continueWithoutSplit = $('#continue-without-splitting');
    if (continueWithoutSplit) continueWithoutSplit.addEventListener('click', (e) => { e.preventDefault(); goToStep(3); });

    const applySuggestion = $('#apply-suggestion-btn');
    if (applySuggestion) applySuggestion.addEventListener('click', () => {
      const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch) || spaces[0];
      const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
      const need = Math.min(Math.max(wizard.requiredArea || Math.round(sp.area * 0.7), 1), sp.area - 100);
      const remainder = sp.area - need;
      const letter = nextSubspaceLetter();
      subspaces.push(newSubspaceRecord(`${sp.id}-${letter}1`, need, 'occupied', c.id));
      subspaces.push(newSubspaceRecord(`${sp.id}-${letter}2`, remainder, 'available', null));
      renderSplitView();
      Facilio.toast.success('Suggestion applied', `Unit ${sp.id} split into ${formatSqft(need)} (allocated to ${c.name}) and ${formatSqft(remainder)} available.`);
    });
    const dismissSuggestion = $('#dismiss-suggestion');
    if (dismissSuggestion) dismissSuggestion.addEventListener('click', () => { aiDismissed = true; $('#split-ai-card').style.display = 'none'; });

    const addSubspace = $('#add-subspace-btn');
    if (addSubspace) addSubspace.addEventListener('click', () => {
      const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch) || spaces[0];
      const stats = computeSplitStats(sp);
      const area = stats.unsplit > 0 ? stats.unsplit : Math.min(200, sp.area);
      subspaces.push(newSubspaceRecord(`${sp.id}-${nextSubspaceLetter()}1`, area, 'available', null));
      renderSplitView();
      Facilio.toast.success('Sub-space added', 'Edit its details in the table and click Save.');
    });
    const subspaceSearchInput = $('#subspace-search-input');
    if (subspaceSearchInput) subspaceSearchInput.addEventListener('input', (e) => { subspaceSearch = e.target.value.trim().toLowerCase(); renderSplitView(); });

    const layoutToggle = $('#parent-layout-toggle');
    if (layoutToggle) layoutToggle.addEventListener('click', () => {
      parentLayoutCompact = !parentLayoutCompact;
      renderSplitView();
      Facilio.toast.info(parentLayoutCompact ? 'List layout' : 'Grid layout', `Parent Space Overview switched to ${parentLayoutCompact ? 'list' : 'grid'} view.`);
    });

    const saveSplit = $('#save-space-btn');
    if (saveSplit) saveSplit.addEventListener('click', () => {
      const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch) || spaces[0];
      if (!subspaces.length) { Facilio.toast.warning('Nothing to save', 'Apply the AI suggestion or add at least one sub-space first.'); return; }
      const stats = computeSplitStats(sp);
      const unsplitNote = stats.unsplit > 0 ? ` ${formatSqft(stats.unsplit)} will remain unsplit.` : '';
      Facilio.confirm({
        title: 'Save this split?',
        message: `Unit ${sp.id} will be split into ${subspaces.length} sub-space${subspaces.length === 1 ? '' : 's'} — ${formatSqft(stats.allocated)} allocated and ${formatSqft(stats.available)} available.${unsplitNote} This finalizes the allocation for this unit.`,
        variant: 'success', icon: 'save',
        confirmLabel: 'Save space',
        onConfirm: () => {
          wizard.splitSaved = true;
          wizard.splitUnitId = sp.id;
          wizard.subspacesSnapshot = subspaces.map(s => ({ ...s }));
          Facilio.toast.success('Space saved', `Unit ${sp.id} split into ${subspaces.length} sub-spaces — ${formatSqft(stats.allocated)} allocated, ${formatSqft(stats.available)} available.`);
          // Explicit success screen — a distinct "split saved" acknowledgment
          // (not just the toast above) shown on top of the still-open Split &
          // Allocation screen, that the user confirms before moving into
          // Documents, rather than jumping there silently.
          Facilio.confirm({
            title: `Unit ${sp.id} split successfully!`,
            message: `${subspaces.length} sub-space${subspaces.length === 1 ? '' : 's'} saved — ${formatSqft(stats.allocated)} allocated, ${formatSqft(stats.available)} available. You can now upload the required documents.`,
            variant: 'success', icon: 'check-circle',
            confirmLabel: 'Continue to Documents',
            hideCancel: true,
            onConfirm: () => {
              // Only now restore the Step-2 space panel (still hidden from
              // opening the split overlay) and refresh its copy so it reads
              // "Edit split" if the user comes back later, then move on.
              splitOverlay.style.display = 'none';
              $('#space-select-panel').style.display = 'block';
              renderSplitBar();
              goToStep(3);
            }
          });
        }
      });
    });

    /* Documents */
    $$('[data-upload-doc]').forEach(btn => btn.addEventListener('click', () => Facilio.toast.info('Coming soon', 'File upload isn’t wired up in this prototype yet.')));
    $$('[data-view-doc]').forEach(btn => btn.addEventListener('click', () => Facilio.toast.info('Opening document', 'This is a demo action.')));

    /* Review */
    const confirmCheckbox = $('#confirm-checkbox');
    const allocateBtn = $('#allocate-space-btn');
    confirmCheckbox.addEventListener('change', () => { allocateBtn.disabled = !confirmCheckbox.checked; });
    allocateBtn.addEventListener('click', () => {
      const c = customers.find(cust => cust.id === wizard.customerId) || customers[0];
      const sp = spaces.find(s => s.id === wizard.selectedSpaceId) || spaces.find(s => s.bestMatch);
      Facilio.toast.success('Space allocated', `Unit ${sp.id} allocated to ${c.name}. Redirecting…`);
      setTimeout(() => {
        window.location.href = `spaces.html?allocated=${sp.id}&customer=${encodeURIComponent(c.name)}`;
      }, 900);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderSpacesOverview();
    wireAllocateWizard();
  });
})();
