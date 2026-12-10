const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90); });
  await p.waitForTimeout(1500);
  await p.locator('.v3-hero').screenshot({ path: 'build/v3-shots/l3-hero.png' });
  await p.evaluate(() => { const el = document.querySelector('#stack'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60); });
  await p.waitForTimeout(1600);
  await p.locator('.v3-stack').screenshot({ path: 'build/v3-shots/l3-stack.png' });
  const font = await p.evaluate(() => getComputedStyle(document.querySelector('.v3-hero-copy h1')).fontFamily);
  console.log('h1 font:', font, 'errors:', errors.length, errors.slice(0, 3));
  await b.close();
})();
