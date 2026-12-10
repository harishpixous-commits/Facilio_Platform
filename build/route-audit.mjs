import fs from 'node:fs';
import path from 'node:path';

const ctrlDir = 'backend/src/Facilio.API/Controllers';
const files = fs.readdirSync(ctrlDir).filter(f => f.endsWith('.cs'));

function norm(p) {
  return p
    .replace(/\{[^}]*\}/g, '{x}')
    .replace(/\/+$/, '')
    .replace(/\?.*$/, '')
    .replace(/^\/+/, '')
    .toLowerCase();
}

const backend = new Map(); // "METHOD path" -> controller
for (const f of files) {
  const src = fs.readFileSync(path.join(ctrlDir, f), 'utf8');
  const classRoute = src.match(/\[Route\("([^"]+)"\)\]/)?.[1] ?? '';
  const re = /\[Http(Get|Post|Put|Patch|Delete)\("?([^")\]]*)"?\)\]/g;
  let m;
  while ((m = re.exec(src))) {
    const method = m[1].toUpperCase();
    const sub = m[2] ?? '';
    let full = classRoute + (sub ? '/' + sub : '');
    backend.set(method + ' ' + norm(full), f);
  }
}

const apiDir = 'src/app';
const calls = new Set();
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.api.ts') || e.name.endsWith('.ts')) {
      const src = fs.readFileSync(p, 'utf8');
      const re = /http\.(get|post|put|patch|delete)(?:<[^>]*>)?\(`\$\{this\.base\}([^`]*)`/g;
      let m;
      while ((m = re.exec(src))) {
        let u = m[2].split('?')[0].replace(/\$\{[^}]*\}/g, '{x}');
        calls.add(m[1].toUpperCase() + ' ' + norm('/api/v1' + u) + '  <- ' + p);
      }
    }
  }
}
walk(apiDir);

const missing = [];
for (const c of calls) {
  const key = c.split('  <- ')[0];
  if (!backend.has(key)) missing.push(c);
}
console.log('backend routes:', backend.size, 'frontend calls:', calls.size, 'missing:', missing.length);
for (const m of missing.sort()) console.log('MISSING', m);
