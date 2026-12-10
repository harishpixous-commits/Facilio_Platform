const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  const box = await p.evaluate(() => {
    const el = document.querySelector('#ai');
    const cs = getComputedStyle(el);
    return { rect: el.getBoundingClientRect().toJSON(), width: cs.width, docW: document.documentElement.clientWidth, scrollW: document.documentElement.scrollWidth };
  });
  console.log(JSON.stringify(box));
  await p.evaluate(() => { const el = document.querySelector('#ai'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80); });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: 'build/v3-shots/ai-view.png' });
  await p.evaluate(() => { const el = document.querySelector('.v3-suite'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40); });
  await p.waitForTimeout(1400);
  await p.screenshot({ path: 'build/v3-shots/suite-view.png' });
  await b.close();
})();
