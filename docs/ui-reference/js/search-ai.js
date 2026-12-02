/* FACILIO — Search with AI (shared). Loaded by app.js on every page.
   Replaces each page's older inline search modal with one modern popup:
   ask box · quick actions · reports. */
(function () {
  const ico = {
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    quote: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0 6 6M9 13h6M9 17h6"/>',
    lead: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    pay: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    car: '<path d="M5 17h14M6 17l1.5-6h9L18 17M4 17v3M20 17v3"/><circle cx="8" cy="14.5" r=".8"/><circle cx="16" cy="14.5" r=".8"/>',
    bill: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2Z"/><path d="M9 7h6M9 11h6M9 15h3"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15v2M11 11v6M15 8v9M19 5v12"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    upleft: '<path d="M17 17 7 7M7 15V7h8"/>',
    enter: '<path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>'
  };
  const svg = (k, cls) => `<svg class="${cls || 'sai-i'}" viewBox="0 0 24 24" aria-hidden="true">${ico[k]}</svg>`;
  const ACTIONS = [
    ['Create', 'Quotation', 'quote', 'quotations-create.html'],
    ['Create', 'Lead', 'lead', 'lead-upload.html'],
    ['Record', 'Payment', 'pay', 'payments.html'],
    ['Allocate', 'Parking', 'car', 'parking-allocate.html'],
    ['Generate', 'Bill', 'bill', 'billing.html']
  ];
  const ANSWERS = [
    [/follow|lead|enquir/i, 'You have <b>5 leads</b> waiting for a follow-up — Arun Kumar (ABC Technologies) is the hottest at 78% buying intent.', 'Open Business Hub', 'business-hub.html'],
    [/pay|due|overdue|pending|collect/i, '<b>₹8,55,197</b> is pending across 5 tenants; 3 tenants are overdue by more than 15 days.', 'Open Payments', 'payments.html'],
    [/vacan|space|occup|sqft/i, '<b>9 spaces</b> have been vacant for 30+ days, including 3-402, 3-403 and 6-701. Occupancy is 47%.', 'Open Spaces', 'spaces.html'],
    [/park|slot/i, '<b>24 parking slots</b> are free; 10 parking requests are waiting for allocation.', 'Allocate parking', 'parking-allocate.html'],
    [/report|october|month|revenue|pipeline/i, 'October revenue closed at <b>₹42.6L</b> (+8.4% vs September) with 64 new leads and 38 quotations sent.', 'View October report', 'reports-october.html'],
    [/maint|ticket|repair|lift/i, '<b>47 maintenance tickets</b> were raised in October; 41 are closed and 6 are open.', 'Open Maintenance', 'maintenance.html']
  ];

  function build() {
    const el = document.createElement('div');
    el.className = 'sai-overlay';
    el.id = 'sai-overlay';
    el.innerHTML = `
      <div class="sai" role="dialog" aria-modal="true" aria-labelledby="sai-title">
        <div class="sai-head">
          <span class="sai-badge">${svg('spark')}</span>
          <div><h2 id="sai-title">Search with AI</h2><p>Ask a question, or jump straight to a task</p></div>
          <button type="button" class="sai-close" data-sai-close aria-label="Close">${svg('x')}</button>
        </div>
        <form class="sai-field" id="sai-form" autocomplete="off">
          ${svg('search', 'sai-i sai-field__ico')}
          <input type="text" id="sai-input" placeholder="e.g. Which leads need follow-up?" aria-label="Ask AI" role="combobox" aria-autocomplete="list" aria-controls="sai-recent" aria-expanded="false" />
          <button type="submit" class="sai-ask">${svg('spark')} Ask AI</button>
          <div class="sai-recent" id="sai-recent" role="listbox" aria-label="Recent searches" hidden></div>
        </form>
        <div class="sai-chips" id="sai-chips">
          <button type="button" data-q="Which leads need follow-up?">Which leads need follow-up?</button>
          <button type="button" data-q="Show overdue payments">Show overdue payments</button>
          <button type="button" data-q="Vacant spaces over 30 days">Vacant spaces over 30 days</button>
        </div>
        <div class="sai-answer" id="sai-answer" hidden></div>
        <p class="sai-label">Quick actions</p>
        <div class="sai-actions">
          ${ACTIONS.map(([v, n, k, h]) => `<a class="sai-act" href="${h}" aria-label="${v} ${n.toLowerCase()}"><span class="sai-act__ico">${svg(k)}</span><span class="sai-act__txt"><small>${v}</small><b>${n}</b></span></a>`).join('')}
        </div>
        <p class="sai-label">Reports</p>
        <a class="sai-report" href="reports-october.html">
          <span class="sai-report__ico">${svg('chart')}</span>
          <span class="sai-report__body"><b>October 2026 · Overall report</b><small>View this month’s overall report across all modules.</small></span>
          <span class="sai-report__go">${svg('arrow')}</span>
        </a>
        <div class="sai-foot"><span><kbd>Enter</kbd> to ask</span><span><kbd>Esc</kbd> to close</span></div>
      </div>`;
    return el;
  }

  function init() {
    const old = document.querySelector('[data-search-overlay]');
    if (old) old.remove();
    let trigger = document.querySelector('[data-search-trigger]');
    if (trigger) { const fresh = trigger.cloneNode(true); trigger.replaceWith(fresh); trigger = fresh; }
    const ov = build();
    document.body.appendChild(ov);
    const input = ov.querySelector('#sai-input'), ans = ov.querySelector('#sai-answer');
    let last = null;
    const open = () => { last = document.activeElement; ov.classList.add('is-open'); document.body.style.overflow = 'hidden'; input.value = ''; ans.hidden = true; ans.innerHTML = ''; setTimeout(() => input.focus(), 30); };
    const close = () => { hideRecent(); ov.classList.remove('is-open'); document.body.style.overflow = ''; if (last && last.focus) last.focus(); };
    if (trigger) trigger.addEventListener('click', open);
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-sai-close]')) close(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ov.classList.contains('is-open')) close();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ov.classList.contains('is-open') ? close() : open(); }
    });
    const ask = (q) => {
      q = q.trim();
      if (!q) { input.focus(); ans.hidden = false; ans.className = 'sai-answer is-warn'; ans.innerHTML = 'Type a question first.'; return; }
      ans.hidden = false; ans.className = 'sai-answer is-loading';
      ans.innerHTML = `<span class="sai-dots"><i></i><i></i><i></i></span> Thinking about “${q.replace(/</g, '&lt;')}”…`;
      setTimeout(() => {
        const hit = ANSWERS.find((a) => a[0].test(q));
        ans.className = 'sai-answer';
        ans.innerHTML = hit
          ? `${svg('spark', 'sai-i sai-answer__ico')}<div><p>${hit[1]}</p><a href="${hit[3]}">${hit[2]} ${svg('arrow')}</a></div>`
          : `${svg('spark', 'sai-i sai-answer__ico')}<div><p>I couldn’t find an exact match. Try asking about leads, payments, spaces, parking, maintenance or the October report.</p></div>`;
      }, 800);
    };
    /* ---- Recent searches (per-viewer, browser storage with safe fallback) ---- */
    const KEY = 'facilio.sai.recent.v1'; const H = 3600e3;
    const SEED = [
      ['Which leads need follow-up?', 2 * H], ['Overdue payments this week', 20 * H], ['Vacant spaces on Floor 3', 50 * H],
      ['October revenue report', 74 * H], ['Open maintenance tickets', 122 * H]
    ].map(([q, ago]) => ({ q, t: Date.now() - ago }));
    let mem = null;
    const load = () => { if (mem) return mem; try { const v = JSON.parse(localStorage.getItem(KEY)); mem = Array.isArray(v) ? v : SEED.slice(); } catch (e) { mem = SEED.slice(); } return mem; };
    const save = (list) => { mem = list.slice(0, 6); try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
    const remember = (q) => { q = q.trim(); if (!q) return; save([{ q, t: Date.now() }].concat(load().filter((r) => r.q.toLowerCase() !== q.toLowerCase()))); };
    const ago = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hr ago' : ' hrs ago'); const d = Math.round(h / 24); return d === 1 ? 'Yesterday' : d + ' days ago'; };
    const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const rec = ov.querySelector('#sai-recent'); let items = []; let cur = -1;
    function showRecent() {
      const term = input.value.trim().toLowerCase();
      items = load().filter((r) => !term || r.q.toLowerCase().includes(term));
      if (!items.length) { hideRecent(); return; }
      cur = -1;
      rec.innerHTML = `<div class="sai-recent__head"><span>Recent searches</span><button type="button" data-rc-clear>Clear all</button></div>` +
        items.map((r, i) => `<div class="sai-recent__item" role="option" id="sai-rc-${i}" data-rc="${i}" aria-selected="false">${svg('clock', 'sai-i sai-recent__ico')}<span class="sai-recent__q">${esc(r.q)}</span><span class="sai-recent__t">${ago(r.t)}</span><button type="button" class="sai-recent__x" data-rc-x="${i}" aria-label="Remove ${esc(r.q)}">${svg('x')}</button></div>`).join('');
      rec.hidden = false; input.setAttribute('aria-expanded', 'true');
    }
    function hideRecent() { rec.hidden = true; cur = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function move(d) {
      if (rec.hidden) { showRecent(); if (rec.hidden) return; }
      cur = (cur + d + items.length) % items.length;
      rec.querySelectorAll('[data-rc]').forEach((el, i) => { el.classList.toggle('is-active', i === cur); el.setAttribute('aria-selected', String(i === cur)); });
      input.setAttribute('aria-activedescendant', 'sai-rc-' + cur);
    }
    const pick = (i) => { const r = items[i]; if (!r) return; input.value = r.q; hideRecent(); remember(r.q); ask(r.q); };
    input.addEventListener('click', showRecent);
    input.addEventListener('input', () => { if (!rec.hidden || input.value) showRecent(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && !rec.hidden && cur > -1) { e.preventDefault(); pick(cur); }
      else if (e.key === 'Escape' && !rec.hidden) { e.preventDefault(); e.stopPropagation(); hideRecent(); }
    });
    rec.addEventListener('mousedown', (e) => e.preventDefault());
    rec.addEventListener('click', (e) => {
      const x = e.target.closest('[data-rc-x]'); const all = e.target.closest('[data-rc-clear]'); const it = e.target.closest('[data-rc]');
      if (all) { save([]); hideRecent(); input.focus(); return; }
      if (x) { const q = items[Number(x.dataset.rcX)].q; save(load().filter((r) => r.q !== q)); showRecent(); input.focus(); return; }
      if (it) pick(Number(it.dataset.rc));
    });
    input.addEventListener('blur', () => setTimeout(hideRecent, 120));
    ov.querySelector('#sai-form').addEventListener('submit', (e) => { e.preventDefault(); hideRecent(); remember(input.value); ask(input.value); });
    ov.querySelector('#sai-chips').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { input.value = b.dataset.q; remember(b.dataset.q); ask(b.dataset.q); } });
  }
  if (document.readyState === 'complete') init(); else window.addEventListener('load', init);
})();
