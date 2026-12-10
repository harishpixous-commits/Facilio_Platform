const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // AI agent tabs: switch and check the footage follows.
  await page.evaluate(() => {
    const el = document.querySelector('#ai');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 40);
  });
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => {
    const v = document.querySelector('.v3-ai-stage video');
    return { src: v.currentSrc.split('/').pop(), paused: v.paused, t: v.currentTime };
  });
  await page.getByRole('tab', { name: /Invoice validation/ }).click();
  await page.waitForTimeout(1800);
  const after = await page.evaluate(() => {
    const v = document.querySelector('.v3-ai-stage video');
    return { src: v.currentSrc.split('/').pop(), paused: v.paused, t: v.currentTime };
  });

  // Chat: open, ask, read the reply.
  await page.locator('.v3-chat-btn').click();
  await page.waitForTimeout(400);
  await page.locator('.v3-chat-form input').fill('How does pricing work?');
  await page.locator('.v3-chat-send').click();
  await page.waitForTimeout(900);
  const chat = await page.evaluate(() => ({
    open: !!document.querySelector('.v3-chat-panel'),
    messages: Array.from(document.querySelectorAll('.v3-chat-msg')).map((m) => m.textContent.trim().slice(0, 46))
  }));

  console.log(JSON.stringify({ before, after, chat }, null, 1));
  console.log('errors:', errors.length, errors.slice(0, 4));
  await browser.close();
})();
