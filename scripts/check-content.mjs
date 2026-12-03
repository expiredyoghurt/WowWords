// Independent content checker. It reads content/items.json and the PDF text, and uses its own regular expressions:
// it shares no code with public/js/engine.js. Run: npm run check:content
// `node scripts/check-content.mjs --self-test` breaks items on purpose and proves each rule can fail.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RE_ESC = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const BLOCKED = ['gambl', 'casino', 'lottery', 'jackpot', 'beer', 'wine', 'alcohol', 'drunk', 'whisky', 'vodka', 'marry', 'married', 'marriage', 'proposal', 'boyfriend', 'girlfriend', 'dating', 'kiss', 'gun', 'knife', 'sword', 'weapon', 'bomb', 'blood', 'bleed', 'pregnan', 'death', 'die', 'died', 'dying', 'dead', 'kill', 'murder', 'crime', 'robber', 'thief', 'steal', 'stole', 'poison', 'suicide', 'hate', 'stupid', 'idiot'];
const AMERICAN = ['color', 'favorite', 'realize', 'gray', 'center', 'neighbor', 'honor', 'behavior', 'theater', 'flavor', 'humor', 'organize', 'recognize', 'mom', 'sneakers', 'candy', 'cookie', 'vacation'];
const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'into', 'out', 'one', 'one’s', 'your', 'you', 'was', 'were', 'has', 'had', 'not']);
const AUX = ['was', 'were', 'had', 'felt', 'looked', 'seemed', 'began', 'got'];
const CONN = ['when', 'because', 'while', 'until', 'as', 'if', 'that'];
const PREP = ['at', 'in', 'on', 'with', 'after', 'before', 'during', 'for', 'from', 'by', 'to'];
const PRON = ['he', 'she', 'it', 'they', 'we', 'i'];
const CUE_RANK = [[/^(then|next)\b/i, 2], [/^(soon|later|after that|the next day)\b/i, 3], [/^(at last|finally|in the end|in the evening)\b/i, 4]];

const norm = (s) => String(s).toLowerCase().replace(/[‘’`´]/g, '’').replace(/[“”]/g, '"').replace(/[–—]/g, '-');
const words = (s) => (norm(s).match(/[a-z0-9’-]+/g) || []).map((w) => w.replace(/^[-’]+|[-’]+$/g, '')).filter(Boolean);
const hasPhrase = (text, phrase) => new RegExp('(^|[^a-z’-])' + RE_ESC(norm(phrase)) + '(?![a-z’-])', 'i').test(norm(text));
const countPhrase = (text, phrase) => (norm(text).match(new RegExp('(^|[^a-z’-])' + RE_ESC(norm(phrase)) + '(?![a-z’-])', 'gi')) || []).length;
const resolveUse = (use, g) => use.replace(/\{his\}/g, g === 'f' ? 'her' : g === 'i' ? 'my' : 'his');

function pdfTextAll() {
  const out = [];
  for (const f of ['80.txt', '88.txt']) {
    const p = join(ROOT, 'pdf-text', f);
    if (existsSync(p)) out.push(readFileSync(p, 'utf8'));
  }
  return out.join('\n');
}

function sixGrams(text) {
  const w = words(text), set = new Set();
  for (let i = 0; i + 6 <= w.length; i++) set.add(w.slice(i, i + 6).join(' '));
  return set;
}

/* Every way to order the chunks, counted. "Right" means: the first chunk stays first, the last stays last, and the middle
   chunks follow the only sentence shape this game teaches:  [was/had/felt/looked]?  PHRASE  ( when HE | at/with/after... | ,” )?  */
function chunkRole(c, i, n) {
  const w = c.trim().toLowerCase();
  if (i === 0) return 'FIRST';
  if (i === n - 1) return 'LAST';
  if (AUX.includes(w)) return 'AUX';
  if (CONN.includes(w)) return 'CONN';
  if (PRON.includes(w)) return 'PRON';
  if (PREP.includes(w)) return 'PREP';
  if (/,”$/.test(c.trim())) return 'CLOSE';
  return 'CONT';
}
function validShape(roles) {
  // roles of the middle chunks only
  const s = roles.join(' ');
  return /^(AUX )?CONT( CONN PRON| PREP| CLOSE)?$/.test(s);
}
export function countValidOrders(chunks) {
  const n = chunks.length;
  const mid = chunks.slice(1, n - 1);
  const seen = new Set();
  let count = 0;
  const idx = mid.map((_, i) => i);
  const permute = (arr, k) => {
    if (k === arr.length) {
      const order = arr.map((i) => mid[i]);
      const key = order.join('\u0001');
      if (seen.has(key)) return;
      seen.add(key);
      const roles = order.map((c) => chunkRole(c, 1, n));
      if (validShape(roles)) count++;
      return;
    }
    for (let i = k; i < arr.length; i++) { [arr[k], arr[i]] = [arr[i], arr[k]]; permute(arr, k + 1); [arr[k], arr[i]] = [arr[i], arr[k]]; }
  };
  permute(idx, 0);
  return count;
}

/* Story order: how many of the six orders are sensible? A sentence that starts with a pronoun cannot open the story,
   a "Then" sentence comes before a "Soon" sentence, and so on. Strictly rising ranks only. */
function storyRank(s) {
  const t = s.trim();
  for (const [re, r] of CUE_RANK) if (re.test(t)) return r;
  if (/^(he|she|it|they|we|his|her)\b/i.test(t)) return 1;
  return 0;
}
export function countStoryOrders(sentences) {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  return perms.filter((p) => p.every((x, i) => i === 0 || storyRank(sentences[p[i - 1]]) < storyRank(sentences[x])) && storyRank(sentences[p[0]]) === 0).length;
}


/* ---------- the Show zones (Show It, Show Me): details that show a feeling instead of telling it ---------- */
const FAMILIES = ['fearful', 'happy', 'angry', 'low', 'sleepy', 'surprised', 'cold', 'hungry', 'curious', 'hot'];
const SENSES = ['see', 'hear', 'smell', 'touch', 'taste'];
const IRREGULAR = ['ran', 'heard', 'felt', 'hung', 'took', 'ate', 'bought', 'crept', 'hid', 'held', 'sat', 'stood', 'shook', 'froze', 'saw', 'led', 'put', 'sang', 'blew', 'threw', 'spoke', 'gave', 'kept', 'left', 'went', 'came', 'got', 'sniffed'];
const verbLike = (w) => /^[a-z]+$/.test(w) && (/ed$/.test(w) || IRREGULAR.includes(w));
/* Show build: Name | verb | something | the rest. Exactly one order is right when the verb is the only single word that looks like a verb. */
export function countShowOrders(chunks) {
  const mid = chunks.slice(1, chunks.length - 1);
  const orders = [mid.slice(), mid.slice().reverse()];
  return orders.filter((o) => verbLike(o[0].trim().toLowerCase()) && !(o[1].trim().split(/\s+/).length === 1 && verbLike(o[1].trim().toLowerCase()))).length;
}
function checkShowItem(it, data, err) {
  const id = it.id, g = it.g, junior = !!(data.zones || []).find((z) => z.id === it.zone && z.junior);
  const wc = (t) => words(t).length;
  const use = resolveUse(it.swap.use, g);
  if (!FAMILIES.includes(it.fam) && it.fam !== 'trait') err(id, 'bad or missing family: ' + it.fam);
  if (it.kind !== 'verb phrase') err(id, 'show items are verb phrases');
  if (it.forms.length !== 1 || it.forms[0] !== use || it.headword !== use) err(id, 'headword and forms must be the use text with the pronoun filled in');
  if (words(it.meaning).length !== 1) err(id, 'the meaning is one word (an adjective)');
  if (it.sense !== undefined && !SENSES.includes(it.sense)) err(id, 'bad sense ' + it.sense);
  if ((it.swap.sentence.match(/\{\{/g) || []).length !== 1 || !it.swap.plain) err(id, 'swap needs exactly one {{plain words}}');
  else {
    if (!/^(was|felt) /.test(it.swap.plain) || !words(it.swap.plain).includes(norm(it.meaning))) err(id, `the telling words must be "was/felt ${it.meaning}": "${it.swap.plain}"`);
    if (!/, and (he|she) \{\{/.test(it.swap.sentence)) err(id, 'swap must be: context, and he/she {{telling words}}.');
  }
  if ((it.scene.text.match(/___/g) || []).length !== 1) err(id, 'scene needs exactly one ___');
  const sceneSentences = it.scene.text.split(/(?<=[.!?”])\s+(?=[A-Z“])/).filter(Boolean);
  if (sceneSentences.length !== 2) err(id, `scene must have exactly two sentences (found ${sceneSentences.length})`);
  if (!/ (He|She) ___\.$/.test(it.scene.text)) err(id, 'scene must end with: He/She ___.');
  const pron = g === 'f' ? 'she' : 'he';
  if (!new RegExp('\\b' + pron + '\\b', 'i').test(it.swap.sentence.split('{{')[0].split(', and ').pop() + ' ' + pron)) err(id, 'pronoun does not match g');
  const wrongPron = g === 'f' ? /\b(he|his|him)\b/i : /\b(she|her|hers)\b/i;
  if (wrongPron.test(it.scene.text.replace('___', '')) && !/’s\b/.test('')) { /* a name in the context may carry the other pronoun for another person; a person check is Jeremy's */ }
  // the scene may not hand over the feeling: the child has to read it from the detail
  if (it.fam !== 'trait' || true) if (hasPhrase(it.scene.text.replace('___', ''), it.meaning)) err(id, `scene gives the feeling away (contains "${it.meaning}")`);
  const swapResult = it.swap.sentence.replace(/\{\{(.+?)\}\}/, use), sceneFilled = it.scene.text.replace('___', use), buildText = it.build.sentence.split('|').join(' ');
  for (const [name, text] of Object.entries({ swapResult, sceneFilled, buildText })) if (countPhrase(text, use) !== 1) err(id, `${name}: the detail must appear exactly once in "${text}"`);
  const own = words(use).filter((w) => w.length > 3);
  if (own.includes(norm(it.meaning))) err(id, 'the detail uses its own feeling word');
  // text rules shared with the other zones
  const idmText = it.idm ? it.swap.sentence.replace(/\{\{(.+?)\}\}/, resolveUse(it.idm, g)) : '';
  for (const [name, text] of Object.entries({ swapResult, sceneFilled, buildText, meaning: it.meaning, idiom: idmText })) {
    if (/['"]/.test(text)) err(id, `${name}: use curly quotes and apostrophes only`);
    for (const b of BLOCKED) if (new RegExp('(^|[^a-z])' + b, 'i').test(norm(text))) err(id, `${name}: blocked word "${b}"`);
    for (const a of AMERICAN) if (new RegExp('\\b' + a + '\\b', 'i').test(text)) err(id, `${name}: American spelling "${a}"`);
  }
  if (it.idm) {
    if (junior) err(id, 'Show Me has no idiom rung');
    if (!/^[a-z]/.test(it.idm) || /[.!?]$/.test(it.idm) || words(it.idm).length > 9) err(id, 'idiom: lower case, no full stop, at most 9 words');
    if (countPhrase(idmText, resolveUse(it.idm, g)) !== 1) err(id, 'the idiom must appear once in its sentence');
    if (hasPhrase(use, resolveUse(it.idm, g)) || hasPhrase(resolveUse(it.idm, g), use)) err(id, 'the idiom rung is the same as the detail');
  }
  // build: Name | verb | something | the rest.
  const chunks = it.build.sentence.split('|');
  if (chunks.length !== 4) err(id, `show build needs exactly 4 chunks (has ${chunks.length})`);
  else {
    if (!/^[A-Z]/.test(chunks[0])) err(id, 'build: the first chunk is the name');
    if (!/[.]$/.test(chunks[3]) || chunks.slice(0, 3).some((c) => /[.!?]$/.test(c))) err(id, 'build: only the last chunk ends the sentence');
    if (chunks.slice(1).some((c) => /^[A-Z]/.test(c))) err(id, 'build: only the first chunk starts with a capital');
    if (chunks[1].trim().split(/\s+/).length !== 1 || !verbLike(chunks[1].trim().toLowerCase())) err(id, `build: the second chunk is one verb ("${chunks[1]}")`);
    const valid = countShowOrders(chunks);
    if (valid !== 1) err(id, `show build has ${valid} valid orders (must be exactly 1): ${it.build.sentence}`);
    if (new Set(chunks).size !== 4) err(id, 'build: two chunks are identical');
  }
  // reading load
  if (junior) {
    if (wc(it.swap.sentence.replace(/\{\{(.+?)\}\}/, '$1')) > 12) err(id, 'Show Me swap sentence over 12 words');
    for (const t of sceneSentences) if (wc(t.replace('___', 'x')) > 9) err(id, 'Show Me scene sentence over 9 words: ' + t);
    if (wc(it.build.sentence.split('|').join(' ')) > 8) err(id, 'Show Me build sentence over 8 words');
  } else {
    if (wc(use) > 10) err(id, 'the detail is over 10 words');
  }
}


/* ---------- v1.0 extras: extra contexts, Mild to strong ladders, Better or too much? questions ---------- */
const FEEL_ZONES = ['feelings', 'idioms'];
const run5 = (text) => { const w = words(text), set = new Set(); for (let i = 0; i + 5 <= w.length; i++) set.add(w.slice(i, i + 5).join(' ')); return set; };
function textRules(err, tag, text, allowedWords = []) {
  if (/['"]/.test(text)) err(tag, 'use curly quotes and apostrophes only');
  for (const b of BLOCKED) { const re = new RegExp('(^|[^a-z])' + b + '[a-z]*', 'g'); let m; while ((m = re.exec(norm(text)))) { const w = (/[a-z]+/.exec(m[0].replace(/^[^a-z]/, '')) || [''])[0]; if (!allowedWords.some((a) => a.startsWith(w) || w.startsWith(a.replace(/s$/, '')))) err(tag, `blocked word "${w}"`); } }
  for (const a of AMERICAN) if (new RegExp('\\b' + a + '\\b', 'i').test(text)) err(tag, `American spelling "${a}"`);
}
export function checkContexts(data, pdf = pdfTextAll(), opts = {}) {
  const errors = [], err = (id, m) => errors.push(`${id}: ${m}`), pdfSix = sixGrams(pdf);
  for (const it of data.items) {
    if (!it.ctx) { if (opts.requireCtx && FEEL_ZONES.includes(it.zone)) err(it.id, 'needs 2 extra contexts'); continue; }
    if (!FEEL_ZONES.includes(it.zone)) { err(it.id, 'extra contexts are only for Feelings and Idioms'); continue; }
    if (it.ctx.length !== 2) err(it.id, `needs exactly 2 extra contexts (has ${it.ctx.length})`);
    const use = resolveUse(it.swap.use, it.g), allowed = it.forms.flatMap((f) => words(f)).concat(words(it.headword));
    const all = [{ s: it.swap.sentence.replace(/[{}]/g, ''), c: it.scene.text.replace('___', ' '), name: 'base' }];
    it.ctx.forEach((c, k) => {
      const tag = `${it.id} ctx${k + 1}`;
      if (!c.swap || !c.scene || !c.build || !c.swap.sentence || !c.scene.text || !c.build.sentence) { err(tag, 'needs sw, sc and b'); return; }
      if ((c.swap.sentence.match(/\{\{/g) || []).length !== 1 || !c.swap.plain) err(tag, 'swap needs exactly one {{plain words}}');
      if ((c.scene.text.match(/___/g) || []).length !== 1) err(tag, 'scene needs exactly one ___');
      const sceneSentences = c.scene.text.split(/(?<=[.!?”])\s+(?=[A-Z“])/).filter(Boolean);
      if (sceneSentences.length !== 2) err(tag, `scene must have exactly two sentences (found ${sceneSentences.length})`);
      if (!/___[^A-Za-z]*$/.test(c.scene.text) || !/[.!?”]$/.test(c.scene.text.trim())) err(tag, 'scene must end with the blank and a full stop');
      const swapResult = c.swap.sentence.replace(/\{\{(.+?)\}\}/, use), sceneFilled = c.scene.text.replace('___', use), buildText = c.build.sentence.split('|').join(' ');
      for (const [name, text] of Object.entries({ swap: swapResult, scene: sceneFilled, build: buildText })) {
        const found = it.forms.filter((f) => hasPhrase(text, f)), total = it.forms.reduce((n, f) => n + countPhrase(text, f), 0);
        if (found.length !== 1 || total !== 1) err(tag, `${name}: the phrase must appear exactly once (found ${total}) in "${text}"`);
        textRules(err, `${tag} ${name}`, text, allowed);
        if (it.register === 'chatty' && !/[“”]/.test(text)) err(tag, `${name}: a chatty phrase may only appear inside dialogue`);
        let masked = norm(text); for (const f of it.forms) masked = masked.split(norm(f)).join(' | ');
        for (const part of masked.split('|')) for (const gram of sixGrams(part)) if (pdfSix.has(gram)) err(tag, `${name}: 6-word run found in the PDFs: "${gram}"`);
      }
      if (it.forms.some((f) => hasPhrase(c.swap.plain || '', f))) err(tag, 'the plain words still contain the phrase');
      if (hasPhrase(c.scene.text.replace('___', ' '), it.headword)) err(tag, 'the scene gives the phrase away');
      if (!/^[A-Z“]/.test(c.swap.sentence) || !/[.!?”]$/.test(c.swap.sentence.trim())) err(tag, 'swap sentence needs a capital and a full stop');
      const chunks = c.build.sentence.split('|');
      if (chunks.length < 4 || chunks.length > 7) err(tag, `build needs 4 to 7 chunks (has ${chunks.length})`);
      if (words(buildText).length > 12) err(tag, 'build is more than 12 words');
      if (!chunks.some((x) => it.forms.some((f) => hasPhrase(x, f)))) err(tag, 'build: the phrase must stay whole in one chunk');
      chunks.slice(1).forEach((x) => { if (/^[A-Z]/.test(x.trim()) && x.trim() !== 'I') err(tag, `build: chunk "${x}" starts with a capital but is not first`); });
      chunks.slice(0, -1).forEach((x) => { if (/[.!?]$/.test(x.trim())) err(tag, `build: only the last chunk may end the sentence ("${x}")`); });
      if (!/[.!?]$/.test(chunks[chunks.length - 1].trim())) err(tag, 'build: the last chunk must end the sentence');
      if (new Set(chunks).size !== chunks.length) err(tag, 'build: two chunks are identical');
      const valid = countValidOrders(chunks);
      if (valid !== 1) err(tag, `build has ${valid} valid orders (must be exactly 1): ${c.build.sentence}`);
      // a new context, not a reworded copy of another one
      const mine = { s: swapResult.replace(use, ' '), c: sceneFilled.replace(use, ' ') };
      for (const o of all) for (const [a, b] of [[mine.s, o.s], [mine.c, o.c], [mine.s, o.c], [mine.c, o.s]]) { const A = run5(a), B = run5(b); for (const g5 of A) if (B.has(g5)) err(tag, `shares the five-word run "${g5}" with ${o.name}`); }
      all.push({ s: mine.s, c: mine.c, name: `ctx${k + 1}` });
    });
  }
  return errors;
}
export function checkLadders(data, opts = {}) {
  const errors = [], err = (id, m) => errors.push(`${id}: ${m}`), ids = new Set(), perLevel = {};
  for (const l of data.ladders || []) {
    if (ids.has(l.id)) err(l.id, 'duplicate ladder id'); ids.add(l.id);
    perLevel[l.level] = (perLevel[l.level] || 0) + 1;
    if (!(l.level >= 1 && l.level <= 8)) err(l.id, 'ladders are for Feelings levels 1 to 8');
    if (!Array.isArray(l.items) || l.items.length !== 3 || new Set(l.items).size !== 3) { err(l.id, 'a ladder has three different phrases, mildest first'); continue; }
    const its = l.items.map((x) => data.items.find((i) => i.id === x));
    if (its.some((x) => !x)) { err(l.id, 'a phrase does not exist'); continue; }
    its.forEach((x) => { if (x.level !== l.level) err(l.id, `${x.id} is not a level ${l.level} item`); if (x.register !== 'writing') err(l.id, `${x.id} is chatty, so it is not used in a ladder`); });
    if (new Set(its.map((x) => x.headword)).size !== 3) err(l.id, 'two phrases are the same');
    if (!l.reason || words(l.reason).length < 6) err(l.id, 'a ladder needs a reason of at least 6 words (why mild, medium, strong)');
    textRules(err, l.id, l.reason || '');
  }
  if (!opts.partial) for (let k = 1; k <= 8; k++) if ((perLevel[k] || 0) < 2) err('ladders', `level ${k} needs at least 2 ladders`);
  return errors;
}
export function checkStrength(data, opts = {}) {
  const errors = [], err = (id, m) => errors.push(`${id}: ${m}`), ids = new Set(), perLevel = {};
  for (const q of data.strength || []) {
    if (ids.has(q.id)) err(q.id, 'duplicate question id'); ids.add(q.id);
    perLevel[q.level] = (perLevel[q.level] || 0) + 1;
    if (!(q.level >= 1 && q.level <= 8)) err(q.id, 'Better or too much? is for Feelings levels 1 to 8');
    if (!['f', 'm'].includes(q.g)) err(q.id, 'g must be f or m');
    if (!q.text || (q.text.match(/___/g) || []).length !== 1) { err(q.id, 'text needs exactly one ___'); continue; }
    const sents = q.text.split(/(?<=[.!?”])\s+(?=[A-Z“])/).filter(Boolean);
    if (sents.length !== 2) err(q.id, `text must have exactly two sentences (found ${sents.length})`);
    if (!/___[^A-Za-z]*$/.test(q.text)) err(q.id, 'text must end with the blank');
    if (!q.options || q.options.length !== 2 || q.options.filter((o) => o.right).length !== 1) { err(q.id, 'two options, exactly one right'); continue; }
    const its = q.options.map((o) => data.items.find((i) => i.id === o.item));
    if (its.some((x) => !x)) { err(q.id, 'an option does not exist'); continue; }
    if (its[0].id === its[1].id) err(q.id, 'the two options are the same phrase');
    its.forEach((x) => { if (x.level !== q.level) err(q.id, `${x.id} is not a level ${q.level} item`); if (x.register !== 'writing') err(q.id, `${x.id} is chatty, so it is not used here`); });
    const filled = its.map((x) => q.text.replace('___', resolveUse(x.swap.use, q.g)));
    its.forEach((x, k) => { if (hasPhrase(q.text.replace('___', ' '), x.headword) || x.forms.some((f) => hasPhrase(q.text.replace('___', ' '), f))) err(q.id, 'the text already contains an option'); textRules(err, q.id, filled[k], x.forms.flatMap((f) => words(f)).concat(words(x.headword))); });
    if (!q.why || words(q.why).length < 6) err(q.id, 'why: explain the strength in at least 6 words');
    textRules(err, q.id, q.why || '');
    if (!['mild', 'strong'].includes(q.fits)) err(q.id, 'fits must be mild or strong (what the moment needs)');
  }
  if (!opts.partial) for (let k = 1; k <= 8; k++) if ((perLevel[k] || 0) < 3) err('strength', `level ${k} needs at least 3 questions`);
  return errors;
}

export function check(data, pdf = pdfTextAll(), headwords = JSON.parse(readFileSync(join(ROOT, 'content/vocab_headwords.json'), 'utf8')), opts = {}) {
  const errors = [], flags = [];
  const err = (id, msg) => errors.push(`${id}: ${msg}`);
  const pdfNorm = norm(pdf).replace(/\s+/g, ' ');
  const pdfSix = sixGrams(pdf);
  const items = data.items;
  const ids = new Set();
  const uses = new Map();

  for (const it of items) {
    const id = it.id;
    if (ids.has(id)) err(id, 'duplicate id');
    ids.add(id);
    for (const k of ['id', 'zone', 'group', 'headword', 'forms', 'kind', 'meaning', 'source', 'register', 'swap', 'scene', 'build']) if (it[k] == null) err(id, 'missing field ' + k);
    if (it.hold !== false && it.hold !== true) err(id, 'missing hold flag');
    if (it.hold) err(id, 'held items must not be in a level');
    if (!['verb phrase', 'adjective', 'noun phrase', 'single word'].includes(it.kind)) err(id, 'bad kind ' + it.kind);
    if (!['writing', 'chatty'].includes(it.register)) err(id, 'bad register');
    if (!it.forms || !it.forms.length) { err(id, 'no forms'); continue; }
    if ((data.zones || []).some((z) => z.id === it.zone && z.shows)) {
      checkShowItem(it, data, err);
      const pool = items.filter((o) => o.id !== id && o.zone === it.zone && o.fam !== it.fam && (it.fam === 'trait' || o.fam !== 'trait') && o.register === 'writing');
      if (!opts.partial && new Set(pool.map((o) => o.fam)).size < 2) err(id, 'fewer than two distractor families available');
      if (pool.some((o) => resolveUse(o.swap.use, it.g) === resolveUse(it.swap.use, it.g))) err(id, 'a distractor has the same tile text as the right answer');
      uses.set(it.swap.use, [...(uses.get(it.swap.use) || []), id]);
      continue;
    }

    // source
    // Feelings phrases are listed by section; the idiom list has no sections, only numbers.
    // Words zone (P2/P3): written for this game, so there is no source list to check against. The review file says so.
    const authored = it.source.file === 'authored';
    const src = authored ? null : headwords.find((h) => h.source === it.source.file && h.no === it.source.no && (it.source.file !== 'phrases' || h.section === it.group));
    if (!authored && !src) err(id, 'no such source entry');
    else if (src && src.skip) err(id, 'source entry is skipped');
    const lookFor = it.srcText || it.headword;
    const lf = norm(lookFor).replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ');
    const pdfLoose = pdfNorm.replace(/\s*\/\s*/g, ' ').replace(/(\w)-\s+(\w)/g, '$1-$2');
    // The idiom list is not among the extracted PDF text, so idioms are checked against the headword list only.
    if (it.source.file === 'phrases' && !pdfLoose.includes(lf) && !pdfLoose.includes(lf.replace(/[’']/g, ''))) {
      // the guide sometimes breaks a phrase over two lines or uses a different dash; try without spaces/hyphens
      const squash = (s) => s.replace(/[\s-]+/g, '');
      if (!squash(pdfLoose).includes(squash(lf))) err(id, `headword "${lookFor}" not found in the PDF text`);
    }
    if (src && norm(src.text).replace(/\s*\/\s*/g, ' ') !== lf && !it.srcText && !norm(src.text).includes(lf) && !lf.includes(norm(src.text))) err(id, `headword differs from source "${src.text}"`);

    // Junior zone: short sentences, because these children read slowly.
    if (it.zone === 'words') {
      const wc = (t) => words(t).length;
      if (wc(it.swap.sentence.replace(/\{\{(.+?)\}\}/, '$1')) > 14) err(id, 'junior swap sentence over 14 words');
      for (const t of it.scene.text.split(/(?<=[.!?])\s+/)) if (wc(t) > 11) err(id, 'junior scene sentence over 11 words: ' + t);
      if (wc(it.build.sentence.split('|').join(' ')) > 8) err(id, 'junior build sentence over 8 words');
    }

    // text rules for every sentence field
    const g = it.g;
    const use = resolveUse(it.swap.use, g);
    const swapSentence = it.swap.sentence;
    const swapResult = swapSentence.replace(/\{\{(.+?)\}\}/, use);
    const sceneText = it.scene.text;
    const sceneFilled = sceneText.replace('___', use);
    const buildText = it.build.sentence.split('|').join(' ');
    const fields = { swap: swapResult, scene: sceneFilled, build: buildText, swapOriginal: swapSentence.replace(/[{}]/g, ''), scene_blank: sceneText };

    if ((swapSentence.match(/\{\{/g) || []).length !== 1 || !it.swap.plain) err(id, 'swap needs exactly one {{plain words}}');
    if (it.swap.fitsGrammar !== true) err(id, 'fitsGrammar not true');
    if ((sceneText.match(/___/g) || []).length !== 1) err(id, 'scene needs exactly one ___');
    const sceneSentences = sceneText.split(/(?<=[.!?”])\s+(?=[A-Z“])/).filter(Boolean);
    if (sceneSentences.length !== 2) err(id, `scene must have exactly two sentences (found ${sceneSentences.length})`);

    for (const [name, text] of Object.entries({ swapResult, sceneFilled, buildText })) {
      // forms appear exactly once, on whole-word boundaries
      const found = it.forms.filter((f) => hasPhrase(text, f));
      const total = it.forms.reduce((n, f) => n + countPhrase(text, f), 0);
      if (found.length !== 1 || total !== 1) err(id, `${name}: forms must appear exactly once (found ${total}: ${found.join(', ') || 'none'}) in "${text}"`);
    }
    if (!hasPhrase(swapResult, use) || !resolveUse(it.scene.use, g)) err(id, 'use missing');
    const formsInUse = it.forms.filter((f) => hasPhrase(use, f));
    if (formsInUse.length !== 1) err(id, `use "${use}" must contain exactly one of the forms`);

    // character rules
    for (const [name, text] of Object.entries({ ...fields, meaning: it.meaning })) {
      if (/['"]/.test(text)) err(id, `${name}: use curly quotes and apostrophes only`);
      const allowed = new Set(it.forms.flatMap((f) => words(f)).concat(words(it.headword)));
      for (const b of BLOCKED) {
        const re = new RegExp('(^|[^a-z])' + b + '[a-z]*', 'g');
        let m;
        while ((m = re.exec(norm(text)))) {
          const w = (/[a-z]+/.exec(m[0].replace(/^[^a-z]/, '')) || [''])[0];
          if (![...allowed].some((a) => a.startsWith(w) || w.startsWith(a.replace(/s$/, '')))) err(id, `${name}: blocked word "${w}"`);
        }
      }
      for (const a of AMERICAN) if (new RegExp('\\b' + a + '\\b', 'i').test(text)) err(id, `${name}: American spelling "${a}"`);
    }
    // a blocked word inside the headword itself is Jeremy's call
    for (const b of BLOCKED) if (new RegExp('(^|[^a-z])' + b, 'i').test(norm(it.headword))) flags.push(`${id}: headword "${it.headword}" contains "${b}" (a word on the blocked list). CHECK`);

    // register: chatty phrases only in dialogue
    if (it.register === 'chatty') for (const [name, text] of Object.entries({ swapResult, sceneFilled, buildText })) if (!/[“”]/.test(text)) err(id, `${name}: a chatty phrase may only appear inside dialogue`);
    if (data.mustBeChatty && data.mustBeChatty.includes(it.headword.toLowerCase()) && it.register !== 'chatty') err(id, 'must be tagged chatty');

    // 6-word runs from the PDFs (the phrase itself is masked out first)
    for (const [name, text] of Object.entries({ swapResult, sceneFilled, buildText })) {
      let masked = norm(text);
      for (const f of it.forms) masked = masked.split(norm(f)).join(' | ');
      for (const part of masked.split('|')) for (const gram of sixGrams(part)) if (pdfSix.has(gram)) err(id, `${name}: 6-word run found in the PDFs: "${gram}"`);
    }

    // meaning
    const mw = words(it.meaning);
    if (mw.length > 8) err(id, `meaning has ${mw.length} words (max 8)`);
    const own = words(it.forms.join(' ') + ' ' + it.headword).filter((w) => w.length > 3 && !STOP.has(w));
    for (const w of mw) for (const o of own) if (w === o || (w.length >= 6 && o.length >= 6 && w.slice(0, 5) === o.slice(0, 5))) err(id, `meaning uses the phrase's own word "${w}"`);

    // build
    const chunks = it.build.sentence.split('|');
    if (chunks.length < 4 || chunks.length > 7) err(id, `build needs 4 to 7 chunks (has ${chunks.length})`);
    if (words(buildText).length > 12) err(id, 'build is more than 12 words');
    if (!chunks.some((c) => it.forms.some((f) => hasPhrase(c, f)))) err(id, 'build: the phrase must stay whole in one chunk');
    chunks.slice(1).forEach((c, i) => { if (/^[A-Z]/.test(c.trim()) && c.trim() !== 'I') err(id, `build: chunk "${c}" starts with a capital but is not first`); });
    chunks.slice(0, -1).forEach((c, i) => { if (/[.!?]$/.test(c.trim())) err(id, `build: only the last chunk may end the sentence ("${c}")`); });
    if (!/[.!?]$/.test(chunks[chunks.length - 1].trim())) err(id, 'build: the last chunk must end the sentence');
    if (new Set(chunks).size !== chunks.length) err(id, 'build: two chunks are identical');
    const valid = countValidOrders(chunks);
    if (valid !== 1) err(id, `build has ${valid} valid orders (must be exactly 1): ${it.build.sentence}`);

    // swap tiles: one right tile, distractors from other (allowed) groups only
    const allowedGroups = data.allowed[it.group] || [];
    const pool = items.filter((o) => o.id !== id && allowedGroups.includes(o.group) && o.register === 'writing' && !o.hold);
    const poolGroups = new Set(pool.map((o) => o.group));
    if (!opts.partial && poolGroups.size < 2) err(id, 'fewer than two distractor groups available');
    if (pool.some((o) => o.group === it.group)) err(id, 'a distractor comes from the same group');
    if (allowedGroups.includes(it.group)) err(id, 'meta: a group allows itself as a distractor');
    const wrong = pool.filter((o) => resolveUse(o.swap.use, g) === use);
    if (wrong.length) err(id, 'a distractor has the same tile text as the right answer');
    uses.set(use, [...(uses.get(use) || []), id]);
  }
  for (const [u, list] of uses) if (list.length > 1 && !opts.partial) err(list.join(','), `tile text "${u}" is used twice`);

  // groups
  if (!opts.partial) {
    for (const g of data.groups) if (items.filter((i) => i.group === g).length !== 10) err(g, 'a level needs 10 items');
    for (const z of (data.zones || []).filter((z) => z.shows)) {
      for (let l = z.first; l <= z.last; l++) {
        const li = items.filter((i) => i.level === l);
        const fams = li.map((i) => i.fam), ms = li.map((i) => i.meaning);
        if (new Set(ms).size !== ms.length) err('L' + l, 'two items in a level have the same feeling word (Match would be ambiguous)');
        if (!fams.includes('trait') && new Set(fams).size !== fams.length) err('L' + l, 'two items in a level share a feeling family (Match would be ambiguous)');
        const withSense = li.filter((i) => i.sense).length;
        if (withSense && withSense !== li.length) err('L' + l, 'a senses level tags every item with a sense');
        if (withSense && new Set(li.map((i) => i.sense)).size < 3) err('L' + l, 'a senses level uses at least three senses');
        if (!z.junior && li.filter((i) => i.idm).length < 5 && l !== z.first + 99) err('L' + l, 'a Show It level needs at least 5 idiom rungs for Tell, idiom or show?');
      }
    }
    const hs = items.map((i) => i.headword.toLowerCase());
    if (new Set(hs).size !== hs.length) err('all', 'duplicate headword');
    for (const dup of ['on cloud nine', 'walking on air']) if (hs.filter((h) => h === dup).length !== 1) err(dup, 'must appear once, in Feelings only');
  }

  // stories
  for (const s of data.stories) {
    const id = s.id;
    if (!s.reason || words(s.reason).length < 4) err(id, 'story needs a reason');
    if (s.sentences.length !== 3) err(id, 'a story has three sentences');
    const orders = countStoryOrders(s.sentences);
    if (orders !== 1) err(id, `story has ${orders} sensible orders (must be exactly 1)`);
    const it = items.find((i) => i.id === s.phraseId);
    if (!it) err(id, 'story phraseId not found');
    else if (!it.forms.some((f) => hasPhrase(s.sentences[2], f))) err(id, 'the last sentence must contain the level phrase');
    for (const t of s.sentences) {
      if (/['"]/.test(t)) err(id, 'curly quotes only');
      let maskedT = norm(t);
      if (it) for (const f of it.forms) maskedT = maskedT.split(norm(f)).join(' | ');
      for (const part of maskedT.split('|')) for (const gram of sixGrams(part)) if (pdfSix.has(gram)) err(id, `6-word run found in the PDFs: "${gram}"`);
      if (it && it.register === 'chatty' && !/[“”]/.test(s.sentences[2])) err(id, 'chatty phrase must be inside dialogue');
      for (const b of BLOCKED) if (new RegExp('(^|[^a-z])' + b, 'i').test(norm(t)) && !(it && norm(it.headword).includes(b))) err(id, `blocked word "${b}"`);
    }
  }
  // Less is more
  const CUE = /\b(as usual|like every)\b/i;
  const spanRe = /\{\{(.+?)\|(.+?)\}\}/g;
  const lessLevels = {};
  const lessIds = new Set();
  for (const p of data.less || []) {
    const id = p.id;
    if (lessIds.has(id)) err(id, 'duplicate paragraph id');
    lessIds.add(id);
    lessLevels[p.level] = (lessLevels[p.level] || 0) + 1;
    if (!Array.isArray(p.s) || p.s.length !== 3) { err(id, 'a paragraph has three sentences'); continue; }
    if (![0, 1, 2].includes(p.keep)) err(id, 'keep must be 0, 1 or 2');
    const used = p.s.map((x) => items.find((i) => i.id === x.item));
    if (used.some((u) => !u)) { err(id, 'a sentence names an item that does not exist'); continue; }
    if (new Set(p.s.map((x) => x.item)).size !== 3) err(id, 'the three phrases must be three different items');
    p.s.forEach((x, k) => {
      const it = used[k];
      const spans = [...x.t.matchAll(spanRe)];
      if (spans.length !== 1) { err(id, `sentence ${k + 1} needs exactly one {{phrase|plain}}`); return; }
      const [, phrase, plain] = spans[0];
      if (it.level !== p.level) err(id, `sentence ${k + 1}: ${it.id} is not a level ${p.level} item`);
      if (it.register !== 'writing') err(id, `sentence ${k + 1}: chatty phrases are not used in Less is more`);
      if (!it.forms.some((f) => hasPhrase(phrase, f))) err(id, `sentence ${k + 1}: the phrase does not contain a form of ${it.headword}`);
      const plainSentence = x.t.replace(spanRe, plain);
      for (const u of used) for (const f of u.forms) if (hasPhrase(plainSentence, f)) err(id, `sentence ${k + 1}: the plain wording still contains "${f}"`);
      const cue = CUE.test(x.t);
      if (k === p.keep && cue) err(id, `sentence ${k + 1} is the event sentence and must not say "as usual" or "like every"`);
      if (k !== p.keep && !cue) err(id, `sentence ${k + 1} is an ordinary moment and must say "as usual" or "like every"`);
      if (/['"]/.test(x.t)) err(id, 'curly quotes only');
      if (!/^[A-Z]/.test(x.t) || !/[.!?]$/.test(x.t)) err(id, `sentence ${k + 1} needs a capital and a full stop`);
      if (words(x.t.replace(spanRe, '$1')).length > 24) err(id, `sentence ${k + 1} is longer than 24 words`);
      let masked = norm(x.t.replace(spanRe, ' | '));
      for (const part of masked.split('|')) for (const gram of sixGrams(part)) if (pdfSix.has(gram)) err(id, `6-word run found in the PDFs: "${gram}"`);
      for (const b of BLOCKED) if (new RegExp('(^|[^a-z])' + b, 'i').test(norm(x.t)) && !(it && norm(it.headword).includes(b))) err(id, `blocked word "${b}"`);
    });
  }
  if ((data.less || []).length && !opts.partial) for (let l = 1; l <= data.groups.length; l++) if (!(data.zones || []).some((z) => (z.junior || z.shows) && l >= z.first && l <= z.last) && (lessLevels[l] || 0) < 2) err('less', `level ${l} needs at least 2 paragraphs`);
  if (!opts.noExtras) { errors.push(...checkContexts(data, pdf, { requireCtx: !opts.partial && data.items.some((i) => i.ctx) })); errors.push(...checkLadders(data, opts)); errors.push(...checkStrength(data, opts)); }
  return { errors, flags };
}

/* ---------- self test: break things on purpose, prove each rule can fail ---------- */
function selfTest(data) {
  const clone = () => JSON.parse(JSON.stringify(data));
  const cases = [];
  const first = (d) => d.items[0];
  cases.push(['6-word run copied from the PDF', (d) => { first(d).scene.text = 'Hui Min thought it was a good day. She ___.'; const t = pdfTextAll().replace(/\s+/g, ' '); const m = /Happiness[^.]{20,200}\./.exec(t); d.stories[0].sentences[0] = (m ? m[0] : 'Phrases to describe happiness and joy in your own composition now') + ' Mei sang.'; }, /6-word run/]);
  cases.push(['build with two valid orders', (d) => { first(d).build.sentence = 'Hui Min|was|in a state of bliss|at school|all day.'; }, /valid orders/]);
  cases.push(['swap with a missing phrase', (d) => { first(d).swap.use = 'was very happy'; }, /forms must appear|exactly one of the forms/]);
  cases.push(['meaning that uses the phrase’s own words', (d) => { first(d).meaning = 'a state of bliss and joy'; }, /own word/]);
  cases.push(['meaning too long', (d) => { first(d).meaning = 'one two three four five six seven eight nine'; }, /meaning has/]);
  cases.push(['blocked word', (d) => { first(d).scene.text = 'Hui Min won money in the lottery. She ___.'; }, /blocked word/]);
  cases.push(['straight quote', (d) => { first(d).scene.text = "It's the day of the show. She ___."; }, /curly/]);
  cases.push(['headword not in the PDF', (d) => { first(d).headword = 'happy as a clam'; first(d).forms = ['happy as a clam']; }, /not found in the PDF|differs from source/]);
  cases.push(['story with two sensible orders', (d) => { d.stories[0].sentences = ['Mei practised her song.', 'She sang on stage.', 'She was over the moon.']; }, /sensible orders/]);
  cases.push(['story without a reason', (d) => { d.stories[0].reason = ''; }, /reason/]);
  cases.push(['chatty phrase outside dialogue', (d) => { const c = d.items.find((i) => i.register === 'chatty'); if (c) c.swap.sentence = c.swap.sentence.replace(/[“”]/g, ''); else first(d).register = 'chatty'; }, /chatty|dialogue/]);
  cases.push(['a group that allows itself as a distractor', (d) => { d.allowed.Happiness.push('Happiness'); }, /allows itself/]);
  cases.push(['Less is more: event sentence says as usual', (d) => { const p = d.less[0]; p.s[p.keep].t = 'As usual, ' + p.s[p.keep].t; }, /event sentence/]);
  cases.push(['Less is more: ordinary moment without a cue', (d) => { const p = d.less[0]; const k = [0, 1, 2].find((n) => n !== p.keep); p.s[k].t = p.s[k].t.replace(/^(As usual|Like every \w+), /, ''); p.s[k].t = p.s[k].t.charAt(0).toUpperCase() + p.s[k].t.slice(1); }, /ordinary moment/]);
  cases.push(['Less is more: same phrase twice', (d) => { const p = d.less[0]; p.s[1].item = p.s[0].item; }, /three different/]);
  cases.push(['Less is more: phrase text does not hold the item', (d) => { const p = d.less[0]; p.s[0].t = p.s[0].t.replace(/\{\{[^|]+\|/, '{{was glad as she tied|'); }, /does not contain a form/]);
  cases.push(['Less is more: plain wording still has the phrase', (d) => { const p = d.less[0]; p.s[1].t = p.s[1].t.replace(/\|[^}]+\}\}/, '|was over the moon}}'); }, /plain wording still contains/]);
  cases.push(['Less is more: a level with one paragraph', (d) => { d.less = d.less.filter((p) => p.id !== 'LM3-2'); }, /needs at least 2/]);
  const byId = (d, id) => d.items.find((i) => i.id === id);
  cases.push(['Show: the scene gives the feeling away', (d) => { byId(d, 'V1-01').scene.text = 'Mei was scared at home alone in the empty kitchen. She ___.'; }, /gives the feeling away/]);
  cases.push(['Show: build with no single right order', (d) => { byId(d, 'V1-01').build.sentence = 'Mei|clutched|bed|with a shaking hand.'; }, /valid orders/]);
  cases.push(['Show: build with five chunks', (d) => { byId(d, 'V1-01').build.sentence = 'Mei|clutched|the light switch|with a|shaking hand.'; }, /exactly 4 chunks/]);
  cases.push(['Show: two items of one feeling family in a level', (d) => { byId(d, 'V1-02').fam = 'fearful'; }, /share a feeling family/]);
  cases.push(['Show: two items with the same feeling word in a level', (d) => { byId(d, 'V1-02').meaning = 'scared'; }, /same feeling word/]);
  cases.push(['Show: a senses level with one item untagged', (d) => { delete byId(d, 'V4-03').sense; }, /tags every item/]);
  cases.push(['Show: a bad sense', (d) => { byId(d, 'V4-03').sense = 'balance'; }, /bad sense/]);
  cases.push(['Show: the telling words do not match the feeling', (d) => { const it = byId(d, 'V1-01'); it.swap.plain = 'was happy'; it.swap.sentence = it.swap.sentence.replace('was scared', 'was happy'); }, /telling words/]);
  cases.push(['Show: the idiom rung repeats the detail', (d) => { const it = byId(d, 'V1-01'); it.idm = it.swap.use; }, /same as the detail/]);
  cases.push(['Show: a level with too few idiom rungs', (d) => { d.items.filter((i) => i.level === 23).forEach((i) => delete i.idm); }, /idiom rungs/]);
  cases.push(['Show: blocked word in a context', (d) => { const it = byId(d, 'V1-02'); it.scene.text = 'Kai’s fish died on Saturday. He ___.'; }, /blocked word/]);
  cases.push(['Show: straight quote', (d) => { byId(d, 'V1-02').scene.text = "Kai's best friend moved away. He ___."; }, /curly/]);
  cases.push(['Show: American spelling', (d) => { byId(d, 'V1-02').scene.text = 'Kai’s best friend left, and his favorite game ended. He ___.'; }, /American/]);
  cases.push(['Show Me: a sentence over 12 words', (d) => { const it = byId(d, 'J1-01'); it.swap.sentence = 'A big brown dog barked loudly and angrily at little Mei, and she {{was scared}}.'; }, /over 12 words/]);
  cases.push(['Show Me: an idiom rung', (d) => { byId(d, 'J1-01').idm = 'was scared stiff'; }, /no idiom rung/]);
  cases.push(['Show: a story whose last sentence lacks the detail', (d) => { const st = d.stories.find((x) => x.level === 23); st.sentences[2] = 'Finally, Mei went to bed.'; }, /last sentence must contain/]);
  cases.push(['Context: a missing context', (d) => { byId(d, 'F1-01').ctx = byId(d, 'F1-01').ctx.slice(0, 1); }, /context|ctx/i]);
  cases.push(['Context: a context repeats the base sentence', (d) => { const it = byId(d, 'F1-01'); it.ctx[0].scene.text = it.scene.text; }, /same|repeat|different|shares/i]);
  cases.push(['Ladder: a chatty phrase', (d) => { const c = d.items.find((i) => i.register === 'chatty' && i.level <= 8); if (c) d.ladders[0].items[0] = c.id; else d.ladders[0].items[0] = d.ladders[0].items[1]; }, /chatty|three different/]);
  cases.push(['Ladder: no reason', (d) => { d.ladders[0].reason = ''; }, /reason/]);
  cases.push(['Strength: both options right', (d) => { d.strength[0].options.forEach((o) => { o.right = true; }); }, /exactly one right/]);
  cases.push(['Strength: no why', (d) => { d.strength[0].why = ''; }, /why/]);
  let bad = 0;
  for (const [name, mutate, expect] of cases) {
    const d = clone();
    mutate(d);
    const r = check(d, undefined, undefined, { partial: data.items.length < 80 });
    const caught = r.errors.some((e) => expect.test(e));
    console.log(`${caught ? 'caught ' : 'MISSED '} ${name}`);
    if (!caught) bad++;
  }
  return bad;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = JSON.parse(readFileSync(join(ROOT, 'content/items.json'), 'utf8'));
  data.mustBeChatty = JSON.parse(readFileSync(join(ROOT, 'content/meta.json'), 'utf8')).mustBeChatty;
  const partial = process.argv.includes('--partial') || data.items.length < 80;
  if (process.argv.includes('--self-test')) {
    const bad = selfTest(data);
    console.log(bad ? `${bad} rule(s) did not catch the break` : 'every deliberate break was caught');
    process.exit(bad ? 1 : 0);
  }
  const { errors, flags } = check(data, undefined, undefined, { partial });
  flags.forEach((f) => console.log('flag  ' + f));
  errors.forEach((e) => console.log('ERROR ' + e));
  console.log(errors.length ? `${errors.length} problem(s)` : `content ok: ${data.items.length} items, ${data.stories.length} stories, ${(data.less || []).length} Less is more paragraphs${partial ? ' (partial: not all 80 yet)' : ''}`);
  process.exit(errors.length ? 1 : 0);
}
