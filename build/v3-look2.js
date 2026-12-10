const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90); });
  await p.waitForTimeout(1500);
  await p.locator('.v3-hero').screenshot({ path: 'build/v3-shots/look-hero2.png' });
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1200);
  await p.locator('.v3-footer').screenshot({ path: 'build/v3-shots/look-footer2.png' });
  console.log('errors', errors.length);
  await b.close();
})();
