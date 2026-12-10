/* Records the live facilio.com page: section outline, type, colour and motion. */
const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('https://facilio.com/', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);

  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 220));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);

  const outline = await page.evaluate(() => {
    const pick = (el) => {
      const cs = getComputedStyle(el);
      return {
        tag: el.tagName,
        cls: (el.className || '').toString().slice(0, 70),
        text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 110),
        bg: cs.backgroundColor,
        color: cs.color,
        font: cs.fontFamily.split(',')[0],
        size: cs.fontSize,
        weight: cs.fontWeight,
        height: el.offsetHeight,
        position: cs.position,
        radius: cs.borderRadius
      };
    };

    const sections = Array.from(document.querySelectorAll('section, header, footer, main > div'))
      .filter((s) => s.offsetHeight > 120)
      .slice(0, 40)
      .map((s) => {
        const head = s.querySelector('h1, h2, h3');
        return { ...pick(s), heading: head ? head.textContent.trim().replace(/\s+/g, ' ').slice(0, 90) : '' };
      });

    const animated = Array.from(document.querySelectorAll('*'))
      .filter((el) => {
        const cs = getComputedStyle(el);
        return cs.animationName !== 'none' || (cs.transitionDuration !== '0s' && cs.transitionProperty !== 'all');
      })
      .slice(0, 80)
      .map((el) => {
        const cs = getComputedStyle(el);
        return {
          cls: (el.className || '').toString().slice(0, 60),
          anim: cs.animationName,
          dur: cs.animationDuration,
          trans: `${cs.transitionProperty} ${cs.transitionDuration} ${cs.transitionTimingFunction}`,
          transform: cs.transform.slice(0, 40)
        };
      });

    const headings = Array.from(document.querySelectorAll('h1, h2')).slice(0, 30).map(pick);
    const fonts = Array.from(new Set(Array.from(document.querySelectorAll('h1,h2,h3,p,a,button')).slice(0, 300).map((e) => getComputedStyle(e).fontFamily)));
    const body = getComputedStyle(document.body);

    return { title: document.title, fonts, bodyBg: body.backgroundColor, bodyColor: body.color, sections, headings, animated };
  });

  fs.mkdirSync('build/live', { recursive: true });
  fs.writeFileSync('build/live/home.json', JSON.stringify(outline, null, 1));

  const total = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 0; i < 9; i += 1) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((total - 900) * (i / 8)));
    await page.waitForTimeout(1100);
    await page.screenshot({ path: `build/live/home-${i}.png` });
  }

  console.log('height', total, 'errors', errors.length, errors.slice(0, 3));
  await browser.close();
})();
