const { chromium } = require('playwright');

(async () => {
  const base = process.env.MARKETING_BASE || 'http://127.0.0.1:5143';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(base + '/contact', { waitUntil: 'domcontentloaded' });
  await page.locator('#v3-name').fill('Marketing QA');
  await page.locator('#v3-company').fill('Facilio Test');
  await page.locator('#v3-email').fill(`marketing-${Date.now()}@example.test`);
  await page.locator('#v3-message').fill('Responsive marketing flow verification');
  await page.locator('.v3-form button[type="submit"]').click();
  await page.getByText('Thank you. Your request is with the team', { exact: false }).waitFor({ timeout: 15000 });
  console.log('contactSubmission', 'accepted');

  const assistant = await page.request.post(base + '/api/v1/site/assistant', {
    data: { question: 'What does Facilio help teams manage?' },
    headers: { 'Content-Type': 'application/json' }
  });
  console.log('assistant', assistant.status(), JSON.stringify(await assistant.json()).slice(0, 400));

  await page.goto(base + '/roi', { waitUntil: 'domcontentloaded' });
  console.log('roi', await page.locator('main').innerText().then(t => t.includes('ROI')));
  console.log('consoleErrors', JSON.stringify(errors));
  await browser.close();
  if (errors.length || !assistant.ok()) process.exitCode = 1;
})().catch(e => { console.error(e); process.exit(1); });
