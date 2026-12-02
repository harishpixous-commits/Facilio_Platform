/* ==========================================================================
   FACILIO — Layout view · 3D tab (WebGL, three.js r160 bundled locally)
   A lit, shadowed building on a grass turntable (white render walls, stone
   plinth, dark standing-seam roof, glazed windows, entrance canopy, paved
   drive). Numbered hotspots fly the camera to key points.
   Smooth zoom: scrolling in eases the camera towards what you point at;
   past the facade the walls and roof fade away (Sketchfab-style cutaway)
   revealing each floor — rooms, doors, desks, lift, stairs, washroom,
   pantry — and the building services: water supply (with flow), drainage,
   AC ducts, power and fire lines, rooftop tank, AHU and the pump room.
   Data (rooms, routes, toggles) comes from window.FacilioLayoutData
   exposed by js/layout-map.js.
   ========================================================================== */
import * as THREE from './vendor/three.module.min.js';

const D = () => window.FacilioLayoutData;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- world constants (metres) ---------- */
const BWm = 46, BDm = 27, FHm = 4, PLINTH = 1.2;
const toX = (px) => (px - 40) / 20 - BWm / 2;
const toZ = (py) => (py - 40) / 20 - BDm / 2;
const floorY = (f) => PLINTH + (f - 1) * FHm;

/* ---------- procedural textures ---------- */
function canvasTex(w, h, draw, repeat, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const TEX = {};
function makeTextures() {
  TEX.grass = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5f9a34'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const x = rnd() * w, y = rnd() * h, l = 30 + rnd() * 25; g.fillStyle = `hsl(${88 + rnd() * 18},${45 + rnd() * 20}%,${l}%)`; g.fillRect(x, y, 1 + rnd() * 2, 2 + rnd() * 4); }
  }, [14, 14]);
  TEX.paving = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5b5f66'; g.fillRect(0, 0, w, h);
    const bw = 64, bh = 32;
    for (let y = 0; y < h; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < w; x += bw) { const v = 118 + Math.floor(rnd() * 26); g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.fillRect(x + 2, y + 2, bw - 4, bh - 4); }
  }, [1, 1]);
  TEX.stone = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, h);
    let y = 0; while (y < h) { const rh = 18 + rnd() * 16; let x = 0; while (x < w) { const rw = 26 + rnd() * 50; const v = 88 + Math.floor(rnd() * 50); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x + 2, y + 2, rw - 4, rh - 4); x += rw; } y += rh; }
  }, [10, 1]);
  TEX.render = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = 228 + Math.floor(rnd() * 22); g.fillStyle = `rgba(${v},${v},${v - 4},.5)`; g.fillRect(rnd() * w, rnd() * h, 1, 1); }
  }, [6, 2]);
  TEX.roof = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#3d4147'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = '#50555c'; g.fillRect(x, 0, 2, h); g.fillStyle = '#2c2f34'; g.fillRect(x + 2, 0, 1, h); }
  }, [1, 1]);
  TEX.flow = canvasTex(64, 8, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(w * .72, 0, w * .2, h); }, [1, 1], false);
  TEX.glass = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w * .6, h); gr.addColorStop(0, '#9db9d3'); gr.addColorStop(.45, '#5f7c98'); gr.addColorStop(.55, '#3e566e'); gr.addColorStop(1, '#2a3a4a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(0, h * .1); g.lineTo(w * .45, 0); g.lineTo(w * .7, 0); g.lineTo(0, h * .38); g.fill(); });
  TEX.floorWood = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cdbfa8'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = `rgba(120,95,60,${.08 + rnd() * .1})`; g.fillRect(0, y, w, 1); for (let i = 0; i < 3; i++) g.fillRect(rnd() * w, y, 1, 16); }
  }, [8, 5]);
}

/* ---------- materials ---------- */
const M = {};
function makeMaterials() {
  M.grass = new THREE.MeshStandardMaterial({ map: TEX.grass, roughness: 1 });
  M.base = new THREE.MeshStandardMaterial({ color: 0xf1ede6, roughness: .9 });
  M.paving = new THREE.MeshStandardMaterial({ map: TEX.paving, roughness: .9 });
  M.stone = new THREE.MeshStandardMaterial({ map: TEX.stone, roughness: .95 });
  M.wall = new THREE.MeshStandardMaterial({ map: TEX.render, roughness: .82, envMapIntensity: .5 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: .7 });
  M.roof = new THREE.MeshStandardMaterial({ map: TEX.roof, color: 0xffffff, roughness: .42, metalness: .6, envMapIntensity: 1.1, side: THREE.DoubleSide });
  M.fascia = new THREE.MeshStandardMaterial({ color: 0x2e3136, roughness: .5, metalness: .4 });
  M.frame = new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: .45, metalness: .5 });
  M.glass = new THREE.MeshStandardMaterial({ map: TEX.glass, color: 0xffffff, roughness: .05, metalness: .9, envMapIntensity: 1.4 });
  M.slab = new THREE.MeshStandardMaterial({ color: 0xd9d5cd, roughness: .9 });
  M.floorWood = new THREE.MeshStandardMaterial({ map: TEX.floorWood, roughness: .8 });
  M.corr = new THREE.MeshStandardMaterial({ color: 0xbfc3c9, roughness: .8 });
  M.part = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: .8 });
  M.door = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: .6 });
  M.desk = new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: .6 });
  M.chair = new THREE.MeshStandardMaterial({ color: 0x33415c, roughness: .7 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3 });
  M.liftGlass = new THREE.MeshStandardMaterial({ color: 0x9fc4e0, roughness: .1, metalness: .3, transparent: true, opacity: .45 });
  M.steel = new THREE.MeshStandardMaterial({ color: 0xa9b0b8, roughness: .35, metalness: .8 });
  M.tank = new THREE.MeshStandardMaterial({ color: 0x3d6fa8, roughness: .5, metalness: .2 });
  M.plant = new THREE.MeshStandardMaterial({ color: 0x8b939c, roughness: .6, metalness: .5 });
  M.shrub = new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 1 });
  M.skin = new THREE.MeshStandardMaterial({ color: 0xe0b48f, roughness: .7 });
  PEOPLE_MATS = [0x2f5d9e, 0x7a3e9d, 0x2e8a64].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: .7 }));
}
let PEOPLE_MATS = [];
let _firePump = null; const FIRE_PUMP = () => _firePump || (_firePump = new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: .5 }));
const statusMat = {};
function statusMaterial(st) {
  if (!statusMat[st]) statusMat[st] = new THREE.MeshBasicMaterial({ color: ({ occupied: 0x60a5fa, available: 0x4ade80, maintenance: 0xfbbf24, reserved: 0xc084fc, blocked: 0xf87171 })[st] || 0xffffff, transparent: true, opacity: .35, depthWrite: false });
  return statusMat[st];
}

/* ---------- geometry helpers ---------- */
function box(w, h, d, mat, x, y, z, parent, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  if (!opts || opts.shadow !== false) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m); return m;
}
/* hip roof with a flat deck: base rect (w×d) at y0, deck inset by `ins`, rise `rh` */
function hipRoof(w, d, ins, rh) {
  const hw = w / 2, hd = d / 2, iw = hw - ins, id = hd - ins;
  const v = [
    [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd],
    [-iw, rh, -id], [iw, rh, -id], [iw, rh, id], [-iw, rh, id]
  ];
  const faces = [[3, 2, 6, 7], [2, 1, 5, 6], [1, 0, 4, 5], [0, 3, 7, 4], [7, 6, 5, 4]];
  const pos = [], uv = [];
  faces.forEach((f, fi) => {
    const q = f.map((i) => v[i]);
    const len = fi === 4 ? 1 : Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2]);
    const uvs = fi === 4 ? [[0, 0], [iw / 4, 0], [iw / 4, id / 4], [0, id / 4]] : [[0, 0], [len / 3, 0], [len / 3 - ins / 3, 1], [ins / 3, 1]];
    [[0, 1, 2], [0, 2, 3]].forEach((t) => t.forEach((k) => { pos.push(...q[k]); uv.push(...uvs[k]); }));
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}
function tubeAlong(points, radius, mat, parent) {
  const path = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const len = path.getLength();
  const g = new THREE.TubeGeometry(path, Math.max(8, (points.length - 1) * 10), radius, 10, false);
  const m = new THREE.Mesh(g, mat); parent.add(m);
  points.forEach((p, i) => { if (i > 0 && i < points.length - 1) { const j = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.25, 12, 8), mat); j.position.copy(p); parent.add(j); } });
  return { mesh: m, len };
}

/* merge many small geometries into one (fewer draw calls) */
function mergeGeoms(items) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  items.forEach(({ geo, matrix, uScale }) => {
    const g = geo.clone(); if (matrix) g.applyMatrix4(matrix);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U ? U.getX(i) * (uScale || 1) : 0, U ? U.getY(i) : 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < P.count; i++) idx.push(i + off);
    off += P.count; g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx); return out;
}
class Batch {
  constructor() { this.map = new Map(); }
  add(geo, mat, matrix, uScale) { if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push({ geo, matrix, uScale }); }
  box(w, h, d, mat, x, y, z, rotY) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY || 0), new THREE.Vector3(1, 1, 1)); this.add(new THREE.BoxGeometry(w, h, d), mat, m); }
  flush(parent, opts) { const out = []; this.map.forEach((items, mat) => { const mesh = new THREE.Mesh(mergeGeoms(items), mat); if (opts && opts.receive) mesh.receiveShadow = true; parent.add(mesh); out.push(mesh); }); this.map.clear(); return out; }
}

/* ======================================================================= */
class Layout3D {
  constructor() {
    this.ready = false; this.active = false; this.k = 0; this.cut = 0; this.anim = null;
    this.cam = { az: -0.62, el: 0.36, r: 92, tx: 0, ty: 8, tz: 0 };
    this.goal = { ...this.cam }; this.vel = { az: 0, el: 0 };
    this.autoSpin = false; this.hot = null; this.lastBuild = '';
  }

  mount(host, hotLayer) {
    this.host = host; this.hotLayer = hotLayer;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { host.innerHTML = '<p class="lm-3d-fallback">3D needs WebGL, which this browser has turned off. The 2D blueprint view still works.</p>'; return false; }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    host.appendChild(r.domElement); r.domElement.classList.add('lm-3d-canvas');
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xdfe2e6, 150, 320);
    this.camera = new THREE.PerspectiveCamera(38, 1, .1, 1000);
    makeTextures(); makeMaterials();
    this.environment();
    this.lights();
    this.buildGround();
    this.raycaster = new THREE.Raycaster();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => { this.resize(); this.dirty = true; });
    this.ready = true; this.clock = new THREE.Clock();
    const loop = () => { requestAnimationFrame(loop); this.tick(); };
    loop();
    return true;
  }

  environment() {
    /* soft studio sky for reflections (glass, metal roof, steel) */
    const env = new THREE.Scene();
    const sky = canvasTex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fc3ea'); gr.addColorStop(.48, '#eef3f8'); gr.addColorStop(.52, '#c9c6bd'); gr.addColorStop(1, '#6f6a5c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide })));
    const lamp = new THREE.MeshBasicMaterial({ color: 0xffffff }); lamp.color.multiplyScalar(6);
    [[-20, 30, 20, 14, 2, 8], [25, 22, -18, 10, 2, 10]].forEach(([x, y, z, a, b, c]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), lamp); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); });
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(env, .04).texture; pm.dispose();
  }

  lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xeef3fb, 0x7c7a70, .45));
    const sun = new THREE.DirectionalLight(0xfff4e2, 2.6);
    sun.position.set(-60, 90, 55); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 10; c.far = 260;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; s.add(sun); this.sun = sun;
    const fill = new THREE.DirectionalLight(0xdce8ff, .55); fill.position.set(70, 40, -60); s.add(fill);
  }

  buildGround() {
    const g = new THREE.Group(); this.scene.add(g);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(52, 52, 1.6, 96), [M.base, M.grass, M.base]);
    disc.position.y = -0.8; disc.receiveShadow = true; g.add(disc);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(52.6, 52.9, 1.2, 96, 1, true), M.base); rim.position.y = -1.1; g.add(rim);
    /* paved ring path + drive to the entrance */
    const ringG = new THREE.RingGeometry(34, 38.5, 120, 1, Math.PI * .62, Math.PI * 1.55);
    const ringT = TEX.paving.clone(); ringT.repeat.set(24, 1); ringT.needsUpdate = true;
    const ring = new THREE.Mesh(ringG, new THREE.MeshStandardMaterial({ map: ringT, roughness: .9 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; ring.receiveShadow = true; g.add(ring);
    const driveT = TEX.paving.clone(); driveT.repeat.set(5, 3); driveT.needsUpdate = true;
    const drive = new THREE.Mesh(new THREE.PlaneGeometry(12, 23), new THREE.MeshStandardMaterial({ map: driveT, roughness: .9 }));
    drive.rotation.x = -Math.PI / 2; drive.position.set(4, 0.03, 25.5); drive.receiveShadow = true; g.add(drive);
    const aproT = TEX.paving.clone(); aproT.repeat.set(10, 2); aproT.needsUpdate = true;
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(52, 5.5), new THREE.MeshStandardMaterial({ map: aproT, roughness: .9 }));
    apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.025, 16.5); apron.receiveShadow = true; g.add(apron);
    const isl = new THREE.Mesh(new THREE.CircleGeometry(4, 48), M.grass); isl.rotation.x = -Math.PI / 2; isl.position.set(-30, 0.04, 22); g.add(isl);
    /* shrubs along the plinth */
    for (let i = 0; i < 16; i++) { const x = -21 + i * 2.8; if (Math.abs(x - 4) < 6) continue; const s = new THREE.Mesh(new THREE.SphereGeometry(.9 + rnd() * .3, 12, 10), M.shrub); s.scale.y = .75; s.position.set(x, .6, 14.9); s.castShadow = true; g.add(s); }
    /* trees */
    [[-40, -18], [40, -20], [-44, 8], [42, 14], [-18, -34], [20, -35]].forEach(([x, z]) => {
      const t = new THREE.Group(); const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.3, .45, 3.4, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 1 })); trunk.position.y = 1.7; trunk.castShadow = true; t.add(trunk);
      [[0, 4.6, 0, 2.6], [.9, 5.6, .4, 1.9], [-.8, 5.4, -.5, 1.8], [0, 6.6, 0, 1.5]].forEach(([a, b, c, rr]) => { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), new THREE.MeshStandardMaterial({ color: 0x4f8a33, roughness: 1, flatShading: true })); f.position.set(a, b, c); f.castShadow = true; t.add(f); });
      t.position.set(x, 0, z); g.add(t);
    });
    this.ground = disc;
  }

  /* ---------------- building ---------------- */
  build() {
    const data = D(); if (!data) return;
    const s = data.getState(); const key = s.b.id + ':' + s.b.floors;
    if (this.lastBuild === key) return; this.lastBuild = key;
    if (this.bld) { this.scene.remove(this.bld); this.bld.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const N = s.b.floors, H = N * FHm;
    this.N = N; this.H = H;
    const bld = new THREE.Group(); this.bld = bld; this.scene.add(bld);
    this.ext = []; this.extMats = []; this.inner = []; this.pipes = {}; this.flowMats = []; this.roomTints = []; this.people = []; this.devs = [];

    /* plinth */
    const plinth = box(BWm + .6, PLINTH, BDm + .6, M.stone, 0, PLINTH / 2, 0, bld);
    this.plinthMesh = plinth;

    for (let f = 1; f <= N; f++) {
      const y0 = floorY(f);
      /* exterior shell per floor (own material so each floor can fade) */
      const shell = new THREE.Group(); bld.add(shell); this.ext[f] = shell;
      const wm = M.wall.clone(); const fm = M.frame.clone(); const gm = M.glass.clone(); const tm = M.trim.clone();
      [wm, fm, gm, tm].forEach((m) => { m.transparent = true; });
      this.extMats[f] = [wm, fm, gm, tm];
      const t = .3;
      box(BWm, FHm, t, wm, 0, y0 + FHm / 2, BDm / 2 - t / 2, shell);
      box(BWm, FHm, t, wm, 0, y0 + FHm / 2, -BDm / 2 + t / 2, shell);
      box(t, FHm, BDm, wm, BWm / 2 - t / 2, y0 + FHm / 2, 0, shell);
      box(t, FHm, BDm, wm, -BWm / 2 + t / 2, y0 + FHm / 2, 0, shell);
      box(BWm + .5, .32, BDm + .5, tm, 0, y0 + FHm - .16, 0, shell); /* cornice band */
      /* windows (instanced per floor) */
      const wins = [];
      const perFace = (len, axis, sign) => { const n = Math.floor(len / 3.6); const gap = len / n; for (let i = 0; i < n; i++) { const u = -len / 2 + gap * (i + .5); if (f === 1 && axis === 'x' && sign > 0 && Math.abs(u - 4) < 5.5) continue; wins.push({ axis, sign, u }); } };
      perFace(BWm, 'x', 1); perFace(BWm, 'x', -1); perFace(BDm, 'z', 1); perFace(BDm, 'z', -1);
      const frameG = new THREE.BoxGeometry(1.9, 2.3, .16), glassG = new THREE.BoxGeometry(1.62, 2.02, .06), sillG = new THREE.BoxGeometry(2.2, .12, .34), mulG = new THREE.BoxGeometry(.08, 2.02, .1);
      const iF = new THREE.InstancedMesh(frameG, fm, wins.length), iG = new THREE.InstancedMesh(glassG, gm, wins.length), iS = new THREE.InstancedMesh(sillG, tm, wins.length), iM = new THREE.InstancedMesh(mulG, fm, wins.length);
      const o = new THREE.Object3D();
      wins.forEach((w, i) => {
        const wy = y0 + 1.85;
        if (w.axis === 'x') { o.position.set(w.u, wy, w.sign * (BDm / 2 + .02)); o.rotation.set(0, 0, 0); }
        else { o.position.set(w.sign * (BWm / 2 + .02), wy, w.u); o.rotation.set(0, Math.PI / 2, 0); }
        o.updateMatrix(); iF.setMatrixAt(i, o.matrix);
        const o2 = o.clone(); o2.translateZ(w.axis === 'x' ? w.sign * .06 : w.sign * .06); o2.updateMatrix(); iG.setMatrixAt(i, o2.matrix);
        const o3 = o.clone(); o3.position.y = y0 + .62; o3.updateMatrix(); iS.setMatrixAt(i, o3.matrix);
        const o4 = o2.clone(); o4.translateZ(w.sign * .05); o4.updateMatrix(); iM.setMatrixAt(i, o4.matrix);
      });
      [iF, iG, iS, iM].forEach((m) => { m.castShadow = true; m.receiveShadow = true; shell.add(m); });

      /* interior */
      this.inner[f] = this.buildFloorInterior(f, y0, s);
      bld.add(this.inner[f]);
    }
    /* entrance: canopy, columns, glass doors, steps */
    const ent = new THREE.Group(); bld.add(ent); this.entrance = ent;
    box(12, .35, 5.2, M.fascia, 4, floorY(1) + 3.55, BDm / 2 + 2.5, ent);
    const cRoof = new THREE.Mesh(hipRoof(12.6, 5.8, 1.6, .9), M.roof); cRoof.position.set(4, floorY(1) + 3.72, BDm / 2 + 2.5); cRoof.castShadow = true; ent.add(cRoof);
    [-1.6, 9.6].forEach((x) => box(.45, 3.5, .45, M.trim, x, floorY(1) + 1.75, BDm / 2 + 4.6, ent));
    box(7.2, 3, .1, M.glass, 4, floorY(1) + 1.5, BDm / 2 + .08, ent);
    box(.12, 3, .16, M.frame, 4, floorY(1) + 1.5, BDm / 2 + .12, ent);
    for (let i = 0; i < 3; i++) box(10 - i * .6, .4, 1.2, M.stone, 4, .2 + i * .4, BDm / 2 + 5.8 - i * 1.1, ent);
    /* glass railing terrace */
    const rail = new THREE.MeshStandardMaterial({ color: 0x9ab3c9, roughness: .05, metalness: .2, transparent: true, opacity: .35 });
    box(12, 1, .05, rail, 4, floorY(1) + .5, BDm / 2 + 5.1, ent, { shadow: false });
    box(12, .06, .08, M.frame, 4, floorY(1) + 1.02, BDm / 2 + 5.1, ent);

    /* roof */
    const roof = new THREE.Group(); bld.add(roof); this.roof = roof;
    const rm = M.roof.clone(); rm.transparent = true; this.roofMat = rm; const fam = M.fascia.clone(); fam.transparent = true; this.fasciaMat = fam;
    const rg = new THREE.Mesh(hipRoof(BWm + 2.6, BDm + 2.6, 6.5, 4.2), rm); rg.position.y = PLINTH + H; rg.castShadow = true; rg.receiveShadow = true; roof.add(rg);
    box(BWm + 2.7, .45, BDm + 2.7, fam, 0, PLINTH + H - .1, 0, roof);
    /* rooftop plant on the flat deck: water tank + AHU */
    const deckY = PLINTH + H + 4.2;
    const plant = new THREE.Group(); bld.add(plant); this.plant = plant;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3, 32), M.tank); tank.position.set(12, deckY + 1.5, -3.5); tank.castShadow = true; plant.add(tank);
    const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .2, 32), M.steel); tankLid.position.set(12, deckY + 3.05, -3.5); plant.add(tankLid);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(4.4, .4, 4.4), M.steel); stand.position.set(12, deckY - .1, -3.5); plant.add(stand);
    box(5, 2.2, 3, M.plant, -8, deckY + 1.1, -3, plant); box(5, 2.2, 3, M.plant, -2, deckY + 1.1, -3, plant);
    [-8, -2].forEach((x) => { const fan = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .15, 24), M.frame); fan.position.set(x, deckY + 2.25, -3); plant.add(fan); });
    this.roofPlant = { tank, deckY };

    /* services (pipes) */
    this.buildServices(s);
    /* hotspots */
    this.buildHotspots();
    this.applyState();
  }

  buildFloorInterior(f, y0, s) {
    const data = D(); const g = new THREE.Group(); g.visible = false;
    const rooms = data.roomsOf(f); const B = new Batch(); const tintB = new Batch(); const pplB = new Batch();
    B.box(BWm - .6, .3, BDm - .6, M.slab, 0, y0 - .15, 0);
    const plane = (w, d, x, y, z) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), new THREE.Vector3(1, 1, 1)); return m; };
    data.SLOTS.forEach((sl, i) => {
      const r = rooms[i]; if (!r) return;
      const w = sl.w / 20, d = sl.h / 20, cx = toX(sl.x + sl.w / 2), cz = toZ(sl.y + sl.h / 2);
      const wood = new THREE.PlaneGeometry(w - .2, d - .2); const uvA = wood.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setXY(k, uvA.getX(k) * w / 6, uvA.getY(k) * d / 6);
      B.add(wood, M.floorWood, plane(w, d, cx, y0 + .01, cz));
      tintB.add(new THREE.PlaneGeometry(w - .3, d - .3), statusMaterial(r.status), plane(w, d, cx, y0 + .03, cz));
      if (r.type === 'Meeting Room') { B.box(w * .55, .75, 1.6, M.desk, cx, y0 + .38, cz); for (let k = 0; k < 6; k++) B.box(.55, .9, .55, M.chair, cx - w * .22 + k * w * .09, y0 + .45, cz + (k % 2 ? 1.2 : -1.2)); }
      else if (r.type === 'Storage') { for (let k = 0; k < 3; k++) B.box(w * .7, 2.2, .6, M.steel, cx, y0 + 1.1, cz - d * .3 + k * d * .3); }
      else for (let k = 0; k < 4; k++) { const dx = cx - w * .25 + (k % 2) * w * .5, dz = cz - d * .18 + Math.floor(k / 2) * d * .36; B.box(2.2, .75, 1, M.desk, dx, y0 + .38, dz); B.box(.55, .9, .55, M.chair, dx, y0 + .45, dz + .95); }
      if (r.status === 'occupied') for (let k = 0; k < 3; k++) {
        const px = cx - w * .3 + k * w * .3, pz = cz + d * .3 - (k % 2) * d * .15;
        pplB.add(new THREE.CapsuleGeometry(.28, .9, 4, 10), PEOPLE_MATS[k], new THREE.Matrix4().makeTranslation(px, y0 + .75, pz));
        pplB.add(new THREE.SphereGeometry(.22, 14, 10), M.skin, new THREE.Matrix4().makeTranslation(px, y0 + 1.55, pz));
      }
    });
    const cor = new THREE.PlaneGeometry(46, 3); B.add(cor, M.corr, plane(46, 3, 0, y0 + .015, toZ(310)));
    const seen = new Set(); const HH = 3.4, T = .14;
    const wall = (x1, z1, x2, z2) => { const k = [x1, z1, x2, z2].map((v) => v.toFixed(2)).join(','); if (seen.has(k)) return; seen.add(k); const len = Math.hypot(x2 - x1, z2 - z1); B.box(len, HH, T, M.part, (x1 + x2) / 2, y0 + HH / 2, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1)); };
    data.SLOTS.forEach((sl) => {
      const x0 = sl.x, x1 = sl.x + sl.w, yA = sl.y, yB = sl.y + sl.h;
      if (yA > 45) wall(toX(x0), toZ(yA), toX(x1), toZ(yA));
      if (yB < 575) wall(toX(x0), toZ(yB), toX(x1), toZ(yB));
      if (x0 > 45) wall(toX(x0), toZ(yA), toX(x0), toZ(yB));
      if (x1 < 955) wall(toX(x1), toZ(yA), toX(x1), toZ(yB));
      const north = sl.y < 300; const dx = toX(sl.x + sl.w / 2); const dz = toZ(north ? yB : yA) + (north ? .09 : -.09);
      B.box(1.2, 2.3, .06, M.door, dx, y0 + 1.15, dz);
    });
    const C = data.CORE;
    wall(toX(C.x), toZ(C.y + C.h), toX(C.x + C.w), toZ(C.y + C.h)); wall(toX(C.x), toZ(C.y), toX(C.x), toZ(C.y + C.h));
    const lx = toX(C.x + 70), lz = toZ(C.y + 65);
    B.box(3.6, FHm - .1, 3.2, M.liftGlass, lx, y0 + FHm / 2, lz);
    B.box(3.2, .12, 2.8, M.steel, lx, y0 + .1, lz);
    for (let k = 0; k < 10; k++) B.box(5.8, .2 + k * .36, .5, M.part, toX(C.x + 70), y0 + (.2 + k * .36) / 2, toZ(C.y + 130) + k * .5);
    [[76, 312], [100, 312]].forEach(([px, py]) => B.box(.8, .9, .6, M.white, toX(px), y0 + .45, toZ(py)));
    B.box(3, 1, .7, M.desk, toX(784), y0 + .5, toZ(318));
    B.flush(g, { receive: true });
    tintB.flush(g).forEach((m) => this.roomTints.push(m));
    pplB.flush(g).forEach((m) => this.people.push(m));
    return g;
  }

  buildServices(s) {
    const data = D(); const N = this.N;
    const COL = { water: 0x1c7ef2, drain: 0x9aa4b2, hvac: 0xf28c28, elec: 0xf5c518, fire: 0xe5484d };
    const RAD = { water: .13, drain: .13, hvac: .24, elec: .06, fire: .09 };
    Object.keys(data.SVC).forEach((key) => {
      const grp = new THREE.Group(); grp.visible = false; this.bld.add(grp); this.pipes[key] = grp;
      const mat = new THREE.MeshStandardMaterial({ color: COL[key], roughness: .35, metalness: .45, emissive: COL[key], emissiveIntensity: .25 });
      const flowT = TEX.flow.clone(); flowT.needsUpdate = true; flowT.repeat.set(1, 1);
      const flowM = new THREE.MeshBasicMaterial({ color: 0xffffff, map: flowT, transparent: true, opacity: key === 'water' ? .95 : .3, depthWrite: false });
      this.flowMats.push({ m: flowM, speed: key === 'drain' ? -1 : 1 });
      let B = new Batch(); const withFlow = key === 'water' || key === 'hvac' || key === 'drain';
      const flushTo = (floor) => { const sub = new THREE.Group(); sub.userData.floor = floor; B.flush(sub); grp.add(sub); B = new Batch(); };
      const addLine = (pts) => {
        const v = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
        const path = new THREE.CurvePath(); for (let i = 0; i < v.length - 1; i++) path.add(new THREE.LineCurve3(v[i], v[i + 1]));
        const len = path.getLength(); const tube = new THREE.TubeGeometry(path, Math.max(8, (v.length - 1) * 8), RAD[key], 8, false);
        B.add(tube, mat);
        if (withFlow) B.add(new THREE.TubeGeometry(path, Math.max(8, (v.length - 1) * 8), RAD[key] * 1.03, 8, false), flowM, null, len / (key === 'water' ? .9 : 1.4));
        v.forEach((q, i) => { if (i > 0 && i < v.length - 1) B.add(new THREE.SphereGeometry(RAD[key] * 1.25, 10, 8), mat, new THREE.Matrix4().makeTranslation(q.x, q.y, q.z)); });
      };
      for (let f = 1; f <= N; f++) {
        const y0 = floorY(f); const { lines, fx } = data.svcRoutes(key, f);
        lines.forEach((pts) => addLine(pts.map((p) => [toX(p[0]), y0 + p[2] / 10, toZ(p[1])])));
        fx.forEach((x) => { const geo = x.t === 'diff' || x.t === 'db' ? new THREE.BoxGeometry(.5, .12, .5) : new THREE.SphereGeometry(RAD[key] * 2, 10, 8); B.add(geo, mat, new THREE.Matrix4().makeTranslation(toX(x.p[0]), y0 + x.p[2] / 10, toZ(x.p[1]))); });
        flushTo(f);
      }
      const [rx, rz] = data.RISER[key]; const X = toX(rx), Z = toZ(rz); const top = floorY(N) + 3.7;
      if (key === 'water') {
        addLine([[31, .5, Z], [X, .5, Z], [X, top, Z], [X, top + 1.2, Z], [12, top + 4.8, -3.5]]);
        B.box(4, 1.4, 3, M.tank, 33, .7, Z);
        B.add(new THREE.CylinderGeometry(.5, .5, 1.2, 16), M.steel, new THREE.Matrix4().compose(new THREE.Vector3(30.4, .9, Z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), new THREE.Vector3(1, 1, 1)));
      } else if (key === 'drain') addLine([[X, top - 3, Z], [X, .4, Z], [31, .2, Z + 1.2]]);
      else if (key === 'hvac') addLine([[X, floorY(1) + 3.5, Z], [X, top + 1.4, Z], [-2, top + 5.6, -3]]);
      else if (key === 'elec') { addLine([[31, .4, Z], [X, .4, Z], [X, top, Z]]); B.box(1.6, 2, 1.2, M.plant, 32, 1, Z); }
      else if (key === 'fire') { addLine([[31, .5, Z], [X, .5, Z], [X, top, Z]]); B.add(new THREE.CylinderGeometry(.6, .6, 1.4, 16), FIRE_PUMP(), new THREE.Matrix4().compose(new THREE.Vector3(31.5, .9, Z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), new THREE.Vector3(1, 1, 1))); }
      flushTo(0);
      this.svcMat = this.svcMat || {}; this.svcMat[key] = mat;
    });
  }

  buildHotspots() {
    const N = this.N, top = PLINTH + N * FHm;
    const data = D(); const riserZ = toZ(data.RISER.water[1]);
    this.hots = [
      { n: 1, title: 'Main entrance', sub: 'Glass lobby doors · access control', pos: [4, floorY(1) + 2, BDm / 2 + 4], view: { az: -0.18, el: .22, r: 60 }, stats: [['Access', 'AC-1-MAIN · Active'], ['Visitors today', '46'], ['CCTV', '2 cameras']] },
      { n: 2, title: 'Reception & lobby', sub: 'Ground floor · 24×7 front desk', pos: [toX(470), floorY(1) + 1.2, toZ(460)], view: { az: -0.3, el: .55, r: 30 }, inside: true, stats: [['Floor', 'Floor 1'], ['Staff', '2 on duty'], ['Occupancy', 'Open']] },
      { n: 3, title: 'Electrical room · DB-1', sub: 'Main LT panel next to the MEP shaft', pos: [toX(938), floorY(1) + 1.5, toZ(130)], view: { az: -1.0, el: .45, r: 28 }, inside: true, stats: [['Supply', '500 kVA transformer'], ['Load', '312 kW (62%)'], ['Last check', '05 Sep 2026']] },
      { n: 4, title: 'Rooftop water tank', sub: 'Overhead tank · gravity feed to all floors', pos: [12, top + 7.8, -3.5], view: { az: -0.8, el: .7, r: 34 }, svc: 'water', stats: [['Capacity', '45 kL'], ['Level', '78% full'], ['Last cleaned', '12 Sep 2026']] },
      { n: 5, title: 'Rooftop AHU', sub: 'AHU-1 / AHU-2 · 2 × 11 TR', pos: [-5, top + 7.2, -3], view: { az: -0.4, el: .72, r: 36 }, svc: 'hvac', stats: [['Supply air', '14 °C'], ['Filter', 'Due in 6 days'], ['Task', 'MT-2041']] },
      { n: 6, title: 'MEP riser shaft', sub: 'Water, drain, power, fire and AC risers', pos: [toX(945), PLINTH + N * FHm * .55, riserZ], view: { az: -1.15, el: .3, r: 34 }, inside: true, stats: [['Risers', '5 services'], ['Access', 'Every floor'], ['Inspected', '28 Aug 2026']] },
      { n: 7, title: 'Pump room & sump', sub: 'Water sump, booster and fire pumps', pos: [32, 2.4, riserZ], view: { az: -1.35, el: .28, r: 30 }, svc: 'water', stats: [['Sump', '45 kL · 81%'], ['Booster', '2 × 7.5 HP · Auto'], ['Fire pump', 'Standby · OK']] }
    ];
    this.hotLayer.innerHTML = this.hots.map((h) => `<button type="button" class="lm-hot" data-hot="${h.n}" aria-label="${h.n}. ${h.title}"><span>${h.n}</span><em>${h.title}</em></button>`).join('');
    this.hotLayer.onclick = (e) => { const b = e.target.closest('[data-hot]'); if (b) this.focusHot(Number(b.dataset.hot)); };
  }

  focusHot(n) {
    const h = this.hots.find((x) => x.n === n); if (!h) return;
    this.hot = n; this.autoSpin = false;
    this.flyTo({ tx: h.pos[0], ty: h.pos[1], tz: h.pos[2], az: h.view.az, el: h.view.el, r: h.view.r });
    if (h.svc && D().setSvc) D().setSvc(h.svc);
    this.renderHotCard(h); this.updateHotButtons(); this.dirty = true;
  }
  renderHotCard(h) {
    const card = document.getElementById('lm-hot-card'); if (!card) return;
    if (!h) { card.hidden = true; return; }
    card.hidden = false;
    card.innerHTML = `<div class="lm-detail__head"><h3><span class="lm-hot-num">${h.n}</span>${h.title}</h3><button type="button" class="lm-x" data-hot-close aria-label="Close">×</button></div>
      <p class="lm-hot-sub">${h.sub}</p>
      <dl class="lm-svcdl">${h.stats.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <div class="lm-hot-nav"><button type="button" class="lm-btn-sm" data-hot-step="-1">‹ Prev</button><span>${h.n} / ${this.hots.length}</span><button type="button" class="lm-btn-sm" data-hot-step="1">Next ›</button></div>`;
    card.onclick = (e) => {
      if (e.target.closest('[data-hot-close]')) { this.hot = null; card.hidden = true; this.updateHotButtons(); this.reset(); return; }
      const st = e.target.closest('[data-hot-step]'); if (st) { const n = ((this.hot - 1 + Number(st.dataset.hotStep) + this.hots.length) % this.hots.length) + 1; this.focusHot(n); }
    };
  }
  updateHotButtons() { this.hotLayer.querySelectorAll('[data-hot]').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.hot) === this.hot)); }

  /* ---------------- camera ---------------- */
  flyTo(g) { this.anim = { from: { ...this.cam }, to: { ...this.cam, ...g }, t0: performance.now(), dur: 1100 }; this.goal = { ...this.goal, ...g }; }
  reset() { this.flyTo({ az: -0.62, el: .36, r: 92, tx: 0, ty: 8, tz: 0 }); }
  spinBy(deg) { this.goal.az += deg * Math.PI / 180; this.dirty = true; }
  tiltBy(deg) { this.goal.el = clamp(this.goal.el + deg * Math.PI / 180, .04, 1.5); this.dirty = true; }
  zoomBy(k) { this.goal.r = clamp(this.goal.r / k, 11, 170); this.dirty = true; }
  top() { this.flyTo({ el: 1.45, r: Math.max(this.goal.r, 80) }); }
  toggleInside() {
    if (this.k > .5) this.flyTo({ r: 92, el: .36, tx: 0, ty: 8, tz: 0 });
    else this.flyTo({ r: 34, el: .82, tx: 0, ty: PLINTH + this.H * .55, tz: 0 });
  }
  getView() { return { yaw: ((this.cam.az * 180 / Math.PI) % 360 + 360) % 360, tilt: this.cam.el * 180 / Math.PI, zoom: 92 / this.cam.r, inside: this.k > .5, k: this.k }; }

  bindInput() {
    const el = this.host; let drag = null; const pts = new Map(); let pinch = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.lm-hot')) return;
      el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2, moved: false }; this.autoSpin = false; this.anim = null; el.classList.add('is-dragging');
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoomBy(d / pinch); pinch = d; return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      if (drag.pan) {
        const s = this.cam.r * .0016; const az = this.cam.az;
        this.goal.tx -= (Math.cos(az) * dx) * s; this.goal.tz += (Math.sin(az) * dx) * s; this.goal.ty = clamp(this.goal.ty + dy * s, 0, 40);
      } else { this.vel.az = -dx * .0055; this.vel.el = dy * .004; this.goal.az += this.vel.az; this.goal.el = clamp(this.goal.el + this.vel.el, .04, 1.5); }
      this.dirty = true;
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (!pts.size) { el.classList.remove('is-dragging'); drag = null; } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => {
      e.preventDefault(); this.anim = null; this.autoSpin = false;
      const k = Math.exp(-clamp(e.deltaY, -240, 240) * .0009);
      const nr = clamp(this.goal.r / k, 11, 170);
      /* zoom towards what's under the cursor (Sketchfab-like) */
      if (k > 1 && this.bld) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(ndc, this.camera);
        const hit = this.raycaster.intersectObjects([this.bld, this.ground], true).find((h) => h.object.visible && (!h.object.material || h.object.material.opacity === undefined || h.object.material.opacity > .2));
        if (hit) { const t = clamp(1 - nr / this.goal.r, 0, .35) * 1.4; this.goal.tx = lerp(this.goal.tx, hit.point.x, t); this.goal.ty = lerp(this.goal.ty, clamp(hit.point.y, 1, this.H + 4), t); this.goal.tz = lerp(this.goal.tz, hit.point.z, t); }
      } else if (k < 1) { const t = .12; this.goal.tx = lerp(this.goal.tx, 0, t); this.goal.ty = lerp(this.goal.ty, 8, t); this.goal.tz = lerp(this.goal.tz, 0, t); }
      this.goal.r = nr; this.dirty = true;
    }, { passive: false });
  }

  resize() {
    if (!this.renderer) return; const w = this.host.clientWidth || 800, h = this.host.clientHeight || 500;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  /* ---------------- state (floor cut, layers) ---------------- */
  applyState() {
    const data = D(); if (!data || !this.bld) return; const s = data.getState();
    const prevCut = this.cut; this.cut = s.floor || 0;
    if (this.active && prevCut !== this.cut) {
      if (this.cut) this.flyTo({ tx: 0, ty: floorY(this.cut) + 1.5, tz: 0, r: 62, el: .78 });
      else this.flyTo({ az: this.goal.az, el: .36, r: 92, tx: 0, ty: 8, tz: 0 });
    }
    this.roomTints.forEach((t) => { t.visible = s.occ; }); this.people.forEach((p) => { p.visible = s.occ; });
    this.svcOn = s.svc; this.svcSel = s.svcSel;
    this.dirty = true;
  }
  updateVisibility() {
    if (!this.bld) return;
    const r = this.cam.r; const kZoom = clamp((58 - r) / 24, 0, 1);
    const cut = this.cut; const k = cut ? 1 : kZoom; this.k = k;
    for (let f = 1; f <= this.N; f++) {
      const above = cut && f > cut; const cur = cut && f === cut;
      this.ext[f].visible = !above;
      const op = cur ? .12 : 1 - k * .9;
      this.extMats[f].forEach((m) => { m.opacity = op; m.depthWrite = op > .98; });
      this.inner[f].visible = !above && k > .02;
    }
    this.roof.visible = !cut && k < .98; this.roofMat.opacity = 1 - k; this.fasciaMat.opacity = 1 - k; this.roofMat.depthWrite = k < .02;
    this.roof.position.y = k * 6; this.plant.visible = !cut;
    this.entrance.visible = !cut || cut >= 1;
    const pipesOn = k > .2;
    Object.keys(this.pipes).forEach((key) => {
      const g = this.pipes[key]; g.visible = pipesOn && this.svcOn && this.svcOn[key];
      const dim = this.svcSel && this.svcSel !== key; const m = this.svcMat && this.svcMat[key];
      if (m) { m.emissiveIntensity = this.svcSel === key ? .75 : .25; m.transparent = !!dim; m.opacity = dim ? .15 : 1; m.depthWrite = !dim; }
      g.children.forEach((sub) => { const fl = sub.userData.floor; sub.visible = !cut || (fl ? fl <= cut : true); });
    });
    this.hotLayer.classList.toggle('is-inside', k > .5);
    const sig = [cut, k > .02, k > .98, ...Object.keys(this.pipes).map((x) => this.pipes[x].visible)].join('|');
    if (sig !== this.visSig) { this.visSig = sig; this.renderer.shadowMap.needsUpdate = true; }
  }

  tick() {
    if (!this.ready || !this.active) return;
    const now = performance.now(); const dt = Math.min(.05, this.clock.getDelta());
    const c = this.cam, g = this.goal;
    if (this.anim) {
      const a = this.anim; const t = clamp((now - a.t0) / a.dur, 0, 1); const e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      Object.keys(a.to).forEach((k) => { c[k] = lerp(a.from[k], a.to[k], e); });
      Object.assign(g, c); if (t >= 1) this.anim = null; this.dirty = true;
    } else {
      if (this.autoSpin) { g.az += dt * .25; this.dirty = true; }
      const d = 1 - Math.pow(.001, dt);
      ['az', 'el', 'r', 'tx', 'ty', 'tz'].forEach((k) => { const v = lerp(c[k], g[k], d); if (Math.abs(v - c[k]) > 1e-5) this.dirty = true; c[k] = v; });
    }
    const animFlow = this.k > .2;
    const camMoving = this.dirty;
    if (animFlow && !this.pauseFlow && now - (this.lastFlow || 0) > 40) { this.lastFlow = now; this.flowMats.forEach((f) => { f.m.map.offset.x -= .04 * f.speed; }); this.dirty = true; }
    if (!this.dirty) return; this.dirty = false;
    const cosE = Math.cos(c.el);
    this.camera.position.set(c.tx + c.r * cosE * Math.sin(c.az), c.ty + c.r * Math.sin(c.el), c.tz + c.r * cosE * Math.cos(c.az));
    this.camera.lookAt(c.tx, c.ty, c.tz);
    this.updateVisibility();
    this.renderer.render(this.scene, this.camera);
    if (camMoving || !this.hotPlaced) { this.placeHotspots(); this.hotPlaced = true; }
    if (this.onView) this.onView(this.getView());
  }

  placeHotspots() {
    if (!this.hots) return; const w = this.host.clientWidth, h = this.host.clientHeight; const v = new THREE.Vector3();
    const occl = [this.plinthMesh, this.roof, ...this.ext.filter(Boolean)]; const camPos = this.camera.position;
    this.hotLayer.querySelectorAll('[data-hot]').forEach((b) => {
      const hs = this.hots.find((x) => x.n === Number(b.dataset.hot)); v.set(...hs.pos).project(this.camera);
      let hidden = v.z > 1 || (hs.inside && this.k < .4) || (!hs.inside && !hs.svc && this.k > .7) || (this.cut && hs.pos[1] > floorY(this.cut) + FHm + 1 && !hs.svc);
      if (!hidden && this.k < .5 && !hs.inside) {
        const p = new THREE.Vector3(...hs.pos); const dir = p.clone().sub(camPos); const dist = dir.length(); dir.normalize();
        this.raycaster.set(camPos, dir); this.raycaster.far = dist - 1.2;
        const hit = this.raycaster.intersectObjects(occl, true).find((x) => x.object.visible);
        this.raycaster.far = Infinity; if (hit) hidden = true;
      }
      b.style.transform = `translate(${(v.x * .5 + .5) * w}px, ${(-v.y * .5 + .5) * h}px)`;
      b.classList.toggle('is-hidden', hidden);
    });
  }

  activate() { this.active = true; this.build(); this.resize(); this.applyState(); this.renderer.shadowMap.needsUpdate = true; this.dirty = true; }
  deactivate() { this.active = false; }
  update() { if (!this.ready) return; this.build(); this.applyState(); }
}

const api = new Layout3D();
window.FacilioLayout3D = api;
window.dispatchEvent(new Event('lm3d-ready'));
