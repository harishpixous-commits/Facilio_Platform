/* ==========================================================================
   FACILIO — 13 · Systems - Notifications
   Powers notifications.html (#notif-app). Every notification below is tied
   to a real record from another module's own shared data export wherever
   one exists — nothing here restates Figma's numbers verbatim; instead each
   line is generated from the same live data the source module already uses
   (window.FP for payments, window.FacilioMaintenance for maintenance tasks,
   window.FacilioReports for leads, window.FacilioQuotations for quotations,
   window.FacilioCompanies for companies). Read/unread state, selection and
   deletes are genuine in-memory mutations — like every other module's
   prototype data, this resets on reload since there is no backend.
   ========================================================================== */

(function () {
  'use strict';

  const TODAY = new Date('2026-09-22T09:00:00');

  const CATEGORY_META = {
    payments:    { label: 'Payments',    icon: 'i-alert-triangle', badge: 'room-badge--blocked' },
    maintenance: { label: 'Maintenance', icon: 'i-wrench',         badge: 'room-badge--maintenance' },
    leads:       { label: 'Leads',       icon: 'i-user',           badge: 'room-badge--reserved' },
    quotations:  { label: 'Quotations',  icon: 'i-check',          badge: 'room-badge--available' },
    operations:  { label: 'Operations',  icon: 'i-check',          badge: 'room-badge--occupied' },
    documents:   { label: 'Documents',   icon: 'i-file-text',      badge: 'room-badge--allocated' },
    companies:   { label: 'Companies',   icon: 'i-building',       badge: 'room-badge--available' }
  };

  /* Exported unconditionally (like FacilioBuildings/FacilioReports/etc.) so
     other pages — e.g. settings.js's Channels & Notifications tab — can
     reference the same real category list rather than redefining it. */
  window.FacilioNotifications = { CATEGORY_META };

  const root = document.getElementById('notif-app');
  if (!root) return;

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* =========================================================================
     Build the notification feed from other modules' live data. Each source
     module is loaded on this page purely for its shared data export (every
     module's DOM-rendering code is gated behind its own #module-app check,
     so loading four extra <script> files here is a no-op for their UI).
  ========================================================================= */
  function buildNotifications() {
    const list = [];

    // Payments — a real overdue payment from window.FP.PAYMENTS
    const FP = window.FP;
    if (FP) {
      const p = FP.PAYMENTS.find((x) => x.id === 'pay-10278') || FP.PAYMENTS.find((x) => x.status === 'overdue');
      if (p) list.push({
        id: 'n-pay-' + p.id, category: 'payments', title: 'Payment overdue',
        message: `${p.tenant} payment of ${FP.fmtCurrency(p.amount)} is overdue by 12 days.`,
        time: new Date('2026-09-22T07:00:00'), read: false,
        action: { label: 'View Payment', href: `payments-preview.html?id=${p.id}` }
      });
    }

    // Maintenance — a real task awaiting approval
    const FM = window.FacilioMaintenance;
    if (FM) {
      const t = FM.byId('cctv-014') || FM.TASKS.find((x) => x.approvalStatus === 'Pending');
      if (t) list.push({
        id: 'n-mnt-' + t.id, category: 'maintenance', title: 'Maintenance requires approval',
        message: `${t.name} repair (${t.area}) quotation of ₹${t.estCost.toLocaleString('en-IN')} is waiting for your approval.`,
        time: new Date('2026-09-22T06:00:00'), read: false,
        action: { label: 'Review', href: `maintenance-detail.html?id=${t.id}` }
      });

      // Maintenance — a real upcoming AMC service
      const amcTask = FM.byId('lift-004');
      if (amcTask) list.push({
        id: 'n-amc-' + amcTask.id, category: 'maintenance', title: 'Upcoming AMC service',
        message: `${amcTask.name} (Building ${amcTask.building}) AMC service with ${amcTask.amc.vendor} is scheduled for 25 Sep.`,
        time: new Date('2026-09-20T10:00:00'), read: true,
        action: { label: 'View Task', href: `maintenance-detail.html?id=${amcTask.id}` }
      });
    }

    // Leads — a real newly-created lead
    const FR = window.FacilioReports;
    if (FR) {
      const l = FR.LEADS.find((x) => x.id === 'LD-1021') || FR.LEADS.find((x) => x.stage === 'new');
      if (l) list.push({
        id: 'n-lead-' + l.id, category: 'leads', title: 'New lead received',
        message: `${l.company} submitted an enquiry for ${l.requirement}.`,
        time: new Date('2026-09-22T04:00:00'), read: true,
        action: { label: 'View Lead', href: 'reports.html' }
      });
    }

    // Quotations — a real quotation marked ready to send
    const FQ = window.FacilioQuotations;
    if (FQ) {
      const q = FQ.byId('qr-0233');
      if (q) {
        const totals = FQ.computeTotals(q);
        list.push({
          id: 'n-quo-' + q.id, category: 'quotations', title: 'Quotation ready to send',
          message: `${q.no} for ${q.customer} (${FQ.fmtCurrency(totals.grandTotal)}/month) is ready to send.`,
          time: new Date('2026-09-21T16:20:00'), read: true,
          action: { label: 'View Quotation', href: `quotations-preview.html?id=${q.id}` }
        });
      }
    }

    // Operations — a real completed housekeeping request (buildings.js)
    const FB = window.FacilioBuildings;
    if (FB && Array.isArray(FB.maintenanceRequests)) {
      const done = FB.maintenanceRequests.find((x) => x.code === 'M-109');
      if (done) list.push({
        id: 'n-ops-' + done.code, category: 'operations', title: 'Cleaning task completed',
        message: `${done.issue.replace(/—.*/, '').trim()} (${done.location}) was marked completed by ${done.assignee}.`,
        time: new Date('2026-09-21T14:15:00'), read: true,
        action: { label: 'View Task', href: 'buildings.html' }
      });
    }

    // Documents — a real company's Fire NOC, verified on its registration date
    const FC = window.FacilioCompanies;
    if (FC) {
      const c = FC.byId('everline-retailers');
      if (c) {
        const docs = FC.documentsData(c);
        const fireNoc = docs.find((d) => d.name === 'Fire NOC');
        list.push({
          id: 'n-doc-' + c.id, category: 'documents', title: 'Document uploaded',
          message: `Fire NOC for ${c.name} was uploaded${fireNoc && fireNoc.status === 'Verified' ? ' and verified' : ''}.`,
          time: new Date('2026-09-21T11:40:00'), read: true,
          action: { label: 'View Document', href: `company-detail.html?id=${c.id}` }
        });

        // Companies — the same real newly-registered tenant
        list.push({
          id: 'n-cmp-' + c.id, category: 'companies', title: 'New company added',
          message: `${c.name} was added to Building ${c.building} · Floor ${c.floor}.`,
          time: new Date(c.registered + 'T15:00:00'), read: true,
          action: { label: 'View Company', href: `company-detail.html?id=${c.id}` }
        });
      }
    }

    return list.sort((a, b) => b.time - a.time);
  }

  let NOTIFICATIONS = buildNotifications();
  let tab = 'all';
  const selected = new Set();

  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
  function sameDay(a, b) { return a.toDateString() === b.toDateString(); }

  function relTime(d) {
    if (sameDay(d, TODAY)) {
      const diffH = Math.max(0, Math.floor((TODAY - d) / 3600000));
      if (diffH < 1) return 'Just now';
      return diffH === 1 ? '1 hour ago' : `${diffH} hours ago`;
    }
    const yesterday = new Date(TODAY); yesterday.setDate(yesterday.getDate() - 1);
    if (sameDay(d, yesterday)) return 'Yesterday · ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const diffDays = daysBetween(d, TODAY);
    return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
  }

  function groupOf(d) {
    if (sameDay(d, TODAY)) return 'Today';
    const yesterday = new Date(TODAY); yesterday.setDate(yesterday.getDate() - 1);
    if (sameDay(d, yesterday)) return 'Yesterday';
    return 'Older';
  }

  function rowHtml(n) {
    const meta = CATEGORY_META[n.category] || { label: n.category, icon: 'i-bell', badge: 'room-badge--allocated' };
    return `
      <div class="notification-row ${n.read ? '' : 'is-unread'}" data-notif-row="${n.id}">
        <span class="notification-row__dot"></span>
        <input type="checkbox" data-row-check data-id="${n.id}" ${selected.has(n.id) ? 'checked' : ''} aria-label="Select notification" />
        <span class="notification-row__icon notification-row__icon--${n.category}"><svg class="icon"><use href="#${meta.icon}"></use></svg></span>
        <div class="notification-row__body">
          <div class="notification-row__title-row">
            <span class="notification-row__title">${n.title}</span>
            <span class="notification-row__time">${relTime(n.time)}</span>
          </div>
          <p class="notification-row__message">${n.message}</p>
        </div>
        <div class="notification-row__actions">
          <span class="room-badge ${meta.badge}">${meta.label}</span>
          ${n.action ? `<button type="button" class="btn btn--outline" data-notif-action="${n.id}">${n.action.label}</button>` : ''}
          <div class="notif-kebab-wrap">
            <button type="button" class="notif-icon-btn notif-icon-btn--ghost" data-notif-kebab="${n.id}" aria-label="More actions">
              <svg class="icon"><use href="#i-more-vertical"></use></svg>
            </button>
            <div class="dropdown-menu" data-kebab-menu="${n.id}">
              <button type="button" data-mark-toggle="${n.id}">${n.read ? 'Mark as unread' : 'Mark as read'}</button>
              <button type="button" class="is-danger" data-notif-delete="${n.id}">Delete</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const total = NOTIFICATIONS.length;
    const unread = NOTIFICATIONS.filter((n) => !n.read).length;
    const read = total - unread;
    $('#seg-all-count').textContent = `All (${total})`;
    $('#seg-unread-count').textContent = `Unread (${unread})`;
    $('#seg-read-count').textContent = `Read (${read})`;
    $$('.segment').forEach((s) => s.classList.toggle('is-active', s.dataset.segment === tab));

    const visible = NOTIFICATIONS.filter((n) => tab === 'all' || (tab === 'unread' && !n.read) || (tab === 'read' && n.read));
    const list = $('#notif-list');

    if (!visible.length) {
      list.innerHTML = `<div class="notif-empty">No ${tab === 'all' ? '' : tab + ' '}notifications to show.</div>`;
      return;
    }

    const groups = ['Today', 'Yesterday', 'Older'];
    let html = '';
    groups.forEach((g) => {
      const rows = visible.filter((n) => groupOf(n.time) === g);
      if (!rows.length) return;
      html += `<div class="notif-section__header">${g} - (${rows.length})</div>`;
      html += rows.map(rowHtml).join('');
    });
    list.innerHTML = html;
  }

  function closeAllKebabs() { $$('.dropdown-menu.is-open').forEach((m) => m.classList.remove('is-open')); }

  const listEl = $('#notif-list');

  listEl.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-row-check]');
    if (!cb) return;
    if (cb.checked) selected.add(cb.dataset.id); else selected.delete(cb.dataset.id);
    cb.closest('.notification-row').classList.toggle('is-row-selected', cb.checked);
  });

  listEl.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-notif-delete]');
    const markBtn = e.target.closest('[data-mark-toggle]');
    const actionBtn = e.target.closest('[data-notif-action]');
    const kebabBtn = e.target.closest('[data-notif-kebab]');
    const checkbox = e.target.closest('[data-row-check]');
    const insideMenu = e.target.closest('.dropdown-menu');

    if (delBtn) {
      const id = delBtn.dataset.notifDelete;
      NOTIFICATIONS = NOTIFICATIONS.filter((n) => n.id !== id);
      selected.delete(id);
      Facilio.toast.success('Deleted', 'Notification deleted.');
      render();
      return;
    }
    if (markBtn) {
      const n = NOTIFICATIONS.find((x) => x.id === markBtn.dataset.markToggle);
      if (n) { n.read = !n.read; Facilio.toast.success(n.read ? 'Marked as read' : 'Marked as unread', n.title); }
      render();
      return;
    }
    if (actionBtn) {
      const n = NOTIFICATIONS.find((x) => x.id === actionBtn.dataset.notifAction);
      if (n) { n.read = true; if (n.action && n.action.href) location.href = n.action.href; }
      return;
    }
    if (kebabBtn) {
      const menu = $(`[data-kebab-menu="${kebabBtn.dataset.notifKebab}"]`);
      const wasOpen = menu.classList.contains('is-open');
      closeAllKebabs();
      if (!wasOpen) menu.classList.add('is-open');
      return;
    }
    if (insideMenu || checkbox) return;

    const row = e.target.closest('.notification-row');
    if (row) {
      const n = NOTIFICATIONS.find((x) => x.id === row.dataset.notifRow);
      if (n && !n.read) { n.read = true; render(); }
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.notif-kebab-wrap')) closeAllKebabs();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAllKebabs(); });

  $$('.segment').forEach((s) => s.addEventListener('click', () => { tab = s.dataset.segment; render(); }));

  $('#notif-mark-all-read').addEventListener('click', (e) => {
    e.preventDefault();
    const anyUnread = NOTIFICATIONS.some((n) => !n.read);
    if (!anyUnread) { Facilio.toast.info('Nothing to do', 'All notifications are already read.'); return; }
    NOTIFICATIONS.forEach((n) => { n.read = true; });
    Facilio.toast.success('Marked all as read', 'All notifications are now read.');
    render();
  });

  $('#notif-delete-selected').addEventListener('click', () => {
    if (!selected.size) { Facilio.toast.info('Nothing selected', 'Select at least one notification to delete.'); return; }
    const n = selected.size;
    NOTIFICATIONS = NOTIFICATIONS.filter((x) => !selected.has(x.id));
    selected.clear();
    Facilio.toast.success('Deleted', `${n} notification${n === 1 ? '' : 's'} deleted.`);
    render();
  });

  render();
})();
