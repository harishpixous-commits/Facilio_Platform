/* Applies content edited in the console's Site content panel to this page.
   Overrides are stored in localStorage under facilio.cms.v1, keyed by route. */
(function () {
  'use strict';
  var KEY = 'facilio.cms.v1';
  var store;
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { store = {}; }
  var page = store && store.pages && (store.pages[location.pathname] || store.pages[location.pathname.replace(/index\.html$/, '')]);
  if (!page) return;

  page.forEach(function (field) {
    if (!field || !field.s) return;
    var el;
    try { el = document.querySelector(field.s); } catch (e) { return; }
    if (!el) return;
    if (field.k === 'text') {
      el.textContent = field.v;
    } else if (field.k === 'src') {
      el.setAttribute('src', field.v);
      if (el.tagName === 'IMG') el.removeAttribute('srcset');
      if (el.tagName === 'IMG') el.removeAttribute('sizes');
    } else if (field.k === 'href') {
      el.setAttribute('href', field.v);
    }
  });
})();
