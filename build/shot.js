const { chromium } = require('playwright');
// usage: node build/shot.js <path> <width> <outfile> [full|view] [waitMs] [scrollToSelector]
(async () => {
  const [url, widthS, out, mode = 'view', waitS = '2000', sel] = process.argv.slice(2);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: parseInt(widthS, 10), height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:5143' + url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(parseInt(waitS, 10));
  if (sel) {
    await page.evaluate(s => { const el = document.querySelector(s); if (el) el.scrollIntoView({ block: 'start' }); }, sel);
    await page.waitForTimeout(900);
  }
  if (mode === 'full') {
    await page.evaluate(async () => {
      const h = document.documentElement.scrollHeight;
      for (let y = 0; y < h; y += 700) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 70)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: out, fullPage: true });
  } else {
    await page.screenshot({ path: out });
  }
  await browser.close();
})();
