/* Interaction layer for the mirrored facilio.com pages.
   The published markup ships its states through JavaScript, so this script
   restores the same behaviour on top of the server-rendered HTML. */
(function () {
  'use strict';

  var style = document.createElement('style');
  style.textContent = [
    '.fc-nav-item{position:relative}',
    '.fc-nav-item.mirror-open .fc-accordion-panel{display:block !important;position:absolute;top:100%;left:0;width:min(760px,86vw);background:#fff;border:1px solid #e5e5e5;border-radius:16px;box-shadow:0 28px 70px rgba(0,0,0,.16);padding:22px;z-index:120;max-height:74vh;overflow:auto}',
    '.fc-nav-item.mirror-open .mm-panel{display:flex !important;position:static;box-shadow:none;border:0;padding:8px 8px 12px 24px;max-height:none}',
    '.mirror-sub-open>.mm-panel{display:flex !important}',
    '.mirror-scrolled{box-shadow:0 10px 30px rgba(0,0,0,.08)}',
    '.hp26-rs.mirror-in{opacity:1}',
    '.hp26-faq__item.is-open>.hp26-faq__a{display:block}',
    '.mirror-mobile-open .fc-nav-mobile{display:block !important}'
  ].join('\n');
  document.head.appendChild(style);

  /* ---- Hero state classes the site normally applies from JavaScript ---- */
  var hero = document.querySelector('.hdn-hero');
  if (hero) {
    hero.classList.add('hdn', 'is-ready');
    var fitHero = function () {
      hero.classList.toggle('is-mob', window.innerWidth < 1024);
      hero.classList.toggle('is-desk', window.innerWidth >= 1024);
    };
    fitHero();
    window.addEventListener('resize', fitHero);
  }


  /* ---- Mega menu: the published desktop nav only renders its button, so the
     menu body comes from the mobile accordion and is shown in a header panel. ---- */
  var megaPanels = Array.prototype.slice.call(document.querySelectorAll('.fc-accordion-panel'))
    .filter(function (p) { return p.querySelector('.mm'); });
  var megaByLabel = { Platform: megaPanels[0], Resources: megaPanels[1], Company: megaPanels[2] };
  var navHost = document.querySelector('.fc-navbar') || document.querySelector('.fc-nav') || document.querySelector('header');
  var currentMega = null;
  var closeMega = function () {
    if (currentMega) { currentMega.remove(); currentMega = null; }
  };
  document.querySelectorAll('.fc-nav-list > .fc-nav-item, .fc-nav-desktop .fc-nav-item').forEach(function (item) {
    var link = item.querySelector('.fc-nav-link');
    if (!link) return;
    var label = link.textContent.trim();
    var panel = megaByLabel[label];
    if (!panel || !navHost) return;
    var open = function () {
      closeMega();
      var mega = document.createElement('div');
      mega.className = 'mirror-mega';
      mega.appendChild(panel.cloneNode(true));
      mega.querySelectorAll('.mm-panel').forEach(function (p) { p.style.display = 'flex'; });
      navHost.appendChild(mega);
      currentMega = mega;
      item.classList.add('mirror-open');
    };
    var close = function () {
      item.classList.remove('mirror-open');
      setTimeout(function () { if (!item.matches(':hover') && !(currentMega && currentMega.matches(':hover'))) closeMega(); }, 120);
    };
    item.addEventListener('mouseenter', open);
    item.addEventListener('mouseleave', close);
    link.addEventListener('focus', open);
    link.addEventListener('click', function (event) {
      event.preventDefault();
      if (currentMega) { closeMega(); item.classList.remove('mirror-open'); } else { open(); }
    });
    item.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(); });
  });
  document.addEventListener('click', function (event) {
    if (currentMega && !currentMega.contains(event.target) && !event.target.closest('.fc-nav-item')) closeMega();
  });

  /* ---- Nested menu groups (Connected CMMS, etc.) ---- */
  document.querySelectorAll('.mm-toggle').forEach(function (toggle) {
    var panel = toggle.parentElement && toggle.parentElement.querySelector('.mm-panel');
    toggle.addEventListener('click', function () {
      if (!panel) return;
      var visible = panel.style.display !== 'none';
      panel.style.display = visible ? 'none' : 'flex';
      toggle.setAttribute('aria-expanded', String(!visible));
      toggle.parentElement.classList.toggle('mirror-sub-open', !visible);
    });
  });

  /* ---- Mobile header ---- */
  document.querySelectorAll('.fc-hamburger, .fc-hamburger-desktop').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.body.classList.toggle('mirror-mobile-open');
      btn.classList.toggle('is-open');
    });
  });

  /* ---- Agent tabs: switch the active tab and its copy ---- */
  var AGENTS = [
    { t: 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders.', href: '/mirror/helpdesk-ai/service-intake/index.html' },
    { t: 'Matches the right technician to the right job, with the asset history and SLA clock already attached.', href: '/mirror/helpdesk-ai/dispatch/index.html' },
    { t: 'Chases quotes, confirmations and completion evidence across every contractor without a manual follow-up.', href: '/mirror/helpdesk-ai/vendor-coordination/index.html' },
    { t: 'Checks scope, rate and approval against the work order before an invoice reaches accounts payable.', href: '/mirror/finance-ai/invoice-validation/index.html' },
    { t: 'Turns audit findings into scheduled, evidenced work orders, so the next inspection starts from a clean file.', href: '/mirror/compliance-ai/building-compliance/index.html' },
    { t: 'Raises requisitions, compares suppliers and tracks delivery through to the store room.', href: '/mirror/product/parts-inventory-management-software/index.html' },
    { t: 'Builds monthly reports from live data, so portfolio reviews stop waiting on a spreadsheet.', href: '/mirror/reporting-ai/index.html' },
    { t: 'Turns BMS alarms and faults into prioritised work orders with the asset history attached.', href: '/mirror/product/fault-detection-diagnostics/index.html' }
  ];
  var agentTabs = Array.prototype.slice.call(document.querySelectorAll('.hp26-agents__tab'));
  agentTabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      agentTabs.forEach(function (other) { other.classList.remove('is-active'); });
      tab.classList.add('is-active');
      var panel = document.querySelector('.hp26-agents__panel');
      var agent = AGENTS[index];
      if (!panel || !agent) return;
      var copy = panel.querySelector('p') || panel;
      copy.textContent = agent.t;
      var link = panel.querySelector('a');
      if (link) link.setAttribute('href', agent.href);
    });
  });

  /* ---- Accordions (FAQ, product expanders, footer) ---- */
  document.querySelectorAll('.fc-accordion-summary, .hp26-faq__q, .hp26-faq__item > button, .hp26-pex__trigger').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.fc-accordion-item, .hp26-faq__item, .hp26-pex__item') || btn.parentElement;
      var panel = item.querySelector('.fc-accordion-panel, .hp26-faq__a, .hp26-pex__panel');
      var open = item.classList.toggle('is-open');
      if (panel) panel.style.display = open ? 'block' : 'none';
      var expanded = btn.getAttribute('aria-expanded');
      if (expanded !== null) btn.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---- Results rail: arrows and dots ---- */
  document.querySelectorAll('.hp26-rs').forEach(function (section) {
    var cards = Array.prototype.slice.call(section.querySelectorAll('.hp26-rs__card'));
    var dots = Array.prototype.slice.call(section.querySelectorAll('.hp26-rs__dot'));
    var arrows = Array.prototype.slice.call(section.querySelectorAll('.hp26-rs__arrows button, .hp26-rs__arrow'));
    if (!cards.length) return;
    var slot = cards[0].parentElement;
    var step = function () {
      var gap = parseFloat(getComputedStyle(slot).columnGap || getComputedStyle(slot).gap || '0') || 0;
      return cards[0].getBoundingClientRect().width + gap;
    };
    var move = function (direction) {
      slot.scrollBy({ left: direction * step(), behavior: 'smooth' });
    };
    arrows.forEach(function (arrow, i) { arrow.addEventListener('click', function () { move(i === 0 ? -1 : 1); }); });
    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () {
        dots.forEach(function (other) { other.classList.remove('is-active'); });
        dot.classList.add('is-active');
        slot.scrollTo({ left: i * step(), behavior: 'smooth' });
      });
    });
  });

  /* ---- Scroll reveals ---- */
  if ('IntersectionObserver' in window) {
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('mirror-in');
        entry.target.classList.remove('is-off');
        reveal.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    document.querySelectorAll('.hp26-rs, .hp26-sec, .hp26-cta, .hp26-mcp, .hp26-tst, .hp26-pex').forEach(function (el) {
      reveal.observe(el);
    });
  }

  /* ---- Videos: muted, inline, looping and playing when on screen ---- */
  var videos = Array.prototype.slice.call(document.querySelectorAll('video'));
  videos.forEach(function (video) {
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    if (video.hasAttribute('data-lazy-video')) {
      video.setAttribute('preload', 'auto');
      video.setAttribute('autoplay', '');
      video.setAttribute('loop', '');
    }
    var play = function () {
      var promise = video.play();
      if (promise && promise.catch) promise.catch(function () {});
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) play(); else video.pause();
        });
      }, { threshold: 0.15 }).observe(video);
    } else {
      play();
    }
    var card = video.closest('.hp26-tst__card, .hp26-rs__card, [class*=case]');
    if (card) {
      card.addEventListener('mouseenter', play);
      card.addEventListener('mouseleave', function () { video.pause(); });
    }
  });

  /* ---- Sticky header shadow ---- */
  var header = document.querySelector('.fc-navbar') || document.querySelector('.fc-nav') || document.querySelector('header');
  if (header) {
    var onScroll = function () { header.classList.toggle('mirror-scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---- Atom Suite accordion: highlight the matching isometric layer ---- */
  (function pex() {
    var body = document.querySelector('.hp26-pex__body');
    if (!body) return;
    var items = Array.prototype.slice.call(body.querySelectorAll('.hp26-pex__item'));
    var layers = Array.prototype.slice.call(body.querySelectorAll('.hp26-pex__layer'));
    var chipsets = Array.prototype.slice.call(body.querySelectorAll('.hp26-pex__chipset'));
    var triggers = items.map(function (item) { return item.querySelector('.hp26-pex__trigger'); });
    var locked = 0;
    var activate = function (index) {
      layers.forEach(function (layer, i) { layer.classList.toggle('is-lit', i === 2 - index); });
      chipsets.forEach(function (chipset, i) { chipset.classList.toggle('is-lit', i === index); });
    };
    triggers.forEach(function (button, i) {
      if (!button) return;
      button.addEventListener('click', function () {
        locked = Date.now();
        items.forEach(function (item, j) {
          if (j === i) return;
          item.classList.remove('is-open');
          var panel = item.querySelector('.hp26-pex__panel');
          if (panel) panel.setAttribute('aria-hidden', 'true');
          if (triggers[j]) triggers[j].setAttribute('aria-expanded', 'false');
        });
        activate(i);
      });
    });
    if (!('IntersectionObserver' in window)) return;
    var observer = new IntersectionObserver(function (entries) {
      if (Date.now() - locked < 1500) return;
      entries.forEach(function (entry) {
        if (entry.isIntersecting) activate(items.indexOf(entry.target));
      });
    }, { rootMargin: '-38% 0px -38% 0px', threshold: 0 });
    items.forEach(function (item) { observer.observe(item); });
  })();

  /* ---- Product cards open their overview page like the site's dialog ---- */
  (function productCards() {
    var routes = ['/mirror/product/cmms-software/index.html', '/mirror/product/energy-management-software/index.html', '/mirror/product/connected-refrigeration/index.html'];
    Array.prototype.slice.call(document.querySelectorAll('.hp26-sw__card')).forEach(function (card, i) {
      var go = function () { if (routes[i]) window.location.href = routes[i]; };
      card.addEventListener('click', go);
      card.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); go(); }
      });
    });
  })();

  /* ---- Assistant launcher and panel (the published page renders this client side) ---- */
  (function assistant() {
    if (document.getElementById('aim-root')) return;
    var orb = '/mirror-assets/images/ai-orb.webp';
    var glow = '/mirror-assets/images/ai-orb-glow.webp';
    var css = document.createElement('style');
    css.textContent = [
      '#aim-root{position:fixed;right:24px;bottom:24px;z-index:140;font-family:Inter,"Helvetica Neue",Arial,sans-serif}',
      '.aim-launcher{display:flex;align-items:center;gap:12px;height:56px;padding:8px 20px 8px 8px;border:1px solid #e6e2d9;border-radius:999px;background:#fff;box-shadow:0 18px 44px rgba(30,20,80,.18);cursor:pointer}',
      '.aim-launcher.is-hidden{opacity:0;visibility:hidden;pointer-events:none}',
      '.aim-launcher span{font-size:16px;font-weight:500;color:#141414;letter-spacing:-.01em}',
      '.aim-panel{position:absolute;right:0;bottom:0;width:400px;max-width:calc(100vw - 20px);height:auto;max-height:calc(100vh - 48px);overflow:auto;border:1px solid #e5e5e5;border-radius:40px;background:#fff;box-shadow:0 30px 70px rgba(0,0,0,.12)}',
      '.aim-panel[hidden]{display:none}',
      '.aim-head{display:flex;align-items:flex-start;justify-content:space-between;padding:18px 20px 4px}',
      '.aim-title strong{display:block;font-size:15px;font-weight:600;color:#141414}',
      '.aim-title span{display:block;font-size:12px;color:#8f8a80;margin-top:2px}',
      '.aim-tools{display:flex;gap:8px}',
      '.aim-tools button{width:32px;height:32px;border:1px solid #e9e6dd;border-radius:50%;background:#fff;color:#5f5a51;font-size:13px;cursor:pointer}',
      '.aim-body{padding:4px 18px 0;text-align:center}',
      '.aim-orb{position:relative;display:grid;place-items:center;height:196px;margin:2px 0 6px}',
      '.aim-orb .halo{position:absolute;width:250px;height:214px;background:url(' + glow + ') center/contain no-repeat;opacity:.95;filter:blur(6px);-webkit-mask-image:radial-gradient(circle,#000 38%,transparent 68%);mask-image:radial-gradient(circle,#000 38%,transparent 68%);pointer-events:none}',
      '.aim-orb .ball{position:relative;width:104px;height:104px;object-fit:contain;filter:drop-shadow(0 20px 34px rgba(84,62,190,.35));animation:aim-float 6s ease-in-out infinite}',
      '.aim-orb .ring{position:absolute;border:1px solid rgba(124,104,220,.22);border-radius:50%;pointer-events:none}',
      '.aim-orb .r1{width:150px;height:150px;border-color:rgba(124,104,220,.28)}',
      '.aim-orb .r2{width:184px;height:184px;border-color:rgba(124,104,220,.14)}',
      '.aim-orb .r3{width:122px;height:122px;border-color:rgba(124,104,220,.36)}',
      '@keyframes aim-float{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-6px) scale(1.03)}}',
      '.aim-body h2{margin:0 0 10px;font-size:26px;font-weight:700;letter-spacing:-.025em;color:#141414}',
      '.aim-sub{margin:0 auto 18px;max-width:346px;font-size:13.5px;color:#6f6b63}',
      '.aim-cards{display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:left}',
      '.aim-card{padding:15px 16px 17px;border:1px solid #e9e6de;border-radius:12px;background:#fff;text-decoration:none;display:flex;flex-direction:column;gap:5px}',
      '.aim-card strong{font-size:13.5px;color:#141414;font-weight:600}',
      '.aim-card span{font-size:12.5px;line-height:1.45;color:#6f6b63}',
      '.aim-ctas{display:flex;gap:10px;justify-content:center;padding:16px 0 4px}',
      '.aim-pill{display:inline-flex;align-items:center;justify-content:center;height:40px;padding:0 18px;border-radius:999px;border:1px solid #dcd7cc;background:#fff;color:#141414;font-size:13px;font-weight:500;text-decoration:none}',
      '.aim-pill.dark{background:#0a0a0a;border-color:#0a0a0a;color:#fff}',
      '.aim-input{display:flex;align-items:center;gap:8px;margin:8px 16px 0;height:54px;padding:6px 6px 6px 18px;border:1px solid #e6e2d9;border-radius:999px;background:#fff}',
      '.aim-input input{flex:1;border:0;outline:0;font-size:14px;color:#141414;background:transparent}',
      '.aim-input button{width:42px;height:42px;border:0;border-radius:50%;background:#f0eee7;color:#6c675d;font-size:17px;cursor:pointer}',
      '.aim-note{margin:12px 16px 16px;font-size:10.5px;line-height:1.5;color:#8f8a80}',
      '.aim-note a{color:#7a5cd6}'
    ].join('\n');
    document.head.appendChild(css);

    var cards = [
      ['Connected CMMS', 'Maintenance & work orders', '/mirror/product/cmms-software/index.html'],
      ['Connected Buildings', 'Energy & sustainability', '/mirror/product/energy-management-software/index.html'],
      ['Connected Refrigeration', 'Retail cold chain', '/mirror/product/connected-refrigeration/index.html'],
      ['Atom AI Suite', 'AI agents for facility ops', '/mirror/product/atom-ai-assistants/index.html']
    ];

    var blobs = '<span class="hd-liquid__blob hd-liquid__blob--a"></span><span class="hd-liquid__blob hd-liquid__blob--b"></span><span class="hd-liquid__blob hd-liquid__blob--c"></span><span class="hd-liquid__blob hd-liquid__blob--d"></span><span class="hd-liquid__blob hd-liquid__blob--e"></span>';
    var root = document.createElement('div');
    root.id = 'aim-root';
    root.innerHTML =
      '<button class="aim-launcher" aria-haspopup="dialog"><span class="aim-liquid aim-liquid--launcher" aria-hidden="true"><span class="hd-liquid hd-liquid--violet"><span class="hd-liquid__fluid">' + blobs + '</span></span></span><span>Ask Facilio AI</span></button>' +
      '<div class="aim-panel" hidden>' +
        '<header class="aim-head"><div class="aim-title"><strong>Facilio AI</strong><span>AI assistant</span></div>' +
        '<div class="aim-tools"><button title="Appearance">☾</button><button class="aim-reset" title="Reset chat">⤢</button><button class="aim-close" title="Close">×</button></div></header>' +
        '<div class="aim-body">' +
          '<div class="aim-orb"><span class="halo"></span><span class="ring r3"></span><span class="ring r1"></span><span class="ring r2"></span><span class="aim-liquid aim-liquid--panel" aria-hidden="true"><span class="hd-liquid hd-liquid--violet" style="--hd-liquid-blur:3px"><span class="hd-liquid__fluid">' + blobs + '</span></span></span></div>' +
          '<h2>What can I help with?</h2><p class="aim-sub">Ask about Facilio\'s products, pricing or integrations.</p>' +
          '<div class="aim-cards">' + cards.map(function (c) { return '<a class="aim-card" href="' + c[2] + '"><strong>' + c[0] + '</strong><span>' + c[1] + '</span></a>'; }).join('') + '</div>' +
          '<div class="aim-ctas"><a class="aim-pill dark" href="/mirror/product/atom-ai-assistants/index.html">See AI agents in action</a><a class="aim-pill" href="/mirror/request-demo/index.html">Request a demo</a></div>' +
        '</div>' +
        '<form class="aim-input"><input type="text" placeholder="Ask Facilio anything..." aria-label="Ask Facilio anything"><button type="submit" aria-label="Send">↑</button></form>' +
        '<p class="aim-note">AI can make mistakes. By chatting, you agree to our <a href="/mirror/privacy-policy/index.html">Privacy Policy</a>.</p>' +
      '</div>';
    document.body.appendChild(root);

    var panel = root.querySelector('.aim-panel');
    var launcher = root.querySelector('.aim-launcher');
    var open = function () {
      panel.hidden = false;
      panel.scrollTop = 0;
      launcher.classList.add('is-hidden');
      var input = root.querySelector('.aim-input input');
      input.focus({ preventScroll: true });
    };
    var close = function () { panel.hidden = true; launcher.classList.remove('is-hidden'); };
    root.querySelector('.aim-launcher').addEventListener('click', function () { panel.hidden ? open() : close(); });
    root.querySelector('.aim-close').addEventListener('click', close);
    root.querySelector('.aim-reset').addEventListener('click', function () {
      var thread = root.querySelector('.aim-thread');
      if (thread) thread.remove();
    });
    root.querySelector('.aim-input').addEventListener('submit', function (event) {
      event.preventDefault();
      var input = event.target.querySelector('input');
      var text = input.value.trim();
      if (!text) return;
      var thread = root.querySelector('.aim-thread');
      if (!thread) {
        thread = document.createElement('div');
        thread.className = 'aim-thread aim-cards';
        root.querySelector('.aim-body').insertBefore(thread, root.querySelector('.aim-ctas'));
      }
      thread.innerHTML = '<div class="aim-card"><strong>You</strong><span>' + text.replace(/</g, '&lt;') + '</span></div>' +
        '<div class="aim-card"><strong>Facilio AI</strong><span>Connect Settings → AI Agent in the console to answer this from your own provider and knowledge base.</span></div>';
      input.value = '';
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') close(); });
  })();
})();
