// Replaces the appended "Responsive compatibility layer" section of site.css with build/compat.css,
// then copies site.css + site-article.css into dist for immediate testing.
const fs = require('fs');
const path = require('path');
const marker = '/* ==========================================================================\n   Responsive compatibility layer';
let css = fs.readFileSync('public/site-assets/site.css', 'utf8');
const idx = css.indexOf(marker);
if (idx >= 0) css = css.slice(0, idx).replace(/\s+$/, '\n');
const compat = fs.readFileSync('build/compat.css', 'utf8');
css = css.replace(/\s+$/, '\n') + '\n' + compat;
fs.writeFileSync('public/site-assets/site.css', css, 'utf8');
const dist = 'dist/facilio/browser/site-assets';
if (fs.existsSync(dist)) {
  fs.writeFileSync(path.join(dist, 'site.css'), css, 'utf8');
  fs.copyFileSync('public/site-assets/site-article.css', path.join(dist, 'site-article.css'));
}
console.log('site.css bytes', Buffer.byteLength(css), 'compat bytes', Buffer.byteLength(compat));
