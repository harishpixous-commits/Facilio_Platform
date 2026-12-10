const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  const shot = async (path, name, scrollTo, wait = 1400) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
    page.on('pageerror', (e) => errors.push(name + ' pageerror: ' + e.message));
    await page.goto('http://127.0.0.1:4200' + path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);
    if (scrollTo) {
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40);
      }, scrollTo);
      await page.waitForTimeout(wait);
    }
    await page.screenshot({ path: `build/v3-shots/${name}.png` });
    await page.close();
  };

  await shot('/', 'r-hero', null);
  await shot('/', 'r-band', '.v3-band');
  await shot('/', 'r-quote', '.v3-quote');
  await shot('/pricing', 'r-pricing', null);
  await shot('/platform', 'r-platform', null);
  await shot('/company', 'r-company', null);

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  mobile.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  await mobile.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await mobile.waitForTimeout(1200);
  await mobile.evaluate(() => {
    const el = document.querySelector('#ai');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 20);
  });
  await mobile.waitForTimeout(1500);
  await mobile.screenshot({ path: 'build/v3-shots/r-mobile-ai.png' });
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log('mobile overflow:', overflow, 'errors:', errors.length, errors.slice(0, 5));
  await mobile.close();
  await browser.close();
})();
