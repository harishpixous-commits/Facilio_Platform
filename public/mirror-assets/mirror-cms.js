/* Applies content edited in the console's Site content panel to this page.
   Overrides live in localStorage under facilio.cms.v1:
   { globals: { logo, announcement, announcementHref, ctaLabel, ctaHref, contactLabel, contactHref,
                nav: [...], agents: [{ name, description }],
                media: { '/assets/images/...': '/mirror-assets/images/new.webp' } },
     pages: { '/path/': [{ s: selector, k: 'text'|'src'|'href', v: value }] } } */
(function () {
  'use strict';
  var KEY = 'facilio.cms.v1';
  var store;
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { store = {}; }
  var globals = store.globals || {};

  function normalize(url) {
    return (url || '').split('?')[0].split('#')[0];
  }

  /* Brand logo */
  if (globals.logo) {
    var logos = document.querySelectorAll('img[src*="new-facilio-logo"], img[alt="Facilio-cmms-logo"]');
    Array.prototype.forEach.call(logos, function (image) {
      image.setAttribute('src', globals.logo);
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
    });
  }

  /* Header buttons */
  if (globals.ctaLabel) {
    var ctaLabels = document.querySelectorAll('.fc-cta__label');
    Array.prototype.forEach.call(ctaLabels, function (label) {
      label.textContent = globals.ctaLabel;
    });
  }
  if (globals.ctaHref) {
    var ctas = document.querySelectorAll('a.fc-cta:not(.fc-cta-secondary)');
    Array.prototype.forEach.call(ctas, function (link) {
      link.setAttribute('href', globals.ctaHref);
    });
  }
  if (globals.contactLabel) {
    var contacts = document.querySelectorAll('a.fc-cta-secondary');
    Array.prototype.forEach.call(contacts, function (link) {
      if (!link.querySelector('img, svg')) link.textContent = globals.contactLabel;
    });
  }
  if (globals.contactHref) {
    var contactLinks = document.querySelectorAll('a.fc-cta-secondary');
    Array.prototype.forEach.call(contactLinks, function (link) {
      link.setAttribute('href', globals.contactHref);
    });
  }

  /* Images and videos replaced once for every page */
  var media = globals.media || {};
  if (Object.keys(media).length) {
    function lookup(url) {
      var path = normalize(url);
      var noOrigin = path.replace(/^https?:\/\/[^/]+/, '');
      var site = noOrigin.replace(/^\/mirror-assets/, '') || '/';
      return media[site] || media[noOrigin] || media[path] || '';
    }
    var nodes = document.querySelectorAll('img[src], video[src], source[src], img[data-src]');
    Array.prototype.forEach.call(nodes, function (el) {
      var attr = el.hasAttribute('src') ? 'src' : 'data-src';
      var src = el.getAttribute(attr) || '';
      var next = lookup(src);
      if (next) {
        el.setAttribute(attr, next);
        if (el.tagName === 'IMG') {
          el.removeAttribute('srcset');
          el.removeAttribute('sizes');
        }
      }
      var srcset = el.getAttribute('srcset');
      if (srcset) {
        var rebuilt = srcset.split(',').map(function (part) {
          var bits = part.trim().split(/\s+/);
          if (!bits.length) return part.trim();
          var replaced = lookup(bits[0]);
          if (replaced) bits[0] = replaced;
          return bits.join(' ');
        }).join(', ');
        if (rebuilt !== srcset) el.setAttribute('srcset', rebuilt);
      }
    });
    var videos = document.querySelectorAll('video[poster]');
    Array.prototype.forEach.call(videos, function (video) {
      var poster = video.getAttribute('poster') || '';
      var next = lookup(poster);
      if (next) video.setAttribute('poster', next);
    });
  }

  /* Navigation labels keep their chevrons: only the leading text node changes */
  if (globals.nav && globals.nav.length) {
    var items = document.querySelectorAll('.fc-nav-list .fc-nav-item');
    Array.prototype.forEach.call(items, function (item, index) {
      var label = globals.nav[index];
      if (!label) return;
      var link = item.querySelector('.fc-nav-link') || item;
      var node = link.firstChild;
      while (node && node.nodeType !== 3) node = node.nextSibling;
      if (node) node.nodeValue = label;
    });
  }

  /* Announcement bar */
  if (globals.announcement && !document.getElementById('cms-announcement')) {
    var bar = document.createElement('div');
    bar.id = 'cms-announcement';
    bar.style.cssText = 'position:relative;z-index:60;display:flex;align-items:center;justify-content:center;gap:12px;min-height:36px;padding:6px 16px;background:#f3f1ec;color:#141414;font:500 13px/1.4 Inter,"Helvetica Neue",Arial,sans-serif';
    var text = document.createElement('span');
    text.textContent = globals.announcement;
    bar.appendChild(text);
    if (globals.announcementHref) {
      var link = document.createElement('a');
      link.href = globals.announcementHref;
      link.textContent = 'Learn more';
      link.style.cssText = 'font-weight:600;color:#141414;text-decoration:underline;text-underline-offset:3px';
      bar.appendChild(link);
    }
    document.body.insertBefore(bar, document.body.firstChild);
  }

  /* AI agent names and descriptions */
  if (globals.agents && globals.agents.length) {
    var tabs = document.querySelectorAll('.hp26-agents__tab > span');
    Array.prototype.forEach.call(tabs, function (tab, index) {
      var agent = globals.agents[index];
      if (agent && agent.name) tab.textContent = agent.name;
    });
    var titles = document.querySelectorAll('.atom-agent-card-title');
    Array.prototype.forEach.call(titles, function (title, index) {
      var agent = globals.agents[index];
      if (agent && agent.name) title.textContent = agent.name;
    });
    var descriptions = document.querySelectorAll('.atom-agent-card-desc');
    Array.prototype.forEach.call(descriptions, function (description, index) {
      var agent = globals.agents[index];
      if (agent && agent.description) description.textContent = agent.description;
    });
  }

  /* Fields edited on this page */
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
      if (el.tagName === 'IMG') {
        el.removeAttribute('srcset');
        el.removeAttribute('sizes');
      }
    } else if (field.k === 'href') {
      el.setAttribute('href', field.v);
    }
  });
})();
