/** Checks the old-site agent animations in the v3 AI stage, with the new orb icon. */
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();

  const desk = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  desk.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await desk.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await desk.waitForSelector('.v3-ai2-stage-anim', { timeout: 60000 });
  await desk.locator('.v3-ai2-stage-anim').scrollIntoViewIfNeeded();
  for (let i = 0; i < 8; i++) {
    await desk.locator('.v3-ai2-tab').nth(i).click();
    await desk.waitForTimeout(i < 3 ? 4500 : 1500);
    const info = await desk.evaluate(() => {
      const stage = document.querySelector('.v3-ai2-stage-anim');
      const host = stage.querySelector('[data-fill]');
      return {
        stage: Math.round(stage.getBoundingClientRect().width) + 'x' + Math.round(stage.getBoundingClientRect().height),
        hostClass: host ? host.className : null,
        oldIconsLeft: stage.querySelectorAll('.ial-sd:not(.v3-ai-icon-swapped), .dal-ai:not(.v3-ai-icon-swapped), .vca-ai:not(.v3-ai-icon-swapped), .ica-ai:not(.v3-ai-icon-swapped), .cpa-ai:not(.v3-ai-icon-swapped), .pra-ai:not(.v3-ai-icon-swapped), .rpa-ai:not(.v3-ai-icon-swapped), .trg-ai:not(.v3-ai-icon-swapped)').length,
        orbs: stage.querySelectorAll('.v3-ai-orb').length,
        swapped: stage.querySelectorAll('.v3-ai-icon-swapped').length
      };
    });
    console.log('tab', i, JSON.stringify(info));
    if (i < 3) await desk.locator('.v3-ai2-stage-anim').screenshot({ path: `C:/tmp/v3-ai-anim-${i}.png` });
  }

  const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mob.goto('http://127.0.0.1:4200/', { waitUntil: 'domcontentloaded' });
  await mob.waitForSelector('.v3-ai2-stage-anim', { timeout: 60000 });
  await mob.locator('.v3-ai2-stage-anim').scrollIntoViewIfNeeded();
  await mob.waitForTimeout(4500);
  console.log('mobile', JSON.stringify(await mob.evaluate(() => {
    const stage = document.querySelector('.v3-ai2-stage-anim');
    const r = stage.getBoundingClientRect();
    return { size: r.width + 'x' + r.height, orbs: stage.querySelectorAll('.v3-ai-orb').length, swapped: stage.querySelectorAll('.v3-ai-icon-swapped').length };
  })));
  await mob.locator('.v3-ai2-stage-anim').screenshot({ path: 'C:/tmp/v3-ai-anim-mob.png' });

  console.log('errors', JSON.stringify(errors.slice(0, 5)));
  await browser.close();
})();
