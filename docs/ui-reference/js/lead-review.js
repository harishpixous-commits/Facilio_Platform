/* ==========================================================================
   FACILIO — Lead Review screen (16 · System - contact upload)

   Reached from the review queue (lead-upload.html) via a "Review" button,
   e.g. lead-review.html?lead=kumar-r — same cross-page convention already
   used by companies.html -> company-detail.html (URLSearchParams + a
   .byId() lookup against a shared seeded dataset, see js/companies.js).

   New interaction concept (not in Figma, per explicit request): clicking
   "View full image" opens a popup with the two captured card images on the
   left and a drag-to-select crop/marker editor on the right; Scan runs a
   progress popup, then returns to this same Contact details screen with a
   genuine state change — whichever AI finding this lead was flagged with
   (a misread field, or a duplicate/existing-customer match) actually
   clears, rather than the popup being a dead end. Which finding clears is
   data-driven per lead (see js/leads-data.js `warning`), not hardcoded to
   one lead/field the way the first pass of this module was.
   ========================================================================== */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  document.addEventListener('DOMContentLoaded', () => {
    const app = $('#lead-review-app');
    if (!app) return;

    const FL = window.FacilioLeads;
    const params = new URLSearchParams(window.location.search);
    const lead = (FL && (FL.byId(params.get('lead')) || FL.byId('arun-kumar'))) || {
      id: 'arun-kumar', name: 'Arun Kumar', designation: 'Operations Manager', company: 'ABC Technologies',
      email: 'arun@abc.com', phone: '+91 98XXXXXX21', website: 'abc.com', address: 'Coimbatore, Tamil Nadu',
      source: 'Business Card', remarks: '', requirements: '', docName: 'business-card-captured.jpg',
      avatarInitials: 'AK', avatarColor: '', warning: null
    };

    /* ---- Populate Contact details + Requirements from the lead record --- */
    document.title = `FACILIO — Lead upload — ${lead.name}`;
    $('#lead-breadcrumb-current').textContent = lead.name;
    $('#lead-review-title').textContent = `Lead upload — ${lead.name}`;
    $('#lead-name').value = lead.name || '';
    $('#lead-designation').value = lead.designation || '';
    $('#lead-company').value = lead.company || '';
    $('#lead-email').value = lead.email || '';
    $('#lead-phone').value = lead.phone || '';
    $('#lead-website').value = lead.website || '';
    $('#lead-address').value = lead.address || '';
    $('#lead-source').value = lead.source || 'Business Card';
    $('#lead-remarks').value = lead.remarks || '';
    $('#lead-requirements').value = lead.requirements || '';
    ['#source-doc-avatar', '#crop-thumb-avatar-1', '#crop-canvas-avatar'].forEach((sel) => {
      $(sel).textContent = lead.avatarInitials || 'NA';
    });
    $('#crop-thumb-avatar-2').textContent = lead.avatarInitials || 'NA';

    /* ---- Data-driven banner: either one field gets a warning border +
       hint (Company/Email today, extensible to any field id below), or —
       for findings that aren't about one field, like a likely duplicate or
       an existing-customer match — the whole card gets a top banner
       (reuses .warning-banner from css/spaces.css). Scanning genuinely
       resolves whichever one this lead has. -------------------------------- */
    const FIELD_LABELS = { company: 'Company', email: 'Email' };
    let scanResultMessage = 'Card details already match what’s on file — no changes needed.';

    function applyWarning() {
      const w = lead.warning;
      if (!w) return;
      if (w.field) {
        const field = $(`#lead-${w.field}-field`);
        const hint = $(`#lead-${w.field}-hint`);
        if (field && hint) {
          field.classList.add('field-input--warning');
          hint.classList.remove('is-cleared');
          hint.querySelector('span').textContent = w.message;
        }
        scanResultMessage = `${FIELD_LABELS[w.field] || 'Field'} was re-read from the selected area and looks correct now.`;
      } else {
        const banner = $('#lead-card-banner');
        banner.style.display = 'flex';
        $('#lead-card-banner-title').textContent = lead.aiStatus === 'Existing Customer' ? 'Existing customer match' : 'Possible duplicate';
        $('#lead-card-banner-message').textContent = ' ' + w.message;
        scanResultMessage = lead.aiStatus === 'Existing Customer'
          ? 'Re-checked against your customer list — this still looks like the same account.'
          : 'Re-checked against your existing leads — this still looks like a duplicate.';
      }
    }
    applyWarning();

    function clearWarning() {
      const w = lead.warning;
      if (!w) { Facilio.toast.info('Nothing to clear', 'This lead has no AI findings flagged.'); return; }
      if (w.field) {
        const field = $(`#lead-${w.field}-field`);
        const hint = $(`#lead-${w.field}-hint`);
        field.classList.remove('field-input--warning');
        hint.classList.add('is-cleared');
        Facilio.toast.success('Scan complete', `${FIELD_LABELS[w.field] || 'Field'} was re-read from the selected area and looks correct now.`);
      } else {
        $('#lead-card-banner').style.display = 'none';
        Facilio.toast.success('Scan complete', lead.aiStatus === 'Existing Customer'
          ? 'Dismissed — treating this as a separate, new lead.'
          : 'No duplicate found this time — treating this as a distinct contact.');
      }
    }

    /* ---- Document state (the "source document" attached to this lead) -- */
    const doc = {
      attached: true,
      replaced: false,
      dataUrl: null,
      name: lead.docName || 'captured-document.jpg'
    };

    const preview = $('#source-doc-preview');
    const previewGfx = preview.innerHTML;
    const metaEl = $('#source-doc-meta-text');
    const badgeEl = $('#source-doc-badge');
    const viewFullBtns = $$('[data-view-full]');
    const reuploadInput = $('#reuploadInput');

    badgeEl.innerHTML = FL ? FL.sourceBadge(lead.source || 'Business Card') : '';

    function renderDoc() {
      if (!doc.attached) {
        preview.classList.add('is-removed');
        preview.innerHTML = `<div class="source-doc-empty"><svg class="icon"><use href="#i-file-text"></use></svg><span>No document attached</span></div>`;
        viewFullBtns.forEach((b) => { b.disabled = true; });
        metaEl.textContent = 'Removed';
        return;
      }
      preview.classList.remove('is-removed');
      viewFullBtns.forEach((b) => { b.disabled = false; });
      if (doc.dataUrl) {
        preview.innerHTML = `<img src="${doc.dataUrl}" alt="Captured document" style="width:100%;height:100%;object-fit:cover;" /><div class="source-doc-preview__zoom"><svg class="icon" style="width:14px;height:14px;color:#fff;"><use href="#i-eye"></use></svg></div>`;
      } else {
        preview.innerHTML = previewGfx;
      }
      metaEl.textContent = doc.replaced ? 'Replaced just now' : (lead.capturedAt || '—');
    }
    renderDoc();

    /* ---- View full image -> crop/scan editor modal ---------------------- */
    viewFullBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!doc.attached) return;
        resetSelection();
        Facilio.modal.open('crop-scan-modal');
      });
    });

    /* Card-gallery thumb switching (purely which card is loaded into the
       right-hand editor canvas — a real, visible change, not cosmetic). */
    const canvasCard = $('#crop-canvas-card');
    $$('.crop-gallery__item').forEach((item) => {
      item.addEventListener('click', () => {
        $$('.crop-gallery__item').forEach((i) => i.classList.remove('is-active'));
        item.classList.add('is-active');
        const isCard2 = item.dataset.cardThumb === '2';
        canvasCard.querySelector('.avatar').style.background = isCard2
          ? 'linear-gradient(135deg,#30bc37,#1d8a22)'
          : (lead.avatarColor || '');
        resetSelection();
      });
    });

    /* ---- Drag-to-select crop/marker tool -------------------------------- */
    const canvas = $('#crop-canvas');
    const selection = $('#crop-selection');
    const dimsLabel = $('#crop-dims');
    let dragging = false;
    let startX = 0, startY = 0;
    let hasSelection = false;

    function resetSelection() {
      hasSelection = false;
      selection.classList.remove('is-active');
      selection.style.width = '0px';
      selection.style.height = '0px';
      dimsLabel.textContent = 'No area selected yet';
    }
    $('#crop-reset').addEventListener('click', resetSelection);

    function pointFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
      const y = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
      return { x, y, rect };
    }

    canvas.addEventListener('mousedown', (e) => {
      dragging = true;
      const p = pointFromEvent(e);
      startX = p.x; startY = p.y;
      selection.classList.add('is-active');
      selection.style.left = startX + 'px';
      selection.style.top = startY + 'px';
      selection.style.width = '0px';
      selection.style.height = '0px';
      e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const p = pointFromEvent(e);
      const left = Math.min(p.x, startX);
      const top = Math.min(p.y, startY);
      const w = Math.abs(p.x - startX);
      const h = Math.abs(p.y - startY);
      selection.style.left = left + 'px';
      selection.style.top = top + 'px';
      selection.style.width = w + 'px';
      selection.style.height = h + 'px';
      const pct = (v, total) => Math.round((v / total) * 100);
      dimsLabel.textContent = `Selection: ${pct(w, p.rect.width)}% × ${pct(h, p.rect.height)} of the card`;
      hasSelection = w > 8 && h > 8;
    });
    document.addEventListener('mouseup', () => { dragging = false; });

    /* ---- Scan -> progress popup -> back to this screen with real state -- */
    $('#scan-btn').addEventListener('click', () => {
      if (!hasSelection) {
        Facilio.toast.warning('Draw a selection first', 'Drag on the card image to mark the area you want re-scanned.');
        return;
      }
      Facilio.modal.close('crop-scan-modal');
      runScan();
    });

    function runScan() {
      Facilio.modal.open('scan-progress-modal');
      const fill = $('#scan-progress-fill');
      const pctEl = $('#scan-progress-pct');
      let pct = 0;
      fill.style.width = '0%';
      pctEl.textContent = '0%';
      const timer = setInterval(() => {
        pct = Math.min(100, pct + Math.round(8 + Math.random() * 14));
        fill.style.width = pct + '%';
        pctEl.textContent = pct + '%';
        if (pct >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            Facilio.modal.close('scan-progress-modal');
            clearWarning();
          }, 320);
        }
      }, 220);
    }

    /* ---- Re-upload (real file picker, real preview swap) ---------------- */
    $('#reuploadBtn').addEventListener('click', () => reuploadInput.click());
    reuploadInput.addEventListener('change', () => {
      const file = reuploadInput.files && reuploadInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        doc.attached = true;
        doc.replaced = true;
        doc.dataUrl = reader.result;
        doc.name = file.name;
        renderDoc();
        Facilio.toast.success('Document replaced', `${file.name} is now the source document for this lead.`);
      };
      reader.readAsDataURL(file);
      reuploadInput.value = '';
    });

    /* ---- Remove / cancel the source document ----------------------------- */
    $('#removeDocBtn').addEventListener('click', () => {
      if (!doc.attached) { Facilio.toast.info('Already removed', 'This lead has no source document attached.'); return; }
      Facilio.confirm({
        title: 'Remove source document?',
        message: 'This card image will no longer be attached to this lead. This can’t be undone.',
        variant: 'danger',
        confirmLabel: 'Remove',
        onConfirm: () => {
          doc.attached = false;
          doc.dataUrl = null;
          doc.replaced = false;
          renderDoc();
          Facilio.toast.success('Document removed', 'The source document was removed from this lead.');
        }
      });
    });
    $('#cancelDocBtn').addEventListener('click', () => {
      if (!doc.attached || doc.replaced) {
        doc.attached = true;
        doc.dataUrl = null;
        doc.replaced = false;
        renderDoc();
        Facilio.toast.info('Reverted', 'Restored the original captured document.');
      } else {
        Facilio.toast.info('Nothing to cancel', 'The original captured document is already in place.');
      }
    });

    /* ---- Header actions: Save draft / Move to lead (Figma header-row
       buttons, node 894:16804/894:16808 — replacing the earlier bottom
       Cancel/Move-to-Lead bar, which didn't match the source screen and
       had no real "discard" concept in Figma to begin with). ------------- */

    /* Writes whatever is currently in the form back onto the shared lead
       record, so a genuine edit here (not just AI-flagged fields) survives
       navigating away and back — a real save, not a cosmetic one. */
    function writeFieldsBackToLead() {
      lead.name = $('#lead-name').value.trim();
      lead.designation = $('#lead-designation').value.trim();
      lead.company = $('#lead-company').value.trim();
      lead.email = $('#lead-email').value.trim();
      lead.phone = $('#lead-phone').value.trim();
      lead.website = $('#lead-website').value.trim();
      lead.address = $('#lead-address').value.trim();
      lead.source = $('#lead-source').value;
      lead.remarks = $('#lead-remarks').value;
      lead.requirements = $('#lead-requirements').value;
    }

    $('#saveDraftBtn').addEventListener('click', () => {
      writeFieldsBackToLead();
      badgeEl.innerHTML = FL ? FL.sourceBadge(lead.source || 'Business Card') : '';
      Facilio.toast.success('Draft saved', `Changes to ${lead.name || 'this contact'} were saved to the review queue.`);
    });

    $('#moveToLeadBtn').addEventListener('click', () => {
      const name = $('#lead-name').value.trim();
      const company = $('#lead-company').value.trim();
      if (!name || !company) {
        Facilio.toast.warning('Missing details', 'Full Name and Company are required before this can move to Leads.');
        return;
      }
      Facilio.confirm({
        title: `Move ${name} to Leads?`,
        message: `${name} at ${company} will be added to your lead pipeline and removed from this review queue.`,
        variant: 'success',
        confirmLabel: 'Move to lead',
        onConfirm: () => {
          writeFieldsBackToLead();
          if (FL) FL.remove(lead.id);
          Facilio.toast.success('Lead created', `${name} was moved to Leads.`);
          setTimeout(() => { window.location.href = 'lead-upload.html'; }, 700);
        }
      });
    });

    /* ---- "Add another field" — honestly labelled as not wired up yet,
       same pattern as Search AI / the queue's PDF export. --------------- */
    $('#addFieldLink').addEventListener('click', () => {
      Facilio.toast.info('Add another field', 'Alternate phone, LinkedIn, GST and other fields aren’t available in this prototype yet.');
    });
  });
})();
