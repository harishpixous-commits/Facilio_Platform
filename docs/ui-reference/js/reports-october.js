/* FACILIO — October 2026 overall report: chart, bars, table, export. Demo data. */
(function () {
  const $ = (s) => document.querySelector(s);
  const WEEKS = [['Week 1', '1–7 Oct', 9.4], ['Week 2', '8–14 Oct', 11.2], ['Week 3', '15–21 Oct', 10.1], ['Week 4', '22–28 Oct', 8.6], ['Week 5', '29–31 Oct', 3.3]];
  const TARGET = 10;
  const STATUS = [['Collected', 42.6, 'var(--color-success)', '✓'], ['Pending', 8.6, 'var(--color-warning)', '!'], ['Overdue', 2.1, 'var(--color-error)', '×']];
  const FUNNEL = [['New enquiry', 64], ['Contacted', 52], ['Site visit', 30], ['Quotation', 22], ['Won', 11]];
  const SOURCES = [['WhatsApp', 29], ['Instagram', 14], ['Email', 12], ['Walk-in', 9]];
  const BLD = [['Tower A · IT Park', 88, 18.4, 2.1], ['Tower B · Business Centre', 79, 12.6, 3.4], ['Skyline Mall', 74, 8.2, 2.4], ['Parking Block', 92, 3.4, 0.7]];
  const L = (v) => `₹${v.toFixed(1)}L`;

  function chart() {
    const W = 640, H = 240, pl = 36, pr = 8, pt = 18, pb = 28, max = 12;
    const iw = W - pl - pr, ih = H - pt - pb, slot = iw / WEEKS.length, bw = Math.min(56, slot * 0.5);
    const y = (v) => pt + ih - (v / max) * ih;
    let g = '';
    for (let v = 0; v <= max; v += 4) g += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const bars = WEEKS.map(([w, d, v], i) => {
      const x = pl + slot * i + (slot - bw) / 2, top = y(v), h = pt + ih - top, r = Math.min(4, h);
      return `<path class="bar" data-i="${i}" d="M${x},${pt + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${pt + ih} Z"/>
        <text class="axis" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${w}</text>
        <rect class="hit" data-i="${i}" x="${pl + slot * i}" y="${pt}" width="${slot}" height="${ih}"/>`;
    }).join('');
    const best = WEEKS.reduce((a, b, i) => (b[2] > WEEKS[a][2] ? i : a), 0);
    const bx = pl + slot * best + slot / 2;
    const el = $('#ro-chart');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by week in October 2026, highest ${L(WEEKS[best][2])} in ${WEEKS[best][0]}">${g}${bars}
      <line class="target" x1="${pl}" x2="${W - pr}" y1="${y(TARGET)}" y2="${y(TARGET)}"/>
      <text class="axis" x="${W - pr}" y="${y(TARGET) - 6}" text-anchor="end">Target ₹10L</text>
      <text class="val" x="${bx}" y="${y(WEEKS[best][2]) - 6}" text-anchor="middle">${L(WEEKS[best][2])}</text></svg><div class="ro-tip" id="ro-tip"></div>`;
    const tip = $('#ro-tip'), svg = el.querySelector('svg');
    const show = (i) => {
      const [w, d, v] = WEEKS[i], diff = v - TARGET;
      el.querySelectorAll('.bar').forEach((b) => b.classList.toggle('is-dim', Number(b.dataset.i) !== i));
      tip.innerHTML = `<b>${w} · ${d}</b>${L(v)} collected · ${diff >= 0 ? '+' : '−'}₹${Math.abs(diff).toFixed(1)}L vs target`;
      const k = svg.getBoundingClientRect().width / W;
      tip.style.left = `${(pl + slot * i + slot / 2) * k}px`; tip.style.top = `${y(v) * k}px`; tip.classList.add('is-on');
    };
    const hide = () => { tip.classList.remove('is-on'); el.querySelectorAll('.bar').forEach((b) => b.classList.remove('is-dim')); };
    el.querySelectorAll('.hit').forEach((h) => { h.addEventListener('mouseenter', () => show(Number(h.dataset.i))); h.addEventListener('mouseleave', hide); });
    $('#ro-chart-table tbody').innerHTML = WEEKS.map(([w, d, v]) => `<tr><td>${w} · ${d}</td><td><b>${L(v)}</b></td><td>${v >= TARGET ? '+' : '−'}₹${Math.abs(v - TARGET).toFixed(1)}L</td></tr>`).join('');
  }
  const fill = () => requestAnimationFrame(() => document.querySelectorAll('.ro-track i[data-w]').forEach((i) => { i.style.width = i.dataset.w + '%'; }));

  document.addEventListener('DOMContentLoaded', () => {
    chart();
    const tot = STATUS.reduce((a, s) => a + s[1], 0);
    $('#ro-status').innerHTML = STATUS.map(([n, v, c, sym]) => `<div class="ro-status__row"><div class="ro-status__top"><span><i class="ro-status__ico" style="background:${c}">${sym}</i>${n}</span><span><b>${L(v)}</b>&nbsp;· ${Math.round(v / tot * 100)}%</span></div><div class="ro-track"><i data-w="${v / tot * 100}" style="background:${c}"></i></div></div>`).join('');
    const bars = (arr, max) => arr.map(([n, v]) => `<div class="ro-bar"><span>${n}</span><div class="ro-track"><i data-w="${v / max * 100}"></i></div><b>${v}</b></div>`).join('');
    $('#ro-funnel').innerHTML = bars(FUNNEL, FUNNEL[0][1]);
    $('#ro-sources').innerHTML = bars(SOURCES, SOURCES[0][1]);
    $('#ro-bld').innerHTML = BLD.map(([n, o, r, d]) => `<tr><td><b>${n}</b></td><td><div class="ro-occ"><div class="ro-track"><i data-w="${o}"></i></div>${o}%</div></td><td class="num">${L(r)}</td><td class="num">${L(d)}</td></tr>`).join('') +
      `<tr><td><b>Total</b></td><td>82%</td><td class="num"><b>${L(BLD.reduce((a, b) => a + b[2], 0))}</b></td><td class="num"><b>${L(BLD.reduce((a, b) => a + b[3], 0))}</b></td></tr>`;
    fill();

    $('#ro-table-toggle').addEventListener('click', (e) => {
      const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
      e.currentTarget.setAttribute('aria-pressed', String(on)); e.currentTarget.textContent = on ? 'Chart view' : 'Table view';
      $('#ro-chart').hidden = on; $('#ro-chart-table').hidden = !on;
    });
    $('#ro-month').addEventListener('change', (e) => {
      if (e.target.value !== 'oct') { Facilio.toast.info('Only October is ready', 'This prototype has data for October 2026 only.'); e.target.value = 'oct'; }
    });
    $('#ro-export').addEventListener('click', () => {
      const rows = [['Section', 'Item', 'Value'],
        ...WEEKS.map((w) => ['Revenue by week', `${w[0]} (${w[1]})`, L(w[2])]),
        ...STATUS.map((s) => ['Collection status', s[0], L(s[1])]),
        ...FUNNEL.map((f) => ['Lead funnel', f[0], f[1]]),
        ...SOURCES.map((f) => ['Lead sources', f[0], f[1]]),
        ...BLD.map((b) => ['Buildings', b[0], `${b[1]}% · ${L(b[2])} revenue · ${L(b[3])} dues`])];
      const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'facilio-report-october-2026.csv'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) {}
      Facilio.toast.success('Report exported', 'facilio-report-october-2026.csv downloaded.');
    });
  });
})();
