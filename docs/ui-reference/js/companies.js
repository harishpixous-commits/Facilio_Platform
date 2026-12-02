/* ==========================================================================
   FACILIO — 06 · Tenants - Companies
   Shared data module (window.FacilioCompanies) + page logic for
   companies.html (#companies-app) and company-detail.html (#company-detail-app).
   ========================================================================== */

window.FacilioCompanies = (function () {
  const TODAY = new Date('2026-09-21T09:00:00');

  /* ---- Authoritative company dataset (self-consistent; every header stat
     on companies.html is computed live from this array). Names reuse tenants
     already established in Buildings/Spaces/Parking (ABC Technologies, Nova
     Tech, Coral Wave Media, Bright Solutions, Vertex Systems, XYZ Ltd,
     Global Freight Co., Nimbus Retail) for cross-module continuity, plus the
     8 companies shown in the Figma directory table. */
  const COMPANIES = [
    { id: 'abc-technologies', tenantId: 'TEN-1028', name: 'ABC Technologies', industry: 'Technology', sqft: 12500, building: 'A', floor: '4-5', employees: 180, openReq: 3, payment: 'paid', pendingLakh: 0, renewal: '2027-06-20', status: 'Active', registered: '2024-01-12', health: 'Healthy' },
    { id: 'nova-digital', tenantId: 'TEN-1031', name: 'Nova Digital', industry: 'Media', sqft: 8000, building: 'A', floor: '3', employees: 120, openReq: 1, payment: 'pending', pendingLakh: 2.4, renewal: '2027-03-08', status: 'Active', registered: '2024-03-02', health: 'Watch' },
    { id: 'bright-finance', tenantId: 'TEN-1015', name: 'Bright Finance', industry: 'Finance', sqft: 5000, building: 'B', floor: '2', employees: 65, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2027-09-14', status: 'Active', registered: '2022-09-10', health: 'Healthy' },
    { id: 'cloudnine-solutions', tenantId: 'TEN-1022', name: 'CloudNine Solutions', industry: 'SaaS', sqft: 10000, building: 'A', floor: '6', employees: 145, openReq: 2, payment: 'paid', pendingLakh: 0, renewal: '2026-12-05', status: 'Active', registered: '2023-12-01', health: 'Healthy', spaceNeeded: true },
    { id: 'metro-legal', tenantId: 'TEN-1019', name: 'Metro Legal', industry: 'Legal', sqft: 3200, building: 'B', floor: '1', employees: 28, openReq: 0, payment: 'pending', pendingLakh: 1.8, renewal: '2027-02-11', status: 'Inactive', registered: '2021-02-20', health: 'Critical' },
    { id: 'pinnacle-hr', tenantId: 'TEN-1040', name: 'Pinnacle HR', industry: 'HR Consulting', sqft: 4500, building: 'C', floor: '2', employees: 52, openReq: 1, payment: 'paid', pendingLakh: 0, renewal: '2027-08-22', status: 'Active', registered: '2024-08-05', health: 'Healthy' },
    { id: 'datavault-analytics', tenantId: 'TEN-1009', name: 'DataVault Analytics', industry: 'Analytics', sqft: 6800, building: 'A', floor: '7', employees: 95, openReq: 4, payment: 'pending', pendingLakh: 3.2, renewal: '2026-11-30', status: 'Inactive', registered: '2020-11-18', health: 'Critical' },
    { id: 'greenleaf-bio', tenantId: 'TEN-1033', name: 'GreenLeaf Bio', industry: 'Biotech', sqft: 7200, building: 'C', floor: '3-4', employees: 88, openReq: 2, payment: 'paid', pendingLakh: 0, renewal: '2027-04-17', status: 'Active', registered: '2026-09-05', health: 'Healthy' },
    { id: 'nova-tech', tenantId: 'TEN-1005', name: 'Nova Tech', industry: 'IT Services', sqft: 6000, building: 'A', floor: '2', employees: 60, openReq: 1, payment: 'paid', pendingLakh: 0, renewal: '2027-07-09', status: 'Active', registered: '2023-05-11', health: 'Healthy', spaceNeeded: true },
    { id: 'coral-wave-media', tenantId: 'TEN-1006', name: 'Coral Wave Media', industry: 'Media & Advertising', sqft: 4200, building: 'A', floor: '3', employees: 42, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2026-10-25', status: 'Active', registered: '2023-07-19', health: 'Healthy' },
    { id: 'bright-solutions', tenantId: 'TEN-1007', name: 'Bright Solutions', industry: 'Manufacturing', sqft: 7500, building: 'A', floor: '3', employees: 88, openReq: 1, payment: 'pending', pendingLakh: 1.2, renewal: '2027-01-19', status: 'Active', registered: '2022-11-02', health: 'Watch' },
    { id: 'vertex-systems', tenantId: 'TEN-1011', name: 'Vertex Systems', industry: 'Software', sqft: 9000, building: 'A', floor: '5', employees: 110, openReq: 2, payment: 'paid', pendingLakh: 0, renewal: '2027-03-30', status: 'Active', registered: '2024-02-14', health: 'Healthy', spaceNeeded: true },
    { id: 'xyz-ltd', tenantId: 'TEN-1002', name: 'XYZ Ltd', industry: 'Retail', sqft: 3500, building: 'A', floor: '1', employees: 34, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2026-09-30', status: 'Active', registered: '2021-09-08', health: 'Healthy' },
    { id: 'global-freight', tenantId: 'TEN-1013', name: 'Global Freight Co.', industry: 'Logistics', sqft: 5200, building: 'A', floor: '4', employees: 58, openReq: 3, payment: 'pending', pendingLakh: 2.0, renewal: '2026-12-12', status: 'Active', registered: '2022-06-25', health: 'Watch' },
    { id: 'nimbus-retail', tenantId: 'TEN-1021', name: 'Nimbus Retail', industry: 'E-commerce', sqft: 2800, building: 'A', floor: '5', employees: 26, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2027-06-06', status: 'Active', registered: '2024-06-09', health: 'Healthy' },
    { id: 'skyline-consulting', tenantId: 'TEN-1024', name: 'Skyline Consulting', industry: 'Consulting', sqft: 3900, building: 'B', floor: '3', employees: 40, openReq: 1, payment: 'paid', pendingLakh: 0, renewal: '2027-02-28', status: 'Active', registered: '2023-10-30', health: 'Healthy' },
    { id: 'harbor-realty', tenantId: 'TEN-1026', name: 'Harbor Realty Group', industry: 'Real Estate', sqft: 4800, building: 'B', floor: '2', employees: 36, openReq: 2, payment: 'pending', pendingLakh: 1.5, renewal: '2026-11-18', status: 'Active', registered: '2022-04-17', health: 'Watch' },
    { id: 'wellcare-health', tenantId: 'TEN-1029', name: 'WellCare Health Partners', industry: 'Healthcare', sqft: 6200, building: 'C', floor: '1', employees: 70, openReq: 1, payment: 'paid', pendingLakh: 0, renewal: '2027-05-15', status: 'Active', registered: '2023-03-08', health: 'Healthy' },
    { id: 'brightline-education', tenantId: 'TEN-1035', name: 'Brightline Education', industry: 'Education', sqft: 2600, building: 'B', floor: '4', employees: 22, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2027-08-09', status: 'Active', registered: '2024-08-20', health: 'Healthy' },
    { id: 'pixel-forge-design', tenantId: 'TEN-1003', name: 'Pixel Forge Design Studio', industry: 'Design', sqft: 2100, building: 'C', floor: '2', employees: 18, openReq: 1, payment: 'pending', pendingLakh: 0.8, renewal: '2027-01-25', status: 'Inactive', registered: '2020-01-15', health: 'Critical' },
    { id: 'meridian-marketing', tenantId: 'TEN-1037', name: 'Meridian Marketing Co.', industry: 'Marketing', sqft: 3300, building: 'B', floor: '3', employees: 30, openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2027-07-21', status: 'Active', registered: '2023-11-11', health: 'Healthy' },
    { id: 'northgate-logistics', tenantId: 'TEN-1041', name: 'Northgate Logistics', industry: 'Logistics', sqft: 5600, building: 'C', floor: '4', employees: 64, openReq: 2, payment: 'paid', pendingLakh: 0, renewal: '2027-10-02', status: 'Active', registered: '2024-05-27', health: 'Healthy' },
    { id: 'keystone-insurance', tenantId: 'TEN-1044', name: 'Keystone Insurance Group', industry: 'Insurance', sqft: 4000, building: 'B', floor: '1', employees: 45, openReq: 0, payment: 'pending', pendingLakh: 0.6, renewal: '2027-04-06', status: 'Active', registered: '2026-09-12', health: 'Watch' },
    { id: 'everline-retailers', tenantId: 'TEN-1046', name: 'Everline Retailers', industry: 'Retail', sqft: 2400, building: 'C', floor: '1', employees: 20, openReq: 1, payment: 'paid', pendingLakh: 0, renewal: '2027-03-12', status: 'Active', registered: '2026-09-18', health: 'Healthy' }
  ];

  /* ---- Tenant Attention Required (5 rows, each tied to a real company) --- */
  const ATTENTION_ITEMS = [
    { companyId: 'nova-digital', type: 'Payment', label: 'Payment overdue', detail: '₹2.4L · 12 days', action: 'Follow up', icon: 'i-wallet', done: 'Follow-up reminder sent to Nova Digital.' },
    { companyId: 'coral-wave-media', type: 'Request', label: 'Water supply request', detail: 'Open for 4 days', action: 'Resolve', icon: 'i-wrench', done: 'Water supply request marked resolved.' },
    { companyId: 'harbor-realty', type: 'Renewal', label: 'Contract expires soon', detail: null, action: 'Review renewal', icon: 'i-clock', done: 'Renewal review opened for Harbor Realty Group.' },
    { companyId: 'datavault-analytics', type: 'Space', label: 'Requested additional space', detail: '1,500 sqft', action: 'View requirement', icon: 'i-building', done: 'Space requirement opened for DataVault Analytics.' },
    { companyId: 'metro-legal', type: 'Parking', label: 'Requested additional parking', detail: '2 slots', action: 'Review parking', icon: 'i-car', done: 'Parking request opened for Metro Legal.' },
    { companyId: 'global-freight', type: 'Request', label: '3 open maintenance requests', detail: 'Oldest open 6 days', action: 'Assign team', icon: 'i-alert-triangle', done: 'Maintenance team assigned for Global Freight Co.' },
    { companyId: 'keystone-insurance', type: 'Onboarding', label: 'New tenant onboarding', detail: '2 documents pending', action: 'Request docs', icon: 'i-file-text', done: 'Document request sent to Keystone Insurance Group.' },
    { companyId: 'pixel-forge-design', type: 'Payment', label: 'Inactive with dues', detail: '₹0.8L · 45 days', action: 'Send notice', icon: 'i-user', done: 'Payment notice sent to Pixel Forge Design Studio.' }
  ];

  /* ---- helpers ----------------------------------------------------------- */
  function byId(id) { return COMPANIES.find(c => c.id === id); }
  function seedNum(str) { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  function seedFloat(str) { return (seedNum(str) % 1000) / 1000; }
  function pick(arr, str, salt) { return arr[seedNum(str + (salt || '')) % arr.length]; }
  function fmtDate(iso) { const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function fmtMonthYear(iso) { const d = new Date(iso + 'T00:00:00'); return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); }
  function daysUntil(iso) { const d = new Date(iso + 'T00:00:00'); return Math.round((d - TODAY) / 86400000); }
  function monthsSince(iso) { const d = new Date(iso + 'T00:00:00'); return Math.max(0, Math.round((TODAY - d) / (86400000 * 30.44))); }
  function fmtLakh(n) { return '₹' + (Number.isInteger(n) ? n : n.toFixed(1).replace(/\.0$/, '.0')) + 'L'; }
  function fmtSqft(n) { return n.toLocaleString('en-IN') + ' sqft'; }
  function locLabel(c) { return `Bld ${c.building} · Fl ${c.floor}`; }
  function isNewThisMonth(c) { const d = new Date(c.registered + 'T00:00:00'); return d.getMonth() === TODAY.getMonth() && d.getFullYear() === TODAY.getFullYear(); }
  function isDueSoon(c, days) { const du = daysUntil(c.renewal); return du >= 0 && du <= days; }

  function computeStats() {
    const total = COMPANIES.length;
    const active = COMPANIES.filter(c => c.status === 'Active');
    const newThisMonth = COMPANIES.filter(isNewThisMonth);
    const openReqTotal = COMPANIES.reduce((s, c) => s + c.openReq, 0);
    const critical = COMPANIES.filter(c => c.openReq >= 3).length;
    const pending = COMPANIES.filter(c => c.payment === 'pending');
    const pendingTotal = pending.reduce((s, c) => s + c.pendingLakh, 0);
    const dueSoon = COMPANIES.filter(c => isDueSoon(c, 90));
    const dueThisMonth = dueSoon.filter(c => isDueSoon(c, 30));
    return {
      total, active: active.length, activePct: Math.round((active.length / total) * 1000) / 10,
      newThisMonth: newThisMonth.length, openReqTotal, critical,
      pendingTotal: Math.round(pendingTotal * 10) / 10, pendingCount: pending.length,
      renewalsDue: dueSoon.length, renewalsDueSoon: dueThisMonth.length
    };
  }

  function statusBadge(status) {
    const cls = status === 'Active' ? 'room-badge--available' : 'room-badge--blocked';
    return `<span class="room-badge ${cls}">${status === 'Active' ? 'Active' : 'Inactive'}</span>`;
  }
  function healthBadge(health) {
    const map = { Healthy: 'room-badge--available', Watch: 'room-badge--maintenance', Critical: 'room-badge--blocked' };
    return `<span class="room-badge ${map[health] || 'room-badge--occupied'}">${health}</span>`;
  }
  function paymentCell(c) {
    return c.payment === 'paid'
      ? '<span class="room-badge room-badge--available">Paid</span>'
      : `<span class="payment-text--pending">${fmtLakh(c.pendingLakh)} Pending</span>`;
  }

  /* ---- Per-company generated detail content (used for every company that
     isn't the literal Figma example, ABC Technologies) ---------------------- */
  const CONTACT_NAMES = ['Priya Nair', 'Arun Mehta', 'Sana Sheikh', 'Devika Rao', 'Farhan Qureshi', 'Rohit Bhatia', 'Ishaan Kapoor', 'Meera Pillai', 'Tarun Chawla', 'Ananya Iyer'];
  const REQUEST_TYPES = ['AC repair', 'Water leak', 'Elevator inspection', 'Wi-Fi outage', 'Furniture request', 'Deep cleaning', 'Cabling work', 'Pest control'];
  const DOC_TYPES = [
    { name: 'Lease agreement', type: 'Legal' }, { name: 'GST certificate', type: 'Compliance' },
    { name: 'Fire NOC', type: 'Safety' }, { name: 'Company PAN card', type: 'Compliance' },
    { name: 'Security deposit receipt', type: 'Finance' }
  ];

  function companyInfo(c) {
    const contact = pick(CONTACT_NAMES, c.id, 'contact');
    const slug = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const sizeBucket = c.employees < 30 ? '1-50 Employees' : c.employees < 80 ? '50-100 Employees' : c.employees < 150 ? '100-250 Employees' : '250-500 Employees';
    const phoneMid = 10000 + (seedNum(c.id) % 90000);
    return {
      companyName: c.name + (c.industry === 'Legal' || c.industry === 'Finance' || c.industry === 'Insurance' ? ' LLP' : ' Private Limited'),
      regId: `REG-${c.registered.slice(0, 4)}-${c.tenantId.slice(4)}`,
      industry: c.industry,
      size: `${sizeBucket} (${c.employees} registered occupants)`,
      contact: `${contact} (Facility Manager)`,
      phone: `+91 9${phoneMid} ${1000 + (seedNum(c.id + 'p') % 9000)}`,
      email: `${contact.split(' ')[0].toLowerCase()}@${slug}.com`,
      website: `www.${slug}.com`,
      address: `Skyline Business Park, Building ${c.building}, Floor ${c.floor}`
    };
  }

  function buildDetail(c) {
    if (c.id === 'abc-technologies') {
      return {
        overviewStats: [
          { icon: 'i-building', label: 'Industry', value: 'IT', foot: 'Ranked in 2nd place' },
          { icon: 'i-building', label: 'Tenant Since', value: '12 Jan 2024', foot: '40 Months registered' },
          { icon: 'i-user', label: 'Employees', value: '142', foot: 'Occupied Space 78%' },
          { icon: 'i-building', label: 'Occupied Space', value: '12,500 sqft', foot: 'Space percentage 78%' },
          { icon: 'i-building', label: 'Parking Allocation', value: '150', footIcons: [['i-car', '100'], ['i-bike', '50']] },
          { icon: 'i-building', label: 'Renewal Date', value: 'Jun 2027', foot: 'Pending amount ₹28.5L →' }
        ],
        actionItems: [
          { label: 'Maintenance Requests:', text: '3 requests pending approval — AC repair (Lobby), leak (Unit 4B), elevator inspection', action: 'Approve', icon: 'i-user', doneIcon: 'i-check', done: 'Maintenance requests approved.' },
          { label: 'Tenant Complaints:', text: '2 open complaints — noise issue (Unit 12A), water heater not working (Unit 7C)', action: 'Resolve', icon: 'i-file-text', doneIcon: 'i-check', done: 'Tenant complaints marked resolved.' },
          { label: 'Lease Renewals:', text: '2 leases expiring in 30 days — Unit 3A (Apr 12), Unit 9B (Apr 18)', action: 'Renew', icon: 'i-check', doneIcon: 'i-clock', done: 'Renewal reminders sent.' },
          { label: 'Parking Allocation:', text: '2 slot requests pending — Unit 2B (1 slot), Unit 11A (2 slots)', action: 'Allocate', icon: 'i-alert-triangle', doneIcon: 'i-plus', done: 'Parking slots allocated.' },
          { label: 'Security Access:', text: '1 access request pending — Vendor (Elevator 2) — expires in 2 days', action: 'Grant Access', icon: 'i-clock', doneIcon: 'i-check', done: 'Vendor access granted.' }
        ],
        aiInsights: [
          { title: 'Infrastructure Needs Attention', text: '5 infrastructure items need attention today.', action: 'Show priority', icon: 'i-alert-triangle' },
          { title: 'Floor 4 Has Higher Maintenance Activity', text: 'Floor 4 currently has 5 open requests — more than any other floor, mostly HVAC-related.', action: 'View request', icon: 'i-eye' },
          { title: 'Water Supply Complaint', text: '4th Floor — Room 24 — Water Supply Complaint. No status update for 4 days.', action: 'Review', icon: 'i-eye', extraAction: { label: 'Contact manager', done: 'Facility manager contacted.' } }
        ],
        companyInfo: {
          companyName: 'ABC Technologies Private Limited', regId: 'REG-2024-ABC1028', industry: 'Information Technology & Software Services',
          size: '100-250 Employees (180 registered occupants)', contact: 'Rajesh Kumar (Facility Manager)', phone: '+91 98765 43210',
          email: 'rajesh@abctech.com', website: 'www.abctech.com', address: 'Skyline Business Park, Building A, Floor 4 & 5'
        },
        health: { status: 'HEALTHY', openRequests: '3 Requests', pendingPayments: '₹0 (All clear)', renewal: '285 Days remaining', lastActivity: 'Today, 10:45 AM' },
        space: {
          stats: [
            { icon: 'i-building', label: 'Total Space Allocated', value: '12,500 sqft', foot: 'Skyline Business Park' },
            { icon: 'i-building', label: 'Floors Occupied', value: '4th & 5th', foot: '2 Floors' },
            { icon: 'i-file-text', label: 'Total Rooms', value: '24', foot: 'Fully Managed' },
            { icon: 'i-building', label: 'Occupancy Rate', value: '92%', foot: 'Healthy', isBadge: true },
            { icon: 'i-box', label: 'Total Assets', value: '56', foot: '7 Active, 4 Inactive →' }
          ],
          floors: [
            { title: '4th Floor Layout (ABC Tech)', rooms: [{ name: 'Room 401', pct: 95 }, { name: 'Room 402', pct: 88 }, { name: 'Room 403', pct: 92 }] },
            { title: '5th Floor Layout (ABC Tech)', rooms: [{ name: 'Room 501', pct: 90 }, { name: 'Room 502', pct: 96 }, { name: 'Room 503', pct: 78, warn: true }] }
          ],
          rows: [
            { floor: 'Floor 4', room: 'Room 401', area: 850, status: 'Occupied', occ: 95 },
            { floor: 'Floor 4', room: 'Room 402', area: 1200, status: 'Occupied', occ: 88 },
            { floor: 'Floor 4', room: 'Room 403', area: 980, status: 'Occupied', occ: 92 },
            { floor: 'Floor 5', room: 'Room 501', area: 1500, status: 'Occupied', occ: 90 },
            { floor: 'Floor 5', room: 'Room 502', area: 1100, status: 'Occupied', occ: 96 }
          ],
          total: 20
        },
        parking: {
          stats: [
            { icon: 'i-building', label: 'Total Slots Allocated', value: '41', foot: 'Skyline Business Park' },
            { icon: 'i-car', label: '4-Wheeler Slots', value: '15', foot: '3 Reached payment date →' },
            { icon: 'i-bike', label: '2-Wheeler Slots', value: '24', foot: '2 Overdue →' },
            { icon: 'i-check', label: 'Available Slots', value: '92%', foot: 'Healthy', isBadge: true }
          ],
          rows: [
            { slot: 'A12', type: '4-Wheeler', status: 'Occupied', date: '15 Jan 2024', payment: 'Paid' },
            { slot: 'A15', type: '4-Wheeler', status: 'Occupied', date: '20 Feb 2024', payment: 'Free' },
            { slot: 'A18', type: '4-Wheeler', status: 'Occupied', date: '10 Mar 2024', payment: 'Paid' },
            { slot: 'B03', type: '2-Wheeler', status: 'Occupied', date: '15 Jun 2024', payment: 'Free' },
            { slot: 'B05', type: '2-Wheeler', status: 'Occupied', date: '22 Jan 2024', payment: 'Paid' }
          ],
          total: 20
        }
      };
    }

    /* ---- generic synthesized detail for every other company -------------- */
    const s = seedFloat(c.id);
    const occ = 62 + Math.round(s * 33);
    const totalAssets = Math.max(6, Math.round(c.employees * 0.35));
    const car4w = Math.max(1, Math.round(c.employees * 0.08));
    const car2w = Math.max(1, Math.round(c.employees * 0.15));
    const rooms = Math.max(2, Math.round(c.sqft / 1600));
    const days = daysUntil(c.renewal);
    const info = companyInfo(c);
    const roomRows = Array.from({ length: Math.min(rooms, 5) }, (_, i) => {
      const pct = 70 + ((seedNum(c.id + 'r' + i) % 26));
      return { floor: `Floor ${c.floor.split('-')[0]}`, room: `Room ${400 + i}`, area: Math.round(c.sqft / rooms / 10) * 10, status: 'Occupied', occ: pct };
    });
    const parkRows = Array.from({ length: Math.min(car4w + car2w, 5) }, (_, i) => {
      const is4w = i % 2 === 0;
      return { slot: `${is4w ? 'C' : 'D'}${String(10 + i)}`, type: is4w ? '4-Wheeler' : '2-Wheeler', status: 'Occupied', date: fmtDate(c.registered), payment: (seedNum(c.id + 'pay' + i) % 3 === 0) ? 'Free' : 'Paid' };
    });
    const req1 = pick(REQUEST_TYPES, c.id, 'r1'); const req2 = pick(REQUEST_TYPES, c.id, 'r2');
    const actionItems = [
      { label: 'Maintenance Requests:', text: `${Math.max(1, c.openReq)} request(s) pending approval — ${req1}, ${req2}`, action: 'Approve', icon: 'i-user', doneIcon: 'i-check', done: `Maintenance requests approved for ${c.name}.` },
      { label: 'Lease Renewal:', text: `Contract renews in ${Math.max(days, 0)} days — review terms before the cycle closes`, action: 'Review', icon: 'i-check', doneIcon: 'i-clock', done: `Renewal review sent for ${c.name}.` }
    ];
    if (c.payment === 'pending') actionItems.push({ label: 'Pending Payment:', text: `${fmtLakh(c.pendingLakh)} outstanding — payment reminder not yet sent`, action: 'Follow up', icon: 'i-alert-triangle', doneIcon: 'i-check', done: `Payment follow-up sent to ${c.name}.` });
    const aiInsights = [
      { title: `${c.industry} Occupancy Trend`, text: `${c.name} is currently at ${occ}% space utilisation across Floor ${c.floor}.`, action: 'View trend', icon: 'i-trending-up' },
      { title: 'Renewal Window Approaching', text: days >= 0 && days <= 120 ? `Contract renews in ${days} days — start renewal discussions early.` : 'No renewal action needed in the next 4 months.', action: 'View renewal', icon: 'i-clock' }
    ];
    return {
      overviewStats: [
        { icon: 'i-building', label: 'Industry', value: c.industry, foot: `${monthsSince(c.registered)} months registered` },
        { icon: 'i-building', label: 'Tenant Since', value: fmtDate(c.registered), foot: `${c.status} tenant` },
        { icon: 'i-user', label: 'Employees', value: String(c.employees), foot: `${c.openReq} open request(s)` },
        { icon: 'i-building', label: 'Occupied Space', value: fmtSqft(c.sqft), foot: `Space percentage ${occ}%` },
        { icon: 'i-building', label: 'Parking Allocation', value: String(car2w + car4w), footIcons: [['i-car', String(car4w)], ['i-bike', String(car2w)]] },
        { icon: 'i-building', label: 'Renewal Date', value: fmtMonthYear(c.renewal), foot: c.payment === 'pending' ? `Pending amount ${fmtLakh(c.pendingLakh)} →` : 'No pending amount →' }
      ],
      actionItems,
      aiInsights,
      companyInfo: info,
      health: {
        status: c.health.toUpperCase(), openRequests: `${c.openReq} Requests`,
        pendingPayments: c.payment === 'pending' ? fmtLakh(c.pendingLakh) : '₹0 (All clear)',
        renewal: `${Math.max(days, 0)} Days remaining`, lastActivity: pick(['Today, 9:12 AM', 'Yesterday, 4:40 PM', '2 days ago, 11:05 AM', 'Today, 2:30 PM'], c.id, 'act')
      },
      space: {
        stats: [
          { icon: 'i-building', label: 'Total Space Allocated', value: fmtSqft(c.sqft), foot: 'Skyline Business Park' },
          { icon: 'i-building', label: 'Floors Occupied', value: `Floor ${c.floor}`, foot: `Building ${c.building}` },
          { icon: 'i-file-text', label: 'Total Rooms', value: String(rooms), foot: 'Fully Managed' },
          { icon: 'i-building', label: 'Occupancy Rate', value: `${occ}%`, foot: occ >= 85 ? 'Healthy' : 'Watch', isBadge: true },
          { icon: 'i-box', label: 'Total Assets', value: String(totalAssets), foot: `${Math.round(totalAssets * 0.7)} Active →` }
        ],
        floors: [{ title: `Floor ${c.floor} Layout (${c.name})`, rooms: roomRows.slice(0, 3).map(r => ({ name: r.room, pct: r.occ, warn: r.occ < 80 })) }],
        rows: roomRows, total: rooms
      },
      parking: {
        stats: [
          { icon: 'i-building', label: 'Total Slots Allocated', value: String(car4w + car2w), foot: 'Skyline Business Park' },
          { icon: 'i-car', label: '4-Wheeler Slots', value: String(car4w), foot: 'Allocated' },
          { icon: 'i-bike', label: '2-Wheeler Slots', value: String(car2w), foot: 'Allocated' },
          { icon: 'i-check', label: 'Available Slots', value: `${Math.max(60, 100 - occ)}%`, foot: 'Healthy', isBadge: true }
        ],
        rows: parkRows, total: car4w + car2w
      }
    };
  }

  function requestsData(c) {
    const n = Math.max(2, c.openReq + 2);
    return Array.from({ length: n }, (_, i) => {
      const open = i < c.openReq;
      return {
        title: pick(REQUEST_TYPES, c.id, 'req' + i),
        raisedBy: pick(CONTACT_NAMES, c.id, 'raise' + i),
        date: fmtDate(c.registered),
        priority: (seedNum(c.id + 'pr' + i) % 3 === 0) ? 'High' : 'Normal',
        status: open ? 'Open' : 'Resolved'
      };
    });
  }

  function billingData(c) {
    const base = Math.round((c.sqft * 22 + c.employees * 900) / 1000) * 1000;
    const invoices = [0, 1, 2].map(i => {
      const d = new Date(TODAY); d.setMonth(d.getMonth() - i - (c.payment === 'pending' ? 0 : 1));
      const pending = c.payment === 'pending' && i === 0;
      return { id: `INV-${c.tenantId.slice(4)}-${String(9 - i).padStart(2, '0')}`, date: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), amount: base + (seedNum(c.id + i) % 4000), status: pending ? 'Pending' : 'Paid' };
    });
    return { invoices, monthly: base };
  }

  function documentsData(c) {
    return DOC_TYPES.map((d, i) => ({ name: d.name, type: d.type, status: (seedNum(c.id + 'doc' + i) % 5 === 0) ? 'Missing' : 'Verified', uploaded: (seedNum(c.id + 'doc' + i) % 5 === 0) ? '—' : fmtDate(c.registered) }));
  }

  function activityData(c) {
    const events = [
      `${c.name} tenant profile viewed by facility admin.`,
      `Maintenance request logged for ${c.name}.`,
      `Payment record updated for ${c.name}.`,
      `Employee headcount confirmed at ${c.employees} for ${c.name}.`,
      `Renewal reminder scheduled for ${c.name}.`
    ];
    return events.map((text, i) => ({ text, date: `${['Today', 'Yesterday', '2 days ago', '4 days ago', '6 days ago'][i]}, ${9 + i}:1${i} AM` }));
  }

  return {
    TODAY, COMPANIES, ATTENTION_ITEMS, byId, seedNum, seedFloat, pick,
    fmtDate, fmtMonthYear, daysUntil, monthsSince, fmtLakh, fmtSqft, locLabel,
    isNewThisMonth, isDueSoon, computeStats, statusBadge, healthBadge, paymentCell,
    companyInfo, buildDetail, requestsData, billingData, documentsData, activityData
  };
})();

/* ==========================================================================
   companies.html — directory / overview page
   ========================================================================== */
(function () {
  const root = document.getElementById('companies-app');
  if (!root) return;
  const FC = window.FacilioCompanies;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  const state = { search: '', industry: 'all', status: 'all', payment: 'all', page: 1, perPage: 10, segment: 'attention' };

  function renderStats() {
    const s = FC.computeStats();
    $('#stat-total').textContent = s.total;
    $('#stat-total-foot').textContent = `+${s.newThisMonth} this month`;
    const newCos = FC.COMPANIES.filter(FC.isNewThisMonth);
    const newReq = newCos.reduce((n, c) => n + c.openReq, 0);
    $('#stat-new-foot').textContent = `${newReq} request${newReq === 1 ? '' : 's'}`;
    $('#stat-active').textContent = s.active;
    $('#stat-active-pct').textContent = s.activePct + '% Status';
    $('#stat-new').textContent = s.newThisMonth;
    $('#stat-open-req').textContent = s.openReqTotal;
    $('#stat-critical').textContent = s.critical + ' critical';
    $('#stat-pending').textContent = FC.fmtLakh(s.pendingTotal);
    $('#stat-pending-count').textContent = s.pendingCount + ' reach due';
    $('#stat-renewals').textContent = s.renewalsDue;
    $('#stat-renewals-soon').textContent = s.renewalsDueSoon + ' due in 30 days';
    $('#need-attention-badge').textContent = FC.ATTENTION_ITEMS.filter(i => !i.resolved).length;
  }

  function renderReportPanel() {
    const s = FC.computeStats();
    $('#report-panel').innerHTML = `
      <div class="opportunity-grid" style="margin-bottom:14px;">
        <div class="opportunity-tile"><div class="opportunity-tile__value">${s.total}</div><div class="opportunity-tile__label">Total Companies</div></div>
        <div class="opportunity-tile"><div class="opportunity-tile__value">${s.activePct}%</div><div class="opportunity-tile__label">Active Rate</div></div>
        <div class="opportunity-tile"><div class="opportunity-tile__value" style="color:var(--color-error);">${FC.fmtLakh(s.pendingTotal)}</div><div class="opportunity-tile__label">Pending Payments</div></div>
        <div class="opportunity-tile"><div class="opportunity-tile__value" style="color:var(--color-success);">${s.openReqTotal}</div><div class="opportunity-tile__label">Open Requests</div></div>
      </div>
      <div class="callout" style="flex-direction:column;align-items:flex-start;gap:8px;">
        <span style="display:flex;align-items:center;gap:6px;font-weight:700;"><svg class="icon icon--fill" style="width:14px;height:14px;"><use href="#i-sparkle"></use></svg> Portfolio Report</span>
        <span>Generate a full tenant portfolio report covering occupancy, payments and renewals across all ${s.total} companies.</span>
        <button type="button" class="btn btn--primary" id="export-report-btn" style="margin-top:4px;"><svg class="icon icon--fill" style="width:13px;height:13px;color:#fff;"><use href="#i-download"></use></svg> Export pdf</button>
      </div>`;
    $('#export-report-btn').addEventListener('click', () => Facilio.toast.success('Report exported', 'Tenant portfolio report generated as PDF.'));
  }

  const ARROW = '<svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg>';
  let coTV = null;
  function renderTable() {
    const industries = Array.from(new Set(FC.COMPANIES.map(c => c.industry))).sort();
    const buildings = Array.from(new Set(FC.COMPANIES.map(c => c.building))).sort();
    const goDetail = (c) => { window.location.href = `company-detail.html?id=${c.id}`; };
    coTV = Facilio.tableView({
      mount: $('#companies-tv'), title: 'Companies', noun: 'companies', pageSize: 10, expandable: true,
      data: () => FC.COMPANIES, search: ['name', 'industry', 'tenantId'], searchPlaceholder: 'Search companies…',
      exportName: 'companies-directory', empty: 'No companies yet. Add your first tenant.',
      columns: [
        { label: 'COMPANY', strong: true, render: c => `<a class="co-link" href="company-detail.html?id=${c.id}">${c.name}</a><span class="co-sub">${c.tenantId}</span>`, exportValue: c => c.name },
        { label: 'INDUSTRY', key: 'industry' },
        { label: 'SPACE', render: c => FC.fmtSqft(c.sqft), exportValue: c => c.sqft },
        { label: 'LOCATION', render: c => FC.locLabel(c), exportValue: c => FC.locLabel(c) },
        { label: 'EMPLOYEES', key: 'employees' },
        { label: 'OPEN REQ', render: c => c.openReq ? `<span class="${c.openReq >= 3 ? 'co-req--hot' : ''}">${c.openReq} Open</span>` : '<span class="co-muted">0</span>', exportValue: c => c.openReq },
        { label: 'PAYMENT', render: c => FC.paymentCell(c), exportValue: c => c.payment === 'paid' ? 'Paid' : FC.fmtLakh(c.pendingLakh) + ' Pending' },
        { label: 'RENEWAL', render: c => { const d = FC.daysUntil(c.renewal); return `${FC.fmtMonthYear(c.renewal)}${d >= 0 && d <= 90 ? `<span class="co-sub co-sub--warn">in ${d} days</span>` : ''}`; }, exportValue: c => FC.fmtMonthYear(c.renewal) },
        { label: 'STATUS', render: c => FC.statusBadge(c.status), exportValue: c => c.status }
      ],
      filters: [
        { key: 'industry', label: 'All industries', options: industries },
        { key: 'payment', label: 'All payments', options: [{ value: 'paid', label: 'Paid' }, { value: 'pending', label: 'Pending' }] },
        { key: 'renewal', label: 'Any renewal', options: [{ value: '30', label: 'Within 30 days' }, { value: '90', label: 'Within 90 days' }, { value: 'later', label: 'Later' }], match: (c, v) => v === 'later' ? !FC.isDueSoon(c, 90) : FC.isDueSoon(c, Number(v)) },
        { key: 'status', label: 'All status', options: ['Active', 'Inactive'] },
        { key: 'kpi', label: 'Card', hidden: true, clearable: true, options: ['new', 'req'], match: (c, v) => v === 'new' ? FC.isNewThisMonth(c) : c.openReq > 0 }
      ],
      action: {
        label: c => c.payment === 'pending' ? 'Remind' : (FC.isDueSoon(c, 90) ? 'Renew' : 'View'),
        onClick: (c, btn, api) => {
          if (c.payment === 'pending') { Facilio.toast.success('Reminder sent', `Payment reminder for ${FC.fmtLakh(c.pendingLakh)} sent to ${c.name}.`); return; }
          if (FC.isDueSoon(c, 90)) { Facilio.toast.info('Renewal started', `Renewal discussion opened for ${c.name} (due ${FC.fmtMonthYear(c.renewal)}).`); return; }
          goDetail(c);
        }
      },
      menu: (c) => {
        const items = [
          { label: 'View details', run: goDetail },
          { label: 'Raise request', run: (row) => Facilio.toast.info('Request', `New maintenance request started for ${row.name}.`) },
          { label: 'Allocate space', run: (row) => { window.location.href = 'spaces-allocate.html'; } }
        ];
        if (c.payment === 'pending') items.push({ label: 'Mark payment received', run: (row, api) => { row.payment = 'paid'; row.pendingLakh = 0; api.render(); renderStats(); Facilio.toast.success('Payment recorded', `${row.name} is now fully paid.`); } });
        items.push('-');
        if (c.status === 'Active') items.push({ label: 'Mark inactive', danger: true, run: (row, api) => Facilio.confirm({ title: `Mark ${row.name} inactive?`, message: 'Their spaces stay allocated, but they will be flagged across modules.', variant: 'danger', confirmLabel: 'Mark inactive', onConfirm: () => { row.status = 'Inactive'; api.render(); renderStats(); Facilio.toast.warning('Marked inactive', `${row.name} is now inactive.`); } }) });
        else items.push({ label: 'Reactivate', run: (row, api) => { row.status = 'Active'; api.render(); renderStats(); Facilio.toast.success('Reactivated', `${row.name} is active again.`); } });
        return items;
      },
      onExpand: (on) => root.classList.toggle('is-tv-focus', on)
    });
  }

  function renderInlineAttention() {
    const ARROW = '<svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg>';
    const btn = (label, attrs) => `<button type="button" class="btn-action" ${attrs}>${label} ${ARROW}</button>`;
    const items = FC.ATTENTION_ITEMS.slice(0, 5);
    const open = () => FC.ATTENTION_ITEMS.filter(i => !i.resolved).length;
    const sync = () => { $('#need-attention-badge').textContent = open(); };
    $('#co-attn-list').innerHTML = items.map((item, i) => {
      const c = FC.byId(item.companyId);
      const detail = item.detail || `in ${FC.daysUntil(c.renewal)} days`;
      return `<div class="insight-row co-row">
        <div class="insight-row__left"><span class="co-row__ico"><svg class="icon"><use href="#${item.icon}"></use></svg></span>
          <span class="co-row__text"><strong>${c.name} -</strong> ${item.label} · ${detail}</span></div>
        ${btn(item.action, `data-co-attn="${i}"`)}</div>`;
    }).join('');
    $$('[data-co-attn]').forEach(b => b.addEventListener('click', () => {
      const item = items[Number(b.dataset.coAttn)]; item.resolved = true;
      b.classList.add('is-done'); b.disabled = true; b.innerHTML = 'Done <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
      sync(); Facilio.toast.success('Done', item.done);
    }));
    sync();
    const s = FC.computeStats();
    const spaceNeeded = FC.COMPANIES.filter(c => c.spaceNeeded).length;
    const withReq = FC.COMPANIES.filter(c => c.openReq > 0).length;
    const cards = [
      { t: `${FC.ATTENTION_ITEMS.length} Companies Need Attention Today`, d: `${withReq} have unresolved requests and ${s.pendingCount} have payment issues.`, a: 'Show priority', m: 'Priority tenant items opened.' },
      { t: `${spaceNeeded} Companies May Need Additional Space`, d: 'Their current occupancy is above 90%.', a: 'View companies', m: 'Companies needing additional space opened.' },
      { t: `${s.renewalsDue} Tenant Contracts Expire Within 90 Days`, d: 'Start renewal discussions early.', a: 'View renewals', m: 'Upcoming renewals opened.' }
    ];
    $('#co-ai-list').innerHTML = cards.map((c, i) => `<div class="ai-card" style="align-items:center;"><span class="ai-card__accent"></span>
      <div class="ai-card__body" style="flex:1;"><p class="ai-card__title" style="text-transform:none;">${c.t}</p><p class="ai-card__text">${c.d}</p></div>
      <div class="ca-ai-btn">${btn(c.a, `data-co-ai="${i}"`)}</div></div>`).join('');
    $$('[data-co-ai]').forEach(b => b.addEventListener('click', () => { b.classList.add('is-done'); b.disabled = true; Facilio.toast.success('Opened', cards[Number(b.dataset.coAi)].m); }));
  }

  function wireSegment() {
    const reportBtn = $('#segment-report'); const wrap = $('#report-panel-wrap');
    reportBtn.addEventListener('click', () => {
      const on = wrap.style.display === 'none';
      wrap.style.display = on ? 'block' : 'none';
      reportBtn.classList.toggle('is-active', on); reportBtn.setAttribute('aria-expanded', String(on));
      if (on) wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  function wireNewCompanyModal() {
    const overlay = $('#new-company-overlay');
    const openBtn = $('#open-new-company');
    const cancelBtn = $('#cancel-new-company');
    const form = $('#new-company-form');
    openBtn.addEventListener('click', () => { form.reset(); overlay.classList.add('is-open'); });
    cancelBtn.addEventListener('click', () => overlay.classList.remove('is-open'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.classList.remove('is-open'); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#new-company-name').value.trim();
      const industry = $('#new-company-industry').value.trim() || 'General';
      const employees = Number($('#new-company-employees').value) || 10;
      const sqft = Number($('#new-company-sqft').value) || 1000;
      if (!name) { Facilio.toast.error('Company name required', 'Enter a company name to continue.'); return; }
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'company-' + (FC.COMPANIES.length + 1);
      const nextTenantNum = 1050 + FC.COMPANIES.length;
      FC.COMPANIES.push({
        id, tenantId: `TEN-${nextTenantNum}`, name, industry, sqft, building: 'A', floor: '2', employees,
        openReq: 0, payment: 'paid', pendingLakh: 0, renewal: '2027-05-01', status: 'Active',
        registered: FC.TODAY.toISOString().slice(0, 10), health: 'Healthy'
      });
      overlay.classList.remove('is-open');
      state.page = 1;
      renderStats(); coTV.render();
      Facilio.toast.success('Company added', `${name} was added to the tenant directory.`);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderStats();
    renderReportPanel();
    renderTable();
    wireSegment();
    renderInlineAttention();
    Facilio.kpiFilter({
      pro: true, cards: '#companies-app [data-kpi]', tv: coTV,
      keys: ['industry', 'payment', 'renewal', 'status', 'kpi'],
      map: { total: {}, active: { status: 'Active' }, new: { kpi: 'new' }, requests: { kpi: 'req' }, pending: { payment: 'pending' }, renewals: { renewal: '90' } }
    });
    Facilio.motion.init(root);
    wireNewCompanyModal();
  });
})();

/* ==========================================================================
   companies-attention.html — Tenant attention screen (Need Attention)
   ========================================================================== */
(function () {
  const root = document.getElementById('companies-attention-app');
  if (!root) return;
  const FC = window.FacilioCompanies;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const ARROW = '<svg class="icon icon--fill btn-action__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.6.8l8.6-6.5a1 1 0 0 0 0-1.6L9.6 4.7A1 1 0 0 0 8 5.5Z"/></svg>';
  const btn = (label, attrs) => `<button type="button" class="btn-action" ${attrs}>${label} ${ARROW}</button>`;

  function markDone(b, msg) {
    if (b.classList.contains('is-done')) return;
    b.classList.add('is-done'); b.disabled = true;
    b.innerHTML = 'Done <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    Facilio.toast.success('Done', msg);
    const left = $$('#ca-list .btn-action:not(.is-done)').length;
  }

  function renderList() {
    $('#ca-list').innerHTML = FC.ATTENTION_ITEMS.map((item, i) => {
      const c = FC.byId(item.companyId);
      const detail = item.detail || `in ${FC.daysUntil(c.renewal)} days`;
      return `
      <div class="insight-row">
        <div class="insight-row__left">
          <svg class="icon" style="width:18px;height:18px;"><use href="#${item.icon}"></use></svg>
          <span class="insight-row__text"><strong>${c.name}:</strong> ${item.label} — ${detail}</span>
        </div>
        ${btn(item.action, `data-ca-idx="${i}"`)}
      </div>`;
    }).join('');
    $$('[data-ca-idx]').forEach(b => b.addEventListener('click', () => markDone(b, FC.ATTENTION_ITEMS[Number(b.dataset.caIdx)].done)));
  }

  function renderInsights() {
    const s = FC.computeStats();
    const spaceNeeded = FC.COMPANIES.filter(c => c.spaceNeeded).length;
    const cards = [
      { t: `${FC.ATTENTION_ITEMS.length} Companies Need Attention Today`, d: `${FC.ATTENTION_ITEMS.length} unresolved items, and ${s.pendingCount} companies have payment issues.`, a: 'Show priority', m: 'Priority tenant items sorted to the top.' },
      { t: `${spaceNeeded} Companies May Need Additional Space`, d: 'Their current occupancy is above 90% — offer expansion before they look elsewhere.', a: 'View companies', m: 'Companies needing additional space opened.' },
      { t: `${s.renewalsDue} Tenant Contracts Expire Within 90 Days`, d: `${s.renewalsDueSoon} of them are due within 30 days. Start renewal discussions early.`, a: 'View renewals', m: 'Upcoming renewals opened.' },
      { t: `${FC.fmtLakh(s.pendingTotal)} Pending Across ${s.pendingCount} Companies`, d: 'Sending reminders this week could recover most of it before month end.', a: 'Send reminders', m: `Payment reminders sent to ${s.pendingCount} companies.` }
    ];
    $('#ca-insights').innerHTML = cards.map((c, i) => `
      <div class="ai-card" style="align-items:center;">
        <span class="ai-card__accent"></span>
        <div class="ai-card__body" style="flex:1;">
          <p class="ai-card__title" style="text-transform:none;">${c.t}</p>
          <p class="ai-card__text">${c.d}</p>
        </div>
        <div class="ca-ai-btn">${btn(c.a, `data-ca-ai="${i}"`)}</div>
      </div>`).join('');
    $$('[data-ca-ai]').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('is-done')) return;
      b.classList.add('is-done'); b.disabled = true;
      Facilio.toast.success('Opened', cards[Number(b.dataset.caAi)].m);
    }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderList(); renderInsights();
    $('#ca-back').addEventListener('click', (e) => { if (document.referrer && document.referrer.indexOf(location.host) > -1 && history.length > 1) { e.preventDefault(); history.back(); } });
  });
})();

/* ==========================================================================
   company-detail.html — per-tenant detail page (7 tabs)
   ========================================================================== */
(function () {
  const root = document.getElementById('company-detail-app');
  if (!root) return;
  const FC = window.FacilioCompanies;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  const params = new URLSearchParams(window.location.search);
  const company = FC.byId(params.get('id')) || FC.byId('abc-technologies');
  let detail = FC.buildDetail(company);

  function statCardHtml(card) {
    let footHtml = '';
    if (card.footIcons) {
      footHtml = `<div class="stat-card__sub-icons">${card.footIcons.map(([icon, val]) => `<span><svg class="icon" style="width:13px;height:13px;"><use href="#${icon}"></use></svg>${val}</span>`).join('')}</div>`;
    } else if (card.isBadge) {
      footHtml = `<span class="room-badge room-badge--available" style="margin-top:6px;">${card.foot}</span>`;
    } else if (card.foot) {
      footHtml = `<span class="stat-card__foot" style="color:var(--color-text-muted);font-weight:500;">${card.foot}</span>`;
    }
    return `
      <div class="card stat-card">
        <div class="stat-card__top">
          <div class="stat-card__icon-row"><span class="stat-card__icon"><svg class="icon"><use href="#${card.icon}"></use></svg></span><span class="stat-card__label">${card.label}</span></div>
          <span class="stat-card__value">${card.value}</span>
        </div>
        ${footHtml}
      </div>`;
  }

  function renderHeader() {
    $('#detail-breadcrumb-name').textContent = company.name;
    $('#detail-title').textContent = company.name;
    $('#detail-status-badge').innerHTML = FC.statusBadge(company.status);
    $('#detail-health-badge').innerHTML = FC.healthBadge(company.health);
    $('#detail-subtitle').textContent = `Tenant ID: ${company.tenantId} • Registered on ${FC.fmtDate(company.registered)}`;
  }

  function renderOverviewTab() {
    $('#overview-stat-row').innerHTML = detail.overviewStats.map(statCardHtml).join('');
    $('#action-required-list').innerHTML = detail.actionItems.map((item, i) => `
      <div class="insight-row">
        <div class="insight-row__left">
          <svg class="icon" style="width:18px;height:18px;"><use href="#${item.icon}"></use></svg>
          <span class="insight-row__text"><strong>${item.label}</strong> ${item.text}</span>
        </div>
        <button type="button" class="action-pill" data-action-idx="${i}"><svg class="icon" style="width:12px;height:12px;"><use href="#${item.doneIcon}"></use></svg> ${item.action}</button>
      </div>`).join('');
    $$('[data-action-idx]', $('#action-required-list')).forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('is-done')) return;
        const item = detail.actionItems[Number(btn.dataset.actionIdx)];
        btn.classList.add('is-done'); btn.disabled = true; btn.innerHTML = '<svg class="icon" style="width:12px;height:12px;"><use href="#i-check"></use></svg> Done';
        Facilio.toast.success('Done', item.done);
      });
    });
    $('#ai-insight-panel').innerHTML = detail.aiInsights.map((ins, i) => `
      <div class="ai-card" style="align-items:center;">
        <span class="ai-card__accent"></span>
        <div class="ai-card__body" style="flex:1;">
          <p class="ai-card__title" style="text-transform:none;">${ins.title}</p>
          <p class="ai-card__text">${ins.text}</p>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;margin-right:13px;flex-shrink:0;">
          <button type="button" class="action-pill" data-ai-idx="${i}"><svg class="icon" style="width:12px;height:12px;"><use href="#${ins.icon}"></use></svg> ${ins.action}</button>
          ${ins.extraAction ? `<a href="#" class="link-pill--bare" data-ai-extra="${i}" style="font-size:11px;">${ins.extraAction.label}</a>` : ''}
        </div>
      </div>`).join('');
    $$('[data-ai-idx]', $('#ai-insight-panel')).forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('is-done')) return;
        btn.classList.add('is-done'); btn.disabled = true;
        Facilio.toast.info(detail.aiInsights[Number(btn.dataset.aiIdx)].title, 'Opened for review.');
      });
    });
    $$('[data-ai-extra]', $('#ai-insight-panel')).forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        Facilio.toast.success('Manager contacted', detail.aiInsights[Number(link.dataset.aiExtra)].extraAction.done);
      });
    });
    const info = detail.companyInfo;
    $('#company-info-rows').innerHTML = [
      ['Company Name', info.companyName], ['Registration ID', info.regId], ['Industry', info.industry],
      ['Company Size', info.size], ['Contact Person', info.contact], ['Phone Number', info.phone],
      ['Email Address', info.email], ['Website', info.website], ['Office Address', info.address]
    ].map(([l, v]) => `<div class="info-row"><span class="info-row__label">${l}</span><span class="info-row__value">${v}</span></div>`).join('');
    const h = detail.health;
    $('#health-rows').innerHTML = `
      <div class="info-row"><span class="info-row__label">Overall Status</span><span class="info-row__value">${FC.healthBadge(company.health)}</span></div>
      <div class="info-row"><span class="info-row__label">Open Requests</span><span class="info-row__value">${h.openRequests}</span></div>
      <div class="info-row"><span class="info-row__label">Pending Payments</span><span class="info-row__value" style="${h.pendingPayments.startsWith('₹0') ? 'color:var(--color-success);' : 'color:#c2410c;'}">${h.pendingPayments}</span></div>
      <div class="info-row"><span class="info-row__label">Contract Renewal</span><span class="info-row__value">${h.renewal}</span></div>
      <div class="info-row"><span class="info-row__label">Last Activity</span><span class="info-row__value">${h.lastActivity}</span></div>`;
  }

  function occBlockHtml(room) {
    return `<div class="occ-block ${room.warn ? 'occ-block--warn' : 'occ-block--good'}"><div class="occ-block__name">${room.name}</div><div class="occ-block__pct">${room.pct}% Occupied</div></div>`;
  }

  function renderSpaceTab() {
    $('#space-stat-row').innerHTML = detail.space.stats.map(statCardHtml).join('');
    $('#space-floor-row').innerHTML = detail.space.floors.map(f => `
      <div class="card floor-layout-card">
        <h3>${f.title}</h3>
        <div class="occ-block-row">${f.rooms.map(occBlockHtml).join('')}</div>
      </div>`).join('');
    $('#space-count-label').textContent = `Showing ${detail.space.rows.length} Floors of ${detail.space.total}`;
    $('#space-tbody').innerHTML = detail.space.rows.map(r => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="${r.room}" /></td>
        <td>${r.floor}</td><td>${r.room}</td><td>${r.area}</td>
        <td><span class="room-badge room-badge--available">${r.status}</span></td>
        <td>${company.name}</td>
        <td><div class="occ-bar-cell"><div class="bar-track"><div class="bar-fill" style="width:${r.occ}%;"></div></div><span>${r.occ}%</span></div></td>
        <td><a href="#" class="btn btn--outline" style="height:28px;padding:0 12px;" data-view-room="${r.room}"><svg class="icon" style="width:12px;height:12px;"><use href="#i-eye"></use></svg> View Space</a></td>
      </tr>`).join('');
    $$('[data-view-room]', $('#space-tbody')).forEach(a => {
      a.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info(a.dataset.viewRoom, `Room details for ${company.name}.`); });
    });
  }

  function renderParkingTab() {
    $('#parking-stat-row').innerHTML = detail.parking.stats.map(statCardHtml).join('');
    $('#parking-count-label').textContent = `Showing ${detail.parking.rows.length} Slots of ${detail.parking.total}`;
    $('#parking-tbody').innerHTML = detail.parking.rows.map(r => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="${r.slot}" /></td>
        <td>${r.slot}</td><td>${r.type}</td>
        <td><span class="room-badge room-badge--available">${r.status}</span></td>
        <td>${r.date}</td>
        <td>${r.payment === 'Paid' ? '<span class="room-badge room-badge--available">Paid</span>' : '<span class="room-badge room-badge--reserved">Free</span>'}</td>
        <td><a href="#" class="btn btn--outline" style="height:28px;padding:0 12px;" data-view-slot="${r.slot}"><svg class="icon" style="width:12px;height:12px;"><use href="#i-eye"></use></svg> View</a></td>
      </tr>`).join('');
    $$('[data-view-slot]', $('#parking-tbody')).forEach(a => {
      a.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info(`Slot ${a.dataset.viewSlot}`, `Allocated to ${company.name}.`); });
    });
  }

  function renderRequestsTab() {
    const reqs = FC.requestsData(company);
    $('#requests-count-label').textContent = `${reqs.filter(r => r.status === 'Open').length} of ${reqs.length} requests open`;
    $('#requests-tbody').innerHTML = reqs.map((r, i) => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="req-${i}" /></td>
        <td style="font-weight:600;color:var(--color-text-strong);">${r.title}</td>
        <td>${r.raisedBy}</td><td>${r.date}</td>
        <td><span class="room-badge ${r.priority === 'High' ? 'room-badge--blocked' : 'room-badge--occupied'}">${r.priority}</span></td>
        <td><span class="room-badge ${r.status === 'Open' ? 'room-badge--maintenance' : 'room-badge--available'}">${r.status}</span></td>
      </tr>`).join('');
  }

  function renderBillingTab() {
    const b = FC.billingData(company);
    $('#billing-stat-row').innerHTML = [
      { icon: 'i-wallet', label: 'Monthly Billing', value: '₹' + b.monthly.toLocaleString('en-IN'), foot: 'Recurring charge' },
      { icon: 'i-check', label: 'Payment Status', value: company.payment === 'paid' ? 'Paid' : 'Pending', foot: company.payment === 'paid' ? 'All clear' : FC.fmtLakh(company.pendingLakh) + ' due' },
      { icon: 'i-receipt', label: 'Invoices This Year', value: String(b.invoices.length), foot: 'Last 3 shown below' }
    ].map(statCardHtml).join('');
    $('#billing-invoice-list').innerHTML = b.invoices.map((inv, i) => `
      <div class="invoice-row">
        <div class="invoice-row__left"><strong>${inv.id}</strong><span>${inv.date}</span></div>
        <div class="invoice-row__right">
          <span class="invoice-row__amount">₹${inv.amount.toLocaleString('en-IN')}</span>
          ${inv.status === 'Paid' ? '<span class="room-badge room-badge--available">Paid</span>' : `<button type="button" class="action-pill" data-mark-paid="${i}"><svg class="icon" style="width:12px;height:12px;"><use href="#i-check"></use></svg> Mark as paid</button>`}
        </div>
      </div>`).join('');
    $$('[data-mark-paid]', $('#billing-invoice-list')).forEach(btn => {
      btn.addEventListener('click', () => {
        company.payment = 'paid'; company.pendingLakh = 0;
        detail = FC.buildDetail(company);
        renderBillingTab();
        renderOverviewTab();
        Facilio.toast.success('Payment recorded', `Invoice marked as paid for ${company.name}.`);
      });
    });
  }

  function renderDocumentsTab() {
    const docs = FC.documentsData(company);
    $('#documents-tbody').innerHTML = docs.map(d => `
      <tr>
        <td class="col-check"><input type="checkbox" data-row-check="${d.name}" /></td>
        <td style="font-weight:600;color:var(--color-text-strong);">${d.name}</td>
        <td>${d.type}</td>
        <td><span class="room-badge ${d.status === 'Verified' ? 'room-badge--available' : 'room-badge--blocked'}">${d.status}</span></td>
        <td>${d.uploaded}</td>
        <td>${d.status === 'Verified' ? `<a href="#" class="btn btn--outline" style="height:28px;padding:0 12px;" data-download-doc="${d.name}"><svg class="icon" style="width:12px;height:12px;"><use href="#i-download"></use></svg> Download</a>` : `<a href="#" class="btn btn--primary" style="height:28px;padding:0 12px;" data-upload-doc="${d.name}"><svg class="icon icon--fill" style="width:12px;height:12px;color:#fff;"><use href="#i-plus"></use></svg> Upload</a>`}</td>
      </tr>`).join('');
    $$('[data-download-doc]', $('#documents-tbody')).forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('Downloading', `${a.dataset.downloadDoc} downloaded.`); }));
    $$('[data-upload-doc]', $('#documents-tbody')).forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault();
      const row = a.closest('tr');
      row.children[2].innerHTML = '<span class="room-badge room-badge--available">Verified</span>';
      row.children[3].textContent = FC.fmtDate(FC.TODAY.toISOString().slice(0, 10));
      row.children[4].innerHTML = `<a href="#" class="btn btn--outline" style="height:28px;padding:0 12px;"><svg class="icon" style="width:12px;height:12px;"><use href="#i-download"></use></svg> Download</a>`;
      Facilio.toast.success('Uploaded', `${a.dataset.uploadDoc} uploaded and verified.`);
    }));
  }

  function renderActivityTab() {
    const log = FC.activityData(company);
    $('#activity-log').innerHTML = log.map(l => `<div class="log-row" style="border-left:3px solid var(--color-primary);padding-left:12px;"><span class="log-row__text">${l.text}</span><span class="log-row__date">${l.date}</span></div>`).join('');
  }

  function wireTabs() {
    $$('[data-tab-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-tab-btn]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        $$('[data-tab-panel]').forEach(p => { p.style.display = p.dataset.tabPanel === btn.dataset.tabBtn ? 'block' : 'none'; });
      });
    });
  }

  function wireHeaderIcons() {
    $('#header-chat').addEventListener('click', () => Facilio.toast.info('WhatsApp', `Opening chat with ${detail.companyInfo.contact.split(' (')[0]}.`));
    $('#header-mail').addEventListener('click', () => Facilio.toast.info('Email', `Compose an email to ${detail.companyInfo.email}.`));
    $('#header-more').addEventListener('click', () => Facilio.toast.info('Coming soon', 'More actions aren’t wired up in this prototype yet.'));
    $('#header-summarize').addEventListener('click', () => Facilio.toast.info('AI Summary', `${company.name} — ${company.status}, ${company.health} health, ${company.openReq} open request(s), renewal ${FC.fmtMonthYear(company.renewal)}.`));
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderOverviewTab();
    renderSpaceTab();
    renderParkingTab();
    renderRequestsTab();
    renderBillingTab();
    renderDocumentsTab();
    renderActivityTab();
    wireTabs();
    wireHeaderIcons();
  });
})();
