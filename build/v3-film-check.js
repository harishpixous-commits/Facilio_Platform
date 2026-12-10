const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });

  const film = page.locator('[data-v3-film]');
  const count = await film.count();
  console.log('film sections:', count);

  const info = await page.evaluate(() => {
    const el = document.querySelector('[data-v3-film]');
    const v = el.querySelector('video');
    return {
      height: el.offsetHeight,
      sticky: getComputedStyle(el.querySelector('.v3-film-hero-stage')).position,
      top: el.getBoundingClientRect().top,
      src: v.currentSrc,
      ready: v.readyState,
      duration: v.duration,
      muted: v.muted,
      at: v.currentTime
    };
  });
  console.log('film info:', JSON.stringify(info));

  await page.waitForFunction(() => {
    const v = document.querySelector('[data-v3-film] video');
    return v && v.readyState >= 2 && v.duration > 1;
  }, null, { timeout: 30000 });

  // Scroll to the start of the film.
  const top = await page.evaluate(() => {
    const el = document.querySelector('[data-v3-film]');
    return el.getBoundingClientRect().top + window.scrollY;
  });
  await page.evaluate((y) => window.scrollTo(0, y), top);
  await page.waitForTimeout(900);
  const t0 = await page.evaluate(() => document.querySelector('[data-v3-film] video').currentTime);

  await page.evaluate((y) => window.scrollTo(0, y), top + 900);
  await page.waitForTimeout(1600);
  const t1 = await page.evaluate(() => document.querySelector('[data-v3-film] video').currentTime);
  await page.screenshot({ path: 'build/v3-shots/hero-film-mid.png' });

  await page.evaluate((y) => window.scrollTo(0, y), top + 1800);
  await page.waitForTimeout(1600);
  const t2 = await page.evaluate(() => document.querySelector('[data-v3-film] video').currentTime);

  await page.evaluate((y) => window.scrollTo(0, y), top + 600);
  await page.waitForTimeout(1600);
  const t3 = await page.evaluate(() => document.querySelector('[data-v3-film] video').currentTime);

  const p = await page.evaluate(() => getComputedStyle(document.querySelector('[data-v3-film]')).getPropertyValue('--v3-film-p'));
  console.log('times:', t0.toFixed(2), t1.toFixed(2), t2.toFixed(2), 'back:', t3.toFixed(2), 'progress:', p);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'build/v3-shots/hero-film-top.png' });

  // Poster attribute present?
  const poster = await page.evaluate(() => document.querySelector('[data-v3-film] video').getAttribute('poster'));
  console.log('poster:', poster);

  // Mobile check for overflow and sticky behaviour.
  const mobile = await browser.newPage({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  await mobile.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await mobile.waitForTimeout(2500);
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log('mobile overflow:', overflow);
  await mobile.evaluate(() => {
    const el = document.querySelector('[data-v3-film]');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 700);
  });
  await mobile.waitForTimeout(1200);
  await mobile.screenshot({ path: 'build/v3-shots/hero-film-mobile.png' });
  const mobileSrc = await mobile.evaluate(() => document.querySelector('[data-v3-film] video').currentSrc);
  console.log('mobile src:', mobileSrc);

  console.log('errors:', errors.length, errors.slice(0, 5));
  await browser.close();
})();
