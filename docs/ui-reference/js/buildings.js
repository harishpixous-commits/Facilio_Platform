/* ==========================================================================
   FACILIO — Buildings (Allocation) interactions
   In-memory demo data — resets on reload, same pattern as business-hub.js
   and communication.js. Single building in scope: "Skyline Business Park".
   ========================================================================== */

(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ---- Room roster: 4 floors x 6 rooms = 24 rooms ----------------------- */
  const ROOM_STATUS_LABEL = {
    available: 'Available', occupied: 'Occupied', maintenance: 'Maintenance',
    reserved: 'Reserved', blocked: 'Blocked'
  };

  let rooms = [
    { id: '101', floor: 1, area: '850 sq ft', status: 'available', occupant: '—' },
    { id: '102', floor: 1, area: '1,200 sq ft', status: 'occupied', occupant: 'XYZ Ltd' },
    { id: '103', floor: 1, area: '980 sq ft', status: 'maintenance', occupant: '—' },
    { id: '104', floor: 1, area: '1,500 sq ft', status: 'available', occupant: '—' },
    { id: '105', floor: 1, area: '900 sq ft', status: 'reserved', occupant: '—' },
    { id: '106', floor: 1, area: '1,100 sq ft', status: 'blocked', occupant: '—' },
    { id: '201', floor: 2, area: '1,200 sq ft', status: 'occupied', occupant: 'Nova Tech' },
    { id: '202', floor: 2, area: '950 sq ft', status: 'available', occupant: '—' },
    { id: '203', floor: 2, area: '1,050 sq ft', status: 'occupied', occupant: 'ABC Technologies' },
    { id: '204', floor: 2, area: '870 sq ft', status: 'available', occupant: '—' },
    { id: '205', floor: 2, area: '1,300 sq ft', status: 'reserved', occupant: '—' },
    { id: '206', floor: 2, area: '900 sq ft', status: 'maintenance', occupant: '—' },
    { id: '301', floor: 3, area: '1,100 sq ft', status: 'occupied', occupant: 'Silverline Exports' },
    { id: '302', floor: 3, area: '1,200 sq ft', status: 'occupied', occupant: 'Nova Tech' },
    { id: '303', floor: 3, area: '980 sq ft', status: 'available', occupant: '—' },
    { id: '304', floor: 3, area: '1,050 sq ft', status: 'maintenance', occupant: '—' },
    { id: '305', floor: 3, area: '900 sq ft', status: 'available', occupant: '—' },
    { id: '306', floor: 3, area: '1,150 sq ft', status: 'blocked', occupant: '—' },
    { id: '401', floor: 4, area: '1,250 sq ft', status: 'occupied', occupant: 'Prime Capital Partners' },
    { id: '402', floor: 4, area: '900 sq ft', status: 'available', occupant: '—' },
    { id: '403', floor: 4, area: '1,000 sq ft', status: 'available', occupant: '—' },
    { id: '404', floor: 4, area: '950 sq ft', status: 'occupied', occupant: 'Coral Wave Media' },
    { id: '405', floor: 4, area: '1,100 sq ft', status: 'available', occupant: '—' },
    { id: '406', floor: 4, area: '1,050 sq ft', status: 'reserved', occupant: '—' }
  ];

  window.FacilioBuildings = { rooms, ROOM_STATUS_LABEL };

  let roomFloorFilter = 1;
  let roomStatusFilter = 'all';
  let roomSearchTerm = '';
  let roomSizeFilter = 'all';
  const roomPg = { page: 1, size: 5 };
  const sqft = (a) => Number(String(a).replace(/[^0-9]/g, ''));

  function roomBadge(status) {
    return `<span class="room-badge room-badge--${status}">${ROOM_STATUS_LABEL[status]}</span>`;
  }

  function filteredRooms() {
    const q = roomSearchTerm.trim().toLowerCase();
    return rooms.filter((r) =>
      (roomFloorFilter === 'all' || r.floor === roomFloorFilter) &&
      (roomStatusFilter === 'all' || r.status === roomStatusFilter) &&
      (roomSizeFilter === 'all' || (roomSizeFilter === 's' ? sqft(r.area) < 1000 : roomSizeFilter === 'm' ? sqft(r.area) >= 1000 && sqft(r.area) <= 1200 : sqft(r.area) > 1200)) &&
      (!q || ('room ' + r.id + ' ' + r.occupant).toLowerCase().includes(q)));
  }

  function renderRoomsTable() {
    const tbody = $('#rooms-tbody');
    if (!tbody) return;
    const all = filteredRooms();
    const pages = Math.max(1, Math.ceil(all.length / roomPg.size));
    if (roomPg.page > pages) roomPg.page = pages;
    const start = (roomPg.page - 1) * roomPg.size;
    const rows = all.slice(start, start + roomPg.size);
    const filtered = roomFloorFilter !== 'all' || roomStatusFilter !== 'all' || roomSizeFilter !== 'all' || !!roomSearchTerm.trim();
    const countLabel = $('#rooms-count-label');
    if (countLabel) countLabel.textContent = filtered ? `Showing ${all.length} of ${rooms.length} rooms` : `Rooms · ${rooms.length}`;
    const clear = $('#rooms-clear'); if (clear) clear.disabled = !filtered;
    const ff = $('#room-floor-filter'); if (ff) ff.value = String(roomFloorFilter);
    const range = $('#rooms-range'); if (range) range.textContent = all.length ? `${start + 1}–${start + rows.length} of ${all.length}` : '0 of 0';
    const box = $('#rooms-pages');
    if (box) {
      const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
      let h = `<button type="button" class="tv-pager__arrow" data-page="${roomPg.page - 1}" ${roomPg.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
      for (let i = 1; i <= pages; i++) h += `<button type="button" data-page="${i}" class="${i === roomPg.page ? 'is-active' : ''}" aria-label="Page ${i}">${i}</button>`;
      h += `<button type="button" class="tv-pager__arrow" data-page="${roomPg.page + 1}" ${roomPg.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
      box.innerHTML = h;
    }

    if (!rows.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No rooms match these filters. Try clearing them.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="room-${r.id}" /></td>
        <td class="tv-strong">Room ${r.id}</td>
        <td>Floor ${r.floor}</td>
        <td>${r.area}</td>
        <td>${roomBadge(r.status)}</td>
        <td>${r.occupant === '—' ? '<span style="color:var(--color-text-faint)">—</span>' : `<span class="tv-strong" style="font-weight:500">${r.occupant}</span>`}</td>
        <td class="tv-col-action"><a class="tv-action" href="buildings-room-detail.html?room=${r.id}">${r.status === 'available' ? 'Allocate' : r.status === 'maintenance' ? 'Track repair' : 'View room'}</a></td>
      </tr>
    `).join('');
  }

  function renderFloorCards() {
    $$('[data-floor-card]').forEach((card) => {
      const floor = Number(card.dataset.floorCard);
      const floorRooms = rooms.filter(r => r.floor === floor);
      const occupied = floorRooms.filter(r => r.status === 'occupied').length;
      const available = floorRooms.filter(r => r.status === 'available').length;
      const maint = floorRooms.filter(r => r.status === 'maintenance').length;
      card.querySelector('[data-fc-rooms]').textContent = floorRooms.length;
      card.querySelector('[data-fc-occupied]').textContent = occupied;
      card.querySelector('[data-fc-available]').textContent = available;
      card.querySelector('[data-fc-maintenance]').textContent = maint;
    });
  }

  function setRoomFloorFilter(floor) {
    roomFloorFilter = floor; roomPg.page = 1;
    $$('[data-floor-pill]').forEach(p => p.classList.toggle('is-active', Number(p.dataset.floorPill) === floor));
    renderRoomsTable();
  }

  /* ---- Staff roster -------------------------------------------------- */
  const staff = [
    { name: 'Farhan Ali', initials: 'FA', role: 'Security', roleLabel: 'Security Guard', shift: 'Day (9AM–6PM)', checkIn: '08:58 AM', status: 'Present', area: 'Floor 1 — Main Lobby' },
    { name: 'Rakesh Singh', initials: 'RS', role: 'Security', roleLabel: 'Security Guard', shift: 'Night (6PM–9AM)', checkIn: '—', status: 'Absent', area: 'Floor 1 — Main Lobby' },
    { name: 'Vikram Rao', initials: 'VR', role: 'Security', roleLabel: 'Security Supervisor', shift: 'Day (9AM–6PM)', checkIn: '08:40 AM', status: 'Present', area: 'All floors' },
    { name: 'Meena Iyer', initials: 'MI', role: 'Housekeeping', roleLabel: 'Housekeeping Staff', shift: 'Day (7AM–3PM)', checkIn: '07:05 AM', status: 'Present', area: 'Floor 2' },
    { name: 'Sunita Devi', initials: 'SD', role: 'Housekeeping', roleLabel: 'Housekeeping Staff', shift: 'Day (7AM–3PM)', checkIn: '07:10 AM', status: 'Present', area: 'Floor 3' },
    { name: 'Geeta Nair', initials: 'GN', role: 'Housekeeping', roleLabel: 'Housekeeping Lead', shift: 'Day (7AM–3PM)', checkIn: '—', status: 'Late', area: 'Floor 1' },
    { name: 'Naveen Kumar', initials: 'NK', role: 'Housekeeping', roleLabel: 'Housekeeping Staff', shift: 'Evening (2PM–10PM)', checkIn: '02:05 PM', status: 'Present', area: 'Floor 4' },
    { name: 'Arjun Mehta', initials: 'AM', role: 'Maintenance', roleLabel: 'AC Technician', shift: 'Day (9AM–6PM)', checkIn: '09:12 AM', status: 'Present', area: 'Floor 4' },
    { name: 'Deepak Sharma', initials: 'DS', role: 'Maintenance', roleLabel: 'Electrician', shift: 'Day (9AM–6PM)', checkIn: '—', status: 'Absent', area: 'All floors' },
    { name: 'Irfan Khan', initials: 'IK', role: 'Maintenance', roleLabel: 'Plumber', shift: 'Day (9AM–6PM)', checkIn: '09:20 AM', status: 'Present', area: 'Floor 4' },
    { name: 'Ramesh Yadav', initials: 'RY', role: 'Maintenance', roleLabel: 'Facility Technician', shift: 'Day (9AM–6PM)', checkIn: '—', status: 'Late', area: 'All floors' },
    { name: 'Pooja Verma', initials: 'PV', role: 'Maintenance', roleLabel: 'Generator Technician', shift: 'On-call', checkIn: '—', status: 'Absent', area: 'Basement' },
    { name: 'Ayesha Siddiqui', initials: 'AS', role: 'Reception', roleLabel: 'Front Desk Executive', shift: 'Day (9AM–6PM)', checkIn: '08:55 AM', status: 'Present', area: 'Ground Floor' },
    { name: 'Kabir Malhotra', initials: 'KM', role: 'Reception', roleLabel: 'Front Desk Executive', shift: 'Evening (2PM–10PM)', checkIn: '—', status: 'Absent', area: 'Ground Floor' },
    { name: 'Neha Kapoor', initials: 'NK', role: 'Facility Manager', roleLabel: 'Facility Manager', shift: 'Day (9AM–6PM)', checkIn: '08:30 AM', status: 'Present', area: 'All floors' },
    { name: 'Suresh Pillai', initials: 'SP', role: 'Facility Manager', roleLabel: 'Assistant Facility Manager', shift: 'Day (9AM–6PM)', checkIn: '—', status: 'Late', area: 'All floors' }
  ];

  let staffRoleFilter = 'Security';
  const sf = { q: '', shift: 'all', status: 'all', area: 'all' };
  const staffPg = { page: 1, size: 5 };

  function filteredStaff() {
    const q = sf.q.trim().toLowerCase();
    return staff.filter((s) =>
      (!staffRoleFilter || s.role === staffRoleFilter) &&
      (sf.shift === 'all' || s.shift.startsWith(sf.shift)) &&
      (sf.status === 'all' || s.status === sf.status) &&
      (sf.area === 'all' || s.area.startsWith(sf.area)) &&
      (!q || (s.name + ' ' + s.roleLabel + ' ' + s.area).toLowerCase().includes(q)));
  }

  function renderStaffTable() {
    const tbody = $('#staff-tbody');
    if (!tbody) return;
    $$('#staff-chip-row .chip[data-chip]').forEach((c) => {
      const n = staff.filter((x) => x.role === c.dataset.chip).length;
      const cnt = c.querySelector('.chip__count'); if (cnt) cnt.textContent = n;
      c.classList.toggle('is-active', c.dataset.chip === staffRoleFilter);
    });
    const all = filteredStaff();
    const pages = Math.max(1, Math.ceil(all.length / staffPg.size));
    if (staffPg.page > pages) staffPg.page = pages;
    const start = (staffPg.page - 1) * staffPg.size;
    const rows = all.slice(start, start + staffPg.size);
    const filtered = !!(staffRoleFilter || sf.q.trim() || sf.shift !== 'all' || sf.status !== 'all' || sf.area !== 'all');
    const countLabel = $('#staff-count-label');
    if (countLabel) countLabel.textContent = filtered ? `Showing ${all.length} of ${staff.length} staff` : `Staff · ${staff.length}`;
    const clear = $('#staff-clear'); if (clear) clear.disabled = !filtered;
    const range = $('#staff-range'); if (range) range.textContent = all.length ? `${start + 1}–${start + rows.length} of ${all.length}` : '0 of 0';
    const box = $('#staff-pages');
    if (box) {
      const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
      let h = `<button type="button" class="tv-pager__arrow" data-page="${staffPg.page - 1}" ${staffPg.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
      for (let i = 1; i <= pages; i++) h += `<button type="button" data-page="${i}" class="${i === staffPg.page ? 'is-active' : ''}" aria-label="Page ${i}">${i}</button>`;
      h += `<button type="button" class="tv-pager__arrow" data-page="${staffPg.page + 1}" ${staffPg.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
      box.innerHTML = h;
    }
    if (!rows.length) { tbody.innerHTML = '<tr class="empty-row"><td colspan="8">No staff match these filters. Try clearing them.</td></tr>'; return; }
    tbody.innerHTML = rows.map((s) => {
      const i = staff.indexOf(s);
      const statusClass = s.status === 'Present' ? 'room-badge--available' : s.status === 'Late' ? 'room-badge--maintenance' : 'room-badge--blocked';
      const act = s.status === 'Absent' ? 'Find cover' : s.status === 'Late' ? 'Send reminder' : 'View profile';
      return `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="staff-${i}" /></td>
        <td class="tv-strong"><span class="people-avatar" style="width:28px;height:28px;font-size:11px;display:inline-flex;margin-right:8px;vertical-align:middle;">${s.initials}</span>${s.name}</td>
        <td>${s.roleLabel}</td>
        <td>${s.shift}</td>
        <td>${s.checkIn}</td>
        <td><span class="room-badge ${statusClass}">${s.status}</span></td>
        <td>${s.area}</td>
        <td class="tv-col-action"><button type="button" class="tv-action" data-staff-act="${i}">${act}</button></td>
      </tr>`;
    }).join('');
  }

  function wireStaffTable() {
    const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    const go = () => { staffPg.page = 1; renderStaffTable(); };
    on('#staff-search', 'input', (e) => { sf.q = e.target.value; go(); });
    on('#staff-shift-filter', 'change', (e) => { sf.shift = e.target.value; go(); });
    on('#staff-status-filter', 'change', (e) => { sf.status = e.target.value; go(); });
    on('#staff-area-filter', 'change', (e) => { sf.area = e.target.value; go(); });
    on('#staff-page-size', 'change', (e) => { staffPg.size = Number(e.target.value); go(); });
    on('#staff-pages', 'click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; staffPg.page = Number(b.dataset.page); renderStaffTable(); });
    on('#staff-clear', 'click', () => {
      staffRoleFilter = null; Object.assign(sf, { q: '', shift: 'all', status: 'all', area: 'all' });
      ['#staff-search'].forEach((x) => { $(x).value = ''; });
      ['#staff-shift-filter', '#staff-status-filter', '#staff-area-filter'].forEach((x) => { $(x).value = 'all'; });
      go();
    });
    on('#staff-export', 'click', () => {
      const rows = filteredStaff();
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const csv = [['Staff', 'Role', 'Shift', 'Check-in', 'Status', 'Assigned area'], ...rows.map((s) => [s.name, s.roleLabel, s.shift, s.checkIn, s.status, s.area])].map((r) => r.map(q).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'skyline-staff.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      Facilio.toast.success('Exported', `${rows.length} staff saved as skyline-staff.csv`);
    });
    on('#staff-tbody', 'click', (e) => {
      const b = e.target.closest('[data-staff-act]'); if (!b) return;
      const s = staff[Number(b.dataset.staffAct)];
      if (s.status === 'Absent') Facilio.toast.success('Cover requested', `Asked the ${s.role} team to cover ${s.name}'s ${s.shift.split(' ')[0].toLowerCase()} shift.`);
      else if (s.status === 'Late') { Facilio.toast.info('Reminder sent', `${s.name} was reminded to check in.`); b.textContent = 'Reminded'; b.disabled = true; }
      else Facilio.toast.info(s.name, `${s.roleLabel} · ${s.shift} · ${s.area} · checked in ${s.checkIn}`);
    });

    /* Add staff (tab-bar button) */
    on('#open-add-staff', 'click', () => {
      $('#add-staff-form').reset(); $$('#add-staff-form .as-err').forEach((x) => { x.textContent = ''; }); $$('#add-staff-form .as-field').forEach((x) => x.classList.remove('is-bad'));
      if (staffRoleFilter) $('#as-role').value = staffRoleFilter;
      Facilio.modal.open('add-staff-modal'); setTimeout(() => $('#as-name').focus(), 50);
    });
    on('#as-save', 'click', () => {
      const v = (id) => $(id).value.trim();
      const err = (id, m) => { const f = $(id).closest('.as-field'); f.classList.toggle('is-bad', !!m); f.querySelector('.as-err').textContent = m || ''; return !m; };
      let ok = err('#as-name', v('#as-name') ? '' : 'Enter the staff member’s name.');
      ok = err('#as-phone', /^[+0-9 ()-]{8,}$/.test(v('#as-phone')) ? '' : 'Enter a valid phone number.') && ok;
      ok = err('#as-title', v('#as-title') ? '' : 'Add a job title.') && ok;
      if (!ok) return;
      const name = v('#as-name');
      staff.unshift({ name, initials: name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), role: $('#as-role').value, roleLabel: v('#as-title'), shift: $('#as-shift').value, checkIn: '—', status: 'Absent', area: $('#as-area').value });
      Facilio.modal.close('add-staff-modal');
      staffRoleFilter = $('#as-role').value; staffPg.page = 1; renderStaffTable();
      Facilio.toast.success('Staff added', `${name} joined the ${staffRoleFilter} team.`);
    });
  }

  /* ---- Infrastructure devices ------------------------------------------ */
  const devices = [
    { id: 'CCTV-LB-01', type: 'CCTV Camera', location: 'Main Lobby Entrance', floor: 'Ground Floor', status: 'Active', updated: '2025-08-28' },
    { id: 'CCTV-LB-02', type: 'CCTV Camera', location: 'Office B Back Exit', floor: 'Ground Floor', status: 'Active', updated: '2025-08-26' },
    { id: 'FE-3F-R302', type: 'Fire Extinguisher', location: 'Room 302 Hallway', floor: '3rd Floor', status: 'Active', updated: '2025-08-27' },
    { id: 'FE-1F-LOBBY', type: 'Fire Extinguisher', location: 'Main Lobby', floor: 'Ground Floor', status: 'Active', updated: '2025-08-27' },
    { id: 'AC-GF-MAIN', type: 'Access Control', location: 'Main Entry Turnstile', floor: 'Ground Floor', status: 'Active', updated: '2025-08-28' },
    { id: 'AC-GF-BACK', type: 'Access Control', location: 'Back Entry Door', floor: 'Ground Floor', status: 'Active', updated: '2025-08-28' },
    { id: 'AC-2F-OFFICEB', type: 'Access Control', location: 'Office B Door', floor: '2nd Floor', status: 'Active', updated: '2025-08-20' },
    { id: 'AC-3F-SERVER', type: 'Access Control', location: 'Server Room Door', floor: '3rd Floor', status: 'Inactive', updated: '2025-08-20' },
    { id: 'WIFI-2F-OPEN', type: 'Wi-Fi Access Point', location: 'Open Space Central', floor: '2nd Floor', status: 'Active', updated: '2025-08-25' },
    { id: 'WIFI-1F-CAFE', type: 'Wi-Fi Access Point', location: 'Cafeteria', floor: '1st Floor', status: 'Active', updated: '2025-08-25' },
    { id: 'SENSOR-1F-T01', type: 'Temperature Sensor', location: 'Cafeteria Kitchen', floor: '1st Floor', status: 'Maintenance', updated: '2025-08-28' },
    { id: 'PCAM-B1-E1', type: 'Parking Camera', location: 'Basement Entry Gate', floor: 'Basement 1', status: 'Inactive', updated: '2025-08-20' }
  ];

  let deviceTypeFilter = 'CCTV Camera';
  let deviceStatusFilter = 'all';
  let deviceSearchTerm = '';
  let deviceFloorFilter = 'all';
  let deviceUpdatedFilter = 'all';
  const devPg = { page: 1, size: 5 };
  const TODAY = new Date('2025-08-28');

  function deviceStatusBadge(status) {
    const cls = status === 'Active' ? 'room-badge--available' : status === 'Maintenance' ? 'room-badge--maintenance' : 'room-badge--blocked';
    return `<span class="room-badge ${cls}">${status}</span>`;
  }

  function filteredDevices() {
    const q = deviceSearchTerm.trim().toLowerCase();
    return devices.filter((d) => {
      const age = (TODAY - new Date(d.updated)) / 864e5;
      return (!deviceTypeFilter || d.type === deviceTypeFilter) &&
        (deviceStatusFilter === 'all' || d.status === deviceStatusFilter) &&
        (deviceFloorFilter === 'all' || d.floor === deviceFloorFilter) &&
        (deviceUpdatedFilter === 'all' || (deviceUpdatedFilter === '7' ? age <= 7 : age > 7)) &&
        (!q || (d.id + ' ' + d.location).toLowerCase().includes(q));
    });
  }

  function renderDevicesTable() {
    const tbody = $('#devices-tbody');
    if (!tbody) return;
    $$('#device-chip-row .chip[data-chip]').forEach((c) => {
      const cnt = c.querySelector('.chip__count'); if (cnt) cnt.textContent = devices.filter((d) => d.type === c.dataset.chip).length;
      c.classList.toggle('is-active', c.dataset.chip === deviceTypeFilter);
    });
    const all = filteredDevices();
    const pages = Math.max(1, Math.ceil(all.length / devPg.size));
    if (devPg.page > pages) devPg.page = pages;
    const start = (devPg.page - 1) * devPg.size;
    const rows = all.slice(start, start + devPg.size);
    const filtered = !!(deviceTypeFilter || deviceStatusFilter !== 'all' || deviceFloorFilter !== 'all' || deviceUpdatedFilter !== 'all' || deviceSearchTerm.trim());
    const head = $('#devices-count-label');
    if (head) head.textContent = filtered ? `Showing ${all.length} of ${devices.length} devices` : `Device Directory · ${devices.length}`;
    const clear = $('#device-clear'); if (clear) clear.disabled = !filtered;
    const range = $('#devices-range'); if (range) range.textContent = all.length ? `${start + 1}–${start + rows.length} of ${all.length}` : '0 of 0';
    const box = $('#devices-pages');
    if (box) {
      const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
      let h = `<button type="button" class="tv-pager__arrow" data-page="${devPg.page - 1}" ${devPg.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
      for (let i = 1; i <= pages; i++) h += `<button type="button" data-page="${i}" class="${i === devPg.page ? 'is-active' : ''}" aria-label="Page ${i}">${i}</button>`;
      h += `<button type="button" class="tv-pager__arrow" data-page="${devPg.page + 1}" ${devPg.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
      box.innerHTML = h;
    }
    if (!rows.length) { tbody.innerHTML = '<tr class="empty-row"><td colspan="8">No devices match these filters. Try clearing them.</td></tr>'; return; }
    tbody.innerHTML = rows.map(d => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="${d.id}" /></td>
        <td class="tv-strong">${d.id}</td>
        <td>${d.type}</td>
        <td>${d.location}</td>
        <td>${d.floor}</td>
        <td>${deviceStatusBadge(d.status)}</td>
        <td>${d.updated}</td>
        <td class="tv-col-action"><a class="tv-action" href="buildings-device-detail.html?device=${encodeURIComponent(d.id)}">${d.status === 'Active' ? 'View device' : d.status === 'Maintenance' ? 'Track repair' : 'Raise ticket'}</a></td>
      </tr>
    `).join('');
  }

  /* ---- Maintenance requests --------------------------------------------- */
  const maintenanceRequests = [
    { code: 'M-110', issue: 'Generator scheduled service', location: 'Floor 1', category: 'Infrastructure', priority: 'Medium', assignee: 'Facility Management', due: '30-04-2026', status: 'Scheduled' },
    { code: 'M-111', issue: 'Backup generator fuel refill', location: 'Basement 1', category: 'Infrastructure', priority: 'Low', assignee: 'Facility Management', due: '05-10-2026', status: 'Open' },
    { code: 'M-101', issue: 'AC not cooling', location: 'Room 402', category: 'HVAC', priority: 'High', assignee: 'Arjun Mehta', due: '20-09-2026', status: 'In Progress' },
    { code: 'M-102', issue: 'Server room AC fault', location: 'Server Room', category: 'HVAC', priority: 'High', assignee: 'Arjun Mehta', due: '19-09-2026', status: 'Overdue' },
    { code: 'M-104', issue: 'Leak near restroom', location: 'Floor 4', category: 'Plumbing', priority: 'High', assignee: 'Irfan Khan', due: '18-09-2026', status: 'Open' },
    { code: 'M-105', issue: 'Water heater not working', location: 'Unit 7C', category: 'Plumbing', priority: 'Medium', assignee: 'Irfan Khan', due: '21-09-2026', status: 'Open' },
    { code: 'M-103', issue: 'Light flickering in corridor', location: 'Floor 1', category: 'Electrical', priority: 'Low', assignee: 'Deepak Sharma', due: '29-08-2026', status: 'Open' },
    { code: 'M-106', issue: 'Elevator inspection', location: 'Main Lobby', category: 'Safety', priority: 'High', assignee: 'Facility Management', due: '22-09-2026', status: 'Due Today' },
    { code: 'M-107', issue: 'Fire extinguisher recharge', location: 'Floor 3', category: 'Safety', priority: 'Medium', assignee: 'Facility Management', due: '10-09-2026', status: 'Overdue' },
    { code: 'M-108', issue: 'Deep cleaning — Floor 3', location: 'Floor 3', category: 'Cleaning', priority: 'Low', assignee: 'Housekeeping', due: '25-09-2026', status: 'Open' },
    { code: 'M-109', issue: 'Carpet stain removal — Lobby', location: 'Main Lobby', category: 'Cleaning', priority: 'Low', assignee: 'Housekeeping', due: '26-09-2026', status: 'Completed' }
  ];

  /* Exported alongside rooms/ROOM_STATUS_LABEL so other pages — e.g.
     notifications.js — can reference a real maintenance request. */
  window.FacilioBuildings.maintenanceRequests = maintenanceRequests;

  let maintenanceCategoryFilter = 'Infrastructure';

  function maintenanceStatusBadge(status) {
    const map = { 'Open': 'room-badge--blocked', 'In Progress': 'room-badge--maintenance', 'Due Today': 'room-badge--maintenance', 'Overdue': 'room-badge--blocked', 'Completed': 'room-badge--available', 'Scheduled': 'room-badge--occupied' };
    return `<span class="room-badge ${map[status] || ''}">${status}</span>`;
  }
  function priorityBadge(p) {
    const map = { High: 'room-badge--blocked', Medium: 'room-badge--maintenance', Low: 'room-badge--occupied' };
    return `<span class="room-badge ${map[p] || ''}">${p}</span>`;
  }

  const MT_FLOOR = { 'Floor 1': 'Floor 1', 'Basement 1': 'Basement 1', 'Room 402': 'Floor 4', 'Server Room': 'Floor 3', 'Floor 4': 'Floor 4', 'Unit 7C': 'Floor 2', 'Main Lobby': 'Ground Floor', 'Floor 3': 'Floor 3' };
  maintenanceRequests.forEach((m) => { if (!m.floor) m.floor = MT_FLOOR[m.location] || 'Ground Floor'; });
  const mf = { q: '', floor: 'all', priority: 'all', status: 'all', date: 'all' };
  const mtPg = { page: 1, size: 5 };
  const MT_TODAY = new Date('2026-09-28');
  const dmy = (d) => { const [dd, mm, yy] = d.split('-').map(Number); return new Date(yy, mm - 1, dd); };

  function filteredRequests() {
    const q = mf.q.trim().toLowerCase();
    return maintenanceRequests.filter((m) => {
      const days = (dmy(m.due) - MT_TODAY) / 864e5;
      const dateOk = mf.date === 'all' || (mf.date === 'past' ? days < 0 : mf.date === 'week' ? days >= 0 && days <= 7 : mf.date === 'month' ? days >= 0 && days <= 30 : days > 30);
      return (!maintenanceCategoryFilter || m.category === maintenanceCategoryFilter) &&
        (mf.floor === 'all' || m.floor === mf.floor) &&
        (mf.priority === 'all' || m.priority === mf.priority) &&
        (mf.status === 'all' || m.status === mf.status) && dateOk &&
        (!q || (m.issue + ' ' + m.location + ' ' + m.assignee).toLowerCase().includes(q));
    });
  }

  const MT_ACTION = { 'Open': 'Start work', 'Due Today': 'Start work', 'In Progress': 'Mark done', 'Overdue': 'Escalate', 'Scheduled': 'Reschedule', 'Completed': 'View report' };

  function renderMaintenanceTable() {
    const tbody = $('#maintenance-tbody');
    if (!tbody) return;
    $$('#maintenance-chip-row .chip[data-chip]').forEach((c) => {
      const cnt = c.querySelector('.chip__count'); if (cnt) cnt.textContent = maintenanceRequests.filter((m) => m.category === c.dataset.chip).length;
      c.classList.toggle('is-active', c.dataset.chip === maintenanceCategoryFilter);
    });
    const all = filteredRequests();
    const pages = Math.max(1, Math.ceil(all.length / mtPg.size));
    if (mtPg.page > pages) mtPg.page = pages;
    const start = (mtPg.page - 1) * mtPg.size;
    const rows = all.slice(start, start + mtPg.size);
    const filtered = !!(maintenanceCategoryFilter || mf.q.trim() || mf.floor !== 'all' || mf.priority !== 'all' || mf.status !== 'all' || mf.date !== 'all');
    const head = $('#maintenance-count-label');
    if (head) head.textContent = filtered ? `Showing ${all.length} of ${maintenanceRequests.length} requests` : `Requests · ${maintenanceRequests.length}`;
    const clear = $('#mt-clear'); if (clear) clear.disabled = !filtered;
    const range = $('#mt-range'); if (range) range.textContent = all.length ? `${start + 1}–${start + rows.length} of ${all.length}` : '0 of 0';
    const box = $('#mt-pages');
    if (box) {
      const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
      let h = `<button type="button" class="tv-pager__arrow" data-page="${mtPg.page - 1}" ${mtPg.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
      for (let i = 1; i <= pages; i++) h += `<button type="button" data-page="${i}" class="${i === mtPg.page ? 'is-active' : ''}" aria-label="Page ${i}">${i}</button>`;
      h += `<button type="button" class="tv-pager__arrow" data-page="${mtPg.page + 1}" ${mtPg.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
      box.innerHTML = h;
    }
    if (!rows.length) { tbody.innerHTML = '<tr class="empty-row"><td colspan="9">No requests match these filters. Try clearing them.</td></tr>'; return; }
    tbody.innerHTML = rows.map(m => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="${m.code}" /></td>
        <td class="tv-strong">${m.issue}</td>
        <td>${m.location}${m.floor !== m.location ? `<br><small style="color:var(--color-text-faint)">${m.floor}</small>` : ''}</td>
        <td>${m.category}</td>
        <td>${priorityBadge(m.priority)}</td>
        <td>${m.assignee}</td>
        <td>${m.due}</td>
        <td>${maintenanceStatusBadge(m.status)}</td>
        <td class="tv-col-action"><button type="button" class="tv-action" data-mt-act="${m.code}">${MT_ACTION[m.status] || 'View'}</button></td>
      </tr>
    `).join('');
  }

  function wireMaintenanceTable() {
    const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    const go = () => { mtPg.page = 1; renderMaintenanceTable(); };
    on('#mt-search', 'input', (e) => { mf.q = e.target.value; go(); });
    [['#mt-floor', 'floor'], ['#mt-priority', 'priority'], ['#mt-status', 'status'], ['#mt-date', 'date']].forEach(([id, k]) => on(id, 'change', (e) => { mf[k] = e.target.value; go(); }));
    on('#mt-page-size', 'change', (e) => { mtPg.size = Number(e.target.value); go(); });
    on('#mt-pages', 'click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; mtPg.page = Number(b.dataset.page); renderMaintenanceTable(); });
    on('#mt-clear', 'click', () => {
      maintenanceCategoryFilter = null; Object.assign(mf, { q: '', floor: 'all', priority: 'all', status: 'all', date: 'all' });
      $('#mt-search').value = ''; ['#mt-floor', '#mt-priority', '#mt-status', '#mt-date'].forEach((x) => { $(x).value = 'all'; });
      go();
    });
    on('#mt-view-hvac', 'click', () => {
      maintenanceCategoryFilter = 'HVAC'; go();
      const t = $('#maint-tv'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    on('#mt-export', 'click', () => {
      const rows = filteredRequests();
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const csv = [['Code', 'Issue', 'Location', 'Floor', 'Type', 'Priority', 'Assigned to', 'Due date', 'Status'], ...rows.map((m) => [m.code, m.issue, m.location, m.floor, m.category, m.priority, m.assignee, m.due, m.status])].map((r) => r.map(q).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'skyline-maintenance.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      Facilio.toast.success('Exported', `${rows.length} request${rows.length === 1 ? '' : 's'} saved as skyline-maintenance.csv`);
    });
    on('#maintenance-tbody', 'click', (e) => {
      const b = e.target.closest('[data-mt-act]'); if (!b) return;
      const m = maintenanceRequests.find((x) => x.code === b.dataset.mtAct); if (!m) return;
      if (m.status === 'Open' || m.status === 'Due Today') { m.status = 'In Progress'; Facilio.toast.success('Work started', `${m.issue} is now In Progress · ${m.assignee}.`); }
      else if (m.status === 'In Progress') { m.status = 'Completed'; Facilio.toast.success('Completed', `${m.issue} marked as done.`); }
      else if (m.status === 'Overdue') { m.priority = 'High'; Facilio.toast.warning('Escalated', `${m.issue} escalated to the Facility Manager.`); }
      else if (m.status === 'Scheduled') Facilio.toast.info('Reschedule', `Pick a new date for “${m.issue}” in the full build.`);
      else Facilio.toast.info(m.issue, `Completed by ${m.assignee} · ${m.location}.`);
      renderMaintenanceTable();
    });
    on('#open-create-request', 'click', () => {
      $('#create-request-form').reset(); $$('#create-request-form .as-err').forEach((x) => { x.textContent = ''; }); $$('#create-request-form .as-field').forEach((x) => x.classList.remove('is-bad'));
      if (maintenanceCategoryFilter) $('#cr-cat').value = maintenanceCategoryFilter;
      $('#cr-due').value = '2026-10-05';
      Facilio.modal.open('create-request-modal'); setTimeout(() => $('#cr-issue').focus(), 50);
    });
    on('#cr-save', 'click', () => {
      const v = (id) => $(id).value.trim();
      const err = (id, m) => { const f = $(id).closest('.as-field'); f.classList.toggle('is-bad', !!m); f.querySelector('.as-err').textContent = m || ''; return !m; };
      let ok = err('#cr-issue', v('#cr-issue') ? '' : 'Describe the issue.');
      ok = err('#cr-loc', v('#cr-loc') ? '' : 'Enter a location.') && ok;
      ok = err('#cr-due', v('#cr-due') ? '' : 'Pick a due date.') && ok;
      if (!ok) return;
      const [y, mo, d] = v('#cr-due').split('-');
      const code = 'M-' + (112 + maintenanceRequests.length - 11);
      maintenanceRequests.unshift({ code, issue: v('#cr-issue'), location: v('#cr-loc'), floor: $('#cr-floor').value, category: $('#cr-cat').value, priority: $('#cr-pri').value, assignee: $('#cr-assignee').value, due: `${d}-${mo}-${y}`, status: 'Open' });
      Facilio.modal.close('create-request-modal');
      maintenanceCategoryFilter = $('#cr-cat').value; go();
      Facilio.toast.success('Request created', `${code} · ${v('#cr-issue')} assigned to ${$('#cr-assignee').value}.`);
    });
  }

  /* ---- Generic chip-row wiring ------------------------------------------- */
  function wireChipRow(rowSelector, onSelect) {
    const row = $(rowSelector);
    if (!row) return;
    $$('.chip[data-chip]', row).forEach((chip) => {
      chip.addEventListener('click', () => {
        const val = chip.dataset.chip === '__all__' ? null : chip.dataset.chip;
        $$('.chip', row).forEach(c => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        onSelect(val);
      });
    });
  }

  /* Fill each chip's count badge from the live dataset, keyed by field name */
  function populateChipCounts(rowSelector, list, field) {
    const row = $(rowSelector);
    if (!row) return;
    $$('.chip[data-chip]', row).forEach((chip) => {
      const countEl = chip.querySelector('.chip__count');
      if (!countEl) return;
      const key = chip.dataset.chip;
      countEl.textContent = key === '__all__' ? list.length : list.filter(item => item[field] === key).length;
    });
  }

  /* "Clear filter" tail link next to a chip row */
  function wireClearTail(linkSelector, rowSelector, onClear) {
    const link = $(linkSelector);
    const row = $(rowSelector);
    if (!link || !row) return;
    link.addEventListener('click', () => {
      $$('.chip', row).forEach(c => c.classList.remove('is-active'));
      onClear();
    });
  }

  /* ---- Generic "mark done" action buttons (Action Required / AI Insight) */
  function wireDoneButtons() {
    $$('[data-done-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('is-done')) return;
        btn.classList.add('is-done');
        const original = btn.textContent.trim();
        btn.innerHTML = 'Done <svg class="icon" viewBox="0 0 24 24" style="width:13px;height:13px"><path d="M20 6 9 17l-5-5"/></svg>';
        btn.disabled = true;
        Facilio.toast.success('Done', btn.dataset.doneAction || `${original} completed.`);
      });
    });
  }

  /* ---- AI summary beside the building selector ----------------------- */
  function wireSummarize() {
    const b = $('#bld-summarize'); if (!b) return;
    b.addEventListener('click', () => {
      if (b.classList.contains('is-busy')) return;
      b.classList.add('is-busy'); const old = b.innerHTML; b.innerHTML = old.replace('Summarize', 'Summarizing…');
      setTimeout(() => {
        b.innerHTML = old; b.classList.remove('is-busy');
        Facilio.toast.info('AI summary · Skyline Business Park', '82% occupied, 5 actions waiting (3 maintenance approvals), Floor 4 has the most HVAC requests, 2 leases renew this month.');
      }, 900);
    });
  }

  /* ---- Allocate space modal ---------------------------------------------- */
  function wireAllocateModal() {
    const openBtn = $('#open-allocate-space');
    const overlay = $('#allocate-overlay');
    if (!openBtn || !overlay) return;
    const closeBtn = $('#cancel-allocate');
    const form = $('#allocate-form');
    const errorEl = $('#allocate-error');
    const roomSelect = $('#allocate-room');

    function refreshRoomOptions() {
      const available = rooms.filter(r => r.status === 'available');
      roomSelect.innerHTML = available.map(r => `<option value="${r.id}">Room ${r.id} — Floor ${r.floor} (${r.area})</option>`).join('')
        || '<option value="">No available rooms</option>';
    }
    function open() { refreshRoomOptions(); overlay.classList.add('is-open'); errorEl.style.display = 'none'; }
    function close() { overlay.classList.remove('is-open'); form.reset(); }

    openBtn.addEventListener('click', open);
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const roomId = roomSelect.value;
      const company = $('#allocate-company').value.trim();
      if (!roomId || !company) {
        errorEl.textContent = 'Please choose a room and enter the company / tenant name.';
        errorEl.style.display = 'flex';
        return;
      }
      const room = rooms.find(r => r.id === roomId);
      if (room) { room.status = 'occupied'; room.occupant = company; }
      close();
      renderRoomsTable();
      renderFloorCards();
      Facilio.toast.success('Space allocated', `Room ${roomId} was allocated to ${company}.`);
    });
  }

  /* ==========================================================================
     Drill-down pages: Floor Room Grid, Room Detail, Device Detail.
     Each page has its own thin HTML shell; this shared script renders into
     whichever container is present via a query-string parameter.
     ========================================================================== */

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  /* ---- Floor Room Grid ---------------------------------------------------- */
  function renderFloorPlanPage() {
    const root = $('#floor-plan-app');
    if (!root) return;
    const floor = Number(getParam('floor')) || 1;
    const floorRooms = rooms.filter(r => r.floor === floor);

    $$('[data-floor-pill]').forEach(p => p.classList.toggle('is-active', Number(p.dataset.floorPill) === floor));
    $('#floor-plan-title').textContent = `Floor ${floor}`;
    $('#floor-plan-breadcrumb-floor').textContent = `Floor ${floor}`;
    $('#floor-plan-count').textContent = `${floorRooms.length} rooms`;

    $('#room-grid').innerHTML = floorRooms.map(r => `
      <div class="room-tile room-tile--${r.status}" data-room-tile="${r.id}">
        <span class="room-tile__name">Room-${r.id}</span>
        <span class="room-tile__status">${ROOM_STATUS_LABEL[r.status]}</span>
      </div>
    `).join('');

    $$('[data-room-tile]', root).forEach((tile) => {
      tile.addEventListener('click', () => { window.location.href = `buildings-room-detail.html?room=${tile.dataset.roomTile}`; });
    });

    const counts = { available: 0, occupied: 0, reserved: 0, blocked: 0, maintenance: 0 };
    floorRooms.forEach(r => { counts[r.status] = (counts[r.status] || 0) + 1; });
    $('#room-legend').innerHTML = ['available', 'occupied', 'reserved', 'blocked', 'maintenance'].map((k) =>
      `<button type="button" class="legend-chip" data-legend="${k}" aria-pressed="false" ${counts[k] ? '' : 'disabled'}><span class="dot dot--${k}"></span>${ROOM_STATUS_LABEL[k]} (${counts[k] || 0})</button>`).join('') +
      '<button type="button" class="legend-clear" data-legend-clear hidden>Show all</button>';

    $$('[data-floor-pill]', root).forEach((pill) => {
      pill.addEventListener('click', () => { window.location.href = `buildings-floor-plan.html?floor=${pill.dataset.floorPill}`; });
    });
  }

  /* ---- Room Detail ---------------------------------------------------------- */
  const ROOM_EXTRA = {
    '101': {
      occupancyPeople: 150, occupancyPercent: 83,
      employees: [
        { name: 'Vijai', initials: 'VJ', role: 'Office Manager', empId: 'EMP-2010', status: 'Active', checkIn: '08:50 AM' },
        { name: 'Priya Nair', initials: 'PN', role: 'HR Executive', empId: 'EMP-2014', status: 'Active', checkIn: '09:05 AM' },
        { name: 'Rahul Menon', initials: 'RM', role: 'Accountant', empId: 'EMP-2019', status: 'On Leave', checkIn: '—' },
        { name: 'Sneha Pillai', initials: 'SP', role: 'Front Office', empId: 'EMP-2022', status: 'Active', checkIn: '08:42 AM' },
        { name: 'Karthik S', initials: 'KS', role: 'IT Support', empId: 'EMP-2031', status: 'Remote', checkIn: '—' },
        { name: 'Divya R', initials: 'DR', role: 'Sales Executive', empId: 'EMP-2035', status: 'Active', checkIn: '09:32 AM' },
        { name: 'Arvind K', initials: 'AK', role: 'Sales Executive', empId: 'EMP-2038', status: 'Active', checkIn: '09:48 AM' }
      ],
      assets: [
        { name: 'Printer', assetId: 'AST-2010', status: 'In Use', assignedTo: '—' },
        { name: 'Projector', assetId: 'AST-2011', status: 'In Use', assignedTo: 'Vijai' },
        { name: 'Laptop — Dell 5420', assetId: 'AST-2015', status: 'In Use', assignedTo: 'Priya Nair' },
        { name: 'Water Dispenser', assetId: 'AST-2018', status: 'Faulty', assignedTo: '—' },
        { name: 'Conference Phone', assetId: 'AST-2020', status: 'Spare', assignedTo: '—' },
        { name: 'Shredder', assetId: 'AST-2024', status: 'In Use', assignedTo: 'Rahul Menon' }
      ],
      infrastructure: [
        { label: 'Light 12', type: 'Lighting', spot: 'Ceiling — north', ok: false, checked: '2025-08-24' },
        { label: 'AC 01', type: 'HVAC', spot: 'Wall unit — east', ok: true, checked: '2025-08-20' },
        { label: 'CCTV 07', type: 'Security', spot: 'Door corner', ok: true, checked: '2025-08-26' },
        { label: 'Smoke Detector 3', type: 'Safety', spot: 'Ceiling — centre', ok: true, checked: '2025-08-10' },
        { label: 'Wi-Fi AP 2', type: 'Network', spot: 'Ceiling — south', ok: true, checked: '2025-08-25' },
        { label: 'Access Reader 1', type: 'Security', spot: 'Main door', ok: false, checked: '2025-08-18' }
      ]
    },
    '302': {
      occupancyPeople: 40, occupancyPercent: 76,
      employees: [{ name: 'Ananya Rao', initials: 'AR', role: 'Team Lead', empId: 'EMP-2041', status: 'Active', checkIn: '09:05 AM' }],
      assets: [{ name: 'AC Unit 02', assetId: 'AST-3302', status: 'Faulty', assignedTo: '—' }],
      infrastructure: [{ label: 'AC 02', ok: false }]
    }
  };

  function initialsOf(name) { return (name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(); }

  function getRoomDetail(room) {
    const extra = ROOM_EXTRA[room.id];
    if (extra) return extra;
    if (room.status === 'occupied') {
      return {
        occupancyPeople: 20, occupancyPercent: 68,
        employees: [
          { name: 'Anita Joseph', initials: 'AJ', role: 'Team Lead', empId: 'EMP-' + room.id + '1', status: 'Active', checkIn: '08:55 AM' },
          { name: 'Suresh Babu', initials: 'SB', role: 'Analyst', empId: 'EMP-' + room.id + '2', status: 'Active', checkIn: '09:15 AM' },
          { name: 'Meera Das', initials: 'MD', role: 'Analyst', empId: 'EMP-' + room.id + '3', status: 'Remote', checkIn: '—' },
          { name: 'Farook Ali', initials: 'FA', role: 'Admin', empId: 'EMP-' + room.id + '4', status: 'On Leave', checkIn: '—' }
        ],
        assets: [
          { name: 'Workstation Set', assetId: 'AST-' + room.id, status: 'In Use', assignedTo: 'Anita Joseph' },
          { name: 'Printer', assetId: 'AST-' + room.id + 'P', status: 'In Use', assignedTo: '—' },
          { name: 'Mini Fridge', assetId: 'AST-' + room.id + 'F', status: 'Faulty', assignedTo: '—' }
        ],
        infrastructure: [
          { label: 'AC ' + room.id, type: 'HVAC', spot: 'Wall unit', ok: true, checked: '2025-08-22' },
          { label: 'Light panel', type: 'Lighting', spot: 'Ceiling', ok: true, checked: '2025-08-19' },
          { label: 'Smoke Detector', type: 'Safety', spot: 'Ceiling — centre', ok: true, checked: '2025-08-12' }
        ]
      };
    }
    return { occupancyPeople: 0, occupancyPercent: 0, employees: [], assets: [{ name: 'Chairs (set of 12)', assetId: 'AST-' + room.id + 'C', status: 'Spare', assignedTo: '—' }], infrastructure: [{ label: 'Light panel', type: 'Lighting', spot: 'Ceiling', ok: true, checked: '2025-08-19' }, { label: 'Smoke Detector', type: 'Safety', spot: 'Ceiling — centre', ok: true, checked: '2025-08-12' }] };
  }

  function renderRoomDetailPage() {
    const root = $('#room-detail-app');
    if (!root) return;
    const roomId = getParam('room') || '101';
    const room = rooms.find(r => r.id === roomId) || rooms[0];
    const extra = getRoomDetail(room);
    const roomMaintenance = maintenanceRequests.filter(m => m.location === `Floor ${room.floor}` || m.location.includes(room.id));

    $('#room-detail-breadcrumb-floor').textContent = `Floor ${room.floor}`;
    $('#room-detail-breadcrumb-floor').href = `buildings-floor-plan.html?floor=${room.floor}`;
    $('#room-detail-breadcrumb-room').textContent = `Room ${room.id}`;
    $('#room-detail-title').textContent = `Room ${room.id}`;
    $('#room-back-link').href = `buildings-floor-plan.html?floor=${room.floor}`;

    $('#occ-status-badge').innerHTML = roomBadge(room.status);
    $('#occ-company').textContent = room.status === 'occupied' ? room.occupant : 'No current occupant';
    $('#occ-people').textContent = extra.occupancyPeople ? `${extra.occupancyPeople} Peoples` : '—';
    $('#occ-capacity').textContent = room.area;
    $('#occ-bar-fill').style.width = extra.occupancyPercent + '%';
    $('#occ-bar-label').textContent = `${extra.occupancyPercent}% Occupied`;

    /* Occupied by: faded when empty, hover shows Allocate */
    const occBy = $('#occ-by');
    if (occBy) { occBy.classList.toggle('is-empty', room.status !== 'occupied'); const al = $('#occ-allocate'); if (al) al.href = `spaces-allocate.html?room=${room.id}`; }

    const infra = extra.infrastructure.map((i) => Object.assign({ type: 'General', spot: '—', checked: '2025-08-20' }, i, { status: i.ok ? 'Working' : 'Faulty' }));
    const uniq = (arr, k) => Array.from(new Set(arr.map((x) => x[k]).filter((v) => v && v !== '—')));
    const badge = (t, cls) => `<span class="room-badge ${cls}">${t}</span>`;
    const empStatusCls = { 'Active': 'room-badge--available', 'On Leave': 'room-badge--maintenance', 'Remote': 'room-badge--reserved' };

    const tvs = {};
    function focusTable(on, el) {
      const app = $('#room-detail-app'); if (!app) return;
      Object.values(tvs).forEach((t) => { if (on && t.el !== el) t.collapse(); });
      $$('#room-detail-app .split-main > *').forEach((x) => x.removeAttribute('data-focus-keep'));
      if (on) el.setAttribute('data-focus-keep', '');
      app.classList.toggle('is-focus', on);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if ($('#room-emp-tv')) tvs.emp = Facilio.tableView({
      mount: $('#room-emp-tv'), title: 'Employees in room', noun: 'employees', expandable: true, exportName: `room-${room.id}-employees`,
      data: () => extra.employees, search: ['name', 'role', 'empId'], searchPlaceholder: 'Search name, role or ID…', empty: 'No employees assigned to this room yet.',
      columns: [
        { label: 'NAME', key: 'name', strong: true, render: (e) => `<span class="people-avatar" style="width:28px;height:28px;font-size:11px;display:inline-flex;margin-right:8px;vertical-align:middle;">${e.initials}</span>${e.name}` },
        { label: 'ROLE', key: 'role' }, { label: 'EMPLOYEE ID', key: 'empId' },
        { label: 'STATUS', key: 'status', render: (e) => badge(e.status, empStatusCls[e.status] || 'room-badge--occupied') },
        { label: 'CHECK-IN', key: 'checkIn' }
      ],
      filters: [
        { key: 'role', label: 'All roles', options: uniq(extra.employees, 'role') },
        { key: 'status', label: 'All status', options: uniq(extra.employees, 'status') },
        { key: 'checkIn', label: 'Any check-in', options: [{ value: 'early', label: 'Before 9:00 AM' }, { value: 'late', label: 'After 9:00 AM' }, { value: 'none', label: 'Not checked in' }],
          match: (e, v) => { if (e.checkIn === '—') return v === 'none'; const [hm, ap] = e.checkIn.split(' '); let [h, m] = hm.split(':').map(Number); if (ap === 'PM' && h !== 12) h += 12; const mins = h * 60 + m; return v === 'early' ? mins < 540 : v === 'late' ? mins >= 540 : false; } }
      ],
      action: { label: (e) => e.status === 'Active' ? 'View profile' : e.status === 'Remote' ? 'Message' : 'View leave', onClick: (e) => Facilio.toast.info(e.name, `${e.role} · ${e.empId} · ${e.status}${e.checkIn !== '—' ? ' · in at ' + e.checkIn : ''}`) },
      onExpand: focusTable
    });

    if ($('#room-assets-tv')) tvs.assets = Facilio.tableView({
      mount: $('#room-assets-tv'), title: 'Assets in room', noun: 'assets', expandable: true, onExpand: focusTable, exportName: `room-${room.id}-assets`,
      data: () => extra.assets, search: ['name', 'assetId', 'assignedTo'], searchPlaceholder: 'Search asset or ID…', empty: 'No assets logged in this room.',
      columns: [
        { label: 'ASSET', key: 'name', strong: true }, { label: 'ASSET ID', key: 'assetId' },
        { label: 'STATUS', key: 'status', render: (a) => badge(a.status, a.status === 'Faulty' ? 'room-badge--blocked' : a.status === 'Spare' ? 'room-badge--reserved' : 'room-badge--occupied') },
        { label: 'ASSIGNED TO', key: 'assignedTo' }
      ],
      filters: [
        { key: 'status', label: 'All status', options: uniq(extra.assets, 'status') },
        { key: 'assignedTo', label: 'Anyone', options: [{ value: 'yes', label: 'Assigned' }, { value: 'no', label: 'Unassigned' }], match: (a, v) => (v === 'yes') === (a.assignedTo !== '—') }
      ],
      action: { label: (a) => a.status === 'Faulty' ? 'Report fault' : a.assignedTo === '—' ? 'Assign' : 'View asset',
        onClick: (a, b) => { if (a.status === 'Faulty') { Facilio.toast.success('Fault reported', `A maintenance ticket was opened for ${a.name} (${a.assetId}).`); b.textContent = 'Reported'; b.disabled = true; } else if (a.assignedTo === '—') Facilio.toast.info('Assign asset', `Pick an employee for ${a.name} in the full build.`); else window.location.href = 'asset.html'; } }
    });

    if ($('#room-infra-tv')) tvs.infra = Facilio.tableView({
      mount: $('#room-infra-tv'), title: 'Infrastructure', noun: 'items', expandable: true, onExpand: focusTable, exportName: `room-${room.id}-infrastructure`,
      data: () => infra, search: ['label', 'spot'], searchPlaceholder: 'Search item or position…', empty: 'No infrastructure linked to this room.',
      columns: [
        { label: 'ITEM', key: 'label', strong: true }, { label: 'TYPE', key: 'type' }, { label: 'POSITION', key: 'spot' },
        { label: 'STATUS', key: 'status', render: (i) => badge(i.status, i.ok ? 'room-badge--available' : 'room-badge--blocked') },
        { label: 'LAST CHECKED', key: 'checked' }
      ],
      filters: [
        { key: 'type', label: 'All types', options: uniq(infra, 'type') },
        { key: 'status', label: 'All status', options: ['Working', 'Faulty'] }
      ],
      action: { label: (i) => i.ok ? 'Log check' : 'Raise ticket',
        onClick: (i, b, api) => { if (i.ok) { i.checked = '2025-08-28'; Facilio.toast.success('Check logged', `${i.label} checked today.`); api.render(); } else { Facilio.toast.success('Ticket raised', `${i.label} (${i.type}) sent to maintenance.`); b.textContent = 'Raised'; b.disabled = true; } } }
    });

    $('#room-maintenance').innerHTML = roomMaintenance.length ? roomMaintenance.map(m => `
      <div class="log-row">
        <div><div class="log-row__text">${m.issue}</div><span style="font-family:var(--font-ui);font-size:11px;color:var(--color-text-faint);">${m.code || ''} · Due ${m.due}</span></div>
        ${maintenanceStatusBadge(m.status)}
      </div>
    `).join('') : '<p style="font-family:var(--font-ui);font-size:13px;color:var(--color-text-faint);margin:0;">No open maintenance for this room.</p>';

    $('#side-room-area').textContent = room.area;
    $('#side-room-status').innerHTML = roomBadge(room.status);
    $('#side-room-maint-count').textContent = roomMaintenance.length ? `${roomMaintenance.length} request${roomMaintenance.length > 1 ? 's' : ''}` : 'None';

    const sp = $('#side-room-people'); if (sp) sp.textContent = extra.employees.length ? `${extra.employees.length} assigned` : 'None';
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
    const goTo = (sel) => { const x = $(sel); if (x) { x.scrollIntoView({ behavior: 'smooth', block: 'start' }); x.classList.add('is-flash'); setTimeout(() => x.classList.remove('is-flash'), 1200); } };
    on('#rs-asset-details', () => goTo('#room-assets-tv'));

    const PREV = [
      { name: room.status === 'occupied' ? room.occupant : 'Brightline Studio', from: 'Jan 2024', to: room.status === 'occupied' ? 'Present' : 'Jun 2025', note: 'Design studio · 12 seats' },
      { name: 'Nova Retail', from: 'Mar 2022', to: 'Dec 2023', note: 'Retail back-office · left for a larger unit' },
      { name: 'Arcadia Consulting', from: 'Jul 2019', to: 'Feb 2022', note: 'Consulting · 3-year lease completed' }
    ];
    on('#rs-prev-occupants', () => {
      $('#po-sub').textContent = `Room ${room.id} · Floor ${room.floor} · Skyline Business Park`;
      $('#po-list').innerHTML = PREV.map((p) => `<li><span class="po-dot"></span><div><b>${p.name}</b><small>${p.from} – ${p.to}</small><p>${p.note}</p></div></li>`).join('');
      Facilio.modal.open('prev-occ-modal');
    });

    const field = (id, label, type, extraAttr) => type === 'select'
      ? `<label class="as-field"><span>${label}</span><select id="${id}">${extraAttr}</select></label>`
      : `<label class="as-field"><span>${label}</span><input id="${id}" type="${type}" ${extraAttr || ''} autocomplete="off" /><small class="as-err"></small></label>`;
    const opts = (arr) => arr.map((o) => `<option>${o}</option>`).join('');
    let saveFn = null;
    const openForm = (title, sub, html, saveLabel, fn) => {
      $('#rf-title').textContent = title; $('#rf-sub').textContent = sub; $('#rf-body').innerHTML = html; $('#rf-save').textContent = saveLabel; saveFn = fn;
      Facilio.modal.open('room-form-modal'); setTimeout(() => { const f = $('#rf-body input, #rf-body select'); if (f) f.focus(); }, 50);
    };
    const need = (id, msg) => { const el = $(id); const f = el.closest('.as-field'); const ok = !!el.value.trim(); f.classList.toggle('is-bad', !ok); const er = f.querySelector('.as-err'); if (er) er.textContent = ok ? '' : msg; return ok; };
    on('#rf-save', () => { if (saveFn && saveFn() !== false) Facilio.modal.close('room-form-modal'); });

    on('#rs-assign-emp', () => openForm('Assign employee', `Room ${room.id} · they appear in "Employees in room"`,
      `<div class="as-row">${field('rf-name', 'Full name *', 'text', 'placeholder="e.g. Nisha Varma"')}${field('rf-role', 'Role *', 'text', 'placeholder="e.g. Designer"')}</div>
       <div class="as-row">${field('rf-status', 'Status', 'select', opts(['Active', 'Remote', 'On Leave']))}${field('rf-empid', 'Employee ID', 'text', `value="EMP-${room.id}${extra.employees.length + 5}"`)}</div>`,
      'Assign employee', () => {
        const ok = need('#rf-name', 'Enter a name.') & need('#rf-role', 'Enter a role.'); if (!ok) return false;
        const name = $('#rf-name').value.trim();
        extra.employees.unshift({ name, initials: initialsOf(name), role: $('#rf-role').value.trim(), empId: $('#rf-empid').value.trim() || 'EMP-NEW', status: $('#rf-status').value, checkIn: '—' });
        tvs.emp && tvs.emp.render(); if (sp) sp.textContent = `${extra.employees.length} assigned`;
        Facilio.toast.success('Employee assigned', `${name} now sits in Room ${room.id}.`); goTo('#room-emp-tv');
      }));

    on('#rs-add-asset', () => openForm('Add asset', `Room ${room.id} · logged under "Assets in room"`,
      `<div class="as-row">${field('rf-aname', 'Asset name *', 'text', 'placeholder="e.g. Smart TV 55&quot;"')}${field('rf-aid', 'Asset ID', 'text', `value="AST-${room.id}${extra.assets.length + 1}"`)}</div>
       <div class="as-row">${field('rf-astatus', 'Status', 'select', opts(['In Use', 'Spare', 'Faulty']))}${field('rf-aassign', 'Assigned to', 'select', '<option value="—">Unassigned</option>' + extra.employees.map((e) => `<option>${e.name}</option>`).join(''))}</div>`,
      'Add asset', () => {
        if (!need('#rf-aname', 'Enter the asset name.')) return false;
        extra.assets.unshift({ name: $('#rf-aname').value.trim(), assetId: $('#rf-aid').value.trim() || 'AST-NEW', status: $('#rf-astatus').value, assignedTo: $('#rf-aassign').value });
        tvs.assets && tvs.assets.render();
        Facilio.toast.success('Asset added', `${$('#rf-aname').value.trim()} logged in Room ${room.id}.`); goTo('#room-assets-tv');
      }));

    on('#rs-create-maint', () => openForm('Create maintenance', `Room ${room.id} · Floor ${room.floor}`,
      `${field('rf-issue', 'Issue *', 'text', 'placeholder="e.g. AC making noise"')}
       <div class="as-row" style="margin-top:12px;">${field('rf-cat', 'Type', 'select', opts(['HVAC', 'Electrical', 'Plumbing', 'Cleaning', 'Safety', 'Room']))}${field('rf-pri', 'Priority', 'select', opts(['Medium', 'High', 'Low']))}</div>`,
      'Create request', () => {
        if (!need('#rf-issue', 'Describe the issue.')) return false;
        const code = 'M-' + (200 + Math.floor(Math.random() * 700));
        const item = { code, issue: $('#rf-issue').value.trim(), location: `Room ${room.id}`, category: $('#rf-cat').value, priority: $('#rf-pri').value, assignee: 'Facility Management', due: '05-10-2026', status: 'Open' };
        roomMaintenance.unshift(item);
        $('#room-maintenance').innerHTML = roomMaintenance.map((m) => `<div class="log-row"><div><div class="log-row__text">${m.issue}</div><span style="font-family:var(--font-ui);font-size:11px;color:var(--color-text-faint);">${m.code || ''} · Due ${m.due}</span></div>${maintenanceStatusBadge(m.status)}</div>`).join('');
        $('#side-room-maint-count').textContent = `${roomMaintenance.length} request${roomMaintenance.length > 1 ? 's' : ''}`;
        Facilio.toast.success('Maintenance created', `${code} · ${item.issue} for Room ${room.id}.`);
      }));
  }

  /* ---- Device Detail ---------------------------------------------------------- */
  const DEVICE_EXTRA = {
    'CCTV-LB-01': {
      serial: 'CAM-2024-00147', manufacturer: 'Hikvision', model: 'DS-2CD2143G2-IU', ip: '192.168.1.101',
      building: 'Skyline Business Park', room: 'Entrance Hall', zone: 'Security Zone A', gps: '12.9716° N, 77.5946° E', coverage: 'Main Reception & Entrance',
      installed: '2024-03-15', lastMaint: '2025-07-15', nextMaint: '2025-10-15', warranty: '2027-03-15',
      notes: 'Covers main entrance and reception area. 180° wide-angle lens. Connected to NVR-01. Firmware updated to v4.2.1 on 2025-07-15.',
      log: [
        { text: 'Firmware updated to v4.2.1', date: 'Jul 15, 2025' },
        { text: 'Scheduled maintenance completed', date: 'Jul 15, 2025' },
        { text: 'Status changed to Active', date: 'Mar 20, 2024' },
        { text: 'Device installed and registered', date: 'Mar 15, 2024' }
      ]
    }
  };

  const MANUFACTURER_BY_TYPE = {
    'CCTV Camera': 'Hikvision', 'Fire Extinguisher': 'Kanex Fire Safety', 'Access Control': 'Godrej Secure',
    'Wi-Fi Access Point': 'Ubiquiti', 'Temperature Sensor': 'Honeywell', 'Parking Camera': 'Hikvision'
  };
  const NETWORKED_TYPES = ['CCTV Camera', 'Wi-Fi Access Point', 'Temperature Sensor', 'Parking Camera', 'Access Control'];

  function getDeviceDetail(device) {
    const extra = DEVICE_EXTRA[device.id];
    if (extra) return extra;
    const hash = device.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return {
      serial: device.type.slice(0, 3).toUpperCase() + '-2024-' + (1000 + (hash % 8999)),
      manufacturer: MANUFACTURER_BY_TYPE[device.type] || 'Generic',
      model: device.type.slice(0, 2).toUpperCase() + '-' + (100 + (hash % 899)),
      ip: NETWORKED_TYPES.includes(device.type) ? `192.168.1.${110 + (hash % 140)}` : '—',
      building: 'Skyline Business Park', room: device.location, zone: device.floor, gps: '12.9716° N, 77.5946° E', coverage: device.location,
      installed: '2024-01-10', lastMaint: device.updated, nextMaint: '2026-01-15', warranty: '2028-01-10',
      notes: `${device.type} installed at ${device.location} (${device.floor}). Last checked on ${device.updated}.`,
      log: [
        { text: `Status changed to ${device.status}`, date: device.updated },
        { text: 'Routine inspection completed', date: device.updated },
        { text: 'Device installed and registered', date: '2024-01-10' }
      ]
    };
  }

  function renderDeviceDetailPage() {
    const root = $('#device-detail-app');
    if (!root) return;
    const deviceId = getParam('device') || devices[0].id;
    const device = devices.find(d => d.id === deviceId) || devices[0];
    const extra = getDeviceDetail(device);

    $('#device-breadcrumb-id').textContent = device.id;
    $('#device-title').textContent = device.id;

    $('#device-info-grid').innerHTML = `
      <div class="kv-item"><span class="kv-item__label">Product Type</span><span class="kv-item__value">${device.type}</span></div>
      <div class="kv-item"><span class="kv-item__label">Device Name</span><span class="kv-item__value">${device.id}</span></div>
      <div class="kv-item"><span class="kv-item__label">Serial Number</span><span class="kv-item__value">${extra.serial}</span></div>
      <div class="kv-item"><span class="kv-item__label">Manufacturer</span><span class="kv-item__value">${extra.manufacturer}</span></div>
      <div class="kv-item"><span class="kv-item__label">Model</span><span class="kv-item__value">${extra.model}</span></div>
      <div class="kv-item"><span class="kv-item__label">IP Address</span><span class="kv-item__value">${extra.ip}</span></div>
    `;
    $('#device-location-grid').innerHTML = `
      <div class="kv-item"><span class="kv-item__label">Building</span><span class="kv-item__value">${extra.building}</span></div>
      <div class="kv-item"><span class="kv-item__label">Floor</span><span class="kv-item__value">${device.floor}</span></div>
      <div class="kv-item"><span class="kv-item__label">Room / Area</span><span class="kv-item__value">${extra.room}</span></div>
      <div class="kv-item"><span class="kv-item__label">Zone</span><span class="kv-item__value">${extra.zone}</span></div>
      <div class="kv-item"><span class="kv-item__label">GPS Coordinates</span><span class="kv-item__value">${extra.gps}</span></div>
      <div class="kv-item"><span class="kv-item__label">Coverage Area</span><span class="kv-item__value">${extra.coverage}</span></div>
    `;
    $('#device-status-grid').innerHTML = `
      <div class="kv-item"><span class="kv-item__label">Current Status</span>${deviceStatusBadge(device.status)}</div>
      <div class="kv-item"><span class="kv-item__label">Installation Date</span><span class="kv-item__value">${extra.installed}</span></div>
      <div class="kv-item"><span class="kv-item__label">Last Maintenance</span><span class="kv-item__value">${extra.lastMaint}</span></div>
      <div class="kv-item"><span class="kv-item__label">Next Scheduled</span><span class="kv-item__value">${extra.nextMaint}</span></div>
      <div class="kv-item"><span class="kv-item__label">Warranty Expiry</span><span class="kv-item__value">${extra.warranty}</span></div>
    `;
    $('#device-notes').textContent = extra.notes;
    $('#device-log').innerHTML = extra.log.map(l => `<div class="log-row"><span class="log-row__text">${l.text}</span><span class="log-row__date">${l.date}</span></div>`).join('');

    const editBtn = $('#device-edit-btn');
    if (editBtn) editBtn.addEventListener('click', () => Facilio.toast.info('Coming soon', 'Editing device records isn’t wired up in this prototype yet.'));
    const allDetailsLink = $('#device-all-details');
    if (allDetailsLink) allDetailsLink.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Noted', 'This is a demo action.'); });
    const viewLocationLink = $('#device-view-location');
    if (viewLocationLink) viewLocationLink.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Noted', 'This is a demo action.'); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderFloorCards();
    renderRoomsTable();
    renderStaffTable();
    renderDevicesTable();
    renderMaintenanceTable();
    wireDoneButtons();
    wireSummarize();
    wireAllocateModal();
    renderFloorPlanPage();
    renderRoomDetailPage();
    renderDeviceDetailPage();

    /* Tabs (Overview / Floors & Rooms / Staff / Infrastructure / Maintenance / Activity / Details) */
    $$('[data-tab-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-tab-btn]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        $$('[data-tab-panel]').forEach(p => { p.style.display = p.dataset.tabPanel === btn.dataset.tabBtn ? 'block' : 'none'; });
        $$('[data-tab-only]').forEach(x => { x.hidden = x.dataset.tabOnly !== btn.dataset.tabBtn; });
        try { const u = new URL(location.href); if (btn.dataset.tabBtn === 'overview') u.searchParams.delete('tab'); else u.searchParams.set('tab', btn.dataset.tabBtn); history.replaceState(null, '', u); } catch (e) {}
      });
    });

    /* Floor pills (Floors & Rooms tab) */
    $$('[data-floor-pill]').forEach((pill) => {
      pill.addEventListener('click', () => setRoomFloorFilter(Number(pill.dataset.floorPill)));
    });
    const roomStatusSelect = $('#room-status-filter');
    if (roomStatusSelect) roomStatusSelect.addEventListener('change', (e) => { roomStatusFilter = e.target.value; roomPg.page = 1; renderRoomsTable(); });
    const roomSearch = $('#room-search');
    if (roomSearch) roomSearch.addEventListener('input', (e) => { roomSearchTerm = e.target.value; roomPg.page = 1; renderRoomsTable(); });
    const onEl = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    onEl('#room-floor-filter', 'change', (e) => setRoomFloorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value)));
    onEl('#room-size-filter', 'change', (e) => { roomSizeFilter = e.target.value; roomPg.page = 1; renderRoomsTable(); });
    onEl('#rooms-page-size', 'change', (e) => { roomPg.size = Number(e.target.value); roomPg.page = 1; renderRoomsTable(); });
    onEl('#rooms-pages', 'click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; roomPg.page = Number(b.dataset.page); renderRoomsTable(); });
    onEl('#rooms-clear', 'click', () => {
      roomStatusFilter = 'all'; roomSizeFilter = 'all'; roomSearchTerm = '';
      $('#room-status-filter').value = 'all'; $('#room-size-filter').value = 'all'; $('#room-search').value = '';
      setRoomFloorFilter('all');
    });
    onEl('#rooms-export', 'click', () => {
      const rows = filteredRooms();
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const csv = [['Room', 'Floor', 'Area', 'Status', 'Occupant'], ...rows.map((r) => ['Room ' + r.id, 'Floor ' + r.floor, r.area, ROOM_STATUS_LABEL[r.status], r.occupant])].map((r) => r.map(q).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'skyline-rooms.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      Facilio.toast.success('Exported', `${rows.length} room${rows.length === 1 ? '' : 's'} saved as skyline-rooms.csv`);
    });

    /* Staff role chips */
    populateChipCounts('#staff-chip-row', staff, 'role');
    wireChipRow('#staff-chip-row', (val) => { staffRoleFilter = staffRoleFilter === val ? null : val; staffPg.page = 1; renderStaffTable(); });
    wireStaffTable();

    /* Infrastructure type chips */
    populateChipCounts('#device-chip-row', devices, 'type');
    wireChipRow('#device-chip-row', (val) => { deviceTypeFilter = deviceTypeFilter === val ? null : val; devPg.page = 1; renderDevicesTable(); });
    {
      const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
      const go = () => { devPg.page = 1; renderDevicesTable(); };
      on('#device-floor-filter', 'change', (e) => { deviceFloorFilter = e.target.value; go(); });
      on('#device-updated-filter', 'change', (e) => { deviceUpdatedFilter = e.target.value; go(); });
      on('#devices-page-size', 'change', (e) => { devPg.size = Number(e.target.value); go(); });
      on('#devices-pages', 'click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; devPg.page = Number(b.dataset.page); renderDevicesTable(); });
      on('#device-clear', 'click', () => {
        deviceTypeFilter = null; deviceStatusFilter = 'all'; deviceFloorFilter = 'all'; deviceUpdatedFilter = 'all'; deviceSearchTerm = '';
        $('#device-status-filter').value = 'all'; $('#device-floor-filter').value = 'all'; $('#device-updated-filter').value = 'all'; $('#device-search').value = '';
        go();
      });
      on('#open-add-infra', 'click', () => {
        $('#add-infra-form').reset(); $$('#add-infra-form .as-err').forEach((x) => { x.textContent = ''; }); $$('#add-infra-form .as-field').forEach((x) => x.classList.remove('is-bad'));
        if (deviceTypeFilter) $('#ai-type').value = deviceTypeFilter;
        $('#ai-date').value = new Date().toISOString().slice(0, 10);
        Facilio.modal.open('add-infra-modal'); setTimeout(() => $('#ai-id').focus(), 50);
      });
      on('#ai-save', 'click', () => {
        const v = (id) => $(id).value.trim();
        const err = (id, m) => { const f = $(id).closest('.as-field'); f.classList.toggle('is-bad', !!m); f.querySelector('.as-err').textContent = m || ''; return !m; };
        const id = v('#ai-id').toUpperCase();
        let ok = err('#ai-id', !id ? 'Enter a device ID.' : devices.some((d) => d.id === id) ? 'This device ID already exists.' : '');
        ok = err('#ai-loc', v('#ai-loc') ? '' : 'Enter where the device is installed.') && ok;
        if (!ok) return;
        devices.unshift({ id, type: $('#ai-type').value, location: v('#ai-loc'), floor: $('#ai-floor').value, status: $('#ai-status').value, updated: v('#ai-date') || '2025-08-28' });
        Facilio.modal.close('add-infra-modal');
        deviceTypeFilter = $('#ai-type').value; devPg.page = 1; renderDevicesTable();
        Facilio.toast.success('Device added', `${id} · ${$('#ai-type').selectedOptions[0].text} on ${$('#ai-floor').value}.`);
      });
    }
    const deviceStatusSelect = $('#device-status-filter');
    if (deviceStatusSelect) deviceStatusSelect.addEventListener('change', (e) => { deviceStatusFilter = e.target.value; devPg.page = 1; renderDevicesTable(); });
    const deviceSearch = $('#device-search');
    if (deviceSearch) deviceSearch.addEventListener('input', (e) => { deviceSearchTerm = e.target.value; devPg.page = 1; renderDevicesTable(); });
    const exportBtn = $('#export-devices');
    if (exportBtn) exportBtn.addEventListener('click', () => {
      const rows = filteredDevices();
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const csv = [['Device', 'Type', 'Location', 'Floor', 'Status', 'Last updated'], ...rows.map((d) => [d.id, d.type, d.location, d.floor, d.status, d.updated])].map((r) => r.map(q).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'skyline-devices.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      Facilio.toast.success('Exported', `${rows.length} device${rows.length === 1 ? '' : 's'} saved as skyline-devices.csv`);
    });

    /* Maintenance category chips */
    populateChipCounts('#maintenance-chip-row', maintenanceRequests, 'category');
    wireChipRow('#maintenance-chip-row', (val) => { maintenanceCategoryFilter = maintenanceCategoryFilter === val ? null : val; mtPg.page = 1; renderMaintenanceTable(); });
    wireMaintenanceTable();

    /* Details tab: quick-nav switches panes; Open all stacks every pane */
    const showPane = (key) => {
      const sp0 = $('[data-tab-panel="details"] .split-layout'); if (sp0 && sp0.classList.contains('is-focus')) { $$('[data-tab-panel="details"] .is-detail-focus').forEach((c) => c.classList.remove('is-detail-focus')); sp0.classList.remove('is-focus'); }
      $$('[data-detail-pane]').forEach((p) => { p.hidden = key !== 'all' && p.dataset.detailPane !== key; });
      $$('.quicknav-item[data-quicknav]').forEach((i) => i.classList.toggle('is-active', key !== 'all' && i.dataset.quicknav === key));
      const oa = $('#dt-open-all'); if (oa) { oa.setAttribute('aria-pressed', String(key === 'all')); oa.textContent = key === 'all' ? 'Show one at a time' : 'Open all'; }
    };
    $$('.quicknav-item[data-quicknav]').forEach((item) => item.addEventListener('click', (e) => { e.preventDefault(); showPane(item.dataset.quicknav); }));
    const openAll = $('#dt-open-all'); if (openAll) openAll.addEventListener('click', () => showPane(openAll.getAttribute('aria-pressed') === 'true' ? 'overview' : 'all'));

    if ($('#dt-pay-tv') && window.Facilio && Facilio.tableView) {
      const PAY = [
        { ref: 'QT-0142', party: 'ABC Technologies', kind: 'Quotation', amount: '₹1,12,100', date: '21 Sep 2026', status: 'Sent' },
        { ref: 'PAY-2291', party: 'Prime Capital Partners', kind: 'Payment', amount: '₹70,000', date: '05 Aug 2026', status: 'Received' },
        { ref: 'INV-1180', party: 'Coral Wave Media', kind: 'Invoice', amount: '₹1,73,000', date: '01 Sep 2026', status: 'Paid' },
        { ref: 'INV-1184', party: 'ABC Technologies', kind: 'Invoice', amount: '₹2,38,450', date: '10 Sep 2026', status: 'Overdue' },
        { ref: 'QT-0139', party: 'Silverline Exports', kind: 'Quotation', amount: '₹2,50,000', date: '14 Sep 2026', status: 'Rejected' },
        { ref: 'PAY-2304', party: 'Adhitya Infotech', kind: 'Payment', amount: '₹95,000', date: '20 Aug 2026', status: 'Received' },
        { ref: 'QT-0145', party: 'Nova Retail', kind: 'Quotation', amount: '₹1,20,000', date: '26 Sep 2026', status: 'Draft' }
      ];
      const cls = { Sent: 'room-badge--reserved', Received: 'room-badge--available', Paid: 'room-badge--available', Overdue: 'room-badge--blocked', Rejected: 'room-badge--occupied', Draft: 'room-badge--maintenance' };
      Facilio.tableView({
        mount: $('#dt-pay-tv'), title: 'Quotations & payments', noun: 'records', expandable: true,
        onExpand: (on, el) => { const sp = $('[data-tab-panel="details"] .split-layout'); $$('[data-tab-panel="details"] .is-detail-focus').forEach((c) => c.classList.remove('is-detail-focus')); if (on) el.classList.add('is-detail-focus'); if (sp) sp.classList.toggle('is-focus', on); }, exportName: 'skyline-quotations-payments', data: () => PAY,
        search: ['ref', 'party'], searchPlaceholder: 'Search reference or company…',
        columns: [{ label: 'REFERENCE', key: 'ref', strong: true }, { label: 'COMPANY', key: 'party' }, { label: 'TYPE', key: 'kind' }, { label: 'AMOUNT', key: 'amount', strong: true }, { label: 'DATE', key: 'date' },
          { label: 'STATUS', key: 'status', render: (r) => `<span class="room-badge ${cls[r.status]}">${r.status}</span>` }],
        filters: [{ key: 'kind', label: 'All types', options: ['Quotation', 'Invoice', 'Payment'] }, { key: 'status', label: 'All status', options: ['Draft', 'Sent', 'Paid', 'Received', 'Overdue', 'Rejected'] }],
        action: { label: (r) => r.status === 'Overdue' ? 'Send reminder' : r.kind === 'Quotation' ? 'View quote' : 'View receipt',
          onClick: (r, b) => { if (r.status === 'Overdue') { Facilio.toast.success('Reminder sent', `${r.party} was reminded about ${r.ref} (${r.amount}).`); b.textContent = 'Reminded'; b.disabled = true; } else Facilio.toast.info(r.ref, `${r.kind} · ${r.party} · ${r.amount} · ${r.date}`); } }
      });
    }

    const docs = $('#dt-docs');
    if (docs) docs.addEventListener('click', (e) => {
      const v = e.target.closest('[data-doc-view]'), d = e.target.closest('[data-doc-dl]');
      if (v) Facilio.toast.info('Opening document', v.dataset.docView);
      if (d) Facilio.toast.success('Download started', `${d.dataset.docDl}.pdf`);
    });
    const up = $('#dt-upload');
    if (up) up.addEventListener('change', () => {
      Array.from(up.files).forEach((f) => {
        const row = document.createElement('div'); row.className = 'dt-doc is-new';
        const kb = Math.max(1, Math.round(f.size / 1024));
        row.innerHTML = `<span class="dt-doc__ico">${(f.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase()}</span><div class="dt-doc__body"><b></b><small>Uploaded · ${kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB'} · just now</small></div><span class="room-badge room-badge--reserved">New</span><div class="dt-doc__acts"></div>`;
        row.querySelector('b').textContent = f.name; docs.prepend(row);
      });
      if (up.files.length) Facilio.toast.success('Uploaded', `${up.files.length} document${up.files.length > 1 ? 's' : ''} added to Skyline Business Park.`);
      up.value = '';
    });

    /* Location: edit in place + share */
    const locEdit = $('#loc-edit');
    if (locEdit) locEdit.addEventListener('click', () => {
      const fields = $$('[data-loc]'); const editing = locEdit.classList.toggle('is-editing');
      if (editing) {
        fields.forEach((f) => { f.dataset.prev = f.textContent; f.innerHTML = `<input class="loc-input" value="${f.textContent.replace(/"/g, '&quot;')}" aria-label="${f.previousElementSibling.textContent}" />`; });
        locEdit.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Save';
        fields[0].querySelector('input').focus();
      } else {
        fields.forEach((f) => { const v = f.querySelector('input').value.trim() || f.dataset.prev; f.textContent = v; });
        locEdit.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg> Edit';
        const gps = ($('[data-loc="gps"]') || {}).textContent || '';
        const m = gps.match(/([\d.]+)\D+([\d.]+)/); const link = $('#loc-map-link'); if (m && link) link.href = `https://maps.google.com/?q=${m[1]},${m[2]}`;
        Facilio.toast.success('Location updated', 'Skyline Business Park address saved.');
      }
    });
    const share = $('#loc-share'), shareBtn = $('#loc-share-btn');
    if (share && shareBtn) {
      const close = () => { share.classList.remove('is-open'); shareBtn.setAttribute('aria-expanded', 'false'); };
      shareBtn.addEventListener('click', (e) => { e.stopPropagation(); const o = !share.classList.contains('is-open'); share.classList.toggle('is-open', o); shareBtn.setAttribute('aria-expanded', String(o)); });
      document.addEventListener('click', (e) => { if (!share.contains(e.target)) close(); });
      share.addEventListener('click', (e) => {
        const b = e.target.closest('[data-share]'); if (!b) return; close();
        const url = ($('#loc-map-link') || {}).href || location.href;
        const addr = $$('[data-loc]').slice(0, 3).map((x) => x.textContent).join(', ');
        const text = `Skyline Business Park — ${addr}. Map: ${url}`;
        if (b.dataset.share === 'copy') {
          const done = () => Facilio.toast.success('Link copied', 'Map link copied to your clipboard.');
          try { navigator.clipboard.writeText(url).then(done, () => Facilio.toast.info('Map link', url)); } catch (err) { Facilio.toast.info('Map link', url); }
        } else if (b.dataset.share === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
        else window.location.href = `mailto:?subject=${encodeURIComponent('Location — Skyline Business Park')}&body=${encodeURIComponent(text)}`;
      });
    }

    /* Details: double-click any card to expand it full width; double-click again to restore */
    const detailsSplit = $('[data-tab-panel="details"] .split-layout');
    const setDetailFocus = (card) => {
      $$('[data-tab-panel="details"] .is-detail-focus').forEach((c) => c.classList.remove('is-detail-focus'));
      $$('[data-tab-panel="details"] .dt-collapse').forEach((b) => b.remove());
      if (card) {
        card.classList.add('is-detail-focus');
        const b = document.createElement('button'); b.type = 'button'; b.className = 'dt-collapse'; b.title = 'Collapse (or double-click)'; b.setAttribute('aria-label', 'Collapse');
        b.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
        b.addEventListener('click', () => setDetailFocus(null));
        const title = card.querySelector('.bo-icon-title');
        if (title) title.insertBefore(b, title.firstChild); else card.prepend(b);
        b.focus({ preventScroll: true });
      }
      if (detailsSplit) detailsSplit.classList.toggle('is-focus', !!card);
    };
    if (detailsSplit) detailsSplit.addEventListener('dblclick', (e) => {
      if (e.target.closest('input, select, button, a, label, textarea')) return;
      const card = e.target.closest('.split-main .card'); if (!card || card.closest('.tv') && card.classList.contains('tv')) {
        if (!card) return;
      }
      if (card.classList.contains('tv') || card.hasAttribute('data-no-expand')) return; /* tables handle their own double-click; summary cards don't expand */
      try { window.getSelection().removeAllRanges(); } catch (err) {}
      setDetailFocus(card.classList.contains('is-detail-focus') ? null : card);
    });

    const exp = $('#dt-export'), expBtn = $('#dt-export-btn');

    if (exp && expBtn) {
      const close = () => { exp.classList.remove('is-open'); expBtn.setAttribute('aria-expanded', 'false'); };
      expBtn.addEventListener('click', (e) => { e.stopPropagation(); const o = !exp.classList.contains('is-open'); exp.classList.toggle('is-open', o); expBtn.setAttribute('aria-expanded', String(o)); });
      document.addEventListener('click', (e) => { if (!exp.contains(e.target)) close(); });
      exp.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dt-export]'); if (!b) return; close();
        const panes = $$('[data-detail-pane]').filter((p) => !p.hidden);
        if (b.dataset.dtExport === 'print') { document.body.classList.add('is-printing-details'); setTimeout(() => { window.print(); document.body.classList.remove('is-printing-details'); }, 100); return; }
        const body = panes.map((p) => p.innerText.replace(/\n{3,}/g, '\n\n')).join('\n\n').split('\n').map((l) => l.trim() ? `<p>${l.replace(/</g, '&lt;')}</p>` : '').join('');
        const html = `<!doctype html><meta charset="utf-8"><title>Skyline Business Park — details</title><style>body{font:14px/1.5 Poppins,Arial,sans-serif;color:#0f172a;margin:32px}h1{font-size:20px}p{margin:2px 0}</style><h1>Skyline Business Park — building details</h1><p style="color:#64748b">Exported ${new Date().toLocaleString('en-IN')} · open this file and choose “Save as PDF”.</p><hr>${body}`;
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'skyline-building-details.html'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
        Facilio.toast.success('Report ready', 'Open the downloaded report and choose “Save as PDF”.');
      });
    }

    const goLeadsBtn = $('#go-to-leads');
    if (goLeadsBtn) goLeadsBtn.addEventListener('click', () => {
      Facilio.toast.success('Opening Business Hub', 'Redirecting to the sales pipeline…');
      setTimeout(() => { window.location.href = 'business-hub.html'; }, 700);
    });

    /* Lightweight stub actions for secondary create buttons */
    [].forEach((sel) => {
      const btn = $(sel);
      if (btn) btn.addEventListener('click', () => Facilio.toast.info('Coming soon', 'This opens a form in the full build — not wired up in this prototype yet.'));
    });

    /* Infra map pins -> highlight matching directory row */
    $$('.infra-pin[data-device]').forEach((pin) => {
      pin.addEventListener('click', () => {
        const id = pin.dataset.device;
        const device = devices.find(d => d.id === id);
        if (device) window.location.href = `buildings-device-detail.html?device=${encodeURIComponent(device.id)}`;
      });
    });

    /* Kebab / eye buttons in staff & rooms without a real destination */
    $$('[data-stub-view]').forEach((btn) => {
      btn.addEventListener('click', () => Facilio.toast.info('Noted', 'This is a demo action.'));
    });
  });
})();

/* "View all" style links that jump to another tab on this page. */
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-tab-jump]');
  if (!a) return;
  e.preventDefault();
  const tab = document.querySelector(`[data-tab-btn="${a.dataset.tabJump}"]`);
  if (tab) { tab.click(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
});

/* Live device map search: highlight matching pins, fade the rest. */
document.addEventListener('input', (e) => {
  if (e.target.id !== 'map-search') return;
  const q = e.target.value.trim().toLowerCase();
  let hits = 0;
  document.querySelectorAll('.infra-pin[data-device]').forEach((pin) => {
    const label = pin.nextElementSibling && pin.nextElementSibling.classList.contains('infra-pin-label') ? pin.nextElementSibling : null;
    const match = !q || pin.dataset.device.toLowerCase().includes(q) || (label && label.textContent.toLowerCase().includes(q));
    if (match && q) hits++;
    pin.classList.toggle('is-dim', !match); pin.classList.toggle('is-hit', !!q && match);
    if (label) label.classList.toggle('is-dim', !match);
  });
  const box = e.target.closest('.map-search'); if (box) box.classList.toggle('is-empty', !!q && !hits);
});

/* Deep link: buildings.html?tab=infrastructure opens that tab. */
document.addEventListener('DOMContentLoaded', () => {
  const t = new URLSearchParams(location.search).get('tab');
  if (t) { const b = document.querySelector(`[data-tab-btn="${t}"]`); if (b) b.click(); }
});

/* Buildings tab tables: expand/collapse icon left of the title + double-click anywhere on the table */
(function () {
  const EXP = '<svg class="icon" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  const COL = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  function toggle(sec, force) {
    const panel = sec.closest('[data-tab-panel]'); const btn = sec.querySelector('[data-bt-expand]'); if (!panel || !btn) return;
    const on = typeof force === 'boolean' ? force : !sec.classList.contains('is-expanded');
    panel.querySelectorAll('.tv.is-expanded').forEach((x) => { if (x !== sec) toggle(x, false); });
    sec.classList.toggle('is-expanded', on); panel.classList.toggle('is-tv-focus', on);
    btn.innerHTML = on ? COL : EXP; btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Collapse (or double-click the table)' : 'Expand (or double-click the table)'; btn.setAttribute('aria-label', on ? 'Collapse table' : 'Expand table');
    if (on) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-bt-expand]'); if (b) toggle(b.closest('.tv')); });
  document.addEventListener('dblclick', (e) => {
    const sec = e.target.closest('[data-tab-panel] .tv'); if (!sec || !sec.querySelector('[data-bt-expand]')) return;
    if (e.target.closest('input, select, button, a, label, textarea')) return;
    try { window.getSelection().removeAllRanges(); } catch (err) {}
    toggle(sec);
  });
  document.addEventListener('click', (e) => { const t = e.target.closest('[data-tab-btn]'); if (t) document.querySelectorAll('[data-tab-panel] .tv.is-expanded').forEach((x) => toggle(x, false)); });
})();

/* ---- Overview KPI cards (animation master): click → related tab, with a default filter */
(function () {
  const cards = Array.from(document.querySelectorAll('[data-kpi-go]'));
  if (!cards.length) return;
  const setSel = (id, v) => { const el = document.getElementById(id); if (!el) return; el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
  const clickChip = (name) => { const c = document.querySelector(`[data-tab-panel="maintenance"] [data-chip="${name}"]`); if (c && !c.classList.contains('is-active')) c.click(); };
  const GO = {
    floors: { tab: 'floors', run: () => setSel('room-status-filter', 'all') },
    'floors-available': { tab: 'floors', run: () => setSel('room-status-filter', 'available') },
    staff: { tab: 'staff' },
    infrastructure: { tab: 'infrastructure', run: () => setSel('device-status-filter', 'Maintenance') },
    maintenance: { tab: 'maintenance', run: () => setSel('mt-status', 'Overdue') },
    tickets: { tab: 'maintenance', run: () => { setSel('mt-status', 'all'); clickChip('Electrical'); } }
  };
  cards.forEach((c, i) => {
    c.classList.add('kpi-pro'); c.style.setProperty('--am-i', i);
    c.addEventListener('click', () => {
      const g = GO[c.dataset.kpiGo]; if (!g) return;
      const btn = document.querySelector(`[data-tab-btn="${g.tab}"]`);
      if (btn) btn.click();
      const panel = document.querySelector(`[data-tab-panel="${g.tab}"]`);
      if (window.Facilio && Facilio.motion) Facilio.motion.swap(panel);
      if (g.run) setTimeout(g.run, 30);
      const bar = document.querySelector('.tab-bar'); if (bar) bar.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  if (window.Facilio && Facilio.motion) Facilio.motion.init(document.querySelector('[data-tab-panel="overview"]'));
})();
