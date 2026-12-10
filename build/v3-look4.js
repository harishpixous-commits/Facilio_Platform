const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); });
  await p.waitForTimeout(2600);
  await p.screenshot({ path: 'build/v3-shots/l4-hero.png' });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'build/v3-shots/l4-nav.png', clip: { x: 0, y: 0, width: 1440, height: 120 } });
  console.log('errors', errors.length);
  await b.close();
})();
