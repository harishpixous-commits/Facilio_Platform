const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const before = await p.evaluate(() => ({ y: window.scrollY, hero: document.querySelector('.v3-hero').getBoundingClientRect().top }));
  await p.evaluate(() => { const el = document.querySelector('.v3-hero'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); });
  await p.waitForTimeout(2200);
  const after = await p.evaluate(() => ({
    y: window.scrollY,
    hero: Math.round(document.querySelector('.v3-hero').getBoundingClientRect().top),
    nav: Math.round(document.querySelector('.v3-nav').getBoundingClientRect().top),
    progress: Math.round(document.querySelector('.v3-progress').getBoundingClientRect().top),
    mainTransform: getComputedStyle(document.querySelector('.v3-main > *')).translate,
    bodyH: document.body.scrollHeight
  }));
  console.log(JSON.stringify({ before, after }));
  await p.screenshot({ path: 'build/v3-shots/diag-hero.png' });
  await b.close();
})();
