/* ==========================================================================
   FACILIO — Lead capture pipeline
   Shared data module (window.FacilioLeads) for the queue screen
   (lead-upload.html, "Notifications — upload area" in Figma) and the
   Contact-details review screen (lead-review.html, "16 · System - contact
   upload" in Figma). Mirrors the window.FacilioCompanies module's shape
   (COMPANIES array + byId/helpers) so the two pages navigate the same way
   companies.html -> company-detail.html does: a real page load, the target
   page re-deriving its view from this same seeded array via ?lead=<id>.
   ========================================================================== */

window.FacilioLeads = (function () {

  /* ---- Badge metadata (colors reused from the existing .room-badge family
     — see css/buildings.css/parking.css — plus two new variants added in
     css/lead-upload.css for the two source types nothing else needed yet:
     --info (blue, Business Card) and --drive (cyan, Drive). */
  const SOURCE_META = {
    'Business Card': { cls: 'room-badge--info', icon: 'i-credit-card' },
    'PDF':           { cls: 'room-badge--blocked', icon: 'i-file-text' },
    'Image':         { cls: 'room-badge--reserved', icon: 'i-image' },
    'Drive':         { cls: 'room-badge--drive', icon: 'i-cloud' }
  };
  const AI_STATUS_META = {
    'Ready':               { cls: 'room-badge--available' },
    'Duplicate Found':     { cls: 'room-badge--blocked' },
    'Needs Verification':  { cls: 'room-badge--maintenance' },
    'Existing Customer':   { cls: 'room-badge--reserved' }
  };
  const RECOMMENDATION_META = {
    'Add as lead':    { icon: 'i-sparkle' },
    'Open existing':  { icon: 'i-link' },
    'Verify email':   { icon: 'i-alert-triangle' },
    'Open customer':  { icon: 'i-link' }
  };

  /* ---- Authoritative lead dataset — the 8 rows captured from Figma's
     "review-queue-table" (node 894:16272), each extended with the full
     Contact-details + Requirements-details fields the review screen needs
     (Figma only fully detailed row 1 / Arun Kumar as a Contact-details
     mock; the rest are synthesized in the same voice for the other 7 rows
     so every "Review" click leads to a genuinely filled-in screen, not a
     blank one). `warning` drives the review screen's data-driven banner:
     a `field` warning decorates that one input (like Arun Kumar's Company
     field today); a null `field` renders a card-level .warning-banner
     instead (reused from css/spaces.css) for AI findings that aren't tied
     to one input, such as a likely duplicate or an existing-customer match. */
  const LEADS = [
    {
      id: 'arun-kumar', checked: true, avatarInitials: 'AK', avatarColor: '',
      name: 'Arun Kumar', designation: 'Operations Manager', company: 'ABC Technologies',
      email: 'arun@abc.com', phone: '+91 98XXXXXX21', website: 'abc.com', address: 'Coimbatore, Tamil Nadu',
      source: 'Business Card', aiStatus: 'Ready', recommendation: 'Add as lead',
      capturedBy: 'Priya', date: 'Today', capturedAt: '23 Sep 2026, 12:42 PM',
      remarks: 'Visit in the prozone mall requesed a space',
      requirements: 'Need around 1,500 sq ft with a well interior workspace',
      docName: 'business-card-captured.jpg',
      warning: { field: 'company', message: 'Company name could not be read clearly. Please confirm or correct it.' }
    },
    {
      id: 'priya-s', checked: false, avatarInitials: 'PS', avatarColor: 'linear-gradient(135deg,#f472b6,#db2777)',
      name: 'Priya S', designation: 'HR Manager', company: 'Nova Systems',
      email: 'priya.s@novasystems.in', phone: '+91 90XXXXXX44', website: 'novasystems.in', address: 'Bengaluru, Karnataka',
      source: 'PDF', aiStatus: 'Duplicate Found', recommendation: 'Open existing',
      capturedBy: 'Karthik', date: 'Today', capturedAt: '24 Sep 2026, 10:15 AM',
      remarks: 'Shared requirement PDF after the site visit on Tuesday',
      requirements: 'Looking for a 20-seat HR & recruitment suite with 2 interview rooms',
      docName: 'nova-systems-requirement.pdf',
      warning: { field: null, message: 'A contact from Nova Systems already exists in your leads. Review before adding this as a new one.' }
    },
    {
      id: 'kumar-r', checked: false, avatarInitials: 'KR', avatarColor: 'linear-gradient(135deg,#fb923c,#ea580c)',
      name: 'Kumar R', designation: 'Procurement Lead', company: 'XYZ Corp',
      email: 'kumar.r@xyzcorp', phone: '+91 91XXXXXX08', website: 'xyzcorp.com', address: 'Chennai, Tamil Nadu',
      source: 'Image', aiStatus: 'Needs Verification', recommendation: 'Verify email',
      capturedBy: 'Meena', date: 'Yesterday', capturedAt: '23 Sep 2026, 4:08 PM',
      remarks: 'Photographed the visiting card at the vendor meet',
      requirements: 'Warehouse-adjacent office space, around 2,200 sq ft',
      docName: 'kumar-r-card.jpg',
      warning: { field: 'email', message: 'Email address could not be verified from the captured image. Please confirm or correct it.' }
    },
    {
      id: 'divya-nair', checked: true, avatarInitials: 'DN', avatarColor: 'linear-gradient(135deg,#34d399,#059669)',
      name: 'Divya Nair', designation: 'Facilities Head', company: 'Greenfield Realty',
      email: 'divya.nair@greenfieldrealty.com', phone: '+91 99XXXXXX67', website: 'greenfieldrealty.com', address: 'Kochi, Kerala',
      source: 'Drive', aiStatus: 'Ready', recommendation: 'Add as lead',
      capturedBy: 'Priya', date: 'Yesterday', capturedAt: '23 Sep 2026, 2:30 PM',
      remarks: 'Requirement doc imported from the shared Drive folder',
      requirements: 'Full floor, 4,000 sq ft, with a private cabin block',
      docName: 'greenfield-realty-brief.pdf',
      warning: null
    },
    {
      id: 'sanjay-iyer', checked: false, avatarInitials: 'SI', avatarColor: 'linear-gradient(135deg,#818cf8,#4f46e5)',
      name: 'Sanjay Iyer', designation: 'CFO', company: 'Orbit Fintech',
      email: 'sanjay@orbitfintech.io', phone: '+91 97XXXXXX30', website: 'orbitfintech.io', address: 'Mumbai, Maharashtra',
      source: 'Business Card', aiStatus: 'Duplicate Found', recommendation: 'Open existing',
      capturedBy: 'Karthik', date: 'Yesterday', capturedAt: '23 Sep 2026, 11:52 AM',
      remarks: 'Met at the co-working expo, handed over his card',
      requirements: 'Compliance-grade office, 1,800 sq ft with a server room',
      docName: 'orbit-fintech-card.jpg',
      warning: { field: null, message: 'A contact from Orbit Fintech already exists in your leads. Review before adding this as a new one.' }
    },
    {
      id: 'lakshmi-v', checked: false, avatarInitials: 'LV', avatarColor: 'linear-gradient(135deg,#22d3ee,#0891b2)',
      name: 'Lakshmi V', designation: 'GM – Admin', company: 'Crescent Hotels',
      email: 'lakshmi.v@crescenthotels.com', phone: '+91 96XXXXXX52', website: 'crescenthotels.com', address: 'Hyderabad, Telangana',
      source: 'Business Card', aiStatus: 'Ready', recommendation: 'Add as lead',
      capturedBy: 'Meena', date: '21 Sep', capturedAt: '21 Sep 2026, 9:40 AM',
      remarks: 'Scanned card after the vendor walkthrough',
      requirements: 'Back-office space for the regional admin team, ~1,200 sq ft',
      docName: 'crescent-hotels-card.jpg',
      warning: null
    },
    {
      id: 'faizal-rahman', checked: false, avatarInitials: 'FR', avatarColor: 'linear-gradient(135deg,#fbbf24,#d97706)',
      name: 'Faizal Rahman', designation: 'Admin Manager', company: 'Nova Systems',
      email: 'faizal.rahman@novasystems.in', phone: '+91 95XXXXXX19', website: 'novasystems.in', address: 'Bengaluru, Karnataka',
      source: 'PDF', aiStatus: 'Existing Customer', recommendation: 'Open customer',
      capturedBy: 'Karthik', date: '21 Sep', capturedAt: '21 Sep 2026, 3:15 PM',
      remarks: 'Follow-up requirement PDF from an existing tenant contact',
      requirements: 'Additional 600 sq ft adjoining the current Nova Systems suite',
      docName: 'nova-systems-followup.pdf',
      warning: { field: null, message: 'Faizal Rahman is linked to an existing customer account. Open the customer profile instead of creating a new lead.' }
    },
    {
      id: 'anita-george', checked: false, avatarInitials: 'AG', avatarColor: 'linear-gradient(135deg,#f87171,#dc2626)',
      name: 'Anita George', designation: 'Founder', company: 'BluePeak Media',
      email: 'anita@bluepeakmedia.com', phone: '+91 94XXXXXX76', website: 'bluepeakmedia.com', address: 'Pune, Maharashtra',
      source: 'Image', aiStatus: 'Duplicate Found', recommendation: 'Open existing',
      capturedBy: 'Priya', date: '20 Sep', capturedAt: '20 Sep 2026, 5:20 PM',
      remarks: 'Photographed at the design studio site visit',
      requirements: 'Creative studio space, 900 sq ft with high ceilings',
      docName: 'anita-george-card.jpg',
      warning: { field: null, message: 'A contact from BluePeak Media already exists in your leads. Review before adding this as a new one.' }
    }
  ];

  /* ---- helpers ------------------------------------------------------- */
  function byId(id) { return LEADS.find((l) => l.id === id); }
  function all() { return LEADS.slice(); }
  function indexOf(id) { return LEADS.findIndex((l) => l.id === id); }
  function remove(id) { const i = indexOf(id); if (i > -1) LEADS.splice(i, 1); }
  function add(lead) { LEADS.unshift(lead); return lead; }

  function slug(name) {
    return String(name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'contact';
  }
  function uniqueId(name) {
    let base = slug(name), id = base, n = 2;
    while (byId(id)) { id = `${base}-${n++}`; }
    return id;
  }

  function sourceBadge(source) {
    const m = SOURCE_META[source] || { cls: 'room-badge--allocated', icon: 'i-file-text' };
    return `<span class="room-badge ${m.cls}"><svg class="icon" style="width:11px;height:11px;vertical-align:-1.5px;margin-right:3px;"><use href="#${m.icon}"></use></svg>${source}</span>`;
  }
  function aiStatusBadge(status) {
    const m = AI_STATUS_META[status] || { cls: 'room-badge--allocated' };
    return `<span class="room-badge ${m.cls}">${status}</span>`;
  }
  function recommendationHtml(recommendation) {
    const m = RECOMMENDATION_META[recommendation] || { icon: 'i-sparkle' };
    return `<span class="lead-rec"><svg class="icon" style="width:13px;height:13px;"><use href="#${m.icon}"></use></svg>${recommendation}</span>`;
  }

  return {
    LEADS, byId, all, remove, add, uniqueId,
    sourceBadge, aiStatusBadge, recommendationHtml,
    SOURCE_META, AI_STATUS_META
  };
})();
