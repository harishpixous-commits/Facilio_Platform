/* ==========================================================================
   EnterProse — 0.01 · Authentication — Login (login.html)
   Mock authentication: real-time field validation, credential checks with
   attempt limits, Scan via Mobile (animated QR that expires/refreshes) and
   the Pass key (PIN) step. Nothing is sent anywhere — the demo account and
   PIN below are the only ones that sign in.
   ========================================================================== */

(function () {
  const ACCOUNTS = {
    'kumar.admin@enterprose.in': { password: 'Admin@123', name: 'Kumar' },
    'kumar': { password: 'Admin@123', name: 'Kumar' }
  };
  const DEMO_PIN = '1245';
  const MAX_TRIES = 3;
  const LOCK_SECONDS = 30;
  const QR_SECONDS = 60;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------- views */
  let current = 'login';
  function show(view) {
    current = view;
    $$('.lg-view').forEach((v) => v.classList.toggle('is-active', v.dataset.view === view));
    if (view === 'scan') startScan(); else stopScan();
    const focusEl = { login: '#lg-user', pass: '#lg-pin', scan: '#lg-simulate' }[view];
    setTimeout(() => { const el = $(focusEl); if (el) el.focus(); }, 60);
  }
  function shake(el) {
    el.classList.remove('lg-shake'); void el.offsetWidth; el.classList.add('lg-shake');
  }

  /* ------------------------------------------------- field helpers */
  function setField(fieldEl, msg, valid) {
    fieldEl.classList.toggle('is-error', !!msg);
    fieldEl.classList.toggle('is-valid', !msg && !!valid);
    const span = fieldEl.querySelector('.lg-msg--error span');
    if (span) span.textContent = msg || '';
    const input = fieldEl.querySelector('input');
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function eyeToggle(btn, input, label) {
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', String(show));
      btn.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + label);
      btn.querySelector('use').setAttribute('href', show ? '#l-eye-off' : '#l-eye');
      input.focus();
    });
  }

  /* ============================================ View 1 · username / password */
  const userIn = $('#lg-user'), passIn = $('#lg-pass');
  const fUser = $('#lg-f-user'), fPass = $('#lg-f-pass');
  const submit = $('#lg-submit');
  const alertBox = $('#lg-form-alert');
  const touched = { user: false, pass: false };
  let tries = MAX_TRIES, lockUntil = 0, lockTimer = null;

  function userError(v) {
    v = v.trim();
    if (!v) return 'Enter your username or email.';
    if (/\s/.test(v)) return 'Usernames can’t contain spaces.';
    if (v.includes('@')) {
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) return 'Enter a valid email address, like name@company.com.';
    } else if (v.length < 3) return 'Username must be at least 3 characters.';
    return '';
  }
  function passError(v) {
    if (!v) return 'Enter your password.';
    if (v.length < 6) return `Password must be at least 6 characters (${6 - v.length} more).`;
    return '';
  }
  function validateUser(force) {
    const msg = userError(userIn.value);
    if (touched.user || force) setField(fUser, msg, true);
    return !msg;
  }
  function validatePass(force) {
    const msg = passError(passIn.value);
    if (touched.pass || force) setField(fPass, msg, false);
    return !msg;
  }
  function hideAlert() { alertBox.classList.remove('is-on'); }
  function showAlert(kind, html) {
    alertBox.className = 'lg-alert lg-alert--' + kind + ' is-on';
    $('#lg-form-alert-text').innerHTML = html;
  }

  userIn.addEventListener('input', () => { validateUser(); hideAlert(); });
  userIn.addEventListener('blur', () => { if (userIn.value) touched.user = true; validateUser(); });
  passIn.addEventListener('input', () => { validatePass(); if (!isLocked()) hideAlert(); });
  passIn.addEventListener('blur', () => { if (passIn.value) touched.pass = true; validatePass(); });
  const caps = (e) => { if (e.getModifierState) $('#lg-caps').classList.toggle('is-on', e.getModifierState('CapsLock')); };
  passIn.addEventListener('keydown', caps);
  passIn.addEventListener('keyup', caps);
  passIn.addEventListener('blur', () => $('#lg-caps').classList.remove('is-on'));
  eyeToggle($('#lg-pass-eye'), passIn, 'password');

  function isLocked() { return Date.now() < lockUntil; }
  function startLock() {
    lockUntil = Date.now() + LOCK_SECONDS * 1000;
    submit.disabled = true;
    const tick = () => {
      const s = Math.ceil((lockUntil - Date.now()) / 1000);
      if (s <= 0) {
        clearInterval(lockTimer); submit.disabled = false; tries = MAX_TRIES; hideAlert();
        submit.innerHTML = '<span>Login</span><svg class="lg-icon lg-arrow"><use href="#l-arrow-r"></use></svg>';
        return;
      }
      showAlert('error', `<b>Too many failed attempts.</b> For your security, sign-in is paused. Try again in ${s}s or reset your password.`);
      submit.innerHTML = `<span>Try again in ${s}s</span>`;
    };
    tick(); lockTimer = setInterval(tick, 1000);
  }

  $('#lg-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (isLocked()) return;
    touched.user = touched.pass = true;
    const okU = validateUser(true), okP = validatePass(true);
    if (!okU || !okP) {
      shake($('.lg-card'));
      (okU ? passIn : userIn).focus();
      return;
    }
    hideAlert();
    submit.disabled = true;
    submit.innerHTML = '<span class="lg-spin" aria-hidden="true"></span><span>Signing in…</span>';
    setTimeout(() => {
      const key = userIn.value.trim().toLowerCase();
      const acct = ACCOUNTS[key];
      submit.disabled = false;
      submit.innerHTML = '<span>Login</span><svg class="lg-icon lg-arrow"><use href="#l-arrow-r"></use></svg>';
      if (!acct) {
        setField(fUser, 'No account found for this username. Check the spelling or use your work email.', false);
        shake($('.lg-card')); userIn.focus(); userIn.select();
        return;
      }
      if (acct.password !== passIn.value) {
        tries -= 1;
        if (tries <= 0) {
          setField(fPass, 'Incorrect password.', false);
          shake($('.lg-card'));
          startLock();
          return;
        }
        setField(fPass, `Incorrect password. ${tries} attempt${tries === 1 ? '' : 's'} left before sign-in is paused.`, false);
        shake($('.lg-card')); passIn.focus(); passIn.select();
        return;
      }
      try {
        if ($('#lg-remember').checked) localStorage.setItem('enterprose.rememberUser', userIn.value.trim());
        else localStorage.removeItem('enterprose.rememberUser');
      } catch (err) { /* storage unavailable */ }
      success(submit, `Welcome back, ${acct.name}! Taking you to your dashboard…`);
    }, reduce ? 200 : 900);
  });

  $('#lg-forgot').addEventListener('click', () => {
    const v = userIn.value.trim();
    if (!v.includes('@') || userError(v)) {
      touched.user = true;
      setField(fUser, 'Enter your work email above and we’ll send you a reset link.', false);
      userIn.focus();
      return;
    }
    showAlert('info', `<b>Check your inbox.</b> If ${v.replace(/[<>&"]/g, '')} has an account, a password reset link is on its way.`);
  });
  $('#lg-fill-demo').addEventListener('click', () => {
    userIn.value = 'kumar.admin@enterprose.in'; passIn.value = 'Admin@123';
    touched.user = touched.pass = true; validateUser(); validatePass(); hideAlert();
    submit.focus();
  });
  $('#lg-to-scan').addEventListener('click', () => show('scan'));
  $$('[data-back]').forEach((b) => b.addEventListener('click', () => show('login')));

  try {
    const remembered = localStorage.getItem('enterprose.rememberUser');
    if (remembered) { userIn.value = remembered; $('#lg-remember').checked = true; touched.user = true; validateUser(); }
  } catch (err) { /* ignore */ }

  /* ============================================ View 2 · Scan via Mobile */
  let qrTimer = null, qrLeft = QR_SECONDS, scanning = false;

  function drawQR() {
    const N = 25, svg = $('#lg-qr-code');
    const grid = [];
    let seed = Math.floor(Math.random() * 1e9);
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const finder = (x, y) => {
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        const edge = i === 0 || i === 6 || j === 0 || j === 6;
        const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        grid[(y + i) * N + x + j] = edge ? 1 : core ? 2 : 0;
      }
    };
    for (let i = 0; i < N * N; i++) grid[i] = rnd() > 0.55 ? 1 : 0;
    // quiet zones around finders
    const clear = (x0, y0) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) { const x = x0 + j, y = y0 + i; if (x >= 0 && y >= 0 && x < N && y < N) grid[y * N + x] = 0; } };
    clear(0, 0); clear(N - 7, 0); clear(0, N - 7);
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    // centre badge space
    for (let y = 10; y <= 14; y++) for (let x = 10; x <= 14; x++) grid[y * N + x] = 0;
    let out = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = grid[y * N + x];
      if (!v) continue;
            out += `<rect class="m" x="${x}" y="${y}" width="1" height="1" fill="${v === 2 ? '#0e3aab' : '#111827'}"/>`;
    }
    svg.innerHTML = out;
    const qr = $('#lg-qr');
    qr.classList.remove('is-opening', 'is-scanned', 'is-expired'); void qr.offsetWidth;
    qr.classList.add('is-opening');
  }
  function fmt(s) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function setStatus(html) { $('#lg-scan-status').innerHTML = html; bindSimulate(); }
  function waitingStatus() {
    setStatus(`<span class="lg-pulse"></span> Waiting for your phone · code refreshes in <b id="lg-qr-timer">${fmt(qrLeft)}</b> · <button type="button" class="lg-link" id="lg-simulate">I’ve scanned it</button>`);
  }
  function bindSimulate() { const b = $('#lg-simulate'); if (b) b.addEventListener('click', simulateScan); }

  function startScan() {
    stopScan();
    scanning = false;
    qrLeft = QR_SECONDS;
    $$('.lg-step').forEach((s) => s.classList.remove('is-done'));
    drawQR();
    waitingStatus();
    qrTimer = setInterval(() => {
      qrLeft -= 1;
      const t = $('#lg-qr-timer'); if (t) t.textContent = fmt(Math.max(0, qrLeft));
      if (qrLeft <= 0) {
        clearInterval(qrTimer);
        $('#lg-qr').classList.add('is-expired');
        setStatus('<span class="lg-pulse" style="background:#f59e0b;"></span> Code expired — get a new one to keep going');
      }
    }, 1000);
  }
  function stopScan() { clearInterval(qrTimer); }

  function simulateScan() {
    if (scanning) return;
    scanning = true;
    clearInterval(qrTimer);
    const steps = $$('.lg-step');
    setStatus('<span class="lg-spin" style="border-color:#dbe6f7;border-top-color:#0e3aab;width:14px;height:14px;"></span> Connecting to your phone…');
    steps.forEach((s, i) => setTimeout(() => s.classList.add('is-done'), (reduce ? 60 : 350) * (i + 1)));
    setTimeout(() => {
      $('#lg-qr').classList.add('is-scanned');
      setStatus('<svg class="lg-icon" style="width:16px;height:16px;color:#16a34a;"><use href="#l-check"></use></svg> Scanned on Sudhan’s phone — enter your PIN to finish');
      setTimeout(() => show('pass'), reduce ? 300 : 1100);
    }, reduce ? 250 : 1250);
  }
  $('#lg-qr-refresh').addEventListener('click', startScan);

  /* ============================================ View 3 · Pass key */
  const pinIn = $('#lg-pin'), fPin = $('#lg-f-pin'), pinBtn = $('#lg-pin-submit');
  let pinTries = MAX_TRIES, pinLockUntil = 0, pinLockTimer = null;
  eyeToggle($('#lg-pin-eye'), pinIn, 'PIN');

  function paintDots() {
    const n = pinIn.value.length;
    $$('.lg-pin-dots i').forEach((d, i) => d.classList.toggle('is-on', i < n));
  }
  pinIn.addEventListener('input', () => {
    const raw = pinIn.value;
    const hadLetters = /\D/.test(raw);
    const clean = raw.replace(/\D/g, '').slice(0, 4);
    pinIn.value = clean;
    paintDots();
    if (hadLetters) setField(fPin, 'PIN can only contain numbers.', false);
    else if (fPin.classList.contains('is-error')) setField(fPin, clean.length ? '' : 'Enter your 4-digit PIN.', false);
  });
  $('#lg-fill-pin').addEventListener('click', () => { pinIn.value = DEMO_PIN; paintDots(); setField(fPin, '', false); pinBtn.focus(); });

  $('#lg-pin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (Date.now() < pinLockUntil) return;
    const v = pinIn.value;
    if (!v) { setField(fPin, 'Enter your 4-digit PIN.', false); shake($('.lg-card')); pinIn.focus(); return; }
    if (v.length < 4) { setField(fPin, `PIN must be 4 digits (${4 - v.length} more).`, false); shake($('.lg-card')); pinIn.focus(); return; }
    pinBtn.disabled = true;
    pinBtn.innerHTML = '<span class="lg-spin" aria-hidden="true"></span><span>Verifying…</span>';
    setTimeout(() => {
      pinBtn.disabled = false;
      pinBtn.innerHTML = '<span>Login</span>';
      if (v !== DEMO_PIN) {
        pinTries -= 1;
        pinIn.value = ''; paintDots();
        shake($('.lg-card'));
        if (pinTries <= 0) {
          pinLockUntil = Date.now() + LOCK_SECONDS * 1000;
          pinBtn.disabled = true;
          const tick = () => {
            const s = Math.ceil((pinLockUntil - Date.now()) / 1000);
            if (s <= 0) { clearInterval(pinLockTimer); pinBtn.disabled = false; pinBtn.innerHTML = '<span>Login</span>'; pinTries = MAX_TRIES; setField(fPin, '', false); return; }
            setField(fPin, `Too many wrong PINs. Try again in ${s}s, or go back and use your password.`, false);
            pinBtn.innerHTML = `<span>Try again in ${s}s</span>`;
          };
          tick(); pinLockTimer = setInterval(tick, 1000);
          return;
        }
        setField(fPin, `Incorrect PIN. ${pinTries} attempt${pinTries === 1 ? '' : 's'} left.`, false);
        pinIn.focus();
        return;
      }
      setField(fPin, '', false);
      success(pinBtn, 'Welcome back, Sudhan! Taking you to your dashboard…');
    }, reduce ? 200 : 800);
  });

  /* ------------------------------------------------------------ success */
  function success(btn, text) {
    btn.classList.add('is-success');
    btn.disabled = true;
    btn.innerHTML = '<svg class="lg-icon"><use href="#l-check"></use></svg><span>Login successful</span>';
    setTimeout(() => {
      $('#lg-success').classList.add('is-on');
      try { sessionStorage.setItem('facilio.auth.v1', '1'); } catch (e) {}
      setTimeout(() => { window.location.href = 'index.html'; }, reduce ? 400 : 1500);
    }, reduce ? 100 : 450);
  }

  /* ------------------------------------------------------ top actions */
  $('#lg-help').addEventListener('click', () => Facilio.toast.info('Help & Support', 'Call +91 422 400 1200 or email support@enterprose.in — we reply within 2 hours on working days.'));
  const langBtn = $('#lg-lang-btn'), langMenu = $('#lg-lang-menu');
  langBtn.addEventListener('click', (e) => { e.stopPropagation(); const o = !langMenu.classList.contains('is-open'); langMenu.classList.toggle('is-open', o); langBtn.setAttribute('aria-expanded', String(o)); });
  langMenu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]'); if (!b) return;
    $$('[data-lang]', langMenu).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    $('#lg-lang-label').textContent = b.dataset.lang;
    langMenu.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false');
    if (b.dataset.lang !== 'English') Facilio.toast.info('Language', `${b.dataset.lang} translations aren’t available in this prototype yet — the screen stays in English.`);
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.lg-lang')) { langMenu.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { langMenu.classList.remove('is-open'); langBtn.setAttribute('aria-expanded', 'false'); } });

  /* ---------------------------------------------- living background */
  (function background() {
    if (reduce) return;
    const host = $('#lg-particles');
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('span');
      p.className = 'lg-particle';
      const size = 2 + Math.random() * 4;
      p.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;` +
        `animation-duration:${16 + Math.random() * 18}s;animation-delay:${-Math.random() * 30}s;--dx:${(Math.random() * 120 - 60).toFixed(0)}px;`;
      host.appendChild(p);
    }
    // layers shift slightly with the pointer (depth parallax)
    const layers = $$('.lg-par');
    let raf = null;
    window.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5;
        layers.forEach((l) => { const d = Number(l.dataset.depth); l.style.transform = `translate(${(-x * d).toFixed(1)}px, ${(-y * d).toFixed(1)}px)`; });
      });
    }, { passive: true });
  })();

  /* ---------------------------------------------- feature carousel (left) */
  (function carousel() {
    const hero = $('#lg-hero');
    if (!hero) return;
    const SLIDES = [
      { tag: 'Quotations', title: 'Create quotations in seconds', text: 'Pick a space, set the lease term and send a branded PDF quote on WhatsApp or email.',
        clouds: ['Quotation QT-0142 created', '₹1,12,100 / month', 'Sent on WhatsApp', 'Client viewed the PDF'] },
      { tag: 'Leads', title: 'Monitor every lead in one place', text: 'WhatsApp, Instagram and email enquiries land in one inbox, scored by AI so you know who to call first.',
        clouds: ['12 new leads today', '78% buying intent', 'WhatsApp · Instagram · Email', '5 follow-ups due'] },
      { tag: 'Assets', title: 'Assign assets to any space', text: 'Track ACs, furniture and devices, and hand them to a floor, unit or tenant in one click.',
        clouds: ['AC A-12 → Unit 302', 'Assigned to Ravi', '42 assets tracked', 'Warranty till 2028'] },
      { tag: 'Parking', title: 'Allocate parking instantly', text: 'See free slots across basements and allot them to tenants — no spreadsheets.',
        clouds: ['Slot B2-14 allotted', '4 slots still free', 'Basement B2', 'EV charging ready'] },
      { tag: 'Maintenance', title: 'Raise maintenance in a tap', text: 'Log a lift, plumbing or electrical issue, assign a technician and follow it to done.',
        clouds: ['Ticket MT-208 raised', 'Lift service · 4:00 PM', 'Technician assigned', 'SLA: 4 hours'] }
    ];
    const DUR = 4000;
    const dots = $('#lg-hero-dots');
    dots.innerHTML = SLIDES.map((s, i) => `<button type="button" role="tab" aria-label="${s.tag}" aria-selected="false" data-go="${i}" style="--dur:${DUR}ms"><i></i></button>`).join('');
    let idx = -1, timer = null, paused = false, startedAt = 0, remaining = DUR;

    function go(n) {
      n = (n + SLIDES.length) % SLIDES.length;
      const s = SLIDES[n];
      idx = n;
      $$('.lg-screen').forEach((g) => g.classList.toggle('is-on', Number(g.dataset.screen) === n));
      $$('#lg-hero-dots button').forEach((b, i) => {
        b.classList.remove('is-on'); void b.offsetWidth;
        b.classList.toggle('is-on', i === n); b.setAttribute('aria-selected', String(i === n));
      });
      const copy = $('.lg-copy');
      copy.classList.add('is-swapping');
      $$('.lg-cloud').forEach((c) => c.classList.remove('is-on'));
      setTimeout(() => {
        $('#lg-hero-tag').textContent = s.tag;
        $('#lg-hero-title').textContent = s.title;
        $('#lg-hero-text').textContent = s.text;
        copy.classList.remove('is-swapping');
        $$('.lg-cloud').forEach((c, i) => {
          c.querySelector('span').textContent = s.clouds[i];
          setTimeout(() => c.classList.add('is-on'), reduce ? 0 : 180 * i);
        });
        tour(n);
      }, reduce ? 0 : 320);
      schedule(DUR);
    }
    /* 3D pointer: enters from a different side each slide (left, top, right,
       bottom, top-left), glides along a soft arc to each cloud, "clicks" it
       and the cloud glows while the pointer rests on it. */
    const pointer = $('#lg-pointer');
    const scene = $('.lg-scene');
    const ENTRIES = [[-0.08, 0.55], [0.5, -0.1], [1.06, 0.45], [0.5, 1.06], [-0.06, -0.06]];
    const ORDERS = [[0, 1, 3], [1, 3, 2], [3, 2, 0], [2, 0, 1], [0, 3, 1]];
    let tourId = 0, pos = null;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function target(cloud) {
      // the tip touches the middle of the cloud's lower edge
      const sr = scene.getBoundingClientRect(), cr = cloud.getBoundingClientRect();
      return [cr.left - sr.left + cr.width * 0.5, cr.top - sr.top + cr.height - 2];
    }
    const TIP_X = 40, TIP_Y = 20;                // tip of the triangle inside the 44×40 pointer
    let heading = 0;
    const place = (x, y, a) => `translate(${(x - TIP_X).toFixed(1)}px, ${(y - TIP_Y).toFixed(1)}px) rotate(${a.toFixed(2)}deg)`;
    function glide(to, id) {
      const [x0, y0] = pos, [x1, y1] = to;
      const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy) || 1;
      const bend = Math.min(50, dist * 0.12);
      const mx = x0 + dx / 2 - (dy / dist) * bend, my = y0 + dy / 2 + (dx / dist) * bend;
      const frames = [];
      let prev = heading;
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, u = 1 - t;
        const x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = u * u * y0 + 2 * u * t * my + t * t * y1;
        // direction of travel along the curve → the triangle turns to face it
        const tx = 2 * u * (mx - x0) + 2 * t * (x1 - mx), ty = 2 * u * (my - y0) + 2 * t * (y1 - my);
        let a = Math.atan2(ty, tx) * 180 / Math.PI;
        while (a - prev > 180) a -= 360; while (a - prev < -180) a += 360;   // no sudden spins
        const blend = i < 8 ? i / 8 : 1;                                        // turn smoothly from the old heading
        a = prev + (a - prev) * (i === 0 ? 0 : blend);
        prev = a;
        frames.push({ transform: place(x, y, a), offset: t });
      }
      heading = prev;
      pos = to;
      const dur = Math.max(1500, Math.min(1900, dist * 4));
      const anim = pointer.animate(frames, { duration: dur, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
      return anim.finished.then(() => id === tourId, () => false);
    }
    function touch() {
      // a small push forward along the heading, then settle back
      const r = heading * Math.PI / 180, nx = Math.cos(r) * 5, ny = Math.sin(r) * 5;
      const [x, y] = pos;
      return pointer.animate([
        { transform: place(x, y, heading) },
        { transform: place(x + nx, y + ny, heading), offset: .4 },
        { transform: place(x, y, heading) }
      ], { duration: 320, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    }
    async function tour(n) {
      const id = ++tourId;
      $$('.lg-cloud').forEach((c) => c.classList.remove('is-glow'));
      if (reduce || !pointer) return;
      const sr = scene.getBoundingClientRect();
      const [ex, ey] = ENTRIES[n % ENTRIES.length];
      pos = [sr.width * ex, sr.height * ey];
      pointer.getAnimations().forEach((a) => a.cancel());
      const first = target($$('.lg-cloud')[ORDERS[n % ORDERS.length][0]]);
      heading = Math.atan2(first[1] - pos[1], first[0] - pos[0]) * 180 / Math.PI;
      pointer.style.transform = place(pos[0], pos[1], heading);
      pointer.classList.add('is-on');
      await wait(300);
      const clouds = $$('.lg-cloud');
      for (const k of ORDERS[n % ORDERS.length].slice(0, 2)) {
        if (id !== tourId) return;
        const ok = await glide(target(clouds[k]), id);
        if (!ok) return;
        clouds.forEach((c) => c.classList.remove('is-glow'));
        clouds[k].classList.add('is-glow');
        pointer.classList.remove('is-click'); void pointer.offsetWidth; pointer.classList.add('is-click');
        await touch();
        await wait(380);
      }
      if (id !== tourId) return;
      await wait(250);
      clouds.forEach((c) => c.classList.remove('is-glow'));
      pointer.classList.remove('is-on');
    }

    function schedule(ms) {
      clearTimeout(timer); remaining = ms; startedAt = Date.now();
      if (!paused) timer = setTimeout(() => go(idx + 1), ms);
    }
    // auto-slides every 4s; arrows/dots jump ahead and restart the 4s timer
    document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(DUR); });
    dots.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(Number(b.dataset.go)); });
    $('#lg-hero-prev').addEventListener('click', () => go(idx - 1));
    $('#lg-hero-next').addEventListener('click', () => go(idx + 1));
    go(0);

  })();

  bindSimulate();
  const start = new URLSearchParams(location.search).get('view');
  if (start === 'scan' || start === 'pass') show(start);
})();
