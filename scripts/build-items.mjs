// Expands the authored level files (content/levels/L1.json .. L31.json) into content/items.json and public/js/items-data.js.
// Authoring format is short; this script writes the full schema the game and the checker read.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const meta = JSON.parse(readFileSync(join(ROOT, 'content/meta.json'), 'utf8'));
const KINDS = ['verb phrase', 'adjective', 'noun phrase', 'single word'];

export function expand() {
  const items = [], stories = [];
  const zoneOf = (level) => meta.zones.find((z) => level >= z.first && level <= z.last);
  meta.groups.forEach((group, gi) => {
    const level = gi + 1;
    const zone = zoneOf(level), zl = level - zone.first + 1; // zl: the level's number inside its own zone
    const file = join(ROOT, `content/levels/L${level}.json`);
    if (!existsSync(file)) return;
    const L = JSON.parse(readFileSync(file, 'utf8'));
    L.items.forEach((a, i) => {
      const id = `${zone.prefix}${zl}-${String(i + 1).padStart(2, '0')}`;
      const plain = (/\{\{(.+?)\}\}/.exec(a.sw) || [])[1];
      items.push({
        id, zone: zone.id, level, group: group, headword: a.hw, forms: a.forms, kind: a.kind,
        meaning: a.m, source: { file: zone.source, no: a.n }, ...(a.srcText ? { srcText: a.srcText } : {}),
        register: a.reg || 'writing', hold: false, g: a.g,
        ...(a.fam ? { fam: a.fam } : {}), ...(a.idm ? { idm: a.idm } : {}), ...(a.sense ? { sense: a.sense } : {}),
        swap: { sentence: a.sw, plain, use: a.use, fitsGrammar: true },
        scene: { text: a.sc, use: a.use },
        build: { sentence: a.b }
      });
    });
    // Extra contexts (v1.0): two more sentences per phrase for Feelings and Idioms, from content/ctx/L<level>.json.
    const cfile = join(ROOT, `content/ctx/L${level}.json`);
    if (existsSync(cfile)) {
      const C = JSON.parse(readFileSync(cfile, 'utf8'));
      const here = items.filter((x) => x.level === level);
      for (const e of C.items) {
        const it = here[e.n - 1];
        if (!it) continue;
        it.ctx = e.ctx.map((c) => ({ swap: { sentence: c.sw, plain: (/\{\{(.+?)\}\}/.exec(c.sw) || [])[1] }, scene: { text: c.sc }, build: { sentence: c.b } }));
      }
    }
    stories.push({ level, id: `S${level}`, sentences: L.story.sentences, phraseId: `${zone.prefix}${zl}-${String(L.story.phrase).padStart(2, '0')}`, reason: L.story.reason });
  });
  const lessFile = join(ROOT, 'content/lessismore.json');
  const less = existsSync(lessFile) ? JSON.parse(readFileSync(lessFile, 'utf8')).paragraphs : [];
  const ladderFile = join(ROOT, 'content/ladders.json'), strengthFile = join(ROOT, 'content/strength.json');
  const ladders = existsSync(ladderFile) ? JSON.parse(readFileSync(ladderFile, 'utf8')).ladders : [];
  const strength = existsSync(strengthFile) ? JSON.parse(readFileSync(strengthFile, 'utf8')).questions : [];
  return { zones: meta.zones, groups: meta.groups, allowed: meta.allowed, items, stories, less, ladders, strength };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = expand();
  writeFileSync(join(ROOT, 'content/items.json'), JSON.stringify(data, null, 1) + '\n');
  writeFileSync(join(ROOT, 'public/js/items-data.js'), '/* Made by scripts/build-items.mjs from content/levels. Do not edit. */\nwindow.WW_DATA = ' + JSON.stringify(data) + ';\n');
  console.log(`items.json: ${data.items.length} items, ${data.stories.length} stories, ${data.less.length} Less is more paragraphs, ${data.items.filter((i) => i.ctx).length} items with extra contexts, ${data.ladders.length} ladders, ${data.strength.length} strength questions`);
}
