/* ==========================================================================
   FACILIO — Toast notification system
   Usage:
     Facilio.toast.success("Saved", "Your changes were saved.");
     Facilio.toast.error("Couldn't save", "Please check your connection.");
     Facilio.toast.warning("Heads up", "This space is already allocated.");
     Facilio.toast.info("FYI", "Search AI isn't wired up in this prototype.");
   Every module page should include this file + css/toast.css and add
   <div id="toast-stack" class="toast-stack"></div> once, right before </body>.
   ========================================================================== */

window.Facilio = window.Facilio || {};

(function () {
  const ICONS = {
    success: '<svg class="icon icon--fill" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.2 14.4-4.2-4.2 1.4-1.4 2.8 2.8 6-6 1.4 1.4-7.4 7.4Z"/></svg>',
    error: '<svg class="icon icon--fill" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2Zm0-4h-2V7h2Z"/></svg>',
    warning: '<svg class="icon icon--fill" viewBox="0 0 24 24"><path d="M12 2 1 21h22Zm1 15h-2v-2h2Zm0-4h-2V9h2Z"/></svg>',
    info: '<svg class="icon icon--fill" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-7h2Zm0-9h-2V6h2Z"/></svg>'
  };
  const CLOSE_ICON = '<svg class="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const DEFAULT_TITLES = {
    success: 'Success',
    error: 'Something went wrong',
    warning: 'Heads up',
    info: 'Note'
  };

  function ensureStack() {
    let stack = document.getElementById('toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toast-stack';
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    return stack;
  }

  function show(type, title, message, opts) {
    opts = opts || {};
    const duration = opts.duration === 0 ? 0 : (opts.duration || 4500);
    const stack = ensureStack();

    const toast = document.createElement('div');
    toast.className = 'toast toast--' + type;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML =
      '<span class="toast__accent"></span>' +
      '<span class="toast__icon">' + (ICONS[type] || ICONS.info) + '</span>' +
      '<span class="toast__body">' +
        '<p class="toast__title"></p>' +
        '<p class="toast__message"></p>' +
      '</span>' +
      '<button type="button" class="toast__close" aria-label="Dismiss">' + CLOSE_ICON + '</button>';

    toast.querySelector('.toast__title').textContent = title || DEFAULT_TITLES[type] || '';
    toast.querySelector('.toast__message').textContent = message || '';

    function remove() {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 180);
    }

    toast.querySelector('.toast__close').addEventListener('click', remove);
    stack.appendChild(toast);

    if (duration > 0) setTimeout(remove, duration);
    return { close: remove };
  }

  window.Facilio.toast = {
    success: (title, message, opts) => show('success', title, message, opts),
    error: (title, message, opts) => show('error', title, message, opts),
    warning: (title, message, opts) => show('warning', title, message, opts),
    info: (title, message, opts) => show('info', title, message, opts)
  };
})();
