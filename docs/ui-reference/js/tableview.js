/* ==========================================================================
   FACILIO — Facilio.tableView(): the standard "table view" in one call.
   Toolbar: title · count · (expand) · search | filters · Clear filters · Export
   Table: checkbox column, uppercase headers, ACTION column (equal-width pills)
   Footer: rows per page + range | numbered pages with arrows
   Styles: .tv-* in css/base.css.
   ========================================================================== */
(function () {
  window.Facilio = window.Facilio || {};
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let uid = 0;

  Facilio.tableView = function (cfg) {
    const id = 'tv' + (++uid);
    const st = { q: '', f: {}, page: 1, size: cfg.pageSize || 5 };
    (cfg.filters || []).forEach((f) => { st.f[f.key] = 'all'; });
    const el = cfg.mount;
    el.classList.add('card', 'tv');
    const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
    const expandIco = '<svg class="icon" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
    const collapseIco = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
    el.innerHTML = `
      <div class="tv-toolbar">
        <div class="tv-toolbar__left">
          ${cfg.expandable ? `<button type="button" class="tv-expand" data-tv="expand" aria-pressed="false" title="Expand (or double-click the table)" aria-label="Expand table">${expandIco}</button>` : ''}
          <h2 data-tv="title">${esc(cfg.title)}</h2>
          <label class="tv-search"><svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input type="text" data-tv="q" placeholder="${esc(cfg.searchPlaceholder || 'Search…')}" autocomplete="off" aria-label="${esc(cfg.searchPlaceholder || 'Search')}" /></label>
        </div>
        <div class="tv-toolbar__right">
          ${(cfg.filters || []).filter((f) => !f.hidden).map((f) => `<select class="tv-select" data-tv-filter="${f.key}" aria-label="${esc(f.label)}"><option value="all">${esc(f.label)}</option>${f.options.map((o) => { const v = typeof o === 'object' ? o.value : o; const t = typeof o === 'object' ? o.label : o; return `<option value="${esc(v)}">${esc(t)}</option>`; }).join('')}</select>`).join('')}
          <button type="button" class="tv-clear" data-tv="clear" disabled><svg class="icon" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg> Clear filters</button>
          <button type="button" class="tv-export" data-tv="export"><svg class="icon" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/></svg> Export</button>
        </div>
      </div>
      <div class="tv-scroll"><table class="tv-table">
        <thead><tr><th class="col-check"><input type="checkbox" data-select-all aria-label="Select all" /></th>${cfg.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}${cfg.action ? '<th class="tv-col-action">ACTION</th>' : ''}</tr></thead>
        <tbody data-tv="body"></tbody>
      </table></div>
      <div class="tv-pager">
        <div class="tv-pager__rows"><span>Rows per page</span>
          <select data-tv="size" aria-label="Rows per page">${[5, 10, 20].map((n) => `<option value="${n}" ${n === st.size ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <span class="tv-pager__range" data-tv="range"></span></div>
        <div class="tv-pager__pages" data-tv="pages" role="navigation" aria-label="Table pages"></div>
      </div>`;
    const q = (k) => el.querySelector(`[data-tv="${k}"]`);

    const matches = () => {
      const term = st.q.trim().toLowerCase();
      return cfg.data().filter((row) =>
        (cfg.filters || []).every((f) => st.f[f.key] === 'all' || (f.match ? f.match(row, st.f[f.key]) : String(row[f.key]) === st.f[f.key])) &&
        (!term || (cfg.search || []).some((k) => String(row[k] || '').toLowerCase().includes(term))));
    };

    function render() {
      const all = matches(); const total = cfg.data().length;
      const pages = Math.max(1, Math.ceil(all.length / st.size));
      if (st.page > pages) st.page = pages;
      const start = (st.page - 1) * st.size; const rows = all.slice(start, start + st.size);
      const filtered = !!st.q.trim() || Object.values(st.f).some((v) => v !== 'all');
      const clearable = !!st.q.trim() || (cfg.filters || []).some((f) => (!f.hidden || f.clearable) && st.f[f.key] !== 'all');
      q('title').textContent = filtered ? `Showing ${all.length} of ${total} ${cfg.noun}` : `${cfg.title} · ${total}`;
      q('clear').disabled = !clearable;
      q('range').textContent = all.length ? `${start + 1}–${start + rows.length} of ${all.length}` : '0 of 0';
      let h = `<button type="button" class="tv-pager__arrow" data-page="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
      for (let i = 1; i <= pages; i++) h += `<button type="button" data-page="${i}" class="${i === st.page ? 'is-active' : ''}" aria-label="Page ${i}">${i}</button>`;
      h += `<button type="button" class="tv-pager__arrow" data-page="${st.page + 1}" ${st.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
      q('pages').innerHTML = h;
      const span = cfg.columns.length + 1 + (cfg.action ? 1 : 0);
      q('body').innerHTML = rows.length ? rows.map((row) => {
        const idx = cfg.data().indexOf(row);
        return `<tr><td class="col-check"><input type="checkbox" data-row-check="${id}-${idx}" /></td>${cfg.columns.map((c) => `<td class="${c.strong ? 'tv-strong' : ''}">${c.render ? c.render(row) : esc(row[c.key])}</td>`).join('')}${cfg.action ? `<td class="tv-col-action"><div class="tv-act-cell"><button type="button" class="tv-action" data-tv-act="${idx}">${esc(cfg.action.label(row))}</button>${cfg.menu ? `<button type="button" class="tv-kebab" data-tv-menu="${idx}" aria-label="More actions" aria-haspopup="menu"><svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg></button>` : ''}</div></td>` : ''}</tr>`;
      }).join('') : `<tr class="empty-row"><td colspan="${span}">${total ? 'Nothing matches these filters. Try clearing them.' : esc(cfg.empty || 'Nothing here yet.')}</td></tr>`;
    }

    q('q').addEventListener('input', (e) => { st.q = e.target.value; st.page = 1; render(); });
    el.querySelectorAll('[data-tv-filter]').forEach((s) => s.addEventListener('change', () => { st.f[s.dataset.tvFilter] = s.value; st.page = 1; render(); }));
    q('size').addEventListener('change', (e) => { st.size = Number(e.target.value); st.page = 1; render(); });
    q('pages').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; st.page = Number(b.dataset.page); render(); });
    q('clear').addEventListener('click', () => { st.q = ''; q('q').value = ''; el.querySelectorAll('[data-tv-filter]').forEach((s) => { s.value = 'all'; st.f[s.dataset.tvFilter] = 'all'; }); (cfg.filters || []).forEach((f) => { if (f.hidden && f.clearable) st.f[f.key] = 'all'; }); st.page = 1; render(); if (cfg.onClear) cfg.onClear(api); });
    q('export').addEventListener('click', () => {
      const rows = matches(); const qq = (v) => `"${String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/"/g, '""')}"`;
      const csv = [cfg.columns.map((c) => c.label), ...rows.map((r) => cfg.columns.map((c) => c.exportValue ? c.exportValue(r) : r[c.key]))].map((r) => r.map(qq).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = (cfg.exportName || 'export') + '.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      if (window.Facilio.toast) Facilio.toast.success('Exported', `${rows.length} ${cfg.noun} saved as ${(cfg.exportName || 'export')}.csv`);
    });
    q('body').addEventListener('click', (e) => { const b = e.target.closest('[data-tv-act]'); if (!b || !cfg.action) return; cfg.action.onClick(cfg.data()[Number(b.dataset.tvAct)], b, api); });

    /* Row kebab menu */
    let menuEl = null;
    const closeMenu = () => { if (menuEl) { menuEl.remove(); menuEl = null; } el.querySelectorAll('.tv-kebab.is-open').forEach((k) => k.classList.remove('is-open')); };
    q('body').addEventListener('click', (e) => {
      const k = e.target.closest('[data-tv-menu]'); if (!k || !cfg.menu) return;
      e.stopPropagation();
      const wasOpen = k.classList.contains('is-open'); closeMenu(); if (wasOpen) return;
      const row = cfg.data()[Number(k.dataset.tvMenu)];
      const items = cfg.menu(row);
      menuEl = document.createElement('div'); menuEl.className = 'tv-menu'; menuEl.setAttribute('role', 'menu');
      menuEl.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'is-danger' : ''}">${esc(it.label)}</button>`).join('');
      document.body.appendChild(menuEl);
      const r = k.getBoundingClientRect(); const mw = menuEl.offsetWidth; const mh = menuEl.offsetHeight;
      let top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = r.top - mh - 6;
      menuEl.style.top = `${top + window.scrollY}px`; menuEl.style.left = `${Math.max(8, r.right - mw) + window.scrollX}px`;
      k.classList.add('is-open');
      menuEl.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (!b) return; const it = items[Number(b.dataset.i)]; closeMenu(); it.run(row, api); });
    });
    document.addEventListener('click', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    window.addEventListener('resize', closeMenu); window.addEventListener('scroll', closeMenu, { passive: true });
    function toggleExpand(force) {
      if (!cfg.expandable) return;
      const b = q('expand'); const on = typeof force === 'boolean' ? force : b.getAttribute('aria-pressed') !== 'true';
      if (on === (b.getAttribute('aria-pressed') === 'true')) return;
      b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? collapseIco : expandIco;
      b.title = on ? 'Collapse (or double-click the table)' : 'Expand (or double-click the table)'; b.setAttribute('aria-label', on ? 'Collapse table' : 'Expand table');
      if (on) { st.prevSize = st.size; st.size = 20; } else { st.size = st.prevSize || st.size; }
      q('size').value = String(st.size); st.page = 1; render();
      el.classList.toggle('is-expanded', on);
      if (cfg.onExpand) cfg.onExpand(on, el);
      /* Focus view keeps the module header on top — bring it into view */
      if (on) [document.scrollingElement, document.querySelector('.content')].forEach((sc) => { if (sc && sc.scrollTop) sc.scrollTo({ top: 0, behavior: 'smooth' }); });
      else el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (cfg.expandable) {
      q('expand').addEventListener('click', () => toggleExpand());
      el.addEventListener('dblclick', (e) => {
        if (e.target.closest('input, select, button, a, label')) return;
        if (window.getSelection) try { window.getSelection().removeAllRanges(); } catch (err) {}
        toggleExpand();
      });
    }
    const api = { render, el, collapse: () => toggleExpand(false),
      setFilter: (key, val) => { st.f[key] = val; const s2 = el.querySelector(`[data-tv-filter="${key}"]`); if (s2) s2.value = val; st.page = 1; render(); } };
    render();
    return api;
  };

  /* Animation master: clickable KPI cards that apply default table filters. */
  Facilio.kpiFilter = function (o) {
    const cards = Array.from(typeof o.cards === 'string' ? document.querySelectorAll(o.cards) : o.cards);
    const tvEl = o.tv.el;
    const rc = o.pro ? 'is-revealing-pro' : 'is-revealing';
    const reveal = () => { tvEl.classList.remove(rc); void tvEl.offsetWidth; tvEl.classList.add(rc); setTimeout(() => tvEl.classList.remove(rc), 900); };
    function apply(key) {
      const f = (o.map || {})[key] || {};
      o.keys.forEach((k) => o.tv.setFilter(k, f[k] || 'all'));
      cards.forEach((c) => c.classList.toggle('is-active', c.dataset.kpi === key && key !== 'all'));
      reveal();
      tvEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const lbl = (o.labels || {})[key];
      if (!o.pro && lbl && key !== 'all' && window.Facilio.toast) Facilio.toast.info('Filter applied', `${lbl} — change it anytime from the table filters.`);
    }
    cards.forEach((c) => {
      c.classList.add(o.pro ? 'kpi-pro' : 'kpi-click'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      c.addEventListener('click', () => apply(c.classList.contains('is-active') ? 'all' : c.dataset.kpi));
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } });
    });
    tvEl.addEventListener('change', (e) => { if (e.target.matches('[data-tv-filter]')) cards.forEach((c) => c.classList.remove('is-active')); });
    tvEl.addEventListener('click', (e) => { if (e.target.closest('[data-tv="clear"]')) cards.forEach((c) => c.classList.remove('is-active')); });
    return { apply };
  };

  /* Animation master v2 ("pro"): calm, website-style motion.
     Facilio.motion.init(root) → staggered KPI reveal + count-up, scroll reveal
     for [data-reveal] sections, soft cross-fade for tab panels. */
  Facilio.motion = (function () {
    const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function countUp(el, dur) {
      const txt = el.textContent.trim(); const m = txt.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
      if (!m || reduce()) return;
      const pre = m[1], suf = m[3], raw = m[2], target = parseFloat(raw.replace(/,/g, ''));
      const dec = (raw.split('.')[1] || '').length, comma = raw.indexOf(',') > -1;
      const fmt = (v) => { let s = v.toFixed(dec); if (comma) s = Number(s).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec }); return pre + s + suf; };
      const t0 = performance.now(); dur = dur || 900;
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => { const t = Math.max(0, Math.min(1, (now - t0) / dur)); el.textContent = fmt(target * ease(t)); if (t < 1) requestAnimationFrame(step); else el.textContent = txt; };
      el.textContent = fmt(0); requestAnimationFrame(step);
    }
    function init(root) {
      root = root || document;
      root.querySelectorAll('.kpi-pro').forEach((c, i) => { c.style.setProperty('--am-i', i); });
      root.querySelectorAll('.kpi-pro .stat-card__value').forEach((v, i) => setTimeout(() => countUp(v), 120 + i * 60));
      const els = root.querySelectorAll('[data-reveal]');
      if (!('IntersectionObserver' in window) || reduce()) { els.forEach((e) => e.classList.add('is-in')); return; }
      const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
      els.forEach((e) => io.observe(e));
      setTimeout(() => els.forEach((e) => e.classList.add('is-in')), 2500); /* never leave a section hidden */
    }
    function swap(panel) { if (reduce() || !panel) return; panel.classList.remove('am-swap'); void panel.offsetWidth; panel.classList.add('am-swap'); }
    return { init, countUp, swap };
  })();
})();

/* Toolbar fit detector: stack toolbars cleanly whenever filters would wrap */
(function () {
  const SEL = '.tv-toolbar, .opps-toolbar';
  function fit(tb) {
    const l = tb.firstElementChild, r = tb.lastElementChild;
    if (!l || !r || l === r) return;
    tb.classList.remove('is-stacked');
    if (r.offsetTop > l.offsetTop + 4 || tb.scrollWidth > tb.clientWidth + 1 || l.scrollWidth > l.clientWidth + 1 || r.scrollWidth > r.clientWidth + 1) tb.classList.add('is-stacked');
  }
  const ro = 'ResizeObserver' in window ? new ResizeObserver(es => es.forEach(e => fit(e.target))) : null;
  const seen = new WeakSet();
  function scan() {
    document.querySelectorAll(SEL).forEach(tb => {
      if (!seen.has(tb)) { seen.add(tb); ro && ro.observe(tb); }
      fit(tb);
    });
  }
  function start() {
    scan();
    new MutationObserver(() => { clearTimeout(start._t); start._t = setTimeout(scan, 60); })
      .observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', () => document.querySelectorAll(SEL).forEach(fit));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
