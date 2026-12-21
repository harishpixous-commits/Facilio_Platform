// Captures the top of every public v3 page at desktop + mobile for the brand pass.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROUTES = ['/', '/platform', '/platform-overview', '/demos', '/solutions', '/pricing', '/customers', '/company', '/about', '/contact', '/request-demo', '/integrations', '/security', '/roi', '/careers', '/partners', '/resources', '/video-library'];
const WIDTHS = (process.argv[2] || '1440').split(',').map(Number);
const OUT = path.join(__dirname, 'v3-shots');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    for (const r of ROUTES) {
      const name = r === '/' ? 'home' : r.slice(1);
      try {
        await page.goto('http://127.0.0.1:5143' + r, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForSelector('app-root .v3', { timeout: 20000 });
        await page.waitForTimeout(1400);
        // Report computed style of the route hero to prove consistency.
        const info = await page.evaluate(() => {
          const root = document.querySelector('.v3');
          const h1 = document.querySelector('.v3-page-hero h1, .v3-demos-hero h1, .v3-hero h1, .v3-film-hero h1');
          if (!root || !h1) return null;
          const rs = getComputedStyle(root);
          const hs = getComputedStyle(h1);
          const hero = h1.closest('section');
          const bg = hero ? getComputedStyle(hero).backgroundColor : '';
          return {
            font: rs.fontFamily.split(',')[0],
            ink: rs.getPropertyValue('--ink').trim(),
            blue: rs.getPropertyValue('--blue').trim(),
            h1Font: hs.fontFamily.split(',')[0],
            h1Size: hs.fontSize,
            h1Weight: hs.fontWeight,
            heroBg: bg,
            heroClass: hero ? hero.className : '',
            title: document.title,
            scrollH: document.documentElement.scrollHeight,
          };
        });
        console.log(JSON.stringify({ route: r, w, info }));
        await page.screenshot({ path: path.join(OUT, `brand-${name}-${w}.png`) });
      } catch (e) {
        console.log(JSON.stringify({ route: r, w, error: String(e).slice(0, 200) }));
      }
    }
    await ctx.close();
  }
  await browser.close();
})();
