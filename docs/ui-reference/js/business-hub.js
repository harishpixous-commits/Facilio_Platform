/* ==========================================================================
   FACILIO — Business Hub (Sales Pipeline) interactions
   In-memory demo data only — there is no backend, so state resets on reload.
   That's expected for a UI prototype: every action below is "real" within
   the page (counts, badges and rows genuinely update), it just isn't
   persisted anywhere yet.
   ========================================================================== */

(function () {
  const STAGE_META = {
    'new-lead':    { label: 'New Lead',              badge: 'stage-badge--new-lead',   action: 'Contact',        type: 'advance', next: 'contacted' },
    'contacted':   { label: 'Contacted',             badge: 'stage-badge--contacted',  action: 'Qualify',        type: 'advance', next: 'qualified' },
    'qualified':   { label: 'Qualified',             badge: 'stage-badge--qualified',  action: 'Send Quotation', type: 'advance', next: 'quotation' },
    'requirement': { label: 'Requirement Received',  badge: 'stage-badge--requirement',action: 'Review',         type: 'log' },
    'quotation':   { label: 'Quotation Sent',        badge: 'stage-badge--quotation',  action: 'Follow up',      type: 'log' },
    'negotiation': { label: 'Negotiation',           badge: 'stage-badge--negotiation',action: 'Review',         type: 'log' },
    'won':         { label: 'Won',                   badge: 'stage-badge--won',        action: 'Allocate',       type: 'navigate', href: 'placeholder.html?module=Spaces' },
    'lost':        { label: 'Lost',                  badge: 'stage-badge--lost',       action: null }
  };

  const STAGE_ORDER = ['new-lead','contacted','qualified','requirement','quotation','negotiation','won','lost'];

  const stages = {
    'new-lead':    { count: 24, value: '₹ 32L - Value' },
    'contacted':   { count: 18, value: '₹ 24L - Value' },
    'qualified':   { count: 12, value: '₹ 18L - Value' },
    'requirement': { count: 10, value: '₹ 16L - Value' },
    'quotation':   { count: 9,  value: '₹ 14L - Value' },
    'negotiation': { count: 3,  value: '₹ 7L - Value' },
    'won':         { count: 6,  value: '₹ 9L - Value' },
    'lost':        { count: 4,  value: '₹ 5.1L lost' }
  };

  let opportunities = [
    { id: 'abc',    name: 'ABC Technologies',       requirement: '1,500 sqft Office',      stage: 'quotation',   value: '₹1.8L/month',  owner: 'Arun',    lastActivity: '2 days ago' },
    { id: 'kishore',name: 'Kishore Enterprises',    requirement: '4 Parking Slots',        stage: 'negotiation', value: '₹8,000/month', owner: 'Ram',     lastActivity: 'Today' },
    { id: 'silver', name: 'Silverline Exports',     requirement: '2,500 sqft Office',      stage: 'qualified',   value: '₹2.5L/month',  owner: 'Kishore', lastActivity: '1 day ago' },
    { id: 'prime',  name: 'Prime Capital Partners', requirement: '3,000 sqft + Parking',   stage: 'requirement', value: '₹3.2L/month',  owner: 'Arun',    lastActivity: '3 days ago' },
    { id: 'coral',  name: 'Coral Wave Media',       requirement: '1,500 sqft Office',      stage: 'won',         value: '₹1.73L/month', owner: 'Ram',     lastActivity: 'Today' },
    { id: 'nova',   name: 'Nova Retail',            requirement: '1,200 sqft Retail',      stage: 'contacted',   value: '₹1.2L/month',  owner: 'Priya',   lastActivity: '5 days ago' },
    { id: 'bloom',  name: 'Bloom Studio',           requirement: '800 sqft Studio',        stage: 'new-lead',    value: '₹65,000/month',owner: 'Kishore', lastActivity: 'Today' },
    { id: 'harbor', name: 'Harborview Capital',     requirement: '2,000 sqft Office',      stage: 'quotation',   value: '₹2.1L/month',  owner: 'Priya',   lastActivity: '4 days ago' },
    { id: 'zenith', name: 'Zenith Logistics',       requirement: '6 Parking Slots',        stage: 'qualified',   value: '₹12,000/month',owner: 'Ram',     lastActivity: '9 days ago' },
    { id: 'orbit',  name: 'Orbit Foods',            requirement: '1,800 sqft Warehouse',   stage: 'lost',        value: '₹95,000/month',owner: 'Arun',    lastActivity: '12 days ago' }
  ];

  /* Customer names open the Lead overview (business-hub-lead.html), which
     reads the full lead record from js/archive-data.js by these ids. */
  const LEAD_PAGES = { abc: 'abc-technologies', kishore: 'kishore-enterprises', silver: 'silverline-exports', prime: 'prime-capital-partners', coral: 'coral-wave-media', harbor: 'harborview-capital', zenith: 'zenith-logistics' };

  /* A lead deleted from its Lead overview (same tab session) drops out of the table. */
  try {
    const store = JSON.parse(window.sessionStorage.getItem('facilio.archive.v1') || '{}');
    const deleted = store.deleted || {};
    opportunities = opportunities.filter(o => !(LEAD_PAGES[o.id] && deleted['hub:' + LEAD_PAGES[o.id]]));
  } catch (e) { /* storage unavailable — show the full seeded table */ }

  let activeFilter = null;
  let leadCounter = 1;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function renderStages() {
    STAGE_ORDER.forEach((key) => {
      const el = document.querySelector(`[data-stage-card="${key}"]`);
      if (!el) return;
      el.querySelector('[data-stage-count]').textContent = stages[key].count;
      el.querySelector('[data-stage-value]').textContent = stages[key].value;
      el.classList.toggle('is-active', activeFilter === key);
    });
  }

  function badgeHtml(stageKey) {
    const meta = STAGE_META[stageKey];
    return `<span class="stage-badge ${meta.badge}">${meta.label}</span>`;
  }

  const KEBAB = '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>';
  function actionHtml(row) {
    const meta = STAGE_META[row.stage];
    const main = meta.action
      ? `<button type="button" class="action-pill" data-opp-action data-opp-id="${row.id}">${meta.action}</button>`
      : '<span class="opp-closed">Closed</span>';
    return `<div class="tv-act-cell">${main}<button type="button" class="tv-kebab" data-opp-menu="${row.id}" aria-label="More actions for ${row.name}" aria-haspopup="menu">${KEBAB}</button></div>`;
  }

  const tf = { q: '', owner: 'all', activity: 'all' };
  const pg = { page: 1, size: 5 };
  const daysAgo = (t) => { if (/today|just now/i.test(t)) return 0; const m = /(\d+)\s*day/.exec(t); return m ? Number(m[1]) : 99; };
  function visibleRows() {
    const q = tf.q.toLowerCase();
    return opportunities.filter((o) =>
      (!activeFilter || o.stage === activeFilter) &&
      (tf.owner === 'all' || o.owner === tf.owner) &&
      (tf.activity === 'all' || (tf.activity === 'today' ? daysAgo(o.lastActivity) === 0 : daysAgo(o.lastActivity) <= 7)) &&
      (!q || (o.name + ' ' + o.requirement).toLowerCase().includes(q)));
  }
  function renderTable() {
    const tbody = $('#opps-tbody');
    if (!tbody) return;
    const all = visibleRows();
    const pages = Math.max(1, Math.ceil(all.length / pg.size));
    if (pg.page > pages) pg.page = pages;
    const start = (pg.page - 1) * pg.size;
    const rows = all.slice(start, start + pg.size);
    renderPager(all.length, pages, start, rows.length);
    const clearBtn = $('#clear-filter');
    const filtered = !!(activeFilter || tf.q || tf.owner !== 'all' || tf.activity !== 'all');
    if (clearBtn) clearBtn.disabled = !filtered;
    const sf = $('#opps-stage-filter'); if (sf) sf.value = activeFilter || 'all';
    const lbl = $('#opps-count-label');
    if (lbl) lbl.textContent = filtered ? `Showing ${all.length} of ${opportunities.length} opportunities` : `Active Opportunities · ${opportunities.length}`;

    if (!rows.length) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="8">No opportunities match these filters. Try clearing them.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map((row) => `
      <tr data-opp-row="${row.id}">
        <td class="col-check"><input type="checkbox" data-row-check="${row.id}" /></td>
        <td class="cell-name">${LEAD_PAGES[row.id] ? `<a class="opp-name-link" href="business-hub-lead.html?lead=${LEAD_PAGES[row.id]}">${row.name}</a>` : row.name}</td>
        <td>${row.requirement}</td>
        <td>${badgeHtml(row.stage)}</td>
        <td class="cell-value">${row.value}</td>
        <td>${row.owner}</td>
        <td>${row.lastActivity}</td>
        <td class="cell-action">${actionHtml(row)}</td>
      </tr>
    `).join('');
  }

  function renderPager(total, pages, start, shown) {
    const range = $('#opps-range');
    if (range) range.textContent = total ? `${start + 1}–${start + shown} of ${total}` : '0 of 0';
    const box = $('#opps-pages'); if (!box) return;
    const chev = (d) => `<svg class="icon" viewBox="0 0 24 24"><path d="${d === 'l' ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
    let html = `<button type="button" class="opps-pager__arrow" data-page="${pg.page - 1}" ${pg.page === 1 ? 'disabled' : ''} aria-label="Previous page">${chev('l')}</button>`;
    for (let i = 1; i <= pages; i++) html += `<button type="button" data-page="${i}" class="${i === pg.page ? 'is-active' : ''}" aria-label="Page ${i}" ${i === pg.page ? 'aria-current="page"' : ''}>${i}</button>`;
    html += `<button type="button" class="opps-pager__arrow" data-page="${pg.page + 1}" ${pg.page === pages ? 'disabled' : ''} aria-label="Next page">${chev('r')}</button>`;
    box.innerHTML = html;
  }

  function renderHeadlineStat() {
    const el = $('[data-headline-stat="new-lead"]');
    if (el) el.textContent = stages['new-lead'].count;
  }

  function handleStageClick(key) {
    activeFilter = activeFilter === key ? null : key; pg.page = 1;
    renderStages();
    renderTable();
  }

  /* ---- Row "more" menu: View · Update status · Archive · Delete ---------- */
  let rowMenu = null, rowMenuBtn = null;
  function closeRowMenu() { if (rowMenu) rowMenu.remove(); rowMenu = null; if (rowMenuBtn) rowMenuBtn.classList.remove('is-open'); rowMenuBtn = null; }
  function placeMenu(k) {
    const r = k.getBoundingClientRect(); const mw = rowMenu.offsetWidth; const mh = rowMenu.offsetHeight;
    let top = r.bottom + 6; if (top + mh > window.innerHeight - 8) top = r.top - mh - 6;
    rowMenu.style.top = `${top + window.scrollY}px`; rowMenu.style.left = `${Math.max(8, r.right - mw) + window.scrollX}px`;
  }
  function removeRow(row) {
    opportunities = opportunities.filter((o) => o !== row);
    if (stages[row.stage]) stages[row.stage].count = Math.max(0, stages[row.stage].count - 1);
    renderStages(); renderHeadlineStat(); renderTable();
  }
  function openRowMenu(k) {
    const same = rowMenuBtn === k; closeRowMenu(); if (same) return;
    const row = opportunities.find((o) => o.id === k.dataset.oppMenu); if (!row) return;
    rowMenuBtn = k; k.classList.add('is-open');
    rowMenu = document.createElement('div'); rowMenu.className = 'tv-menu opp-menu'; rowMenu.setAttribute('role', 'menu');
    const main = () => {
      rowMenu.innerHTML = `<button type="button" role="menuitem" data-m="view">View</button>
        <button type="button" role="menuitem" data-m="status" class="opp-menu__sub">Update status <span aria-hidden="true">›</span></button>
        <button type="button" role="menuitem" data-m="archive">Archive</button><hr>
        <button type="button" role="menuitem" data-m="delete" class="is-danger">Delete</button>`;
    };
    const statusList = () => {
      rowMenu.innerHTML = `<button type="button" data-m="back" class="opp-menu__back">‹ Update status</button><hr>` +
        Object.keys(STAGE_META).map((key) => `<button type="button" role="menuitemradio" aria-checked="${key === row.stage}" data-stage="${key}" class="${key === row.stage ? 'is-current' : ''}">${STAGE_META[key].label}${key === row.stage ? ' <span class="opp-menu__tick">✓</span>' : ''}</button>`).join('');
      placeMenu(k);
    };
    main(); document.body.appendChild(rowMenu); placeMenu(k);
    rowMenu.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const st = ev.target.closest('[data-stage]');
      if (st) {
        const next = st.dataset.stage; closeRowMenu(); if (next === row.stage) return;
        if (stages[row.stage]) stages[row.stage].count = Math.max(0, stages[row.stage].count - 1);
        row.stage = next; if (stages[next]) stages[next].count += 1; row.lastActivity = 'Just now';
        renderStages(); renderHeadlineStat(); renderTable();
        Facilio.toast.success('Status updated', `${row.name} moved to "${STAGE_META[next].label}".`);
        return;
      }
      const b = ev.target.closest('[data-m]'); if (!b) return;
      const m = b.dataset.m;
      if (m === 'status') { statusList(); return; }
      if (m === 'back') { main(); placeMenu(k); return; }
      closeRowMenu();
      if (m === 'view') {
        if (LEAD_PAGES[row.id]) window.location.href = `business-hub-lead.html?lead=${LEAD_PAGES[row.id]}`;
        else Facilio.toast.info(row.name, `${row.requirement} · ${STAGE_META[row.stage].label} · ${row.value} · Owner ${row.owner}, last activity ${row.lastActivity.toLowerCase()}.`);
      } else if (m === 'archive') {
        Facilio.confirm({ title: 'Archive this lead?', message: `${row.name} will move to Archived data. You can restore it any time from Settings.`, confirmLabel: 'Archive', onConfirm: () => { removeRow(row); Facilio.toast.success('Archived', `${row.name} moved to Archived data.`); } });
      } else if (m === 'delete') {
        Facilio.confirm({ title: 'Delete this lead?', message: `${row.name} and its activity will be removed permanently. This can’t be undone.`, variant: 'danger', confirmLabel: 'Delete', onConfirm: () => { removeRow(row); Facilio.toast.success('Deleted', `${row.name} was removed from opportunities.`); } });
      }
    });
  }
  document.addEventListener('click', (e) => { if (rowMenu && !rowMenu.contains(e.target)) closeRowMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRowMenu(); });
  window.addEventListener('resize', closeRowMenu);
  window.addEventListener('scroll', () => { if (rowMenu && rowMenuBtn) placeMenu(rowMenuBtn); }, { passive: true });

  function handleOppAction(id) {
    const row = opportunities.find(o => o.id === id);
    if (!row) return;
    const meta = STAGE_META[row.stage];

    if (meta.type === 'navigate') {
      Facilio.toast.success('Opening Spaces', `Redirecting to space allocation for ${row.name}…`);
      setTimeout(() => { window.location.href = meta.href; }, 700);
      return;
    }

    if (row.stage === 'quotation' && LEAD_PAGES[row.id]) {
      window.location.href = `business-hub-lead.html?lead=${LEAD_PAGES[row.id]}&from=followup`;
      return;
    }

    if (meta.type === 'log') {
      row.lastActivity = 'Just now';
      Facilio.toast.success('Logged', `${meta.action} recorded for ${row.name}.`);
      renderTable();
      return;
    }

    if (meta.type === 'advance') {
      stages[row.stage].count = Math.max(0, stages[row.stage].count - 1);
      row.stage = meta.next;
      stages[row.stage].count += 1;
      row.lastActivity = 'Just now';
      const newMeta = STAGE_META[row.stage];
      Facilio.toast.success('Stage updated', `${row.name} moved to "${newMeta.label}".`);
      renderStages();
      renderHeadlineStat();
      renderTable();
    }
  }

  function openAddLeadModal() {
    $('#add-lead-overlay').classList.add('is-open');
    $('#lead-name').focus();
    $('#add-lead-error').style.display = 'none';
  }
  function closeAddLeadModal() {
    $('#add-lead-overlay').classList.remove('is-open');
    $('#add-lead-form').reset();
  }

  function submitAddLead(e) {
    e.preventDefault();
    const name = $('#lead-name').value.trim();
    const requirement = $('#lead-requirement').value.trim();
    const value = $('#lead-value').value.trim();
    const owner = $('#lead-owner').value;
    const errorEl = $('#add-lead-error');

    if (!name || !requirement || !value) {
      errorEl.textContent = 'Please fill in the customer name, requirement and estimated value.';
      errorEl.style.display = 'flex';
      return;
    }

    const id = 'lead-' + (leadCounter++);
    opportunities.unshift({ id, name, requirement, stage: 'new-lead', value, owner, lastActivity: 'Just now' });
    stages['new-lead'].count += 1;

    closeAddLeadModal();
    activeFilter = null;
    renderStages();
    renderHeadlineStat();
    renderTable();
    Facilio.toast.success('Lead created', `${name} was added to New Leads.`);
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderStages();
    renderTable();

    $$('[data-stage-card]').forEach((el) => {
      el.addEventListener('click', () => handleStageClick(el.dataset.stageCard));
    });

    const clearBtn = $('#clear-filter');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      activeFilter = null; tf.q = ''; tf.owner = 'all'; tf.activity = 'all';
      $('#opps-search').value = ''; $('#opps-owner-filter').value = 'all'; $('#opps-activity-filter').value = 'all';
      renderStages(); renderTable();
    });
    const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
    on('#opps-search', 'input', (e) => { tf.q = e.target.value.trim(); pg.page = 1; renderTable(); });
    on('#opps-page-size', 'change', (e) => { pg.size = Number(e.target.value); pg.page = 1; renderTable(); });
    on('#opps-pages', 'click', (e) => { const b = e.target.closest('[data-page]'); if (!b || b.disabled) return; pg.page = Number(b.dataset.page); renderTable(); });
    on('#opps-owner-filter', 'change', (e) => { tf.owner = e.target.value; pg.page = 1; renderTable(); });
    on('#opps-activity-filter', 'change', (e) => { tf.activity = e.target.value; pg.page = 1; renderTable(); });
    on('#opps-stage-filter', 'change', (e) => { activeFilter = e.target.value === 'all' ? null : e.target.value; pg.page = 1; renderStages(); renderTable(); });
    on('#opps-export', 'click', () => {
      const rows = visibleRows(); /* all filtered rows, every page */
      const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
      const csv = [['Customer', 'Requirement', 'Stage', 'Value', 'Owner', 'Last activity'], ...rows.map((o) => [o.name, o.requirement, STAGE_META[o.stage].label, o.value, o.owner, o.lastActivity])].map((r) => r.map(q).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'active-opportunities.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (err) {}
      Facilio.toast.success('Exported', `${rows.length} opportunit${rows.length === 1 ? 'y' : 'ies'} saved as active-opportunities.csv`);
    });

    const tbody = $('#opps-tbody');
    if (tbody) {
      tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-opp-action]');
        if (btn) handleOppAction(btn.dataset.oppId);
        const k = e.target.closest('[data-opp-menu]');
        if (k) { e.stopPropagation(); openRowMenu(k); }
      });
    }

    const addLeadBtn = $('#open-add-lead');
    if (addLeadBtn) addLeadBtn.addEventListener('click', openAddLeadModal);
    const cancelBtn = $('#cancel-add-lead');
    if (cancelBtn) cancelBtn.addEventListener('click', closeAddLeadModal);
    const overlay = $('#add-lead-overlay');
    if (overlay) overlay.addEventListener('click', (e) => { if (e.target === overlay) closeAddLeadModal(); });
    const form = $('#add-lead-form');
    if (form) form.addEventListener('submit', submitAddLead);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay) closeAddLeadModal(); });
  });
})();

/* ---- Active Opportunities: expand / collapse (icon or double-click) ----- */
(function () {
  const panel = document.getElementById('opps-panel'); const btn = document.getElementById('opps-expand');
  if (!panel || !btn) return;
  const app = document.getElementById('bh-app');
  const EXP = '<svg class="icon" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  const COL = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  const size = document.getElementById('opps-page-size');
  let prev = null;
  function toggle() {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on)); btn.innerHTML = on ? COL : EXP;
    btn.title = on ? 'Collapse (or double-click the table)' : 'Expand (or double-click the table)';
    btn.setAttribute('aria-label', on ? 'Collapse table' : 'Expand table');
    app.classList.toggle('is-tv-focus', on); panel.classList.toggle('is-expanded', on);
    if (size) { if (on) { prev = size.value; size.value = '20'; } else if (prev) size.value = prev; size.dispatchEvent(new Event('change')); }
    if (window.Facilio && Facilio.motion) Facilio.motion.swap(panel);
    if (on) { [document.scrollingElement, document.querySelector('.content'), document.querySelector('.main')].forEach((el) => { if (el && el.scrollTop) el.scrollTo({ top: 0, behavior: 'smooth' }); }); }
    else panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  btn.addEventListener('click', toggle);
  panel.addEventListener('dblclick', (e) => {
    if (e.target.closest('input, select, button, a, label')) return;
    try { window.getSelection().removeAllRanges(); } catch (err) {}
    toggle();
  });
})();

/* ---- KPI cards: animation master — click filters Active Opportunities by stage */
(function () {
  const cards = Array.from(document.querySelectorAll('#bh-app [data-kpi]'));
  const sel = document.getElementById('opps-stage-filter');
  const panel = document.getElementById('opps-panel');
  if (!cards.length || !sel || !panel) return;
  cards.forEach((c, i) => {
    c.classList.add('kpi-pro'); c.style.setProperty('--am-i', i); c.setAttribute('role', 'button'); c.tabIndex = 0;
    c.addEventListener('click', (e) => {
      if (e.target.closest('a')) return; /* the pill keeps its own link */
      const k = c.dataset.kpi;
      const on = k !== 'all' && !c.classList.contains('is-active');
      cards.forEach((x) => x.classList.toggle('is-active', on && x === c));
      sel.value = on ? k : 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      panel.classList.remove('is-revealing-pro'); void panel.offsetWidth; panel.classList.add('is-revealing-pro');
      setTimeout(() => panel.classList.remove('is-revealing-pro'), 900);
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } });
  });
  sel.addEventListener('change', (e) => { if (e.isTrusted) cards.forEach((x) => x.classList.remove('is-active')); });
  const clr = document.getElementById('clear-filter'); if (clr) clr.addEventListener('click', () => cards.forEach((x) => x.classList.remove('is-active')));
  if (window.Facilio && Facilio.motion) Facilio.motion.init(document.getElementById('bh-app'));
})();
