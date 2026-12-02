/* ==========================================================================
   FACILIO — 09 · Finance - Quotations
   Shared data module (window.FacilioQuotations) + page logic for
   quotations.html (#quotations-app), quotations-create.html
   (#quotations-create-app), quotations-preview.html (#quotations-preview-app)
   and quotations-insights.html (#quotations-insights-app).
   ========================================================================== */

window.FacilioQuotations = (function () {
  const TODAY = new Date('2026-09-21T09:00:00');

  const STAGE_META = {
    requested:   { label: 'Requested',   badge: 'stage-badge--requested' },
    draft:       { label: 'Draft',       badge: 'stage-badge--draft' },
    sent:        { label: 'Sent',        badge: 'stage-badge--sent' },
    viewed:      { label: 'Viewed',      badge: 'stage-badge--viewed' },
    negotiation: { label: 'Negotiation', badge: 'stage-badge--negotiation' },
    ready:       { label: 'Ready',       badge: 'stage-badge--ready' }
  };
  const STAGE_ORDER = ['requested', 'draft', 'sent', 'viewed', 'negotiation', 'ready'];

  /* ---- Authoritative quotation dataset (self-consistent; item amounts are
     always computed live from qty*rate, never hardcoded, so totals can
     never drift out of sync with their line items). */
  const QUOTATIONS = [
    { id: 'qr-0231', no: 'QR-2026-0231', customer: 'ABC Technologies', contact: 'Neha Kapoor', email: 'neha@abctech.com', phone: '+91 90200 11234', source: 'Website', verified: true,
      stage: 'sent', owner: 'Arun', lastActivity: '2 days ago', issuedDate: '2026-08-27',
      building: 'Building A', floor: 'Floor 3', spaceId: 'Unit 305-A1', area: 1500, spaceType: 'Office', occupancy: 20, moveInDate: '2026-05-30',
      items: [
        { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '3rd Floor, Room 302', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 100, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i2', name: 'Maintenance', desc: 'Common area maintenance', chargeType: 'Recurring', location: 'Common Area', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 10, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i3', name: 'Parking', desc: 'Reserved parking slots', chargeType: 'Recurring', location: 'Basement – B1', frequency: 'Monthly', subItems: [{ label: '2 Wheeler', qty: 1, rate: 1000 }, { label: '4 Wheeler', qty: 1, rate: 2000 }] },
        { id: 'i4', name: 'Registration / Admin Charge', desc: 'One-time registration fee', chargeType: 'One-time', location: 'Administration', qty: 1, qtyLabel: '1', rate: 5000, rateUnit: '', frequency: 'One-time' }
      ],
      discountType: '%', discountValue: 1, taxPct: 0, securityDeposit: 300000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-05-30',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0198', no: 'QR-2026-0198', customer: 'Kishore Enterprises', contact: 'Kishore Bhat', email: 'kishore@kishoreent.com', phone: '+91 98450 22110', source: 'Referral', verified: true,
      stage: 'negotiation', owner: 'Ram', lastActivity: 'Today', issuedDate: '2026-08-20',
      building: 'Building B', floor: 'Basement', spaceId: 'P-Slot-12', area: 0, spaceType: 'Parking', occupancy: 0, moveInDate: '2026-06-15',
      items: [ { id: 'i1', name: 'Parking', desc: 'Reserved parking slots', chargeType: 'Recurring', location: 'Basement – B1', frequency: 'Monthly', subItems: [{ label: '2 Wheeler', qty: 4, rate: 1000 }, { label: '4 Wheeler', qty: 2, rate: 2000 }] } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 16000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-06-15',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0225', no: 'QR-2026-0225', customer: 'Silverline Exports', contact: 'Priya Menon', email: 'priya@silverline.co.in', phone: '+91 98230 55671', source: 'Referral', verified: true,
      stage: 'requested', owner: 'Kishore', lastActivity: '1 day ago', issuedDate: '2026-09-18',
      building: 'Building A', floor: 'Floor 2', spaceId: 'Unit 210', area: 2500, spaceType: 'Office', occupancy: 30, moveInDate: '2026-07-01',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '2nd Floor, Room 210', qty: 2500, qtyLabel: '2,500 sq.ft', rate: 100, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 250000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-07-01',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Missing' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0219', no: 'QR-2026-0219', customer: 'Prime Capital Partners', contact: 'Ananya Rao', email: 'ananya@primecapital.in', phone: '+91 99010 66234', source: 'Website', verified: true,
      stage: 'draft', owner: 'Arun', lastActivity: '3 days ago', issuedDate: '2026-09-15',
      building: 'Building C', floor: 'Floor 5', spaceId: 'Unit 501', area: 3000, spaceType: 'Office + Parking', occupancy: 40, moveInDate: '2026-08-01',
      items: [
        { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '5th Floor, Room 501', qty: 3000, qtyLabel: '3,000 sq.ft', rate: 95, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i2', name: 'Parking', desc: 'Reserved parking slots', chargeType: 'Recurring', location: 'Basement – B2', frequency: 'Monthly', subItems: [{ label: '4 Wheeler', qty: 3, rate: 2000 }] }
      ],
      discountType: '%', discountValue: 2, taxPct: 0, securityDeposit: 400000,
      billingFrequency: 'Monthly', leaseDuration: '24 month', paymentDueTerms: 'Within 15 days of invoice', validUntil: '2026-08-01',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Missing' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0233', no: 'QR-2026-0233', customer: 'Coral Wave Media', contact: 'Ritika Sharma', email: 'ritika@coralwavemedia.com', phone: '+91 98200 44521', source: 'WhatsApp', verified: true,
      stage: 'ready', owner: 'Ram', lastActivity: 'Today', issuedDate: '2026-09-10',
      building: 'Building A', floor: 'Floor 4', spaceId: 'Unit 402', area: 1500, spaceType: 'Office', occupancy: 18, moveInDate: '2026-06-01',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '4th Floor, Room 402', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 105, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i2', name: 'Maintenance', desc: 'Common area maintenance', chargeType: 'Recurring', location: 'Common Area', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 10, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 300000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-06-01',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Uploaded' }] },
    { id: 'qr-0240', no: 'QR-2026-0240', customer: 'Bright Finance', contact: 'Devika Nair', email: 'devika@brightfinance.in', phone: '+91 97400 12987', source: 'Referral', verified: true,
      stage: 'negotiation', owner: 'Arun', lastActivity: '5 days ago', issuedDate: '2026-09-05',
      building: 'Building B', floor: 'Floor 1', spaceId: 'Unit 110', area: 1200, spaceType: 'Office', occupancy: 15, moveInDate: '2026-07-15',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '1st Floor, Room 110', qty: 1200, qtyLabel: '1,200 sq.ft', rate: 90, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '₹', discountValue: 1500, taxPct: 0, securityDeposit: 120000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-07-15',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0244', no: 'QR-2026-0244', customer: 'Zylin Tech', contact: 'Suraj Menon', email: 'suraj@zylintech.com', phone: '+91 96060 78123', source: 'Website', verified: false,
      stage: 'requested', owner: 'Kishore', lastActivity: 'Today', issuedDate: '2026-09-20',
      building: 'Building A', floor: 'Floor 6', spaceId: 'Unit 601', area: 1800, spaceType: 'Office', occupancy: 22, moveInDate: '2026-09-01',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '6th Floor, Room 601', qty: 1800, qtyLabel: '1,800 sq.ft', rate: 98, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 176400,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-09-01',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Missing' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0180', no: 'QR-2026-0180', customer: 'Meridian Consulting', contact: 'Farah Iqbal', email: 'farah@meridianco.com', phone: '+91 90040 33812', source: 'Website', verified: true,
      stage: 'sent', owner: 'Ram', lastActivity: '4 days ago', issuedDate: '2026-08-10',
      building: 'Building C', floor: 'Floor 2', spaceId: 'Unit 208', area: 2000, spaceType: 'Office', occupancy: 25, moveInDate: '2026-06-20',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '2nd Floor, Room 208', qty: 2000, qtyLabel: '2,000 sq.ft', rate: 92, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 184000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-06-20',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0170', no: 'QR-2026-0170', customer: 'Sunrise Logistics', contact: 'Vikram Das', email: 'vikram@sunriselog.in', phone: '+91 98980 12456', source: 'Referral', verified: true,
      stage: 'viewed', owner: 'Arun', lastActivity: '6 days ago', issuedDate: '2026-08-02',
      building: 'Building B', floor: 'Floor 1', spaceId: 'Unit 105', area: 4000, spaceType: 'Warehouse', occupancy: 12, moveInDate: '2026-07-10',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '1st Floor, Bay 105', qty: 4000, qtyLabel: '4,000 sq.ft', rate: 60, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 3, taxPct: 0, securityDeposit: 480000,
      billingFrequency: 'Monthly', leaseDuration: '24 month', paymentDueTerms: 'Within 15 days of invoice', validUntil: '2026-07-10',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Uploaded' }] },
    { id: 'qr-0165', no: 'QR-2026-0165', customer: 'Vertex Analytics', contact: 'Ishaan Kapoor', email: 'ishaan@vertexanalytics.io', phone: '+91 99880 45671', source: 'Website', verified: true,
      stage: 'viewed', owner: 'Kishore', lastActivity: '2 days ago', issuedDate: '2026-08-28',
      building: 'Building A', floor: 'Floor 5', spaceId: 'Unit 505', area: 1600, spaceType: 'Office', occupancy: 20, moveInDate: '2026-07-05',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '5th Floor, Room 505', qty: 1600, qtyLabel: '1,600 sq.ft', rate: 99, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 158400,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-07-05',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0160', no: 'QR-2026-0160', customer: 'Northgate Retail', contact: 'Manav Sethi', email: 'manav@northgateretail.com', phone: '+91 90360 22119', source: 'Referral', verified: true,
      stage: 'draft', owner: 'Ram', lastActivity: '1 week ago', issuedDate: '2026-07-28',
      building: 'Building C', floor: 'Ground Floor', spaceId: 'Unit G-04', area: 900, spaceType: 'Retail', occupancy: 8, moveInDate: '2026-08-15',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: 'Ground Floor, Unit G-04', qty: 900, qtyLabel: '900 sq.ft', rate: 130, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 117000,
      billingFrequency: 'Monthly', leaseDuration: '36 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-08-15',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Missing' }, { name: 'Supporting documents (optional)', status: 'Missing' }] },
    { id: 'qr-0150', no: 'QR-2026-0150', customer: 'Bluepeak Media', contact: 'Tanya Bose', email: 'tanya@bluepeakmedia.com', phone: '+91 91670 33445', source: 'Website', verified: true,
      stage: 'requested', owner: 'Arun', lastActivity: '5 hours ago', issuedDate: '2026-09-19',
      building: 'Building A', floor: 'Floor 2', spaceId: 'Unit 204', area: 1100, spaceType: 'Office', occupancy: 14, moveInDate: '2026-08-20',
      items: [ { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '2nd Floor, Room 204', qty: 1100, qtyLabel: '1,100 sq.ft', rate: 96, rateUnit: 'per sq.ft', frequency: 'Monthly' } ],
      discountType: '%', discountValue: 0, taxPct: 0, securityDeposit: 105600,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-08-20',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Missing' }, { name: 'Supporting documents (optional)', status: 'Missing' }] }
  ];

  /* ---- Active Opportunities reference table (mirrors the same CRM pipeline
     shown on the Business Hub — the leads that quotations originate from). */
  const OPPORTUNITIES = [
    { customer: 'ABC Technologies', requirement: '1,500 sqft Office', stage: 'quotation', label: 'Quotation Sent', value: '₹1.8L/month', owner: 'Arun', lastActivity: '2 days ago', action: 'Follow up', linkedQuotation: 'qr-0231' },
    { customer: 'Kishore Enterprises', requirement: '4 Parking Slots', stage: 'negotiation', label: 'Negotiation', value: '₹8,000/month', owner: 'Ram', lastActivity: 'Today', action: 'Review', linkedQuotation: 'qr-0198' },
    { customer: 'Silverline Exports', requirement: '2,500 sqft Office', stage: 'qualified', label: 'Qualified', value: '₹2.5L/month', owner: 'Kishore', lastActivity: '1 day ago', action: 'Send Quotation', linkedQuotation: null },
    { customer: 'Prime Capital Partners', requirement: '3,000 sqft + Parking', stage: 'requirement', label: 'Requirement Received', value: '₹3.2L/month', owner: 'Arun', lastActivity: '3 days ago', action: 'Review', linkedQuotation: 'qr-0219' },
    { customer: 'Coral Wave Media', requirement: '1,500 sqft Office', stage: 'won', label: 'Won', value: '₹1.73L/month', owner: 'Ram', lastActivity: 'Today', action: 'Allocate', linkedQuotation: 'qr-0233' },
    { customer: 'Nova Retail', requirement: '1,200 sqft Retail', stage: 'contacted', label: 'Contacted', value: '₹1.2L/month', owner: 'Priya', lastActivity: '5 days ago', action: 'Qualify', linkedQuotation: null },
    { customer: 'Bloom Studio', requirement: '800 sqft Studio', stage: 'new-lead', label: 'New Lead', value: '₹65,000/month', owner: 'Kishore', lastActivity: 'Today', action: 'Contact', linkedQuotation: null },
    { customer: 'Harborview Capital', requirement: '2,000 sqft Office', stage: 'quotation', label: 'Quotation Sent', value: '₹2.1L/month', owner: 'Priya', lastActivity: '4 days ago', action: 'Follow up', linkedQuotation: 'qr-0180' },
    { customer: 'Zenith Logistics', requirement: '6 Parking Slots', stage: 'qualified', label: 'Qualified', value: '₹12,000/month', owner: 'Ram', lastActivity: '9 days ago', action: 'Send Quotation', linkedQuotation: null },
    { customer: 'Bright Finance', requirement: '1,200 sqft Office', stage: 'negotiation', label: 'Negotiation', value: '₹1.07L/month', owner: 'Arun', lastActivity: '5 days ago', action: 'Review', linkedQuotation: 'qr-0240' }
  ];

  const FOLLOWUPS = [
    { customer: 'ABC Technologies', status: 'Sent', note: 'Reminder: Follow up with customer', assignee: 'Ram', action: 'Remind sales', icon: 'i-bell' },
    { customer: 'Bright Finance', status: 'Sent', note: 'Escalate to Manager (overdue 5 days)', assignee: 'Arun', action: 'Escalate', icon: 'i-alert-triangle' },
    { customer: 'Northgate Retail', status: 'Sent', note: 'Escalate to Manager (overdue 5 days)', assignee: 'Arun', action: 'Escalate', icon: 'i-alert-triangle' }
  ];

  const AI_INSIGHTS = [
    { title: 'Split Space Is Highly Requested', desc: '32% of recent requests ask for flexible/split-space setups.', link: 'View Related' },
    { title: 'IT Sector Has Highest Quotation Demand', desc: 'IT companies generated 42% of requests this month.', link: 'View IT Quotations' },
    { title: 'Negotiation Risk Detected', desc: '6 quotations in negotiation for more than 5 days.', link: 'Review' },
    { title: 'Follow-Up Opportunity', desc: '14 quotations with no customer activity for 3+ days.', link: 'View Follow-ups' }
  ];

  /* ---- Dropdown option pools ------------------------------------------------ */
  const CUSTOMER_OPTIONS = ['ABC Technologies', 'Kishore Enterprises', 'Silverline Exports', 'Prime Capital Partners', 'Coral Wave Media', 'Bright Finance', 'Zylin Tech', 'Meridian Consulting', 'Sunrise Logistics', 'Vertex Analytics', 'Northgate Retail', 'Bluepeak Media'];
  const BUILDING_OPTIONS = ['Building A', 'Building B', 'Building C'];
  const FLOOR_OPTIONS = ['Ground Floor', 'Floor 1', 'Floor 2', 'Floor 3', 'Floor 4', 'Floor 5', 'Floor 6', 'Basement'];
  const SPACE_TYPE_OPTIONS = ['Office', 'Retail', 'Warehouse', 'Office + Parking', 'Parking'];
  const SOURCE_OPTIONS = ['Website', 'Referral', 'WhatsApp', 'Walk-in', 'Phone Enquiry'];
  const BILLING_FREQ_OPTIONS = ['Monthly', 'Quarterly', 'Annually'];
  const LEASE_DURATION_OPTIONS = ['6 month', '12 month', '24 month', '36 month'];
  const PAYMENT_TERMS_OPTIONS = ['Within 7 days of invoice', 'Within 15 days of invoice', 'Within 30 days of invoice'];
  const CHARGE_TYPES = ['Recurring', 'One-time'];
  const FREQUENCIES = ['Monthly', 'Quarterly', 'One-time'];

  /* ---- helpers --------------------------------------------------------------- */
  function byId(id) { return QUOTATIONS.find(q => q.id === id); }
  function fmtDate(iso) { if (!iso) return '—'; const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function daysUntil(iso) { if (!iso) return Infinity; const d = new Date(iso + 'T00:00:00'); return Math.round((d - TODAY) / 86400000); }
  function fmtCurrency(n) { return '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN'); }
  function fmtLarge(n) {
    n = Number(n || 0);
    if (n >= 1e7) return '₹' + (n / 1e7).toFixed(n % 1e7 === 0 ? 0 : 1) + ' Cr';
    if (n >= 1e5) return '₹' + (n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 1) + ' L';
    return fmtCurrency(n);
  }
  function stageBadge(stage) { const m = STAGE_META[stage] || STAGE_META.requested; return `<span class="stage-badge ${m.badge}">${m.label}</span>`; }
  function itemAmount(item) {
    if (item.subItems) return item.subItems.reduce((s, si) => s + (Number(si.qty) || 0) * (Number(si.rate) || 0), 0);
    return (Number(item.qty) || 0) * (Number(item.rate) || 0);
  }
  function computeTotals(q) {
    const subtotal = q.items.reduce((s, it) => s + itemAmount(it), 0);
    const discount = q.discountType === '%' ? subtotal * (Number(q.discountValue) || 0) / 100 : (Number(q.discountValue) || 0);
    const afterDiscount = Math.max(0, subtotal - discount);
    const tax = afterDiscount * (Number(q.taxPct) || 0) / 100;
    const grandTotal = afterDiscount + tax;
    return { subtotal, discount, tax, grandTotal };
  }

  function computeStats() {
    const total = QUOTATIONS.length;
    const totalValue = QUOTATIONS.reduce((s, q) => s + computeTotals(q).grandTotal, 0);
    const negotiations = QUOTATIONS.filter(q => q.stage === 'negotiation');
    const ready = QUOTATIONS.filter(q => q.stage === 'ready');
    const requested = QUOTATIONS.filter(q => q.stage === 'requested');
    const followUpDue = FOLLOWUPS.length;
    const followUpOverdue = FOLLOWUPS.filter(f => /overdue/i.test(f.note)).length;
    const won = OPPORTUNITIES.filter(o => o.stage === 'won').length;
    const conversion = Math.round((won / OPPORTUNITIES.length) * 100);
    return {
      total, totalValue,
      negotiations: negotiations.length, negotiationsPct: Math.round((negotiations.length / total) * 100),
      ready: ready.length, readyPct: Math.round((ready.length / total) * 100),
      requested: requested.length,
      followUpDue, followUpOverdue,
      conversion
    };
  }

  function pipelineCounts() {
    const out = {};
    STAGE_ORDER.forEach(s => { out[s] = { count: 0, value: 0 }; });
    QUOTATIONS.forEach(q => { out[q.stage].count++; out[q.stage].value += computeTotals(q).grandTotal; });
    return out;
  }

  const FQ = {
    QUOTATIONS, OPPORTUNITIES, FOLLOWUPS, AI_INSIGHTS, STAGE_META, STAGE_ORDER,
    CUSTOMER_OPTIONS, BUILDING_OPTIONS, FLOOR_OPTIONS, SPACE_TYPE_OPTIONS, SOURCE_OPTIONS,
    BILLING_FREQ_OPTIONS, LEASE_DURATION_OPTIONS, PAYMENT_TERMS_OPTIONS, CHARGE_TYPES, FREQUENCIES,
    byId, fmtDate, daysUntil, fmtCurrency, fmtLarge, stageBadge, itemAmount, computeTotals, computeStats, pipelineCounts
  };

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* =========================================================================
     OVERVIEW PAGE (#quotations-app)
  ========================================================================= */
  if (document.getElementById('quotations-app')) {
    let stageFilter = null;

    function applyUpdateFromQuery() {
      const params = new URLSearchParams(location.search);
      const newId = params.get('newQuotation');
      const sentId = params.get('sentQuotation');
      if (newId) {
        try {
          const q = JSON.parse(decodeURIComponent(newId));
          QUOTATIONS.unshift(q);
          Facilio.toast.success('Quotation created', `${q.no} for ${q.customer} has been created.`);
        } catch (err) { /* ignore malformed payload */ }
        const url = new URL(location.href); url.searchParams.delete('newQuotation'); history.replaceState({}, '', url);
      }
      if (sentId) {
        const q = byId(sentId);
        if (q) { q.stage = 'sent'; q.lastActivity = 'Just now'; Facilio.toast.success('Quotation sent', `${q.no} was sent to ${q.customer}.`); }
        const url = new URL(location.href); url.searchParams.delete('sentQuotation'); history.replaceState({}, '', url);
      }
    }

    function renderStats() {
      const s = computeStats();
      const inMonth = QUOTATIONS.filter(q => q.issuedDate && q.issuedDate.slice(0, 7) === '2026-09');
      $('#stat-total').textContent = s.total;
      $('#stat-total-foot').textContent = `+${inMonth.length} this month`;
      $('#stat-value').textContent = fmtLarge(s.totalValue);
      $('#stat-value-foot').textContent = `${fmtLarge(inMonth.reduce((n, q) => n + computeTotals(q).grandTotal, 0))} this month`;
      $('#stat-negotiations').textContent = s.negotiations;
      $('#stat-negotiations-foot').textContent = `${s.negotiationsPct}% of total`;
      $('#stat-ready').textContent = s.ready;
      $('#stat-ready-foot').textContent = `${s.ready} awaiting confirm`;
      $('#stat-requested').textContent = s.requested;
      $('#stat-requested-foot').textContent = `${s.requested} new requests`;
      $('#stat-followup').textContent = s.followUpDue;
      $('#stat-followup-foot').textContent = `${s.followUpOverdue} overdue today`;
      $('#stat-conversion').textContent = s.conversion + '%';
      $('#stat-conversion-foot').textContent = '+4.2% last month';
      $('#attention-badge').textContent = FQ.AI_INSIGHTS.length + 6;
    }

    function renderFollowups() {
      $('#followup-grid').innerHTML = FOLLOWUPS.map((f, i) => `
        <div class="followup-card" data-followup="${i}">
          <div class="followup-card__head"><strong>${f.customer}</strong><span style="color:var(--color-success);font-family:var(--font-ui);font-size:11.5px;font-weight:600;">${f.status}</span></div>
          <p class="followup-card__body">${f.note}</p>
          <div class="followup-card__foot">
            <span class="followup-card__assignee">Assigned: ${f.assignee}</span>
            <button type="button" class="qx-pill" data-followup-action="${i}">${f.action === 'Escalate' ? '<svg class="icon" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>' : '<svg class="icon" viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9ZM13.7 21a2 2 0 0 1-3.4 0"/></svg>'} ${f.action}</button>
          </div>
        </div>`).join('');
      $$('[data-followup-action]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.classList.contains('is-done')) return;
        btn.classList.add('is-done'); btn.disabled = true;
        btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Done';
        btn.closest('.followup-card').classList.add('is-resolved');
        Facilio.toast.success('Follow-up sent', `${btn.dataset ? '' : ''}Notification sent to the customer.`);
      }));
    }

    function renderPipeline() {
      const counts = pipelineCounts();
      $('#qpipe-row').innerHTML = STAGE_ORDER.map((stage, i) => {
        const c = counts[stage];
        const isReady = stage === 'ready';
        return `${i ? '<span class="qpipe-chev" aria-hidden="true">›</span>' : ''}
        <div class="qpipe-card ${isReady ? 'qpipe-card--ready' : ''} ${stageFilter === stage ? 'is-active' : ''}" data-stage-card="${stage}" role="button" tabindex="0">
          <div class="qpipe-card__label">${STAGE_META[stage].label}</div>
          <div class="qpipe-card__value">${c.count}</div>
          <div class="qpipe-card__foot">${isReady ? `${fmtLarge(c.value)} ready` : `${fmtLarge(c.value)} - Value`}</div>
        </div>`;
      }).join('');
      $$('[data-stage-card]').forEach(card => card.addEventListener('click', () => {
        const stage = card.dataset.stageCard;
        stageFilter = stageFilter === stage ? null : stage;
        renderPipeline(); renderOpportunities();
      }));
    }

    const ACT_DAYS = (t) => /today|just|hour/i.test(t) ? 0 : /week/i.test(t) ? 7 : (parseInt(t, 10) || 0);
    let oppTV = null;
    function renderOpportunities() {
      $('#opps-count-label').textContent = stageFilter ? `Filtered: ${STAGE_META[stageFilter].label}` : '';
      if (oppTV) { oppTV.setFilter('qstage', stageFilter || 'all'); return; }
      const stages = Array.from(new Set(OPPORTUNITIES.map(o => o.label)));
      const owners = Array.from(new Set(OPPORTUNITIES.map(o => o.owner))).sort();
      oppTV = Facilio.tableView({
        mount: $('#opps-tv'), title: 'Active Opportunities', noun: 'opportunities', pageSize: 5, expandable: true,
        data: () => OPPORTUNITIES, search: ['customer', 'requirement', 'owner', 'label'], searchPlaceholder: 'Search opportunities…', exportName: 'active-opportunities',
        columns: [
          { label: 'CUSTOMER', key: 'customer', strong: true },
          { label: 'REQUIREMENT', key: 'requirement' },
          { label: 'STAGE', render: o => `<span class="stage-badge stage-badge--${o.stage}">${o.label}</span>`, exportValue: o => o.label },
          { label: 'VALUE', render: o => `<strong class="qx-val">${o.value}</strong>`, exportValue: o => o.value },
          { label: 'OWNER', key: 'owner' },
          { label: 'LAST ACTIVITY', key: 'lastActivity' }
        ],
        filters: [
          { key: 'label', label: 'All stages', options: stages },
          { key: 'owner', label: 'All owners', options: owners },
          { key: 'activity', label: 'Any activity', options: [{ value: 'today', label: 'Today' }, { value: 'week', label: 'Last 7 days' }, { value: 'stale', label: 'Over 7 days' }],
            match: (o, v) => { const d = ACT_DAYS(o.lastActivity); return v === 'today' ? d === 0 : v === 'week' ? d <= 7 : d > 7; } },
          { key: 'qstage', label: 'Pipeline stage', hidden: true, clearable: true, options: STAGE_ORDER, match: (o, v) => !!(o.linkedQuotation && byId(o.linkedQuotation) && byId(o.linkedQuotation).stage === v) }
        ],
        action: {
          label: o => o.action,
          onClick: (o, btn) => {
            if (o.action === 'Send Quotation') { location.href = `quotations-create.html?customer=${encodeURIComponent(o.customer)}`; return; }
            if (o.action === 'Allocate') { location.href = 'spaces-allocate.html'; return; }
            if (o.action === 'Review' && o.linkedQuotation) { location.href = `quotations-preview.html?id=${o.linkedQuotation}`; return; }
            btn.disabled = true; btn.textContent = 'Done';
            Facilio.toast.success(o.action, `${o.action} logged for ${o.customer} (owner: ${o.owner}).`);
          }
        },
        menu: (o) => [
          ...(o.linkedQuotation ? [{ label: 'View quotation', run: () => { location.href = `quotations-preview.html?id=${o.linkedQuotation}`; } }] : []),
          { label: 'Create quotation', run: () => { location.href = `quotations-create.html?customer=${encodeURIComponent(o.customer)}`; } },
          { label: 'Send reminder', run: (r) => Facilio.toast.success('Reminder sent', `${r.customer} was reminded about their requirement.`) },
          { label: 'Reassign owner', run: (r) => Facilio.toast.info('Reassign', `Choose a new owner for ${r.customer} — currently ${r.owner}.`) }
        ],
        onClear: () => { stageFilter = null; renderPipeline(); $('#opps-count-label').textContent = ''; },
        onExpand: (on) => $('#quotations-app').classList.toggle('is-tv-focus', on)
      });
      if (stageFilter) oppTV.setFilter('qstage', stageFilter);
    }

    /* ---- Needs Your Attention navigates; Performance / Report toggle inline */
    function togglePanel(which) {
      const map = { performance: ['#segment-performance', '#panel-performance', renderPerformance], report: ['#segment-report', '#panel-report', renderReport] };
      Object.entries(map).forEach(([k, [btnSel, panelSel, render]]) => {
        const on = k === which && $(panelSel).style.display === 'none';
        if (on) render();
        $(panelSel).style.display = on ? '' : 'none';
        $(btnSel).classList.toggle('is-active', on); $(btnSel).setAttribute('aria-expanded', String(on));
      });
    }
    $('#segment-performance').addEventListener('click', () => togglePanel('performance'));
    $('#segment-report').addEventListener('click', () => togglePanel('report'));
    function backToDefault() { togglePanel(null); }
    $('#all-followups').addEventListener('click', (e) => { e.preventDefault(); location.href = 'quotations-insights.html#follow-ups'; });

    function renderPerformance() {
      const counts = pipelineCounts();
      const byOwner = {};
      QUOTATIONS.forEach(q => { byOwner[q.owner] = (byOwner[q.owner] || 0) + 1; });
      const topOwner = Object.entries(byOwner).sort((a, b) => b[1] - a[1])[0];
      const avgDeal = QUOTATIONS.reduce((s, q) => s + computeTotals(q).grandTotal, 0) / QUOTATIONS.length;
      $('#panel-performance').innerHTML = `
        <div class="panel__head"><h2>Quotation Performance</h2><button type="button" class="btn" id="back-to-pipeline-perf"><svg class="icon" style="width:12px;height:12px;"><use href="#i-chevron-left"></use></svg> Back to Pipeline</button></div>
        <div class="kv-grid">
          <div class="kv-item"><span class="kv-item__label">Average deal size</span><span class="kv-item__value">${fmtLarge(avgDeal)}/month</span></div>
          <div class="kv-item"><span class="kv-item__label">Top performer</span><span class="kv-item__value">${topOwner ? `${topOwner[0]} (${topOwner[1]} quotations)` : '—'}</span></div>
          <div class="kv-item"><span class="kv-item__label">Win rate</span><span class="kv-item__value">${computeStats().conversion}%</span></div>
          <div class="kv-item"><span class="kv-item__label">In negotiation</span><span class="kv-item__value">${counts.negotiation.count} (${fmtLarge(counts.negotiation.value)})</span></div>
          <div class="kv-item"><span class="kv-item__label">Ready to close</span><span class="kv-item__value">${counts.ready.count} (${fmtLarge(counts.ready.value)})</span></div>
          <div class="kv-item"><span class="kv-item__label">Verified customers</span><span class="kv-item__value">${QUOTATIONS.filter(q => q.verified).length} of ${QUOTATIONS.length}</span></div>
        </div>`;
      $('#back-to-pipeline-perf').addEventListener('click', backToDefault);
    }
    function renderReport() {
      const counts = pipelineCounts();
      $('#panel-report').innerHTML = `
        <div class="panel__head"><h2>Pipeline Report</h2><div style="display:flex;gap:8px;"><button type="button" class="btn" id="back-to-pipeline-report"><svg class="icon" style="width:12px;height:12px;"><use href="#i-chevron-left"></use></svg> Back to Pipeline</button><button type="button" class="btn" id="export-report-btn"><svg class="icon" style="width:13px;height:13px;"><use href="#i-download"></use></svg> Export pdf</button></div></div>
        <table class="data-table"><thead><tr><th class="col-check"><input type="checkbox" data-select-all /></th><th>STAGE</th><th>COUNT</th><th>VALUE</th></tr></thead>
        <tbody>${STAGE_ORDER.map(s => `<tr><td class="col-check"><input type="checkbox" data-row-check="${s}" /></td><td>${STAGE_META[s].label}</td><td>${counts[s].count}</td><td class="num">${fmtLarge(counts[s].value)}</td></tr>`).join('')}</tbody></table>`;
      $('#export-report-btn').addEventListener('click', () => Facilio.toast.success('Report exported', 'Pipeline report generated as PDF.'));
      $('#back-to-pipeline-report').addEventListener('click', backToDefault);
    }

    applyUpdateFromQuery();
    { const qp = new URLSearchParams(location.search);
      if (STAGE_META[qp.get('stage')]) stageFilter = qp.get('stage');
      if (qp.get('focus') === 'followups') setTimeout(() => $('#followup-grid').scrollIntoView({ behavior: 'smooth', block: 'center' }), 400);
      if (stageFilter) setTimeout(() => $('#opps-tv').scrollIntoView({ behavior: 'smooth', block: 'center' }), 400); }
    renderStats();
    renderFollowups();
    renderPipeline();
    renderOpportunities();
    $('#export-quotations').addEventListener('click', () => Facilio.toast.success('Exported', 'Quotations overview exported as PDF.'));
    /* KPI cards (animation master): stage cards filter the opportunities */
    const KPI_STAGE = { negotiation: 'negotiation', ready: 'ready', requested: 'requested' };
    $$('#quotations-app [data-kpi]').forEach((c) => {
      c.classList.add('kpi-pro'); c.setAttribute('role', 'button'); c.tabIndex = 0;
      c.addEventListener('click', () => {
        const k = c.dataset.kpi;
        if (k === 'followup') { $('#followup-grid').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
        const st = KPI_STAGE[k] || null;
        stageFilter = (st && stageFilter !== st) ? st : null;
        $$('#quotations-app [data-kpi]').forEach(x => x.classList.toggle('is-active', !!stageFilter && x === c));
        renderPipeline(); renderOpportunities();
        $('#opps-tv').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.click(); } });
    });
    if (Facilio.motion) Facilio.motion.init($('#quotations-app'));
  }

  /* =========================================================================
     CREATE QUOTATION PAGE (#quotations-create-app)
  ========================================================================= */
  if (document.getElementById('quotations-create-app')) {
    const params = new URLSearchParams(location.search);
    let itemSeq = 5;
    const form = {
      customer: params.get('customer') || 'Zylin Tech', requestId: 'QR-2026-' + (1000 + Math.floor(Math.random() * 8999)).toString().slice(-4),
      contact: '', email: '', phone: '', source: 'WhatsApp', verified: true,
      building: 'Building A', floor: 'Floor 3', spaceId: 'Unit 305-A1', area: 2500, spaceType: 'Office', occupancy: 20, moveInDate: '2026-10-30',
      items: [
        { id: 'i1', name: 'Space Rent', desc: 'Rent for leased space', chargeType: 'Recurring', location: '3rd Floor, Room 302', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 100, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i2', name: 'Maintenance', desc: 'Common area maintenance', chargeType: 'Recurring', location: 'Common Area', qty: 1500, qtyLabel: '1,500 sq.ft', rate: 10, rateUnit: 'per sq.ft', frequency: 'Monthly' },
        { id: 'i3', name: 'Parking', desc: 'Reserved parking slots', chargeType: 'Recurring', location: 'Basement – B1', frequency: 'Monthly', subItems: [{ label: '2 Wheeler', qty: 1, rate: 1000 }, { label: '4 Wheeler', qty: 1, rate: 2000 }] },
        { id: 'i4', name: 'Registration / Admin Charge', desc: 'One-time registration fee', chargeType: 'One-time', location: 'Administration', qty: 1, qtyLabel: '1', rate: 5000, rateUnit: '', frequency: 'One-time' }
      ],
      discountType: '%', discountValue: 1, taxPct: 0, securityDeposit: 300000,
      billingFrequency: 'Monthly', leaseDuration: '12 month', paymentDueTerms: 'Within 7 days of invoice', validUntil: '2026-10-30',
      documents: [{ name: 'Quotation document (auto-generated)', status: 'Uploaded' }, { name: 'Terms & Conditions', status: 'Uploaded' }, { name: 'Supporting documents (optional)', status: 'Missing' }]
    };
    /* Edit flow: ?id=<quotation> (from Preview → Edit) or ?draft=1 (unsaved preview) */
    (function prefill() {
      let src = null;
      if (params.get('id')) src = byId(params.get('id'));
      if (!src && params.get('draft') === '1') { try { src = JSON.parse(sessionStorage.getItem('fq-preview-draft') || 'null'); } catch (e) {} }
      if (!src) return;
      ['customer', 'contact', 'email', 'phone', 'source', 'verified', 'building', 'floor', 'spaceId', 'area', 'spaceType', 'occupancy', 'moveInDate',
        'discountType', 'discountValue', 'taxPct', 'securityDeposit', 'billingFrequency', 'leaseDuration', 'paymentDueTerms', 'validUntil'].forEach(k => { if (src[k] != null) form[k] = src[k]; });
      form.requestId = src.no || form.requestId;
      form.items = JSON.parse(JSON.stringify(src.items || form.items));
      form.documents = JSON.parse(JSON.stringify(src.documents || form.documents));
      form.editingId = src.id;
    })();

    /* prefill customer contact details when arriving from an opportunity */
    const CONTACT_POOL = {
      'ABC Technologies': { contact: 'Neha Kapoor', email: 'neha@abctech.com', phone: '+91 90200 11234' },
      'Kishore Enterprises': { contact: 'Kishore Bhat', email: 'kishore@kishoreent.com', phone: '+91 98450 22110' },
      'Silverline Exports': { contact: 'Priya Menon', email: 'priya@silverline.co.in', phone: '+91 98230 55671' },
      'Prime Capital Partners': { contact: 'Ananya Rao', email: 'ananya@primecapital.in', phone: '+91 99010 66234' },
      'Coral Wave Media': { contact: 'Ritika Sharma', email: 'ritika@coralwavemedia.com', phone: '+91 98200 44521' },
      'Bright Finance': { contact: 'Devika Nair', email: 'devika@brightfinance.in', phone: '+91 97400 12987' },
      'Zylin Tech': { contact: 'Suraj Menon', email: 'suraj@zylintech.com', phone: '+91 96060 78123' }
    };
    if (form.customer && !form.contact && CONTACT_POOL[form.customer]) Object.assign(form, CONTACT_POOL[form.customer]);

    function populateDropdowns() {
      $('#f-customer').innerHTML = '<option value="">Select company</option>' + CUSTOMER_OPTIONS.map(c => `<option value="${c}" ${c === form.customer ? 'selected' : ''}>${c}</option>`).join('');
      $('#f-source').innerHTML = SOURCE_OPTIONS.map(s => `<option value="${s}" ${s === form.source ? 'selected' : ''}>${s}</option>`).join('');
      $('#f-building').innerHTML = BUILDING_OPTIONS.map(b => `<option value="${b}" ${b === form.building ? 'selected' : ''}>${b}</option>`).join('');
      $('#f-floor').innerHTML = FLOOR_OPTIONS.map(f => `<option value="${f}" ${f === form.floor ? 'selected' : ''}>${f}</option>`).join('');
      $('#f-space-type').innerHTML = SPACE_TYPE_OPTIONS.map(t => `<option value="${t}" ${t === form.spaceType ? 'selected' : ''}>${t}</option>`).join('');
      $('#f-billing-freq').innerHTML = BILLING_FREQ_OPTIONS.map(o => `<option value="${o}" ${o === form.billingFrequency ? 'selected' : ''}>${o}</option>`).join('');
      $('#f-lease-duration').innerHTML = LEASE_DURATION_OPTIONS.map(o => `<option value="${o}" ${o === form.leaseDuration ? 'selected' : ''}>${o}</option>`).join('');
      $('#f-payment-terms').innerHTML = PAYMENT_TERMS_OPTIONS.map(o => `<option value="${o}" ${o === form.paymentDueTerms ? 'selected' : ''}>${o}</option>`).join('');
      const units = ['Unit 305-A1', 'Unit 305-A2', 'Unit 302', 'Unit 210', 'Unit 402', 'Unit 501', 'Unit 601'];
      if (form.spaceId && !units.includes(form.spaceId)) units.unshift(form.spaceId);
      $('#f-space-id').innerHTML = '<option value="">Select space</option>' + units.map(u => `<option value="${u}" ${u === form.spaceId ? 'selected' : ''}>${u}</option>`).join('');
      $('#f-occupancy').innerHTML = [5, 10, 15, 20, 25, 30, 40, 50].map(n => `<option value="${n}" ${n === form.occupancy ? 'selected' : ''}>${n} People</option>`).join('');
    }

    function renderCustomerContact() {
      $('#f-request-id').value = form.requestId;
      const wrap = $('#customer-contact-wrap');
      if (!form.contact) { wrap.innerHTML = '<p class="qc-contact__empty">Select a company to see its contact person, phone and email.</p>'; return; }
      const initials = form.contact.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
      wrap.innerHTML = `
        <div class="qc-contact__id">
          <span class="qc-avatar">${initials}</span>
          <span class="qc-verified ${form.verified ? '' : 'is-pending'}"><svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> ${form.verified ? 'Verified customer' : 'KYC pending'}</span>
        </div>
        <dl class="qc-contact__kv">
          <dt>CONTACT PERSON</dt><dd>${form.contact}</dd>
          <dt>PHONE</dt><dd>${form.phone}</dd>
          <dt>EMAIL</dt><dd><a href="mailto:${form.email}" class="qc-email">${form.email}</a></dd>
          <dt>SOURCE</dt><dd class="qc-source">${form.source}</dd>
        </dl>`;
    }

    function renderItems() {
      const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $('#items-tbody').innerHTML = form.items.map(it => `
        <tr data-item-row="${it.id}">
          <td><div class="item-name">${it.name}</div><div class="item-desc">${it.desc}</div></td>
          <td><button type="button" class="qc-charge qc-charge--${it.chargeType === 'Recurring' ? 'rec' : 'one'}" data-toggle-charge="${it.id}" title="Switch charge type">${it.chargeType} <svg class="icon" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6Z"/></svg></button></td>
          <td>${it.location}</td>
          <td>${it.subItems ? it.subItems.map((si, idx) => `<div class="qc-sub"><span>${si.label}</span><select class="qc-sub__qty" data-sub-qty="${it.id}:${idx}">${[0, 1, 2, 3, 4, 5, 6].map(n => `<option ${n === Number(si.qty) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('') : `<span class="qc-inline"><input type="number" min="0" class="qc-edit" value="${it.qty}" data-item-qty="${it.id}" aria-label="Quantity" />${it.rateUnit ? '<em>sq.ft</em>' : ''}</span>`}</td>
          <td>${it.subItems ? it.subItems.map((si, idx) => `<div class="qc-sub qc-sub--rate"><span class="qc-inline">₹<input type="number" min="0" class="qc-edit qc-edit--rate" value="${si.rate}" data-sub-rate="${it.id}:${idx}" aria-label="Rate" /></span></div>`).join('') : `<span class="qc-inline">₹<input type="number" min="0" class="qc-edit qc-edit--rate" value="${it.rate}" data-item-rate="${it.id}" aria-label="Rate" /></span>${it.rateUnit ? `<span class="item-rate-unit">${it.rateUnit}</span>` : ''}`}</td>
          <td><select class="qc-freq" data-item-freq="${it.id}">${FREQUENCIES.map(f => `<option value="${f}" ${f === it.frequency ? 'selected' : ''}>${f}</option>`).join('')}</select></td>
          <td class="item-amount">${fmtCurrency(itemAmount(it))}</td>
          <td class="qc-center"><button type="button" class="qc-remove" data-remove-item="${it.id}" aria-label="Remove ${it.name}"><svg class="icon" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></td>
        </tr>`).join('') || '<tr><td colspan="8" class="qx-empty">No charges yet — use “Add charge” to build this quotation.</td></tr>';
      wireItemEvents();
      renderAmounts();
      updateProgress();
    }

    function wireItemEvents() {
      const live = (inp, apply) => { inp.addEventListener('input', () => { apply(Number(inp.value) || 0); const row = inp.closest('tr'); const it = form.items.find(x => x.id === row.dataset.itemRow); row.querySelector('.item-amount').textContent = fmtCurrency(itemAmount(it)); renderAmounts(); }); };
      $$('[data-item-qty]').forEach(inp => live(inp, (v) => { form.items.find(x => x.id === inp.dataset.itemQty).qty = v; }));
      $$('[data-item-rate]').forEach(inp => live(inp, (v) => { form.items.find(x => x.id === inp.dataset.itemRate).rate = v; }));
      $$('[data-sub-qty]').forEach(inp => live(inp, (v) => { const [id, idx] = inp.dataset.subQty.split(':'); form.items.find(x => x.id === id).subItems[Number(idx)].qty = v; }));
      $$('[data-sub-rate]').forEach(inp => live(inp, (v) => { const [id, idx] = inp.dataset.subRate.split(':'); form.items.find(x => x.id === id).subItems[Number(idx)].rate = v; }));
      $$('[data-item-freq]').forEach(sel => sel.addEventListener('change', () => { const it = form.items.find(x => x.id === sel.dataset.itemFreq); it.frequency = sel.value; }));
      $$('[data-toggle-charge]').forEach(btn => btn.addEventListener('click', () => { const it = form.items.find(x => x.id === btn.dataset.toggleCharge); it.chargeType = it.chargeType === 'Recurring' ? 'One-time' : 'Recurring'; renderItems(); }));
      $$('[data-remove-item]').forEach(btn => btn.addEventListener('click', () => { form.items = form.items.filter(x => x.id !== btn.dataset.removeItem); renderItems(); }));
    }

    function renderAmounts() {
      const totals = computeTotals(form);
      $('#amt-subtotal').textContent = fmtCurrency(totals.subtotal);
      $('#amt-discount').textContent = '– ' + fmtCurrency(totals.discount);
      $('#amt-tax').textContent = '+ ' + fmtCurrency(totals.tax);
      $('#amt-grand').textContent = fmtCurrency(totals.grandTotal);
    }

    function updateProgress() {
      const el = $('#form-progress-text'); if (!el) return;
      const fields = [form.customer, form.building, form.spaceId, form.moveInDate, form.items.length > 0];
      el.textContent = `${fields.filter(Boolean).length} of 5 completed`;
    }

    if (params.get('template') === 'split') {
      form.items[0] = Object.assign({}, form.items[0], { name: 'Split Space Rent', desc: 'Two sub-spaces · shared amenities', location: '3rd Floor, Units 305-A1 + A2' });
      setTimeout(() => Facilio.toast.info('Split-space template', 'Quotation items were pre-filled from the split-space template.'), 300);
    }
    populateDropdowns();
    renderCustomerContact();
    renderItems();
    if (form.moveInDate) $('#f-move-in').value = form.moveInDate;
    if (form.validUntil) $('#f-valid-until').value = form.validUntil;
    $('#f-area').value = form.area || '';
    $('#f-discount-value').value = form.discountValue; $('#f-tax-pct').value = form.taxPct; $('#f-security-deposit').value = form.securityDeposit;
    $$('[data-discount-unit]').forEach(b => b.classList.toggle('is-active', b.dataset.discountUnit === form.discountType));

    $('#f-customer').addEventListener('change', (e) => {
      form.customer = e.target.value;
      if (CONTACT_POOL[form.customer]) Object.assign(form, CONTACT_POOL[form.customer]); else { form.contact = ''; form.email = ''; form.phone = ''; }
      renderCustomerContact(); updateProgress();
    });
    $('#f-source').addEventListener('change', (e) => { form.source = e.target.value; });
    $('#f-building').addEventListener('change', (e) => { form.building = e.target.value; });
    $('#f-floor').addEventListener('change', (e) => { form.floor = e.target.value; });
    $('#f-space-id').addEventListener('input', (e) => { form.spaceId = e.target.value; updateProgress(); });
    $('#f-area').addEventListener('input', (e) => { form.area = Number(e.target.value) || 0; });
    $('#f-space-type').addEventListener('change', (e) => { form.spaceType = e.target.value; });
    $('#f-occupancy').addEventListener('change', (e) => { form.occupancy = Number(e.target.value) || 0; });
    $('#f-space-id').addEventListener('change', (e) => { form.spaceId = e.target.value; });
    $('#f-valid-until').addEventListener('input', (e) => { form.validUntil = e.target.value; });
    $('#qc-go-items').addEventListener('click', () => $('#qc-items').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    $('#qc-back').addEventListener('click', (e) => { if (document.referrer && document.referrer.indexOf(location.host) > -1 && history.length > 1) { e.preventDefault(); history.back(); } });
    $('#add-company-link').addEventListener('click', (e) => { e.preventDefault(); location.href = 'companies.html?new=1'; });
    $('#more-terms-link').addEventListener('click', (e) => {
      e.preventDefault(); const box = $('#qc-more-terms'); box.hidden = !box.hidden;
      $('#more-terms-link').setAttribute('aria-expanded', String(!box.hidden));
      $('#more-terms-link').firstChild.textContent = box.hidden ? 'More terms ' : 'Fewer terms ';
    });
    $('#f-move-in').addEventListener('input', (e) => { form.moveInDate = e.target.value; if (!form.validUntil) { form.validUntil = e.target.value; $('#f-valid-until').value = e.target.value; } updateProgress(); });
    $('#f-billing-freq').addEventListener('change', (e) => { form.billingFrequency = e.target.value; });
    $('#f-lease-duration').addEventListener('change', (e) => { form.leaseDuration = e.target.value; });
    $('#f-payment-terms').addEventListener('change', (e) => { form.paymentDueTerms = e.target.value; });

    $('#add-charge-btn').addEventListener('click', () => {
      itemSeq++;
      form.items.push({ id: 'i' + itemSeq, name: 'New Charge', desc: 'Custom line item', chargeType: 'Recurring', location: form.building, qty: 1, qtyLabel: '1', rate: 0, rateUnit: '', frequency: 'Monthly' });
      renderItems();
      Facilio.toast.success('Charge added', 'A new line item was added to the quotation.');
    });

    /* ---- Discount unit toggle + amount inputs ---------------------------- */
    $$('[data-discount-unit]').forEach(btn => btn.addEventListener('click', () => {
      form.discountType = btn.dataset.discountUnit;
      $$('[data-discount-unit]').forEach(b => b.classList.toggle('is-active', b === btn));
      renderAmounts();
    }));
    $('#f-discount-value').addEventListener('input', (e) => { form.discountValue = Number(e.target.value) || 0; renderAmounts(); });
    $('#f-tax-pct').addEventListener('input', (e) => { form.taxPct = Number(e.target.value) || 0; renderAmounts(); });
    $('#f-security-deposit').addEventListener('input', (e) => { form.securityDeposit = Number(e.target.value) || 0; });

    /* ---- AI Recommendation expandable bar --------------------------------- */
    $('#ai-reco-bar').addEventListener('click', () => {
      const panel = $('#ai-reco-panel');
      const open = panel.classList.toggle('is-open');
      $('#ai-reco-bar').setAttribute('aria-expanded', String(open));
      $('#ai-reco-toggle-icon').style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
    });
    $('#ai-reco-bar').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#ai-reco-bar').click(); } });
    $('#ai-create-template').addEventListener('click', (e) => { e.stopPropagation(); Facilio.toast.success('Template created', 'A split-space quotation template was saved for reuse.'); });
    $('#ai-view-demand').addEventListener('click', (e) => { e.stopPropagation(); location.href = 'quotations-insights.html'; });

    /* ---- Documents table ---------------------------------------------------- */
    function renderDocs() {
      $('#docs-tbody').innerHTML = form.documents.map((d, i) => `
        <tr><td class="cell-name">${d.name}</td><td><span class="room-badge ${d.status === 'Uploaded' ? 'room-badge--available' : 'room-badge--blocked'}">${d.status}</span></td>
        <td class="qc-center">${d.status === 'Uploaded' ? `<a href="#" class="qc-view" data-view-doc="${i}">View</a>` : `<button type="button" class="ac-btn ac-btn--stroke qc-upload" data-upload-doc="${i}"><svg class="icon" viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 21h14"/></svg> Upload</button>`}</td></tr>`).join('');
      $$('[data-view-doc]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Opening', `${form.documents[Number(a.dataset.viewDoc)].name} opened.`); }));
      $$('[data-upload-doc]').forEach(b => b.addEventListener('click', () => { form.documents[Number(b.dataset.uploadDoc)].status = 'Uploaded'; renderDocs(); Facilio.toast.success('Uploaded', 'Document uploaded successfully.'); }));
    }
    renderDocs();
    $('#upload-doc-btn').addEventListener('click', () => {
      const missing = form.documents.find(d => d.status !== 'Uploaded');
      if (missing) { missing.status = 'Uploaded'; renderDocs(); Facilio.toast.success('Uploaded', `${missing.name} uploaded successfully.`); }
      else Facilio.toast.info('All set', 'Every document has already been uploaded.');
    });

    /* ---- Preview / Save draft / Create Quotation --------------------------- */
    function buildQuotationRecord(stage) {
      return {
        id: 'qr-new-' + Date.now(), no: form.requestId, customer: form.customer || 'New Customer',
        contact: form.contact || '—', email: form.email || '—', phone: form.phone || '—', source: form.source, verified: form.verified,
        stage, owner: 'Arun', lastActivity: 'Just now', issuedDate: '2026-09-21',
        building: form.building, floor: form.floor, spaceId: form.spaceId || '—', area: form.area, spaceType: form.spaceType, occupancy: form.occupancy, moveInDate: form.moveInDate || null,
        items: form.items, discountType: form.discountType, discountValue: form.discountValue, taxPct: form.taxPct, securityDeposit: form.securityDeposit,
        billingFrequency: form.billingFrequency, leaseDuration: form.leaseDuration, paymentDueTerms: form.paymentDueTerms, validUntil: form.validUntil || form.moveInDate,
        documents: form.documents
      };
    }
    $('#open-preview').addEventListener('click', () => {
      if (!form.customer) { Facilio.toast.error('Select a company', 'Choose a customer before previewing.'); return; }
      sessionStorage.setItem('fq-preview-draft', JSON.stringify(buildQuotationRecord('draft')));
      location.href = 'quotations-preview.html?draft=1';
    });
    $('#save-draft-btn').addEventListener('click', () => {
      if (!form.customer) { Facilio.toast.error('Select a company', 'Choose a customer before saving.'); return; }
      const btn = $('#save-draft-btn'); btn.disabled = true; btn.classList.add('is-saved');
      btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Saved';
      const q = buildQuotationRecord('draft');
      Facilio.toast.success('Draft saved', `${q.no} saved as a draft.`);
      const p = new URLSearchParams(); p.set('newQuotation', encodeURIComponent(JSON.stringify(q)));
      setTimeout(() => { location.href = `quotations.html?${p.toString()}`; }, 900);
    });
    $('#create-quotation-btn').addEventListener('click', () => {
      if (!form.customer) { Facilio.toast.error('Select a company', 'Choose a customer before creating the quotation.'); return; }
      if (!form.items.length) { Facilio.toast.error('Add at least one charge', 'A quotation needs at least one line item.'); return; }
      const btn = $('#create-quotation-btn'); btn.disabled = true; $('#save-draft-btn').disabled = true; btn.classList.add('is-saved');
      btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Created';
      const q = buildQuotationRecord('requested');
      Facilio.toast.success('Quotation created', `${q.no} for ${q.customer} has been created.`);
      const p = new URLSearchParams(); p.set('newQuotation', encodeURIComponent(JSON.stringify(q)));
      setTimeout(() => { location.href = `quotations.html?${p.toString()}`; }, 900);
    });
    const cc = $('#cancel-create'); if (cc) cc.addEventListener('click', () => { location.href = 'quotations.html'; });
  }

  /* =========================================================================
     PREVIEW PAGE (#quotations-preview-app)
  ========================================================================= */
  if (document.getElementById('quotations-preview-app')) {
    function getParam(name) { return new URLSearchParams(location.search).get(name); }
    let q;
    if (getParam('draft') === '1') {
      try { q = JSON.parse(sessionStorage.getItem('fq-preview-draft')); } catch (err) { q = null; }
    } else {
      q = byId(getParam('id'));
    }
    if (!q) q = QUOTATIONS[0];
    const totals = computeTotals(q);

    $('#preview-customer').textContent = q.customer;
    $('#preview-contact').textContent = `${q.contact} · ${q.email}`;
    $('#preview-space-id').textContent = q.spaceId;
    $('#preview-space-sub').textContent = `${q.floor} · ${(q.area || 0).toLocaleString('en-IN')} sq ft · ${q.spaceType}`;
    $('#preview-quotation-no').textContent = q.no;
    $('#preview-issued').textContent = `Issued: ${fmtDate(q.issuedDate)}`;
    $('#preview-whatsapp').textContent = q.phone;
    $('#preview-email').textContent = q.email;

    const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    $('#preview-items-tbody').innerHTML = q.items.map(it => `
      <tr>
        <td><div class="item-name">${it.name}</div><div class="item-desc">${it.desc}</div></td>
        <td><span class="qc-charge qc-charge--${it.chargeType === 'Recurring' ? 'rec' : 'one'}">${it.chargeType}</span></td>
        <td>${it.location}</td>
        <td>${it.subItems ? it.subItems.map(si => `<div class="qc-sub"><span>${si.label}</span><span class="qp-qty">${si.qty}</span></div>`).join('') : (it.rateUnit ? `${Number(it.qty).toLocaleString('en-IN')} sq.ft` : it.qty)}</td>
        <td>${it.subItems ? it.subItems.map(si => `<div class="qc-sub">${money(si.rate)}</div>`).join('') : `${money(it.rate)}${it.rateUnit ? `<span class="item-rate-unit">${it.rateUnit}</span>` : ''}`}</td>
        <td>${it.frequency}</td>
        <td class="item-amount">${fmtCurrency(itemAmount(it))}</td>
      </tr>`).join('');
    $('#preview-subtotal').textContent = fmtCurrency(totals.subtotal);
    $('#preview-discount').textContent = '-' + fmtCurrency(totals.discount);
    $('#preview-tax').textContent = '+ ' + fmtCurrency(totals.tax);
    $('#preview-security').textContent = fmtCurrency(q.securityDeposit);
    $('#preview-grand').textContent = fmtCurrency(totals.grandTotal);

    $('#preview-download').addEventListener('click', () => Facilio.toast.success('Downloaded', `${q.no} downloaded as PDF.`));
    const editUrl = getParam('draft') === '1' ? 'quotations-create.html?draft=1' : `quotations-create.html?id=${q.id}`;
    $('#preview-edit').addEventListener('click', () => { location.href = editUrl; });
    $('#qp-back').setAttribute('href', editUrl); $('#qp-backlink').setAttribute('href', editUrl);
    const goBack = (e) => { if (document.referrer && document.referrer.indexOf(location.host) > -1 && history.length > 1) { e.preventDefault(); history.back(); } };
    $('#qp-back').addEventListener('click', goBack); $('#qp-backlink').addEventListener('click', goBack);
    function openChannel(channel) {
      const email = channel === 'email';
      const p = new URLSearchParams({
        chat: `quote-${q.no.toLowerCase()}-${email ? 'mail' : 'wa'}`,
        name: `${q.contact} · ${q.customer}`,
        phone: email ? q.email : q.phone,
        channel: email ? 'email' : 'watsapp',
        from: 'quotation',
        note: `Quotation ${q.no} ready to share`
      });
      location.href = `business-hub-communication.html?${p.toString()}`;
    }
    $('#preview-whatsapp-send').addEventListener('click', () => openChannel('watsapp'));
    $('#preview-email-send').addEventListener('click', () => openChannel('email'));
  }

  /* =========================================================================
     INSIGHTS PAGE (#quotations-insights-app) — "Needs Your Attention"
  ========================================================================= */
  if (document.getElementById('quotations-insights-app')) {
    const DEST = ['quotations.html#split', 'quotations.html#it', 'quotations.html#negotiation', 'quotations.html#follow-ups'];
    $('#insights-list').innerHTML = AI_INSIGHTS.map((ins, i) => `
      <div class="qi-item" style="--am-i:${i}">
        <span class="qi-item__accent"></span>
        <div class="qi-item__body"><h3>${ins.title}</h3><p>${ins.desc}</p></div>
        <a href="${DEST[i] || 'quotations.html'}" class="btn-action qi-item__btn" data-insight-link="${i}">${ins.link} <svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg></a>
      </div>`).join('');
    $$('[data-insight-link]').forEach(a => a.addEventListener('click', (e) => {
      const i = Number(a.dataset.insightLink);
      if (i === 2) { e.preventDefault(); location.href = 'quotations.html?stage=negotiation'; }
      if (i === 3) { e.preventDefault(); location.href = 'quotations.html?focus=followups'; }
    }));
    $('#ai-create-template-2').addEventListener('click', () => { location.href = 'quotations-create.html?template=split'; });
    $('#ai-view-demand-2').addEventListener('click', () => { location.href = 'reports.html'; });
    $('#qi-back').addEventListener('click', (e) => { if (document.referrer && document.referrer.indexOf(location.host) > -1 && history.length > 1) { e.preventDefault(); history.back(); } });
    if (Facilio.motion) Facilio.motion.init($('#quotations-insights-app'));
  }

  return FQ;
})();
