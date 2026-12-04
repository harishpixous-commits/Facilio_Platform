/* Agent explorer animations: runs the site's own animation modules locally. */
(function () {
  'use strict';

  var section = document.querySelector('.hp26-agents');
  if (!section) return;

  var ASSETS = '/mirror-assets/agents/';
  var IMAGES = '/mirror-assets/images/homepage-v2/agents/';
  var AGENTS = [
    {
      key: 'intake',
      desc: 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders.',
      href: '/mirror/helpdesk-ai/service-intake/index.html',
      cls: 'ial-host',
      file: '0396154.js',
      module: 1507,
      mount: 'mountIntakeAgent',
      bg: IMAGES + 'intake-bg.webp',
      bgMob: IMAGES + 'intake-bg.webp',
      label: 'Animation: a voice call, email or WhatsApp message reaches the Facilio Intake agent, which reads the caller\u2019s words, finds the requester, site and fault, sets the priority and creates the work order, with no fields typed by staff.',
    },
    {
      key: 'dispatch',
      desc: 'Matches the right technician to the right job, with the asset history and SLA clock already attached.',
      href: '/mirror/helpdesk-ai/dispatch/index.html',
      cls: 'dal-host',
      file: 'e5e3021.js',
      module: 1508,
      mount: 'mountDispatchAgent',
      bg: IMAGES + 'dispatch-bg.webp',
      bgMob: IMAGES + 'dispatch-bg-mob.webp',
      label: 'Animation: ticket #27 reaches the Facilio Dispatch agent, which matches the dispatch policy, filters technicians by skill and availability, scores them on rating, distance and cost, ranks three matches, assigns Ryan Mitchell and notifies him on WhatsApp.',
    },
    {
      key: 'vendor',
      desc: 'Chases quotes, confirmations and completion evidence across every contractor without a manual follow-up.',
      href: '/mirror/helpdesk-ai/vendor-coordination/index.html',
      cls: 'vca-host',
      file: 'e0606d9.js',
      module: 1514,
      mount: 'mountVendorAgent',
      bg: IMAGES + 'vendor-bg.webp',
      bgMob: IMAGES + 'vendor-bg-mob.webp',
      photo: IMAGES + 'vendor-issue.jpg',
      label: 'Animation: the Facilio Vendor coordination agent sends work order #34 to the vendor on WhatsApp. As the vendor accepts, shares their location, sends a photo of the fault, reports the fix and attaches the invoice, the agent checks each step and logs it on the work order timeline, then closes it.',
    },
    {
      key: 'invoice',
      desc: 'Checks scope, rate and approval against the work order before an invoice reaches accounts payable.',
      href: '/mirror/finance-ai/invoice-validation/index.html',
      cls: 'ica-host',
      file: 'e297ab9.js',
      module: 1510,
      mount: 'mountInvoiceAgent',
      bg: IMAGES + 'invoice-bg.webp',
      bgMob: IMAGES + 'invoice-bg-mob.webp',
      label: 'Animation: six vendor invoices are uploaded and the Facilio Invoice agent checks each one against its work order and the vendor\u2019s rate card. Four are approved, one is rejected because the property address does not match, and one is sent to the property manager because the order reference is missing.',
    },
    {
      key: 'compliance',
      desc: 'Turns audit findings into scheduled, evidenced work orders, so the next inspection starts from a clean file.',
      href: '/mirror/compliance-ai/building-compliance/index.html',
      cls: 'cpa-host',
      file: '3519651.js',
      module: 1509,
      mount: 'mountComplianceAgent',
      bg: IMAGES + 'compliance-bg.webp',
      bgMob: IMAGES + 'compliance-bg-mob.webp',
      label: 'Animation: the Facilio Compliance agent works out which rules apply to each of five buildings, checks City Centre Mall\u2019s six requirements, finds an expired cooling tower certificate and a partially answered fire alarm inspection at Harbour Tower and escalates them to the facility manager, then shows that three of five buildings are fully compliant.',
    },
    {
      key: 'procurement',
      desc: 'Raises requisitions, compares suppliers and tracks delivery through to the store room.',
      href: '/mirror/product/parts-inventory-management-software/index.html',
      cls: 'pra-host',
      file: 'd35bdde.js',
      module: 1515,
      mount: 'mountProcurementAgent',
      bg: IMAGES + 'procurement-bg.webp',
      bgMob: IMAGES + 'procurement-bg-mob.webp',
      label: 'Animation: an HVAC air filter falls below its minimum stock. The Facilio Procurement agent raises a purchase request, converts it to an RFQ and publishes it to three vendors, compares their quotes, awards the lowest total and creates the purchase order.',
    },
    {
      key: 'reporting',
      desc: 'Builds monthly reports from live data, so portfolio reviews stop waiting on a spreadsheet.',
      href: '/mirror/reporting-ai/index.html',
      cls: 'rpa-host',
      file: 'b2b81ac.js',
      module: 1516,
      mount: 'mountReportingAgent',
      bg: IMAGES + 'reporting-bg.webp',
      bgMob: IMAGES + 'reporting-bg-mob.webp',
      label: 'Animation: a monthly report for the regional FM lead is requested in plain words and DOCX is picked from PDF, DOCX and PPT. The Facilio Reporting agent pulls work orders, SLA, assets, energy and vendor data, writes the report, re-checks every figure and corrects one, highlights that Harbour Tower drives most SLA breaches, schedules the report monthly and offers it as a DOCX download.',
    },
    {
      key: 'triage',
      desc: 'Turns BMS alarms and faults into prioritised work orders with the asset history attached.',
      href: '/mirror/product/fault-detection-diagnostics/index.html',
      cls: 'trg-host',
      file: '2c47c36.js',
      module: 1517,
      mount: 'mountTriageAgent',
      bg: IMAGES + 'triage-bg.webp',
      bgMob: IMAGES + 'triage-bg-mob.webp',
      label: 'Animation: 48 alarms arrive at City Centre Mall in ten minutes. The Facilio Triage agent folds the repeats into six issues, auto closes a chiller alarm that returned to normal, holds three alarms that are below their alert rules, and turns the one real fault, a stuck AHU-3 cooling coil valve, into work order #72 for the HVAC team.',
    },
  ];

  /* -- webpack runtime shim so the site's own modules can run -- */
  var modules = {};
  var cache = {};
  function register(arg) {
    var defs = arg && arg[1];
    if (!defs) return;
    if (Array.isArray(defs)) {
      defs.forEach(function (fn, i) { if (fn) modules[i] = fn; });
    } else {
      Object.keys(defs).forEach(function (id) { modules[id] = defs[id]; });
    }
  }
  window.webpackJsonp = { push: register };

  function req(id) {
    if (cache[id]) return cache[id].exports;
    var mod = { i: id, l: false, exports: {} };
    cache[id] = mod;
    if (!modules[id]) throw new Error('missing module ' + id);
    modules[id].call(mod.exports, mod, mod.exports, req);
    mod.l = true;
    return mod.exports;
  }
  req.r = function (exports) {
    if (typeof Symbol !== 'undefined' && Symbol.toStringTag) {
      Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
    }
    Object.defineProperty(exports, '__esModule', { value: true });
  };
  req.d = function (exports, name, getter) {
    if (!Object.prototype.hasOwnProperty.call(exports, name)) {
      Object.defineProperty(exports, name, { enumerable: true, get: getter });
    }
  };
  req.n = function (m) {
    var getter = m && m.__esModule ? function () { return m.default; } : function () { return m; };
    req.d(getter, 'a', getter);
    return getter;
  };
  req.o = function (o, p) { return Object.prototype.hasOwnProperty.call(o, p); };
  req.e = function () { return Promise.resolve(); };
  req.p = '/';

  /* -- script loading -- */
  var loaded = {};
  var pending = {};
  function load(file) {
    if (loaded[file]) return Promise.resolve();
    if (pending[file]) return pending[file];
    pending[file] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = ASSETS + file;
      s.async = true;
      s.onload = function () { loaded[file] = true; resolve(); };
      s.onerror = function () { reject(new Error('could not load ' + file)); };
      document.head.appendChild(s);
    });
    return pending[file];
  }

  var CORE = ['4c6aaa8.js', 'b35bbe7.js', 'e6ef53b.js', 'bbffa70.js', '69122d7.js', '514fad1.js', '52c19c4.js', 'c9d3d0e.js'];
  var coreReady = CORE.reduce(function (chain, file) {
    return chain.then(function () { return load(file); });
  }, Promise.resolve());

  /* -- hero: scroll turns the photo from day to night and the agent cards step in -- */
  var hero = document.querySelector('.hdn-hero');
  if (hero) {
    coreReady
      .then(function () { return load('a422ed8.js'); })
      .then(function () {
        var gsap = req(340).gsap;
        var heroModule = req(1513);
        if (!heroModule || !heroModule.mountHeroDayNight) throw new Error('no hero animation');
        heroModule.mountHeroDayNight(hero, gsap);
      })
      .catch(function (err) {
        if (window.console && console.warn) console.warn('hero animation:', err && err.message);
      });
  }

  /* -- mount / unmount -- */
  var mounted = {}; // key -> { anim, host }
  function clear(key) {
    var item = mounted[key];
    if (!item) return;
    try { if (item.anim && item.anim.destroy) item.anim.destroy(); } catch (e) {}
    if (item.host && item.host.parentNode) item.host.parentNode.removeChild(item.host);
    delete mounted[key];
  }

  function mountInto(preview, key, agent) {
    if (!preview || !agent || mounted[key]) return;
    var host = document.createElement('div');
    host.className = agent.cls;
    host.setAttribute('data-fill', '');
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', agent.label);
    preview.appendChild(host);
    load(agent.file)
      .then(function () {
        if (!host.parentNode) return;
        var gsap = req(340).gsap;
        var mod = req(agent.module);
        var fn = mod[agent.mount];
        if (!fn) throw new Error('no ' + agent.mount);
        var anim = fn(host, gsap, {
          bg: agent.bg,
          bgMob: agent.bgMob,
          photo: agent.photo,
          label: agent.label,
        });
        mounted[key] = { anim: anim, host: host };
        preview.classList.add('has-agent-anim');
      })
      .catch(function (err) {
        if (window.console && console.warn) console.warn('agent animation:', err && err.message);
      });
  }

  var panel = section.querySelector('.hp26-agents__panel');
  var panelPreview = panel && panel.querySelector('.hp26-agents__preview');

  function activatePanel(index) {
    var agent = AGENTS[index];
    if (!panel || !panelPreview || !agent || !panel.offsetParent) return;
    if (panelPreview.getAttribute('data-agent') === String(index) && mounted['panel:' + index]) return;
    panelPreview.setAttribute('data-agent', String(index));
    Object.keys(mounted).forEach(function (key) {
      if (key.indexOf('panel:') === 0) clear(key);
    });
    panelPreview.innerHTML = '';
    mountInto(panelPreview, 'panel:' + index, agent);
  }

  /** The collapsed mobile accordion only ships one body in the snapshot, so
      build the rest from the tab list the first time an item is opened. */
  function ensureBody(li, index) {
    var body = li.querySelector('.hp26-agents__acc-body');
    if (body) return body;
    var agent = AGENTS[index];
    if (!agent) return null;
    body = document.createElement('div');
    body.className = 'hp26-agents__acc-body';
    var preview = document.createElement('div');
    preview.className = 'hp26-agents__preview';
    var desc = document.createElement('div');
    desc.className = 'hp26-agents__desc';
    var copy = document.createElement('p');
    copy.textContent = 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders.';
    var link = document.createElement('a');
    link.className = 'hp26-btn hp26-btn--dark hp26-btn--sm';
    link.href = '/mirror/ai-suite/index.html';
    link.textContent = 'Learn more';
    desc.appendChild(copy);
    desc.appendChild(link);
    body.appendChild(preview);
    body.appendChild(desc);
    li.appendChild(body);
    return body;
  }

  function setBodyCopy(body, index) {
    var agent = AGENTS[index];
    if (!body || !agent) return;
    var copy = body.querySelector('.hp26-agents__desc p');
    if (copy && agent.desc) copy.textContent = agent.desc;
    var link = body.querySelector('.hp26-agents__desc a');
    if (link && agent.href) link.setAttribute('href', agent.href);
  }

  var tabs = Array.prototype.slice.call(section.querySelectorAll('.hp26-agents__tab'));
  tabs.forEach(function (tab, index) {
    var li = tab.closest('li');
    if (!li) return;
    tab.addEventListener('click', function () {
      window.setTimeout(function () {
        activatePanel(index);
        // desktop keeps one panel; the mobile list is an accordion
        if (!panel || !panel.offsetParent) {
          tabs.forEach(function (other, i) {
            var otherLi = other.closest('li');
            if (!otherLi) return;
            var open = otherLi === li && !otherLi.classList.contains('is-open');
            otherLi.classList.toggle('is-open', open);
            var body = open ? ensureBody(otherLi, i) : otherLi.querySelector('.hp26-agents__acc-body');
            if (body) {
              setBodyCopy(body, i);
              body.style.display = open ? 'block' : 'none';
              if (open) mountInto(body.querySelector('.hp26-agents__preview'), 'acc:' + i, AGENTS[i]);
              else if (open === false) clear('acc:' + i);
            }
          });
        }
      }, 0);
    });
  });

  coreReady.then(function () {
    var start = tabs.findIndex(function (t) { return t.classList.contains('is-active'); });
    if (panelPreview) panelPreview.setAttribute('data-agent', '');
    activatePanel(start < 0 ? 0 : start);
  }).catch(function (err) {
    if (window.console && console.warn) console.warn('agent animations unavailable:', err && err.message);
  });
})();
