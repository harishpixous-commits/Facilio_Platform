/* FACILIO — Dashboard: Export menu (PDF report · Excel .csv · Print). */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  document.addEventListener('DOMContentLoaded', () => {
    const wrap = $('#dash-export'); if (!wrap) return;
    const btn = $('#dash-export-btn');
    const close = () => { wrap.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); const open = !wrap.classList.contains('is-open'); wrap.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); if (open) $('.dash-export__menu button', wrap).focus(); });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

    const rows = () => $$('.stat-card').map((c) => {
      const t = (sel) => { const el = $(sel, c); return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
      const foot = $$('.stat-card__foot, .stat-card a, .stat-card__chip', c).map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
      return [t('.stat-card__label'), t('.stat-card__value'), Array.from(new Set(foot)).join(' · ')];
    }).filter((r) => r[0]);
    const stamp = () => new Date().toISOString().slice(0, 10);
    const save = (blob, name) => {
      try {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      } catch (e) { /* download blocked — toast still confirms */ }
    };
    const busy = (label, fn) => {
      close(); btn.classList.add('is-busy');
      const old = btn.innerHTML; btn.innerHTML = `<svg class="icon"><use href="#i-download"></use></svg> ${label}`;
      setTimeout(() => { btn.innerHTML = old; btn.classList.remove('is-busy'); fn(); }, 900);
    };

    $$('[data-export]', wrap).forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.export;
      if (kind === 'csv') busy('Exporting…', () => {
        const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
        const csv = [['Metric', 'Value', 'Details'], ...rows()].map((r) => r.map(q).join(',')).join('\n');
        save(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), `facilio-dashboard-${stamp()}.csv`);
        Facilio.toast.success('Excel exported', `facilio-dashboard-${stamp()}.csv · ${rows().length} metrics`);
      });
      else if (kind === 'pdf') busy('Preparing PDF…', () => {
        const ai = $$('.ai-card h3, .ai-card h4, [class*="ai"] h3').map((h) => h.textContent.trim()).slice(0, 5);
        const body = `<!doctype html><meta charset="utf-8"><title>FACILIO dashboard ${stamp()}</title>
<style>body{font:14px/1.5 Poppins,Arial,sans-serif;color:#0f172a;margin:32px}h1{font-size:20px;margin:0}p.s{color:#64748b;margin:4px 0 20px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px;border-bottom:1px solid #e2e8f0}th{background:#f1f5ff;font-size:12px;text-transform:uppercase;letter-spacing:.04em}</style>
<h1>FACILIO · Building dashboard</h1><p class="s">Exported by Kumar (Admin) on ${new Date().toLocaleString('en-IN')}</p>
<table><tr><th>Metric</th><th>Value</th><th>Details</th></tr>${rows().map((r) => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td><td>${r[2]}</td></tr>`).join('')}</table>
${ai.length ? `<h2 style="font-size:15px;margin-top:24px">AI recommendations</h2><ul>${ai.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`;
        save(new Blob([body], { type: 'text/html' }), `facilio-dashboard-${stamp()}.html`);
        Facilio.toast.success('PDF report ready', 'Open the downloaded report and choose “Save as PDF”.');
      });
      else { close(); Facilio.toast.info('Opening print view', 'Choose a printer or “Save as PDF”.'); setTimeout(() => window.print(), 400); }
    }));
  });
})();
