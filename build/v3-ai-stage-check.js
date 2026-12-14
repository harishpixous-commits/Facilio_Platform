/** Checks the AI stage footer, the no-film tab and the phone layout. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();

  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desk.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await desk.waitForSelector('.v3-ai2-stage', { timeout: 60000 });
  await desk.locator('.v3-ai2-tab').nth(1).click();
  await desk.waitForTimeout(2200);
  await desk.locator('.v3-ai2-stage').screenshot({ path: 'C:/tmp/v3-ai-stage-3.png' });
  await desk.locator('.v3-ai2-tab').nth(5).click();
  await desk.waitForTimeout(900);
  await desk.locator('.v3-ai2-stage').screenshot({ path: 'C:/tmp/v3-ai-stage-nofilm.png' });
  const noFilm = await desk.evaluate(() => ({
    video: !!document.querySelector('.v3-ai2-video'),
    pause: !!document.querySelector('.v3-ai2-pause')
  }));
  console.log('no-film tab', JSON.stringify(noFilm));

  const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mob.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await mob.waitForSelector('.v3-ai2-stage', { timeout: 60000 });
  await mob.locator('.v3-ai2-stage').scrollIntoViewIfNeeded();
  await mob.waitForTimeout(2200);
  await mob.locator('.v3-ai2-stage').screenshot({ path: 'C:/tmp/v3-ai-stage-mob.png' });
  console.log('mobile width', await mob.evaluate(() => document.querySelector('.v3-ai2-stage').getBoundingClientRect().width));

  await browser.close();
})();
