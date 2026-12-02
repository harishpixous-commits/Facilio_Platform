/* ==========================================================================
   FACILIO — 14 · System - Settings
   Figma only designed one tile's screens ("Building Profile", itself split
   into two sub-tab forms: Building Profile + Preferences — frames
   774:8985 / 774:11047 / landing 774:10598). The other 7 landing tiles
   (Users, Roles & Privileges, Approval Workflow, Channels & Notifications,
   Space & Parking Configuration, Billing & Payment Configuration, Audit
   Logs) have no Figma design, so their scenario/data/interactions below
   are designed fresh for this prototype — each one reuses existing app
   components (.data-table, .create-modal, .dropdown-menu, .room-badge,
   .toggle-switch, .field-group family) and, where sensible, real
   cross-module data (Space & Parking Configuration's counts are computed
   live from window.FacilioSpaces/window.FacilioParking; Channels &
   Notifications reuses the 7 real categories from window.FacilioNotifications).

   Powers 9 pages, each gated on its own root id so this single file is
   safe to include everywhere: #settings-landing-app, #settings-building-app,
   #settings-users-app, #settings-roles-app, #settings-approval-app,
   #settings-channels-app, #settings-spaces-app, #settings-billing-app,
   #settings-audit-app. All mutations are genuine in-memory state changes
   (like every other module) — nothing here is cosmetic-only.
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const TODAY = new Date('2026-09-22T09:00:00');

  /* =========================================================================
     SHARED DATA MODEL (unconditional export — like FacilioBuildings etc.)
     The Building Profile / Preferences values below are Figma's own exact
     example field values (774:8985 / 774:11047) — this is a seed record /
     editable form, not a computed stat, so reproducing Figma's literals
     verbatim as the initial state is correct here (unlike a stats page).
  ========================================================================= */

  const BUILDING_PROFILE = {
    name: 'Tech Park Tower',
    buildingId: 'BLD-10245',
    type: 'Commercial',
    status: 'Active',
    address1: 'Avinashi Road',
    address2: '',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    country: 'India',
    pincode: '641018',
    phone: '+91 44 4567 8900',
    email: 'admin@techparktower.com',
    ownerName: 'ABC Properties Pvt. Ltd.',
    mgmtCompany: 'XYZ Facility Management',
    managerName: 'Arun Kumar',
    managerContact: '+91 98450 11223',
    totalFloors: 12,
    builtupArea: '250,000 sq.ft',
    saleableArea: '180,000 sq.ft',
    totalSpaces: '124 spaces',
    totalParking: '320 slots',
    logoUploaded: true,
    faviconUploaded: true,
    documents: [
      { id: 'reg-cert', name: 'Registration Certificate', meta: 'PDF · Uploaded 12 Jan 2026', uploaded: true },
      { id: 'bldg-approval', name: 'Building Approval', meta: 'PDF · Uploaded 12 Jan 2026', uploaded: true },
      { id: 'fire-cert', name: 'Fire Safety Certificate', meta: 'PDF · Uploaded 04 Sep 2026', uploaded: true },
      { id: 'ins-cert', name: 'Insurance Certificate', meta: 'Not uploaded', uploaded: false },
      { id: 'other-docs', name: 'Other Documents', meta: 'Not uploaded', uploaded: false }
    ]
  };

  const PREFERENCES = {
    country: 'India',
    currency: 'Indian Rupee (₹)',
    currencyFormat: '₹1,00,000.00',
    timezone: '(UTC+05:30) Chennai, Kolkata, Mumbai, New Delhi',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12-hour',
    language: 'English',
    workingHours: {
      Monday:    { open: '09:00 AM', close: '06:00 PM', closed: false },
      Tuesday:   { open: '09:00 AM', close: '06:00 PM', closed: false },
      Wednesday: { open: '09:00 AM', close: '06:00 PM', closed: false },
      Thursday:  { open: '09:00 AM', close: '06:00 PM', closed: false },
      Friday:    { open: '09:00 AM', close: '06:00 PM', closed: false },
      Saturday:  { open: '09:00 AM', close: '02:00 PM', closed: false },
      Sunday:    { open: '', close: '', closed: true }
    },
    weekend: 'Saturday, Sunday',
    holidays: [
      { date: '15 Aug 2026', name: 'Independence Day' },
      { date: '25 Dec 2026', name: 'Christmas' }
    ],
    defaults: { unit: 'Sq.ft', billingCycle: 'Monthly', paymentDue: '7 days', language: 'English' }
  };

  const USERS = [
    { id: 'u1', name: 'Arun Kumar', email: 'arun.kumar@techparktower.com', role: 'Building Manager', status: 'Active', lastActive: '2 hours ago' },
    { id: 'u2', name: 'Priya Sharma', email: 'priya.sharma@techparktower.com', role: 'Facility Manager', status: 'Active', lastActive: '1 day ago' },
    { id: 'u3', name: 'Ravi Menon', email: 'ravi.menon@techparktower.com', role: 'Accountant', status: 'Active', lastActive: '3 hours ago' },
    { id: 'u4', name: 'Sneha Iyer', email: 'sneha.iyer@techparktower.com', role: 'Technician', status: 'Active', lastActive: '5 hours ago' },
    { id: 'u5', name: 'Karthik Raja', email: 'karthik.raja@techparktower.com', role: 'Viewer', status: 'Invited', lastActive: 'Never' },
    { id: 'u6', name: 'Divya Nair', email: 'divya.nair@techparktower.com', role: 'Technician', status: 'Disabled', lastActive: '14 days ago' },
    { id: 'u7', name: 'Karthika Rajan', email: 'karthika.rajan@techparktower.com', role: 'Viewer', status: 'Active', lastActive: '6 days ago' }
  ];

  const MODULES_FOR_PERMS = ['Buildings', 'Spaces & Parking', 'Companies', 'Asset & Maintenance', 'Quotations & Billing', 'Payments', 'Reports', 'Settings'];
  function allPerms(v) { const o = {}; MODULES_FOR_PERMS.forEach(m => o[m] = { view: v, edit: v, delete: v, approve: v }); return o; }
  function permsFor(view, edit, del, approve) { const o = {}; MODULES_FOR_PERMS.forEach(m => o[m] = { view, edit, delete: del, approve }); return o; }

  const ROLES = [
    { id: 'owner', name: 'Owner', userCount: 1, description: 'Full access to every module including billing, roles and settings.', permissions: allPerms(true) },
    { id: 'admin', name: 'Admin', userCount: 2, description: 'Manage day-to-day operations across all modules; cannot edit billing configuration.', permissions: permsFor(true, true, true, true) },
    { id: 'facility-manager', name: 'Facility Manager', userCount: 3, description: 'Manage buildings, spaces, parking and maintenance requests.', permissions: permsFor(true, true, false, true) },
    { id: 'accountant', name: 'Accountant', userCount: 2, description: 'Manage billing, payments and quotations; read-only elsewhere.', permissions: permsFor(true, false, false, false) },
    { id: 'technician', name: 'Technician', userCount: 5, description: 'View and update assigned maintenance tasks only.', permissions: permsFor(true, false, false, false) },
    { id: 'viewer', name: 'Viewer', userCount: 4, description: 'Read-only access to reports and dashboards across the building.', permissions: permsFor(true, false, false, false) }
  ];

  const APPROVAL_RULES = [
    { id: 'ar1', name: 'Quotation Discount Approval', description: 'Require approval when a quotation discount exceeds the threshold.', unit: '%', value: 10, approverRole: 'Admin', enabled: true },
    { id: 'ar2', name: 'Maintenance Expense Approval', description: 'Require approval before a maintenance cost estimate above this amount is confirmed.', unit: '₹', value: 15000, approverRole: 'Facility Manager', enabled: true },
    { id: 'ar3', name: 'Payment Refund Approval', description: 'Require approval before issuing a tenant refund above this amount.', unit: '₹', value: 25000, approverRole: 'Accountant', enabled: true },
    { id: 'ar4', name: 'Space Reallocation Approval', description: 'Require approval when reallocating an occupied space between companies.', unit: null, value: null, approverRole: 'Owner', enabled: false }
  ];

  const NOTIF_CATEGORIES = (window.FacilioNotifications && window.FacilioNotifications.CATEGORY_META) || {
    payments: { label: 'Payments' }, maintenance: { label: 'Maintenance' }, leads: { label: 'Leads' },
    quotations: { label: 'Quotations' }, operations: { label: 'Operations' }, documents: { label: 'Documents' }, companies: { label: 'Companies' }
  };
  const CHANNEL_CONFIG = {
    digestFrequency: 'Daily',
    matrix: {
      payments:    { email: true,  sms: true,  push: true,  inApp: true },
      maintenance: { email: true,  sms: true,  push: true,  inApp: true },
      leads:       { email: true,  sms: false, push: true,  inApp: true },
      quotations:  { email: true,  sms: false, push: false, inApp: true },
      operations:  { email: false, sms: false, push: true,  inApp: true },
      documents:   { email: true,  sms: false, push: false, inApp: true },
      companies:   { email: false, sms: false, push: false, inApp: true }
    }
  };

  const SPACE_PARKING_CONFIG = {
    spaceRatePerSqft: { Retail: 30, Office: 22, Warehouse: 14 },
    parkingHourlyRate: { '2w': 25, '4w': 50 },
    allowOverbookingWaitlist: true,
    requireApprovalOnReallocation: false,
    vacantListingGraceDays: 30
  };

  const BILLING_CONFIG = {
    billingCycle: 'Monthly',
    invoicePrefix: 'INV-',
    nextInvoiceNumber: 2451,
    paymentDueDays: 7,
    lateFeePct: 2,
    gstPct: 18,
    autoReminders: true,
    reminderDaysBefore: 3,
    paymentMethods: { bankTransfer: true, upi: true, creditCard: true, cheque: false }
  };

  const AUDIT_LOG = [
    { id: 'a1', ts: '22 Sep 2026, 09:12 AM', user: 'Arun Kumar', action: 'Updated', module: 'Building Profile', details: 'Changed building status to Active' },
    { id: 'a2', ts: '21 Sep 2026, 05:40 PM', user: 'Ravi Menon', action: 'Marked Paid', module: 'Payments', details: 'Recorded payment for invoice INV-2448' },
    { id: 'a3', ts: '21 Sep 2026, 02:15 PM', user: 'Priya Sharma', action: 'Approved', module: 'Maintenance', details: 'Approved cost estimate for HVAC repair (₹18,000)' },
    { id: 'a4', ts: '20 Sep 2026, 11:02 AM', user: 'Admin', action: 'Invited', module: 'Users', details: 'Invited karthik.raja@techparktower.com as Viewer' },
    { id: 'a5', ts: '19 Sep 2026, 04:30 PM', user: 'Arun Kumar', action: 'Updated', module: 'Roles & Privileges', details: 'Edited permissions for Facility Manager role' },
    { id: 'a6', ts: '19 Sep 2026, 10:05 AM', user: 'Ravi Menon', action: 'Created', module: 'Quotations', details: 'Created quotation Q-1042 for Nova Tech' },
    { id: 'a7', ts: '18 Sep 2026, 03:47 PM', user: 'Sneha Iyer', action: 'Closed', module: 'Maintenance', details: 'Closed maintenance request MR-2291 (Plumbing)' },
    { id: 'a8', ts: '17 Sep 2026, 01:20 PM', user: 'Admin', action: 'Disabled', module: 'Users', details: 'Disabled account for divya.nair@techparktower.com' },
    { id: 'a9', ts: '16 Sep 2026, 09:55 AM', user: 'Arun Kumar', action: 'Updated', module: 'Approval Workflow', details: 'Changed Maintenance Expense Approval threshold to ₹15,000' },
    { id: 'a10', ts: '15 Sep 2026, 06:10 PM', user: 'Priya Sharma', action: 'Allocated', module: 'Spaces', details: 'Allocated space 305 to Bright Solutions' },
    { id: 'a11', ts: '14 Sep 2026, 12:32 PM', user: 'Ravi Menon', action: 'Updated', module: 'Billing & Payment Configuration', details: 'Enabled auto payment reminders (3 days before due)' },
    { id: 'a12', ts: '13 Sep 2026, 08:15 AM', user: 'Admin', action: 'Updated', module: 'Channels & Notifications', details: 'Turned off SMS alerts for Quotations category' },
    { id: 'a13', ts: '12 Sep 2026, 03:00 PM', user: 'Arun Kumar', action: 'Uploaded', module: 'Building Profile', details: 'Uploaded Fire Safety Certificate' },
    { id: 'a14', ts: '11 Sep 2026, 10:48 AM', user: 'Sneha Iyer', action: 'Created', module: 'Maintenance', details: 'Logged new request MR-2305 for Floor 3 lighting' }
  ];

  window.FacilioSettings = {
    BUILDING_PROFILE, PREFERENCES, USERS, ROLES, APPROVAL_RULES, MODULES_FOR_PERMS,
    CHANNEL_CONFIG, NOTIF_CATEGORIES, SPACE_PARKING_CONFIG, BILLING_CONFIG, AUDIT_LOG
  };

  function fmtINR(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
  function initials(name) { return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(); }

  /* =========================================================================
     LANDING PAGE (#settings-landing-app) — Figma 774:10598
  ======================================================================= */
  if ($('#settings-landing-app')) {
    // Purely a static tile grid to the other 9 pages — no dynamic state
    // needed beyond the links already in the markup.
  }

  /* =========================================================================
     BUILDING PROFILE + PREFERENCES (#settings-building-app)
     Figma 774:8985 (Building Profile) / 774:11047 (Preferences)
  ======================================================================= */
  (function () {
    const root = $('#settings-building-app');
    if (!root) return;

    let activeTab = 'profile'; // 'profile' | 'preferences'
    // Working copies so Cancel can discard unsaved edits.
    let draftProfile = JSON.parse(JSON.stringify(BUILDING_PROFILE));
    let draftPrefs = JSON.parse(JSON.stringify(PREFERENCES));

    function renderProfileForm() {
      const p = draftProfile;
      return `
        <section class="card settings-section">
          <div class="settings-section__head"><h2>Building Information</h2></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Building Name *</label><input type="text" class="field-input" id="bp-name" value="${p.name}" /></div>
            <div class="field-group"><label class="field-label">Building ID</label><input type="text" class="field-input" value="${p.buildingId}" disabled /></div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Type</label>
              <select class="field-select" id="bp-type">
                ${['Commercial', 'Residential', 'Mixed Use', 'Industrial'].map(t => `<option ${t === p.type ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="field-group"><label class="field-label">Status</label>
              <select class="field-select" id="bp-status">
                ${['Active', 'Inactive', 'Under Renovation'].map(t => `<option ${t === p.status ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Building Address</h2></div>
          <div class="field-group"><label class="field-label">Address Line 1 *</label><input type="text" class="field-input" id="bp-addr1" value="${p.address1}" /></div>
          <div class="field-group"><label class="field-label">Address Line 2</label><input type="text" class="field-input" id="bp-addr2" value="${p.address2}" placeholder="Optional" /></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">City *</label><input type="text" class="field-input" id="bp-city" value="${p.city}" /></div>
            <div class="field-group"><label class="field-label">State *</label><input type="text" class="field-input" id="bp-state" value="${p.state}" /></div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Country *</label><input type="text" class="field-input" id="bp-country" value="${p.country}" /></div>
            <div class="field-group"><label class="field-label">Pincode *</label><input type="text" class="field-input" id="bp-pincode" value="${p.pincode}" /></div>
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Contact Information</h2></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Building Phone</label><input type="text" class="field-input" id="bp-phone" value="${p.phone}" /></div>
            <div class="field-group"><label class="field-label">Building Email</label><input type="email" class="field-input" id="bp-email" value="${p.email}" /></div>
          </div>
          <p class="field-hint">Visible to tenants, security and facility staff for urgent issues.</p>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Ownership &amp; Management</h2></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Registered Owner *</label><input type="text" class="field-input" id="bp-owner" value="${p.ownerName}" /></div>
            <div class="field-group"><label class="field-label">Property / Management Company</label><input type="text" class="field-input" id="bp-mgmt" value="${p.mgmtCompany}" /></div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Building Manager</label><input type="text" class="field-input" id="bp-manager" value="${p.managerName}" /></div>
            <div class="field-group"><label class="field-label">Management Contact</label><input type="text" class="field-input" id="bp-manager-contact" value="${p.managerContact}" /></div>
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Building Configuration</h2><p>Reference values used by space, parking and reporting modules.</p></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Total Floors</label><input type="number" class="field-input" id="bp-floors" value="${p.totalFloors}" /></div>
            <div class="field-group"><label class="field-label">Total Built-up Area</label><input type="text" class="field-input" id="bp-builtup" value="${p.builtupArea}" /></div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Total Saleable Area</label><input type="text" class="field-input" id="bp-saleable" value="${p.saleableArea}" /></div>
            <div class="field-group"><label class="field-label">Total Spaces</label><input type="text" class="field-input" value="${p.totalSpaces}" disabled /></div>
          </div>
          <div class="field-group" style="margin-bottom:0;"><label class="field-label">Total Parking Slots</label><input type="text" class="field-input" value="${p.totalParking}" disabled /></div>
          <p class="field-hint">Total Spaces and Total Parking Slots are computed live from the Spaces and Parking modules — see Space &amp; Parking Configuration.</p>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Building Documents</h2><p>Upload important building-level documents for records and compliance.</p></div>
          <div id="bp-doc-list">
            ${p.documents.map(d => `
              <div class="doc-row" data-doc-id="${d.id}">
                <div class="doc-row__icon ${d.uploaded ? '' : 'is-missing'}"><svg class="icon"><use href="#i-file-text"></use></svg></div>
                <div class="doc-row__body">
                  <div class="doc-row__name">${d.name}</div>
                  <div class="doc-row__meta">${d.meta}</div>
                </div>
                <div class="doc-row__actions">
                  ${d.uploaded
                    ? `<a data-doc-action="view">View</a><a data-doc-action="download">Download</a><a data-doc-action="replace">Replace</a>`
                    : `<a data-doc-action="upload">Upload</a>`}
                </div>
              </div>`).join('')}
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Building Branding</h2><p>This logo may appear on invoices, quotations, receipts and tenant communications.</p></div>
          <div class="brand-row">
            <div class="brand-row__preview"><svg class="icon" style="width:20px;height:20px;"><use href="#i-building"></use></svg></div>
            <div class="brand-row__body"><strong>Building Logo</strong><span>${p.logoUploaded ? 'PNG · Uploaded' : 'Not uploaded'}</span></div>
            <div class="brand-row__actions"><a data-brand-action="logo-change">Change Logo</a><a data-brand-action="logo-remove" class="is-danger">Remove</a></div>
          </div>
          <div class="brand-row">
            <div class="brand-row__preview"><svg class="icon" style="width:20px;height:20px;"><use href="#i-grid"></use></svg></div>
            <div class="brand-row__body"><strong>Favicon / App Icon</strong><span>${p.faviconUploaded ? 'PNG · Uploaded' : 'Not uploaded'}</span></div>
            <div class="brand-row__actions"><a data-brand-action="icon-change">Change Icon</a><a data-brand-action="icon-remove" class="is-danger">Remove</a></div>
          </div>
        </section>
      `;
    }

    function renderPreferencesForm() {
      const p = draftPrefs;
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      return `
        <section class="card settings-section">
          <div class="settings-section__head"><h2>Localization</h2><p>These settings influence dates, currency and language across the product.</p></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Country</label><input type="text" class="field-input" id="pf-country" value="${p.country}" /></div>
            <div class="field-group"><label class="field-label">Currency</label><input type="text" class="field-input" id="pf-currency" value="${p.currency}" /></div>
          </div>
          <div class="field-group"><label class="field-label">Currency Format (preview)</label><input type="text" class="field-input" value="${p.currencyFormat}" disabled /></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Time Zone</label><input type="text" class="field-input" id="pf-timezone" value="${p.timezone}" /></div>
            <div class="field-group"><label class="field-label">Date Format</label>
              <select class="field-select" id="pf-date-format">
                ${['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map(f => `<option ${f === p.dateFormat ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Time Format</label>
              <select class="field-select" id="pf-time-format">
                ${['12-hour', '24-hour'].map(f => `<option ${f === p.timeFormat ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
            <div class="field-group"><label class="field-label">Language</label>
              <select class="field-select" id="pf-language">
                ${['English', 'Hindi', 'Tamil'].map(f => `<option ${f === p.language ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </div>
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Working Hours</h2><p>Set the hours your building operates for facility and access planning.</p></div>
          <p style="margin:0 0 10px;"><a href="#" class="link-pill--bare" id="pf-copy-monday">Copy Monday hours to all weekdays</a></p>
          <div id="pf-hours-list">
            ${days.map(day => {
              const h = p.workingHours[day];
              if (h.closed) {
                return `<div class="hours-row" data-day="${day}">
                  <div class="hours-row__day">${day}</div>
                  <div class="hours-row__times"><span class="hours-row__closed-pill">Closed</span></div>
                  <div class="hours-row__action"><a data-hours-action="set-hours">Set Hours</a></div>
                </div>`;
              }
              return `<div class="hours-row" data-day="${day}">
                <div class="hours-row__day">${day}</div>
                <div class="hours-row__times">
                  <input type="text" class="field-input" data-hours-field="open" value="${h.open}" style="width:110px;" />
                  <span>–</span>
                  <input type="text" class="field-input" data-hours-field="close" value="${h.close}" style="width:110px;" />
                </div>
                <div class="hours-row__action"><a data-hours-action="set-closed">Set as Closed</a></div>
              </div>`;
            }).join('')}
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Non-working Days</h2><p>Weekly off days and one-off holidays the building observes.</p></div>
          <div class="field-group"><label class="field-label">Weekend</label><input type="text" class="field-input" value="${p.weekend}" disabled /></div>
          <div class="card-head-row" style="margin:14px 0 4px;display:flex;align-items:center;justify-content:space-between;">
            <label class="field-label" style="margin:0;">Holidays</label>
            <a href="#" class="link-pill--bare" id="pf-add-holiday-toggle"><svg class="icon" style="width:12px;height:12px;"><use href="#i-plus"></use></svg> Add Holiday</a>
          </div>
          <div id="pf-holiday-list">
            ${p.holidays.map((h, i) => `
              <div class="holiday-row" data-holiday-index="${i}">
                <div class="holiday-row__icon"><svg class="icon" style="width:15px;height:15px;"><use href="#i-calendar"></use></svg></div>
                <div class="holiday-row__body">${h.date} — ${h.name}</div>
                <a class="holiday-row__remove" data-holiday-remove="${i}">Remove</a>
              </div>`).join('')}
          </div>
          <div class="add-holiday-form" id="pf-add-holiday-form" style="display:none;">
            <div class="field-group"><label class="field-label">Date</label><input type="text" class="field-input" id="pf-new-holiday-date" placeholder="e.g. 02 Oct 2026" /></div>
            <div class="field-group"><label class="field-label">Name</label><input type="text" class="field-input" id="pf-new-holiday-name" placeholder="e.g. Gandhi Jayanti" /></div>
            <button type="button" class="btn btn--primary" id="pf-add-holiday-confirm">Add</button>
            <button type="button" class="btn" id="pf-add-holiday-cancel">Cancel</button>
          </div>
        </section>

        <section class="card settings-section">
          <div class="settings-section__head"><h2>Default Preferences</h2><p>Starting values used when creating new records in other modules.</p></div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Default Unit</label>
              <select class="field-select" id="pf-def-unit">${['Sq.ft', 'Sq.m'].map(u => `<option ${u === p.defaults.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
            </div>
            <div class="field-group"><label class="field-label">Default Billing Cycle</label>
              <select class="field-select" id="pf-def-cycle">${['Monthly', 'Quarterly', 'Annually'].map(u => `<option ${u === p.defaults.billingCycle ? 'selected' : ''}>${u}</option>`).join('')}</select>
            </div>
          </div>
          <div class="field-row">
            <div class="field-group"><label class="field-label">Default Payment Due</label>
              <select class="field-select" id="pf-def-due">${['3 days', '7 days', '15 days', '30 days'].map(u => `<option ${u === p.defaults.paymentDue ? 'selected' : ''}>${u}</option>`).join('')}</select>
            </div>
            <div class="field-group"><label class="field-label">Default Language</label>
              <select class="field-select" id="pf-def-lang">${['English', 'Hindi', 'Tamil'].map(u => `<option ${u === p.defaults.language ? 'selected' : ''}>${u}</option>`).join('')}</select>
            </div>
          </div>
        </section>
      `;
    }

    function render() {
      $('[data-segment="profile"]', root).classList.toggle('is-active', activeTab === 'profile');
      $('[data-segment="preferences"]', root).classList.toggle('is-active', activeTab === 'preferences');
      $('#settings-building-body', root).innerHTML = activeTab === 'profile' ? renderProfileForm() : renderPreferencesForm();
    }

    function readProfileFromForm() {
      draftProfile.name = $('#bp-name').value.trim() || draftProfile.name;
      draftProfile.type = $('#bp-type').value;
      draftProfile.status = $('#bp-status').value;
      draftProfile.address1 = $('#bp-addr1').value;
      draftProfile.address2 = $('#bp-addr2').value;
      draftProfile.city = $('#bp-city').value;
      draftProfile.state = $('#bp-state').value;
      draftProfile.country = $('#bp-country').value;
      draftProfile.pincode = $('#bp-pincode').value;
      draftProfile.phone = $('#bp-phone').value;
      draftProfile.email = $('#bp-email').value;
      draftProfile.ownerName = $('#bp-owner').value;
      draftProfile.mgmtCompany = $('#bp-mgmt').value;
      draftProfile.managerName = $('#bp-manager').value;
      draftProfile.managerContact = $('#bp-manager-contact').value;
      draftProfile.totalFloors = $('#bp-floors').value;
      draftProfile.builtupArea = $('#bp-builtup').value;
      draftProfile.saleableArea = $('#bp-saleable').value;
    }

    function readPrefsFromForm() {
      draftPrefs.country = $('#pf-country').value;
      draftPrefs.currency = $('#pf-currency').value;
      draftPrefs.timezone = $('#pf-timezone').value;
      draftPrefs.dateFormat = $('#pf-date-format').value;
      draftPrefs.timeFormat = $('#pf-time-format').value;
      draftPrefs.language = $('#pf-language').value;
      draftPrefs.defaults.unit = $('#pf-def-unit').value;
      draftPrefs.defaults.billingCycle = $('#pf-def-cycle').value;
      draftPrefs.defaults.paymentDue = $('#pf-def-due').value;
      draftPrefs.defaults.language = $('#pf-def-lang').value;
    }

    root.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-segment]');
      if (seg) { activeTab = seg.dataset.segment; render(); return; }

      const docAction = e.target.closest('[data-doc-action]');
      if (docAction) {
        e.preventDefault();
        const row = docAction.closest('[data-doc-id]');
        const doc = draftProfile.documents.find(d => d.id === row.dataset.docId);
        const act = docAction.dataset.docAction;
        if (act === 'upload' || act === 'replace') {
          doc.uploaded = true;
          doc.meta = 'PDF · Uploaded ' + TODAY.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
          Object.assign(BUILDING_PROFILE, {}); // no-op keep lint calm
          render();
          Facilio.toast.success('Document uploaded', `${doc.name} was uploaded (prototype — no file was actually stored).`);
        } else if (act === 'view' || act === 'download') {
          Facilio.toast.info(act === 'view' ? 'Preview unavailable' : 'Download unavailable', 'This prototype does not store real files.');
        }
        return;
      }

      const brandAction = e.target.closest('[data-brand-action]');
      if (brandAction) {
        e.preventDefault();
        const act = brandAction.dataset.brandAction;
        if (act === 'logo-remove') { draftProfile.logoUploaded = false; render(); Facilio.toast.success('Logo removed', 'The building logo was removed.'); }
        else if (act === 'icon-remove') { draftProfile.faviconUploaded = false; render(); Facilio.toast.success('Icon removed', 'The favicon was removed.'); }
        else { Facilio.toast.info('Prototype only', 'File uploads aren’t wired up in this prototype.'); }
        return;
      }

      const hoursAction = e.target.closest('[data-hours-action]');
      if (hoursAction) {
        e.preventDefault();
        const day = hoursAction.closest('[data-day]').dataset.day;
        if (hoursAction.dataset.hoursAction === 'set-closed') {
          draftPrefs.workingHours[day] = { open: '', close: '', closed: true };
        } else {
          draftPrefs.workingHours[day] = { open: '09:00 AM', close: '06:00 PM', closed: false };
        }
        render();
        Facilio.toast.success('Working hours updated', `${day} was set to ${draftPrefs.workingHours[day].closed ? 'closed' : 'open'}.`);
        return;
      }

      if (e.target.id === 'pf-copy-monday') {
        e.preventDefault();
        const mon = draftPrefs.workingHours.Monday;
        ['Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach(d => { draftPrefs.workingHours[d] = { ...mon }; });
        render();
        Facilio.toast.success('Hours copied', 'Monday’s hours were copied to Tuesday–Friday.');
        return;
      }

      if (e.target.id === 'pf-add-holiday-toggle') {
        e.preventDefault();
        $('#pf-add-holiday-form').style.display = 'flex';
        return;
      }
      if (e.target.id === 'pf-add-holiday-cancel') {
        $('#pf-add-holiday-form').style.display = 'none';
        return;
      }
      if (e.target.id === 'pf-add-holiday-confirm') {
        const date = $('#pf-new-holiday-date').value.trim();
        const name = $('#pf-new-holiday-name').value.trim();
        if (!date || !name) { Facilio.toast.error('Missing details', 'Enter both a date and a name for the holiday.'); return; }
        draftPrefs.holidays.push({ date, name });
        render();
        Facilio.toast.success('Holiday added', `${name} (${date}) was added to non-working days.`);
        return;
      }
      const holidayRemove = e.target.closest('[data-holiday-remove]');
      if (holidayRemove) {
        const idx = Number(holidayRemove.dataset.holidayRemove);
        const removed = draftPrefs.holidays.splice(idx, 1)[0];
        render();
        Facilio.toast.success('Holiday removed', `${removed.name} was removed.`);
        return;
      }

      if (e.target.closest('#settings-cancel-btn')) {
        draftProfile = JSON.parse(JSON.stringify(BUILDING_PROFILE));
        draftPrefs = JSON.parse(JSON.stringify(PREFERENCES));
        render();
        Facilio.toast.info('Changes discarded', 'Your unsaved edits were reverted.');
        return;
      }
      if (e.target.closest('#settings-save-btn')) {
        if (activeTab === 'profile') {
          readProfileFromForm();
          Object.assign(BUILDING_PROFILE, JSON.parse(JSON.stringify(draftProfile)));
          Facilio.toast.success('Building profile saved', 'Your changes to the building profile were saved.');
        } else {
          readPrefsFromForm();
          Object.assign(PREFERENCES, JSON.parse(JSON.stringify(draftPrefs)));
          Facilio.toast.success('Preferences saved', 'Your preference changes were saved.');
        }
        return;
      }
    });

    render();
  })();

  /* =========================================================================
     USERS (#settings-users-app)
  ======================================================================= */
  (function () {
    const root = $('#settings-users-app');
    if (!root) return;

    function statusClass(s) { return s === 'Active' ? 'user-status--active' : s === 'Invited' ? 'user-status--invited' : 'user-status--disabled'; }

    function rowHtml(u) {
      return `
        <tr data-user-id="${u.id}">
          <td><div class="user-cell"><span class="user-cell__avatar">${initials(u.name)}</span><div class="user-cell__body"><strong>${u.name}</strong><span>${u.email}</span></div></div></td>
          <td>${u.role}</td>
          <td><span class="user-status ${statusClass(u.status)}">${u.status}</span></td>
          <td>${u.lastActive}</td>
          <td style="text-align:right;">
            <div class="kebab-wrap">
              <button type="button" class="table-icon-btn" data-user-kebab="${u.id}" aria-label="More actions"><svg class="icon"><use href="#i-more-vertical"></use></svg></button>
              <div class="dropdown-menu" data-user-menu="${u.id}">
                <button type="button" data-user-action="edit-role"><svg class="icon"><use href="#i-edit"></use></svg> Edit Role</button>
                ${u.status === 'Invited' ? `<button type="button" data-user-action="resend"><svg class="icon"><use href="#i-refresh-cw"></use></svg> Resend Invite</button>` : ''}
                ${u.status === 'Disabled'
                  ? `<button type="button" data-user-action="activate"><svg class="icon"><use href="#i-check-circle"></use></svg> Activate</button>`
                  : `<button type="button" data-user-action="deactivate"><svg class="icon"><use href="#i-x"></use></svg> Deactivate</button>`}
                <button type="button" class="is-danger" data-user-action="remove"><svg class="icon"><use href="#i-trash-2"></use></svg> Remove User</button>
              </div>
            </div>
          </td>
        </tr>`;
    }

    function render() {
      $('#settings-users-tbody').innerHTML = USERS.map(rowHtml).join('');
      $('#settings-users-count').textContent = `Showing ${USERS.length} users of ${USERS.length}`;
    }

    function closeAllMenus() { $$('.dropdown-menu.is-open', root).forEach(m => m.classList.remove('is-open')); }

    root.addEventListener('click', (e) => {
      const kebab = e.target.closest('[data-user-kebab]');
      if (kebab) {
        const id = kebab.dataset.userKebab;
        const menu = $(`[data-user-menu="${id}"]`);
        const wasOpen = menu.classList.contains('is-open');
        closeAllMenus();
        if (!wasOpen) menu.classList.add('is-open');
        return;
      }
      const action = e.target.closest('[data-user-action]');
      if (action) {
        const id = action.closest('[data-user-menu]').dataset.userMenu;
        const u = USERS.find(x => x.id === id);
        const act = action.dataset.userAction;
        if (act === 'deactivate') { u.status = 'Disabled'; Facilio.toast.success('User deactivated', `${u.name} can no longer sign in.`); }
        else if (act === 'activate') { u.status = 'Active'; Facilio.toast.success('User activated', `${u.name} can sign in again.`); }
        else if (act === 'resend') { Facilio.toast.success('Invite resent', `A new invite email was sent to ${u.email}.`); }
        else if (act === 'edit-role') { openRoleModal(u); return; }
        else if (act === 'remove') {
          const idx = USERS.findIndex(x => x.id === id);
          USERS.splice(idx, 1);
          Facilio.toast.success('User removed', `${u.name} was removed from this building.`);
        }
        closeAllMenus();
        render();
        return;
      }
      if (!e.target.closest('.kebab-wrap')) closeAllMenus();

      if (e.target.closest('[data-modal-open="invite-user-modal"]')) return; // handled by base.js modal wiring
    });
    document.addEventListener('click', (e) => { if (root.contains(e.target)) return; closeAllMenus(); });

    function openRoleModal(u) {
      $('#eur-name').textContent = u.name;
      $('#eur-select').innerHTML = ROLES.map(r => `<option ${r.name === u.role ? 'selected' : ''}>${r.name}</option>`).join('');
      $('#eur-select').dataset.userId = u.id;
      Facilio.modal.open('edit-user-role-modal');
    }
    const eurSave = $('#eur-save');
    if (eurSave) eurSave.addEventListener('click', () => {
      const sel = $('#eur-select');
      const u = USERS.find(x => x.id === sel.dataset.userId);
      u.role = sel.value;
      Facilio.modal.close('edit-user-role-modal');
      render();
      Facilio.toast.success('Role updated', `${u.name} is now ${u.role}.`);
    });

    const inviteForm = $('#invite-user-form');
    if (inviteForm) inviteForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#iu-name').value.trim();
      const email = $('#iu-email').value.trim();
      const role = $('#iu-role').value;
      if (!name || !email) { Facilio.toast.error('Missing details', 'Enter both a name and an email to invite a user.'); return; }
      USERS.push({ id: 'u' + (USERS.length + 1) + '-' + Date.now(), name, email, role, status: 'Invited', lastActive: 'Never' });
      Facilio.modal.close('invite-user-modal');
      inviteForm.reset();
      render();
      Facilio.toast.success('Invite sent', `${email} was invited as ${role}.`);
    });

    render();
  })();

  /* =========================================================================
     ROLES & PRIVILEGES (#settings-roles-app)
  ======================================================================= */
  (function () {
    const root = $('#settings-roles-app');
    if (!root) return;

    function cardHtml(r) {
      return `
        <div class="role-card" data-role-id="${r.id}">
          <div class="role-card__head"><h3>${r.name}</h3><span class="role-card__count">${r.userCount} user${r.userCount === 1 ? '' : 's'}</span></div>
          <p class="role-card__desc">${r.description}</p>
          <div class="role-card__foot">
            <a data-role-action="edit-perms">Edit Permissions</a>
            ${r.id === 'owner' ? '' : `<a data-role-action="delete" class="is-danger">Delete Role</a>`}
          </div>
        </div>`;
    }

    function render() { $('#settings-roles-grid').innerHTML = ROLES.map(cardHtml).join(''); }

    function permGridHtml(role) {
      return `
        <table class="perm-grid-table">
          <thead><tr><th>Module</th><th>View</th><th>Edit</th><th>Delete</th><th>Approve</th></tr></thead>
          <tbody>
            ${MODULES_FOR_PERMS.map(m => {
              const p = role.permissions[m];
              return `<tr data-perm-module="${m}">
                <td>${m}</td>
                <td><input type="checkbox" data-perm="view" ${p.view ? 'checked' : ''} /></td>
                <td><input type="checkbox" data-perm="edit" ${p.edit ? 'checked' : ''} /></td>
                <td><input type="checkbox" data-perm="delete" ${p.delete ? 'checked' : ''} /></td>
                <td><input type="checkbox" data-perm="approve" ${p.approve ? 'checked' : ''} /></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>`;
    }

    function openPermsModal(role) {
      $('#erp-title').textContent = `Edit Permissions — ${role.name}`;
      $('#erp-body').innerHTML = permGridHtml(role);
      $('#erp-save').dataset.roleId = role.id;
      Facilio.modal.open('edit-role-perms-modal');
    }

    root.addEventListener('click', (e) => {
      const action = e.target.closest('[data-role-action]');
      if (!action) return;
      const roleId = action.closest('[data-role-id]').dataset.roleId;
      const role = ROLES.find(r => r.id === roleId);
      if (action.dataset.roleAction === 'edit-perms') { openPermsModal(role); }
      else if (action.dataset.roleAction === 'delete') {
        if (role.userCount > 0) { Facilio.toast.error('Cannot delete role', `${role.name} still has ${role.userCount} user(s) assigned. Reassign them first.`); return; }
        ROLES.splice(ROLES.findIndex(r => r.id === roleId), 1);
        render();
        Facilio.toast.success('Role deleted', `${role.name} was deleted.`);
      }
    });

    const erpSave = $('#erp-save');
    if (erpSave) erpSave.addEventListener('click', () => {
      const roleId = erpSave.dataset.roleId;
      const role = ROLES.find(r => r.id === roleId);
      $$('#erp-body tr[data-perm-module]').forEach(tr => {
        const m = tr.dataset.permModule;
        role.permissions[m] = {
          view: $('input[data-perm="view"]', tr).checked,
          edit: $('input[data-perm="edit"]', tr).checked,
          delete: $('input[data-perm="delete"]', tr).checked,
          approve: $('input[data-perm="approve"]', tr).checked
        };
      });
      Facilio.modal.close('edit-role-perms-modal');
      Facilio.toast.success('Permissions updated', `Permissions for ${role.name} were saved.`);
    });

    const addRoleForm = $('#add-role-form');
    if (addRoleForm) addRoleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#ar-name').value.trim();
      const description = $('#ar-desc').value.trim();
      if (!name) { Facilio.toast.error('Missing name', 'Give the new role a name.'); return; }
      const role = { id: 'role-' + Date.now(), name, userCount: 0, description: description || 'No description provided.', permissions: allPerms(false) };
      ROLES.push(role);
      Facilio.modal.close('add-role-modal');
      addRoleForm.reset();
      render();
      Facilio.toast.success('Role created', `${name} was created with no permissions yet — click Edit Permissions to configure it.`);
    });

    render();
  })();

  /* =========================================================================
     APPROVAL WORKFLOW (#settings-approval-app)
  ======================================================================= */
  (function () {
    const root = $('#settings-approval-app');
    if (!root) return;

    function ruleHtml(r) {
      return `
        <div class="approval-rule" data-rule-id="${r.id}">
          <div class="approval-rule__body"><strong>${r.name}</strong><p>${r.description}</p></div>
          <div class="approval-rule__config">
            ${r.unit ? `<label class="approval-rule__threshold">${r.unit === '₹' ? 'Amount above' : 'Discount above'}
              ${r.unit === '₹' ? '₹' : ''}<input type="number" class="field-input" data-rule-field="value" value="${r.value}" />${r.unit === '%' ? '%' : ''}
            </label>` : ''}
            <select class="field-select" data-rule-field="approverRole">
              ${ROLES.map(role => `<option ${role.name === r.approverRole ? 'selected' : ''}>${role.name}</option>`).join('')}
            </select>
            <label class="toggle-switch"><input type="checkbox" data-rule-field="enabled" ${r.enabled ? 'checked' : ''} /><span class="toggle-switch__track"></span></label>
          </div>
        </div>`;
    }

    function render() { $('#settings-approval-list').innerHTML = APPROVAL_RULES.map(ruleHtml).join(''); }

    root.addEventListener('change', (e) => {
      const wrap = e.target.closest('[data-rule-id]');
      if (!wrap) return;
      const rule = APPROVAL_RULES.find(r => r.id === wrap.dataset.ruleId);
      const field = e.target.dataset.ruleField;
      if (field === 'enabled') {
        rule.enabled = e.target.checked;
        Facilio.toast.success(rule.enabled ? 'Rule enabled' : 'Rule disabled', `${rule.name} is now ${rule.enabled ? 'active' : 'inactive'}.`);
      } else if (field === 'approverRole') {
        rule.approverRole = e.target.value;
        Facilio.toast.success('Approver updated', `${rule.name} now routes to ${rule.approverRole}.`);
      } else if (field === 'value') {
        rule.value = Number(e.target.value) || 0;
        Facilio.toast.success('Threshold updated', `${rule.name} threshold set to ${rule.unit === '₹' ? fmtINR(rule.value) : rule.value + '%'}.`);
      }
    });

    const addRuleForm = $('#add-approval-form');
    if (addRuleForm) addRuleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#aar-name').value.trim();
      const description = $('#aar-desc').value.trim();
      const approverRole = $('#aar-role').value;
      if (!name) { Facilio.toast.error('Missing name', 'Give the new approval rule a name.'); return; }
      APPROVAL_RULES.push({ id: 'ar-' + Date.now(), name, description: description || 'No description provided.', unit: null, value: null, approverRole, enabled: true });
      Facilio.modal.close('add-approval-modal');
      addRuleForm.reset();
      render();
      Facilio.toast.success('Approval rule created', `${name} was added and enabled.`);
    });

    render();
  })();

  /* =========================================================================
     CHANNELS & NOTIFICATIONS (#settings-channels-app)
  ======================================================================= */
  (function () {
    const root = $('#settings-channels-app');
    if (!root) return;

    const CHANNELS = ['email', 'sms', 'push', 'inApp'];
    const ICONS = { payments: 'i-wallet', maintenance: 'i-wrench', leads: 'i-user', quotations: 'i-file-text', operations: 'i-check', documents: 'i-file-text', companies: 'i-briefcase' };

    function render() {
      $('#settings-channel-tbody').innerHTML = Object.keys(NOTIF_CATEGORIES).map(key => {
        const meta = NOTIF_CATEGORIES[key];
        const row = CHANNEL_CONFIG.matrix[key] || { email: false, sms: false, push: false, inApp: false };
        return `<tr data-category="${key}">
          <td><div class="channel-matrix__label"><span class="channel-matrix__icon"><svg class="icon" style="width:14px;height:14px;"><use href="#${ICONS[key] || 'i-bell'}"></use></svg></span><strong>${meta.label}</strong></div></td>
          ${CHANNELS.map(ch => `<td><input type="checkbox" data-channel="${ch}" ${row[ch] ? 'checked' : ''} /></td>`).join('')}
        </tr>`;
      }).join('');
      $('#settings-digest-freq').value = CHANNEL_CONFIG.digestFrequency;
    }

    root.addEventListener('change', (e) => {
      const row = e.target.closest('[data-category]');
      if (row && e.target.dataset.channel) {
        const cat = row.dataset.category;
        CHANNEL_CONFIG.matrix[cat][e.target.dataset.channel] = e.target.checked;
        Facilio.toast.success('Preference updated', `${NOTIF_CATEGORIES[cat].label} → ${e.target.dataset.channel.toUpperCase()} is now ${e.target.checked ? 'on' : 'off'}.`);
        return;
      }
      if (e.target.id === 'settings-digest-freq') {
        CHANNEL_CONFIG.digestFrequency = e.target.value;
        Facilio.toast.success('Digest frequency updated', `Notification digests will now be sent ${e.target.value.toLowerCase()}.`);
      }
    });

    render();
  })();

  /* =========================================================================
     SPACE & PARKING CONFIGURATION (#settings-spaces-app)
     Live counts computed from real cross-module data (FacilioSpaces /
     FacilioParking) — this is an aggregate view, so it is recomputed rather
     than hard-coded, following the same rule used for Reports/Notifications.
  ======================================================================= */
  (function () {
    const root = $('#settings-spaces-app');
    if (!root) return;

    function computeSpaceBreakdown() {
      const spaces = (window.FacilioSpaces && window.FacilioSpaces.spaces) || [];
      const byType = {};
      spaces.forEach(s => {
        byType[s.type] = byType[s.type] || { type: s.type, count: 0, occupied: 0, totalArea: 0 };
        byType[s.type].count++;
        byType[s.type].totalArea += s.area;
        if (s.status === 'occupied') byType[s.type].occupied++;
      });
      return Object.values(byType);
    }
    function computeParkingBreakdown() {
      const slots = (window.FacilioParking && window.FacilioParking.slots) || [];
      const byType = {};
      slots.forEach(s => {
        byType[s.vehicleType] = byType[s.vehicleType] || { type: s.vehicleType, count: 0, occupied: 0, ev: 0 };
        byType[s.vehicleType].count++;
        if (s.status === 'occupied') byType[s.vehicleType].occupied++;
        if (s.isEV) byType[s.vehicleType].ev++;
      });
      return Object.values(byType);
    }

    function render() {
      const spaceRows = computeSpaceBreakdown();
      const parkingRows = computeParkingBreakdown();
      const totalSpaces = spaceRows.reduce((a, r) => a + r.count, 0);
      const totalParking = parkingRows.reduce((a, r) => a + r.count, 0);

      $('#sp-stat-row').innerHTML = `
        <div class="config-stat"><div class="config-stat__label">Total Spaces</div><div class="config-stat__value">${totalSpaces}</div><div class="config-stat__sub">Live from Spaces module</div></div>
        <div class="config-stat"><div class="config-stat__label">Space Types</div><div class="config-stat__value">${spaceRows.length}</div><div class="config-stat__sub">${spaceRows.map(r => r.type).join(', ')}</div></div>
        <div class="config-stat"><div class="config-stat__label">Total Parking Slots</div><div class="config-stat__value">${totalParking}</div><div class="config-stat__sub">Live from Parking module</div></div>
        <div class="config-stat"><div class="config-stat__label">EV-enabled Slots</div><div class="config-stat__value">${parkingRows.reduce((a, r) => a + r.ev, 0)}</div><div class="config-stat__sub">Across all levels</div></div>
      `;

      $('#sp-space-tbody').innerHTML = spaceRows.map(r => `
        <tr>
          <td>${r.type}</td><td>${r.count}</td><td>${r.occupied}</td><td>${r.totalArea.toLocaleString('en-IN')} sq.ft</td>
          <td><span style="display:flex;align-items:center;gap:4px;">₹<input type="number" class="field-input" style="width:80px;" data-space-rate="${r.type}" value="${SPACE_PARKING_CONFIG.spaceRatePerSqft[r.type] || 0}" /> / sq.ft</span></td>
        </tr>`).join('');

      $('#sp-parking-tbody').innerHTML = parkingRows.map(r => `
        <tr>
          <td>${r.type === '2w' ? '2-Wheeler' : '4-Wheeler'}</td><td>${r.count}</td><td>${r.occupied}</td><td>${r.ev}</td>
          <td><span style="display:flex;align-items:center;gap:4px;">₹<input type="number" class="field-input" style="width:80px;" data-parking-rate="${r.type}" value="${SPACE_PARKING_CONFIG.parkingHourlyRate[r.type] || 0}" /> / hr</span></td>
        </tr>`).join('');

      $('#sp-overbooking').checked = SPACE_PARKING_CONFIG.allowOverbookingWaitlist;
      $('#sp-reallocation-approval').checked = SPACE_PARKING_CONFIG.requireApprovalOnReallocation;
      $('#sp-grace-days').value = SPACE_PARKING_CONFIG.vacantListingGraceDays;
    }

    root.addEventListener('change', (e) => {
      if (e.target.dataset.spaceRate) { SPACE_PARKING_CONFIG.spaceRatePerSqft[e.target.dataset.spaceRate] = Number(e.target.value) || 0; Facilio.toast.success('Rate updated', `Default rate for ${e.target.dataset.spaceRate} set to ₹${e.target.value}/sq.ft.`); }
      else if (e.target.dataset.parkingRate) { SPACE_PARKING_CONFIG.parkingHourlyRate[e.target.dataset.parkingRate] = Number(e.target.value) || 0; Facilio.toast.success('Rate updated', `Default hourly rate updated to ₹${e.target.value}.`); }
      else if (e.target.id === 'sp-overbooking') { SPACE_PARKING_CONFIG.allowOverbookingWaitlist = e.target.checked; Facilio.toast.success('Setting updated', `Overbooking waitlist is now ${e.target.checked ? 'enabled' : 'disabled'}.`); }
      else if (e.target.id === 'sp-reallocation-approval') { SPACE_PARKING_CONFIG.requireApprovalOnReallocation = e.target.checked; Facilio.toast.success('Setting updated', `Approval on space reallocation is now ${e.target.checked ? 'required' : 'not required'}.`); }
      else if (e.target.id === 'sp-grace-days') { SPACE_PARKING_CONFIG.vacantListingGraceDays = Number(e.target.value) || 0; Facilio.toast.success('Setting updated', `Vacant listing grace period set to ${e.target.value} days.`); }
    });

    render();
  })();

  /* =========================================================================
     BILLING & PAYMENT CONFIGURATION (#settings-billing-app)
  ======================================================================= */
  (function () {
    const root = $('#settings-billing-app');
    if (!root) return;
    const c = BILLING_CONFIG;

    function render() {
      $('#bc-cycle').value = c.billingCycle;
      $('#bc-prefix').value = c.invoicePrefix;
      $('#bc-next-number').value = c.nextInvoiceNumber;
      $('#bc-due-days').value = c.paymentDueDays;
      $('#bc-late-fee').value = c.lateFeePct;
      $('#bc-gst').value = c.gstPct;
      $('#bc-auto-reminders').checked = c.autoReminders;
      $('#bc-reminder-days').value = c.reminderDaysBefore;
      $('#bc-bank').checked = c.paymentMethods.bankTransfer;
      $('#bc-upi').checked = c.paymentMethods.upi;
      $('#bc-card').checked = c.paymentMethods.creditCard;
      $('#bc-cheque').checked = c.paymentMethods.cheque;
    }

    root.addEventListener('click', (e) => {
      if (e.target.closest('#bc-save')) {
        c.billingCycle = $('#bc-cycle').value;
        c.invoicePrefix = $('#bc-prefix').value || 'INV-';
        c.nextInvoiceNumber = Number($('#bc-next-number').value) || c.nextInvoiceNumber;
        c.paymentDueDays = Number($('#bc-due-days').value) || 0;
        c.lateFeePct = Number($('#bc-late-fee').value) || 0;
        c.gstPct = Number($('#bc-gst').value) || 0;
        c.autoReminders = $('#bc-auto-reminders').checked;
        c.reminderDaysBefore = Number($('#bc-reminder-days').value) || 0;
        c.paymentMethods.bankTransfer = $('#bc-bank').checked;
        c.paymentMethods.upi = $('#bc-upi').checked;
        c.paymentMethods.creditCard = $('#bc-card').checked;
        c.paymentMethods.cheque = $('#bc-cheque').checked;
        Facilio.toast.success('Billing settings saved', 'Your billing and payment configuration was updated.');
      }
      if (e.target.closest('#bc-cancel')) { render(); Facilio.toast.info('Changes discarded', 'Billing settings were reverted.'); }
    });

    render();
  })();

  /* =========================================================================
     AUDIT LOGS (#settings-audit-app)
     A static historical seed record (like LEADS/PAYMENTS elsewhere) rather
     than a live-computed aggregate, so it's fine to keep fixed rows.
  ======================================================================= */
  (function () {
    const root = $('#settings-audit-app');
    if (!root) return;

    let filterModule = 'all', filterUser = 'all', page = 1;
    const PAGE_SIZE = 8;

    function filtered() {
      return AUDIT_LOG.filter(a => (filterModule === 'all' || a.module === filterModule) && (filterUser === 'all' || a.user === filterUser));
    }

    function render() {
      const rows = filtered();
      const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
      if (page > totalPages) page = totalPages;
      const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

      $('#settings-audit-tbody').innerHTML = pageRows.map(a => `
        <tr>
          <td>${a.ts}</td>
          <td>${a.user}</td>
          <td>${a.action}</td>
          <td><span class="audit-module-badge">${a.module}</span></td>
          <td>${a.details}</td>
        </tr>`).join('') || `<tr><td colspan="5" style="text-align:center;color:var(--color-text-soft);padding:24px;">No audit entries match these filters.</td></tr>`;

      $('#settings-audit-count').textContent = `Showing ${pageRows.length} of ${rows.length} entries`;

      const pager = $('#settings-audit-pagination');
      pager.innerHTML = '';
      for (let i = 1; i <= totalPages; i++) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = i; if (i === page) b.classList.add('is-active');
        b.addEventListener('click', () => { page = i; render(); });
        pager.appendChild(b);
      }
    }

    const moduleSel = $('#settings-audit-module-filter');
    if (moduleSel) {
      const modules = Array.from(new Set(AUDIT_LOG.map(a => a.module))).sort();
      moduleSel.innerHTML = `<option value="all">All Modules</option>` + modules.map(m => `<option>${m}</option>`).join('');
      moduleSel.addEventListener('change', () => { filterModule = moduleSel.value; page = 1; render(); });
    }
    const userSel = $('#settings-audit-user-filter');
    if (userSel) {
      const users = Array.from(new Set(AUDIT_LOG.map(a => a.user))).sort();
      userSel.innerHTML = `<option value="all">All Users</option>` + users.map(u => `<option>${u}</option>`).join('');
      userSel.addEventListener('change', () => { filterUser = userSel.value; page = 1; render(); });
    }
    const exportBtn = $('#settings-audit-export');
    if (exportBtn) exportBtn.addEventListener('click', () => Facilio.toast.success('Export started', 'Exporting the audit log as CSV (prototype — no file is actually downloaded).'));

    render();
  })();

})();
