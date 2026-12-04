// Copies the Angular production build into the API's wwwroot so one .NET process
// (Kestrel or IIS) serves the website, the console and /api/v1 together.
// Used by `npm run build:api`.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = join(root, 'dist', 'facilio', 'browser');
const to = join(root, 'backend', 'src', 'Facilio.API', 'wwwroot');

if (!existsSync(join(from, 'index.html'))) {
  console.error(`No Angular build at ${from}. Run "ng build" first.`);
  process.exit(1);
}
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`Copied ${from} -> ${to}`);
