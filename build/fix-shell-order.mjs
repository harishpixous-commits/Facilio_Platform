import fs from 'node:fs';

const file = 'src/app/site/v3/site-v3-shell.component.ts';
let src = fs.readFileSync(file, 'utf8');
const start = src.indexOf("type ChatMessage");
const end = src.indexOf("export class SiteV3ShellComponent {");
if (start < 0 || end < 0 || end < start) throw new Error('markers not found');
const block = src.slice(start, end).trimEnd() + '\n\n';
src = src.slice(0, start) + src.slice(end);
const anchor = "import { SiteMotion, startSiteMotion } from './site-v3-motion';\n";
if (!src.includes(anchor)) throw new Error('anchor not found');
src = src.replace(anchor, anchor + '\n' + block);
fs.writeFileSync(file, src);
console.log('moved chat answers above the decorator');
