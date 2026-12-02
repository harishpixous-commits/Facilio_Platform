/* ==========================================================================
   FACILIO — Layout view (layout-map.html)
   Opened from the "Layout" button on Spaces / Parking / Buildings.

   2D (blueprint turntable) — a line-art building standing upright, ground
   floor to roof, drawn live with a small orbit-camera projection:
     · drag left / right  → spin 360° on the turntable
     · drag up / down     → tilt from eye level all the way to a top view
     · scroll / pinch     → zoom, Shift + drag → pan
     · click a floor      → that floor's top view, same spin + tilt controls
   Show occupancy → room tints + people characters in occupied rooms
                    (also in the facade windows of the building view).
   Show infrastructure → device markers + an infrastructure details list.

   3D tab — stacked-floor view (unchanged for now).
   Skyline Business Park uses the live room roster from js/buildings.js.
   ========================================================================== */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const R2 = (n) => Math.round(n * 10) / 10;

  document.addEventListener('DOMContentLoaded', () => {
    const app = $('#lm-app'); if (!app) return;

    /* ---- Where we came from (back link, breadcrumb, active nav) ---------- */
    const params = new URLSearchParams(location.search);
    const FROM = { spaces: ['Spaces', 'spaces.html'], parking: ['Parking', 'parking.html'], buildings: ['Buildings', 'buildings.html'] };
    const from = FROM[params.get('from')] || FROM.spaces;
    $('#lm-crumb-parent').textContent = from[0]; $('#lm-crumb-parent').href = from[1]; $('#lm-back').href = from[1];
    $('#lm-back').setAttribute('aria-label', 'Back to ' + from[0]);
    $$('.sidebar .nav-item').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === from[1]));

    /* ---- Data ------------------------------------------------------------- */
    const LABEL = { available: 'Available', occupied: 'Occupied', maintenance: 'Maintenance', reserved: 'Reserved', blocked: 'Blocked' };
    const TYPES = ['Office', 'Meeting Room', 'Studio', 'Co-working', 'Storage', 'Office'];
    const TENANTS = ['Nova Tech', 'ABC Technologies', 'XYZ Ltd', 'Silverline Exports', 'Prime Capital Partners', 'Coral Wave Media', 'Bloom Studio', 'Harborview Capital', 'Zenith Logistics'];
    const STATUS_CYCLE = ['occupied', 'available', 'occupied', 'maintenance', 'reserved', 'occupied', 'available', 'blocked', 'occupied'];
    const AREAS = ['850 sq ft', '1,200 sq ft', '980 sq ft', '1,500 sq ft', '900 sq ft', '1,100 sq ft', '1,050 sq ft', '1,300 sq ft'];
    function genRooms(seed, floors) {
      const out = [];
      for (let f = 1; f <= floors; f++) for (let i = 1; i <= 6; i++) {
        const k = (seed * 7 + f * 5 + i * 3) % STATUS_CYCLE.length; const s = STATUS_CYCLE[k];
        out.push({ id: `${f}0${i}`, floor: f, area: AREAS[(seed + f + i) % AREAS.length], status: s, occupant: s === 'occupied' ? TENANTS[(seed + f * 2 + i) % TENANTS.length] : '—' });
      }
      return out;
    }
    const FB = window.FacilioBuildings;
    const BUILDINGS = [
      { id: 'skyline', name: 'Skyline Business Park', floors: 4, rooms: (FB && FB.rooms && FB.rooms.length) ? FB.rooms.map((r) => Object.assign({}, r)) : genRooms(1, 4) },
      { id: 'techpark', name: 'Tech Park Tower A', floors: 5, rooms: genRooms(3, 5) },
      { id: 'harbor', name: 'Harbor Point Plaza', floors: 3, rooms: genRooms(5, 3) }
    ];
    BUILDINGS.forEach((b) => b.rooms.forEach((r) => { r.type = TYPES[(Number(String(r.id).slice(-1)) - 1 + TYPES.length) % TYPES.length]; }));

    /* Plan geometry (1000 × 620 plan units, walls at 40..960 × 40..580). */
    const SLOTS = [
      { x: 40, y: 40, w: 270, h: 240 }, { x: 310, y: 40, w: 250, h: 240 }, { x: 560, y: 40, w: 260, h: 240 },
      { x: 40, y: 340, w: 320, h: 240 }, { x: 360, y: 340, w: 290, h: 240 }, { x: 650, y: 340, w: 310, h: 240 }
    ];
    const CORE = { x: 820, y: 40, w: 140, h: 240 };
    const DEVICE_META = {
      cctv: { label: 'CCTV Camera', color: '#38bdf8', glyph: '<circle cx="0" cy="0" r="3.2"/><path d="M-6 -4h9l3 -2v12l-3 -2h-9z" fill="none"/>' },
      fire: { label: 'Fire Extinguisher', color: '#f87171', glyph: '<path d="M-2.5 -5h5v11h-5z M-1 -8h2v3h-2z" />' },
      access: { label: 'Access Control', color: '#a3e635', glyph: '<rect x="-4" y="-1" width="8" height="7" rx="1.5"/><path d="M-2.5 -1v-2.5a2.5 2.5 0 0 1 5 0V-1" fill="none"/>' },
      wifi: { label: 'Wi-Fi Access Point', color: '#c084fc', glyph: '<path d="M-6 -1a8.5 8.5 0 0 1 12 0M-3.5 2a5 5 0 0 1 7 0" fill="none"/><circle cx="0" cy="5" r="1.4"/>' },
      sensor: { label: 'Temperature Sensor', color: '#fbbf24', glyph: '<path d="M-1.5 -6h3v8.5a3.5 3.5 0 1 1 -3 0z" fill="none"/>' }
    };
    function devicesFor(b, f) {
      const d = [
        { k: 'cctv', x: 70, y: 310, id: `CCTV-${f}-W` }, { k: 'cctv', x: 930, y: 310, id: `CCTV-${f}-E` },
        { k: 'fire', x: 800, y: 300, id: `FE-${f}-01` }, { k: 'fire', x: 330, y: 322, id: `FE-${f}-02` },
        { k: 'access', x: 890, y: 250, id: `AC-${f}-MAIN` },
        { k: 'wifi', x: 435, y: 160, id: `WIFI-${f}-N` }, { k: 'wifi', x: 505, y: 460, id: `WIFI-${f}-S` }
      ];
      if ((f + b.id.length) % 2) d.push({ k: 'sensor', x: 175, y: 460, id: `SENS-${f}-01` });
      if (f === 1) d.push({ k: 'sensor', x: 690, y: 160, id: `SENS-${f}-02` });
      const rooms = roomsOf(f);
      return d.map((x, i) => {
        const si = SLOTS.findIndex((s) => x.x >= s.x && x.x <= s.x + s.w && x.y >= s.y && x.y <= s.y + s.h);
        const inCore = x.x >= CORE.x && x.y <= CORE.y + CORE.h && x.y >= CORE.y;
        return Object.assign({}, x, {
          loc: si > -1 && rooms[si] ? `Room ${rooms[si].id}` : inCore ? 'Lift core' : 'Main corridor',
          status: (i + f + b.id.length) % 6 === 0 ? 'Maintenance' : 'Active',
          seen: ['2 min ago', '14 min ago', '1 hr ago', 'Today, 9:10 AM', 'Yesterday'][(i + f) % 5]
        });
      });
    }

    /* ---- State ----------------------------------------------------------- */
    const st = {
      b: BUILDINGS[0], tab: params.get('view') === '3d' ? '3d' : '2d',
      floor: Number(params.get('floor')) || 0,          /* 0 = whole building */
      occ: true, infra: false, sel: null, dev: null, hoverFloor: 0,
      svc: { water: true, drain: true, hvac: true, elec: true, fire: true }, svcSel: null, svcHover: null, floorPipes: false,
      cam: { yaw: -35, pitch: 16, zoom: 1, tx: 0, ty: 0 },
      v3: { rot: -32, tilt: 58, s: 1 }
    };
    const roomsOf = (f) => st.b.rooms.filter((r) => Number(r.floor) === Number(f)).sort((a, z) => String(a.id).localeCompare(String(z.id)));

    /* ---- Dropdowns --------------------------------------------------------- */
    const selB = $('#lm-building'), selF = $('#lm-floor');
    selB.innerHTML = BUILDINGS.map((b) => `<option value="${b.id}">${esc(b.name)}</option>`).join('');
    function fillFloors() {
      selF.innerHTML = '<option value="0">Whole building</option>' + Array.from({ length: st.b.floors }, (_, i) => `<option value="${i + 1}">Floor ${i + 1}</option>`).join('');
      if (st.floor > st.b.floors) st.floor = 0; selF.value = String(st.floor);
    }
    fillFloors();
    selB.addEventListener('change', () => { st.b = BUILDINGS.find((b) => b.id === selB.value) || BUILDINGS[0]; st.sel = null; st.dev = null; fillFloors(); goFloor(0); render3d(); });
    selF.addEventListener('change', () => goFloor(Number(selF.value)));

    /* ======================================================================
       2D turntable engine
       ====================================================================== */
    const view2 = $('#lm-view-2d'), svgHost = $('#lm-stage'), compass = $('#lm-compass');
    const BW = 460, BD = 270, FH = 40, FOCAL = 1700;
    const bH = () => st.b.floors * FH;
    /* plan (px, py) → world (x, y) : x east, y north */
    const pw = (px, py) => [(px - 40) / 2, (580 - py) / 2];
    let VW = 800, VH = 500, FIT = 1;

    function project(x, y, z) {
      const c = st.cam; const t = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180;
      const zc = st.floor ? 0 : bH() / 2;
      x -= BW / 2; y -= BD / 2; z -= zc;
      const xr = x * Math.cos(t) - y * Math.sin(t), yr = x * Math.sin(t) + y * Math.cos(t);
      const X = xr, Y = z * Math.cos(p) + yr * Math.sin(p), d = yr * Math.cos(p) - z * Math.sin(p);
      const k = FOCAL / (FOCAL + d); const S = FIT * c.zoom;
      return [VW / 2 + c.tx + X * k * S, VH / 2 + c.ty - Y * k * S, d, k * S];
    }
    const facing = (nx, ny, nz) => {
      const c = st.cam; const t = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180;
      const rx = nx * Math.cos(t) - ny * Math.sin(t), ry = nx * Math.sin(t) + ny * Math.cos(t);
      return ry * -Math.cos(p) + nz * Math.sin(p) > 0.0001 && !(rx === 0 && false);
    };
    const P = (pts) => pts.map((q) => `${R2(q[0])},${R2(q[1])}`).join(' ');
    const poly = (pts, cls, extra) => `<polygon points="${P(pts)}" class="${cls}" ${extra || ''}/>`;
    const line = (a, b, cls) => `<line x1="${R2(a[0])}" y1="${R2(a[1])}" x2="${R2(b[0])}" y2="${R2(b[1])}" class="${cls}"/>`;
    function ring(r, z, n) { const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; pts.push(project(BW / 2 + Math.cos(a) * r, BD / 2 + Math.sin(a) * r, z)); } return pts; }

    /* people character (billboard, stands on screen point) */
    const person = (sx, sy, h, cls) => `<g class="lm-person ${cls || ''}" transform="translate(${R2(sx)} ${R2(sy)}) scale(${R2(h / 30)})"><circle cx="0" cy="-24" r="5.2"/><path d="M-8 0v-9.5a8 8 0 0 1 16 0V0z"/></g>`;
    const deviceMark = (sx, sy, d, sc) => {
      const m = DEVICE_META[d.k]; const s = clamp(sc, .7, 1.6);
      return `<g class="lm-dev${st.dev === d.id ? ' is-sel' : ''}${d.status !== 'Active' ? ' is-warn' : ''}" data-dev="${esc(d.id)}" transform="translate(${R2(sx)} ${R2(sy)}) scale(${R2(s)})" style="--dc:${m.color}"><title>${m.label} · ${d.id} · ${d.loc}</title><circle r="13" class="lm-dev__halo"/><circle r="10" class="lm-dev__dot"/><g stroke="#0b2a66" fill="#0b2a66" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${m.glyph}</g></g>`;
    };
    const FILL = { occupied: 'rgba(147,197,253,.34)', available: 'rgba(134,239,172,.30)', maintenance: 'rgba(253,224,71,.32)', reserved: 'rgba(216,180,254,.32)', blocked: 'rgba(252,165,165,.32)' };
    const DOT = { occupied: '#60a5fa', available: '#4ade80', maintenance: '#fbbf24', reserved: '#c084fc', blocked: '#f87171' };

    /* Which room a facade window belongs to (window world point nudged inward). */
    function roomAtWorld(f, x, y, nx, ny) {
      const px = 40 + (x - nx * 6) * 2, py = 580 - (y - ny * 6) * 2;
      const i = SLOTS.findIndex((s) => px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h);
      return i > -1 ? roomsOf(f)[i] : null;
    }

    /* ---------- Other areas + building services (MEP) ---------- */
    const ZONES = [
      { k: 'wc', label: 'WASHROOM', x: 40, y: 280, w: 72, h: 60 },
      { k: 'pantry', label: 'PANTRY', x: 748, y: 280, w: 72, h: 60 },
      { k: 'lift', label: 'LIFT', x: 850, y: 70, w: 80, h: 70 },
      { k: 'shaft', label: 'MEP SHAFT', x: 930, y: 40, w: 30, h: 110 },
      { k: 'stairs', label: 'STAIRS', x: 820, y: 160, w: 140, h: 120 }
    ];
    const SVC = {
      water: { label: 'Water supply', short: 'Water', color: '#38bdf8', spec: '50 mm CPVC · 3.2 bar', id: 'W-R1', from: 'Municipal supply · sump 45 kL', last: '12 Sep 2026', next: '12 Dec 2026', status: 'Normal', task: null },
      drain: { label: 'Drainage', short: 'Drain', color: '#e2e8f0', spec: '110 mm uPVC · gravity', id: 'D-R1', from: 'To municipal sewer', last: '02 Aug 2026', next: '02 Nov 2026', status: 'Normal', task: null },
      hvac: { label: 'AC / HVAC ducts', short: 'AC', color: '#fb923c', spec: '600 × 300 GI duct · 2 × 11 TR AHU', id: 'H-R1', from: 'Rooftop AHU-1 / AHU-2', last: '20 Sep 2026', next: '20 Oct 2026', status: 'Filter due', task: 'MT-2041' },
      elec: { label: 'Electrical', short: 'Power', color: '#facc15', spec: '4C × 95 mm² riser · 415 V', id: 'E-R1', from: 'Utility feed · 500 kVA transformer', last: '05 Sep 2026', next: '05 Mar 2027', status: 'Normal', task: null },
      fire: { label: 'Fire sprinkler', short: 'Fire', color: '#f87171', spec: '80 mm MS · wet riser', id: 'F-R1', from: 'Fire tank 100 kL · jockey pump', last: '28 Aug 2026', next: '28 Nov 2026', status: 'Normal', task: null }
    };
    const RISER = { water: [938, 60], drain: [952, 64], hvac: [945, 96], elec: [938, 130], fire: [952, 130] };
    /* per-floor routes in plan coords, z relative to the floor base */
    function svcRoutes(key, f) {
      const rooms = roomsOf(f); const lines = [], fx = [];
      const cen = (s) => [s.x + s.w / 2, s.y + s.h / 2];
      if (key === 'water') {
        lines.push([[938, 60, 30], [938, 298, 30], [80, 298, 30]], [[80, 298, 30], [76, 312, 8]], [[785, 298, 30], [785, 312, 8]]);
        fx.push({ t: 'tap', p: [76, 312, 8], n: 'Washroom taps' }, { t: 'tap', p: [785, 312, 8], n: 'Pantry sink' });
      } else if (key === 'drain') {
        lines.push([[70, 328, 3], [952, 328, 3], [952, 64, 3]], [[790, 314, 3], [790, 328, 3]]);
        fx.push({ t: 'trap', p: [70, 328, 3], n: 'Floor trap · WC' }, { t: 'trap', p: [790, 314, 3], n: 'Floor trap · pantry' });
      } else if (key === 'hvac') {
        lines.push([[945, 96, 35], [945, 290, 35], [60, 290, 35]]);
        SLOTS.forEach((sl, i) => { if (!rooms[i]) return; const [cx, cy] = cen(sl); lines.push(sl.y < 300 ? [[cx, 290, 35], [cx, cy, 35]] : [[cx, 290, 35], [cx, cy, 35]]); fx.push({ t: 'diff', p: [cx, cy, 35], n: `Diffuser · Room ${rooms[i].id}` }); });
      } else if (key === 'elec') {
        lines.push([[938, 130, 27], [938, 318, 27], [60, 318, 27]]);
        SLOTS.forEach((sl, i) => { if (!rooms[i]) return; const dx = sl.x + sl.w / 2 + 34; lines.push([[dx, 318, 27], [dx, sl.y < 300 ? sl.y + sl.h - 30 : sl.y + 30, 27]]); fx.push({ t: 'point', p: [dx, sl.y < 300 ? sl.y + sl.h - 30 : sl.y + 30, 27], n: `Power point · Room ${rooms[i].id}` }); });
        fx.push({ t: 'db', p: [938, 130, 18], n: `Distribution board DB-${f}` });
      } else if (key === 'fire') {
        lines.push([[952, 130, 37], [952, 306, 37], [50, 306, 37]]);
        SLOTS.forEach((sl, i) => { if (!rooms[i]) return; const [cx, cy] = cen(sl); lines.push([[cx + 18, 306, 37], [cx + 18, cy, 37]], [[sl.x + sl.w * .28, cy, 37], [sl.x + sl.w * .72, cy, 37]]); fx.push({ t: 'head', p: [sl.x + sl.w * .28, cy, 37], n: 'Sprinkler head' }, { t: 'head', p: [sl.x + sl.w * .72, cy, 37], n: 'Sprinkler head' }); });
        fx.push({ t: 'hydrant', p: [880, 296, 10], n: `Hydrant · Floor ${f}` });
      }
      return { lines, fx };
    }
    const xrayK = () => (st.floor ? (st.floorPipes ? 1 : 0) : clamp((st.cam.zoom - 1.12) / 0.3, 0, 1));
    function svcLayer(key, f, base, q, opts) {
      const m = SVC[key]; if (!st.svc[key]) return '';
      const { lines, fx } = svcRoutes(key, f);
      const dim = (st.svcSel && st.svcSel !== key) || (st.svcHover && st.svcHover !== key && !st.svcSel);
      const hot = st.svcSel === key || st.svcHover === key;
      let h = `<g class="lm-svc lm-svc--${key}${dim ? ' is-dim' : ''}${hot ? ' is-hot' : ''}" data-svc="${key}" style="--sc:${m.color}">`;
      lines.forEach((pts) => {
        const pp = P(pts.map((p) => q(p[0], p[1], base + p[2])));
        h += `<polyline points="${pp}" class="lm-svc__hit"/><polyline points="${pp}" class="lm-svc__line"/><polyline points="${pp}" class="lm-svc__flow"/>`;
      });
      if (hot || (opts && opts.allFx)) fx.forEach((x) => {
        const c = q(x.p[0], x.p[1], base + x.p[2]); const r = clamp(c[3] * 5, 2.2, 6);
        h += x.t === 'diff' || x.t === 'db' ? `<rect x="${R2(c[0] - r)}" y="${R2(c[1] - r)}" width="${R2(r * 2)}" height="${R2(r * 2)}" class="lm-svc__fx"><title>${esc(x.n)}</title></rect>`
          : `<circle cx="${R2(c[0])}" cy="${R2(c[1])}" r="${R2(r)}" class="lm-svc__fx"><title>${esc(x.n)}</title></circle>`;
      });
      return h + '</g>';
    }
    function areaOutline(a, q, z, withLabel) {
      const c = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]];
      let h = `<polygon points="${P(c.map((p) => q(p[0], p[1], z)))}" class="lm-area lm-area--${a.k}"/>`;
      if (withLabel) { const m = q(a.x + a.w / 2, a.y + a.h / 2, z); h += `<text x="${R2(m[0])}" y="${R2(m[1] + 3)}" class="lm-area__lbl">${a.label}</text>`; }
      return h;
    }

    /* ---------- Building (exterior) ---------- */
    const FACES = [
      { o: [0, 0], u: [1, 0], L: BW, n: [0, -1], name: 'South' },
      { o: [BW, 0], u: [0, 1], L: BD, n: [1, 0], name: 'East' },
      { o: [BW, BD], u: [-1, 0], L: BW, n: [0, 1], name: 'North' },
      { o: [0, BD], u: [0, -1], L: BD, n: [-1, 0], name: 'West' }
    ];
    const fp = (F, s, z, out) => project(F.o[0] + F.u[0] * s + F.n[0] * (out || 0), F.o[1] + F.u[1] * s + F.n[1] * (out || 0), z);

    function drawGround(r, zc) {
      let h = '';
      const rg = ring(r, 0, 96);
      h += `<polyline points="${P(rg)}" class="lm-turn"/>`;
      h += `<polyline points="${P(ring(r + 26, 0, 96))}" class="lm-turn lm-turn--outer"/>`;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * Math.PI * 2; const big = i % 6 === 0;
        const p1 = project(BW / 2 + Math.cos(a) * r, BD / 2 + Math.sin(a) * r, 0), p2 = project(BW / 2 + Math.cos(a) * (r + (big ? 26 : 12)), BD / 2 + Math.sin(a) * (r + (big ? 26 : 12)), 0);
        h += line(p1, p2, 'lm-turn-tick');
      }
      [['E', 0], ['N', 90], ['W', 180], ['S', 270]].forEach(([t, deg]) => {
        const a = deg * Math.PI / 180; const q = project(BW / 2 + Math.cos(a) * (r + 46), BD / 2 + Math.sin(a) * (r + 46), 0);
        h += `<text x="${R2(q[0])}" y="${R2(q[1] + 4)}" class="lm-turn-lbl${t === 'N' ? ' is-n' : ''}">${t}</text>`;
      });
      return h;
    }

    function drawBuilding() {
      const N = st.b.floors, H = bH();
      let h = drawGround(330);
      /* shadow + construction lines on the ground */
      h += poly([project(0, 0, 0), project(BW, 0, 0), project(BW, BD, 0), project(0, BD, 0)], 'lm-shadow');
      [[[-70, 0], [BW + 70, 0]], [[-70, BD], [BW + 70, BD]], [[0, -70], [0, BD + 70]], [[BW, -70], [BW, BD + 70]]].forEach(([a, b]) => { h += line(project(a[0], a[1], 0), project(b[0], b[1], 0), 'lm-cons'); });

      const vis = FACES.filter((F) => facing(F.n[0], F.n[1], 0)).map((F) => ({ F, d: fp(F, F.L / 2, H / 2)[2] })).sort((a, z) => z.d - a.d);
      const hover = st.hoverFloor;
      const xk = xrayK();
      h += `<g class="lm-shell" style="opacity:${R2(1 - xk * 0.86)}">`;
      vis.forEach(({ F }) => {
        const nx = F.n[0], ny = F.n[1];
        h += poly([fp(F, 0, 0), fp(F, F.L, 0), fp(F, F.L, H + 10), fp(F, 0, H + 10)], 'lm-face');
        for (let f = 1; f <= N; f++) {
          const z0 = (f - 1) * FH;
          h += poly([fp(F, 0, z0), fp(F, F.L, z0), fp(F, F.L, z0 + FH), fp(F, 0, z0 + FH)], 'lm-band' + (hover === f ? ' is-hover' : ''), `data-floor="${f}"`);
          if (f > 1) h += line(fp(F, 0, z0), fp(F, F.L, z0), 'lm-slab');
          /* windows */
          const n = Math.floor(F.L / 44); const gap = F.L / n;
          const isEntry = F.name === 'South' && f === 1;
          for (let i = 0; i < n; i++) {
            const s0 = i * gap + (gap - 26) / 2, s1 = s0 + 26;
            if (isEntry && s1 > BW / 2 - 40 && s0 < BW / 2 + 40) continue;
            const zA = z0 + 11, zB = z0 + 31;
            const room = roomAtWorld(f, F.o[0] + F.u[0] * (s0 + 13), F.o[1] + F.u[1] * (s0 + 13), nx, ny);
            const tint = st.occ && room ? ` style="fill:${FILL[room.status]}"` : '';
            h += `<polygon points="${P([fp(F, s0, zA), fp(F, s1, zA), fp(F, s1, zB), fp(F, s0, zB)])}" class="lm-win3"${tint}/>`;
            h += line(fp(F, (s0 + s1) / 2, zA), fp(F, (s0 + s1) / 2, zB), 'lm-mull');
            if (st.occ && room && room.status === 'occupied' && i % 2 === 0) {
              const base = fp(F, s0 + 9, zA + 1); const top = fp(F, s0 + 9, zB - 3);
              h += person(base[0], base[1], Math.abs(base[1] - top[1]), 'is-mini');
            }
          }
          if (isEntry) {
            const a = BW / 2 - 34, b = BW / 2 + 34;
            h += poly([fp(F, a, 0), fp(F, b, 0), fp(F, b, 30), fp(F, a, 30)], 'lm-door3');
            h += line(fp(F, BW / 2, 0), fp(F, BW / 2, 30), 'lm-mull');
            h += poly([fp(F, a - 14, 33), fp(F, b + 14, 33), fp(F, b + 14, 33, 26), fp(F, a - 14, 33, 26)], 'lm-canopy');
          }
        }
        h += line(fp(F, 0, 6), fp(F, F.L, 6), 'lm-slab');
        h += `<polyline points="${P([fp(F, 0, 0), fp(F, F.L, 0), fp(F, F.L, H + 10), fp(F, 0, H + 10), fp(F, 0, 0)])}" class="lm-edge"/>`;
      });
      /* roof */
      if (facing(0, 0, 1)) {
        const z = H + 10; const rp = (x, y) => project(x, y, z);
        h += poly([rp(0, 0), rp(BW, 0), rp(BW, BD), rp(0, BD)], 'lm-roof');
        h += poly([rp(10, 10), rp(BW - 10, 10), rp(BW - 10, BD - 10), rp(10, BD - 10)], 'lm-parapet');
        /* lift overrun box + AC units */
        const box = (x0, y0, x1, y1, hz) => {
          let b = '';
          [[[x0, y0], [x1, y0], [0, -1]], [[x1, y0], [x1, y1], [1, 0]], [[x1, y1], [x0, y1], [0, 1]], [[x0, y1], [x0, y0], [-1, 0]]].forEach(([a, c, n]) => {
            if (facing(n[0], n[1], 0)) b += poly([project(a[0], a[1], z), project(c[0], c[1], z), project(c[0], c[1], z + hz), project(a[0], a[1], z + hz)], 'lm-face lm-face--sm');
          });
          b += poly([project(x0, y0, z + hz), project(x1, y0, z + hz), project(x1, y1, z + hz), project(x0, y1, z + hz)], 'lm-roof lm-roof--sm');
          return b;
        };
        h += box(392, 152, 452, 262, 26) + box(60, 40, 100, 70, 10) + box(130, 40, 170, 70, 10);
        const top = project(422, 207, z + 26), tagL = [top[0], top[1] - 34];
        h += line(top, tagL, 'lm-leader') + `<g class="lm-coretag" transform="translate(${R2(tagL[0])} ${R2(tagL[1] - 10)})"><rect x="-58" y="-11" width="116" height="22" rx="11"/><text y="4">LIFT + STAIRS</text></g>`;
      }
      h += '</g>';
      /* X-ray interior: slabs, rooms, other areas, services */
      if (xk > 0.02) {
        const ex = 0.55 * xk; const zx = (z) => z * (1 + ex) - (H * ex) / 2;
        const qb = (px, py, z) => { const w = pw(px, py); return project(w[0], w[1], zx(z)); };
        const pz = (x, y, z) => project(x, y, zx(z));
        h += `<g class="lm-xray" style="opacity:${R2(xk)}">`;
        /* all 12 box edges */
        const E = [[0, 0], [BW, 0], [BW, BD], [0, BD]];
        E.forEach((c, i) => { const n = E[(i + 1) % 4]; h += line(pz(c[0], c[1], 0), pz(n[0], n[1], 0), 'lm-xedge') + line(pz(c[0], c[1], H + 10), pz(n[0], n[1], H + 10), 'lm-xedge') + line(pz(c[0], c[1], 0), pz(c[0], c[1], H + 10), 'lm-xedge'); });
        for (let f = 1; f <= N; f++) {
          const b0 = (f - 1) * FH; const rooms = roomsOf(f); const hf = st.hoverFloor === f;
          h += poly([pz(0, 0, b0), pz(BW, 0, b0), pz(BW, BD, b0), pz(0, BD, b0)], 'lm-xslab' + (hf ? ' is-hover' : ''), `data-floor="${f}"`);
          if (xk > .55) { const fl = pz(0, 0, b0 + 2); h += `<text x="${R2(fl[0] - 8)}" y="${R2(fl[1] + 4)}" class="lm-xfloor">F${f}</text>`; }
          h += poly([qb(40, 280, b0), qb(960, 280, b0), qb(960, 340, b0), qb(40, 340, b0)], 'lm-xcorr');
          SLOTS.forEach((sl, i) => {
            const r = rooms[i]; if (!r) return;
            const c = [[sl.x, sl.y], [sl.x + sl.w, sl.y], [sl.x + sl.w, sl.y + sl.h], [sl.x, sl.y + sl.h]];
            h += `<polygon points="${P(c.map((p) => qb(p[0], p[1], b0)))}" class="lm-xroom" style="${st.occ ? `fill:${FILL[r.status]};fill-opacity:.45` : ''}"/>`;
            if (xk > .55) { const m = qb(sl.x + sl.w / 2, sl.y + sl.h / 2, b0 + 4); h += `<text x="${R2(m[0])}" y="${R2(m[1])}" class="lm-xroom__lbl">${esc(r.id)}</text>`; }
          });
          ZONES.forEach((a) => { h += areaOutline(a, qb, b0, xk > .55 && (f === N || hf)); });
          Object.keys(SVC).forEach((k) => { h += svcLayer(k, f, b0, qb); });
        }
        /* vertical risers through the shaft + outside feeds / roof plant */
        const feeds = { water: [[1070, 60, -8], 'Municipal supply'], drain: [[1070, 84, -14], 'To sewer'], elec: [[1070, 130, -4], 'Utility feed'], fire: [[1070, 152, -10], 'Fire tank · pump'] };
        Object.keys(SVC).forEach((k) => {
          if (!st.svc[k]) return; const m = SVC[k]; const [rx, ry] = RISER[k];
          const dim = (st.svcSel && st.svcSel !== k) || (st.svcHover && st.svcHover !== k && !st.svcSel);
          const pts = k === 'hvac' ? [[rx, ry, 0], [rx, ry, H + 18], [rx, 470, H + 18], [200, 470, H + 18]] : [feeds[k][0], [rx, ry, feeds[k][0][2]], [rx, ry, H - FH + 37]];
          const pp = P(pts.map((p) => qb(p[0], p[1], p[2])));
          h += `<g class="lm-svc lm-svc--${k} lm-svc--riser${dim ? ' is-dim' : ''}${st.svcSel === k || st.svcHover === k ? ' is-hot' : ''}" data-svc="${k}" style="--sc:${m.color}"><polyline points="${pp}" class="lm-svc__hit"/><polyline points="${pp}" class="lm-svc__line"/><polyline points="${pp}" class="lm-svc__flow"/></g>`;
          if (k !== 'hvac' && xk > .55) { const e = qb(...feeds[k][0]); h += `<g class="lm-feed" transform="translate(${R2(e[0])} ${R2(e[1])})" style="--sc:${m.color}"><circle r="4"/><text x="8" y="4">${feeds[k][1]}</text></g>`; }
        });
        h += '</g>';
      }
      /* sketch construction lines past the corners */
      [[0, 0], [BW, 0], [BW, BD], [0, BD]].forEach(([x, y]) => { h += line(project(x, y, -30), project(x, y, H + 70), 'lm-cons'); });
      /* floor labels beside the left-most corner of the building */
      const corners = [[0, 0], [BW, 0], [BW, BD], [0, BD]];
      const lc = corners.map((c) => ({ c, x: project(c[0], c[1], H / 2)[0] })).sort((m, n) => m.x - n.x)[0].c;
      for (let f = 1; f <= N; f++) {
        const q = project(lc[0], lc[1], (f - .5) * FH);
        const gapPx = Math.abs(project(lc[0], lc[1], f * FH)[1] - project(lc[0], lc[1], (f - 1) * FH)[1]);
        const occ = roomsOf(f).filter((r) => r.status === 'occupied').length;
        const devs = st.infra ? devicesFor(st.b, f).length : 0;
        if (gapPx < 30) { h += `<g class="lm-flabel lm-flabel--sm${hover === f ? ' is-hover' : ''}" data-floor="${f}" transform="translate(${R2(q[0] - 12)} ${R2(q[1])})"><rect x="-34" y="-9" width="32" height="18" rx="9"/><text x="-18" y="3.5">F${f}</text></g>`; continue; }
        const txt = `F${f}${st.occ ? ' · ' + occ + '/6' : ''}${devs ? ' · ' + devs + ' dev' : ''}`; const w = 16 + txt.length * 6.4;
        h += `<g class="lm-flabel${hover === f ? ' is-hover' : ''}" data-floor="${f}" transform="translate(${R2(q[0] - 16)} ${R2(q[1])})"><rect x="${R2(-w)}" y="-12" width="${R2(w)}" height="24" rx="12"/><text x="${R2(-w / 2)}" y="4">${txt}</text></g>`;
      }
      /* infra: CCTV + access markers on the facade */
      if (st.infra && st.cam.pitch < 62) {
        vis.forEach(({ F }) => {
          for (let f = 1; f <= N; f++) {
            const q = fp(F, F.L * .08, f * FH - 6, 2); h += deviceMark(q[0], q[1], { k: 'cctv', id: `CCTV-${f}-${F.name[0]}`, loc: `${F.name} facade · Floor ${f}`, status: 'Active' }, q[3] * 1.1);
          }
          if (F.name === 'South') { const q = fp(F, BW / 2 + 48, 20, 2); h += deviceMark(q[0], q[1], { k: 'access', id: 'AC-1-MAIN', loc: 'Main entrance', status: 'Active' }, q[3] * 1.1); }
        });
      }
      /* dimensions */
      const s0 = project(0, -40, 0), s1 = project(BW, -40, 0);
      h += line(s0, s1, 'lm-dimline') + `<text x="${R2((s0[0] + s1[0]) / 2)}" y="${R2((s0[1] + s1[1]) / 2 + 16)}" class="lm-dimtxt">46.0 m</text>`;
      const hb = project(BW + 40, 0, 0), ht = project(BW + 40, 0, H + 10);
      h += line(hb, ht, 'lm-dimline') + `<text x="${R2(hb[0] + 10)}" y="${R2((hb[1] + ht[1]) / 2)}" class="lm-dimtxt lm-dimtxt--l">${((H + 10) / 10).toFixed(1)} m</text>`;
      return h;
    }

    /* ---------- Floor top view ---------- */
    function drawFloor(f) {
      const WH = 22, EW = 34;
      let h = drawGround(290);
      const q = (px, py, z) => { const w = pw(px, py); return project(w[0], w[1], z || 0); };
      h += poly([project(-8, -8, 0), project(BW + 8, -8, 0), project(BW + 8, BD + 8, 0), project(-8, BD + 8, 0)], 'lm-plate');
      h += poly([q(40, 280), q(960, 280), q(960, 340), q(40, 340)], 'lm-corr3');
      const rooms = roomsOf(f);
      /* room floors + low wall wireframe */
      const lab = [];
      SLOTS.forEach((s, i) => {
        const r = rooms[i]; if (!r) return;
        const c = [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];
        const fill = st.occ ? ` style="fill:${FILL[r.status]}"` : '';
        h += `<polygon points="${P(c.map((p) => q(p[0], p[1], 0)))}" class="lm-room3${st.sel === r.id ? ' is-sel' : ''}" data-room="${esc(r.id)}"${fill}/>`;
        h += `<polygon points="${P(c.map((p) => q(p[0], p[1], WH)))}" class="lm-wall3"/>`;
        c.forEach((p) => { h += line(q(p[0], p[1], 0), q(p[0], p[1], WH), 'lm-wall3v'); });
        const cen = q(s.x + s.w / 2, s.y + s.h / 2, 0);
        lab.push({ r, s, cen });
      });
 /* entry door of each room (on its corridor wall) */
      SLOTS.forEach((sl, i) => {
        if (!rooms[i]) return;
        const north = sl.y < 300; const dx = sl.x + sl.w / 2 - 24, dy = north ? sl.y + sl.h : sl.y; const dir = north ? -1 : 1;
        h += `<line x1="${R2(q(dx, dy)[0])}" y1="${R2(q(dx, dy)[1])}" x2="${R2(q(dx + 48, dy)[0])}" y2="${R2(q(dx + 48, dy)[1])}" class="lm-door-gap"/>`;
        const arc = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI / 2; arc.push(q(dx + Math.cos(a) * 48, dy + dir * Math.sin(a) * 48, 0)); }
        h += `<polyline points="${P(arc)}" class="lm-door-swing"/>` + line(q(dx, dy, 0), q(dx, dy + dir * 48, 0), 'lm-door-leaf') + line(q(dx, dy + dir * 48, 0), q(dx, dy + dir * 48, 20), 'lm-door-leaf');
      });
      /* core */
      const cc = [[CORE.x, CORE.y], [CORE.x + CORE.w, CORE.y], [CORE.x + CORE.w, CORE.y + CORE.h], [CORE.x, CORE.y + CORE.h]];
      h += `<polygon points="${P(cc.map((p) => q(p[0], p[1], 0)))}" class="lm-core3"/>`;
      h += `<polygon points="${P(cc.map((p) => q(p[0], p[1], EW)))}" class="lm-wall3"/>`;
      h += line(q(CORE.x + 30, CORE.y + 30, 0), q(CORE.x + 110, CORE.y + 100, 0), 'lm-wall3v') + line(q(CORE.x + 110, CORE.y + 30, 0), q(CORE.x + 30, CORE.y + 100, 0), 'lm-wall3v');
      for (let k = 0; k < 6; k++) h += line(q(CORE.x + 12, 176 + k * 16, 0), q(CORE.x + CORE.w - 12, 176 + k * 16, 0), 'lm-stair3');
      h += poly([q(CORE.x + 30, CORE.y + 30), q(CORE.x + 110, CORE.y + 30), q(CORE.x + 110, CORE.y + 100), q(CORE.x + 30, CORE.y + 100)], 'lm-lift3');
      h += `<line x1="${R2(q(CORE.x + 20, 280)[0])}" y1="${R2(q(CORE.x + 20, 280)[1])}" x2="${R2(q(CORE.x + 70, 280)[0])}" y2="${R2(q(CORE.x + 70, 280)[1])}" class="lm-door-gap"/>`;
      const arw = [0, 1, 2].map((k) => q(CORE.x + 70, 250 - k * 30, 0)); h += `<polyline points="${P(arw)}" class="lm-stair-arrow"/>`;
      /* other areas (washroom, pantry, MEP shaft) */
      ZONES.filter((a) => a.k !== 'lift' && a.k !== 'stairs').forEach((a) => { h += areaOutline(a, q, 0, false); });
      /* building services on this floor */
      if (st.floorPipes) Object.keys(SVC).forEach((k) => { h += svcLayer(k, f, 0, q); });
      /* exterior wall (double) */
      const ext = [[40, 40], [960, 40], [960, 580], [40, 580]];
      h += `<polygon points="${P(ext.map((p) => q(p[0], p[1], 0)))}" class="lm-ext"/>`;
      h += `<polygon points="${P(ext.map((p) => q(p[0], p[1], EW)))}" class="lm-ext lm-ext--top"/>`;
      ext.forEach((p) => { h += line(q(p[0], p[1], 0), q(p[0], p[1], EW), 'lm-ext'); });
      /* labels, people, devices (billboards, sorted far → near) */
      const bill = [];
      lab.forEach(({ r, s, cen }) => {
        const selr = st.sel === r.id;
        const stTxt = r.status === 'occupied' ? `${LABEL[r.status]} · ${r.occupant}` : LABEL[r.status];
        const pillW = 22 + stTxt.length * 6.2;
        bill.push({ d: cen[2] - (selr ? 9999 : 0), html: `<g class="lm-rlabel${selr ? ' is-sel' : ''}" transform="translate(${R2(cen[0])} ${R2(cen[1])})"><text y="-2" class="lm-rlabel__id">ROOM ${esc(r.id)}</text><text y="13" class="lm-rlabel__sub">${esc(r.type)}</text>${selr ? `<g class="lm-rpill" transform="translate(0 30)" style="--c:${DOT[r.status]}"><rect x="${R2(-pillW / 2)}" y="-11" width="${R2(pillW)}" height="22" rx="11"/><circle cx="${R2(-pillW / 2 + 12)}" cy="0" r="4"/><text x="6" y="4">${esc(stTxt)}</text></g>` : ''}</g>` });
        if (st.occ && r.status === 'occupied' && !st.floorPipes) {
          const n = Number(String(r.area).replace(/\D/g, '')) > 1000 ? 3 : 2;
          for (let k = 0; k < n; k++) {
            const px = s.x + s.w * (0.25 + 0.25 * k), py = s.y + s.h * (k % 2 ? 0.74 : 0.8);
            const base = q(px, py, 0), top = q(px, py, 18);
            bill.push({ d: base[2], html: person(base[0], base[1], clamp(base[3] * 34, 16, 46)) });
          }
        }
      });
      [['WASHROOM', 76, 310], ['PANTRY', 784, 310], ['SHAFT', 945, 96]].forEach(([t, x, y]) => { const p2 = q(x, y, 0); bill.push({ d: p2[2] - 5000, html: `<g class="lm-coretag lm-coretag--area" transform="translate(${R2(p2[0])} ${R2(p2[1])})"><rect x="${-(t.length * 3.6 + 9)}" y="-9" width="${t.length * 7.2 + 18}" height="18" rx="9"/><text y="3.5">${t}</text></g>` }); });
      const liftP = q(CORE.x + 70, CORE.y + 65, 0), stairP = q(CORE.x + 70, 216, 0);
      bill.push({ d: liftP[2] - 5000, html: `<g class="lm-coretag" transform="translate(${R2(liftP[0])} ${R2(liftP[1])})"><rect x="-22" y="-10" width="44" height="20" rx="10"/><text y="4">LIFT</text></g>` });
      bill.push({ d: stairP[2] - 5000, html: `<g class="lm-coretag" transform="translate(${R2(stairP[0])} ${R2(stairP[1])})"><rect x="-30" y="-10" width="60" height="20" rx="10"/><text y="4">STAIRS</text></g>` });
      if (st.infra) devicesFor(st.b, f).forEach((d) => { const p = q(d.x, d.y, 14); bill.push({ d: p[2], html: deviceMark(p[0], p[1], d, p[3] * 1.3) }); });
      bill.sort((a, z) => z.d - a.d).forEach((b) => { h += b.html; });
      /* entry marker */
      const en = q(914, 600, 0); h += `<text x="${R2(en[0])}" y="${R2(en[1])}" class="lm-entry3">ENTRY</text>`;
      return h;
    }

    function computeFit() {
      VW = view2.clientWidth || 800; VH = view2.clientHeight || 500;
      const H = st.floor ? 34 : bH() + 10; const rad = st.floor ? 300 : 380;
      const needW = st.floor ? rad * 2 * 1.02 : (VW < 640 ? 540 : 740), needH = st.floor ? rad * 2 * Math.max(.5, Math.sin(st.cam.pitch * Math.PI / 180)) + 40 : H + rad * 2 * Math.sin(Math.max(12, st.cam.pitch) * Math.PI / 180) + 60;
      FIT = Math.min((VW - 40) / needW, (VH - 130) / needH);
    }
    let raf = 0;
    function draw2d() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const body = st.floor ? drawFloor(st.floor) : drawBuilding();
        svgHost.innerHTML = `<svg class="lm-svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
        compass.style.transform = `rotate(${-st.cam.yaw - 90}deg)`;
        syncControls(); renderInsideBtn();
      });
    }

    /* ---------- Floor switching ---------- */
    function goFloor(f) {
      st.floor = f; selF.value = String(f); st.sel = null; st.dev = null; st.hoverFloor = 0; showTip(0); view2.classList.remove('is-pointing');
      st.cam.pitch = f ? 58 : 16; st.cam.zoom = 1; st.cam.tx = 0; st.cam.ty = 0;
      computeFit(); draw2d(); renderSide(); render3d();
      $('#lm-crumbs2d').innerHTML = f
        ? `<button type="button" class="lm-chip" data-go="0"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg> Building</button><span class="lm-chip lm-chip--static">Floor ${f} · top view</span>`
        : `<span class="lm-chip lm-chip--static">${esc(st.b.name)} · ${st.b.floors} floors</span>`;
      $('#lm-hint').textContent = st.tab === '3d' ? hint3 : f ? hintFloor : hintBuilding;
      const u = new URL(location.href); if (f) u.searchParams.set('floor', f); else u.searchParams.delete('floor'); history.replaceState(null, '', u);
    }
    $('#lm-crumbs2d').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) goFloor(Number(b.dataset.go)); });
    const hintBuilding = 'Drag to spin 360° and tilt · zoom in to see inside (pipes, AC, power) · click a floor to open it';
    const hintFloor = 'Drag to spin and tilt the floor · scroll to zoom · click a room for details';
    const hint3 = 'Drag to orbit 360° and tilt · scroll to zoom · click a floor to open it';

    /* ======================================================================
       3D tab — WebGL building (js/layout-3d.js, loaded as a module)
       ====================================================================== */
    const view3 = $('#lm-view-3d');
    window.FacilioLayoutData = {
      getState: () => st, roomsOf, SLOTS, CORE, ZONES, SVC, RISER, svcRoutes,
      setSvc: (k) => { st.svc[k] = true; st.svcSel = k; renderSide(); if (L3()) L3().applyState(); }
    };
    const L3 = () => (window.FacilioLayout3D && window.FacilioLayout3D.ready ? window.FacilioLayout3D : null);
    let l3Mounted = false;
    function ensure3d() {
      const api = window.FacilioLayout3D; if (!api) return false;
      if (!l3Mounted) { l3Mounted = true; api.mount($('#lm-3d-host'), $('#lm-hot-layer')); api.onView = () => { if (st.tab === '3d') { syncControls(); renderInsideBtn(); } }; }
      return true;
    }
    window.addEventListener('lm3d-ready', () => { if (st.tab === '3d' && ensure3d()) window.FacilioLayout3D.activate(); });
    function render3d() { if (L3()) L3().update(); }
    function apply3d() { if (L3()) L3().applyState(); }

    /* ======================================================================
       Pointer, wheel, keyboard
       ====================================================================== */
    const pts = new Map(); let last = null, moved = false, pinch = null;
    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const v = e.currentTarget; try { v.setPointerCapture(e.pointerId); } catch (err) {}
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      last = { x: e.clientX, y: e.clientY }; moved = false; v.classList.add('is-dragging');
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) }; }
      stopSpin();
    }
    function onMove(e) {
      if (!pts.has(e.pointerId)) { if (st.tab === '2d' && e.pointerType === 'mouse' && (!st.floor || st.floorPipes)) hoverAt(e.clientX, e.clientY); return; }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); const ang = Math.atan2(b.y - a.y, b.x - a.x);
        zoomBy(d / pinch.d); spinBy((ang - pinch.ang) * 180 / Math.PI); pinch = { d, ang }; moved = true; return;
      }
      const dx = e.clientX - last.x, dy = e.clientY - last.y; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      last.x = e.clientX; last.y = e.clientY;
      if (st.tab === '3d') { st.v3.rot = (st.v3.rot + dx * 0.4) % 360; st.v3.tilt = clamp(st.v3.tilt - dy * 0.3, 15, 80); apply3d(); return; }
      if (e.shiftKey) { st.cam.tx += dx; st.cam.ty += dy; }
      else { st.cam.yaw = ((st.cam.yaw - dx * 0.45) % 360 + 360) % 360; st.cam.pitch = clamp(st.cam.pitch + dy * 0.35, st.floor ? 12 : 0, 89); }
      draw2d();
    }
    function onUp(e) {
      const v = e.currentTarget;
      pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) v.classList.remove('is-dragging');
      try { v.releasePointerCapture(e.pointerId); } catch (err) {}
      if (moved || e.type === 'pointercancel') return;
      const hit = document.elementFromPoint(e.clientX, e.clientY); if (!hit) return;
      if (st.tab === '3d') { const fl = hit.closest('[data-floor3]'); if (fl) { setTab('2d'); goFloor(Number(fl.dataset.floor3)); } return; }
      const dv = hit.closest('[data-dev]'); if (dv) { st.dev = st.dev === dv.dataset.dev ? null : dv.dataset.dev; draw2d(); renderSide(); return; }
      const sv = hit.closest('[data-svc]'); if (sv) { st.svcSel = st.svcSel === sv.dataset.svc ? null : sv.dataset.svc; draw2d(); renderSide(); return; }
      const fl = hit.closest('[data-floor]'); if (fl && !st.floor) { goFloor(Number(fl.dataset.floor)); return; }
      const rm = hit.closest('[data-room]'); if (rm && st.floor) { st.sel = st.sel === rm.dataset.room ? null : rm.dataset.room; draw2d(); renderSide(); }
    }
    function hoverAt(x, y) {
      const hit = document.elementFromPoint(x, y);
      const sv = hit && hit.closest && hit.closest('[data-svc]'); const sk = sv ? sv.dataset.svc : null;
      if (sk !== st.svcHover) { st.svcHover = sk; view2.classList.toggle('is-pointing', !!sk); draw2d(); if (sk) { tip.innerHTML = `<b style="color:${SVC[sk].color === '#e2e8f0' ? '#475569' : SVC[sk].color}">${SVC[sk].label}</b><span>${SVC[sk].spec}</span><em>Click for details</em>`; tip.hidden = false; } else tip.hidden = true; }
      if (sk) return;
      const fl = hit && hit.closest && hit.closest('[data-floor]');
      const f = fl ? Number(fl.dataset.floor) : 0;
      if (st.floor) return;
      if (f !== st.hoverFloor) { st.hoverFloor = f; view2.classList.toggle('is-pointing', !!f); draw2d(); showTip(f); }
    }
    const tip = $('#lm-tip');
    function showTip(f) {
      if (!f) { tip.hidden = true; return; }
      const rooms = roomsOf(f); const occ = rooms.filter((r) => r.status === 'occupied').length;
      tip.innerHTML = `<b>Floor ${f}</b><span>${occ} of ${rooms.length} rooms occupied</span><em>Click to open the top view</em>`; tip.hidden = false;
    }
    view2.addEventListener('pointerleave', () => { if (st.hoverFloor) { st.hoverFloor = 0; view2.classList.remove('is-pointing'); showTip(0); draw2d(); } });
    function zoomBy(k, cx, cy) {
      if (st.tab === '3d') { if (L3()) L3().zoomBy(k); return; }
      const c = st.cam; const nz = clamp(c.zoom * k, 0.45, 4.5); const kk = nz / c.zoom;
      if (cx !== undefined) { const r = view2.getBoundingClientRect(); const px = cx - r.left - VW / 2, py = cy - r.top - VH / 2; c.tx = px - kk * (px - c.tx); c.ty = py - kk * (py - c.ty); }
      c.zoom = nz; draw2d();
    }
    function spinBy(d) {
      if (st.tab === '3d') { if (L3()) L3().spinBy(d); }
      else { st.cam.yaw = ((st.cam.yaw + d) % 360 + 360) % 360; draw2d(); }
    }
    [view2].forEach((v) => {
      v.addEventListener('pointerdown', onDown); v.addEventListener('pointermove', onMove);
      v.addEventListener('pointerup', onUp); v.addEventListener('pointercancel', onUp);
      v.addEventListener('wheel', (e) => { e.preventDefault(); stopSpin(); zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
      v.tabIndex = 0;
      v.addEventListener('keydown', (e) => {
        const k = e.key; const map = { '+': () => zoomBy(1.2), '=': () => zoomBy(1.2), '-': () => zoomBy(0.83), ArrowLeft: () => spinBy(-10), ArrowRight: () => spinBy(10),
          ArrowUp: () => tiltBy(6), ArrowDown: () => tiltBy(-6), Escape: () => { if (st.floor) goFloor(0); } };
        if (map[k]) { e.preventDefault(); map[k](); }
      });
    });
    /* Inside view: animate the zoom past the X-ray threshold (building) or toggle services (floor) */
    let zoomAnim = 0;
    function animateZoom(to, pitchTo) {
      cancelAnimationFrame(zoomAnim); const from0 = st.cam.zoom, tx0 = st.cam.tx, ty0 = st.cam.ty, p0 = st.cam.pitch; const t0 = performance.now();
      const stepZ = (t) => { const k = Math.min(1, (t - t0) / 620); const e = 1 - Math.pow(1 - k, 3);
        st.cam.zoom = from0 + (to - from0) * e; st.cam.tx = tx0 * (1 - e); st.cam.ty = ty0 * (1 - e);
        if (pitchTo !== undefined) st.cam.pitch = p0 + (pitchTo - p0) * e; draw2d(); renderInsideBtn();
        if (k < 1) zoomAnim = requestAnimationFrame(stepZ); };
      zoomAnim = requestAnimationFrame(stepZ);
    }
    function toggleInside() {
      if (st.tab === '3d') { if (L3()) L3().toggleInside(); setTimeout(renderSide, 1150); return; }
      if (st.floor) { st.floorPipes = !st.floorPipes; animateZoom(st.floorPipes ? 1.35 : 1); renderSide(); return; }
      stopSpin(); const goIn = xrayK() < .5; animateZoom(goIn ? 1.45 : 1, goIn ? 32 : 16);
      setTimeout(renderSide, 560);
    }
    function renderInsideBtn() {
      const on = st.tab === '3d' && L3() ? L3().getView().inside : xrayK() >= .5; const b = $('#lm-show-inside'); if (!b) return;
      b.setAttribute('aria-pressed', String(on)); b.classList.toggle('is-on', on);
      $('[data-act="xray"]').setAttribute('aria-pressed', String(on));
      const c = $('#lm-xray-chip'); if (c) { const k = xrayK(); c.hidden = st.tab === '3d' ? !(L3() && L3().getView().k > .05) : (st.floor || st.cam.zoom < 1.15);
        if (st.tab === '3d') { const k3 = L3() ? L3().getView().k : 0; c.textContent = k3 >= .95 ? 'Inside view · rooms & services' : 'Keep zooming to go inside'; c.classList.toggle('is-in', k3 >= .95); return; } c.textContent = k >= 1 ? 'Inside view · services' : 'Keep zooming to see inside'; c.classList.toggle('is-in', k >= 1); }
    }
    function tiltBy(d) { if (st.tab === '3d') { if (L3()) L3().tiltBy(d); } else { st.cam.pitch = clamp(st.cam.pitch + d, st.floor ? 12 : 0, 89); draw2d(); } }

    /* ---- Controls ------------------------------------------------------------ */
    const yawIn = $('#lm-rot'), tiltIn = $('#lm-tilt');
    function syncControls() {
      const v3 = st.tab === '3d' && L3() ? L3().getView() : null;
      const yaw = v3 ? v3.yaw : ((st.cam.yaw % 360) + 360) % 360;
      yawIn.value = String(Math.round(yaw) % 360); $('#lm-rot-out').textContent = Math.round(yaw) % 360 + '°';
      const tilt = v3 ? v3.tilt : st.cam.pitch;
      tiltIn.value = String(Math.round(tilt)); $('#lm-tilt-out').textContent = Math.round(tilt) + '°';
      $('#lm-zoom-out').textContent = Math.round((v3 ? v3.zoom : st.cam.zoom) * 100) + '%';
    }
    yawIn.addEventListener('input', () => { stopSpin(); const a = Number(yawIn.value); if (st.tab === '2d') { st.cam.yaw = a; draw2d(); } else if (L3()) { const v = L3().getView(); L3().spinBy(a - v.yaw); } });
    tiltIn.addEventListener('input', () => { const a = Number(tiltIn.value); if (st.tab === '2d') { st.cam.pitch = clamp(a, st.floor ? 12 : 0, 89); draw2d(); } else if (L3()) { const v = L3().getView(); L3().tiltBy(a - v.tilt); } });
    let spinT = null;
    function stopSpin() { if (L3()) L3().autoSpin = false; if (spinT) { cancelAnimationFrame(spinT); spinT = null; $('#lm-spin').setAttribute('aria-pressed', 'false'); } }
    function spin() { spinBy(0.45); spinT = requestAnimationFrame(spin); }
    $('.lm-controls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
      if (a === 'spin' && st.tab === '3d') { const l = L3(); if (l) { l.autoSpin = !l.autoSpin; l.dirty = true; b.setAttribute('aria-pressed', String(l.autoSpin)); } return; }
      if (a === 'spin') { if (spinT) stopSpin(); else { b.setAttribute('aria-pressed', 'true'); spin(); } return; }
      if (a === 'xray') { toggleInside(); return; }
      stopSpin();
      if (a === 'zoomin') zoomBy(1.25); if (a === 'zoomout') zoomBy(0.8);
      if (a === 'rotl') spinBy(-15); if (a === 'rotr') spinBy(15);
      if (a === 'top') { if (st.tab === '2d') { st.cam.pitch = 89; st.cam.zoom = 1; st.cam.tx = 0; st.cam.ty = 0; computeFit(); draw2d(); } else if (L3()) L3().top(); }
      if (a === 'reset') { if (st.tab === '2d') { st.cam = { yaw: -35, pitch: st.floor ? 58 : 16, zoom: 1, tx: 0, ty: 0 }; computeFit(); draw2d(); } else if (L3()) L3().reset(); }
    });

    /* ---- Tabs ------------------------------------------------------------------ */
    function setTab(t) {
      st.tab = t; stopSpin();
      $$('[data-lm-tab]').forEach((b) => { const on = b.dataset.lmTab === t; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
      view2.hidden = t !== '2d'; view3.hidden = t !== '3d'; $('#lm-crumbs2d').hidden = t !== '2d';
      $('#lm-hint').textContent = t === '3d' ? hint3 : st.floor ? hintFloor : hintBuilding;
      if (t === '2d') { if (window.FacilioLayout3D) window.FacilioLayout3D.deactivate && window.FacilioLayout3D.deactivate(); computeFit(); draw2d(); }
      else if (ensure3d()) window.FacilioLayout3D.activate();
      $('#lm-hot-card').hidden = t !== '3d' || !(L3() && L3().hot);
      renderInsideBtn();
      const u = new URL(location.href); u.searchParams.set('view', t); history.replaceState(null, '', u);
    }
    $$('[data-lm-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.lmTab)));

    /* ---- Layers ------------------------------------------------------------------ */
    function syncLayers() {
      [['#lm-show-occ', st.occ], ['#lm-show-infra', st.infra]].forEach(([id, on]) => { $(id).setAttribute('aria-pressed', String(on)); $(id).classList.toggle('is-on', on); });
    }
    $('#lm-show-occ').addEventListener('click', () => { st.occ = !st.occ; syncLayers(); draw2d(); render3d(); renderSide(); });
    $('#lm-show-infra').addEventListener('click', () => { st.infra = !st.infra; if (!st.infra) st.dev = null; syncLayers(); draw2d(); renderSide(); apply3d(); });

    /* ---- Right panel -------------------------------------------------------------- */
    const arrow = '<svg class="icon" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6Z" fill="currentColor" stroke="none"/></svg>';
    function renderSide() {
      const f = st.floor;
      const rooms = f ? roomsOf(f) : st.b.rooms; const c = (s) => rooms.filter((r) => r.status === s).length;
      const devs = f ? devicesFor(st.b, f) : [].concat(...Array.from({ length: st.b.floors }, (_, i) => devicesFor(st.b, i + 1)));
      const occLegend = st.occ ? `<h4>Occupancy ${f ? `· Floor ${f}` : '· whole building'}</h4><ul>${Object.keys(LABEL).map((k) => `<li><i style="background:${DOT[k]}"></i>${LABEL[k]}<em>${c(k)}</em></li>`).join('')}
        <li class="lm-legend__person"><svg viewBox="-10 -32 20 34"><circle cx="0" cy="-24" r="5.2"/><path d="M-8 0v-9.5a8 8 0 0 1 16 0V0z"/></svg>People mark occupied rooms</li></ul>` : '';
      const infraLegend = st.infra ? `<h4>Infrastructure</h4><ul>${Object.keys(DEVICE_META).map((k) => { const n = devs.filter((d) => d.k === k).length; return n ? `<li><i style="background:${DEVICE_META[k].color}"></i>${DEVICE_META[k].label}<em>${n}</em></li>` : ''; }).join('')}</ul>` : '';
      $('#lm-legend').innerHTML = occLegend + infraLegend || '<p class="lm-legend__empty">Turn on a layer above to see occupancy or infrastructure on the map.</p>';

      /* detail card */
      let html = '';
      const r = f && rooms.find((x) => x.id === st.sel);
      if (r) {
        html = `<div class="lm-detail__head"><h3>Room ${esc(r.id)}</h3><span class="lm-status" style="--c:${DOT[r.status]}">${LABEL[r.status]}</span></div>
          <dl><div><dt>Floor</dt><dd>Floor ${r.floor}</dd></div><div><dt>Type</dt><dd>${esc(r.type)}</dd></div>
          <div><dt>Area</dt><dd>${esc(r.area)}</dd></div><div><dt>Occupant</dt><dd>${esc(r.occupant)}</dd></div></dl>
          <div class="lm-detail__actions"><a class="btn-action" href="buildings-room-detail.html?room=${esc(r.id)}">View room${arrow}</a>
          ${r.status === 'available' ? `<a class="btn-action" href="spaces-allocate.html?room=${esc(r.id)}">Allocate${arrow}</a>` : ''}</div>`;
      } else if (f) {
        html = `<div class="lm-detail__head"><h3>Floor ${f} rooms</h3><span class="lm-count">${c('occupied')}/${rooms.length} occupied</span></div>
          <ul class="lm-roomlist">${rooms.map((x) => `<li><button type="button" data-pick="${esc(x.id)}"><i style="background:${DOT[x.status]}"></i>Room ${esc(x.id)}<span>${x.status === 'occupied' ? esc(x.occupant) : LABEL[x.status]}</span></button></li>`).join('')}</ul>`;
      } else {
        html = `<div class="lm-detail__head"><h3>Floors</h3></div>
          <ul class="lm-floorlist">${Array.from({ length: st.b.floors }, (_, i) => st.b.floors - i).map((n) => { const rs = roomsOf(n); const o = rs.filter((x) => x.status === 'occupied').length; return `<li><button type="button" data-open-floor="${n}"><b>F${n}</b><span class="lm-floorlist__bar"><i style="width:${Math.round(o / rs.length * 100)}%"></i></span><em>${o}/${rs.length}</em></button></li>`; }).join('')}</ul>`;
      }
      $('#lm-detail').innerHTML = html;

      /* building services (inside view) */
      const inside = xrayK() >= .5;
      $('#lm-svc-list').innerHTML = Object.keys(SVC).map((k) => `<label class="lm-svc-row${st.svcSel === k ? ' is-sel' : ''}"><input type="checkbox" data-svc-toggle="${k}" ${st.svc[k] ? 'checked' : ''}/><i style="background:${SVC[k].color}"></i><span>${SVC[k].label}</span><button type="button" data-svc-pick="${k}" aria-label="Details for ${SVC[k].label}">Details</button></label>`).join('');
      $('#lm-svc-list').classList.toggle('is-muted', !inside);
      const sc = $('#lm-svc-card'); const sk = st.svcSel; sc.hidden = !sk;
      if (sk) {
        const m = SVC[sk]; const fl = f ? `Floor ${f}` : `All ${st.b.floors} floors`;
        sc.innerHTML = `<div class="lm-detail__head"><h3><i class="lm-svc-dot" style="background:${m.color}"></i>${m.label}</h3><button type="button" class="lm-x" data-svc-close aria-label="Close">×</button></div>
          <dl class="lm-svcdl"><div><dt>Line ID</dt><dd>${m.id}</dd></div><div><dt>Coverage</dt><dd>${fl}</dd></div>
          <div><dt>Specification</dt><dd>${m.spec}</dd></div><div><dt>Source</dt><dd>${m.from}</dd></div>
          <div><dt>Last serviced</dt><dd>${m.last}</dd></div><div><dt>Next due</dt><dd>${m.next}</dd></div>
          <div><dt>Status</dt><dd class="${m.status === 'Normal' ? 'is-ok' : 'is-warn'}">${m.status}</dd></div><div><dt>Riser</dt><dd>MEP shaft (next to lift)</dd></div></dl>
          <div class="lm-detail__actions">${m.task ? `<a class="btn-action" href="maintenance.html?task=${m.task}">Open task ${m.task}${arrow}</a>` : ''}<a class="btn-action" href="maintenance-create.html?asset=${encodeURIComponent(m.label)}">Raise request${arrow}</a></div>`;
      }

      /* infrastructure details */
      const card = $('#lm-infra');
      card.hidden = !st.infra;
      if (st.infra) {
        const list = f ? devs : devs.filter((d) => d.k !== 'wifi' && d.k !== 'sensor');
        const sel = devs.find((d) => d.id === st.dev);
        card.innerHTML = `<div class="lm-detail__head"><h3>Infrastructure ${f ? `· Floor ${f}` : ''}</h3><span class="lm-count">${devs.length} devices</span></div>
          ${sel ? `<div class="lm-devcard" style="--dc:${DEVICE_META[sel.k].color}"><b>${esc(sel.id)}</b><span>${DEVICE_META[sel.k].label}</span>
            <dl><div><dt>Location</dt><dd>${esc(sel.loc)}</dd></div><div><dt>Status</dt><dd class="${sel.status === 'Active' ? 'is-ok' : 'is-warn'}">${sel.status}</dd></div><div><dt>Last signal</dt><dd>${esc(sel.seen)}</dd></div></dl>
            <a class="btn-action" href="buildings-device-detail.html?device=${encodeURIComponent(sel.id)}">View device${arrow}</a></div>` : ''}
          <ul class="lm-devlist">${list.slice(0, f ? 20 : 14).map((d) => `<li><button type="button" data-pick-dev="${esc(d.id)}" data-dev-floor="${esc(d.id.split('-')[1])}" class="${st.dev === d.id ? 'is-sel' : ''}"><i style="background:${DEVICE_META[d.k].color}"></i><span class="lm-devlist__main"><b>${esc(d.id)}</b><small>${DEVICE_META[d.k].label} · ${esc(d.loc)}${f ? '' : ` · F${esc(d.id.split('-')[1])}`}</small></span><em class="${d.status === 'Active' ? 'is-ok' : 'is-warn'}">${d.status}</em></button></li>`).join('')}</ul>`;
      }
    }
    $('#lm-detail').addEventListener('click', (e) => {
      const p = e.target.closest('[data-pick]'); if (p) { st.sel = p.dataset.pick; draw2d(); renderSide(); return; }
      const o = e.target.closest('[data-open-floor]'); if (o) { if (st.tab !== '2d') setTab('2d'); goFloor(Number(o.dataset.openFloor)); }
    });
    $('#lm-svc-list').addEventListener('change', (e) => { const t = e.target.closest('[data-svc-toggle]'); if (!t) return; st.svc[t.dataset.svcToggle] = t.checked; if (!t.checked && st.svcSel === t.dataset.svcToggle) st.svcSel = null; draw2d(); renderSide(); apply3d(); });
    $('#lm-svc-list').addEventListener('click', (e) => { const b = e.target.closest('[data-svc-pick]'); if (!b) return; e.preventDefault(); st.svcSel = b.dataset.svcPick; st.svc[st.svcSel] = true; if (st.tab === '3d') { if (L3() && !L3().getView().inside) L3().toggleInside(); apply3d(); } else if (xrayK() < .5) toggleInside(); draw2d(); renderSide(); });
    $('#lm-svc-card').addEventListener('click', (e) => { if (e.target.closest('[data-svc-close]')) { st.svcSel = null; draw2d(); renderSide(); apply3d(); } });
    $('#lm-show-inside').addEventListener('click', toggleInside);
    $('#lm-infra').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick-dev]'); if (!b) return;
      const fl = Number(b.dataset.devFloor); if (!st.floor && fl) goFloor(fl);
      st.dev = b.dataset.pickDev; if (st.tab !== '2d') setTab('2d'); draw2d(); renderSide();
    });

    /* ---- Full-screen map (expand icon · Esc to exit) ------------------------------------ */
    const expBtn = $('#lm-expand');
    const EXP_I = '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
    const COL_I = '<svg viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
    function setFull(on) {
      app.classList.toggle('is-map-full', on); document.body.classList.toggle('lm-noscroll', on);
      expBtn.setAttribute('aria-pressed', String(on)); expBtn.innerHTML = on ? COL_I : EXP_I;
      expBtn.title = on ? 'Exit full screen (Esc)' : 'Expand map (Esc to exit)'; expBtn.setAttribute('aria-label', on ? 'Exit full-screen map' : 'Expand map to full screen');
      requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); computeFit(); draw2d(); });
    }
    expBtn.addEventListener('click', () => setFull(!app.classList.contains('is-map-full')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.classList.contains('is-map-full') && !document.querySelector('.modal-overlay.is-open')) setFull(false); });

    /* ---- Boot ------------------------------------------------------------------------ */
    syncLayers(); render3d();
    requestAnimationFrame(() => { setTab(st.tab); goFloor(st.floor); });
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { computeFit(); draw2d(); }, 120); });
  });
})();
