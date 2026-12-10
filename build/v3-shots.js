const { chromium } = require('playwright');

const OUT = 'build/v3-shots';

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  const open = async (path) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(path + ': ' + m.text()); });
    page.on('pageerror', (e) => errors.push(path + ' pageerror: ' + e.message));
    await page.goto('http://127.0.0.1:4200' + path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);
    await page.evaluate(async () => {
      const step = window.innerHeight * 0.7;
      for (let y = 0; y < document.body.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 90));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(900);
    return page;
  };

  // Home: the AI section alone, then the chat open.
  const home = await open('/');
  await home.evaluate(() => document.querySelector('#ai')?.scrollIntoView());
  await home.waitForTimeout(1200);
  await home.locator('#ai').screenshot({ path: `${OUT}/home-ai.png` });

  await home.evaluate(() => window.scrollTo(0, 900));
  await home.waitForTimeout(600);
  await home.locator('.v3-chat-btn').click();
  await home.waitForTimeout(700);
  await home.screenshot({ path: `${OUT}/home-chat.png` });

  await home.evaluate(() => document.querySelector('.v3-suite')?.scrollIntoView());
  await home.waitForTimeout(1200);
  await home.locator('.v3-suite').screenshot({ path: `${OUT}/home-suite.png` });
  await home.close();

  for (const [name, path] of [['platform', '/platform'], ['pricing', '/pricing'], ['company', '/company']]) {
    const page = await open(path);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    await page.close();
  }

  console.log('errors:', errors.length, errors.slice(0, 6));
  await browser.close();
})();
