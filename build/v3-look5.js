const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await p.evaluate(() => { const el = document.querySelector('.v3-band'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40); });
  await p.waitForTimeout(2200);
  await p.screenshot({ path: 'build/v3-shots/l5-band.png' });
  const band = await p.evaluate(() => { const el = document.querySelector('.v3-band'); return { h: el.offsetHeight, art: document.querySelector('.v3-band-art').offsetHeight }; });
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); });
  await p.waitForTimeout(2200);
  await p.screenshot({ path: 'build/v3-shots/l5-hero.png' });
  console.log(JSON.stringify(band), 'errors', errors.length);
  await b.close();
})();
