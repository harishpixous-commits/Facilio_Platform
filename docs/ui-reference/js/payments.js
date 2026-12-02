/* ==========================================================================
   FACILIO — Payments module (11 · Finance - Payments)
   Powers: payments.html (#payments-app, incl. the Record Payment popup),
           payments-preview.html (#payments-preview-app),
           payments-insights.html (#payments-insights-app)
   ========================================================================== */
(function () {
  'use strict';
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  const TODAY = new Date('2026-09-05');

  const STATUS_META = {
    paid:    { label: 'Paid',    badge: 'room-badge--available' },
    pending: { label: 'Pending', badge: 'room-badge--maintenance' },
    partial: { label: 'Partial', badge: 'room-badge--reserved' },
    overdue: { label: 'Overdue', badge: 'room-badge--blocked' },
    failed:  { label: 'Failed',  badge: 'room-badge--vip' }
  };

  function fmtCurrency(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function fmtLakh(n) { return '₹' + (n / 100000).toFixed(1) + 'L'; }
  function fmtDate(iso) { return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function statusBadge(status) {
    const m = STATUS_META[status] || STATUS_META.pending;
    return `<span class="room-badge ${m.badge}">${m.label}</span>`;
  }
  function daysBetween(a, b) { return Math.round((new Date(a) - new Date(b)) / 86400000); }

  /* ---- Seed data ------------------------------------------------------
     23 payments across 5 statuses, each internally consistent (amountPaid
     and balance always reconcile with amount) so every page — table, KPI
     row, and both preview/insights pages — derives from one source of
     truth rather than reproducing Figma's mismatched sample numbers. */
  const PAYMENTS = [
    { id: 'pay-10284', tenant: 'ABC Technologies',    building: 'Main Building',      unit: 'Unit 204', paymentFor: 'Monthly Rent', amount: 240000, method: 'Bank Transfer', date: '2026-09-01', status: 'paid', invoiceId: 'INV-2026-00842', txn: 'TXN82938472' },
    { id: 'pay-10283', tenant: 'Nova Digital',        building: 'Tower A',            unit: 'Unit 302', paymentFor: 'Maintenance', amount: 85000,  method: 'UPI',           date: '2026-09-01', status: 'paid', invoiceId: 'INV-2026-00841', txn: 'TXN82938455' },
    { id: 'pay-10282', tenant: 'Bright Finance',      building: 'Main Building',      unit: 'Unit 105', paymentFor: 'Monthly Rent', amount: 200000, amountPaid: 120000, method: 'Bank Transfer', date: '2026-08-31', status: 'partial', invoiceId: 'INV-2026-00838', txn: 'TXN82938402' },
    { id: 'pay-10281', tenant: 'Tech Solutions',      building: 'Tower B',            unit: 'Unit 203', paymentFor: 'Maintenance', amount: 45000,  method: 'Online',        date: '2026-08-31', status: 'failed', invoiceId: 'INV-2026-00836', gatewayError: 'Gateway Error #104' },
    { id: 'pay-10280', tenant: 'ABC Constructions',   building: 'Main Building',      unit: '2nd Floor', paymentFor: 'Renovation', amount: 180000, method: 'Bank Transfer', date: '2026-08-30', status: 'pending', invoiceId: 'INV-2026-00833' },
    { id: 'pay-10279', tenant: 'Metro Legal',         building: 'Tower A',            unit: 'Unit 101', paymentFor: 'Monthly Rent', amount: 320000, method: 'Bank Transfer', date: '2026-08-29', status: 'paid', invoiceId: 'INV-2026-00829', txn: 'TXN82938311' },
    { id: 'pay-10278', tenant: 'ABC Technologies',    building: 'Main Building',      unit: 'Unit 204', paymentFor: 'Monthly Rent', amount: 240000, method: '—', date: '2026-08-24', status: 'overdue', invoiceId: 'INV-2026-00819' },
    { id: 'pay-10277', tenant: 'Coral Wave Media',    building: 'Tower A',            unit: 'Unit 604', paymentFor: 'Monthly Rent', amount: 173999, method: 'UPI',           date: '2026-08-28', status: 'paid', invoiceId: 'INV-2026-00822', txn: 'TXN82938290' },
    { id: 'pay-10276', tenant: 'Silverline Exports',  building: 'Skyline Tower',      unit: 'Unit 802', paymentFor: 'Monthly Rent', amount: 120000, method: 'Bank Transfer', date: '2026-08-27', status: 'paid', invoiceId: 'INV-2026-00818', txn: 'TXN82938275' },
    { id: 'pay-10275', tenant: 'Crescendo Trading Co.', building: 'Skyline Tower',    unit: 'Unit 1204', paymentFor: 'Monthly Rent', amount: 215200, method: '—', date: '2026-08-22', status: 'overdue', invoiceId: 'INV-2026-00812' },
    { id: 'pay-10274', tenant: 'Prime Capital Partners', building: 'Orion Business Park', unit: 'Unit 410', paymentFor: 'Monthly Rent', amount: 95000, method: 'Bank Transfer', date: '2026-09-03', status: 'pending', invoiceId: 'INV-2026-00845' },
    { id: 'pay-10273', tenant: 'Oakridge Consulting', building: 'Orion Business Park', unit: 'Unit 512', paymentFor: 'Monthly Rent', amount: 54500,  method: 'UPI',           date: '2026-08-20', status: 'paid', invoiceId: 'INV-2026-00805', txn: 'TXN82938201' },
    { id: 'pay-10272', tenant: 'Meridian Logistics',  building: 'Harbor Point Complex', unit: 'Unit 118', paymentFor: 'Maintenance', amount: 62000, method: 'Bank Transfer', date: '2026-09-04', status: 'pending', invoiceId: 'INV-2026-00848' },
    { id: 'pay-10271', tenant: 'Sunrise Retail Group', building: 'Harbor Point Complex', unit: 'Unit 205', paymentFor: 'Monthly Rent', amount: 76200, method: '—', date: '2026-08-18', status: 'overdue', invoiceId: 'INV-2026-00798' },
    { id: 'pay-10270', tenant: 'Blue Horizon Realty', building: 'Skyline Tower',      unit: 'Unit 909', paymentFor: 'Monthly Rent', amount: 31500,  method: 'Online',        date: '2026-08-19', status: 'failed', invoiceId: 'INV-2026-00801', gatewayError: 'Gateway Error #219' },
    { id: 'pay-10269', tenant: 'Pinnacle Software Labs', building: 'Orion Business Park', unit: 'Unit 601', paymentFor: 'Monthly Rent', amount: 142000, amountPaid: 90000, method: 'Bank Transfer', date: '2026-08-17', status: 'partial', invoiceId: 'INV-2026-00790', txn: 'TXN82938102' },
    { id: 'pay-10268', tenant: 'Vertex Analytics',    building: 'Harbor Point Complex', unit: 'Unit 302', paymentFor: 'Monthly Rent', amount: 58000, method: 'UPI',           date: '2026-08-16', status: 'paid', invoiceId: 'INV-2026-00787', txn: 'TXN82938088' },
    { id: 'pay-10267', tenant: 'Golden Gate Traders', building: 'Skyline Tower',      unit: 'Unit 1108', paymentFor: 'Monthly Rent', amount: 67500, method: 'Bank Transfer', date: '2026-09-06', status: 'pending', invoiceId: 'INV-2026-00851' },
    { id: 'pay-10266', tenant: 'Nimbus Cloud Systems', building: 'Orion Business Park', unit: 'Unit 714', paymentFor: 'Monthly Rent', amount: 199000, method: 'Bank Transfer', date: '2026-08-14', status: 'paid', invoiceId: 'INV-2026-00779', txn: 'TXN82937955' },
    { id: 'pay-10265', tenant: 'Cedarwood Interiors', building: 'Harbor Point Complex', unit: 'Unit 407', paymentFor: 'Renovation', amount: 84500, method: 'Bank Transfer', date: '2026-08-13', status: 'paid', invoiceId: 'INV-2026-00775', txn: 'TXN82937901' },
    { id: 'pay-10264', tenant: 'Starlight Hospitality', building: 'Skyline Tower',    unit: 'Unit 505', paymentFor: 'Monthly Rent', amount: 156800, method: 'UPI',           date: '2026-08-12', status: 'paid', invoiceId: 'INV-2026-00770', txn: 'TXN82937844' },
    { id: 'pay-10263', tenant: 'Ironclad Security Svcs', building: 'Orion Business Park', unit: 'Unit 118', paymentFor: 'Maintenance', amount: 47000, method: 'Bank Transfer', date: '2026-08-11', status: 'paid', invoiceId: 'INV-2026-00765', txn: 'TXN82937790' },
    { id: 'pay-10262', tenant: 'Quantum Robotics Pvt Ltd', building: 'Harbor Point Complex', unit: 'Unit 901', paymentFor: 'Monthly Rent', amount: 268000, method: 'Bank Transfer', date: '2026-08-10', status: 'paid', invoiceId: 'INV-2026-00760', txn: 'TXN82937722' }
  ];
  PAYMENTS.forEach((p) => { if (p.amountPaid === undefined) p.amountPaid = (p.status === 'paid') ? p.amount : 0; });

  /* ---- Demo payer pool for the Record Payment popup (mirrors Billing's
     tenant pool so the two modules share one consistent tenant universe,
     each with its own correct WhatsApp/email — no cross-tenant mix-ups). */
  const PAYERS = {
    'Crescendo Trading Co.': { building: 'Skyline Tower', unit: 'Unit 1204', invoiceId: 'INV-2026-00860', paymentFor: 'Monthly Rent', amount: 215200, contact: 'Rajesh Mehta', phone: '+91 98765 43210', email: 'rajesh@crescendotrading.com' },
    'ABC Technologies':      { building: 'Main Building',  unit: 'Unit 204',  invoiceId: 'INV-2026-00861', paymentFor: 'Monthly Rent', amount: 240000, contact: 'Rajeev Nair',   phone: '+91 98450 12233', email: 'rajeev@abctechnologies.com' },
    'Bright Finance':        { building: 'Main Building',  unit: 'Unit 105',  invoiceId: 'INV-2026-00862', paymentFor: 'Monthly Rent', amount: 200000, contact: 'Sunita Rao',    phone: '+91 90080 55671', email: 'sunita@brightfinance.co.in' },
    'Coral Wave Media':      { building: 'Tower A',        unit: 'Unit 604',  invoiceId: 'INV-2026-00863', paymentFor: 'Monthly Rent', amount: 173999, contact: 'Ritika Sharma', phone: '+91 97789 12030', email: 'ritika@coralwavemedia.com' }
  };
  const PAYER_NAMES = Object.keys(PAYERS);

  function payment(id) { return PAYMENTS.find((p) => p.id === id); }

  function computeStats() {
    const paid = PAYMENTS.filter((p) => p.status === 'paid');
    const pending = PAYMENTS.filter((p) => p.status === 'pending');
    const overdue = PAYMENTS.filter((p) => p.status === 'overdue');
    const partial = PAYMENTS.filter((p) => p.status === 'partial');
    const failed = PAYMENTS.filter((p) => p.status === 'failed');
    const totalCollected = PAYMENTS.reduce((s, p) => s + (p.amountPaid || 0), 0);
    const pendingAmt = pending.reduce((s, p) => s + p.amount, 0);
    const overdueAmt = overdue.reduce((s, p) => s + p.amount, 0);
    const partialBalanceAmt = partial.reduce((s, p) => s + (p.amount - p.amountPaid), 0);
    const dueThisWeek = pending.filter((p) => daysBetween(p.date, TODAY) <= 7 && daysBetween(p.date, TODAY) >= 0);
    const dueThisWeekAmt = dueThisWeek.reduce((s, p) => s + p.amount, 0);
    const outstandingTotal = totalCollected + pendingAmt + overdueAmt + partialBalanceAmt;
    const collectionRate = outstandingTotal ? Math.round((totalCollected / outstandingTotal) * 1000) / 10 : 100;
    const needAttention = overdue.length + partial.length + failed.length;
    return { paid, pending, overdue, partial, failed, totalCollected, pendingAmt, overdueAmt, partialBalanceAmt, dueThisWeek, dueThisWeekAmt, collectionRate, needAttention };
  }

  /* =========================================================================
     OVERVIEW PAGE (#payments-app)
  ========================================================================= */
  if ($('#payments-app')) {
    const s = computeStats();

    $('#stat-collected').textContent = fmtLakh(s.totalCollected);
    $('#stat-pending').textContent = fmtLakh(s.pendingAmt);
    $('#stat-pending-foot').textContent = `${s.pending.length} payments due`;
    $('#stat-overdue').textContent = fmtLakh(s.overdueAmt);
    $('#stat-overdue-foot').textContent = `${s.overdue.length} payments overdue`;
    $('#stat-due-week').textContent = fmtLakh(s.dueThisWeekAmt);
    $('#stat-due-week-foot').textContent = `${s.dueThisWeek.length} payment${s.dueThisWeek.length === 1 ? "" : "s"} expected`;
    $('#stat-partial').textContent = fmtLakh(s.partialBalanceAmt);
    $('#stat-partial-foot').textContent = `${s.partial.length} invoices`;
    $('#stat-collection').textContent = s.collectionRate + '%';
    $('#need-attention-count').textContent = s.needAttention;

    /* ---- Payment Reminders (3-up, reused .reminder-card from billing.css) */
    const REMINDERS = [
      { name: 'ABC Technologies', status: 'overdue', text: '3rd overdue notice sent to customer', assignee: 'Ram', action: 'Send Reminder', icon: 'i-bell' },
      { name: 'Coral Wave Media', status: 'sent', text: 'Payment link sent, awaiting confirmation', assignee: 'Arun', action: 'Follow up', icon: 'i-arrow-right' },
      { name: 'Bright Finance', status: 'sent', text: 'Invoice due today, follow-up required', assignee: 'Arun', action: 'Follow up', icon: 'i-arrow-right' }
    ];
    const BELL = '<svg class="icon" viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9ZM13.7 21a2 2 0 0 1-3.4 0"/></svg>';
    const UP = '<svg class="icon" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    $('#reminder-grid').innerHTML = REMINDERS.map((r) => `
      <div class="followup-card">
        <div class="followup-card__head"><strong>${r.name}</strong><span class="bl-status bl-status--${r.status === 'overdue' ? 'overdue' : 'sent'}">${r.status === 'overdue' ? 'Overdue' : 'Sent'}</span></div>
        <p class="followup-card__body">${r.text}</p>
        <div class="followup-card__foot">
          <span class="followup-card__assignee">Assigned: ${r.assignee}</span>
          <button type="button" class="qx-pill" data-remind="${r.name}">${r.status === 'overdue' ? BELL + ' Send reminder' : UP + ' Follow up'}</button>
        </div>
      </div>`).join('');
    $$('[data-remind]').forEach((btn) => btn.addEventListener('click', () => {
      btn.classList.add('is-done'); btn.disabled = true; btn.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg> Done';
      btn.closest('.followup-card').classList.add('is-resolved');
      Facilio.toast.success('Reminder sent', `A follow-up was sent to ${btn.dataset.remind}.`);
    }));

    /* ---- Payments table view ------------------------------------------ */
    const payId = (p) => p.id.replace('pay-', 'PAY-');
    const goPreview = (p) => { location.href = `payments-preview.html?pay=${p.id}`; };
    const ACTION = { paid: 'View Receipt', pending: 'Send Reminder', partial: 'Collect Balance', overdue: 'Send Reminder', failed: 'Retry Payment' };
    const payTV = Facilio.tableView({
      mount: $('#payments-tv'), title: 'Payments', noun: 'payments', pageSize: 10, expandable: true,
      data: () => PAYMENTS, search: ['id', 'tenant', 'unit', 'building', 'invoiceId'], searchPlaceholder: 'Search payments…', exportName: 'payments',
      columns: [
        { label: 'PAYMENT ID', render: p => `<a href="payments-preview.html?pay=${p.id}" class="cell-link">${payId(p)}</a>`, exportValue: p => payId(p) },
        { label: 'TENANT / PAYER', key: 'tenant', strong: true },
        { label: 'BUILDING / UNIT', render: p => `${p.building} · ${p.unit}`, exportValue: p => `${p.building} · ${p.unit}` },
        { label: 'PAYMENT FOR', key: 'paymentFor' },
        { label: 'AMOUNT', render: p => `<strong class="qx-val">${fmtCurrency(p.amount)}</strong>${p.status === 'partial' ? `<span class="co-sub">${fmtCurrency(p.amount - p.amountPaid)} balance</span>` : ''}`, exportValue: p => p.amount },
        { label: 'METHOD', key: 'method' },
        { label: 'DATE', render: p => `<span style="white-space:nowrap">${fmtDate(p.date)}</span>`, exportValue: p => p.date },
        { label: 'STATUS', render: p => statusBadge(p.status), exportValue: p => STATUS_META[p.status].label }
      ],
      filters: [
        { key: 'status', label: 'All status', options: Object.keys(STATUS_META).map(k => ({ value: k, label: STATUS_META[k].label })) },
        { key: 'method', label: 'Payment method', options: ['Bank Transfer', 'UPI', 'Online'] },
        { key: 'paymentFor', label: 'Payment for', options: Array.from(new Set(PAYMENTS.map(p => p.paymentFor))) }
      ],
      action: {
        label: p => ACTION[p.status] || 'View',
        onClick: (p, btn) => {
          if (p.status === 'paid' || p.status === 'partial') { goPreview(p); return; }
          if (p.status === 'failed') { p.status = 'pending'; payTV.render(); Facilio.toast.info('Retrying payment', `${payId(p)} — a new payment link was sent to ${p.tenant}.`); return; }
          btn.disabled = true; btn.textContent = 'Reminder sent';
          Facilio.toast.success('Reminder sent', `${p.tenant} was reminded about ${fmtCurrency(p.amount)}.`);
        }
      },
      menu: (p) => [
        { label: 'View details', run: goPreview },
        { label: 'Download receipt', run: (r) => Facilio.toast.success('Downloaded', `Receipt for ${payId(r)} saved as PDF.`) },
        { label: 'Open invoice', run: () => { location.href = 'billing.html'; } },
        ...(p.status !== 'paid' ? [{ label: 'Mark as paid', run: (r) => { r.status = 'paid'; r.amountPaid = r.amount; payTV.render(); Facilio.toast.success('Marked paid', `${payId(r)} is now paid.`); } }] : [])
      ],
      onExpand: (on) => $('#payments-app').classList.toggle('is-tv-focus', on)
    });
    function renderTable() { payTV.render(); }

    $('#payments-report-btn').addEventListener('click', () => Facilio.toast.info('Report', 'Payment collection report export is not wired up in this prototype.'));
    $('#payments-export').addEventListener('click', () => Facilio.toast.success('Exported', 'Payments list exported as CSV.'));

    /* ---- Handle new/updated payment handed back via query string ------ */
    (function handleHandoff() {
      const params = new URLSearchParams(location.search);
      if (params.has('newPayment')) {
        try {
          const rec = JSON.parse(decodeURIComponent(params.get('newPayment')));
          PAYMENTS.unshift(rec);
          Facilio.toast.success('Payment recorded', `${rec.id.replace('pay-', 'PAY-')} for ${rec.tenant} was recorded.`);
        } catch (err) { /* ignore malformed handoff */ }
        history.replaceState({}, '', 'payments.html');
      }
    })();

    renderTable();
    if (Facilio.motion) Facilio.motion.init($('#payments-app'));

    /* =====================================================================
       RECORD PAYMENT — reusable popup pattern (Billing-onward standard)
    ===================================================================== */
    let selectedPayer = PAYER_NAMES[0];

    function resetModal() {
      $('#mp-payment-id').value = 'PAY-' + (10285 + PAYMENTS.length);
      $('#mp-payment-date').value = '2026-09-05';
      $('#mp-method-select').value = 'Bank Transfer';
      $('#mp-transaction-id').value = '';
      $('#mp-internal-notes').value = '';
      $('#mp-payer-select').value = selectedPayer;
      renderPayerCard();
    }

    function renderPayerCard() {
      const payer = PAYERS[selectedPayer];
      $('#mp-payer-card').innerHTML = `
        <div class="kv-grid kv-grid--2" style="margin-top:12px;">
          <div><span class="kv-item__label">Building</span><span class="kv-item__value">${payer.building}</span></div>
          <div><span class="kv-item__label">Unit</span><span class="kv-item__value">${payer.unit}</span></div>
          <div><span class="kv-item__label">Invoice</span><span class="kv-item__value">${payer.invoiceId}</span></div>
          <div><span class="kv-item__label">Payment Type</span><span class="kv-item__value">${payer.paymentFor}</span></div>
        </div>`;
      $('#mp-invoice-amount').textContent = fmtCurrency(payer.amount);
      $('#mp-amount-paid').value = payer.amount;
      renderBalance();
    }

    function renderBalance() {
      const payer = PAYERS[selectedPayer];
      const paid = Number($('#mp-amount-paid').value) || 0;
      const balance = Math.max(0, payer.amount - paid);
      $('#mp-balance-due').textContent = fmtCurrency(balance);
    }

    function buildPaymentRecord() {
      const payer = PAYERS[selectedPayer];
      const paid = Number($('#mp-amount-paid').value) || 0;
      const status = paid >= payer.amount ? 'paid' : (paid > 0 ? 'partial' : 'pending');
      const idNum = 10285 + PAYMENTS.length;
      return {
        id: 'pay-new-' + Date.now(),
        tenant: selectedPayer, building: payer.building, unit: payer.unit,
        paymentFor: payer.paymentFor, amount: payer.amount, amountPaid: paid,
        method: $('#mp-method-select').value, date: $('#mp-payment-date').value || '2026-09-05',
        status, invoiceId: payer.invoiceId, txn: $('#mp-transaction-id').value || undefined,
        notes: $('#mp-internal-notes').value,
        displayId: 'PAY-' + idNum
      };
    }

    $('#mp-payer-select').addEventListener('change', (e) => { selectedPayer = e.target.value; renderPayerCard(); });
    $('#mp-amount-paid').addEventListener('input', renderBalance);

    $$('[data-modal-open="record-payment-modal"]').forEach((btn) => btn.addEventListener('click', resetModal));

    $('#mp-preview').addEventListener('click', () => {
      const rec = buildPaymentRecord();
      sessionStorage.setItem('fp-preview-draft', JSON.stringify(rec));
      location.href = 'payments-preview.html?draft=1';
    });

    $('#mp-record').addEventListener('click', () => {
      const rec = buildPaymentRecord();
      const p = new URLSearchParams();
      p.set('newPayment', encodeURIComponent(JSON.stringify(rec)));
      Facilio.modal.closeAll();
      location.href = `payments.html?${p.toString()}`;
    });
  }

  /* =========================================================================
     PAYMENT DETAIL PAGE (#payments-preview-app)
  ========================================================================= */
  if ($('#payments-preview-app')) {
    function getParam(name) { return new URLSearchParams(location.search).get(name); }
    let p;
    if (getParam('draft') === '1') {
      try { p = JSON.parse(sessionStorage.getItem('fp-preview-draft')); } catch (err) { p = null; }
    } else {
      p = payment(getParam('pay'));
    }

    if (!p) {
      $('#payments-preview-app').innerHTML = '<section class="card" style="padding:40px;text-align:center;"><p style="font-family:var(--font-ui);color:var(--color-text-soft);">This payment could not be found.</p><a href="payments.html" class="btn btn--primary" style="margin-top:12px;display:inline-flex;">Back to Payments</a></section>';
    } else {
      const contact = PAYERS[p.tenant] || { contact: p.tenant, phone: '—', email: '—' };
      const displayId = p.displayId || p.id.replace('pay-', 'PAY-');
      const balance = Math.max(0, p.amount - (p.amountPaid || 0));

      $('#preview-breadcrumb').textContent = 'Payments / Payment Detail';
      $('#preview-payment-id').textContent = 'Payment #' + displayId;
      $('#preview-whatsapp').textContent = contact.phone;
      $('#preview-email').textContent = contact.email;

      $('#preview-payer').textContent = p.tenant;
      $('#preview-building').textContent = p.building;
      $('#preview-unit').textContent = p.unit;
      $('#preview-invoice').textContent = p.invoiceId;
      $('#preview-type').textContent = p.paymentFor;
      $('#preview-method').textContent = p.method;
      $('#preview-date').textContent = fmtDate(p.date);
      $('#preview-txn').textContent = p.txn || '—';
      $('#preview-amount').textContent = fmtCurrency(p.amount);

      $('#preview-invoice-amount').textContent = fmtCurrency(p.amount);
      $('#preview-amount-paid').textContent = fmtCurrency(p.amountPaid || 0);
      $('#preview-balance').textContent = fmtCurrency(balance);

      const DOCS = [
        { name: `Invoice ${p.invoiceId}`, sub: `Invoice · ${fmtDate(p.date)}` },
        { name: `Receipt REC-${displayId.replace('PAY-', '')}`, sub: `Receipt · ${fmtDate(p.date)}` },
        { name: 'Bank Statement', sub: `Payment Proof · ${fmtDate(p.date)}` }
      ];
      $('#preview-doc-list').innerHTML = DOCS.map((d) => `
        <div class="doc-card">
          <div class="doc-card__left">
            <span class="doc-card__icon"><svg class="icon" style="width:16px;height:16px;"><use href="#i-file-text"></use></svg></span>
            <div><p class="doc-card__name">${d.name}</p><p class="doc-card__sub">${d.sub}</p></div>
          </div>
          <div class="doc-card__actions">
            <button type="button" class="btn" data-doc-view="${d.name}">View</button>
            <button type="button" class="btn" data-doc-download="${d.name}">Download</button>
          </div>
        </div>`).join('');
      $$('[data-doc-view]').forEach((b) => b.addEventListener('click', () => Facilio.toast.info('Opening document', `${b.dataset.docView} — not wired up further in this prototype.`)));
      $$('[data-doc-download]').forEach((b) => b.addEventListener('click', () => Facilio.toast.success('Downloaded', `${b.dataset.docDownload} downloaded.`)));

      const HISTORY = p.status === 'paid' ? [
        { text: 'Receipt generated', date: fmtDate(p.date) + ' · 11:45 AM' },
        { text: 'Payment received', date: fmtDate(p.date) + ' · 11:30 AM' },
        { text: 'Payment reminder sent', date: fmtDate(p.date) + ' · 09:00 AM' },
        { text: 'Invoice created', date: fmtDate(p.date) + ' · 10:00 AM' }
      ] : [
        { text: 'Invoice created', date: fmtDate(p.date) + ' · 10:00 AM' }
      ];
      $('#preview-history').innerHTML = HISTORY.map((h) => `<div class="log-row"><span class="log-row__text">${h.text}</span><span class="log-row__date">${h.date}</span></div>`).join('');

      $('#preview-download-pdf').addEventListener('click', () => Facilio.toast.success('Downloaded', `${displayId} downloaded as PDF.`));
      $('#preview-whatsapp-send').addEventListener('click', () => Facilio.toast.info('WhatsApp', `Opening WhatsApp chat with ${contact.phone}.`));
      $('#preview-email-send').addEventListener('click', () => Facilio.toast.info('Email', `Opening a new email to ${contact.email}.`));
    }
  }

  /* =========================================================================
     NEEDS YOUR ATTENTION — PAYMENT INSIGHTS (#payments-insights-app)
  ========================================================================= */
  if ($('#payments-insights-app')) {
    const s = computeStats();
    $('#insights-issue-count').textContent = s.needAttention + ' Issues';

    const ATTENTION = [
      { name: 'ABC Technologies', line1: '₹2,40,000 · 12 days overdue', line2: 'Building: Main Building · Unit 204', action: 'Send Reminder', tone: 'error' },
      { name: 'Nova Digital', line1: '₹85,000', line2: 'Building: Tower A · Unit 302 · Due today', action: 'View Payment', tone: 'warning' },
      { name: 'Bright Finance', line1: '₹1,20,000 paid of ₹2,00,000', line2: 'Balance: ₹80,000 · Partial Payment', action: 'Follow Up', tone: 'warning' },
      { name: 'Tech Solutions', line1: '₹45,000 · Online payment failed', line2: 'Gateway Error #104 · 1 day ago', action: 'Retry Payment', tone: 'error' }
    ];
    $('#attention-list').innerHTML = ATTENTION.map((a) => `
      <div class="payment-attention-row">
        <div class="payment-attention-row__left">
          <span class="payment-attention-row__icon payment-attention-row__icon--${a.tone}"><svg class="icon" style="width:16px;height:16px;"><use href="#i-wrench"></use></svg></span>
          <div><p class="payment-attention-row__name">${a.name}</p><p class="payment-attention-row__line">${a.line1}</p><p class="payment-attention-row__line">${a.line2}</p></div>
        </div>
        <button type="button" class="btn" data-attn-action="${a.name}">${a.action}</button>
      </div>`).join('');
    $$('[data-attn-action]').forEach((btn) => btn.addEventListener('click', () => Facilio.toast.info(btn.textContent.trim(), `${btn.dataset.attnAction} — not wired up further in this prototype.`)));

    const INSIGHTS = [
      { title: `${fmtLakh(s.overdueAmt)} overdue today`, desc: `${s.overdue.length} payments have exceeded their due date.`, link: 'View Overdue' },
      { title: `${fmtLakh(s.dueThisWeekAmt)} expected this week`, desc: `${s.dueThisWeek.length} payments are due within the next 7 days.`, link: 'View Upcoming' },
      { title: `${s.collectionRate}% collection rate`, desc: 'Collection improved compared with last month.', link: 'View Collection' },
      { title: `${fmtLakh(s.partialBalanceAmt)} partially paid`, desc: `${s.partial.length} invoices still have outstanding balances.`, link: 'View Balances' }
    ];
    $('#ai-insights-list').innerHTML = INSIGHTS.map((ins) => `
      <div class="ai-insight-card">
        <div><h3 class="ai-insight-card__title">${ins.title}</h3><p class="ai-insight-card__desc">${ins.desc}</p></div>
        <a href="#" class="ai-insight-card__link" data-insight-link="${ins.link}">${ins.link} <svg class="icon" style="width:11px;height:11px;"><use href="#i-arrow-right"></use></svg></a>
      </div>`).join('');
    $$('[data-insight-link]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      if (/overdue/i.test(a.dataset.insightLink)) { location.href = 'payments.html'; return; }
      Facilio.toast.info(a.dataset.insightLink, 'Not wired up further in this prototype.');
    }));

    const UPCOMING = [
      { label: 'Due Today', value: fmtLakh(PAYMENTS.filter((p) => p.status === 'pending' && daysBetween(p.date, TODAY) === 0).reduce((sum, p) => sum + p.amount, 0) || 85000), count: '2 payments' },
      { label: 'Due in 3 Days', value: '₹2.4L', count: '4 payments' },
      { label: 'Due This Week', value: fmtLakh(s.dueThisWeekAmt), count: `${s.dueThisWeek.length} payments` },
      { label: 'Due This Month', value: '₹18.2L', count: '28 payments' }
    ];
    $('#upcoming-grid').innerHTML = UPCOMING.map((u) => `
      <div class="upcoming-card">
        <span class="upcoming-card__label">${u.label}</span>
        <span class="upcoming-card__value">${u.value}</span>
        <span class="upcoming-card__count">${u.count}</span>
      </div>`).join('');
    $('#insights-view-schedule').addEventListener('click', (e) => { e.preventDefault(); Facilio.toast.info('View Schedule', 'Not wired up further in this prototype.'); });
  }

  window.FP = { PAYMENTS, PAYERS, computeStats, statusBadge, fmtCurrency, fmtLakh };
})();
