import { firstValueFrom } from 'rxjs';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { SiteApiService } from '../data/site-api.service';
import { SiteSubmission } from '../data/site.models';

/** Which kind of request each website form sends (site_submissions.kind). */
const FORM_KINDS: [selector: string, kind: string][] = [
  ['.rd26-form', 'demo'],
  ['.pricing-form', 'pricing'],
  ['.hp26-foot__form', 'demo'],
  ['.footer-demo-form', 'demo'],
  ['.wbd-form', 'webinar'],
  ['.mira-hero-form', 'contact']
];

const PATH_KINDS: [prefix: string, kind: string][] = [
  ['/request-demo', 'demo'],
  ['/pricing', 'pricing'],
  ['/partners', 'partner'],
  ['/resources/cmms-roi-calculator', 'roi'],
  ['/webinar', 'webinar'],
  ['/events', 'event']
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sends every website form to POST /api/v1/site/submissions. Forms that post
 * to another service (the Mailchimp newsletter) are left alone. Each form gets
 * a hidden honeypot field, inline validation and a success message in place.
 */
export function attachSiteForms(root: HTMLElement, api: SiteApiService, pagePath: string): () => void {
  const abort = new AbortController();

  root.querySelectorAll<HTMLFormElement>('form').forEach(form => {
    const action = form.getAttribute('action');
    if (action && /^https?:/i.test(action)) return;

    form.setAttribute('novalidate', '');
    const honeypot = document.createElement('input');
    honeypot.type = 'text';
    honeypot.name = 'website';
    honeypot.tabIndex = -1;
    honeypot.autocomplete = 'off';
    honeypot.setAttribute('aria-hidden', 'true');
    honeypot.className = 'site-form-hp';
    form.appendChild(honeypot);

    form.addEventListener(
      'submit',
      event => {
        event.preventDefault();
        void send(form, api, pagePath, honeypot.value);
      },
      { signal: abort.signal }
    );
  });

  return () => abort.abort();
}

async function send(form: HTMLFormElement, api: SiteApiService, pagePath: string, honeypot: string) {
  clearMessages(form);
  const submission = collect(form, pagePath);
  submission.website = honeypot;

  const errors: [HTMLElement | null, string][] = [];
  if (!EMAIL.test(submission.email)) errors.push([findField(form, 'email'), 'Enter a valid business email.']);
  form.querySelectorAll<HTMLInputElement>('input[required], select[required], textarea[required]').forEach(field => {
    if (!field.value.trim() && field.type !== 'email') errors.push([field, 'This field is required.']);
  });
  if (errors.length) {
    errors.forEach(([field, message]) => markField(field, message));
    errors[0][0]?.focus();
    return;
  }

  const button = form.querySelector<HTMLButtonElement | HTMLInputElement>(
    'button[type="submit"], button:not([type]), input[type="submit"]'
  );
  const label = button instanceof HTMLButtonElement ? button.innerHTML : undefined;
  if (button) {
    button.disabled = true;
    if (button instanceof HTMLButtonElement) button.textContent = 'Sending…';
  }
  form.setAttribute('aria-busy', 'true');

  try {
    const result = await firstValueFrom(api.submit(submission));
    const success = document.createElement('p');
    success.className = 'site-form-message site-form-message--success';
    success.setAttribute('role', 'status');
    success.textContent = result.message;
    form.replaceChildren(success);
  } catch (error) {
    const fieldErrors = apiFieldErrors(error);
    Object.entries(fieldErrors).forEach(([name, message]) => markField(findField(form, name), message));
    const note = document.createElement('p');
    note.className = 'site-form-message site-form-message--error';
    note.setAttribute('role', 'alert');
    note.textContent = apiErrorMessage(error, 'We could not send the form. Please try again.');
    form.appendChild(note);
  } finally {
    form.removeAttribute('aria-busy');
    if (button && button.isConnected) {
      button.disabled = false;
      if (button instanceof HTMLButtonElement && label !== undefined) button.innerHTML = label;
    }
  }
}

/** Maps the inputs of any form (named, id-only or placeholder-only) onto the submission fields. */
function collect(form: HTMLFormElement, pagePath: string): SiteSubmission {
  const submission: SiteSubmission = {
    kind: kindOf(form, pagePath),
    formId: (form.getAttribute('class') ?? form.id ?? '').split(/\s+/)[0] || form.id || 'form',
    pagePath,
    email: '',
    fields: {}
  };

  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea').forEach(field => {
    if (field.classList.contains('site-form-hp')) return;
    const type = (field.getAttribute('type') ?? field.tagName).toLowerCase();
    if (['submit', 'button', 'reset', 'file', 'image'].includes(type)) return;
    if ((type === 'checkbox' || type === 'radio') && !(field as HTMLInputElement).checked) return;
    const value = field.value.trim();
    if (!value) return;

    const key = fieldKey(field);
    const hint = `${key} ${field.getAttribute('placeholder') ?? ''} ${labelText(field)}`.toLowerCase();

    if (type === 'email' || /e-?mail/.test(hint)) submission.email ||= value;
    else if (type === 'tel' || /phone|mobile/.test(hint)) submission.phone ||= value;
    else if (/first/.test(hint)) submission.firstName ||= value;
    else if (/last|surname/.test(hint)) submission.lastName ||= value;
    else if (/full.?name|^name\b|your name/.test(hint)) submission.fullName ||= value;
    else if (/company|organi[sz]ation|business name/.test(hint)) submission.company ||= value;
    else if (/source|hear about|how did/.test(hint)) submission.source ||= value;
    else if (field.tagName === 'TEXTAREA' || /message|comment|question/.test(hint)) submission.message ||= value;
    else if (type !== 'hidden' || key) submission.fields![key || `field${Object.keys(submission.fields!).length + 1}`] = value;
  });

  return submission;
}

function kindOf(form: HTMLFormElement, pagePath: string): string {
  const byClass = FORM_KINDS.find(([selector]) => form.matches(selector));
  if (byClass) return byClass[1];
  const byPath = PATH_KINDS.find(([prefix]) => pagePath === prefix || pagePath.startsWith(prefix + '/'));
  return byPath ? byPath[1] : 'contact';
}

function fieldKey(field: Element): string {
  const raw = field.getAttribute('name') || field.id || '';
  // rd26-firstName → firstName, hp26-foot-email → email, webinar-form-2 → ''
  return raw.replace(/^(rd26|hp26-foot|footer|webinar-form|mce)-/i, '').replace(/^\d+$/, '');
}

function labelText(field: HTMLElement): string {
  const id = field.id;
  const label = (id && field.ownerDocument.querySelector(`label[for="${CSS.escape(id)}"]`)) || field.closest('label');
  return label?.textContent?.trim() ?? '';
}

function findField(form: HTMLFormElement, name: string): HTMLElement | null {
  const wanted = name.toLowerCase();
  return (
    Array.from(form.querySelectorAll<HTMLInputElement>('input, select, textarea')).find(field => {
      const hint = `${fieldKey(field)} ${field.type}`.toLowerCase();
      return hint.includes(wanted) || (wanted === 'email' && field.type === 'email');
    }) ?? null
  );
}

function markField(field: HTMLElement | null, message: string) {
  if (!field) return;
  field.setAttribute('aria-invalid', 'true');
  const note = document.createElement('span');
  note.className = 'site-form-message site-form-message--field';
  note.setAttribute('role', 'alert');
  note.textContent = message;
  field.insertAdjacentElement('afterend', note);
  field.addEventListener('input', () => {
    field.removeAttribute('aria-invalid');
    note.remove();
  }, { once: true });
}

function clearMessages(form: HTMLFormElement) {
  form.querySelectorAll('.site-form-message').forEach(element => element.remove());
  form.querySelectorAll('[aria-invalid]').forEach(element => element.removeAttribute('aria-invalid'));
}
