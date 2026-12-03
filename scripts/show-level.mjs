// Prints one level's items for authors:  node scripts/show-level.mjs 3
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'content/items.json'), 'utf8'));
const level = +process.argv[2];
const res = (it, s) => s.replace(/\{his\}/g, it.g === 'f' ? 'her' : it.g === 'i' ? 'my' : 'his');
console.log(`LEVEL ${level}: ${data.groups[level - 1]}   (item ids ${data.items.find((i) => i.level === level).id} ...)`);
data.items.filter((i) => i.level === level).forEach((it, k) => {
  console.log(`\n n=${k + 1}  ${it.id}  "${it.headword}"  forms=${JSON.stringify(it.forms)}  kind=${it.kind}  register=${it.register}  g=${it.g}`);
  console.log(`   means: ${it.meaning}`);
  console.log(`   use (goes in the blank): ${res(it, it.swap.use)}`);
  console.log(`   base sw: ${it.swap.sentence}`);
  console.log(`   base sc: ${it.scene.text}`);
  console.log(`   base b : ${it.build.sentence}`);
});
