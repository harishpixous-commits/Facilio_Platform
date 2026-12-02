/* ==========================================================================
   FACILIO — Parking layout (parking-layout.html)
   Opened from the Layout button on Parking. Shows ONLY parking maps:
   Level dropdown (G / B1 / B2) + vehicle filter, 2D blueprint and 3D
   realistic turntable, spin 360° / tilt / zoom / pan, auto-rotate, reset,
   full-screen, vehicles + EV/facility layers, level stats, bay details
   with a link to allocate the selected bay. Data: window.FacilioParking.
   ========================================================================== */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  document.addEventListener('DOMContentLoaded', () => {
    const app = $('#pl-app'); const P = window.FacilioParking; if (!app || !P) return;
    const slots = P.slots, LBL = P.STATUS_LABEL;
    const params = new URLSearchParams(location.search);
    const levels = [...new Set(slots.map((s) => s.level))].sort((a, b) => ['G', 'B1', 'B2'].indexOf(a) - ['G', 'B1', 'B2'].indexOf(b));
    const st = { level: levels.includes(params.get('level')) ? params.get('level') : 'B1', veh: 'all', mode: params.get('view') === '3d' ? '3d' : '2d', occ: true, infra: false, sel: null,
      cam: { spin: 0, tilt: 0, zoom: 1, tx: 0, ty: 0 } };
    const CARS = ['#c0392b', '#f4f4f4', '#2c3e50', '#7f8c8d', '#1f5fa8', '#d4ac0d', '#6c3483'];
    const DOT = { available: '#16a34a', occupied: '#64748b', reserved: '#7c3aed', blocked: '#dc2626', maintenance: '#d97706', vip: '#0891b2' };

    /* ---- dropdowns ---- */
    $('#pl-level').innerHTML = levels.map((l) => `<option value="${l}">${esc(slots.find((s) => s.level === l).levelLabel)}</option>`).join('');
    $('#pl-level').value = st.level;
    $('#pl-level').addEventListener('change', (e) => { st.level = e.target.value; st.sel = null; render(); });
    $('#pl-vehicle').addEventListener('change', (e) => { st.veh = e.target.value; st.sel = null; render(); });

    /* ---- map (SVG) ---- */
    const plane = $('#pl-plane'), view = $('#pl-view');
    const visible = () => slots.filter((s) => s.level === st.level && (st.veh === 'all' || s.vehicleType === st.veh));
    function veh2d(type, cx, cy, flip) {
      return type === '2w'
        ? `<g class="pa-veh pa-bp-only" transform="translate(${cx} ${cy}) scale(.72)"><rect x="-8" y="-30" width="16" height="60" rx="8"/><circle cx="0" cy="-26" r="6"/><circle cx="0" cy="26" r="6"/></g>`
        : `<g class="pa-veh pa-bp-only" transform="translate(${cx} ${cy}) scale(.78)"><rect x="-24" y="-44" width="48" height="88" rx="12"/><rect x="-18" y="-28" width="36" height="18" rx="4" class="pa-glass"/><rect x="-18" y="16" width="36" height="14" rx="4" class="pa-glass"/></g>`;
    }
    function vehReal(type, cx, cy, flip, col) {
      const r = flip ? 180 : 0;
      if (type === '2w') return `<g class="pa-real-only" transform="translate(${cx} ${cy}) rotate(${r})" filter="url(#pl-shadow)"><rect x="-6" y="-30" width="12" height="60" rx="6" fill="#2b2f36"/><rect x="-9" y="-12" width="18" height="26" rx="8" fill="${col}"/><rect x="-11" y="-24" width="22" height="4" rx="2" fill="#1b1e23"/></g>`;
      return `<g class="pa-real-only" transform="translate(${cx} ${cy}) rotate(${r})" filter="url(#pl-shadow)"><rect x="-23" y="-46" width="46" height="92" rx="12" fill="${col}"/><rect x="-19" y="-30" width="38" height="18" rx="5" fill="#1d2733"/><rect x="-19" y="22" width="38" height="12" rx="4" fill="#1d2733"/><rect x="-21" y="-45" width="8" height="4" rx="2" fill="#fff6c7"/><rect x="13" y="-45" width="8" height="4" rx="2" fill="#fff6c7"/></g>`;
    }
    const EXTRA = { B1: [['ev', 'EV charger bank'], ['cctv', 'CCTV'], ['fire', 'Fire hose reel']], B2: [['cctv', 'CCTV'], ['fire', 'Fire hose reel'], ['lift', 'Lift lobby']], G: [['booth', 'Ticket booth'], ['cctv', 'CCTV'], ['ev', 'EV charger']] };
    function render() {
      const list = visible();
      const zones = [...new Set(list.map((s) => s.zoneId))];
      const rows = zones.slice(0, 2).map((z) => list.filter((s) => s.zoneId === z));
      if (rows.length === 1 && rows[0].length > 6) { const r = rows[0]; const h = Math.ceil(r.length / 2); rows.splice(0, 1, r.slice(0, h), r.slice(h)); }
      const dim = (s) => (s.vehicleType === '2w' ? [58, 96] : [84, 130]);
      const gap = 10, pad = 80, lane = 96;
      const rowW = (r) => r.reduce((a, s) => a + dim(s)[0], 0) + gap * Math.max(0, r.length - 1);
      const W = pad * 2 + Math.max(260, ...rows.map(rowW));
      const h0 = rows[0] ? Math.max(...rows[0].map((s) => dim(s)[1])) : 96, h1 = rows[1] ? Math.max(...rows[1].map((s) => dim(s)[1])) : 0;
      const y1 = 80, y2 = y1 + h0 + lane, H = y2 + (h1 || 0) + 80;
      let bays = '';
      rows.forEach((r, ri) => {
        let x = pad + (W - pad * 2 - rowW(r)) / 2;
        r.forEach((s, i) => {
          const [bw, bh] = dim(s); const y = ri ? y2 : y1 + (h0 - bh);
          const k = st.sel === s.id ? 'sel' : s.status === 'available' ? 'av' : s.status === 'occupied' ? 'occ' : s.status === 'reserved' ? 'res' : 'blk';
          const has = st.occ && (s.status === 'occupied' || s.status === 'reserved');
          const cy = y + bh / 2 + (ri ? 12 : -12);
          bays += `<g class="pa-bay pa-bay--${k}" data-bay="${s.id}" tabindex="0" role="button" aria-label="Slot ${s.label}, ${LBL[s.status]}">
            <rect x="${x}" y="${y}" width="${bw}" height="${bh}" class="pa-bay__box"/>
            ${has ? veh2d(s.vehicleType, x + bw / 2, cy) + vehReal(s.vehicleType, x + bw / 2, cy, ri, CARS[(i + ri * 3) % CARS.length]) : ''}
            <text x="${x + bw / 2}" y="${ri ? y + 18 : y + bh - 8}" class="pa-bay__id">${s.label}</text>
            ${s.isEV ? `<path d="M${x + 14} ${ri ? y + bh - 22 : y + 8} l-5 8 h5 l-3 8 l8 -10 h-5 l3 -6z" class="pa-ev"/>` : ''}
          </g>`;
          x += bw + gap;
        });
        const z = r[0]; if (z) { const lx = pad - 20; const ly = ri ? y2 + (h1 || 96) + 34 : y1 - 30; bays += `<text x="${lx}" y="${ly}" class="pl-zone" text-anchor="start">${z.zoneId.replace('P-', 'ZONE ')} · ${z.vehicleType === '2w' ? '2 WHEELER' : '4 WHEELER'}</text>`; }
      });
      const fac = st.infra ? (EXTRA[st.level] || []).map(([k, n], i) => {
        const pos = [[W - pad + 30, y1 + h0 + lane / 2 - 30], [pad - 20 + 18, y1 - 34], [W - pad - 10, H - 30]][i];
        const ic = { ev: '<path d="M1 -7 -5 1h4l-1 6 6-8H0z" fill="#0b2a66"/>', cctv: '<circle r="3" fill="#0b2a66"/>', fire: '<rect x="-2.5" y="-5" width="5" height="10" rx="1.5" fill="#0b2a66"/>', lift: '<path d="M-4 -1 0 -5 4 -1M-4 2 0 6 4 2" stroke="#0b2a66" stroke-width="1.6" fill="none"/>', booth: '<rect x="-4" y="-4" width="8" height="8" rx="1" fill="#0b2a66"/>' }[k];
        const col = { ev: '#fde047', cctv: '#38bdf8', fire: '#f87171', lift: '#c084fc', booth: '#a3e635' }[k];
        return `<g class="pl-fac" transform="translate(${pos[0]} ${pos[1]})"><title>${n}</title><circle r="13" fill="${col}" stroke="#fff" stroke-width="2"/>${ic}<text y="26" class="pl-fac__lbl">${n}</text></g>`;
      }).join('') : '';
      const mid = y1 + h0 + lane / 2;
      plane.innerHTML = `<div class="pa-base"><i></i><i></i><i></i></div><svg viewBox="0 0 ${W} ${H}" class="pa-svg pl-svg" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="pl-g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.08)"/></pattern>
          <pattern id="pl-grass" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#6aa83a"/><path d="M2 4l1-3M7 11l1-3M11 6l1-3" stroke="#5a9530" stroke-width="1.2"/></pattern>
          <pattern id="pl-asph" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#5d626a"/><circle cx="2" cy="3" r=".6" fill="#6c7179"/></pattern>
          <pattern id="pl-pave" width="24" height="12" patternUnits="userSpaceOnUse"><rect width="24" height="12" fill="#9aa0a8"/><path d="M0 0H24M12 0V6M0 6H24M6 6V12M18 6V12" stroke="#838991"/></pattern>
          <filter id="pl-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="3" dy="4" stdDeviation="2.4" flood-opacity=".35"/></filter>
        </defs>
        <rect width="${W}" height="${H}" fill="url(#pl-g)" class="pa-bp-only"/>
        <g class="pa-real-only">
          <rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" rx="60" fill="url(#pl-grass)"/>
          <rect x="${pad - 34}" y="${y1 - 34}" width="${W - (pad - 34) * 2}" height="${H - (y1 - 34) * 2}" rx="10" fill="url(#pl-pave)"/>
          <rect x="${pad - 20}" y="${y1 - 20}" width="${W - (pad - 20) * 2}" height="${H - (y1 - 20) * 2}" rx="4" fill="url(#pl-asph)"/>
          ${Array.from({ length: Math.ceil(W / 46) }, (_, k) => `<circle cx="${20 + k * 46}" cy="16" r="10" fill="#3f7a2c"/><circle cx="${26 + k * 46}" cy="${H - 16}" r="10" fill="#3f7a2c"/>`).join('')}
        </g>
        <rect x="${pad - 20}" y="${y1 - 20}" width="${W - (pad - 20) * 2}" height="${H - (y1 - 20) * 2}" class="pa-wall"/>
        <rect x="${pad - 20}" y="${y1 + h0 + 16}" width="${W - (pad - 20) * 2}" height="${lane - 32}" class="pa-lane"/>
        <path d="M${pad} ${mid} H${W - pad}" class="pa-lane__dash"/>
        <path d="M${pad + 10} ${mid - 10} l14 10 l-14 10" class="pa-arrow"/><path d="M${W / 2} ${mid - 10} l14 10 l-14 10" class="pa-arrow"/>
        <text x="${pad - 36}" y="${mid + 4}" class="pa-gate" transform="rotate(-90 ${pad - 36} ${mid})">ENTRY</text>
        <text x="${W - pad + 36}" y="${mid + 4}" class="pa-gate" transform="rotate(90 ${W - pad + 36} ${mid})">EXIT</text>
        ${bays}${fac}
      </svg>`;
      const b = plane.querySelector('.pa-base'); b.style.aspectRatio = `${W + 80} / ${H + 80}`;
      fit(W, H);
      $('#pl-chip-txt').textContent = `${slots.find((s) => s.level === st.level).levelLabel} · ${list.length} bays`;
      renderSide(list);
    }
    let dims = [800, 500];
    function fit(W, H) { dims = [W, H]; const svg = plane.querySelector('svg'); const vw = view.clientWidth - 60, vh = view.clientHeight - 140; const k = Math.min(vw / W, vh / H, 1.6); svg.style.width = W * k + 'px'; svg.style.height = H * k + 'px'; plane.querySelector('.pa-base').style.width = (W + 80) * k + 'px'; applyCam(); }

    /* ---- camera ---- */
    function applyCam() {
      const c = st.cam;
      plane.style.transform = `translate(-50%, -50%) translate(${c.tx}px, ${c.ty}px) scale(${c.zoom}) rotateX(${c.tilt}deg) rotateZ(${c.spin}deg)`;
      const sp = ((Math.round(c.spin) % 360) + 360) % 360;
      $('#pl-spin').value = sp; $('#pl-spin-out').textContent = sp + '°';
      $('#pl-tilt').value = Math.round(c.tilt); $('#pl-tilt-out').textContent = Math.round(c.tilt) + '°';
      $('#pl-zoom').textContent = Math.round(c.zoom * 100) + '%';
      $('#pl-compass').style.transform = `rotate(${c.spin}deg)`;
    }
    function anim(to, ms) { const f = { ...st.cam }; const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / (ms || 500)); const e = 1 - Math.pow(1 - k, 3); Object.keys(to).forEach((q) => { st.cam[q] = f[q] + (to[q] - f[q]) * e; }); applyCam(); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    const home = () => (st.mode === '3d' ? { spin: -20, tilt: 55, zoom: 1, tx: 0, ty: 0 } : { spin: 0, tilt: 0, zoom: 1, tx: 0, ty: 0 });
    let auto = 0; const stopAuto = () => { if (auto) { cancelAnimationFrame(auto); auto = 0; $('#pl-auto').setAttribute('aria-pressed', 'false'); } };
    let drag = null, moved = false;
    view.addEventListener('pointerdown', (e) => { if (e.target.closest('button, .lm-controls')) return; drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey }; moved = false; stopAuto(); });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      moved = true; view.classList.add('is-dragging'); drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) { st.cam.tx += dx; st.cam.ty += dy; } else { st.cam.spin += dx * .45; st.cam.tilt = clamp(st.cam.tilt - dy * .35, 0, 70); }
      applyCam();
    });
    window.addEventListener('pointerup', () => { if (drag) { drag = null; view.classList.remove('is-dragging'); setTimeout(() => { moved = false; }, 30); } });
    view.addEventListener('wheel', (e) => { e.preventDefault(); stopAuto(); st.cam.zoom = clamp(st.cam.zoom * Math.exp(-e.deltaY * .0015), .4, 3.5); applyCam(); }, { passive: false });
    $('#pl-spin').addEventListener('input', (e) => { stopAuto(); st.cam.spin = Number(e.target.value); applyCam(); });
    $('#pl-tilt').addEventListener('input', (e) => { st.cam.tilt = Number(e.target.value); applyCam(); });
    $('.lm-controls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
      if (a === 'spin') { if (auto) { stopAuto(); return; } b.setAttribute('aria-pressed', 'true'); const loop = () => { st.cam.spin += .35; applyCam(); auto = requestAnimationFrame(loop); }; loop(); return; }
      stopAuto();
      if (a === 'rotl') anim({ spin: st.cam.spin - 15 }, 300); if (a === 'rotr') anim({ spin: st.cam.spin + 15 }, 300);
      if (a === 'zoomin') anim({ zoom: Math.min(3.5, st.cam.zoom * 1.25) }, 250); if (a === 'zoomout') anim({ zoom: Math.max(.4, st.cam.zoom / 1.25) }, 250);
      if (a === 'top') anim({ tilt: 0 }, 450); if (a === 'reset') anim(home(), 550);
    });
    view.addEventListener('keydown', (e) => { const g = e.target.closest('[data-bay]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.bay); } });
    view.addEventListener('click', (e) => { if (moved) return; const g = e.target.closest('[data-bay]'); if (g) pick(g.dataset.bay); });
    function pick(id) { st.sel = st.sel === id ? null : id; render(); }

    /* ---- tabs ---- */
    function setMode(m) {
      st.mode = m; stopAuto();
      $$('[data-pl-tab]').forEach((b) => { const on = b.dataset.plTab === m; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
      view.classList.toggle('is-real', m === '3d'); anim(home(), 650);
      const u = new URL(location.href); u.searchParams.set('view', m); history.replaceState(null, '', u);
    }
    $$('[data-pl-tab]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.plTab)));

    /* ---- layers ---- */
    const tog = (id, key) => $(id).addEventListener('click', () => { st[key] = !st[key]; $(id).classList.toggle('is-on', st[key]); $(id).setAttribute('aria-pressed', String(st[key])); render(); });
    tog('#pl-show-occ', 'occ'); tog('#pl-show-infra', 'infra');

    /* ---- side panel ---- */
    const arrow = '<svg class="icon" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6Z" fill="currentColor" stroke="none"/></svg>';
    function renderSide(list) {
      const c = (s) => list.filter((x) => x.status === s).length;
      const occ = c('occupied'); const pct = Math.round((occ / (list.length || 1)) * 100);
      const ev = list.filter((x) => x.isEV).length;
      $('#pl-legend').innerHTML = `<h4>${esc(slots.find((s) => s.level === st.level).levelLabel)} · ${pct}% occupied</h4>
        <div class="lm-bar"><span style="width:${pct}%"></span></div>
        <ul style="margin-top:12px">${['available', 'occupied', 'reserved', 'blocked', 'maintenance'].map((k) => c(k) ? `<li><i style="background:${DOT[k]}"></i>${LBL[k]}<em>${c(k)}</em></li>` : '').join('')}
        <li><i style="background:#fde047"></i>EV-ready bays<em>${ev}</em></li></ul>`;
      const s = list.find((x) => x.id === st.sel);
      $('#pl-detail').innerHTML = s ? `
        <div class="lm-detail__head"><h3>Slot ${esc(s.label)}</h3><span class="lm-status" style="--c:${DOT[s.status]}">${LBL[s.status]}</span></div>
        <dl><div><dt>Level</dt><dd>${esc(s.levelLabel)}</dd></div><div><dt>Zone</dt><dd>${esc(s.zoneId)}</dd></div>
        <div><dt>Vehicle</dt><dd>${P.vehicleLabel(s.vehicleType)}</dd></div><div><dt>EV charger</dt><dd>${s.isEV ? 'Yes' : 'No'}</dd></div>
        <div><dt>Tenant</dt><dd>${esc(s.tenant || '—')}</dd></div><div><dt>Rate</dt><dd>${P.fmtCurrency(P.MONTHLY_RATE[s.vehicleType])} / month</dd></div>
        ${s.paymentStatus ? `<div><dt>Payment</dt><dd>${s.paymentStatus === 'paid' ? 'Paid' : 'Pending'}</dd></div>` : ''}</dl>
        <div class="lm-detail__actions">${s.status === 'available' ? `<a class="btn-action" href="parking-allocate.html?slot=${encodeURIComponent(s.id)}">Allocate this slot${arrow}</a>` : `<a class="btn-action" href="parking.html">View in parking list${arrow}</a>`}</div>` : `
        <div class="lm-detail__head"><h3>Bays</h3></div>
        <ul class="lm-roomlist">${list.map((x) => `<li><button type="button" data-pick="${x.id}"><i style="background:${DOT[x.status]}"></i>${esc(x.label)} · ${x.vehicleType === '2w' ? '2W' : '4W'}${x.isEV ? ' ⚡' : ''}<span>${x.status === 'occupied' ? esc(x.tenant || 'Occupied') : LBL[x.status]}</span></button></li>`).join('')}</ul>`;
    }
    $('#pl-detail').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b) pick(b.dataset.pick); });

    /* ---- full screen ---- */
    const ex = $('#pl-expand');
    function full(on) { app.classList.toggle('is-map-full', on); document.body.classList.toggle('lm-noscroll', on); ex.setAttribute('aria-pressed', String(on)); requestAnimationFrame(() => fit(...dims)); }
    ex.addEventListener('click', () => full(!app.classList.contains('is-map-full')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.classList.contains('is-map-full')) full(false); });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => fit(...dims), 120); });

    render(); if (st.mode === '3d') setMode('3d');
  });
})();
