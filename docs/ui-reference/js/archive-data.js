/* ==========================================================================
   FACILIO — 17 · System - Archive records: shared data module
   window.FacilioArchive — seeded archived leads + per-module counts, and a
   small session store so a restore / delete / status change made on the
   Lead overview is reflected when you go back to the Archived Leads table
   and the Archive overview (same browser tab only; resets when the tab is
   closed — like every other module in this prototype, nothing is saved to
   a server).
   ========================================================================== */

window.FacilioArchive = (function () {

  /* Archive overview cards (Figma 904:45206). Leads is computed live from
     the LEADS array below; every other module is a static seeded count. */
  const MODULES = [
    { key: 'leads',       name: 'Leads',       icon: 'i-user',      archived: null, deleted: 3 },
    { key: 'companies',   name: 'Companies',   icon: 'i-briefcase', archived: 4,  deleted: 1 },
    { key: 'quotations',  name: 'Quotations',  icon: 'i-file-text', archived: 7,  deleted: 4 },
    { key: 'buildings',   name: 'Buildings',   icon: 'i-building',  archived: 13, deleted: 0 },
    { key: 'spaces',      name: 'Spaces',      icon: 'i-spaces',      archived: 6,  deleted: 2 },
    { key: 'parking',     name: 'Parking',     icon: 'i-car',       archived: 5,  deleted: 1 },
    { key: 'assets',      name: 'Assets',      icon: 'i-box',       archived: 10, deleted: 3 },
    { key: 'maintenance', name: 'Maintenance', icon: 'i-wrench',    archived: 9,  deleted: 2 },
    { key: 'billing',     name: 'Billing',     icon: 'i-receipt',   archived: 4,  deleted: 0 },
    { key: 'payments',    name: 'Payments',    icon: 'i-wallet',    archived: 8,  deleted: 1 }
  ];

  const STAGE_META = {
    'Requirement Received': 'arc-badge--requirement',
    'Qualified':            'arc-badge--qualified',
    'Quotation Sent':       'arc-badge--quotation',
    'Negotiation':          'arc-badge--negotiation',
    'Won':                  'arc-badge--won',
    'Lost':                 'arc-badge--lost',
    'Waiting for Confirmation': 'arc-badge--waiting'
  };
  const STATUS_OPTIONS = ['Waiting for Confirmation', 'Requirement Received', 'Qualified', 'Quotation Sent', 'Negotiation', 'Won', 'Lost'];

  /* ---- Archived leads. Row 1 (ABC Technologies / Arun Kumar) carries the
     exact Figma Lead-overview content (node 928:12894); rows 1–5 are the
     Figma table rows (node 907:45623); rows 6–12 fill out the "Leads 12"
     count shown on the Archive overview so pagination has real pages. */
  const LEADS = [
    {
      id: 'abc-technologies', leadId: 'LD-2026-0148', company: 'ABC Technologies',
      contact: 'Arun Kumar', designation: 'Operations Manager', phone: '+91 98765 43210', email: 'arun.kumar@abctech.in',
      source: 'Business Card', owner: 'Priya', added: '18 Sep 2026', lastContacted: '22 Sep 2026',
      requirement: '1,500 sqft Office', stage: 'Quotation Sent', value: '₹1.8L/month', lastActivity: '2 days ago',
      archivedOn: '2026-09-23', archivedBy: 'Kumar (Admin)', reason: 'No reply after the quotation follow-up',
      status: 'Waiting for Confirmation',
      req: { area: '1,500–2,000 sq.ft', purpose: 'IT Office', location: 'Coimbatore', floor: 'Any (2nd or 3rd pref.)', parking: '5 Slots Required', moveIn: 'Within 2 months', budget: '₹80K – ₹1L / month' },
      spaces: [
        { code: 'A-203', size: '1,800 sq.ft', floor: '3rd Floor', proposedOn: '21 Sep 2026', price: '₹95,000/month' },
        { code: 'B-302', size: '1,650 sq.ft', floor: '3rd Floor', proposedOn: '21 Sep 2026', price: '₹88,000/month' }
      ],
      ai: { title: 'High-intent lead ready for human follow-up', text: 'Based on engagement and performance signals, this lead has a 78% likelihood of being interested. We recommend assigning a salesperson to convert the lead.' },
      questions: [
        ['What size of space are you looking for?', 'Around 1,500–2,000 sq.ft.'],
        ['Which floor do you prefer?', 'Preferably 2nd or 3rd floor.'],
        ['How many parking slots do you require?', 'Around 5 slots.'],
        ['When are you planning to move in?', 'Within the next 2 months.'],
        ['What is your monthly budget?', 'Between ₹80K and ₹1L per month.'],
        ['How many people will work from the space?', 'About 45 people now, growing to 60 by next year.'],
        ['Do you need a furnished space?', 'Yes — plug-and-play with workstations and 2 meeting rooms.'],
        ['What lease term are you considering?', '3 years, with a 12-month lock-in.']
      ],
      counts: { chat: 14, quotations: 2, notes: 9, docs: 1 }
    },
    { id: 'kishore-enterprises', leadId: 'LD-2026-0152', company: 'Kishore Enterprises', contact: 'Kishore Raman', designation: 'Admin Head', phone: '+91 98450 12877', email: 'kishore@kishoreent.com', source: 'WhatsApp', owner: 'Ram', added: '16 Sep 2026', lastContacted: '25 Sep 2026', requirement: '4 Parking Slots', stage: 'Negotiation', value: '₹8,000/month', lastActivity: 'Today', archivedOn: '2026-09-25', archivedBy: 'Ram', reason: 'Duplicate of an active parking request', req: { area: '—', purpose: 'Parking only', location: 'Coimbatore', floor: 'Basement B1', parking: '4 Slots Required', moveIn: 'Immediately', budget: '₹7K – ₹9K / month' }, spaces: [{ code: 'P-B1-14', size: '4 slots', floor: 'Basement 1', proposedOn: '20 Sep 2026', price: '₹8,000/month' }], counts: { chat: 6, quotations: 1, notes: 3, docs: 0 } },
    { id: 'silverline-exports', leadId: 'LD-2026-0139', company: 'Silverline Exports', contact: 'Meera Nair', designation: 'Facilities Lead', phone: '+91 99620 44118', email: 'meera.nair@silverline.in', source: 'Email', owner: 'Kishore', added: '10 Sep 2026', lastContacted: '24 Sep 2026', requirement: '2,500 sqft Office', stage: 'Qualified', value: '₹2.5L/month', lastActivity: '1 day ago', archivedOn: '2026-09-24', archivedBy: 'Kishore', reason: 'Client put the move on hold for this quarter', req: { area: '2,400–2,600 sq.ft', purpose: 'Corporate Office', location: 'Coimbatore', floor: '5th floor or above', parking: '8 Slots Required', moveIn: 'Next quarter', budget: '₹2.2L – ₹2.6L / month' }, spaces: [{ code: 'C-501', size: '2,550 sq.ft', floor: '5th Floor', proposedOn: '15 Sep 2026', price: '₹2,45,000/month' }], counts: { chat: 9, quotations: 1, notes: 5, docs: 2 } },
    { id: 'prime-capital-partners', leadId: 'LD-2026-0131', company: 'Prime Capital Partners', contact: 'Vikram Shah', designation: 'Managing Partner', phone: '+91 98840 70321', email: 'vikram@primecap.co.in', source: 'Website', owner: 'Arun', added: '05 Sep 2026', lastContacted: '22 Sep 2026', requirement: '3,000 sqft + Parking', stage: 'Requirement Received', value: '₹3.2L/month', lastActivity: '3 days ago', archivedOn: '2026-09-22', archivedBy: 'Arun', reason: 'Budget below the floor rate', req: { area: '3,000 sq.ft', purpose: 'Finance Office', location: 'Coimbatore', floor: 'Top floor preferred', parking: '10 Slots Required', moveIn: 'Within 3 months', budget: '₹2.8L – ₹3.2L / month' }, spaces: [], counts: { chat: 4, quotations: 0, notes: 2, docs: 1 } },
    { id: 'coral-wave-media', leadId: 'LD-2026-0127', company: 'Coral Wave Media', contact: 'Sneha Iyer', designation: 'Studio Manager', phone: '+91 90030 55612', email: 'sneha@coralwave.media', source: 'Business Card', owner: 'Ram', added: '01 Sep 2026', lastContacted: '25 Sep 2026', requirement: '1,500 sqft Office', stage: 'Won', value: '₹1.73L/month', lastActivity: 'Today', archivedOn: '2026-09-25', archivedBy: 'Ram', reason: 'Converted — tenant record created', req: { area: '1,500 sq.ft', purpose: 'Media Studio', location: 'Coimbatore', floor: 'Ground or 1st floor', parking: '3 Slots Required', moveIn: '1 Oct 2026', budget: '₹1.6L – ₹1.8L / month' }, spaces: [{ code: 'A-104', size: '1,520 sq.ft', floor: '1st Floor', proposedOn: '08 Sep 2026', price: '₹1,73,000/month' }], counts: { chat: 21, quotations: 3, notes: 11, docs: 3 } },
    { id: 'harborview-capital', leadId: 'LD-2026-0119', company: 'Harborview Capital', contact: 'Rahul Menon', designation: 'COO', phone: '+91 97410 22019', email: 'rahul.m@harborview.in', source: 'Referral', owner: 'Priya', added: '28 Aug 2026', lastContacted: '20 Sep 2026', requirement: '2,000 sqft Office', stage: 'Quotation Sent', value: '₹2.1L/month', lastActivity: '5 days ago', archivedOn: '2026-09-20', archivedBy: 'Priya', reason: 'Chose another building', req: { area: '2,000 sq.ft', purpose: 'Corporate Office', location: 'Coimbatore', floor: '4th floor', parking: '6 Slots Required', moveIn: 'Within 1 month', budget: '₹1.9L – ₹2.2L / month' }, spaces: [{ code: 'B-404', size: '2,050 sq.ft', floor: '4th Floor', proposedOn: '12 Sep 2026', price: '₹2,10,000/month' }], counts: { chat: 11, quotations: 2, notes: 6, docs: 1 } },
    { id: 'greenleaf-foods', leadId: 'LD-2026-0112', company: 'Greenleaf Foods', contact: 'Divya Rao', designation: 'Founder', phone: '+91 96000 81234', email: 'divya@greenleaf.food', source: 'Instagram', owner: 'Kishore', added: '22 Aug 2026', lastContacted: '18 Sep 2026', requirement: '800 sqft Retail', stage: 'Negotiation', value: '₹65,000/month', lastActivity: '1 week ago', archivedOn: '2026-09-18', archivedBy: 'Kishore', reason: 'Needs a street-facing unit we don’t have', req: { area: '750–850 sq.ft', purpose: 'Retail Café', location: 'Coimbatore', floor: 'Ground floor only', parking: '2 Slots Required', moveIn: 'Within 6 weeks', budget: '₹55K – ₹70K / month' }, spaces: [{ code: 'G-07', size: '820 sq.ft', floor: 'Ground Floor', proposedOn: '02 Sep 2026', price: '₹68,000/month' }], counts: { chat: 17, quotations: 1, notes: 4, docs: 0 } },
    { id: 'nova-labs', leadId: 'LD-2026-0104', company: 'Nova Labs', contact: 'Karthik Subramanian', designation: 'Lab Director', phone: '+91 98945 33107', email: 'karthik@novalabs.in', source: 'Email', owner: 'Ram', added: '14 Aug 2026', lastContacted: '11 Sep 2026', requirement: '1,200 sqft Lab', stage: 'Qualified', value: '₹1.2L/month', lastActivity: '2 weeks ago', archivedOn: '2026-09-11', archivedBy: 'Ram', reason: 'Lab ventilation requirement not met', req: { area: '1,200 sq.ft', purpose: 'R&D Lab', location: 'Coimbatore', floor: 'Any', parking: '4 Slots Required', moveIn: 'Within 3 months', budget: '₹1L – ₹1.3L / month' }, spaces: [], counts: { chat: 5, quotations: 0, notes: 3, docs: 2 } },
    { id: 'zenith-logistics', leadId: 'LD-2026-0097', company: 'Zenith Logistics', contact: 'Anand Prakash', designation: 'Fleet Manager', phone: '+91 97890 11456', email: 'anand.p@zenithlog.com', source: 'WhatsApp', owner: 'Arun', added: '09 Aug 2026', lastContacted: '10 Sep 2026', requirement: '6 Parking Slots', stage: 'Requirement Received', value: '₹12,000/month', lastActivity: '2 weeks ago', archivedOn: '2026-09-10', archivedBy: 'Arun', reason: 'No response for 30 days', req: { area: '—', purpose: 'Fleet parking', location: 'Coimbatore', floor: 'Basement B2', parking: '6 Slots Required', moveIn: 'Immediately', budget: '₹10K – ₹12K / month' }, spaces: [], counts: { chat: 3, quotations: 0, notes: 1, docs: 0 } },
    { id: 'bluepeak-consulting', leadId: 'LD-2026-0088', company: 'Bluepeak Consulting', contact: 'Lakshmi Venkat', designation: 'Office Manager', phone: '+91 99404 67720', email: 'lakshmi@bluepeak.co', source: 'Website', owner: 'Priya', added: '01 Aug 2026', lastContacted: '02 Sep 2026', requirement: '1,000 sqft Office', stage: 'Quotation Sent', value: '₹98,000/month', lastActivity: '3 weeks ago', archivedOn: '2026-09-02', archivedBy: 'Priya', reason: 'Quotation expired without a reply', req: { area: '1,000 sq.ft', purpose: 'Consulting Office', location: 'Coimbatore', floor: '2nd floor', parking: '2 Slots Required', moveIn: 'Within 1 month', budget: '₹90K – ₹1L / month' }, spaces: [{ code: 'A-208', size: '1,020 sq.ft', floor: '2nd Floor', proposedOn: '12 Aug 2026', price: '₹98,000/month' }], counts: { chat: 8, quotations: 1, notes: 4, docs: 1 } },
    { id: 'orbit-media', leadId: 'LD-2026-0079', company: 'Orbit Media', contact: 'Farhan Ali', designation: 'Producer', phone: '+91 98844 90312', email: 'farhan@orbitmedia.tv', source: 'Referral', owner: 'Ram', added: '24 Jul 2026', lastContacted: '27 Aug 2026', requirement: '1,800 sqft Studio', stage: 'Negotiation', value: '₹1.6L/month', lastActivity: '1 month ago', archivedOn: '2026-08-27', archivedBy: 'Ram', reason: 'Soundproofing cost disagreement', req: { area: '1,800 sq.ft', purpose: 'Recording Studio', location: 'Coimbatore', floor: 'Any', parking: '4 Slots Required', moveIn: 'Within 2 months', budget: '₹1.4L – ₹1.6L / month' }, spaces: [{ code: 'C-110', size: '1,780 sq.ft', floor: '1st Floor', proposedOn: '05 Aug 2026', price: '₹1,60,000/month' }], counts: { chat: 12, quotations: 2, notes: 7, docs: 1 } },
    { id: 'sunrise-textiles', leadId: 'LD-2026-0071', company: 'Sunrise Textiles', contact: 'Gowri Mohan', designation: 'Regional Head', phone: '+91 94430 28815', email: 'gowri@sunrisetex.in', source: 'Business Card', owner: 'Kishore', added: '15 Jul 2026', lastContacted: '21 Aug 2026', requirement: '2,200 sqft Office', stage: 'Requirement Received', value: '₹2.3L/month', lastActivity: '1 month ago', archivedOn: '2026-08-21', archivedBy: 'Kishore', reason: 'Moved the regional office to Tiruppur', req: { area: '2,200 sq.ft', purpose: 'Regional Office', location: 'Coimbatore', floor: '3rd floor', parking: '5 Slots Required', moveIn: 'Next quarter', budget: '₹2L – ₹2.4L / month' }, spaces: [], counts: { chat: 7, quotations: 0, notes: 3, docs: 1 } }
  ];

  /* Leads other than Arun Kumar don't have hand-written Q&A — derive eight
     questions from their requirement fields so every overview has them. */
  function questionsFor(l) {
    if (l.questions) return l.questions;
    const r = l.req;
    return [
      ['What size of space are you looking for?', r.area === '—' ? 'No office space — parking only.' : r.area + '.'],
      ['Which floor do you prefer?', r.floor + '.'],
      ['How many parking slots do you require?', r.parking.replace(' Required', '') + '.'],
      ['When are you planning to move in?', r.moveIn + '.'],
      ['What is your monthly budget?', r.budget.replace(' / month', ' per month') + '.'],
      ['What will the space be used for?', r.purpose + '.'],
      ['Is this location fixed?', 'Yes — ' + r.location + ' only.'],
      ['Who signs off on the agreement?', l.contact + ' (' + l.designation + ').']
    ];
  }

  function aiFor(l) {
    if (l.ai) return l.ai;
    return {
      title: 'Worth another follow-up before closing',
      text: l.contact + ' last engaged ' + l.lastActivity + '. Leads archived for “' + l.reason.toLowerCase() + '” are restored and re-engaged about a third of the time — consider a salesperson check-in.'
    };
  }

  function initials(name) {
    return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split('-');
    return d + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m) - 1] + ' ' + y;
  }

  /* ---- Session store ----------------------------------------------------- */
  const KEY = 'facilio.archive.v1';
  let memory = { restored: {}, deleted: {}, status: {}, history: {}, dismissedAi: {} };
  function load() {
    try {
      const raw = window.sessionStorage.getItem(KEY);
      if (raw) memory = Object.assign(memory, JSON.parse(raw));
    } catch (e) { /* storage unavailable — keep in-memory state */ }
    return memory;
  }
  function save() {
    try { window.sessionStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* ignore */ }
  }
  load();

  function isArchived(id) { return !memory.restored[id] && !memory.deleted[id]; }

  return {
    MODULES, STAGE_META, STATUS_OPTIONS,
    initials, formatDate, aiFor,
    /* Questions picked in Communication → Import chat replace a lead's list
       on the Business Hub Lead overview (session only). */
    questionsFor(l, key) {
      try {
        const picked = JSON.parse(window.sessionStorage.getItem('facilio.importedQuestions.v1') || '{}')[key];
        if (picked && picked.length) return picked;
      } catch (e) { /* ignore */ }
      return questionsFor(l);
    },
    all() { return LEADS.slice(); },
    archived() { return LEADS.filter((l) => isArchived(l.id)); },
    /* Leads created by Communication → Import chat → "Go to leads" live in
       sessionStorage (facilio.importedLeads.v1) and open on the same screen. */
    byId(id) {
      const seeded = LEADS.find((l) => l.id === id);
      if (seeded) return seeded;
      try { return JSON.parse(window.sessionStorage.getItem('facilio.importedLeads.v1') || '{}')[id] || null; }
      catch (e) { return null; }
    },
    isArchived,
    restoredInfo(id) { return memory.restored[id] || null; },
    isDeleted(id) { return !!memory.deleted[id]; },
    statusOf(l, key) { return memory.status[key || l.id] || l.status || 'Waiting for Confirmation'; },
    stageOf(l) { return memory.status[l.id] && memory.status[l.id] !== 'Waiting for Confirmation' ? memory.status[l.id] : l.stage; },
    historyOf(id) { return memory.history[id] || []; },
    isAiDismissed(id) { return !!memory.dismissedAi[id]; },
    archivedLeadCount() { return LEADS.filter((l) => isArchived(l.id)).length; },
    deletedLeadCount() { return 3 + Object.keys(memory.deleted).length; },

    restore(id, items) { memory.restored[id] = { items, at: new Date().toISOString() }; this.addHistory(id, 'restored', 'Lead restored', 'Restored with ' + items.join(', ').toLowerCase() + '.'); save(); },
    remove(id) { memory.deleted[id] = true; save(); },
    setStatus(id, status, note) { memory.status[id] = status; this.addHistory(id, 'status', 'Status changed to ' + status, note || 'Updated from the archive.'); save(); },
    dismissAi(id, flag) { if (flag) memory.dismissedAi[id] = true; else delete memory.dismissedAi[id]; save(); },
    addHistory(id, kind, title, text) {
      memory.history[id] = memory.history[id] || [];
      memory.history[id].unshift({ kind, title, text, at: new Date().toISOString() });
      save();
    }
  };
})();
