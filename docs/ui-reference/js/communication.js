/* ==========================================================================
   FACILIO — Communication (chat) interactions
   Business Hub → Communication. In-memory demo data — resets on reload,
   same as business-hub.js. Everything a person clicks here changes the page
   for real (threads, ticks, previews, counts); nothing reaches a server.

   Features: filterable, scrolling inbox · chat kebab (Import chat → AI
   summary → Go to leads, Import media, Mute, Search, Delete chat) ·
   WhatsApp-style quotation PDFs with a share menu · composer "+" popover
   (Create quotation / Invitation / Create space) · typing indicator and
   auto-replies · ?chat= deep links from the Lead overview screens.
   ========================================================================== */

(function () {
  const QUICK_REPLIES = {
    'thanks': 'Thank you for reaching out — I’ll follow up shortly with more details.',
    'schedule': 'Sure, I can schedule a visit. Does tomorrow afternoon work for you?',
    'quotation': 'I’ve attached the latest quotation — let me know if you have questions.',
    'followup': 'Just following up on this — happy to answer any questions you have.'
  };
  const CHANNEL_TITLE = { watsapp: 'WhatsApp', email: 'Email', instagram: 'Instagram' };
  const CHANNEL_LABEL = { watsapp: 'Watsapp', email: 'Email', instagram: 'Instagram' };
  const GENERIC_REPLIES = [
    'Thanks! I’ll go through this and get back to you today.',
    'Got it 👍 Can we talk about the rent once more tomorrow?',
    'Sounds good. Please share the next steps.',
    'Perfect, thank you for the quick response!'
  ];

  const doc = (space, area, floor, rent, name) => ({ name: name || `Quotation_${space}.pdf`, pages: 2, size: `${160 + (rent % 90)} KB`, space, area, floor, rent, term: '3 years' });

  let conversations = [
    {
      id: 'arun-kumar', name: 'Arun Kumar', channel: 'watsapp', phone: '+91 98765 43210', online: true,
      unread: false, timeLabel: '3d ago', daysAgo: 3, converted: false, leadId: 'abc-technologies',
      preview: 'Thanks, I’ll check A-203 with my team and revert.',
      aiSuggestions: ['Space -A-203', 'Space -B-302'],
      profile: {
        company: 'ABC Technologies', designation: 'Operations Manager', email: 'arun.kumar@abctech.in', intent: 78,
        summary: 'Arun needs a 1,500–2,000 sq.ft IT office in Coimbatore on the 2nd or 3rd floor with 5 parking slots, budget ₹80K – ₹1L a month, moving in within 2 months. Two quotations (A-203, B-302) were shared; he is checking A-203 with his team.',
        next: 'Call Arun to confirm A-203 and offer a site visit this week.',
        req: { area: '1,500–2,000 sq.ft', purpose: 'IT Office', location: 'Coimbatore', floor: '2nd or 3rd floor', parking: '5 Slots Required', moveIn: 'Within 2 months', budget: '₹80K – ₹1L / month' },
        qa: [['What size of space are you looking for?', 'Around 1,500–2,000 sq.ft.'], ['Which floor do you prefer?', 'Preferably 2nd or 3rd floor.'], ['How many parking slots do you require?', 'Around 5 slots.'], ['What is your monthly budget?', '₹80K – ₹1L per month.'], ['When do you want to move in?', 'Within the next 2 months.']]
      },
      messages: [
        { day: '18 Sep' },
        { dir: 'in',  text: 'Hi, this is Arun from ABC Technologies. We need an IT office of about 1,500–2,000 sq.ft in Coimbatore.', time: '11:20 AM' },
        { dir: 'out', text: 'Hi Arun, thanks for reaching out! Which floor do you prefer, and how many parking slots will you need?', time: '11:26 AM', status: 'Read' },
        { dir: 'in',  text: 'Preferably 2nd or 3rd floor. Around 5 parking slots. Budget is ₹80K – ₹1L per month, and we want to move in within 2 months.', time: '11:40 AM' },
        { day: '21 Sep' },
        { dir: 'out', text: 'I’ve shortlisted two options for you — quotations below.', time: '4:05 PM', status: 'Read' },
        { dir: 'out', type: 'doc', doc: doc('A-203', 1800, '3rd Floor', 95000), time: '4:05 PM', status: 'Read' },
        { dir: 'out', type: 'doc', doc: doc('B-302', 1650, '3rd Floor', 88000), time: '4:06 PM', status: 'Read' },
        { day: '22 Sep' },
        { dir: 'in',  text: 'Thanks, I’ll check A-203 with my team and revert.', time: '10:12 AM' }
      ],
      media: [{ name: 'ABC_floor_requirement.jpg', kind: 'image', color: '#0f766e' }, { name: 'Business_card_scan.jpg', kind: 'image', color: '#7c3aed' }]
    },
    {
      id: 'suresh', name: 'Suresh Kumar', channel: 'watsapp', phone: '+91 98450 88990', online: true,
      unread: true, timeLabel: '3m ago', daysAgo: 0, converted: false,
      preview: 'Could you please resend the quotation? ...',
      aiSuggestions: ['Space -2B', 'Space -4P', 'Space -7E'],
      profile: {
        company: 'Suresh & Co Consulting', designation: 'Founder', email: 'suresh@sureshco.in', intent: 71,
        summary: 'Suresh wants an office of around 1,500 sq.ft for his consulting firm. He liked Space 4P (1,600 sq.ft, 4th floor) and asked for the quotations to be resent because the first PDF didn’t open.',
        next: 'Resend both quotations and propose a visit to Space 4P.',
        req: { area: '1,500 sq.ft', purpose: 'Consulting Office', location: 'Coimbatore', floor: '4th floor', parking: '3 Slots Required', moveIn: 'Next month', budget: '₹90K – ₹1.1L / month' },
        qa: [['What size of space are you looking for?', 'Around 1,500 sq.ft.'], ['Would you like to visit Space 4P?', 'Yes — after I review the quotation.'], ['Did the quotation open for you?', 'No, the earlier PDF didn’t open — please resend.']]
      },
      messages: [
        { day: '20 Sep' },
        { dir: 'in',  text: 'Hi, I’m looking for an office space around 1500 sqft.', time: '10:15 AM' },
        { dir: 'out', text: 'Great, I can share available options and pricing with you.', time: '10:15 AM', status: 'Read' },
        { dir: 'out', text: 'Space 4P (1,600 sqft, 4th floor) is available — want to schedule a visit?', time: '10:20 AM', status: 'Read' },
        { dir: 'out', type: 'doc', doc: doc('Space-4P', 1600, '4th Floor', 110000), time: '10:22 AM', status: 'Read' },
        { dir: 'out', type: 'doc', doc: doc('Space-2B', 1450, '2nd Floor', 92000), time: '10:23 AM', status: 'Read' },
        { day: 'Today' },
        { dir: 'in',  text: 'Could you please resend the quotation? I couldn’t open the earlier PDF.', time: 'Just now' }
      ],
      media: [{ name: 'Current_office.jpg', kind: 'image', color: '#b45309' }]
    },
    {
      id: 'amelia', name: 'Amelia Hart', channel: 'watsapp', phone: '+91 90000 11223', online: false,
      unread: true, timeLabel: '34m ago', daysAgo: 0, converted: false,
      preview: 'Thanks, I’ll review the space det...',
      aiSuggestions: ['Space -3F', 'Parking -B2'],
      profile: { company: 'Hart Design Co.', designation: 'Studio Lead', email: 'amelia@hartdesign.co', intent: 64, summary: 'Amelia is following up on a parking slot request and is reviewing space 3F for her design studio.', next: 'Confirm parking availability in B2 and share the 3F floor plan.', req: { area: '900 sq.ft', purpose: 'Design Studio', location: 'Coimbatore', floor: '3rd floor', parking: '2 Slots Required', moveIn: 'Within 6 weeks', budget: '₹60K – ₹75K / month' }, qa: [['Do you still need the parking slot?', 'Yes, two slots near the lift.'], ['Did the space details help?', 'Reviewing them now — will revert.']] },
      messages: [
        { day: 'Today' },
        { dir: 'in',  text: 'Hi, following up on the parking slot request.', time: '2:10 PM' },
        { dir: 'out', text: 'Sure Amelia, let me check availability and get back to you.', time: '2:15 PM', status: 'Read' },
        { dir: 'in',  text: 'Thanks, I’ll review the space details you sent and get back to you.', time: '2:40 PM' }
      ]
    },
    {
      id: 'daniel', name: 'Daniel Cho', channel: 'watsapp', phone: '+91 98123 45001', online: true,
      unread: false, timeLabel: '3h ago', daysAgo: 0, converted: false,
      preview: 'Can we schedule a viewing for t...',
      aiSuggestions: ['Space -6C'],
      profile: { company: 'Cho Analytics', designation: 'Director', email: 'daniel@choanalytics.io', intent: 69, summary: 'Daniel wants to view Space 6C this weekend. A Saturday 11 AM visit was agreed.', next: 'Send the site-visit invitation for Saturday 11 AM.', req: { area: '1,200 sq.ft', purpose: 'Analytics Office', location: 'Coimbatore', floor: '6th floor', parking: '2 Slots Required', moveIn: 'Next month', budget: '₹1L – ₹1.2L / month' }, qa: [['When would you like to visit?', 'This weekend.'], ['Does Saturday 11 AM work?', 'Yes.']] },
      messages: [
        { day: 'Today' },
        { dir: 'in',  text: 'Can we schedule a viewing for this weekend?', time: '11:02 AM' },
        { dir: 'out', text: 'Yes, Saturday 11 AM works — I’ll send you the address.', time: '11:10 AM', status: 'Read' }
      ]
    },
    {
      id: 'priyanka', name: 'Priyanka Menon', channel: 'instagram', phone: '@bloomstudio.cbe', online: true,
      unread: true, timeLabel: '1h ago', daysAgo: 0, converted: false,
      preview: 'Do you have anything with big windo...',
      aiSuggestions: ['Space -G-07'],
      profile: { company: 'Bloom Studio', designation: 'Owner', email: 'hello@bloomstudio.in', intent: 58, summary: 'Priyanka runs a photography studio and wants a ground-floor space with natural light, around 800 sq.ft.', next: 'Share photos of G-07 and a quotation.', req: { area: '800 sq.ft', purpose: 'Photo Studio', location: 'Coimbatore', floor: 'Ground floor', parking: '1 Slot Required', moveIn: 'Within 1 month', budget: '₹50K – ₹65K / month' }, qa: [['What kind of space do you need?', 'A studio with big windows and good light.'], ['How big?', 'About 800 sq.ft.']] },
      messages: [
        { day: 'Today' },
        { dir: 'in',  text: 'Hi! Saw your post. Do you have anything with big windows for a photo studio?', time: '1:05 PM' }
      ]
    },
    {
      id: 'karthik', name: 'Karthik Raja', channel: 'watsapp', phone: '+91 97890 22314', online: false,
      unread: false, timeLabel: '5h ago', daysAgo: 0, converted: false,
      preview: 'We need 24x7 access and a server r...',
      aiSuggestions: ['Space -305'],
      profile: { company: 'Nexa Robotics', designation: 'CTO', email: 'karthik@nexarobotics.in', intent: 74, summary: 'Nexa Robotics needs a 2,500 sq.ft engineering floor with 24x7 access and a small server room.', next: 'Check if Unit 305 can host a server room and send a quotation.', req: { area: '2,500 sq.ft', purpose: 'Engineering Office', location: 'Coimbatore', floor: '3rd floor or above', parking: '8 Slots Required', moveIn: 'Next quarter', budget: '₹2.2L – ₹2.6L / month' }, qa: [['What area do you need?', 'Around 2,500 sq.ft.'], ['Any special needs?', '24x7 access and a server room.']] },
      messages: [
        { day: 'Today' },
        { dir: 'in',  text: 'Hi, we are expanding our robotics team — need about 2,500 sq.ft.', time: '9:10 AM' },
        { dir: 'out', text: 'Hi Karthik! Do you have any special requirements?', time: '9:14 AM', status: 'Read' },
        { dir: 'in',  text: 'We need 24x7 access and a server room.', time: '9:20 AM' }
      ]
    },
    {
      id: 'neha', name: 'Neha Gupta', channel: 'watsapp', phone: '+91 99001 76543', online: false,
      unread: true, timeLabel: '8h ago', daysAgo: 0, converted: false,
      preview: 'Is the rent negotiable for a 5 yea...',
      aiSuggestions: ['Space -B-404'],
      profile: { company: 'Finlytics', designation: 'Admin Manager', email: 'neha.g@finlytics.in', intent: 66, summary: 'Neha is comparing B-404 and asked if rent is negotiable on a 5-year lease.', next: 'Offer a 5-year rate with a 3% discount.', req: { area: '2,000 sq.ft', purpose: 'Finance Office', location: 'Coimbatore', floor: '4th floor', parking: '6 Slots Required', moveIn: 'Within 2 months', budget: '₹1.9L – ₹2.1L / month' }, qa: [['Which unit are you considering?', 'B-404.'], ['What lease term?', '5 years, if the rent is negotiable.']] },
      messages: [
        { day: 'Today' },
        { dir: 'in',  text: 'Hi, we liked B-404. Is the rent negotiable for a 5 year lease?', time: '6:48 AM' }
      ]
    },
    {
      id: 'maya', name: 'Maya Patel', channel: 'watsapp', phone: '+91 99887 66550', online: false,
      unread: false, timeLabel: '4d ago', daysAgo: 4, converted: false,
      preview: 'The parking allocation looks good.',
      aiSuggestions: [],
      profile: { company: 'Patel Exports', designation: 'Partner', email: 'maya@patelexports.com', intent: 83, summary: 'Maya approved the parking allocation and is ready for the agreement.', next: 'Send the agreement for signature.', req: { area: '—', purpose: 'Parking', location: 'Coimbatore', floor: 'Basement B1', parking: '3 Slots Required', moveIn: 'Immediately', budget: '₹6K – ₹8K / month' }, qa: [['Is the parking allocation okay?', 'Yes, it looks good.']] },
      messages: [
        { day: '21 Sep' },
        { dir: 'in',  text: 'The parking allocation looks good.', time: '9:00 AM' },
        { dir: 'out', text: 'Great, I’ll get the agreement ready for signature.', time: '9:20 AM', status: 'Read' }
      ]
    },
    {
      id: 'rohan', name: 'Rohan Verma', channel: 'email', phone: 'rohan.verma@example.com', online: false,
      unread: false, timeLabel: '4d ago', daysAgo: 4, converted: false,
      preview: 'Please share the updated quotation...',
      aiSuggestions: ['Space -9A'],
      profile: { company: 'Verma & Associates', designation: 'Principal', email: 'rohan.verma@example.com', intent: 61, summary: 'Rohan asked for an updated quotation for 2,000 sq.ft along with the amenities list.', next: 'Confirm he received the quotation and amenities list.', req: { area: '2,000 sq.ft', purpose: 'Law Office', location: 'Coimbatore', floor: 'Any', parking: '4 Slots Required', moveIn: 'Within 3 months', budget: '₹1.8L – ₹2L / month' }, qa: [['What area do you need?', '2,000 sq.ft.'], ['Anything else?', 'The amenities list.']] },
      messages: [
        { day: '21 Sep' },
        { dir: 'in',  text: 'Please share the updated quotation for 2,000 sqft.', time: '4:30 PM' },
        { dir: 'out', text: 'Sending it over now, along with the amenities list.', time: '5:05 PM', status: 'Read' },
        { dir: 'out', type: 'doc', doc: doc('Space-9A', 2000, '9th Floor', 190000), time: '5:06 PM', status: 'Read' }
      ]
    },
    {
      id: 'fatima', name: 'Fatima Sheikh', channel: 'watsapp', phone: '+91 90034 55120', online: true,
      unread: false, timeLabel: '1d ago', daysAgo: 1, converted: false,
      preview: 'Can the café have outdoor seating?',
      aiSuggestions: ['Space -G-02'],
      profile: { company: 'Urban Brew Café', designation: 'Founder', email: 'fatima@urbanbrew.in', intent: 70, summary: 'Fatima wants a 700 sq.ft ground-floor unit for a café and asked about outdoor seating.', next: 'Check outdoor seating rules for G-02 and reply.', req: { area: '700 sq.ft', purpose: 'Café', location: 'Coimbatore', floor: 'Ground floor', parking: '2 Slots Required', moveIn: 'Within 6 weeks', budget: '₹55K – ₹70K / month' }, qa: [['What will the space be used for?', 'A café.'], ['Any must-haves?', 'Outdoor seating.']] },
      messages: [
        { day: 'Yesterday' },
        { dir: 'in',  text: 'Hi, I’m opening a café. Can the café have outdoor seating?', time: '5:32 PM' }
      ]
    },
    {
      id: 'vikram', name: 'Vikram Iyer', channel: 'email', phone: 'vikram@vertexlegal.in', online: false,
      unread: false, timeLabel: '2d ago', daysAgo: 2, converted: false,
      preview: 'Attaching our requirement brief fo...',
      aiSuggestions: [],
      profile: { company: 'Vertex Legal', designation: 'Managing Partner', email: 'vikram@vertexlegal.in', intent: 55, summary: 'Vertex Legal shared a requirement brief for a 1,800 sq.ft office with 6 cabins.', next: 'Reply with two matching options.', req: { area: '1,800 sq.ft', purpose: 'Law Firm', location: 'Coimbatore', floor: 'Any', parking: '4 Slots Required', moveIn: 'Next quarter', budget: '₹1.5L – ₹1.8L / month' }, qa: [['What layout do you need?', '6 cabins and a conference room.']] },
      messages: [
        { day: '23 Sep' },
        { dir: 'in',  text: 'Attaching our requirement brief for your review — 1,800 sq.ft, 6 cabins and a conference room.', time: '12:40 PM' }
      ]
    },
    {
      id: 'arjun', name: 'Arjun Reddy', channel: 'watsapp', phone: '+91 98402 11876', online: false,
      unread: false, timeLabel: '3d ago', daysAgo: 3, converted: false,
      preview: 'Plug and play works for us. Send d...',
      aiSuggestions: ['Space -203'],
      profile: { company: 'CodeNest Labs', designation: 'Co-founder', email: 'arjun@codenest.dev', intent: 76, summary: 'CodeNest Labs wants a plug-and-play office for 25 people and asked for details.', next: 'Send the plug-and-play package for Unit 203.', req: { area: '1,200 sq.ft', purpose: 'Software Office', location: 'Coimbatore', floor: '2nd floor', parking: '3 Slots Required', moveIn: 'Within 1 month', budget: '₹90K – ₹1.1L / month' }, qa: [['How many people?', '25.'], ['Furnished or bare shell?', 'Plug and play works for us.']] },
      messages: [
        { day: '22 Sep' },
        { dir: 'out', text: 'Hi Arjun, would a plug-and-play setup for 25 people work?', time: '3:00 PM', status: 'Read' },
        { dir: 'in',  text: 'Plug and play works for us. Send details please.', time: '3:18 PM' }
      ]
    },
    {
      id: 'lakshmi', name: 'Lakshmi Narayan', channel: 'email', phone: 'lakshmi@greenfieldpharma.com', online: false,
      unread: false, timeLabel: '6d ago', daysAgo: 6, converted: false,
      preview: 'We will revisit this next quarter.',
      aiSuggestions: [],
      profile: { company: 'Greenfield Pharma', designation: 'Facilities Head', email: 'lakshmi@greenfieldpharma.com', intent: 32, summary: 'Greenfield Pharma paused their search and will revisit next quarter.', next: 'Set a reminder to follow up in December.', req: { area: '3,000 sq.ft', purpose: 'Regional Office', location: 'Coimbatore', floor: 'Any', parking: '10 Slots Required', moveIn: 'Next quarter', budget: '₹2.8L – ₹3.2L / month' }, qa: [['Are you still looking?', 'We will revisit this next quarter.']] },
      messages: [
        { day: '19 Sep' },
        { dir: 'in',  text: 'We will revisit this next quarter.', time: '10:05 AM' }
      ]
    },
    {
      id: 'george', name: 'George Mathew', channel: 'watsapp', phone: '+91 94470 32218', online: false,
      unread: false, timeLabel: '12d ago', daysAgo: 12, converted: false,
      preview: 'Need 6 parking slots for our vans.',
      aiSuggestions: ['Parking -B2'],
      profile: { company: 'Mathew & Sons Logistics', designation: 'Fleet Manager', email: 'george@mathewlogistics.in', intent: 60, summary: 'George needs 6 basement parking slots for delivery vans.', next: 'Quote 6 slots in basement B2.', req: { area: '—', purpose: 'Fleet parking', location: 'Coimbatore', floor: 'Basement B2', parking: '6 Slots Required', moveIn: 'Immediately', budget: '₹10K – ₹12K / month' }, qa: [['How many slots?', '6, for delivery vans.']] },
      messages: [
        { day: '13 Sep' },
        { dir: 'in',  text: 'Need 6 parking slots for our vans.', time: '8:45 AM' }
      ]
    }
  ];

  let activeId = null;
  let channelFilter = null;
  let dateFilter = 'all';
  let searchTerm = '';
  const typingTimers = {};

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, style) => `<svg class="icon"${style ? ` style="${style}"` : ''}><use href="#${id}"></use></svg>`;
  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const active = () => conversations.find((x) => x.id === activeId);
  const nowTime = () => new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase();

  function initials(name) {
    return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  }
  function avatarTone(id) {
    let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997;
    return 'cx-av--' + ((h % 6) + 1);
  }

  function unreadCount() {
    return conversations.filter(c => c.unread).length;
  }

  function updateBadges() {
    const count = unreadCount();
    const newQueriesEl = $('[data-stat="new-queries"]');
    if (newQueriesEl) newQueriesEl.textContent = count + 4; // 4 background queries from other channels
    const dot = $('[data-channel-btn="watsapp"] .channel-icon-btn__dot');
    const watsappUnread = conversations.some(c => c.channel === 'watsapp' && c.unread);
    if (dot) dot.style.display = watsappUnread ? 'block' : 'none';

    const banner = $('#caught-up-banner');
    if (banner) banner.style.display = count === 0 ? 'block' : 'none';
  }

  function passesFilters(c) {
    if (channelFilter && c.channel !== channelFilter) return false;
    if (dateFilter === 'today' && c.daysAgo > 0) return false;
    if (dateFilter === '7' && c.daysAgo > 7) return false;
    if (dateFilter === '30' && c.daysAgo > 30) return false;
    if (searchTerm) {
      const hay = (c.name + ' ' + c.preview + ' ' + (c.profile ? c.profile.company : '')).toLowerCase();
      if (!hay.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  }

  /* ---------------------------------------------------------------- inbox */
  function renderList() {
    const list = $('#inbox-list');
    const visible = conversations.filter(passesFilters);
    const countEl = $('#cx-inbox-count');
    if (countEl) countEl.textContent = `${visible.length} chat${visible.length === 1 ? '' : 's'}`;
    const titleEl = $('#cx-inbox-title');
    if (titleEl) titleEl.textContent = channelFilter ? `${CHANNEL_TITLE[channelFilter]} Inbox` : 'All Inbox';
    const allCount = $('#cx-all-count');
    if (allCount) allCount.textContent = conversations.length;

    if (!visible.length) {
      list.innerHTML = `
        <div style="padding:32px 20px; text-align:center;">
          <p style="font-family:var(--font-ui); font-size:13px; color:var(--color-text-faint); margin:0 0 10px;">${conversations.length ? 'No conversations match your filters.' : 'No conversations left in your inbox.'}</p>
          ${conversations.length ? '<button type="button" class="btn" id="reset-filters-btn">Clear filters</button>' : ''}
        </div>`;
      const resetBtn = $('#reset-filters-btn');
      if (resetBtn) resetBtn.addEventListener('click', resetFilters);
      return;
    }

    list.innerHTML = visible.map((c) => `
      <div class="inbox-row ${c.id === activeId ? 'is-active' : ''} ${c.unread ? 'is-unread' : ''}" data-conv-id="${c.id}" role="button" tabindex="0" aria-label="${esc(c.name)}${c.unread ? ', unread' : ''}">
        <span class="cx-avatar-wrap"><span class="inbox-row__avatar ${avatarTone(c.id)}">${initials(c.name)}</span>${c.online ? '<span class="cx-online" title="Online"></span>' : ''}</span>
        <span class="inbox-row__body">
          <span class="inbox-row__top">
            <span class="inbox-row__name">${esc(c.name)}${c.muted ? `<svg class="icon cx-muted-ico" aria-label="Muted"><use href="#i-bell-off"></use></svg>` : ''}</span>
            <span class="inbox-row__time">${esc(c.timeLabel)}</span>
          </span>
          <span class="inbox-row__preview-row">
            <span class="inbox-row__channel">${CHANNEL_LABEL[c.channel]}</span>
            <span class="inbox-row__preview${c.typing ? ' cx-typing-preview' : ''}">${c.typing ? 'typing…' : esc(c.preview)}</span>
          </span>
        </span>
        ${c.unread ? '<span class="unread-dot"></span>' : ''}
      </div>
    `).join('');
  }

  function resetFilters() {
    channelFilter = null; dateFilter = 'all'; searchTerm = '';
    $('#inbox-search-input').value = '';
    $('#inbox-date').value = 'all';
    $$('.channel-icon-btn').forEach(b => b.classList.toggle('is-active', b.dataset.channelBtn === 'all'));
    renderList();
  }

  /* --------------------------------------------------------------- thread */
  function ticks(status) {
    if (!status) return '';
    if (status === 'Sending') return icon('i-clock', 'width:12px;height:12px;vertical-align:-2px;');
    if (status === 'Sent') return `<span class="cx-ticks">${icon('i-check')}</span>`;
    const read = status === 'Read' || status === 'Opened';
    return `<span class="cx-ticks${read ? ' cx-ticks--read' : ''}">${icon('i-check-double')}</span>`;
  }

  function docHtml(m, idx) {
    const d = m.doc;
    return `<div class="cx-doc-row">
      <button type="button" class="cx-doc" data-doc="${idx}" aria-label="Open ${esc(d.name)}">
        <div class="cx-doc__preview"><div class="cx-doc__sheet"><i></i><i></i><i></i><i></i></div></div>
        ${m.uploading != null ? `<div class="cx-upload"><i style="width:${m.uploading}%"></i></div>` : ''}
        <div class="cx-doc__body"><span class="cx-doc__pdf">PDF</span><span><span class="cx-doc__name">${esc(d.name)}</span><span class="cx-doc__meta">${d.pages} pages · PDF · ${esc(d.size)}</span></span></div>
        <div class="cx-doc__foot"><span>Open</span><span>Save as…</span></div>
      </button>
      <button type="button" class="cx-share" data-share-doc="${idx}" aria-label="Share ${esc(d.name)}">${icon('i-share')}</button>
    </div>`;
  }

  function inviteHtml(m) {
    const v = m.invite;
    return `<div class="cx-invite">
      <div class="cx-invite__top">${icon('i-calendar')}<span><b>${esc(v.type)} invitation</b><span>FACILIO · Tech Park Tower</span></span></div>
      <div class="cx-invite__body">
        <div>${icon('i-calendar')} ${esc(v.date)}</div>
        <div>${icon('i-clock')} ${esc(v.time)}</div>
        <div>${icon('i-map-pin')} Tower A lobby, Coimbatore</div>
        ${v.note ? `<div style="color:var(--color-text-soft);">${esc(v.note)}</div>` : ''}
      </div>
      <div class="cx-invite__foot"><span>Accept</span><span>Reschedule</span></div>
    </div>`;
  }

  function renderThread(c, opts) {
    opts = opts || {};
    const thread = $('#chat-thread');
    thread.innerHTML = c.messages.map((m, i) => {
      if (m.day) return `<div class="cx-day">${esc(m.day)}</div>`;
      const body = m.type === 'doc' ? docHtml(m, i) : m.type === 'invite' ? inviteHtml(m) : `<div class="bubble">${esc(m.text)}</div>`;
      return `<div class="bubble-group ${m.dir}${m.fresh ? ' cx-new' : ''}" data-msg="${i}">
        ${body}
        <div class="bubble-meta"><span>${m.dir === 'out' && m.status ? esc(m.status === 'Opened' ? 'Read' : m.status) + ' · ' : ''}${esc(m.time)}</span>${m.dir === 'out' ? ticks(m.status) : ''}</div>
      </div>`;
    }).join('') + (c.typing ? '<div class="cx-typing" aria-label="typing"><i></i><i></i><i></i></div>' : '');
    c.messages.forEach((m) => { delete m.fresh; });
    if (!opts.keepScroll) { thread.scrollTop = thread.scrollHeight; jumpSeen(); }
    else if (typeof jumpCheck === 'function') jumpCheck(true);
    if (search.open) applySearch(false);

    const suggestRow = $('#ai-suggest-row');
    if (c.aiSuggestions.length) {
      suggestRow.style.display = 'flex';
      suggestRow.innerHTML = `<span class="ai-suggest-label">✦ AI Suggest</span>` +
        c.aiSuggestions.map(s => `<button type="button" class="ai-chip" data-chip="${esc(s)}">${esc(s)}</button>`).join('');
    } else {
      suggestRow.style.display = 'none';
      suggestRow.innerHTML = '';
    }
  }

  function renderChatHeader(c) {
    $('#chat-header').style.display = 'flex';
    $('#composer').style.display = 'block';
    $('#ai-suggest-row').style.display = c.aiSuggestions.length ? 'flex' : 'none';
    $('#chat-contact-name').innerHTML = esc(c.name) + (c.muted ? `<span class="cx-muted-badge">${icon('i-bell-off')} Muted</span>` : '');
    $('#chat-contact-meta').textContent = `${c.phone} · ${CHANNEL_LABEL[c.channel]}${c.typing ? ' · typing…' : c.online ? ' · online' : ''}`;
    const av = $('#chat-avatar');
    av.textContent = initials(c.name);
    av.className = 'inbox-row__avatar ' + avatarTone(c.id);
    $('#cx-mute-label').textContent = c.muted ? 'Unmute' : 'Mute';

    const convertBtn = $('#convert-btn');
    convertBtn.disabled = c.converted;
    convertBtn.classList.toggle('is-done', c.converted);
    convertBtn.innerHTML = c.converted
      ? '<svg class="icon" style="width:14px;height:14px;"><use href="#i-check"></use></svg> Converted'
      : '<svg class="icon" style="width:14px;height:14px;"><use href="#i-check"></use></svg> Convert';

    const wtab = $('#composer-tab-watsapp');
    const etab = $('#composer-tab-email');
    const isEmail = c.channel === 'email';
    wtab.classList.toggle('is-active', !isEmail);
    etab.classList.toggle('is-active', isEmail);
  }

  function selectConversation(id) {
    const c = conversations.find(x => x.id === id);
    if (!c) return;
    activeId = id;
    if (c.unread) { c.unread = false; updateBadges(); }
    closeSearch();
    closeCreate();
    renderList();
    $('#chat-empty').style.display = 'none';
    renderChatHeader(c);
    renderThread(c);
  }

  function showEmpty() {
    activeId = null;
    $('#chat-empty').style.display = '';
    $('#chat-header').style.display = 'none';
    $('#composer').style.display = 'none';
    $('#ai-suggest-row').style.display = 'none';
    $('#chat-thread').innerHTML = '';
    closeSearch();
  }

  /* Adds an outgoing message, animates its ticks (Sent → Delivered → Read)
     and, on WhatsApp/Instagram, has the customer "type" and reply. */
  function pushOutgoing(c, msg, opts) {
    opts = opts || {};
    msg.dir = 'out'; msg.time = nowTime(); msg.status = msg.status || 'Sent'; msg.fresh = true;
    c.messages.push(msg);
    c.preview = msg.type === 'doc' ? '📄 ' + msg.doc.name : msg.type === 'invite' ? '📅 ' + msg.invite.type + ' invitation' : msg.text;
    c.timeLabel = 'Just now'; c.daysAgo = 0;
    // move the thread to the top of the inbox, like a real messenger
    conversations = [c].concat(conversations.filter((x) => x !== c));
    if (c.id === activeId) renderThread(c);
    renderList();
    const step = (status, delay) => setTimeout(() => {
      msg.status = status;
      if (c.id === activeId) renderThread(c, { keepScroll: true });
    }, delay);
    step('Delivered', 900);
    if (c.channel !== 'email') step('Read', 2000);
    if (c.channel !== 'email' && opts.reply !== false) scheduleReply(c, opts.reply);
  }

  function scheduleReply(c, text) {
    clearTimeout(typingTimers[c.id]);
    typingTimers[c.id] = setTimeout(() => {
      c.typing = true; c.online = true;
      if (c.id === activeId) { renderThread(c); renderChatHeader(c); }
      renderList();
      typingTimers[c.id] = setTimeout(() => {
        c.typing = false;
        const reply = text || GENERIC_REPLIES[(c.messages.length + c.name.length) % GENERIC_REPLIES.length];
        c.messages.push({ dir: 'in', text: reply, time: nowTime(), fresh: true });
        c.preview = reply; c.timeLabel = 'Just now';
        if (c.id === activeId) { renderThread(c); renderChatHeader(c); }
        else { c.unread = true; updateBadges(); }
        renderList();
        if (c.id !== activeId && !c.muted) Facilio.toast.info(`New message · ${c.name}`, reply);
      }, 1800);
    }, 1400);
  }

  function sendMessage() {
    const c = active();
    if (!c) return;
    const box = $('#composer-input');
    const text = box.value.trim();
    if (!text) {
      Facilio.toast.warning('Nothing to send', 'Type a reply before sending.');
      return;
    }
    box.value = '';
    pushOutgoing(c, { text });
  }

  function syncMarkBtn(c) {
    const btn = $('#cx-action-mark');
    if (!btn || !c) return;
    btn.disabled = !!c.converted;
    btn.querySelector('span').textContent = c.converted ? 'Marked as lead' : 'Mark as lead';
  }

  function convertLead() {
    const c = active();
    if (!c || c.converted) return;
    c.converted = true;
    renderChatHeader(c);
    syncMarkBtn(c);
    Facilio.toast.success(`${c.name} moved to Leads`, `${c.name} (${c.profile.company}) is now a lead in the Sales Pipeline.`);
  }

  /* ------------------------------------------------ in-chat search (kebab) */
  const search = { open: false, hits: [], idx: 0 };
  function openSearch() {
    search.open = true;
    $('#cx-chat-search').classList.add('is-open');
    const input = $('#cx-chat-search-input');
    input.value = '';
    $('#cx-chat-search-count').textContent = '';
    input.focus();
  }
  function closeSearch() {
    if (!search.open) return;
    search.open = false; search.hits = [];
    $('#cx-chat-search').classList.remove('is-open');
    const c = active();
    if (c) renderThread(c, { keepScroll: true });
  }
  function applySearch(scroll) {
    const q = $('#cx-chat-search-input').value.trim().toLowerCase();
    $$('#chat-thread mark.cx-hit').forEach((m) => m.replaceWith(document.createTextNode(m.textContent)));
    $$('#chat-thread .bubble, #chat-thread .cx-doc__name').forEach((el) => el.normalize());
    search.hits = [];
    if (q) {
      $$('#chat-thread .bubble, #chat-thread .cx-doc__name').forEach((el) => {
        const text = el.textContent;
        const lower = text.toLowerCase();
        if (!lower.includes(q)) return;
        let html = ''; let i = 0; let at;
        while ((at = lower.indexOf(q, i)) !== -1) {
          html += esc(text.slice(i, at)) + `<mark class="cx-hit">${esc(text.slice(at, at + q.length))}</mark>`;
          i = at + q.length;
        }
        el.innerHTML = html + esc(text.slice(i));
      });
      search.hits = $$('#chat-thread mark.cx-hit');
    }
    if (search.idx >= search.hits.length) search.idx = Math.max(0, search.hits.length - 1);
    const count = $('#cx-chat-search-count');
    count.textContent = !q ? '' : search.hits.length ? `${search.idx + 1} of ${search.hits.length}` : 'No matches';
    search.hits.forEach((h, i) => h.classList.toggle('is-current', i === search.idx));
    if (scroll && search.hits[search.idx]) search.hits[search.idx].scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function stepSearch(delta) {
    if (!search.hits.length) return;
    search.idx = (search.idx + delta + search.hits.length) % search.hits.length;
    applySearch(true);
  }

  /* ---------------------------------------------------- import chat (AI) */
  let importRun = 0;
  function openImportChat() {
    const c = active();
    if (!c) return;
    const run = ++importRun;
    const msgs = c.messages.filter((m) => !m.day);
    const docs = msgs.filter((m) => m.type === 'doc');
    const steps = [
      `Importing ${msgs.length} messages from ${CHANNEL_LABEL[c.channel]}`,
      'Finding customer questions and your replies',
      'Extracting space requirements',
      docs.length ? `Linking ${docs.length} quotation${docs.length === 1 ? '' : 's'}` : 'Checking shared documents',
      'Preparing questions to import'
    ];
    $('#cx-import-title').textContent = `Import chat · ${c.name}`;
    $('#cx-import-sub').textContent = 'Finding the customer’s questions and replies in this conversation.';
    $('#cx-import-progress').hidden = false;
    $('#cx-import-summary').hidden = true;
    $('#cx-import-foot').hidden = true;
    $('#cx-import-steps').innerHTML = steps.map((s, i) => `<li class="cx-step" data-istep="${i}"><span class="cx-step__dot">${icon('i-check')}</span>${esc(s)}</li>`).join('');
    const setPct = (p) => { $('#cx-import-fill').style.width = p + '%'; $('#cx-import-pct').textContent = p + '%'; $('#cx-import-bar').setAttribute('aria-valuenow', p); };
    setPct(0);
    $('#cx-import-label').textContent = 'Reading messages…';
    Facilio.modal.open('cx-import-modal');

    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    (function next() {
      if (run !== importRun) return;
      if (i > 0) $(`[data-istep="${i - 1}"]`).classList.replace('is-running', 'is-done');
      if (i === steps.length) {
        setPct(100);
        $('#cx-import-label').textContent = 'Questions ready';
        setTimeout(() => { if (run === importRun) showSummary(c, msgs); }, reduce ? 100 : 450);
        return;
      }
      $(`[data-istep="${i}"]`).classList.add('is-running');
      setPct(Math.round(((i + 0.5) / steps.length) * 100));
      i += 1;
      setTimeout(next, reduce ? 200 : 600);
    })();
  }

  /* Import chat result: the customer's questions & replies, line by line.
     "Import" brings all of them into the Lead overview. */
  function showSummary(c, msgs) {
    const p = c.profile;
    $('#cx-import-progress').hidden = true;
    $('#cx-import-sub').textContent = `${p.qa.length} question${p.qa.length === 1 ? '' : 's'} found in ${msgs.length} messages · ${p.company}`;
    $('#cx-import-summary').hidden = false;
    $('#cx-import-summary').innerHTML = p.qa.length
      ? `<ol class="cx-qa-lines">${p.qa.map(([q, a], i) => `<li style="animation-delay:${i * 60}ms"><span class="cx-qa-lines__n">${i + 1}</span><div><b>${esc(q)}</b><p>${esc(a)}</p></div></li>`).join('')}</ol>`
      : '<div class="cx-qa-empty">No customer questions were found in this chat yet.</div>';
    $('#cx-import-foot').hidden = false;
    $('#cx-go-lead').focus();
  }

  /* "Action" (next to Convert): summary, requirements and next actions. */
  function openAction() {
    const c = active();
    if (!c) return;
    const p = c.profile;
    const r = p.req;
    const reqRows = [['Area', r.area], ['Purpose', r.purpose], ['Location', r.location], ['Floor', r.floor], ['Parking', r.parking], ['Move-in', r.moveIn], ['Budget', r.budget]]
      .filter(([, v]) => v && v !== '—');
    $('#cx-action-title').textContent = `Action · ${c.name}`;
    $('#cx-action-sub').textContent = `AI summary of your ${CHANNEL_LABEL[c.channel]} conversation`;
    $('#cx-action-body').innerHTML = `
      <div class="cx-sum-title">
        <div><b>${esc(c.name)}</b><span>${esc(p.company)}</span></div>
        <div class="cx-intent"><strong>${p.intent}%</strong><small>Buying intent</small></div>
      </div>
      <section class="cx-sum-block"><h4>${icon('i-sparkle')} Summary</h4><p>${esc(p.summary)}</p></section>
      ${reqRows.length ? `<section class="cx-sum-block"><h4>${icon('i-sparkle')} Requirements</h4>
        <dl class="cx-req">${reqRows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
      <section class="cx-sum-block"><h4>${icon('i-sparkle')} Actions</h4>
        <div class="cx-next">${icon('i-arrow-right')}<span><b>Next step:</b> ${esc(p.next)}</span></div>
        <div class="cx-actions">
          <button type="button" class="cx-action" data-sum-action="quotation">${icon('i-file-text')} Create quotation</button>
          <button type="button" class="cx-action" data-sum-action="invitation">${icon('i-calendar')} Send invitation</button>
          <button type="button" class="cx-action" data-sum-action="space">${icon('i-spaces')} Create space</button>
        </div></section>`;
    syncMarkBtn(c);
    Facilio.modal.open('cx-action-modal');
  }

  /* "Go to leads": Arun Kumar already has a lead record; every other chat
     becomes a lead built from its summary (session only) so the same
     Lead overview screen can open it. */
  function goToLead(fromImport) {
    const c = active();
    if (!c) return;
    const picked = active() ? active().profile.qa : [];
    let id = c.leadId;
    if (id) {
      // Seeded lead (Arun Kumar): the Business Hub Lead overview shows the picked questions.
      try {
        const store = JSON.parse(window.sessionStorage.getItem('facilio.importedQuestions.v1') || '{}');
        store['hub:' + id] = picked;
        window.sessionStorage.setItem('facilio.importedQuestions.v1', JSON.stringify(store));
      } catch (e) { /* storage blocked — the lead keeps its own questions */ }
    }
    if (!id) {
      const p = c.profile;
      const docs = c.messages.filter((m) => m.type === 'doc');
      id = 'chat-' + c.id;
      const lead = {
        id, chatId: c.id, leadId: 'LD-2026-0' + (200 + conversations.indexOf(c) + 1),
        company: p.company, contact: c.name, designation: p.designation,
        phone: c.channel === 'watsapp' ? c.phone : '—', email: p.email,
        source: CHANNEL_LABEL[c.channel] + ' chat', owner: 'Priya', added: '25 Sep 2026', lastContacted: '25 Sep 2026',
        requirement: (p.req.area !== '—' ? p.req.area + ' ' : '') + p.req.purpose, stage: 'Requirement Received', value: p.req.budget, lastActivity: 'Just now',
        archivedOn: '2026-09-25', archivedBy: '—', reason: '—', status: 'Waiting for Confirmation',
        req: p.req,
        spaces: docs.map((m) => ({ code: m.doc.space, size: m.doc.area ? m.doc.area.toLocaleString('en-IN') + ' sq.ft' : 'Parking', floor: m.doc.floor, proposedOn: '21 Sep 2026', price: inr(m.doc.rent) + '/month' })),
        ai: { title: `Imported from ${CHANNEL_LABEL[c.channel]} — ${p.intent}% buying intent`, text: p.summary + ' Next step: ' + p.next },
        questions: picked,
        counts: { chat: c.messages.filter((m) => !m.day).length, quotations: docs.length, notes: 1, docs: docs.length }
      };
      try {
        const store = JSON.parse(window.sessionStorage.getItem('facilio.importedLeads.v1') || '{}');
        store[id] = lead;
        window.sessionStorage.setItem('facilio.importedLeads.v1', JSON.stringify(store));
      } catch (e) {
        Facilio.toast.error('Couldn’t open the lead', 'This browser blocked session storage, so the imported lead can’t be passed to the Lead overview.');
        return;
      }
    }
    location.href = `business-hub-lead.html?lead=${encodeURIComponent(id)}${fromImport === true ? '&imported=' + picked.length : ''}`;
  }

  /* ----------------------------------------------------------- import media */
  function mediaFor(c) {
    const docs = c.messages.filter((m) => m.type === 'doc').map((m) => ({ name: m.doc.name, kind: 'pdf', meta: `${m.doc.pages} pages · ${m.doc.size}` }));
    return docs.concat((c.media || []).map((m) => ({ ...m, meta: 'Image · JPG' })));
  }
  function openImportMedia() {
    const c = active();
    if (!c) return;
    const items = mediaFor(c);
    $('#cx-media-sub').textContent = `Files shared with ${c.name} — pick what to save to the lead’s documents.`;
    $('#cx-media-grid').innerHTML = items.length ? items.map((m, i) => `
      <label class="cx-media is-picked">
        <input type="checkbox" checked data-media="${i}" aria-label="${esc(m.name)}" />
        <div class="cx-media__thumb" style="background:${m.kind === 'pdf' ? '#e5322d' : m.color || '#334155'};">${icon(m.kind === 'pdf' ? 'i-file-text' : 'i-image')}</div>
        <div class="cx-media__cap">${esc(m.name)}<span>${esc(m.meta)}</span></div>
      </label>`).join('')
      : '<p style="grid-column:1/-1;text-align:center;font-family:var(--font-ui);font-size:13px;color:var(--color-text-faint);padding:24px 0;">No photos or files have been shared in this chat yet.</p>';
    syncMedia();
    Facilio.modal.open('cx-media-modal');
  }
  function syncMedia() {
    const boxes = $$('#cx-media-grid input');
    boxes.forEach((b) => b.closest('.cx-media').classList.toggle('is-picked', b.checked));
    const n = boxes.filter((b) => b.checked).length;
    $('#cx-media-note').textContent = `${n} of ${boxes.length} selected`;
    $('#cx-media-import').disabled = n === 0;
  }

  /* ------------------------------------------------------- PDF share + view */
  let shareIdx = null;
  let shareOpenedAt = 0;
  function openShare(btn, idx) {
    shareIdx = idx;
    shareOpenedAt = Date.now();
    const menu = $('#cx-share-menu');
    menu.classList.add('is-open');
    const r = btn.getBoundingClientRect();
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - w + r.width)) + 'px';
    menu.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + 'px';
    const first = menu.querySelector('button'); if (first) first.focus();
  }
  function closeShare() { $('#cx-share-menu').classList.remove('is-open'); }

  function openDoc(idx) {
    const c = active();
    const m = c && c.messages[idx];
    if (!m || m.type !== 'doc') return;
    shareIdx = idx;
    const d = m.doc;
    const maint = d.area * 4;
    const gst = (d.rent + maint) * 0.18;
    $('#cx-doc-title').textContent = d.name;
    $('#cx-doc-sub').textContent = `${d.pages} pages · PDF · ${d.size} · sent ${m.time}`;
    $('#cx-doc-body').innerHTML = `<div class="cx-qdoc">
      <div class="cx-qdoc__head"><div><b>Quotation</b><div style="margin-top:4px;color:var(--color-text-soft);">Tech Park Tower · Coimbatore</div></div>
        <div style="text-align:right;"><div>For <b style="font-size:13px;color:var(--color-text-strong);">${esc(c.profile.company)}</b></div><div style="color:var(--color-text-soft);">Attn: ${esc(c.name)}</div></div></div>
      <table>
        <thead><tr><th>Item</th><th>Details</th><th>Monthly</th></tr></thead>
        <tbody>
          <tr><td>${esc(d.space.replace('-', ' '))}</td><td>${d.area ? d.area.toLocaleString('en-IN') + ' sq.ft · ' : ''}${esc(d.floor)}</td><td>${inr(d.rent)}</td></tr>
          <tr><td>Maintenance</td><td>${d.area ? '₹4 / sq.ft' : 'Flat'}</td><td>${inr(maint)}</td></tr>
          <tr><td>GST</td><td>18%</td><td>${inr(gst)}</td></tr>
        </tbody>
        <tfoot><tr><td colspan="2">Total per month</td><td>${inr(d.rent + maint + gst)}</td></tr></tfoot>
      </table>
      <div style="color:var(--color-text-soft);">Lease term: ${esc(d.term)} · Security deposit: 6 months’ rent · Valid for 15 days</div>
    </div>`;
    Facilio.modal.open('cx-doc-modal');
  }

  function doShare(action) {
    const c = active();
    const m = c && c.messages[shareIdx];
    closeShare();
    if (!m) return;
    const name = m.doc.name;
    if (action === 'forward') Facilio.toast.success('Quotation forwarded', `${name} was forwarded on WhatsApp.`);
    if (action === 'email') Facilio.toast.success('Quotation emailed', `${name} was emailed to ${c.profile.email}.`);
    if (action === 'download') Facilio.toast.info('Download', `${name} is ready — file downloads aren’t connected in this prototype.`);
    if (action === 'copy') {
      const link = `https://facilio.app/q/${m.doc.space.toLowerCase()}`;
      try { navigator.clipboard.writeText(link).then(() => Facilio.toast.success('Link copied', link), () => Facilio.toast.info('Copy link', link)); }
      catch (e) { Facilio.toast.info('Copy link', link); }
    }
  }

  /* ------------------------------------------- composer "+" quick create */
  function openCreate() {
    $('#cx-create').classList.add('is-open');
    $('#cx-plus').setAttribute('aria-expanded', 'true');
    const first = $('#cx-create button'); if (first) first.focus();
  }
  function closeCreate() {
    const pop = $('#cx-create');
    if (!pop) return;
    pop.classList.remove('is-open');
    $('#cx-plus').setAttribute('aria-expanded', 'false');
  }

  function quoteTotal() {
    const [, , rent] = $('#cx-quote-space').value.split('|');
    return Number(rent) * 1.18;
  }
  function openQuote() {
    const c = active();
    $('#cx-quote-sub').textContent = `The PDF is sent to ${c.name} in this chat.`;
    $('#cx-quote-total').textContent = inr(quoteTotal());
    Facilio.modal.open('cx-quote-modal');
  }
  function sendQuote() {
    const c = active();
    const [space, area, rent] = $('#cx-quote-space').value.split('|');
    const opt = $('#cx-quote-space').selectedOptions[0].textContent;
    const floor = (opt.split('·')[2] || 'Basement').trim();
    const term = $('#cx-quote-term').selectedOptions[0].textContent;
    Facilio.modal.close('cx-quote-modal');
    const m = { type: 'doc', doc: { ...doc(space, Number(area), floor, Number(rent)), term }, status: 'Sending', uploading: 0 };
    pushOutgoing(c, m, { reply: 'Received the quotation, thank you! I’ll review it with my team.' });
    // upload progress inside the PDF bubble
    let p = 0;
    const timer = setInterval(() => {
      p = Math.min(100, p + 20);
      m.uploading = p;
      if (p === 100) { clearInterval(timer); delete m.uploading; m.status = 'Sent'; }
      if (c.id === activeId) renderThread(c, { keepScroll: true });
    }, 160);
    Facilio.toast.success('Quotation sent', `${m.doc.name} was sent to ${c.name}.`);
  }

  function openInvite() {
    const c = active();
    $('#cx-invite-sub').textContent = `An invite card is sent to ${c.name} in this chat.`;
    Facilio.modal.open('cx-invite-modal');
  }
  function sendInvite() {
    const c = active();
    const dateVal = $('#cx-invite-date').value;
    const timeVal = $('#cx-invite-time').value;
    if (!dateVal || !timeVal) { Facilio.toast.warning('Pick a date and time', 'Both are needed for the invitation.'); return; }
    const [y, mo, d] = dateVal.split('-');
    const date = `${new Date(+y, +mo - 1, +d).toLocaleDateString('en-GB', { weekday: 'short' })}, ${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mo - 1]} ${y}`;
    const [hh, mm] = timeVal.split(':');
    const time = `${((+hh + 11) % 12) + 1}:${mm} ${+hh >= 12 ? 'PM' : 'AM'}`;
    const type = $('#cx-invite-type').value;
    Facilio.modal.close('cx-invite-modal');
    pushOutgoing(c, { type: 'invite', invite: { type, date, time, note: $('#cx-invite-note').value.trim() } }, { reply: `Accepted ✅ See you on ${date} at ${time}.` });
    Facilio.toast.success('Invitation sent', `${type} on ${date} at ${time} was sent to ${c.name}.`);
  }

  /* ------------------------------------------------------------- wiring */

  /* ---------------------------------------------------- jump to latest */
  let jumpNew = 0;
  function jumpSeen() { jumpNew = 0; const b = $('#cx-jump-badge'); if (b) b.hidden = true; const j = $('#cx-jump'); if (j) j.hidden = true; }
  function jumpCheck(newMsg) {
    const t = $('#chat-thread'), j = $('#cx-jump');
    if (!t || !j) return;
    const away = t.scrollHeight - t.scrollTop - t.clientHeight > 120;
    if (!away) { jumpSeen(); return; }
    j.hidden = false;
    if (newMsg) { jumpNew += 1; const b = $('#cx-jump-badge'); b.textContent = jumpNew; b.hidden = false; }
  }
  function initJump() {
    const t = $('#chat-thread');
    t.addEventListener('scroll', () => jumpCheck(false), { passive: true });
    $('#cx-jump').addEventListener('click', () => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      t.scrollTo({ top: t.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
      jumpSeen();
    });
  }

  /* ---------------------------------------------------------- new mail */
  const MAIL_TEMPLATES = {
    intro: ['Office spaces at EnterProse', 'Hi {name},\n\nThank you for your interest in EnterProse. We have ready-to-move office spaces from 1,200 to 4,000 sq.ft with parking and 24×7 maintenance.\n\nWould you like a quick call this week?\n\nRegards,\nKumar · EnterProse Sales'],
    quote: ['Your quotation from EnterProse', 'Hi {name},\n\nPlease find the quotation for the space we discussed attached. It is valid for 15 days.\n\nRegards,\nKumar · EnterProse Sales'],
    visit: ['Site visit invitation', 'Hi {name},\n\nWe would love to show you the space in person. Please let us know a time that works for you this week.\n\nRegards,\nKumar · EnterProse Sales'],
    follow: ['Following up', 'Hi {name},\n\nJust following up on our last conversation — happy to answer any questions.\n\nRegards,\nKumar · EnterProse Sales']
  };
  function initMail() {
    const f = (id) => $('#' + id);
    let files = [];
    const setErr = (el, msg) => { const fld = el.closest('.cx-field'); fld.classList.toggle('is-bad', !!msg); fld.querySelector('.cx-err').textContent = msg || ''; };
    const today = () => { const d = new Date(); return d.toISOString().slice(0, 10); };
    const renderFiles = () => {
      f('cx-mail-files').innerHTML = files.map((n, i) => `<span>${esc(n)} <button type="button" data-rm="${i}" aria-label="Remove ${esc(n)}">×</button></span>`).join('');
    };
    const syncSend = () => { f('cx-mail-send').querySelector('span').textContent = f('cx-mail-schedule').checked ? 'Schedule' : 'Send'; };
    f('cx-new-btn').addEventListener('click', () => {
      f('cx-mail-form').reset(); files = []; renderFiles();
      $$('#cx-mail-form .cx-field').forEach((x) => { x.classList.remove('is-bad'); const e = x.querySelector('.cx-err'); if (e) e.textContent = ''; });
      $('.cx-err--when').textContent = '';
      f('cx-mail-when').hidden = true; f('cx-mail-date').value = today(); f('cx-mail-date').min = today(); f('cx-mail-time').value = '10:00';
      syncSend();
      Facilio.modal.open('cx-mail-modal');
      setTimeout(() => f('cx-mail-name').focus(), 60);
    });
    f('cx-mail-schedule').addEventListener('change', (e) => { f('cx-mail-when').hidden = !e.target.checked; syncSend(); });
    f('cx-mail-template').addEventListener('change', (e) => {
      const t = MAIL_TEMPLATES[e.target.value]; if (!t) return;
      const nm = f('cx-mail-name').value.trim().split(' ')[0] || 'there';
      f('cx-mail-subject').value = t[0]; f('cx-mail-body').value = t[1].replace('{name}', nm);
      setErr(f('cx-mail-subject'), ''); setErr(f('cx-mail-body'), '');
    });
    f('cx-mail-file').addEventListener('change', (e) => { files = files.concat(Array.from(e.target.files).map((x) => x.name)); e.target.value = ''; renderFiles(); });
    f('cx-mail-files').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { files.splice(Number(b.dataset.rm), 1); renderFiles(); } });
    ['cx-mail-name', 'cx-mail-to', 'cx-mail-subject', 'cx-mail-body'].forEach((id) => f(id).addEventListener('input', () => setErr(f(id), '')));

    f('cx-mail-send').addEventListener('click', () => {
      const name = f('cx-mail-name').value.trim(), to = f('cx-mail-to').value.trim(), subj = f('cx-mail-subject').value.trim(), body = f('cx-mail-body').value.trim();
      let ok = true;
      if (!name) { setErr(f('cx-mail-name'), 'Enter the contact’s name.'); ok = false; }
      if (!to) { setErr(f('cx-mail-to'), 'Enter a mail ID.'); ok = false; }
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) { setErr(f('cx-mail-to'), 'That doesn’t look like a valid mail ID.'); ok = false; }
      else if (conversations.some((c) => c.profile && c.profile.email && c.profile.email.toLowerCase() === to.toLowerCase())) { setErr(f('cx-mail-to'), 'A contact with this mail ID already exists.'); ok = false; }
      if (!subj) { setErr(f('cx-mail-subject'), 'Add a subject.'); ok = false; }
      if (!body) { setErr(f('cx-mail-body'), 'Write a message.'); ok = false; }
      const sched = f('cx-mail-schedule').checked; let when = null;
      $('.cx-err--when').textContent = '';
      if (sched) {
        when = new Date(`${f('cx-mail-date').value}T${f('cx-mail-time').value || '00:00'}`);
        if (isNaN(when) || when.getTime() < Date.now()) { $('.cx-err--when').textContent = 'Pick a date and time in the future.'; ok = false; }
      }
      if (!ok) { const bad = $('#cx-mail-form .is-bad input, #cx-mail-form .is-bad textarea'); if (bad) bad.focus(); return; }

      const btn = f('cx-mail-send'); btn.disabled = true; btn.querySelector('span').textContent = sched ? 'Scheduling…' : 'Sending…';
      setTimeout(() => {
        btn.disabled = false; syncSend();
        const now = new Date();
        const hm = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toUpperCase();
        const whenLbl = when ? when.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
        const id = 'mail-' + Date.now();
        const company = f('cx-mail-company').value.trim();
        conversations.unshift({
          id, name, channel: 'email', phone: to, online: false, unread: false, timeLabel: 'now', daysAgo: 0, converted: false,
          preview: sched ? `Scheduled · ${subj}` : subj, aiSuggestions: [],
          profile: { company: company || '—', designation: 'New contact', email: to, intent: 20, summary: `New contact added from a mail: “${subj}”.`, next: sched ? `Mail goes out ${whenLbl}.` : 'Wait for a reply to the mail.', req: {}, qa: [] },
          messages: [{ day: 'Today' }, { dir: 'out', text: `${subj}\n\n${body}${files.length ? `\n\n📎 ${files.join(', ')}` : ''}`, time: sched ? whenLbl : hm, status: sched ? 'Scheduled' : 'Sent' }],
          media: []
        });
        Facilio.modal.close('cx-mail-modal');
        if (channelFilter && channelFilter !== 'email') { channelFilter = null; $$('.channel-icon-btn').forEach((b) => { const on = b.dataset.channelBtn === 'all'; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); }); }
        selectConversation(id);
        const row = $(`.inbox-row[data-conv-id="${id}"]`); if (row) row.scrollIntoView({ block: 'nearest' });
        if (sched) {
          const rem = Number(f('cx-mail-rem').value);
          Facilio.toast.success('Mail scheduled', `To ${name} on ${whenLbl}. ${rem ? `We’ll remind you ${f('cx-mail-rem').selectedOptions[0].text}.` : 'We’ll remind you when it goes out.'}`);
        } else Facilio.toast.success('Mail sent', `“${subj}” sent to ${name} (${to}).`);
      }, 900);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initJump(); initMail();
    updateBadges();
    renderList();

    $('#inbox-search-input').addEventListener('input', (e) => { searchTerm = e.target.value; renderList(); });
    $('#inbox-date').addEventListener('change', (e) => { dateFilter = e.target.value; renderList(); });

    $$('.channel-icon-btn[data-channel-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = btn.dataset.channelBtn;
        channelFilter = ch === 'all' || channelFilter === ch ? null : ch;
        $$('.channel-icon-btn').forEach(b => {
          const on = b.dataset.channelBtn === (channelFilter || 'all');
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        renderList();
      });
    });

    const list = $('#inbox-list');
    list.addEventListener('click', (e) => { const row = e.target.closest('.inbox-row[data-conv-id]'); if (row) selectConversation(row.dataset.convId); });
    list.addEventListener('keydown', (e) => {
      const row = e.target.closest('.inbox-row[data-conv-id]');
      if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectConversation(row.dataset.convId); }
    });

    $('#ai-suggest-row').addEventListener('click', (e) => {
      const chip = e.target.closest('.ai-chip');
      if (!chip) return;
      const box = $('#composer-input');
      box.value = (box.value ? box.value + ' ' : '') + `Sharing details for ${chip.dataset.chip}.`;
      box.focus();
    });

    $('#convert-btn').addEventListener('click', convertLead);

    /* Hide cards / Show cards — hiding the KPI row gives the inbox and chat more height */
    $('#cx-cards-toggle').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const hide = btn.getAttribute('aria-expanded') === 'true';
      $('#cx-stat-row').classList.toggle('is-hidden', hide);
      $('.comm-layout').classList.toggle('is-expanded', hide);
      btn.setAttribute('aria-expanded', String(!hide));
      btn.querySelector('span').textContent = hide ? 'Show cards' : 'Hide cards';
    });
    /* Expand the inbox + chat (double-click an empty area, or the expand icon):
       KPI cards and the Hide-cards row step aside and the layout fills the screen. */
    (function inboxExpand() {
      const card = $('#cx-chat-card'); const btn = $('#cx-expand'); if (!card || !btn) return;
      const app = card.closest('.dashboard') || document.body;
      const EXP = '<svg class="icon" viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
      const COL = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
      function set(on) {
        app.classList.toggle('is-cx-focus', on); card.classList.toggle('is-expanded', on);
        btn.setAttribute('aria-pressed', String(on)); btn.innerHTML = on ? COL : EXP;
        btn.title = on ? 'Collapse (or double-click the inbox)' : 'Expand (or double-click the inbox)';
        btn.setAttribute('aria-label', on ? 'Collapse inbox' : 'Expand inbox');
        if (on) [document.scrollingElement, document.querySelector('.content')].forEach((sc) => { if (sc && sc.scrollTop) sc.scrollTo({ top: 0, behavior: 'smooth' }); });
      }
      const isOn = () => card.classList.contains('is-expanded');
      btn.addEventListener('click', () => set(!isOn()));
      card.addEventListener('dblclick', (e) => {
        /* keep double-click-to-select working inside messages and form fields */
        if (e.target.closest('input, textarea, select, button, a, label, [contenteditable], .chat-thread, .composer')) return;
        try { window.getSelection().removeAllRanges(); } catch (err) {}
        set(!isOn());
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOn() && !document.querySelector('.modal-overlay.is-open')) set(false); });
    })();
    $('#send-btn').addEventListener('click', sendMessage);
    $('#composer-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
    });

    $('#composer-tab-watsapp').addEventListener('click', () => {
      $('#composer-tab-watsapp').classList.add('is-active');
      $('#composer-tab-email').classList.remove('is-active');
    });
    $('#composer-tab-email').addEventListener('click', () => {
      $('#composer-tab-email').classList.add('is-active');
      $('#composer-tab-watsapp').classList.remove('is-active');
    });

    $('#quick-reply-select').addEventListener('change', (e) => {
      const val = e.target.value;
      if (val && QUICK_REPLIES[val]) {
        $('#composer-input').value = QUICK_REPLIES[val];
        $('#composer-input').focus();
      }
      e.target.value = '';
    });

    /* Chat kebab: Import chat · Import media · Mute · Search · Delete chat */
    const kebabBtn = $('#chat-kebab');
    const kebabMenu = $('#chat-kebab-menu');
    kebabBtn.setAttribute('aria-haspopup', 'menu');
    kebabBtn.addEventListener('click', (e) => { e.stopPropagation(); closeCreate(); kebabMenu.classList.toggle('is-open'); });
    kebabMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chat-action]');
      if (!btn) return;
      kebabMenu.classList.remove('is-open');
      const c = active();
      if (!c) return;
      const act = btn.dataset.chatAction;
      if (act === 'import-chat') openImportChat();
      if (act === 'import-media') openImportMedia();
      if (act === 'search') openSearch();
      if (act === 'mute') {
        c.muted = !c.muted;
        renderChatHeader(c); renderList();
        Facilio.toast.success(c.muted ? 'Chat muted' : 'Chat unmuted', c.muted ? `You won’t get alerts for new messages from ${c.name}.` : `Alerts for ${c.name} are back on.`);
      }
      if (act === 'delete') {
        Facilio.confirm({
          variant: 'danger', title: `Delete chat with ${c.name}?`, confirmLabel: 'Delete chat',
          message: `All ${c.messages.filter((m) => !m.day).length} messages and shared files in this chat will be removed from your inbox. You can’t undo this.`,
          onConfirm() {
            clearTimeout(typingTimers[c.id]);
            conversations = conversations.filter((x) => x !== c);
            showEmpty(); renderList(); updateBadges();
            Facilio.toast.success('Chat deleted', `Your chat with ${c.name} was deleted.`);
          }
        });
      }
    });

    /* In-chat search */
    $('#cx-chat-search-input').addEventListener('input', () => { search.idx = 0; applySearch(true); });
    $('#cx-chat-search-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); stepSearch(e.shiftKey ? -1 : 1); }
      if (e.key === 'Escape') { e.stopPropagation(); closeSearch(); }
    });
    $('#cx-search-next').addEventListener('click', () => stepSearch(1));
    $('#cx-search-prev').addEventListener('click', () => stepSearch(-1));
    $('#cx-search-close').addEventListener('click', closeSearch);

    /* Thread: open PDF / share PDF */
    $('#chat-thread').addEventListener('click', (e) => {
      const share = e.target.closest('[data-share-doc]');
      if (share) { e.stopPropagation(); openShare(share, Number(share.dataset.shareDoc)); return; }
      const d = e.target.closest('[data-doc]');
      if (d) openDoc(Number(d.dataset.doc));
    });
    $('#cx-share-menu').addEventListener('click', (e) => { const b = e.target.closest('[data-share]'); if (b) doShare(b.dataset.share); });
    $('#cx-doc-share').addEventListener('click', (e) => { Facilio.modal.close('cx-doc-modal'); doShare('forward'); });
    $('#cx-doc-download').addEventListener('click', () => doShare('download'));

    /* Composer "+" popover */
    $('#cx-plus').addEventListener('click', (e) => {
      e.stopPropagation();
      kebabMenu.classList.remove('is-open');
      $('#cx-create').classList.contains('is-open') ? closeCreate() : openCreate();
    });
    $('#cx-create').addEventListener('click', (e) => {
      const b = e.target.closest('[data-create]');
      if (!b) return;
      closeCreate();
      const c = active();
      if (b.dataset.create === 'quotation') openQuote();
      if (b.dataset.create === 'invitation') openInvite();
      if (b.dataset.create === 'space') {
        Facilio.toast.info('Create space', `Opening space allocation for ${c.profile.company}…`);
        setTimeout(() => { location.href = `spaces-allocate.html?for=${encodeURIComponent(c.profile.company)}`; }, 600);
      }
    });
    $('#cx-quote-space').addEventListener('change', () => { $('#cx-quote-total').textContent = inr(quoteTotal()); });
    $('#cx-quote-send').addEventListener('click', sendQuote);
    $('#cx-invite-send').addEventListener('click', sendInvite);

    /* Import chat + media modals */
    $$('[data-cx-close]').forEach((b) => b.addEventListener('click', () => { importRun++; Facilio.modal.close('cx-import-modal'); }));
    $('#cx-go-lead').addEventListener('click', () => goToLead(true));
    $('#cx-action-go-lead').addEventListener('click', () => goToLead(false));
    $('#cx-action-mark').addEventListener('click', convertLead);
    $('#cx-action-btn').addEventListener('click', openAction);
    $('#cx-action-body').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sum-action]');
      if (!b) return;
      Facilio.modal.close('cx-action-modal');
      const btn = $(`#cx-create [data-create="${b.dataset.sumAction}"]`);
      if (btn) btn.click();
    });
    $('#cx-media-grid').addEventListener('change', syncMedia);
    $('#cx-media-import').addEventListener('click', () => {
      const c = active();
      const n = $$('#cx-media-grid input:checked').length;
      Facilio.modal.close('cx-media-modal');
      const t = Facilio.toast.info('Importing media…', `Saving ${n} file${n === 1 ? '' : 's'} to ${c.profile.company}’s documents.`, { duration: 1200 });
      setTimeout(() => Facilio.toast.success('Media imported', `${n} file${n === 1 ? '' : 's'} from ${c.name}’s chat ${n === 1 ? 'is' : 'are'} now in the lead’s documents.`), 1300);
    });

    /* Outside click / Escape closes the small popovers */
    document.addEventListener('click', (e) => {
      if (!kebabMenu.contains(e.target) && e.target !== kebabBtn) kebabMenu.classList.remove('is-open');
      if (!e.target.closest('#cx-create') && !e.target.closest('#cx-plus')) closeCreate();
      if (!e.target.closest('#cx-share-menu')) closeShare();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      kebabMenu.classList.remove('is-open'); closeCreate(); closeShare();
    });
    $('#chat-thread').addEventListener('scroll', () => { if (Date.now() - shareOpenedAt > 400) closeShare(); });

    /* Deep link — ?chat=<conversation id> opens that thread directly (used by
       the Lead overview WhatsApp buttons). If the id isn't in the inbox yet,
       ?name= / ?phone= start a fresh WhatsApp thread. */
    const deepLink = new URLSearchParams(window.location.search);
    const chatId = deepLink.get('chat');
    if (chatId) {
      if (!conversations.some(c => c.id === chatId) && deepLink.get('name')) {
        const name = deepLink.get('name');
        const ch = deepLink.get('channel') === 'email' ? 'email' : 'watsapp';
        const note = deepLink.get('note');
        conversations.unshift({
          id: chatId, name, channel: ch, phone: deepLink.get('phone') || '', online: false,
          unread: false, timeLabel: 'Just now', daysAgo: 0, converted: false,
          preview: note || 'No messages yet', aiSuggestions: [], messages: [],
          profile: { company: name, designation: 'Contact', email: '—', intent: 50, summary: `No messages with ${name} yet.`, next: 'Send a first message.', req: { area: '—', purpose: '—', location: 'Coimbatore', floor: '—', parking: '—', moveIn: '—', budget: '—' }, qa: [] }
        });
        renderList();
      }
      if (conversations.some(c => c.id === chatId)) {
        selectConversation(chatId);
        const row = $(`.inbox-row[data-conv-id="${chatId}"]`);
        if (row) row.scrollIntoView({ block: 'nearest' });
        const c = conversations.find(x => x.id === chatId);
        const chBtn = document.querySelector(`.channel-icon-btn[data-channel-btn="${c.channel}"]`);
        if (deepLink.get('channel') && chBtn && !chBtn.classList.contains('is-active')) chBtn.click();
        if (deepLink.get('channel')) { selectConversation(chatId); const r2 = $(`.inbox-row[data-conv-id="${chatId}"]`); if (r2) r2.scrollIntoView({ block: 'nearest' }); }
        if (deepLink.get('from')) {
          Facilio.toast.info(c.channel === 'email' ? 'Email thread opened' : 'WhatsApp chat opened', deepLink.get('note') ? `${deepLink.get('note')} — continue with ${c.name}.` : `Showing your conversation with ${c.name}.`);
        }
      }
    }
  });
})();
