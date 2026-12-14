/** Screenshots the MCP diagram so the provider logos can be checked. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.v3-mcp-diagram', { timeout: 60000 });
  await page.locator('.v3-mcp-diagram').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  await page.locator('.v3-mcp-diagram').screenshot({ path: 'C:/tmp/v3-mcp-icons.png' });
  const info = await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('.v3-mcp-node'));
    return nodes.map((n) => {
      const el = n.querySelector('.v3-mcp-node-icon');
      const r = el.getBoundingClientRect();
      return {
        name: n.textContent.trim(),
        tag: el.tagName,
        src: el.getAttribute('src'),
        loaded: el.tagName === 'IMG' ? el.complete && el.naturalWidth > 0 : null,
        w: Math.round(r.width),
        h: Math.round(r.height)
      };
    });
  });
  console.log(JSON.stringify(info, null, 2));
  await browser.close();
})();
