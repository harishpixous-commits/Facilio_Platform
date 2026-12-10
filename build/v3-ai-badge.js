/* Renders the new Facilio AI badge (brand blue → cyan → violet ball with a white
   sparkle) to PNG, so ffmpeg can put it over the old sparkle in the AI videos. */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SIZE = 320;
const OUT = path.join(__dirname, 'ai-badge');

const STAR =
  'M8 0C8.7 5.1 10.9 7.3 16 8C10.9 8.7 8.7 10.9 8 16C7.3 10.9 5.1 8.7 0 8' +
  'C5.1 7.3 7.3 5.1 8 0Z';

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 160 160">
  <defs>
    <clipPath id="ballClip"><circle cx="80" cy="80" r="80"/></clipPath>
    <radialGradient id="ball" cx="30%" cy="22%" r="88%">
      <stop offset="0" stop-color="#8ef3ff"/>
      <stop offset="0.26" stop-color="#4cc9ff"/>
      <stop offset="0.54" stop-color="#2a6dff"/>
      <stop offset="0.78" stop-color="#4234ff"/>
      <stop offset="1" stop-color="#7d3bff"/>
    </radialGradient>
    <radialGradient id="hl" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
      <stop offset="0.6" stop-color="#ffffff" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <g clip-path="url(#ballClip)">
    <circle cx="80" cy="80" r="80" fill="url(#ball)"/>
    <ellipse cx="52" cy="44" rx="52" ry="42" fill="url(#hl)"/>
    <circle cx="80" cy="80" r="80" fill="url(#rim)" opacity="0.5"/>
  </g>
  <circle cx="80" cy="80" r="79" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="2"/>

  <g transform="translate(80 80) scale(4.6) translate(-8 -8)">
    <path d="${STAR}" fill="#ffffff"/>
  </g>
</svg>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
    { waitUntil: 'load' }
  );
  await page.screenshot({ path: path.join(OUT, 'ball.png'), omitBackground: true });
  fs.writeFileSync(path.join(OUT, 'ball.svg'), svg.trim());
  await browser.close();
  console.log('badge written to', OUT);
})();
