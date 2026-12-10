const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errors = [];
  for (const [name, path] of [['platform', '/platform'], ['pricing', '/pricing'], ['solutions', '/solutions'], ['customers', '/customers'], ['company', '/company'], ['contact', '/contact']]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
    await p.goto('http://127.0.0.1:4200' + path, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `build/v3-shots/pg-${name}.png` });
    await p.close();
  }
  console.log('errors', errors.length, errors.slice(0, 5));
  await b.close();
})();
