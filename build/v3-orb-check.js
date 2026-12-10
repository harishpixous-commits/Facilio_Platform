const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const launcher = page.locator('.v3-chat-btn');
  await launcher.screenshot({ path: 'build/v3-shots/orb-launcher.png' });

  await launcher.click();
  await page.waitForTimeout(700);
  await page.locator('.v3-chat-panel').screenshot({ path: 'build/v3-shots/orb-panel.png' });

  const info = await page.evaluate(() => {
    const blob = document.querySelector('.v3-orb-blob');
    const star = document.querySelector('.v3-orb-star');
    const note = document.querySelector('.v3-chat-note');
    const head = document.querySelector('.v3-chat-head span:last-child');
    return {
      blobAnimation: blob ? getComputedStyle(blob).animationName : null,
      blobCount: document.querySelectorAll('.v3-orb-blob').length,
      star: !!star,
      note: note?.textContent?.trim(),
      subtitle: head?.textContent?.trim()
    };
  });

  await page.evaluate(() => {
    const el = document.querySelector('.v3-suite');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60);
  });
  await page.waitForTimeout(1500);
  await page.locator('.v3-console').screenshot({ path: 'build/v3-shots/console-demo.png' });

  console.log(JSON.stringify(info, null, 1));
  console.log('errors:', errors.length, errors.slice(0, 4));
  await browser.close();
})();
