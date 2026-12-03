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

Object.assign(NOTES, {
  'V1-06': 'CHECK: surprise and fear can look alike (hands over the mouth, a gasp). The context is a party, but read it against the fear items.',
  'V2-06': 'CHECK: wide eyes and an open mouth also fit fear. The context is cousins at the door.',
  'V3-06': 'CHECK: a balloon bursting startles. Is this surprise or fear for your pupils?',
  'V1-01': 'CHECK: a shaking hand could also be cold. The wrong tiles never include a cold item, so a pupil is not asked to choose between them.',
  'V4-03': 'CHECK: sense is touch (nails into palms, a clenched fist). Is that clear to a P4 child?',
  'V4-10': 'CHECK: sense is taste (salty sweat). Not every child will pick taste first.',
  'V5-06': 'CHECK: amazed (a rainbow) is the surprise family here, not fear.',
  'V6-01': 'CHECK: the context does not name the character (a dog blocks a path). The scene says “She ___.” and the story names her Hui Min.',
  'V6-05': 'CHECK: “bought him another one” is the kind detail. The build has a one-word chunk “him”.',
  'V6-06': 'CHECK: dropping a can on the pavement. Careless, but you may prefer a different example.',
  'V6-10': 'CHECK: “honest” leans on money in a purse. Fine?',
  'J3-05': 'CHECK: “felt his legs grow heavy” is touch for a child, but also tiredness.',
  'J1-08': 'CHECK: patting a tummy and licking lips. Hungry, not greedy.'
});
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
lines.push('- **Show It (P4 to P6) and Show Me (P2/P3):** 90 details written for this game, with no source list. Each shows a feeling or a trait instead of telling it, in the sites you named: body language, face and voice, action, the five senses, setting and weather, small character details. Judge three things: (1) does the detail clearly show the feeling in its sentence, (2) could a child fairly think a wrong tile also fits (the game only offers wrong tiles from other feeling families, but body details overlap in life), (3) are the idioms in the Tell, idiom or show? rung real and right for the feeling. The checker enforces shape, not these.');
lines.push('- **Show zones: the Tell / Idiom / Show ladder.** In Show It the idiom line is a stock phrase (for example “had her heart in her mouth”). Pupils meet it as the middle rung between telling the feeling and showing it. It is practice in noticing the three tools, not a rule that idioms are bad. Show Me has Tell and Show only.');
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
    lines.push(`- **${it.headword}**${it.register === 'chatty' ? ' (chatty)' : ''} · *${it.kind}* · ${it.fam ? 'shows someone who is' : 'means'} “${it.meaning}”`);
    lines.push(`  - Swap: ${swap}`);
    lines.push(`  - Scene: ${scene}`);
    lines.push(`  - Build: ${it.build.sentence.split('|').join(' / ')}${note}`);
    (it.ctx || []).forEach((c, k) => {
      const u = c.use ? res(it, c.use) : use;
      lines.push(`  - Extra ${k + 1}: ${c.swap.sentence.replace(/\{\{(.+?)\}\}/, '[$1 → ' + u + ']')} / ${c.scene.text.replace('___', '**' + u + '**')} / ${c.build.sentence.split('|').join(' / ')}`);
    });
    if (it.fam) {
      const m = /\{\{(.+?)\}\}/.exec(it.swap.sentence);
      lines.push(`  - Ladder: Tell “${m[1]}”${it.idm ? ` · Idiom “${res(it, it.idm)}”` : ''} · Show “${use}”${it.sense ? ` · sense: ${it.sense}` : ''} · family: ${it.fam}`);
    }
  }
  const glevel = data.groups.indexOf(group) + 1;
  for (const l of (data.ladders || []).filter((x) => x.level === glevel)) lines.push(`- **Mild to strong (${l.id}):** ${l.items.map((i) => data.items.find((x) => x.id === i).headword).join(' → ')} (why: ${l.reason})`);
  for (const q of (data.strength || []).filter((x) => x.level === glevel)) {
    const [a, b] = q.options.map((o) => data.items.find((x) => x.id === o.item));
    lines.push(`- **Better or too much? (${q.id}):** ${q.text} Right: **${(q.options.find((o) => o.right) && data.items.find((x) => x.id === q.options.find((o) => o.right).item).headword)}** (other: ${[a, b].find((x) => x.id !== q.options.find((o) => o.right).item).headword}). Why: ${q.why}`);
  }
  const s = data.stories.find((x) => x.level === data.groups.indexOf(group) + 1);
  lines.push(`- **Story order:** ${s.sentences.join(' ')} (why: ${s.reason})`);
  for (const p of (data.less || []).filter((x) => x.level === data.groups.indexOf(group) + 1)) {
    const text = p.s.map((x, k) => x.t.replace(/\{\{(.+?)\|(.+?)\}\}/, k === p.keep ? '**$1**' : '~~$1~~')).join(' ');
    lines.push(`- **Less is more (${p.id}):** ${text} (keep the bold one; the struck-through ones are over-dressed ordinary moments)`);
  }
  lines.push('');
}
lines.push('# Author notes: where the AI-drafted v1.0 content is least certain', '');
import { readdirSync } from 'node:fs';
for (const f of readdirSync(join(ROOT, 'content/ctx')).filter((x) => /^NOTES/.test(x)).sort()) lines.push(`## ${f}`, '', readFileSync(join(ROOT, 'content/ctx', f), 'utf8').trim(), '');
writeFileSync(join(ROOT, 'content/REVIEW.md'), lines.join('\n') + '\n');
console.log('wrote content/REVIEW.md (' + lines.length + ' lines)');
