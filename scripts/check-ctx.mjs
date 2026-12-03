// Checks ONE authored file of the v1.0 content, without building anything:
//   node scripts/check-ctx.mjs content/ctx/L3.json        extra contexts for one level
//   node scripts/check-ctx.mjs content/ladders.json       Mild to strong ladders (any number of levels so far)
//   node scripts/check-ctx.mjs content/strength.json      Better or too much? questions (any number of levels so far)
// It reads the finished items from content/items.json and the same rules as `npm run check:content`.
import { readFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContexts, checkLadders, checkStrength } from './check-content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2];
if (!file) { console.log('usage: node scripts/check-ctx.mjs <file>'); process.exit(2); }
const data = JSON.parse(readFileSync(join(ROOT, 'content/items.json'), 'utf8'));
const doc = JSON.parse(readFileSync(file, 'utf8'));
const name = basename(file);
let errors = [];
if (/^L\d+\.json$/.test(name)) {
  const level = doc.level, here = data.items.filter((i) => i.level === level);
  if (here.length !== 10) { console.log('no such level: ' + level); process.exit(2); }
  for (const e of doc.items) { const it = here[e.n - 1]; if (!it) { errors.push(`n=${e.n} is not an item in level ${level}`); continue; } it.ctx = e.ctx.map((c) => ({ swap: { sentence: c.sw, plain: (/\{\{(.+?)\}\}/.exec(c.sw) || [])[1] }, scene: { text: c.sc }, build: { sentence: c.b } })); }
  const missing = here.filter((i) => !i.ctx).map((i) => i.id);
  if (missing.length) errors.push('missing contexts for ' + missing.join(', '));
  errors.push(...checkContexts({ ...data, items: here.concat(data.items.filter((i) => i.level !== level)) }));
  const seen = new Set(); for (const e of doc.items) { if (seen.has(e.n)) errors.push(`n=${e.n} twice`); seen.add(e.n); }
} else if (name === 'ladders.json') {
  errors = checkLadders({ ...data, ladders: doc.ladders }, { partial: true });
} else if (name === 'strength.json') {
  errors = checkStrength({ ...data, strength: doc.questions }, { partial: true });
} else { console.log('unknown file ' + name); process.exit(2); }
errors.forEach((e) => console.log('ERROR ' + e));
console.log(errors.length ? `${errors.length} problem(s)` : 'ok');
process.exit(errors.length ? 1 : 0);
