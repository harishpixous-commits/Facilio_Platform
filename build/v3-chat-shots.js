/* Screenshot the chat launcher and the open panel on desktop and mobile. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  for (const [name, viewport] of [
    ['desk', { width: 1440, height: 900 }],
    ['mob', { width: 390, height: 844 }]
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForSelector('.v3-chat-btn', { timeout: 60000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `C:/tmp/v3-chat-${name}-1.png` });
    await page.click('.v3-chat-btn');
    await page.waitForTimeout(700);
    await page.screenshot({ path: `C:/tmp/v3-chat-${name}-2.png` });
    const box = await page.evaluate(() => {
      const p = document.querySelector('.v3-chat-panel');
      if (!p) return null;
      const r = p.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(innerWidth - r.right), bottom: Math.round(innerHeight - r.bottom), sw: document.documentElement.scrollWidth };
    });
    console.log(name, box, 'errors', errors);
    await context.close();
  }
  await browser.close();
})();
