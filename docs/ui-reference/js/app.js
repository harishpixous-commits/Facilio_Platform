/* ==========================================================================
   FACILIO — Shared app shell behaviour (every module page includes this)
   Profile dropdown, sidebar active-state safety net, sidebar collapse toggle.
   ========================================================================== */

try { if (localStorage.getItem('facilio.sidebar') === 'collapsed') document.documentElement.classList.add('sb-collapsed'); } catch (e) {}

/* Shared module icons (Spaces floor-plan, Business Hub growth) — added to every page's sprite. */
(function addModuleSymbols() {
  const run = () => {
    const sprite = document.querySelector('body > svg[style*="display:none"], body > svg[aria-hidden="true"]');
    if (!sprite || sprite.querySelector('#i-spaces')) return;
    sprite.insertAdjacentHTML('beforeend', '<symbol id="i-spaces" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 11h8V3M11 21v-5h10M15 11h6"/></symbol><symbol id="i-hub" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 15 3.2-3.2 2.6 2.6L17 10"/><path d="M14 10h3v3"/></symbol>');
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true }); else run();
})();

document.addEventListener('DOMContentLoaded', () => {
  /* Profile dropdown ----------------------------------------------------- */
  const profileTrigger = document.querySelector('[data-profile-trigger]');
  const profileWrap = document.querySelector('[data-profile-menu]');
  const profileMenu = profileWrap ? profileWrap.querySelector('.dropdown-menu') : null;

  if (profileTrigger && profileWrap && profileMenu) {
    profileTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      profileMenu.classList.toggle('is-open');
    });
    document.addEventListener('click', (e) => {
      if (!profileWrap.contains(e.target)) profileMenu.classList.remove('is-open');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') profileMenu.classList.remove('is-open');
    });

    const logoutBtn = profileMenu.querySelector('[data-action="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        profileMenu.classList.remove('is-open');
        Facilio.toast.success('Signed out', 'Taking you back to the login screen…');
        try { sessionStorage.removeItem('facilio.auth.v1'); } catch (e) {}
        setTimeout(() => { window.location.href = 'login.html'; }, 700);
      });
    }
  }

  /* Sidebar toggle — on narrow screens (see base.css @media 860px) the
     sidebar becomes an off-canvas drawer. The original menu button lives
     inside the sidebar itself (fine on desktop, where it collapses/expands
     it) — but on mobile that means the ONLY way to open the drawer is a
     button that's off-screen inside the very drawer it opens. So a second,
     always-visible toggle is injected into the top bar (shown only under
     the 860px breakpoint via .menu-toggle--mobile in base.css); no page
     needs its own markup for it. A backdrop element is injected the same
     way, dismissible by tapping outside, hitting Escape, or picking a nav
     item. Above 860px both extra elements have no visual effect. */
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const sidebar = document.querySelector('.sidebar');
  const topbar = document.querySelector('.topbar');
  if (sidebar && (menuToggle || topbar)) {
    let backdrop = document.querySelector('.sidebar-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'sidebar-backdrop';
      sidebar.insertAdjacentElement('afterend', backdrop);
    }
    let mobileToggle = document.querySelector('[data-mobile-menu-toggle]');
    if (!mobileToggle && topbar) {
      mobileToggle = document.createElement('button');
      mobileToggle.type = 'button';
      mobileToggle.className = 'menu-toggle menu-toggle--mobile';
      mobileToggle.setAttribute('data-mobile-menu-toggle', '');
      mobileToggle.setAttribute('aria-label', 'Toggle sidebar');
      mobileToggle.innerHTML = '<svg class="icon"><use href="#i-menu"></use></svg>';
      topbar.insertAdjacentElement('afterbegin', mobileToggle);
    }
    const closeSidebar = () => { sidebar.classList.remove('is-open'); backdrop.classList.remove('is-open'); };
    const openSidebar = () => { sidebar.classList.add('is-open'); backdrop.classList.add('is-open'); };
    /* Desktop rail: the in-sidebar menu button collapses the sidebar to an
       icon-only rail. Hovering the rail expands it temporarily (overlay);
       clicking the menu button while it is expanded that way locks it open.
       The choice is remembered across pages. */
    const desktop = window.matchMedia('(min-width: 861px)');
    const root = document.documentElement;
    let peekTimer = null, suppressPeek = false;
    const saveRail = (v) => { try { localStorage.setItem('facilio.sidebar', v); } catch (e) {} };
    sidebar.querySelectorAll('.nav-item').forEach((a) => { if (!a.title) a.title = a.textContent.trim(); });
    const setPeek = (on) => { sidebar.classList.toggle('is-peek', on); root.classList.toggle('sb-peek', on); };
    const toggleRail = () => {
      if (root.classList.contains('sb-collapsed')) {
        root.classList.remove('sb-collapsed'); setPeek(false); saveRail('open');
      } else {
        root.classList.add('sb-collapsed'); setPeek(false); suppressPeek = true; saveRail('collapsed');
      }
      if (menuToggle) menuToggle.setAttribute('aria-expanded', String(!root.classList.contains('sb-collapsed')));
    };
    sidebar.addEventListener('mouseenter', () => {
      if (!root.classList.contains('sb-collapsed') || suppressPeek || !desktop.matches) return;
      clearTimeout(peekTimer); peekTimer = setTimeout(() => setPeek(true), 120);
    });
    sidebar.addEventListener('mouseleave', () => { clearTimeout(peekTimer); suppressPeek = false; setPeek(false); });
    sidebar.addEventListener('focusin', () => { if (root.classList.contains('sb-collapsed') && desktop.matches) setPeek(true); });
    sidebar.addEventListener('focusout', (e) => { if (!sidebar.contains(e.relatedTarget)) setPeek(false); });
    if (menuToggle) menuToggle.setAttribute('aria-expanded', String(!root.classList.contains('sb-collapsed')));
    requestAnimationFrame(() => root.classList.add('sb-ready'));

    [menuToggle, mobileToggle].filter(Boolean).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (btn === menuToggle && desktop.matches) { toggleRail(); return; }
        sidebar.classList.contains('is-open') ? closeSidebar() : openSidebar();
      });
    });
    backdrop.addEventListener('click', closeSidebar);
    sidebar.querySelectorAll('.nav-item').forEach((a) => a.addEventListener('click', closeSidebar));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSidebar(); });
  }

  /* Mark the current page's nav item active, as a safety net in case a
     page forgets to add .is-active manually. */
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-item[href]').forEach((el) => {
    if (el.getAttribute('href') === path) el.classList.add('is-active');
  });
});

/* ==========================================================================
   Reusable "Create" popup/modal (see .create-modal in css/base.css).
   Facilio.modal.open('some-modal-id') / .close('some-modal-id'), or wire a
   trigger declaratively with data-modal-open="some-modal-id" / data-modal-close
   — no page-specific JS required to open/close it.
   ========================================================================== */
window.Facilio = window.Facilio || {};
Facilio.modal = {
  open(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  },
  close(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
  },
  closeAll() {
    document.querySelectorAll('.create-modal-overlay.is-open').forEach((el) => {
      el.classList.remove('is-open');
    });
    document.body.style.overflow = '';
  }
};

document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-modal-open]');
  if (opener) { Facilio.modal.open(opener.dataset.modalOpen); return; }

  const closer = e.target.closest('[data-modal-close]');
  if (closer) {
    const overlay = closer.closest('.create-modal-overlay');
    if (overlay) Facilio.modal.close(overlay.id);
    return;
  }

  /* Click on the dim backdrop itself (not the modal card) closes it. */
  if (e.target.classList.contains('create-modal-overlay')) {
    Facilio.modal.close(e.target.id);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') Facilio.modal.closeAll();
});

/* ==========================================================================
   Reusable confirmation dialog (see .confirm-modal in css/base.css).
   Facilio.confirm({ title, message, variant, confirmLabel, cancelLabel, onConfirm })
   Every page ships one shared #confirm-modal overlay — this just populates
   it and wires the Confirm button fresh each time (no per-page markup).
   ========================================================================== */
Facilio.confirm = function (opts) {
  opts = opts || {};
  const overlay = document.getElementById('confirm-modal');
  if (!overlay) { if (typeof opts.onConfirm === 'function') opts.onConfirm(); return; }

  const ICONS = { warning: 'i-alert-triangle', danger: 'i-alert-triangle', success: 'i-check' };
  const variant = opts.variant || 'warning';

  const iconEl = document.getElementById('confirm-modal-icon');
  iconEl.className = 'confirm-modal__icon confirm-modal__icon--' + (variant === 'warning' ? '' : variant);
  // Inline stroked icons (crisp at any size) — the old filled sprite check rendered as a tiny tick.
  const SVG = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16.5 9"/>',
    save: '<path d="M5 3h11l3 3v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>'
  };
  const ico = SVG[opts.icon] || (variant === 'success' ? SVG.check : SVG.alert);
  iconEl.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico}</svg>`;

  document.getElementById('confirm-modal-title').textContent = opts.title || 'Are you sure?';
  document.getElementById('confirm-modal-message').textContent = opts.message || 'This action can’t be undone.';

  const cancelBtn = document.getElementById('confirm-modal-cancel');
  cancelBtn.textContent = opts.cancelLabel || 'Cancel';
  // A pure acknowledgment (e.g. a "split saved successfully" message) has
  // nothing to cancel — hide the Cancel button for those, and make sure a
  // later, ordinary confirm dialog gets it back (shared markup, reused).
  cancelBtn.style.display = opts.hideCancel ? 'none' : '';

  // Swap in a fresh confirm button each call so listeners never stack up.
  const oldConfirmBtn = document.getElementById('confirm-modal-confirm');
  const confirmBtn = oldConfirmBtn.cloneNode(true);
  oldConfirmBtn.parentNode.replaceChild(confirmBtn, oldConfirmBtn);
  confirmBtn.className = 'btn ' + (variant === 'danger' ? 'btn--danger' : variant === 'success' ? 'btn--success' : 'btn--primary');
  confirmBtn.textContent = opts.confirmLabel || 'Confirm';
  confirmBtn.addEventListener('click', () => {
    Facilio.modal.close('confirm-modal');
    if (typeof opts.onConfirm === 'function') opts.onConfirm();
  });

  Facilio.modal.open('confirm-modal');
};

/* ==========================================================================
   Data-table row selection (select-all + per-row checkboxes)
   Applies generically to every .data-table across the app. Delegated on
   `document`, so it works for both static rows and rows a page's own JS
   renders/re-renders later — no per-page wiring needed.
   ========================================================================== */
document.addEventListener('change', (e) => {
  const target = e.target;
  if (!target.matches || target.type !== 'checkbox') return;

  if (target.matches('[data-select-all]')) {
    const table = target.closest('table');
    if (!table) return;
    table.querySelectorAll('tbody [data-row-check]').forEach((cb) => {
      cb.checked = target.checked;
      const tr = cb.closest('tr');
      if (tr) tr.classList.toggle('is-row-selected', target.checked);
    });
    return;
  }

  if (target.matches('[data-row-check]')) {
    const tr = target.closest('tr');
    if (tr) tr.classList.toggle('is-row-selected', target.checked);

    const table = target.closest('table');
    const selectAll = table ? table.querySelector('[data-select-all]') : null;
    if (!selectAll) return;
    const rowChecks = Array.from(table.querySelectorAll('tbody [data-row-check]'));
    const checkedCount = rowChecks.filter((cb) => cb.checked).length;
    selectAll.checked = checkedCount > 0 && checkedCount === rowChecks.length;
    selectAll.indeterminate = checkedCount > 0 && checkedCount < rowChecks.length;
  }
});

/* Shared "Search with AI" popup — injected on every page (js/search-ai.js). */
(function () {
  if (document.querySelector('script[src="js/search-ai.js"]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/search-ai.css'; document.head.appendChild(l);
  const t = document.createElement('link'); t.rel = 'stylesheet'; t.href = 'css/type-scale.css'; document.head.appendChild(t);
  const s = document.createElement('script'); s.src = 'js/search-ai.js'; s.defer = true; document.head.appendChild(s);
})();

/* Chart text in scaled SVGs (viewBox) keeps a constant on-screen size, so
   axis and value labels don't balloon on wide screens or shrink on phones.
   Sets --svg-k (rendered width / viewBox width) on every chart SVG. */
(function () {
  const fit = () => {
    document.querySelectorAll('.main svg[viewBox]').forEach((svg) => {
      if (!svg.querySelector('text')) return;
      const vb = svg.viewBox && svg.viewBox.baseVal; const w = svg.getBoundingClientRect().width;
      if (!vb || !vb.width || !w) return;
      svg.style.setProperty('--svg-k', (w / vb.width).toFixed(3));
      svg.classList.add('is-fit-text');
    });
  };
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(fit, 60); };
  window.addEventListener('load', fit); window.addEventListener('resize', later);
  document.addEventListener('DOMContentLoaded', () => {
    fit();
    try { new MutationObserver(later).observe(document.querySelector('.main') || document.body, { childList: true, subtree: true }); } catch (e) {}
    try { const ro = new ResizeObserver(later); document.querySelectorAll('.main .content').forEach((c) => ro.observe(c)); } catch (e) {}
  });
})();
