/* ==========================================================================
   FACILIO — Summarize drawer (shared: Buildings · Spaces · Parking)
   Any button with data-summarize="buildings|spaces|parking" opens a panel
   that slides in from the right with a live summary computed from the
   module's own data (window.FacilioBuildings / FacilioSpaces /
   FacilioParking): AI highlights, key numbers, breakdowns, what needs
   attention, recent updates and next steps. Refresh recomputes it;
   Export saves it as PDF (print), CSV or Excel.
   ========================================================================== */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const inr = (n) => '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');
  const lakh = (n) => '₹' + (n / 100000).toFixed(n >= 1e7 ? 0 : 1) + 'L';
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const timeNow = () => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  const BUILDING = 'Skyline Business Park';
  const C = { occupied: '#3d5afe', available: '#16a34a', maintenance: '#d97706', reserved: '#7c3aed', blocked: '#dc2626', vip: '#0891b2' };

  /* ---------------- builders (live data → summary model) ---------------- */
  const BUILD = {
    buildings() {
      const rooms = (window.FacilioBuildings && window.FacilioBuildings.rooms) || [];
      const n = (s) => rooms.filter((r) => r.status === s).length;
      const floors = [...new Set(rooms.map((r) => r.floor))].sort();
      const occ = n('occupied'), tot = rooms.length;
      const perFloor = floors.map((f) => { const fr = rooms.filter((r) => r.floor === f); return [`Floor ${f}`, fr.filter((r) => r.status === 'occupied').length, fr.length]; });
      const best = perFloor.slice().sort((a, b) => b[1] / b[2] - a[1] / a[2])[0] || ['—', 0, 1];
      const tenants = [...new Set(rooms.filter((r) => r.status === 'occupied').map((r) => r.occupant))];
      return {
        name: 'Buildings', sub: `${BUILDING} · ${floors.length} floors · ${tot} rooms`,
        highlights: [
          `<b>${pct(occ, tot)}% occupied</b> — ${occ} of ${tot} rooms let to ${tenants.length} tenants.`,
          `<b>${n('available')} rooms available</b> now; ${n('reserved')} reserved and waiting for agreements.`,
          `<b>${n('maintenance')} rooms under maintenance</b> and ${n('blocked')} blocked — clearing them adds ${n('maintenance') + n('blocked')} lettable rooms.`,
          `${best[0]} is the busiest floor at ${pct(best[1], best[2])}% occupancy.`
        ],
        kpis: [['Total rooms', tot, `${floors.length} floors`], ['Occupied', occ, `${pct(occ, tot)}% occupancy`], ['Available', n('available'), 'Ready to allocate'], ['Reserved', n('reserved'), 'Awaiting agreement'], ['Maintenance', n('maintenance'), 'In progress'], ['Blocked', n('blocked'), 'Not lettable']],
        breakdowns: [
          { title: 'Occupancy by floor', rows: perFloor.map(([l, a, b]) => [l, `${a}/${b}`, pct(a, b), C.occupied]) },
          { title: 'Rooms by status', rows: ['occupied', 'available', 'reserved', 'maintenance', 'blocked'].map((s) => [s[0].toUpperCase() + s.slice(1), n(s), pct(n(s), tot), C[s]]) }
        ],
        attention: [
          ...rooms.filter((r) => r.status === 'maintenance').map((r) => ({ t: `Room ${r.id} (Floor ${r.floor}) is under maintenance`, href: `buildings-room-detail.html?room=${r.id}`, tone: 'warn' })),
          ...rooms.filter((r) => r.status === 'blocked').map((r) => ({ t: `Room ${r.id} (Floor ${r.floor}) is blocked`, href: `buildings-room-detail.html?room=${r.id}`, tone: 'bad' }))
        ].slice(0, 6),
        updates: [
          ['12 min ago', 'HVAC filter request raised for Floor 4 (MT-2041)', 'warn'], ['1 hr ago', 'Room 404 allocated to Coral Wave Media', 'ok'],
          ['3 hr ago', 'Fire drill completed — all floors cleared in 4m 10s', 'ok'], ['Yesterday', 'Lift annual inspection passed', 'ok'], ['Yesterday', 'Room 103 moved to maintenance (plumbing)', 'warn']
        ],
        recs: ['Close the 3 pending maintenance approvals to free rooms this week.', `Send offers to reserved rooms (${n('reserved')}) before the hold expires.`, 'Schedule Floor 4 HVAC service with the filter replacement.']
      };
    },
    spaces() {
      const S = (window.FacilioSpaces && window.FacilioSpaces.spaces) || [];
      const n = (s) => S.filter((x) => x.status === s).length; const tot = S.length;
      const occ = S.filter((x) => x.status === 'occupied');
      const area = S.reduce((a, x) => a + (x.area || 0), 0), occArea = occ.reduce((a, x) => a + x.area, 0);
      const rent = occ.reduce((a, x) => a + (x.rent || 0), 0);
      const vac30 = S.filter((x) => x.status === 'available' && (x.daysVacant || 0) >= 30);
      const expiring = S.filter((x) => x.leaseEndsInDays != null && x.leaseEndsInDays <= 90).sort((a, b) => a.leaseEndsInDays - b.leaseEndsInDays);
      const types = [...new Set(S.map((x) => x.type))];
      const floors = [...new Set(S.map((x) => x.floor))].sort((a, b) => a - b);
      const lostRent = vac30.reduce((a, x) => a + (x.rent || 0), 0);
      return {
        name: 'Spaces', sub: `${BUILDING} · ${tot} units · ${area.toLocaleString('en-IN')} sq ft`,
        highlights: [
          `<b>${pct(occ.length, tot)}% of units occupied</b> (${pct(occArea, area)}% by area) — ${occ.length} of ${tot} units.`,
          `<b>${lakh(rent)} monthly rent</b> from occupied units.`,
          `<b>${vac30.length} units vacant 30+ days</b>, holding back about ${lakh(lostRent)} a month.`,
          expiring.length ? `<b>${expiring.length} leases end within 90 days</b> — the earliest is Unit ${expiring[0].id} in ${expiring[0].leaseEndsInDays} days.` : 'No leases end in the next 90 days.'
        ],
        kpis: [['Total units', tot, `${floors.length} floors`], ['Occupied', occ.length, `${pct(occ.length, tot)}% occupancy`], ['Available', n('available'), `${vac30.length} vacant 30+ days`], ['Reserved', n('reserved'), 'Awaiting agreement'], ['Maintenance', n('maintenance'), 'Being prepared'], ['Monthly rent', lakh(rent), 'From occupied units']],
        breakdowns: [
          { title: 'Occupancy by floor', rows: floors.map((f) => { const fr = S.filter((x) => x.floor === f); const o = fr.filter((x) => x.status === 'occupied').length; return [`Floor ${f}`, `${o}/${fr.length}`, pct(o, fr.length), C.occupied]; }) },
          { title: 'Units by type', rows: types.map((t) => { const c = S.filter((x) => x.type === t).length; return [t, c, pct(c, tot), '#0891b2']; }) }
        ],
        attention: [
          ...vac30.slice(0, 4).map((x) => ({ t: `Unit ${x.id} vacant for ${x.daysVacant} days · ${x.area} sq ft`, href: `spaces-allocate.html?room=${x.id}`, tone: 'warn' })),
          ...expiring.slice(0, 3).map((x) => ({ t: `Unit ${x.id} lease (${x.tenant || 'tenant'}) ends in ${x.leaseEndsInDays} days`, href: 'spaces.html', tone: 'bad' }))
        ],
        updates: [['8 min ago', 'Unit 302 viewing booked by Harborview Capital', 'ok'], ['45 min ago', 'Unit 205 reserved for Bloom Studio', 'ok'], ['2 hr ago', 'Unit 103 ready in ~6 days after maintenance', 'warn'], ['Yesterday', 'Lease renewed — Unit 102 · XYZ Ltd (3 years)', 'ok'], ['Yesterday', 'Rent revised on Floor 3 retail units (+4%)', 'info']],
        recs: [`Run a campaign for the ${vac30.length} long-vacant units.`, expiring.length ? `Start renewal talks for Unit ${expiring[0].id} now.` : 'Review renewals for next quarter.', 'Convert reserved holds to agreements this week.']
      };
    },
    parking() {
      const P = window.FacilioParking; const slots = (P && P.slots) || []; const s = P && P.computeStats ? P.computeStats() : { total: slots.length, available: [], occupied: [], reserved: [], pendingPayment: [], pendingAmount: 0, occupancyRate: 0 };
      const levels = [...new Set(slots.map((x) => x.levelLabel || x.level))];
      const ev = slots.filter((x) => x.isEV); const evFree = ev.filter((x) => x.status === 'available').length;
      const maint = slots.filter((x) => x.status === 'maintenance').length;
      return {
        name: 'Parking', sub: `${BUILDING} · ${s.total} slots · ${levels.length} levels`,
        highlights: [
          `<b>${s.occupancyRate}% occupied</b> — ${s.occupied.length} of ${s.total} slots in use.`,
          `<b>${s.available.length} slots free</b>: ${s.availableTwoW || 0} bike and ${s.availableFourW || 0} car.`,
          `<b>${s.pendingPayment.length} payments pending</b> worth ${inr(s.pendingAmount)} this month.`,
          `${ev.length} EV-ready slots, ${evFree} free right now.`
        ],
        kpis: [['Total slots', s.total, `${s.twoWTotal || 0} bike · ${s.fourWTotal || 0} car`], ['Occupied', s.occupied.length, `${s.occupancyRate}% occupancy`], ['Available', s.available.length, 'Ready to allocate'], ['Reserved', s.reserved.length, 'Held for tenants'], ['Payment due', s.pendingPayment.length, inr(s.pendingAmount)], ['EV slots', ev.length, `${evFree} free`]],
        breakdowns: [
          { title: 'Occupancy by level', rows: levels.map((l) => { const ls = slots.filter((x) => (x.levelLabel || x.level) === l); const o = ls.filter((x) => x.status === 'occupied').length; return [l, `${o}/${ls.length}`, pct(o, ls.length), C.occupied]; }) },
          { title: 'Slots by vehicle', rows: [['Bike (2W)', s.twoWTotal || 0, pct(s.twoWTotal || 0, s.total), '#0891b2'], ['Car (4W)', s.fourWTotal || 0, pct(s.fourWTotal || 0, s.total), '#7c3aed']] }
        ],
        attention: [
          ...s.pendingPayment.slice(0, 5).map((x) => ({ t: `${x.tenant} · slot ${x.id} payment pending`, href: 'payments.html', tone: 'bad' })),
          ...(maint ? [{ t: `${maint} slot(s) under maintenance`, href: 'parking.html', tone: 'warn' }] : [])
        ],
        updates: [['5 min ago', 'Slot B1-C05 allocated to XYZ Ltd', 'ok'], ['30 min ago', 'Payment received — Anjali Verma (B1-A05)', 'ok'], ['2 hr ago', 'EV charger at B1-A02 back online', 'info'], ['Yesterday', '3 new parking requests from Nova Tech', 'warn'], ['Yesterday', 'Level B2 lighting repair completed', 'ok']],
        recs: [`Send reminders for the ${s.pendingPayment.length} pending payments.`, 'Allocate the waiting requests to free car slots on Level B1.', 'Promote EV slots to tenants with electric fleets.']
      };
    }
  };

  /* ---------------- drawer UI ---------------- */
  let root, current = null, model = null, updatedAt = '';
  const ICON = {
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', chev: '<path d="m6 9 6 6 6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M9 6l6 6-6 6"/>'
  };
  const svg = (k, c) => `<svg class="${c || 'sd-i'}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  function ensure() {
    if (root) return;
    root = document.createElement('div');
    root.innerHTML = `<div class="sd-overlay" data-sd-close></div>
      <aside class="sd" role="dialog" aria-modal="true" aria-labelledby="sd-title" aria-hidden="true">
        <header class="sd__head">
          <span class="sd__badge">${svg('spark')}</span>
          <div class="sd__titles"><h2 id="sd-title">Summary</h2><p id="sd-sub"></p></div>
          <div class="sd__actions">
            <button type="button" class="sd__btn sd__btn--icon" id="sd-refresh" aria-label="Refresh summary" title="Refresh">${svg('refresh')}</button>
            <div class="sd__exp"><button type="button" class="sd__btn sd__btn--export" id="sd-export" aria-haspopup="menu" aria-expanded="false">${svg('down')} Export ${svg('chev', 'sd-i sd-chev')}</button>
              <div class="sd__menu" id="sd-menu" role="menu" hidden><button type="button" role="menuitem" data-exp="pdf">Export as PDF</button><button type="button" role="menuitem" data-exp="xls">Export as Excel</button><button type="button" role="menuitem" data-exp="csv">Export as CSV</button></div></div>
            <button type="button" class="sd__iconbtn" data-sd-close aria-label="Close summary">${svg('x')}</button>
          </div>
        </header>
        <div class="sd__body" id="sd-body"></div>
      </aside>`;
    document.body.appendChild(root);
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-sd-close]')) close();
      const ex = e.target.closest('[data-exp]'); if (ex) { menu(false); exportAs(ex.dataset.exp); }
    });
    root.querySelector('#sd-refresh').addEventListener('click', refresh);
    root.querySelector('#sd-export').addEventListener('click', (e) => { e.stopPropagation(); menu(root.querySelector('#sd-menu').hidden); });
    document.addEventListener('click', (e) => { if (root && !e.target.closest('.sd__exp')) menu(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('is-open')) { if (!root.querySelector('#sd-menu').hidden) menu(false); else close(); } });
  }
  function menu(on) { const m = root.querySelector('#sd-menu'); m.hidden = !on; root.querySelector('#sd-export').setAttribute('aria-expanded', String(on)); }
  function render() {
    const m = model; const b = root.querySelector('#sd-body');
    root.querySelector('#sd-title').textContent = `Summary · ${m.name}`;
    root.querySelector('#sd-sub').textContent = BUILDING;
    b.innerHTML = `
      <section class="sd-card sd-ai"><h3>${svg('spark')} Highlights</h3><ul>${m.highlights.map((h) => `<li>${h}</li>`).join('')}</ul></section>
      <section class="sd-card"><h3>Key numbers</h3><ul class="sd-list">${m.kpis.map(([l, v, f]) => `<li><span>${esc(l)}</span><em>${esc(f)}</em><b>${esc(v)}</b></li>`).join('')}</ul></section>
      ${m.breakdowns.slice(0, 1).map((bd) => `<section class="sd-card"><h3>${esc(bd.title)}</h3><ul class="sd-bars">${bd.rows.map(([l, v, p, c]) => `<li><span>${esc(l)}</span><i><u style="width:${p}%;background:${c}"></u></i><b>${esc(v)}</b></li>`).join('')}</ul></section>`).join('')}
      <section class="sd-card"><h3>Needs attention <em class="sd-count">${m.attention.length}</em></h3>${m.attention.length ? `<ul class="sd-attn">${m.attention.map((a) => `<li class="is-${a.tone}"><a href="${a.href}">${esc(a.t)}${svg('arrow')}</a></li>`).join('')}</ul>` : '<p class="sd-empty">Nothing needs attention right now.</p>'}</section>
      <section class="sd-card"><h3>Recent updates</h3><ol class="sd-feed">${m.updates.map(([t, x, tone]) => `<li class="is-${tone}"><time>${esc(t)}</time><span>${esc(x)}</span></li>`).join('')}</ol></section>
      <section class="sd-card"><h3>Recommended next steps</h3><ol class="sd-recs">${m.recs.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></section>`;
  }
  function skeleton() { root.querySelector('#sd-body').innerHTML = `<div class="sd-skel"><i style="height:120px"></i><div class="sd-skel__row">${'<i></i>'.repeat(6)}</div><i style="height:150px"></i><i style="height:130px"></i></div>`; }
  function open(key) {
    ensure(); current = key; if (!BUILD[key]) return;
    root.getBoundingClientRect();
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-open')));
    root.querySelector('.sd').setAttribute('aria-hidden', 'false'); document.body.classList.add('sd-lock');
    skeleton(); updatedAt = timeNow();
    setTimeout(() => { model = BUILD[key](); render(); root.querySelector('#sd-refresh').focus({ preventScroll: true }); }, 380);
  }
  function close() { if (!root) return; root.classList.remove('is-open'); root.querySelector('.sd').setAttribute('aria-hidden', 'true'); document.body.classList.remove('sd-lock'); menu(false); }
  function refresh() {
    const btn = root.querySelector('#sd-refresh'); if (btn.classList.contains('is-busy')) return;
    btn.classList.add('is-busy'); skeleton();
    setTimeout(() => {
      updatedAt = timeNow(); model = BUILD[current]();
      model.updates.unshift(['Just now', 'Summary refreshed with the latest data', 'info']);
      render(); btn.classList.remove('is-busy');
      if (window.Facilio && Facilio.toast) Facilio.toast.success('Summary refreshed', `${model.name} data as of ${updatedAt}.`);
    }, 700);
  }

  /* ---------------- export ---------------- */
  const stripTags = (h) => String(h).replace(/<[^>]+>/g, '');
  function rows() {
    const m = model; const r = [[`Summary · ${m.name}`], [m.sub], [`Generated ${new Date().toLocaleString('en-IN')}`], [], ['Highlights'], ...m.highlights.map((h) => [stripTags(h)]), [], ['Metric', 'Value', 'Note'], ...m.kpis];
    m.breakdowns.slice(0, 1).forEach((b) => { r.push([], [b.title, 'Value', '%']); b.rows.forEach(([l, v, p]) => r.push([l, v, p + '%'])); });
    r.push([], ['Needs attention'], ...m.attention.map((a) => [a.t]), [], ['Recent updates', 'When'], ...m.updates.map(([t, x]) => [x, t]), [], ['Next steps'], ...m.recs.map((x) => [x]));
    return r;
  }
  function download(name, type, data) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {} }
  function exportAs(kind) {
    if (!model) return; const base = `${model.name.toLowerCase()}-summary-${new Date().toISOString().slice(0, 10)}`;
    if (kind === 'csv') download(base + '.csv', 'text/csv;charset=utf-8', '﻿' + rows().map((r) => r.map((c) => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n'));
    else if (kind === 'xls') download(base + '.xls', 'application/vnd.ms-excel', `<html><head><meta charset="utf-8"></head><body><table border="1">${rows().map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></body></html>`);
    else {
      const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
      const d = f.contentDocument; d.open(); d.write(`<html><head><title>${esc(base)}</title><style>body{font-family:Arial,sans-serif;color:#111;padding:28px}h1{font-size:20px;margin:0}p.s{color:#555;margin:4px 0 18px}h2{font-size:14px;margin:18px 0 6px;border-bottom:1px solid #ddd;padding-bottom:4px}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #ddd;padding:6px;text-align:left}li{font-size:12.5px;margin:3px 0}</style></head><body>
        <h1>Summary · ${esc(model.name)}</h1><p class="s">${esc(model.sub)} · ${esc(new Date().toLocaleString('en-IN'))}</p>
        <h2>Highlights</h2><ul>${model.highlights.map((h) => `<li>${stripTags(h)}</li>`).join('')}</ul>
        <h2>Key numbers</h2><table><tr><th>Metric</th><th>Value</th><th>Note</th></tr>${model.kpis.map((k) => `<tr>${k.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>
        ${model.breakdowns.slice(0, 1).map((b) => `<h2>${esc(b.title)}</h2><table>${b.rows.map(([l, v, p]) => `<tr><td>${esc(l)}</td><td>${esc(v)}</td><td>${p}%</td></tr>`).join('')}</table>`).join('')}
        <h2>Needs attention</h2><ul>${model.attention.map((a) => `<li>${esc(a.t)}</li>`).join('') || '<li>None</li>'}</ul>
        <h2>Recent updates</h2><ul>${model.updates.map(([t, x]) => `<li>${esc(t)} — ${esc(x)}</li>`).join('')}</ul>
        <h2>Next steps</h2><ol>${model.recs.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></body></html>`); d.close();
      setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(() => f.remove(), 1500); }, 250);
    }
    if (window.Facilio && Facilio.toast) Facilio.toast.success('Report exported', `${model.name} summary · ${kind === 'pdf' ? 'PDF (print dialog)' : kind === 'xls' ? 'Excel file' : 'CSV file'}.`);
  }

  window.Facilio = window.Facilio || {};
  Facilio.summary = { open, close, refresh };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-summarize]'); if (b) { e.preventDefault(); open(b.dataset.summarize); } });
})();
