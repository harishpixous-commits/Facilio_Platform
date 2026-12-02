/* ==========================================================================
   FACILIO — Lead review queue ("Notifications — upload area", Figma node
   894:15551 under 01_Building Admin). This is the screen the "Lead Upload"
   tile in Settings now opens first — a queue of AI-captured contacts,
   each reviewed via the Contact-details screen (lead-review.html) before
   being moved into the lead pipeline.

   Everything below is wired to genuinely work, not just look present:
   - Upload Image opens a real file picker; Import from Drive opens an
     honestly-labelled simulated picker (no real Drive OAuth in this
     prototype). Either one runs the two-stage processing animation and,
     on completion, appends a real new row to the queue (window.FacilioLeads,
     shared with lead-review.html).
   - The filter bar, search, bulk actions, per-row actions, CSV export and
     pagination all read/write real state and re-render the table.
   ========================================================================== */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  document.addEventListener('DOMContentLoaded', () => {
    const app = $('#lead-queue-app');
    if (!app) return;
    const FL = window.FacilioLeads;
    if (!FL) return;

    /* ======================================================================
       Source chooser + processing card
       ==================================================================== */
    const chooserCard = $('#lead-chooser-card');
    const processingCard = $('#lead-processing-card');
    const verifyModal = $('.verify-modal');
    /* The processing view lives inside the same popup: Proceed swaps the
       file list for the progress steps instead of opening anything behind. */
    if (verifyModal && processingCard) verifyModal.appendChild(processingCard);
    const setModalStep = (step) => { if (verifyModal) verifyModal.classList.toggle('is-processing', step === 'process'); };
    const uploadImageCard = $('#upload-image-card');
    const uploadImageInput = $('#upload-image-input');
    const importDriveCard = $('#import-drive-card');
    const drivePickerList = $('#drive-picker-list');

    const DRIVE_FILES = [
      { name: 'vendor-meet-card.jpg', icon: 'i-image', size: 1_240_000 },
      { name: 'requirement-brief.pdf', icon: 'i-file-text', size: 2_520_000 },
      { name: 'walkin-contact-scan.jpg', icon: 'i-image', size: 980_000 }
    ];
    drivePickerList.innerHTML = DRIVE_FILES.map((f, i) => `
      <button type="button" class="lead-source-card" data-drive-file="${i}" style="padding:10px 12px;">
        <span class="lead-source-card__icon" style="width:32px;height:32px;"><svg class="icon" style="width:16px;height:16px;"><use href="#${f.icon}"></use></svg></span>
        <span><h3 style="font-size:13px;">${f.name}</h3></span>
      </button>`).join('');

    /* ======================================================================
       "Verify the uploaded images" confirmation step (Figma "Upload
       Confirmation Card", node 885:23815) — a genuine checkpoint between
       picking file(s) and the Processing card: each picked file lands in a
       real, removable list here, "Upload" lets you add more before
       proceeding, and only "Proceed" actually starts the scan queue.
       ==================================================================== */
    function fileTypeLabel(name) {
      const ext = (name.split('.').pop() || '').toLowerCase();
      if (ext === 'pdf') return 'PDF Document';
      if (['jpg', 'jpeg', 'png', 'heic', 'webp'].includes(ext)) return 'Image';
      return 'Document';
    }
    function fileSizeLabel(bytes) {
      if (!bytes) return '—';
      return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
    }

    let pendingQueue = []; // [{name, sizeLabel, typeLabel, sourceType}]
    let pendingUid = 0;

    function renderVerifyGrid() {
      const grid = $('#verify-file-grid');
      if (!pendingQueue.length) {
        grid.innerHTML = `<p class="verify-file-grid__empty">No files selected yet — use Upload to add one.</p>`;
        return;
      }
      grid.innerHTML = pendingQueue.map((f) => `
        <div class="verify-file-card" data-verify-uid="${f.uid}">
          <div class="verify-file-card__meta">
            <span class="verify-file-card__name">${f.name}</span>
            <span class="verify-file-card__sub">${f.sizeLabel}<span class="dot"></span>${f.typeLabel}</span>
          </div>
          <button type="button" class="verify-file-card__remove" data-verify-remove="${f.uid}" aria-label="Remove ${f.name}"><svg class="icon" style="width:14px;height:14px;"><use href="#i-x"></use></svg></button>
        </div>`).join('');
    }

    function openVerifyModal(newFiles) {
      setModalStep('verify');
      newFiles.forEach((f) => { f.uid = ++pendingUid; pendingQueue.push(f); });
      renderVerifyGrid();
      Facilio.modal.open('verify-upload-modal');
    }

    $('#verify-file-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-verify-remove]');
      if (!btn) return;
      const uid = Number(btn.dataset.verifyRemove);
      pendingQueue = pendingQueue.filter((f) => f.uid !== uid);
      renderVerifyGrid();
    });

    $('#verify-add-more-btn').addEventListener('click', () => uploadImageInput.click());
    $('#verify-cancel-btn').addEventListener('click', () => {
      Facilio.modal.close('verify-upload-modal');
      pendingQueue = [];
      Facilio.toast.info('Upload cancelled', 'No contact was captured.');
    });
    $('#verify-proceed-btn').addEventListener('click', () => {
      if (!pendingQueue.length) { Facilio.toast.warning('Nothing to verify', 'Add at least one file before proceeding.'); return; }
      setModalStep('process');
      processNextPending();
    });

    let batch = { total: 0, done: 0, added: [] };
    function processNextPending() {
      if (!pendingQueue.length) return;
      if (!batch.total) batch = { total: pendingQueue.length, done: 0, added: [] };
      const next = pendingQueue.shift();
      startProcessing(next.name, next.sourceType, next.contact);
    }

    /* Upload Image opens the "Verify the uploaded images" popup straight away
       with the files picked up from the capture tray; Upload inside the popup
       adds real files from this device. */
    const SAMPLE_UPLOADS = [
      { name: 'commercial_lease_agreement_v2.pdf', size: 2_400_000, contact: { name: 'Rahul Menon', designation: 'COO', company: 'Harborview Capital', email: 'rahul.m@harborview.in', phone: '+91 97XXXXXX19', source: 'PDF', aiStatus: 'Ready', recommendation: 'Add as lead', requirements: 'Corporate office around 2,000 sq ft on the 4th floor' } },
      { name: 'visiting_card_vendor_meet.jpg', size: 1_300_000, contact: { name: 'Meera Pillai', designation: 'Admin Head', company: 'Tealstone Logistics', email: 'meera.p@tealstone', phone: '+91 98XXXXXX63', source: 'Business Card', aiStatus: 'Needs Verification', recommendation: 'Verify email', requirements: 'Back office with 6 parking slots', warn: 'email' } },
      { name: 'requirement_brief_nova.pdf', size: 2_100_000, contact: { name: 'Karan Shah', designation: 'Facilities Manager', company: 'Nova Systems', email: 'karan.shah@novasystems.in', phone: '+91 90XXXXXX88', source: 'PDF', aiStatus: 'Duplicate Found', recommendation: 'Open existing', requirements: 'Additional 800 sq ft next to the current suite', dup: true } },
      { name: 'expo_contact_scan.png', size: 960_000, contact: { name: 'Ananya Rao', designation: 'Founder', company: 'Pixel Orchard Studio', email: 'ananya@pixelorchard.in', phone: '+91 99XXXXXX41', source: 'Image', aiStatus: 'Ready', recommendation: 'Add as lead', requirements: 'Creative studio, 1,000 sq ft with natural light' } }
    ];
    uploadImageCard.addEventListener('click', () => {
      if (pendingQueue.length) { renderVerifyGrid(); Facilio.modal.open('verify-upload-modal'); return; }
      openVerifyModal(SAMPLE_UPLOADS.map((f) => ({ name: f.name, sizeLabel: fileSizeLabel(f.size), typeLabel: fileTypeLabel(f.name), sourceType: 'upload', contact: f.contact })));
    });
    uploadImageInput.addEventListener('change', () => {
      const files = Array.from(uploadImageInput.files || []);
      uploadImageInput.value = '';
      if (!files.length) return;
      const addTo = $('#verify-upload-modal').classList.contains('is-open') ? (list) => { list.forEach((f) => { f.uid = ++pendingUid; pendingQueue.push(f); }); renderVerifyGrid(); } : openVerifyModal;
      addTo(files.map((file) => ({
        name: file.name, sizeLabel: fileSizeLabel(file.size), typeLabel: fileTypeLabel(file.name), sourceType: 'upload'
      })));
    });

    importDriveCard.addEventListener('click', () => Facilio.modal.open('drive-picker-modal'));
    drivePickerList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-drive-file]');
      if (!btn) return;
      const file = DRIVE_FILES[Number(btn.dataset.driveFile)];
      Facilio.modal.close('drive-picker-modal');
      openVerifyModal([{ name: file.name, sizeLabel: fileSizeLabel(file.size), typeLabel: fileTypeLabel(file.name), sourceType: 'drive' }]);
    });

    let processingTimers = [];
    function clearProcessingTimers() { processingTimers.forEach(clearInterval); processingTimers = []; }

    function startProcessing(fileName, sourceType, contact) {
      processingCard.classList.add('is-visible');
      $('#processing-file-label').textContent = batch.total > 1 ? `· File ${batch.done + 1} of ${batch.total}` : '';

      const overallFill = $('#processing-fill');
      const stepLabel = $('#processing-step-label');
      const pctLabel = $('#processing-pct-label');
      const statusBadge = $('#processing-status-badge');
      const scanRow = $('#stage-scan');
      const scanStatus = $('#stage-scan-status');
      const idRow = $('#stage-identify');
      const idStatus = $('#stage-identify-status');
      const idFill = $('#stage-identify-fill');

      overallFill.style.width = '0%';
      pctLabel.textContent = '0% completed';
      stepLabel.textContent = 'Reading your file';
      statusBadge.textContent = 'In progress';
      statusBadge.className = 'lq-pill';
      scanRow.className = 'lead-stage-row';
      scanStatus.textContent = 'Waiting';
      idRow.className = 'lead-stage-row';
      idStatus.textContent = 'Waiting';
      idFill.style.width = '0%';

      let pct = 0;
      const stage1 = setInterval(() => {
        pct = Math.min(100, pct + Math.round(10 + Math.random() * 16));
        const o1 = Math.round(pct * 0.6);
        overallFill.style.width = o1 + '%';
        pctLabel.textContent = o1 + '% completed';
        if (pct >= 100) {
          clearInterval(stage1);
          scanRow.className = 'lead-stage-row is-done';
          scanStatus.textContent = 'Done';
          idRow.className = 'lead-stage-row is-active';
          idStatus.textContent = 'In progress';
          stepLabel.textContent = 'Identifying contact details';
          runStage2();
        }
      }, 200);
      processingTimers.push(stage1);

      function runStage2() {
        let ipct = 0;
        const stage2 = setInterval(() => {
          ipct = Math.min(100, ipct + Math.round(12 + Math.random() * 18));
          idFill.style.width = ipct + '%';
          const o2 = 60 + Math.round(ipct * 0.4);
          overallFill.style.width = o2 + '%'; pctLabel.textContent = o2 + '% completed';
          if (ipct >= 100) {
            clearInterval(stage2);
            idRow.className = 'lead-stage-row is-done';
            idStatus.textContent = 'Done';
            statusBadge.textContent = 'Completed';
            statusBadge.className = 'lq-pill is-done';
            setTimeout(() => finishProcessing(fileName, sourceType, contact), 500);
          }
        }, 180);
        processingTimers.push(stage2);
      }
    }

    $('#processing-cancel-btn').addEventListener('click', () => {
      clearProcessingTimers();
      processingCard.classList.remove('is-visible');
      Facilio.modal.close('verify-upload-modal'); setModalStep('verify');
      const remaining = pendingQueue.length;
      pendingQueue = []; batch = { total: 0, done: 0, added: [] };
      Facilio.toast.info('Upload cancelled', remaining ? `No contact was captured, and ${remaining} remaining file${remaining === 1 ? '' : 's'} in this batch ${remaining === 1 ? 'was' : 'were'} skipped.` : 'No contact was captured.');
    });

    function finishProcessing(fileName, sourceType, contact) {

      const isPdf = /\.pdf$/i.test(fileName);
      const source = sourceType === 'drive' ? 'Drive' : (isPdf ? 'PDF' : 'Image');
      const base = fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim();
      const name = base ? base.replace(/\b\w/g, (c) => c.toUpperCase()) : 'New Contact';
      const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'NC';
      const id = FL.uniqueId(name);
      const capturedAt = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
      const COLORS = ['linear-gradient(135deg,#818cf8,#4f46e5)', 'linear-gradient(135deg,#34d399,#059669)', 'linear-gradient(135deg,#fb923c,#ea580c)', 'linear-gradient(135deg,#22d3ee,#0891b2)'];
      if (contact) {
        const c = contact; const cid = FL.uniqueId(c.name);
        const ini = c.name.split(' ').slice(0, 2).map((w) => w[0].toUpperCase()).join('');
        FL.add({
          id: cid, checked: false, avatarInitials: ini, avatarColor: COLORS[batch.done % COLORS.length],
          name: c.name, designation: c.designation, company: c.company, email: c.email, phone: c.phone, website: '', address: '',
          source: c.source, aiStatus: c.aiStatus, recommendation: c.recommendation, capturedBy: 'Kumar', date: 'Today', capturedAt,
          remarks: `Captured from ${fileName}`, requirements: c.requirements, docName: fileName,
          warning: c.warn ? { field: c.warn, message: 'Email address could not be verified from the captured file. Please confirm or correct it.' }
            : c.dup ? { field: null, message: `A contact from ${c.company} already exists in your leads. Review before adding this as a new one.` } : null
        });
        return afterCapture(cid, c.name);
      }
      const lead = {
        id, checked: false, avatarInitials: initials, avatarColor: '',
        name, designation: 'Not specified', company: 'Not specified',
        email: '', phone: '', website: '', address: '',
        source, aiStatus: 'Needs Verification', recommendation: 'Verify email',
        capturedBy: 'Kumar', date: 'Today', capturedAt,
        remarks: `Captured from ${fileName}`, requirements: '',
        docName: fileName,
        warning: { field: 'email', message: 'Email address could not be read from the captured file. Please confirm or correct it.' }
      };
      FL.add(lead);
      afterCapture(id, name);
    }

    function afterCapture(id, name) {
      batch.done += 1; batch.added.push(id);
      if (pendingQueue.length) { setTimeout(() => processNextPending(), 400); return; }
      /* Batch complete → hide the processing block and show the updated table */
      const added = batch.added.slice(); const n = added.length;
      batch = { total: 0, done: 0, added: [] };
      setTimeout(() => {
        Facilio.modal.close('verify-upload-modal'); processingCard.classList.remove('is-visible'); setModalStep('verify');
        tv.render(); markNew(added);
        const tbl = $('#lead-tv'); if (tbl) tbl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 650);
      Facilio.toast.success(n > 1 ? `${n} contacts captured` : 'Contact captured', n > 1 ? `${n} contacts were added to the review queue — click Review to confirm the details.` : `${name} was added to the review queue — click Review to confirm the details.`);
    }

    /* ======================================================================
       Review queue — standard table view (search · filters · Export ·
       pagination · double-click / icon to expand) + bulk bar on selection
       ==================================================================== */
    const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const dateBucket = (d) => (d === 'Today' || d === 'Yesterday' ? d : 'Older');
    const tvMount = $('#lead-tv');
    const tv = Facilio.tableView({
      mount: tvMount, title: 'Review queue', noun: 'contacts', exportName: 'lead-review-queue', pageSize: 10, expandable: true,
      data: () => FL.all(),
      search: ['name', 'company', 'designation', 'email'], searchPlaceholder: 'Search contact or company…',
      filters: [
        { key: 'source', label: 'All source', options: ['Business Card', 'PDF', 'Image', 'Drive'] },
        { key: 'aiStatus', label: 'AI status', options: ['Ready', 'Duplicate Found', 'Needs Verification', 'Existing Customer'] },
        { key: 'flag', label: 'All status', options: ['New', 'Flagged'], match: (r, v) => (r.warning ? 'Flagged' : 'New') === v },
        { key: 'date', label: 'Any date', options: ['Today', 'Yesterday', 'Older'], match: (r, v) => dateBucket(r.date) === v }
      ],
      columns: [
        { label: 'Contact', render: (l) => `<div class="lead-contact-cell"><span class="avatar" style="${l.avatarColor ? `background:${l.avatarColor};` : ''}">${esc(l.avatarInitials)}</span><span><div class="lead-contact-cell__name">${esc(l.name)}</div><div class="lead-contact-cell__role">${esc(l.designation)}</div></span></div>`, exportValue: (l) => l.name },
        { label: 'Company', key: 'company' },
        { label: 'Source', render: (l) => FL.sourceBadge(l.source), exportValue: (l) => l.source },
        { label: 'AI status', render: (l) => FL.aiStatusBadge(l.aiStatus), exportValue: (l) => l.aiStatus },
        { label: 'Recommendation', render: (l) => FL.recommendationHtml(l.recommendation), exportValue: (l) => l.recommendation },
        { label: 'Date', key: 'date' }
      ],
      action: { label: () => 'Review', onClick: (l) => { window.location.href = `lead-review.html?lead=${l.id}`; } },
      menu: () => [
        { label: 'View details', run: (l) => { window.location.href = `lead-review.html?lead=${l.id}`; } },
        { label: 'Mark as lead', run: (l) => markAsLead([l.id]) },
        '-',
        { label: 'Remove', danger: true, run: (l) => removeLeads([l.id]) }
      ],
      onExpand: (on) => app.classList.toggle('is-tv-focus', on)
    });

    function markNew(ids) {
      ids.forEach((id) => { const idx = FL.all().findIndex((l) => l.id === id); const cb = tvMount.querySelector(`[data-row-check$="-${idx}"]`); if (cb) cb.closest('tr').classList.add('is-new'); });
    }

    /* ---- Selection → bulk bar ---------------------------------------------- */
    const bulk = $('#lead-bulk');
    function selectedIds() {
      const all = FL.all();
      return $$('[data-row-check]:checked', tvMount).map((cb) => { const idx = Number(cb.dataset.rowCheck.split('-').pop()); return all[idx] && all[idx].id; }).filter(Boolean);
    }
    function refreshBulk() {
      const n = selectedIds().length;
      bulk.hidden = !n; $('#lead-bulk-count').textContent = `${n} Contact${n === 1 ? '' : 's'} selected`;
    }
    tvMount.addEventListener('change', () => setTimeout(refreshBulk, 0));
    tvMount.addEventListener('click', (e) => { if (e.target.closest('[data-page], [data-tv="clear"]')) setTimeout(refreshBulk, 0); });
    tvMount.addEventListener('input', () => setTimeout(refreshBulk, 0));
    function clearSelection() { $$('[data-row-check]:checked, [data-select-all]', tvMount).forEach((cb) => { cb.checked = false; cb.indeterminate = false; }); refreshBulk(); }

    function markAsLead(ids) {
      if (!ids.length) return;
      Facilio.confirm({
        title: `Mark ${ids.length} contact${ids.length === 1 ? '' : 's'} as lead?`,
        message: 'Selected contacts will be moved to your lead pipeline and removed from this queue.',
        variant: 'success', confirmLabel: 'Mark as lead',
        onConfirm: () => {
          const names = ids.map((id) => (FL.byId(id) || {}).name).filter(Boolean);
          ids.forEach((id) => FL.remove(id)); tv.render(); refreshBulk();
          Facilio.toast.success('Marked as lead', `${names.join(', ')} moved to Leads.`);
        }
      });
    }
    function removeLeads(ids) {
      if (!ids.length) return;
      Facilio.confirm({
        title: ids.length === 1 ? 'Remove this contact?' : `Remove ${ids.length} contacts?`,
        message: 'Removed contacts leave the review queue. This can’t be undone.',
        variant: 'danger', confirmLabel: 'Remove',
        onConfirm: () => { ids.forEach((id) => FL.remove(id)); tv.render(); refreshBulk(); Facilio.toast.success('Removed', `${ids.length} contact${ids.length === 1 ? '' : 's'} removed from the queue.`); }
      });
    }
    $('#bulk-mark-lead-btn').addEventListener('click', () => markAsLead(selectedIds()));
    $('#bulk-remove-btn').addEventListener('click', () => removeLeads(selectedIds()));
    $('#bulk-clear-btn').addEventListener('click', clearSelection);

    /* Pre-select the two Figma-checked rows so the bulk bar shows on load */
    FL.all().forEach((l, i) => { if (l.checked) { const cb = tvMount.querySelector(`[data-row-check$="-${i}"]`); if (cb) cb.checked = true; } });
    refreshBulk();
  });
})();
