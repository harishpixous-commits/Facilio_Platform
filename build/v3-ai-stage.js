/** Screenshots the AI agent stage so the video and the new icon can be checked. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.v3-ai2-stage', { timeout: 60000 });
  await page.locator('.v3-ai2-stage').scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.locator('.v3-ai2-stage').screenshot({ path: 'C:/tmp/v3-ai-stage-1.png' });

  const state = await page.evaluate(() => {
    const v = document.querySelector('.v3-ai2-video');
    const stage = document.querySelector('.v3-ai2-stage');
    const rect = stage.getBoundingClientRect();
    return {
      stage: { w: Math.round(rect.width), h: Math.round(rect.height) },
      video: v ? { src: v.currentSrc.split('/').slice(-2).join('/'), w: v.videoWidth, h: v.videoHeight, paused: v.paused, time: +v.currentTime.toFixed(1) } : null
    };
  });
  console.log(JSON.stringify(state));

  // second tab: the film must swap and restart
  await page.locator('.v3-ai2-tab').nth(1).click();
  await page.waitForTimeout(2500);
  await page.locator('.v3-ai2-stage').screenshot({ path: 'C:/tmp/v3-ai-stage-2.png' });
  const second = await page.evaluate(() => {
    const v = document.querySelector('.v3-ai2-video');
    return v ? { src: v.currentSrc.split('/').slice(-2).join('/'), paused: v.paused, time: +v.currentTime.toFixed(1) } : null;
  });
  console.log(JSON.stringify(second));
  await browser.close();
})();
