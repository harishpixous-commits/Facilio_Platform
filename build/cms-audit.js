const { chromium } = require('playwright');
// usage: node build/cms-audit.js build/cms-paths.json [widths e.g. 1279,1200,900,768,601,390]
(async () => {
  const paths = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
  const widths = (process.argv[3] || '900,390').split(',').map(Number);
  const browser = await chromium.launch();
  const results = [];
  let idx = 0;
  let done = 0;
  const worker = async () => {
    const ctx = await browser.newContext({ viewport: { width: widths[0], height: 844 } });
    const page = await ctx.newPage();
    while (idx < paths.length) {
      const p = paths[idx++];
      let loaded = false;
      for (const width of widths) {
        try {
          await page.setViewportSize({ width, height: 844 });
          if (!loaded) {
            await page.goto('http://127.0.0.1:5143' + p, { waitUntil: 'domcontentloaded', timeout: 45000 });
            loaded = true;
          }
          await page.waitForTimeout(650);
          const got = await page.evaluate(() => {
            const vw = document.documentElement.clientWidth;
            const root = document.querySelector('.site-content');
            if (!root) return { count: 0, sw: document.documentElement.scrollWidth, sample: [] };
            const bad = [];
            const els = root.querySelectorAll('*');
            for (const el of els) {
              if (el.closest('.hp26, .cs26, .site-form-hp')) continue;
              const r = el.getBoundingClientRect();
              if (r.width < 2 || r.height < 2) continue;
              if (!(r.right > vw + 6 || r.left < -6)) continue;
              const cs = getComputedStyle(el);
              if (cs.position === 'fixed') continue;
              if (el.closest('.copy-feedback')) continue;
              if (el.classList.contains('copy-feedback')) continue;
              let clipped = false;
              let q = el.parentElement;
              while (q && q !== document.body && q !== root) {
                const qcs = getComputedStyle(q);
                if (/(hidden|auto|scroll|clip)/.test(qcs.overflowX)) { clipped = true; break; }
                q = q.parentElement;
              }
              if (clipped) continue;
              bad.push(el);
            }
            const set = new Set(bad);
            const top = bad.filter(el => { let q = el.parentElement; while (q && q !== root) { if (set.has(q)) return false; q = q.parentElement; } return true; });
            return {
              sw: document.documentElement.scrollWidth,
              count: bad.length,
              sample: top.slice(0, 4).map(el => {
                const r = el.getBoundingClientRect();
                return { tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 80), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) };
              })
            };
          });
          if (got.count > 0 || got.sw > width + 6) results.push({ p, width, count: got.count, sw: got.sw, top: got.sample });
        } catch (e) {
          results.push({ p, width, error: String(e).slice(0, 120) });
          loaded = false;
        }
      }
      done++;
      if (done % 10 === 0) console.error('progress', done, '/', paths.length);
    }
    await ctx.close();
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  results.sort((a, b) => (a.p + a.width).localeCompare(b.p + b.width));
  const outFile = process.argv[4];
  const text = results.map(r => JSON.stringify(r)).join('\n') + '\nDONE problematic ' + results.length + ' of ' + paths.length + ' pages x ' + widths.length + ' widths\n';
  if (outFile) require('fs').writeFileSync(outFile, text);
  console.log(text);
  await browser.close();
})();
