const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errors = [];
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); });
  await p.waitForTimeout(2000);
  await p.screenshot({ path: 'build/v3-shots/l6-hero.png' });
  await p.close();

  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  m.on('pageerror', (e) => errors.push('m ' + e.message));
  await m.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await m.waitForTimeout(1200);
  await m.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await m.evaluate(() => { const el = document.querySelector('.v3-band'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 20); });
  await m.waitForTimeout(1800);
  await m.screenshot({ path: 'build/v3-shots/l6-m-band.png' });
  await m.evaluate(() => { const el = document.querySelector('#stack'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 20); });
  await m.waitForTimeout(1800);
  await m.screenshot({ path: 'build/v3-shots/l6-m-stack.png' });
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('mobile overflow', ov, 'errors', errors.length);
  await b.close();
})();
