/* ==========================================================================
   FACILIO — 17 · System - Archive records: page behaviour
   One file for the three archive pages; each page's root element carries
   data-archive-page="overview" | "leads" | "lead" and only that init runs.
   Data + session store: js/archive-data.js (window.FacilioArchive).
   ========================================================================== */

(function () {
  const A = window.FacilioArchive;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls) => `<svg class="icon${cls ? ' ' + cls : ''}"><use href="#${id}"></use></svg>`;
  const badge = (label) => `<span class="arc-badge ${A.STAGE_META[label] || 'arc-badge--requirement'}">${esc(label)}</span>`;
  const chatUrl = (l) => 'business-hub-communication.html?chat=' + encodeURIComponent(l.chatId || (l.id === 'abc-technologies' ? 'arun-kumar' : l.id)) +
    '&name=' + encodeURIComponent(l.contact) + '&phone=' + encodeURIComponent(l.phone) + '&from=lead';

  /* Shared kebab/dropdown behaviour: one open at a time, outside click and
     Escape close it. Menus are re-rendered with the table, so delegate. */
  function closeMenus(except) {
    $$('.arc-kebab-wrap .dropdown-menu.is-open, .arc-assign-wrap .dropdown-menu.is-open').forEach((m) => {
      if (m !== except) {
        m.classList.remove('is-open');
        const t = m.parentElement.querySelector('[aria-expanded]');
        if (t) t.setAttribute('aria-expanded', 'false');
      }
    });
  }
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-menu-trigger]');
    if (trigger) {
      e.stopPropagation();
      const menu = trigger.parentElement.querySelector('.dropdown-menu');
      const willOpen = !menu.classList.contains('is-open');
      closeMenus(menu);
      menu.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) { const first = menu.querySelector('button'); if (first) first.focus(); }
      return;
    }
    if (!e.target.closest('.dropdown-menu')) closeMenus();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  /* ======================================================================
     Archive overview — module cards + Archived / Deleted tabs
     ====================================================================== */
  function initOverview(root) {
    let tab = (location.hash || '').replace('#', '') === 'deleted' ? 'deleted' : 'archived';

    function counts() {
      return A.MODULES.map((m) => ({
        ...m,
        archived: m.key === 'leads' ? A.archivedLeadCount() : m.archived,
        deleted: m.key === 'leads' ? A.deletedLeadCount() : m.deleted
      }));
    }

    function render() {
      const list = counts();
      $('[data-total="archived"]', root).textContent = list.reduce((s, m) => s + m.archived, 0);
      $('[data-total="deleted"]', root).textContent = list.reduce((s, m) => s + m.deleted, 0);
      $$('[data-arc-tab]', root).forEach((b) => {
        const on = b.dataset.arcTab === tab;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      $('#arc-module-grid', root).innerHTML = list.map((m) => {
        const n = m[tab];
        return `<button type="button" class="arc-module${n === 0 ? ' is-empty' : ''}" data-module="${m.key}" aria-label="${esc(m.name)}: ${n} ${tab}">
          <span class="arc-module__left"><span class="arc-module__icon">${icon(m.icon)}</span><span class="arc-module__name">${esc(m.name)}</span></span>
          <span class="arc-module__count">${n}</span>
        </button>`;
      }).join('');
    }

    root.addEventListener('click', (e) => {
      const t = e.target.closest('[data-arc-tab]');
      if (t) { tab = t.dataset.arcTab; history.replaceState(null, '', tab === 'deleted' ? '#deleted' : location.pathname); render(); return; }
      const card = e.target.closest('[data-module]');
      if (!card) return;
      const m = counts().find((x) => x.key === card.dataset.module);
      if (tab === 'deleted') {
        Facilio.toast.info(`Deleted ${m.name.toLowerCase()}`, `${m.deleted} ${m.name.toLowerCase()} deleted in the last 30 days. Deleted records can't be restored from here.`);
        return;
      }
      if (m.key === 'leads') { location.href = 'settings-archive-leads.html'; return; }
      Facilio.toast.info(`Archived ${m.name.toLowerCase()}`, `The ${m.name} archive isn't built in this prototype yet — open Leads to try the restore flow.`);
    });

    render();
  }

  /* ======================================================================
     Archived Leads table
     ====================================================================== */
  function initLeads(root) {
    const state = { stage: '', date: '', q: '', page: 1, rows: 10 };
    const stageSel = $('#arc-filter-stage');
    A.STATUS_OPTIONS.filter((s) => s !== 'Waiting for Confirmation').forEach((s) => {
      stageSel.insertAdjacentHTML('beforeend', `<option value="${esc(s)}">${esc(s)}</option>`);
    });

    function filtered() {
      const q = state.q.trim().toLowerCase();
      return A.archived().filter((l) => {
        if (state.stage && A.stageOf(l) !== state.stage) return false;
        if (state.date && l.archivedOn < state.date) return false;
        if (q && !(l.company + ' ' + l.contact + ' ' + l.requirement + ' ' + l.owner).toLowerCase().includes(q)) return false;
        return true;
      });
    }

    function render() {
      const rows = filtered();
      const pages = Math.max(1, Math.ceil(rows.length / state.rows));
      state.page = Math.min(state.page, pages);
      const slice = rows.slice((state.page - 1) * state.rows, state.page * state.rows);
      $('#arc-showing').textContent = `Showing ${rows.length} lead${rows.length === 1 ? '' : 's'}`;

      const body = $('#arc-leads-body');
      if (!rows.length) {
        const none = A.archivedLeadCount() === 0;
        body.innerHTML = `<tr><td colspan="8" style="padding:0;"><div class="arc-empty">
          <strong>${none ? 'No archived leads' : 'No leads match these filters'}</strong>
          ${none ? 'Every archived lead has been restored or deleted.' : 'Try a different status, date or search term.'}
          <div>${none ? '<a class="btn" href="settings-archive.html">Back to Archive</a>' : '<button type="button" class="btn" data-clear>Clear filters</button>'}</div>
        </div></td></tr>`;
      } else {
        body.innerHTML = slice.map((l) => `
          <tr>
            <td class="t-strong t-customer"><a href="settings-archive-lead.html?lead=${l.id}">${esc(l.company)}</a><span class="t-sub">${esc(l.contact)}</span></td>
            <td>${esc(l.requirement)}</td>
            <td>${badge(A.stageOf(l))}</td>
            <td class="t-strong">${esc(l.value)}</td>
            <td>${esc(l.owner)}</td>
            <td>${esc(l.lastActivity)}</td>
            <td><span class="arc-badge arc-badge--archived">Archived</span></td>
            <td><div class="arc-row-actions">
              <a class="arc-view-btn" href="settings-archive-lead.html?lead=${l.id}">${icon('i-eye')} View</a>
              <div class="arc-kebab-wrap">
                <button type="button" class="arc-kebab" data-menu-trigger aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${esc(l.company)}">${icon('i-more-vertical')}</button>
                <div class="dropdown-menu" role="menu">
                  <button type="button" role="menuitem" data-row-action="view" data-id="${l.id}">${icon('i-eye')} View overview</button>
                  <button type="button" role="menuitem" data-row-action="restore" data-id="${l.id}">${icon('i-rotate-ccw')} Restore</button>
                  <button type="button" role="menuitem" class="is-danger" data-row-action="delete" data-id="${l.id}">${icon('i-trash-2')} Delete</button>
                </div>
              </div>
            </div></td>
          </tr>`).join('');
      }

      // Pagination
      const btns = [`<button type="button" class="arc-pager__arrow" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Previous page"><svg class="icon" style="transform:scaleX(-1)"><use href="#i-chev-right"></use></svg></button>`];
      for (let p = 1; p <= pages; p++) btns.push(`<button type="button" data-page="${p}" class="${p === state.page ? 'is-active' : ''}" ${p === state.page ? 'aria-current="page"' : ''}>${p}</button>`);
      btns.push(`<button type="button" class="arc-pager__arrow" data-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''} aria-label="Next page">${icon('i-chev-right')}</button>`);
      $('#arc-pages').innerHTML = btns.join('');
    }

    function clearFilters() {
      Object.assign(state, { stage: '', date: '', q: '', page: 1 });
      stageSel.value = ''; $('#arc-filter-date').value = ''; $('#arc-search').value = '';
      render();
    }

    stageSel.addEventListener('change', () => { state.stage = stageSel.value; state.page = 1; render(); });
    $('#arc-filter-date').addEventListener('change', (e) => { state.date = e.target.value; state.page = 1; render(); });
    $('#arc-search').addEventListener('input', (e) => { state.q = e.target.value; state.page = 1; render(); });
    $('#arc-rows').addEventListener('change', (e) => { state.rows = Number(e.target.value); state.page = 1; render(); });
    $('#arc-clear').addEventListener('click', clearFilters);
    $('#arc-export').addEventListener('click', () => {
      Facilio.toast.info('Export pdf', `${filtered().length} archived leads are ready to export — PDF generation isn't connected in this prototype.`);
    });

    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-clear]')) { clearFilters(); return; }
      const pg = e.target.closest('[data-page]');
      if (pg && !pg.disabled) { state.page = Number(pg.dataset.page); render(); return; }
      const act = e.target.closest('[data-row-action]');
      if (!act) return;
      closeMenus();
      const l = A.byId(act.dataset.id);
      if (act.dataset.rowAction === 'view') location.href = `settings-archive-lead.html?lead=${l.id}`;
      if (act.dataset.rowAction === 'restore') location.href = `settings-archive-lead.html?lead=${l.id}&action=restore`;
      if (act.dataset.rowAction === 'delete') {
        Facilio.confirm({
          variant: 'danger', title: `Delete ${l.contact}?`, confirmLabel: 'Delete lead',
          message: `This permanently removes ${l.contact} (${l.company}) and their chat, quotations and Q&A from the archive. You can't undo this.`,
          onConfirm() { A.remove(l.id); render(); Facilio.toast.success('Lead deleted', `${l.contact} was permanently deleted.`); }
        });
      }
    });

    render();
  }

  /* ======================================================================
     Lead overview
     ====================================================================== */
  function initLead(root) {
    const params = new URLSearchParams(location.search);
    const l = A.byId(params.get('lead') || 'abc-technologies');
    /* Two entry points share this screen: Settings → Archived data (archived
       lead, Restore CTA) and Business Hub → Sales Pipeline (active lead,
       Follow Up CTA). The hub copy keeps its own session state ("hub:" keys)
       so changing one never changes the other. */
    const hub = root.dataset.leadMode === 'hub';
    const key = l ? (hub ? 'hub:' + l.id : l.id) : null;
    const restoredInfo = () => (hub ? null : A.restoredInfo(l.id));
    const listUrl = hub ? 'business-hub.html' : 'settings-archive-leads.html';
    const mount = $('#arc-lead-root');

    if (!l || A.isDeleted(key)) {
      $('#arc-page-title').textContent = 'Lead not found';
      $('#arc-crumb-name').textContent = 'Not found';
      mount.innerHTML = `<div class="arc-card arc-not-found"><h2>${l ? 'This lead was deleted' : hub ? 'This lead doesn’t exist' : 'This lead isn’t in the archive'}</h2>
        <p>${l ? `${esc(l.contact)} was permanently deleted${hub ? '' : ", so there's nothing left to restore"}.` : `Check the link, or pick a lead from the ${hub ? 'Sales Pipeline' : 'Archived Leads table'}.`}</p>
        <a class="arc-btn-sq arc-btn-sq--primary" href="${listUrl}">Back to ${hub ? 'Sales Pipeline' : 'Archived Leads'}</a></div>`;
      return;
    }

    document.title = `FACILIO — ${l.contact}`;
    $('#arc-page-title').textContent = l.contact;
    $('#arc-crumb-name').textContent = l.contact;

    const questions = A.questionsFor(l, key);
    const ai = A.aiFor(l);
    let assigned = null;
    let marked = false;

    function render() {
      const restored = restoredInfo();
      const status = A.statusOf(l, key);
      const r = l.req;
      const aiHidden = A.isAiDismissed(key);

      mount.innerHTML = `
        ${restored ? `<div class="arc-banner arc-banner--restored" role="status" style="margin-bottom:16px;">${icon('i-check-circle')}<span><strong>${esc(l.contact)} was restored.</strong> ${esc(restored.items.join(', '))} ${restored.items.length === 1 ? 'is' : 'are'} back with the lead in the Sales Pipeline. <a href="business-hub.html">Open Business Hub</a></span></div>` : ''}

        <div style="display:flex;flex-direction:column;gap:24px;">
        <section class="arc-card arc-spotlight" aria-label="Lead summary">
          <div class="arc-spotlight__id">
            <span class="arc-avatar">${esc(A.initials(l.contact))}</span>
            <div>
              <div class="arc-spotlight__title"><strong>${esc(l.contact)}</strong><span>·</span><span>${esc(l.company)}</span></div>
              <div class="arc-spotlight__meta">
                <span>Lead ID: ${esc(l.leadId)}</span><span class="sep">|</span><span>Added: ${esc(l.added)}</span><span class="sep">|</span>
                <button type="button" class="arc-mark-btn${marked ? ' is-done' : ''}" id="arc-mark">${icon('i-check')} ${marked ? 'Marked as lead' : 'Mark as lead'}</button>
                <span class="arc-status-badge ${A.STAGE_META[status] || 'arc-badge--waiting'}" id="arc-status-badge">${esc(status)}</span>
                ${restored ? '<span class="arc-badge arc-badge--restored" style="font-size:12px;padding:3px 9px;">Restored</span>' : ''}
              </div>
            </div>
          </div>
          <div class="arc-spotlight__actions">
            <button type="button" class="arc-btn-sq arc-btn-sq--ghost" id="arc-edit">Edit</button>
            ${hub
              ? `<button type="button" class="arc-btn-sq arc-btn-sq--primary" id="arc-followup" style="min-width:152px;">Update status</button>`
              : restored
                ? `<button type="button" class="arc-btn-sq arc-btn-sq--primary" disabled>${icon('i-check')} Restored</button>`
                : `<button type="button" class="arc-btn-sq arc-btn-sq--primary" id="arc-restore-open">Restore</button>`}
            <div class="arc-kebab-wrap">
              <button type="button" class="arc-kebab" data-menu-trigger aria-haspopup="menu" aria-expanded="false" aria-label="More lead actions">${icon('i-more-vertical')}</button>
              <div class="dropdown-menu" role="menu" style="min-width:180px;">
                <button type="button" role="menuitem" data-lead-action="status">${icon('i-edit')} Update status</button>
                <button type="button" role="menuitem" data-lead-action="history">${icon('i-history')} Show history</button>
                <button type="button" role="menuitem" class="is-danger" data-lead-action="delete">${icon('i-trash-2')} Delete</button>
              </div>
            </div>
          </div>
        </section>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <section class="arc-card">
            <div class="arc-section-head">${icon('i-user')}<h2>Lead Profile Overview</h2></div>
            <div class="arc-info-cols">
              <dl style="margin:0;">
                <div class="arc-info-row"><dt>Full Name</dt><dd>${esc(l.contact)}</dd></div>
                <div class="arc-info-row"><dt>Designation</dt><dd>${esc(l.designation)}</dd></div>
                <div class="arc-info-row"><dt>Phone Number</dt><dd class="is-link"><a href="tel:${esc(l.phone.replace(/\s/g, ''))}">${esc(l.phone)}</a></dd></div>
                <div class="arc-info-row"><dt>Email Address</dt><dd class="is-link"><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></dd></div>
              </dl>
              <dl style="margin:0;">
                <div class="arc-info-row"><dt>Source</dt><dd>${esc(l.source)}</dd></div>
                <div class="arc-info-row"><dt>Lead Owner</dt><dd>${esc(assigned || l.owner)}</dd></div>
                <div class="arc-info-row"><dt>Added Date</dt><dd>${esc(l.added)}</dd></div>
                <div class="arc-info-row"><dt>Last Contacted</dt><dd>${esc(l.lastContacted)}</dd></div>
              </dl>
            </div>
          </section>

          <section class="arc-card">
            <div class="arc-section-head">${icon('i-settings')}<h2>Space &amp; Facility Requirements</h2></div>
            <div class="arc-req-grid">
              ${[['i-ruler', 'Required Area', r.area], ['i-building', 'Intended Purpose', r.purpose], ['i-map-pin', 'Preferred Location', r.location],
                 ['i-layers', 'Floor Preference', r.floor], ['i-car', 'Parking Allotment', r.parking], ['i-calendar', 'Target Move-In', r.moveIn]]
                .map(([ic, k, v]) => `<div class="arc-req-item">${icon(ic)}<div><small>${k}</small><b>${esc(v)}</b></div></div>`).join('')}
              <div class="arc-req-item arc-req-item--full">${icon('i-wallet')}<div><small>Allocated Budget Bracket</small><b>${esc(r.budget)}</b></div></div>
            </div>
          </section>

          <section class="arc-card">
            <div class="arc-section-head" style="margin-bottom:16px;">${icon('i-spaces')}<h2>Proposed Spaces</h2>
              <button type="button" class="arc-propose-btn" id="arc-propose">${icon('i-plus')} Propose Space</button></div>
            ${l.spaces.length ? `<div class="arc-space-row">${l.spaces.map((s) => `
              <div class="arc-space">
                <div class="arc-space__top"><span class="arc-space__code">${esc(s.code)}</span><span class="arc-space__avail">Available</span></div>
                <div class="arc-space__specs"><b>${esc(s.size)} · ${esc(s.floor)}</b><span>Proposed on ${esc(s.proposedOn)}</span></div>
                <div class="arc-space__foot"><b>${esc(s.price)}</b><button type="button" data-space="${esc(s.code)}">View Details</button></div>
              </div>`).join('')}</div>`
              : '<p style="font-family:var(--font-ui);font-size:13px;color:var(--color-text-faint);margin:0;">No spaces were proposed before this lead was archived.</p>'}
          </section>

          <section class="arc-ai${aiHidden ? '' : ''}" id="arc-ai" ${aiHidden ? 'hidden' : ''} aria-label="AI suggestion">
            <div class="arc-ai__head">${icon('i-sparkle')}<h2>AI suggested</h2>
              <button type="button" class="arc-ai__dismiss" id="arc-ai-dismiss" aria-label="Dismiss AI suggestion">${icon('i-x')} Dismiss</button></div>
            <div class="arc-ai__card">
              <span class="arc-ai__accent"></span>
              <div class="arc-ai__body"><b>${esc(ai.title)}</b><p>${esc(ai.text)}</p></div>
              <div class="arc-assign-wrap">
                <button type="button" class="arc-assign" data-open-assign aria-haspopup="dialog">${assigned ? 'Assigned: ' + esc(assigned) : 'Assign salesperson'} ${icon('i-arrow-right')}</button>
              </div>
            </div>
          </section>
          <p class="arc-ai-restore" id="arc-ai-restore" style="${aiHidden ? 'display:block;' : ''}">AI suggestion hidden. <button type="button" id="arc-ai-undo">Show it again</button></p>

          <section class="arc-card" aria-label="Communication and customer questions">
            <div class="arc-channel"><span>Communication channel</span>
              <a class="arc-wa-btn" href="${chatUrl(l)}" aria-label="Open WhatsApp chat with ${esc(l.contact)}"><span class="arc-wa-btn__logo">${icon('i-whatsapp')}</span>WhatsApp</a></div>
            <div class="arc-qa-head">${icon('i-notebook')}<h2>Customer Questions &amp; Direct Responses</h2></div>
            <div class="arc-qa-grid">
              ${questions.slice(0, 4).map(([q, a]) => `<div class="arc-qa"><b>Q: ${esc(q)}</b><p>${esc(a)}</p></div>`).join('')}
            </div>
            <button type="button" class="arc-showall" id="arc-showall">Show all questions ${icon('i-arrow-right')}</button>
          </section>
        </div>
        </div>`;
    }

    /* ---------- Restore modal ---------- */
    const restoreItems = () => [
      { key: 'chat', icon: 'i-whatsapp', wa: true, title: 'WhatsApp chat', desc: `Full conversation with ${l.contact}`, count: `${l.counts.chat} messages`, n: l.counts.chat },
      { key: 'quotations', icon: 'i-file-text', title: 'Quotations sent', desc: l.spaces.length ? `For ${l.spaces.map((s) => s.code).join(', ')}` : 'Price proposals shared', count: `${l.counts.quotations} quotation${l.counts.quotations === 1 ? '' : 's'}`, n: l.counts.quotations },
      { key: 'spaces', icon: 'i-spaces', title: 'Proposed spaces', desc: l.spaces.map((s) => `${s.code} · ${s.size}`).join(', '), count: `${l.spaces.length} space${l.spaces.length === 1 ? '' : 's'}`, n: l.spaces.length },
      { key: 'qa', icon: 'i-notebook', title: 'Questions & answers', desc: 'Customer responses captured on WhatsApp', count: `${questions.length} responses`, n: questions.length },
      { key: 'notes', icon: 'i-edit', title: 'Notes & activity timeline', desc: 'Follow-ups, calls and internal notes', count: `${l.counts.notes} entries`, n: l.counts.notes },
      { key: 'docs', icon: 'i-paperclip', title: 'Documents', desc: l.source === 'Business Card' ? 'Business card scan' : 'Attached files', count: `${l.counts.docs} file${l.counts.docs === 1 ? '' : 's'}`, n: l.counts.docs }
    ].filter((i) => i.n > 0);

    let restoring = false;
    const restoreOverlay = $('#arc-restore-modal');

    function openRestore() {
      if (restoredInfo()) return;
      $('#arc-restore-title').textContent = `Restore ${l.contact}?`;
      $('#arc-restore-sub').textContent = 'Tick the data you want to bring back with this lead.';
      $('#arc-restore-avatar').textContent = A.initials(l.contact);
      $('#arc-restore-name').textContent = l.contact;
      $('#arc-restore-meta').textContent = `${l.company} · Archived ${A.formatDate(l.archivedOn)} by ${l.archivedBy}`;
      $('#arc-restore-list').innerHTML = restoreItems().map((i) => `
        <label class="arc-check is-checked">
          <input type="checkbox" value="${i.key}" data-label="${esc(i.title)}" data-count="${esc(i.count)}" checked />
          <span class="arc-check__icon${i.wa ? ' arc-check__icon--wa' : ''}">${icon(i.icon)}</span>
          <span class="arc-check__body"><b>${esc(i.title)}</b><span>${esc(i.desc)}</span></span>
          <span class="arc-check__count">${esc(i.count)}</span>
        </label>`).join('');
      $('#arc-restore-all').checked = true;
      $('#arc-restore-all').indeterminate = false;
      $('#arc-restore-form').style.display = '';
      $('#arc-restore-progress').classList.remove('is-active');
      $('#arc-restore-foot').style.display = '';
      syncRestore();
      Facilio.modal.open('arc-restore-modal');
      setTimeout(() => $('#arc-restore-confirm').focus(), 50);
    }

    function syncRestore() {
      const boxes = $$('#arc-restore-list input');
      const on = boxes.filter((b) => b.checked);
      boxes.forEach((b) => b.closest('.arc-check').classList.toggle('is-checked', b.checked));
      const all = $('#arc-restore-all');
      all.checked = on.length === boxes.length;
      all.indeterminate = on.length > 0 && on.length < boxes.length;
      const note = $('#arc-restore-note');
      note.classList.toggle('is-warning', on.length === 0);
      note.textContent = on.length === 0
        ? 'Nothing ticked — only the lead profile will be restored.'
        : `${on.length} of ${boxes.length} data sets will be restored along with the lead profile.`;
      $('#arc-restore-confirm').innerHTML = `${icon('i-rotate-ccw')} ${on.length === 0 ? 'Restore profile only' : 'Restore'}`;
    }

    function closeRestore() { if (!restoring) Facilio.modal.close('arc-restore-modal'); }

    function runRestore() {
      const picked = $$('#arc-restore-list input:checked').map((b) => ({ label: b.dataset.label, count: b.dataset.count }));
      const steps = [{ label: 'Lead profile', count: l.company }].concat(picked, [{ label: 'Moving lead back to the Sales Pipeline', count: '' }]);
      restoring = true;
      $('#arc-restore-form').style.display = 'none';
      $('#arc-restore-foot').style.display = 'none';
      $('#arc-restore-title').textContent = `Restoring ${l.contact}`;
      $('#arc-restore-sub').textContent = 'Keep this window open — it takes a few seconds.';
      $('#arc-restore-progress').classList.add('is-active');
      $('#arc-progress-steps').innerHTML = steps.map((s, i) => `<li class="arc-step" data-step="${i}"><span class="arc-step__dot">${icon('i-check')}</span>${esc(s.label)}${s.count ? ` <span style="color:var(--color-text-faint);">· ${esc(s.count)}</span>` : ''}</li>`).join('');

      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const stepMs = reduce ? 250 : 650;
      let i = 0;
      const setPct = (p) => {
        $('#arc-progress-fill').style.width = p + '%';
        $('#arc-progress-pct').textContent = p + '%';
        $('#arc-progress-bar').setAttribute('aria-valuenow', String(p));
      };
      setPct(0);
      $('#arc-progress-label').textContent = 'Restoring…';
      (function next() {
        if (i > 0) $(`[data-step="${i - 1}"]`).classList.replace('is-running', 'is-done');
        if (i === steps.length) {
          setPct(100);
          $('#arc-progress-label').textContent = 'Restore complete';
          setTimeout(() => {
            restoring = false;
            Facilio.modal.close('arc-restore-modal');
            A.restore(l.id, picked.length ? picked.map((p) => p.label) : ['Lead profile']);
            render();
            Facilio.toast.success('Lead restored', `${l.contact} successfully restored${picked.length ? ` with ${picked.length} data set${picked.length === 1 ? '' : 's'}` : ''}.`);
            window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
          }, reduce ? 150 : 550);
          return;
        }
        $(`[data-step="${i}"]`).classList.add('is-running');
        setPct(Math.round((i / steps.length) * 100));
        i += 1;
        setTimeout(next, stepMs);
      })();
    }

    if (restoreOverlay) {
      $('#arc-restore-list').addEventListener('change', syncRestore);
      $('#arc-restore-all').addEventListener('change', (e) => {
        $$('#arc-restore-list input').forEach((b) => { b.checked = e.target.checked; });
        syncRestore();
      });
      $('#arc-restore-confirm').addEventListener('click', runRestore);
      $$('[data-restore-close]').forEach((b) => b.addEventListener('click', closeRestore));
      // While restoring, the shared modal's backdrop-click and Escape handlers must not close it.
      restoreOverlay.addEventListener('click', (e) => {
        if (e.target === restoreOverlay) { e.stopPropagation(); closeRestore(); }
      });
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && restoreOverlay.classList.contains('is-open')) { e.stopImmediatePropagation(); closeRestore(); }
      }, true);
    }

    /* ---------- Update status ---------- */
    function openStatus() {
      const current = A.statusOf(l, key);
      $('#arc-status-sub').textContent = `Current status: ${current}`;
      $('#arc-status-options').innerHTML = A.STATUS_OPTIONS.map((s) => `
        <label class="arc-status-opt"><input type="radio" name="arc-status" value="${esc(s)}" ${s === current ? 'checked' : ''} /><span>${esc(s)}</span></label>`).join('');
      $('#arc-status-note').value = '';
      Facilio.modal.open('arc-status-modal');
    }
    $('#arc-status-save').addEventListener('click', () => {
      const picked = $('#arc-status-options input:checked');
      if (!picked || picked.value === A.statusOf(l, key)) {
        Facilio.toast.warning('Pick a new status', `${l.contact} is already “${A.statusOf(l, key)}”.`);
        return;
      }
      A.setStatus(key, picked.value, $('#arc-status-note').value.trim());
      Facilio.modal.close('arc-status-modal');
      render();
      Facilio.toast.success('Status updated', `${l.contact} is now “${picked.value}”.`);
    });

    /* ---------- History drawer ---------- */
    const drawer = $('#arc-history');
    const drawerOverlay = $('#arc-history-overlay');
    function baseHistory() {
      const items = [
        { kind: 'archived', ic: 'i-archive', title: `Archived by ${l.archivedBy}`, text: l.reason + '.', when: A.formatDate(l.archivedOn) },
        { kind: '', ic: 'i-whatsapp', title: 'Last follow-up on WhatsApp', text: `${l.owner} messaged ${l.contact}.`, when: l.lastContacted }
      ];
      if (l.counts.quotations && l.spaces[0]) items.push({ kind: '', ic: 'i-file-text', title: 'Quotation sent', text: `${l.spaces[0].code} at ${l.spaces[0].price}.`, when: l.spaces[0].proposedOn });
      if (l.spaces.length) items.push({ kind: '', ic: 'i-spaces', title: 'Spaces proposed', text: l.spaces.map((s) => `${s.code} (${s.size})`).join(', ') + '.', when: l.spaces[0].proposedOn });
      items.push({ kind: '', ic: 'i-notebook', title: 'Requirement captured', text: `${l.req.area} · ${l.req.purpose} · ${l.req.budget}.`, when: l.added });
      items.push({ kind: '', ic: 'i-user', title: `Lead created from ${l.source}`, text: `Assigned to ${l.owner}.`, when: l.added });
      return items;
    }
    function openHistory() {
      const session = A.historyOf(key).map((h) => ({
        kind: h.kind, ic: h.kind === 'restored' ? 'i-rotate-ccw' : h.kind === 'status' ? 'i-edit' : 'i-user', title: h.title, text: h.text,
        when: A.formatDate(h.at.slice(0, 10)) + ', ' + new Date(h.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) + ' · Kumar (Admin)'
      }));
      $('#arc-history-sub').textContent = `${l.contact} · ${l.company}`;
      $('#arc-history-list').innerHTML = session.concat(baseHistory()).map((h) => `
        <li class="arc-tl${h.kind ? ' arc-tl--' + h.kind : ''}"><span class="arc-tl__dot">${icon(h.ic)}</span>
          <div class="arc-tl__body"><b>${esc(h.title)}</b><p>${esc(h.text)}</p><time>${esc(h.when)}</time></div></li>`).join('');
      drawer.classList.add('is-open'); drawerOverlay.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      $('#arc-history-close').focus();
    }
    function closeHistory() {
      drawer.classList.remove('is-open'); drawerOverlay.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
    }
    $('#arc-history-close').addEventListener('click', closeHistory);
    drawerOverlay.addEventListener('click', closeHistory);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeHistory(); });

    /* ---------- All questions ---------- */
    function openQuestions() {
      $('#arc-questions-sub').textContent = `${questions.length} answers from ${l.contact}, captured on WhatsApp`;
      $('#arc-questions-list').innerHTML = questions.map(([q, a], i) => `
        <li><span class="arc-qa-list__n">${i + 1}</span><div><b>${esc(q)}</b><p>${esc(a)}</p></div></li>`).join('');
      Facilio.modal.open('arc-questions-modal');
    }

    /* ---------- Assign salesperson (Follow Up CTA + AI suggestion pill) ---------- */
    const SALES_TEAM = [
      { name: 'Priya Raman', short: 'Priya', role: 'Senior Sales Executive', leads: 8, status: 'Available' },
      { name: 'Ram Prasad', short: 'Ram', role: 'Sales Executive', leads: 12, status: 'Busy' },
      { name: 'Kishore Balan', short: 'Kishore', role: 'Leasing Manager', leads: 6, status: 'Available' },
      { name: 'Arun Selvam', short: 'Arun', role: 'Sales Executive', leads: 9, status: 'Available' },
      { name: 'Deepa Krishnan', short: 'Deepa', role: 'Sales Associate', leads: 4, status: 'Available' },
      { name: 'Vignesh Raja', short: 'Vignesh', role: 'Key Accounts Manager', leads: 7, status: 'In a meeting' },
      { name: 'Sowmya Iyer', short: 'Sowmya', role: 'Sales Associate', leads: 5, status: 'Available' },
      { name: 'Harish Kumar', short: 'Harish', role: 'Regional Sales Lead', leads: 10, status: 'On leave' }
    ];
    let assignPick = null;
    const currentOwner = () => assigned || l.owner;

    function renderAssignList() {
      const q = $('#arc-assign-search').value.trim().toLowerCase();
      const list = SALES_TEAM.filter((p) => !q || (p.name + ' ' + p.role).toLowerCase().includes(q));
      $('#arc-assign-list').innerHTML = list.length ? list.map((p) => {
        const off = p.status === 'On leave';
        const isOwner = p.short === currentOwner();
        return `<label class="arc-person${assignPick === p.short ? ' is-picked' : ''}${off ? ' is-off' : ''}">
          <input type="radio" name="arc-assignee" value="${esc(p.short)}" ${assignPick === p.short ? 'checked' : ''} ${off ? 'disabled' : ''} />
          <span class="arc-person__avatar">${esc(A.initials(p.name))}</span>
          <span class="arc-person__body"><b>${esc(p.name)}${isOwner ? ' <em>Current owner</em>' : ''}</b><span>${esc(p.role)} · ${p.leads} active leads</span></span>
          <span class="arc-person__status arc-person__status--${p.status.toLowerCase().replace(/\s+/g, '-')}">${esc(p.status)}</span>
        </label>`;
      }).join('') : `<div class="arc-person-empty"><b>No salesperson matches “${esc(q)}”</b>Try a first name or a role like “Leasing”.</div>`;
      const btn = $('#arc-assign-confirm');
      btn.disabled = !assignPick || assignPick === currentOwner();
      $('#arc-assign-hint').textContent = !assignPick ? 'Pick a salesperson to continue.'
        : assignPick === currentOwner() ? `${assignPick} already owns this lead.` : `${assignPick} will get this lead and a follow-up reminder.`;
    }
    function openAssign() {
      assignPick = null;
      $('#arc-assign-sub').textContent = `Choose who follows up with ${l.contact} (${l.company}).`;
      $('#arc-assign-search').value = '';
      renderAssignList();
      Facilio.modal.open('arc-assign-modal');
      setTimeout(() => $('#arc-assign-search').focus(), 50);
    }
    $('#arc-assign-search').addEventListener('input', renderAssignList);
    $('#arc-assign-list').addEventListener('change', (e) => { if (e.target.name === 'arc-assignee') { assignPick = e.target.value; renderAssignList(); } });
    $('#arc-assign-confirm').addEventListener('click', () => {
      if (!assignPick || assignPick === currentOwner()) return;
      const person = SALES_TEAM.find((p) => p.short === assignPick);
      assigned = assignPick;
      A.addHistory(key, 'status', `Assigned to ${person.name}`, `Follow-up handed over from ${l.owner}.`);
      Facilio.modal.close('arc-assign-modal');
      render();
      Facilio.toast.success('Salesperson assigned', `${person.name} will follow up with ${l.contact}.`);
    });

    /* ---------- Page-level clicks (content re-renders, so delegate) ---------- */
    mount.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('#arc-restore-open')) { openRestore(); return; }
      if (t.closest('#arc-followup')) { openStatus(); return; }
      if (t.closest('[data-open-assign]')) { openAssign(); return; }
      if (t.closest('#arc-showall')) { openQuestions(); return; }
      if (t.closest('#arc-edit')) {
        if (hub) Facilio.toast.info('Edit lead', `Editing ${l.contact}'s details isn't built in this prototype yet.`);
        else if (restoredInfo()) Facilio.toast.info('Edit lead', `${l.contact} is active again — edit the lead from the Sales Pipeline in Business Hub.`);
        else Facilio.toast.warning('Restore to edit', `Archived leads are read-only. Restore ${l.contact} first to edit their details.`);
        return;
      }
      if (t.closest('#arc-mark')) {
        marked = !marked; render();
        Facilio.toast.success(marked ? 'Marked as lead' : 'Lead mark removed', marked ? `${l.contact} is flagged as a qualified lead.` : `${l.contact} is no longer flagged.`);
        return;
      }
      if (t.closest('#arc-propose')) {
        if (hub) { location.href = `spaces-allocate.html?for=${encodeURIComponent(l.company)}`; return; }
        if (restoredInfo()) Facilio.toast.info('Propose space', 'Pick a space from Spaces → Allocate to send a new proposal.');
        else Facilio.toast.warning('Restore to propose', `Restore ${l.contact} before proposing another space.`);
        return;
      }
      const sp = t.closest('[data-space]');
      if (sp) {
        const s = l.spaces.find((x) => x.code === sp.dataset.space);
        if (hub) {
          // Proposal codes are "Block-Unit" (A-203); the allocation screen keys units by number.
          location.href = `spaces-allocate.html?space=${encodeURIComponent(s.code.replace(/^[A-Z]+-/, ''))}&step=2&for=${encodeURIComponent(l.company)}`;
          return;
        }
        Facilio.toast.info(`Space ${s.code}`, `${s.size} on the ${s.floor}, ${s.price}. Proposed on ${s.proposedOn}.`);
        return;
      }
      const la = t.closest('[data-lead-action]');
      if (la) {
        closeMenus();
        if (la.dataset.leadAction === 'status') openStatus();
        if (la.dataset.leadAction === 'history') openHistory();
        if (la.dataset.leadAction === 'delete') {
          Facilio.confirm({
            variant: 'danger', title: `Delete ${l.contact}?`, confirmLabel: 'Delete lead',
            message: `This permanently removes ${l.contact} (${l.company}) and their chat, quotations and Q&A${hub ? '' : ' from the archive'}. You can't undo this.`,
            onConfirm() {
              A.remove(key);
              Facilio.toast.success('Lead deleted', `${l.contact} was permanently deleted. Taking you back to ${hub ? 'the Sales Pipeline' : 'Archived Leads'}…`);
              setTimeout(() => { location.href = listUrl; }, 1600);
            }
          });
        }
        return;
      }
      if (t.closest('#arc-ai-dismiss')) {
        const card = $('#arc-ai');
        card.classList.add('is-dismissing');
        setTimeout(() => { A.dismissAi(key, true); render(); }, 260);
        return;
      }
      if (t.closest('#arc-ai-undo')) { A.dismissAi(key, false); render(); }
    });

    render();
    if (hub && params.get('imported') !== null) {
      const n = Number(params.get('imported')) || 0;
      history.replaceState(null, '', `business-hub-lead.html?lead=${encodeURIComponent(l.id)}`);
      Facilio.toast.success('Chat imported successfully', n
        ? `${n} question${n === 1 ? '' : 's'} from ${l.contact}’s chat ${n === 1 ? 'was' : 'were'} successfully added to this lead.`
        : `${l.contact}’s chat was successfully added to this lead.`);
    }
    if (!hub && params.get('action') === 'restore') {
      history.replaceState(null, '', `settings-archive-lead.html?lead=${l.id}`);
      openRestore();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('[data-archive-page]');
    if (!root || !A) return;
    ({ overview: initOverview, leads: initLeads, lead: initLead })[root.dataset.archivePage](root);
  });
})();
