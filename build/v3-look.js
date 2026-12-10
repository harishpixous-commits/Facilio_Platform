const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  // Hero sits after the film; jump to it.
  await page.evaluate(() => {
    const el = document.querySelector('.v3-hero');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90);
  });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'build/v3-shots/look-hero.png' });

  await page.evaluate(() => {
    const el = document.querySelector('#modules');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80);
  });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'build/v3-shots/look-bento.png' });

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: 'build/v3-shots/look-footer.png' });

  const facts = await page.evaluate(() => ({
    window: !!document.querySelector('.v3-window'),
    bento: !!document.querySelector('.v3-bento'),
    lead: !!document.querySelector('.v3-bento-lead'),
    cards: document.querySelectorAll('.v3-bento .v3-card').length,
    scrollW: document.documentElement.scrollWidth
  }));
  console.log(JSON.stringify(facts), 'errors:', errors.length, errors.slice(0, 4));
  await browser.close();
})();
