const { chromium } = require('playwright');
const fs = require('fs');
const outDir = 'build/v3-shots';
fs.mkdirSync(outDir, { recursive: true });
const base = 'http://127.0.0.1:5143';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  // 1. platform page
  await page.goto(base + '/platform', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(800);
  const plat = await page.evaluate(() => ({
    hasAi: !!document.getElementById('ai'),
    hasModules: !!document.getElementById('modules'),
    agents: document.querySelectorAll('#ai .plat-agent').length,
    modules: document.querySelectorAll('#modules .plat-module').length,
    title: document.title,
    height: document.documentElement.scrollHeight
  }));
  console.log('platform', JSON.stringify(plat));
  await page.screenshot({ path: outDir + '/platform-top-1440.png' });
  await page.evaluate(() => document.getElementById('ai').scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: outDir + '/platform-ai-1440.png' });
  await page.evaluate(() => window.scrollTo(0, 0));

  // 2. chat pill -> /platform#ai smooth scroll
  await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(500);
  await page.click('.v3-chat-btn');
  await page.waitForTimeout(400);
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label'));
  await page.click('.v3-chat-pill.is-dark');
  await page.waitForTimeout(150);
  const midScroll = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(1600);
  const after = await page.evaluate(() => {
    const el = document.getElementById('ai');
    const r = el ? el.getBoundingClientRect() : null;
    return { url: location.pathname + location.hash, scrollY: Math.round(window.scrollY), aiTop: r ? Math.round(r.top) : null };
  });
  console.log('chatFocus', focused, 'midScroll', Math.round(midScroll), 'after', JSON.stringify(after));
  await page.screenshot({ path: outDir + '/platform-ai-from-chat.png' });

  // 3. clean route change goes back to top
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(200);
  await page.click('.v3-brand');
  await page.waitForTimeout(1200);
  const topAfterNav = await page.evaluate(() => ({ y: window.scrollY, path: location.pathname }));
  console.log('topAfterNav', JSON.stringify(topAfterNav));

  // 4. footer anchor Modules
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(400);
  await page.click('.v3-footer-col a[href="/platform#modules"]');
  await page.waitForTimeout(1800);
  const footerNav = await page.evaluate(() => {
    const el = document.getElementById('modules');
    const r = el ? el.getBoundingClientRect() : null;
    return { url: location.pathname + location.hash, top: r ? Math.round(r.top) : null };
  });
  console.log('footerNav', JSON.stringify(footerNav));

  console.log('console errors', JSON.stringify(errors.slice(0, 8)));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
