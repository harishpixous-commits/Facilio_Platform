const { chromium } = require('playwright');
const fs = require('fs');

const OUT = 'build/v3-shots';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('page: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  console.log('badge present:', await page.locator('.v3-brand-tag').count());
  console.log('hero shot:', await page.screenshot({ path: OUT + '/anim-hero.png' }));

  await page.evaluate(() => window.scrollTo(0, 1300));
  await page.waitForTimeout(500);
  const progress = await page.evaluate(() => getComputedStyle(document.querySelector('.v3-progress span')).transform);
  console.log('progress transform at 1300px:', progress);

  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += 420) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(110);
  }
  await page.waitForTimeout(700);

  const stats = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll('.v3-anim'));
    const hidden = all.filter((el) => !el.classList.contains('is-in')).length;
    const counterEls = Array.from(document.querySelectorAll('[data-v3-count]')).map((el) => el.textContent);
    return { anim: all.length, stillHidden: hidden, counters: counterEls };
  });
  console.log('reveal stats:', JSON.stringify(stats));

  await page.evaluate(() => document.getElementById('clarity').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(1100);
  await page.screenshot({ path: OUT + '/anim-clarity.png' });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/anim-hero-settled.png' });
  await page.screenshot({ path: OUT + '/anim-full.png', fullPage: true });

  for (const path of ['/platform', '/solutions', '/pricing', '/customers', '/company', '/request-demo']) {
    await page.goto('http://127.0.0.1:4200' + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const all = Array.from(document.querySelectorAll('.v3-anim'));
      return { anim: all.length, in: all.filter((el) => el.classList.contains('is-in')).length };
    });
    console.log(path, JSON.stringify(r));
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const mp = await mobile.newPage();
  mp.on('pageerror', (e) => errors.push('mobile page: ' + e.message));
  await mp.goto('http://127.0.0.1:4200/', { waitUntil: 'networkidle' });
  await mp.waitForTimeout(500);
  const mOverflow = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await mp.evaluate(() => document.getElementById('clarity').scrollIntoView());
  await mp.waitForTimeout(900);
  await mp.screenshot({ path: OUT + '/anim-mobile-clarity.png' });
  console.log('mobile overflow px:', mOverflow);

  console.log('errors:', errors.length ? JSON.stringify(errors) : 'none');
  await browser.close();
})();
