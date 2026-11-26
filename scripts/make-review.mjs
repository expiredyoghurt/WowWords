// Writes content/REVIEW.md: one line per item for Jeremy to read before children see anything.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './check-content.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(join(ROOT, 'content/items.json'), 'utf8'));
const res = (it, s) => s.replace(/\{his\}/g, it.g === 'f' ? 'her' : it.g === 'i' ? 'my' : 'his');

// Things I am not sure about. Each one is Jeremy's call.
const NOTES = {
  'F3-03': 'CHECK: the phrase itself contains “blood”. Your rule bans blood in sentences, so I kept only the phrase. Drop it if you prefer.',
  'F4-02': 'CHECK: the phrase itself contains “blood”. Kept only inside the phrase. Drop it if you prefer.',
  'F5-04': 'CHECK: “bombshell” contains “bomb”. It is a news idiom, but a word-list reader may flag it.',
  'F8-01': 'CHECK: “dead” is in the phrase. No sentence is about death.',
  'F8-09': 'CHECK: “dead” is in the phrase. No sentence is about death.',
  'F7-03': 'CHECK: “lacerations” means deep cuts. The scene is a rose bush, but you may find it too graphic.',
  'F7-02': 'CHECK: “torment” is a heavy word. The scene is a toothache.',
  'F7-10': 'CHECK: “torturous” is a heavy word. The scene is a long wait for results.',
  'F2-05': 'CHECK: “grief” usually means losing someone. The scene is a lost pet hamster that ran away.',
  'F7-09': 'CHECK: the guide has a typo (“pain the neck”). Fixed to “pain in the neck”. Listed under Pain in the guide but it means “annoying”.',
  'F5-10': 'CHECK: “out of the blue” is a time phrase, not a verb. I marked it as a verb phrase because the tile is “called out of the blue”.',
  'F4-04': 'CHECK: long tile (“stood like a deer caught in the headlights”). May wrap on a small phone.',
  'F4-06': 'CHECK: long tile (“felt as if her heart missed a beat”). May wrap on a small phone.',
  'F6-02': 'CHECK: “raced off with adrenaline pumping” is the most natural way I found to use “adrenaline pumping”. Read it aloud.',
  'F4-03': 'CHECK: the guide says “to get goose bumps”. I store “get/got goose bumps” as the accepted forms.',
  'I5-09': 'CHECK: “steal” is in the phrase (steal someone’s thunder). No sentence is about stealing; it means taking credit.',
  'I4-08': 'CHECK: the sentence has a girl calling her brother’s cake burnt. Mild, but read it.',
  'I2-10': 'CHECK: this phrase takes “something”; the game stores it as “wrap his/her/my head around”.',
  'I3-09': 'CHECK: the phrase needs someone’s leg; stored as “was pulling his/her friend’s leg”.',
  'I3-08': 'CHECK: chatty (pipe down). Appears only in dialogue.',
  'I5-10': 'CHECK: chatty (wet blanket). Appears only in dialogue.',
  'I8-05': 'CHECK: chatty (make yourself scarce). Appears only in dialogue.',
  'I8-07': 'CHECK: chatty (pig out). Appears only in dialogue.',
  'I7-03': 'CHECK: the idiom is about what is unnatural for someone; the sentence subject is the activity, not the child.',
  'F2-04': 'The guide lists “heavy-hearted / heavy heart”. Both are accepted forms.'
};

const { flags } = check({ ...data, mustBeChatty: JSON.parse(readFileSync(join(ROOT, 'content/meta.json'), 'utf8')).mustBeChatty }, undefined, undefined, {});
const lines = [];
lines.push(`# Wow Words: content review (${data.zones.map((z) => z.name).join(' and ')}, ${data.items.length} items)`, '');
lines.push('Read this before any child sees the game. Anything marked **CHECK** is my doubt, not a fault the checker found.', '');
const chatty = data.items.filter((i) => i.register === 'chatty');
lines.push(`- ${data.items.length} items in ${data.groups.length} levels. ${chatty.length} are tagged **chatty** (${chatty.map((i) => i.headword).join(', ')}). They appear only inside dialogue and never as a wrong-answer tile.`);
lines.push(`- ${(data.less || []).length} Less is more paragraphs (two a level). Judge one thing in each: does the bold phrase clearly fit the event, and do the struck-through ones sound over-the-top for an ordinary moment? The checker enforces the shape, not that judgement.`);
lines.push(`- ${data.items.filter((i) => i.kind === 'single word').length} items are single words (for example crestfallen, flabbergasted).`);
lines.push('- Every meaning and sentence is my own wording. The checker fails any 6-word run that appears in the PDFs (the phrase itself is excluded).');
lines.push('- **Words zone (P2/P3):** I wrote these 60 words for this game. There is no source list behind them, so nothing checks them except the shape rules. Read them with a P2/P3 teacher’s eye: is each word right for the age, and is each plain wording something a child of that age would say?');
lines.push('- **Idioms zone:** the idiom list was not among the extracted PDF text, so the checker verified those 80 headwords only against content/vocab_headwords.json, not against the original document. Re-attach the idiom guide if you want that verified.');
lines.push('- Checker output on blocked words (these live in the phrases themselves):', ...flags.map((f) => `  - ${f}`), '');
for (const group of data.groups) {
  const gl = data.groups.indexOf(group) + 1, zn = data.zones.find((z) => gl >= z.first && gl <= z.last);
  if (gl === zn.first) lines.push(`# Zone: ${zn.name}`, '');
  lines.push(`## ${zn.name} level ${gl - zn.first + 1}: ${group}`, '');
  for (const it of data.items.filter((i) => i.group === group)) {
    const use = res(it, it.swap.use);
    const swap = it.swap.sentence.replace(/\{\{(.+?)\}\}/, `**${use}**`).replace(`**${use}**`, `[${it.swap.plain} → ${use}]`);
    const scene = it.scene.text.replace('___', `**${use}**`);
    const note = NOTES[it.id] ? ` ${NOTES[it.id]}` : '';
    lines.push(`- **${it.headword}**${it.register === 'chatty' ? ' (chatty)' : ''} · *${it.kind}* · means “${it.meaning}”`);
    lines.push(`  - Swap: ${swap}`);
    lines.push(`  - Scene: ${scene}`);
    lines.push(`  - Build: ${it.build.sentence.split('|').join(' / ')}${note}`);
  }
  const s = data.stories.find((x) => x.level === data.groups.indexOf(group) + 1);
  lines.push(`- **Story order:** ${s.sentences.join(' ')} (why: ${s.reason})`);
  for (const p of (data.less || []).filter((x) => x.level === data.groups.indexOf(group) + 1)) {
    const text = p.s.map((x, k) => x.t.replace(/\{\{(.+?)\|(.+?)\}\}/, k === p.keep ? '**$1**' : '~~$1~~')).join(' ');
    lines.push(`- **Less is more (${p.id}):** ${text} (keep the bold one; the struck-through ones are over-dressed ordinary moments)`);
  }
  lines.push('');
}
writeFileSync(join(ROOT, 'content/REVIEW.md'), lines.join('\n') + '\n');
console.log('wrote content/REVIEW.md (' + lines.length + ' lines)');
