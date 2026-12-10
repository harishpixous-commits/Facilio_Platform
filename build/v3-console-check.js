const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const el = document.querySelector('.v3-suite');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'build/v3-shots/console-typing.png' });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'build/v3-shots/console-answer.png' });

  const state = await page.evaluate(() => ({
    typed: document.querySelector('.v3-console-me')?.textContent?.trim().slice(0, 40),
    rows: document.querySelectorAll('.v3-console-bubble li').length,
    scrollW: document.documentElement.scrollWidth
  }));
  console.log(JSON.stringify(state), 'errors:', errors.length, errors.slice(0, 4));
  await browser.close();
})();
