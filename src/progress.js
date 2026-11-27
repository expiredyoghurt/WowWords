// Saved progress: what a pupil has done, merged so that nothing is ever lost when two devices or a bad connection
// are involved. The same rules run in public/js/net.js on the device (test/server/progress.test.mjs checks they agree).

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31]; // 1 to 8 Feelings, 9 to 16 Idioms, 17 to 22 Words (P2/P3), 23 to 28 Show It, 29 to 31 Show Me (P2/P3)
const ACTIVITIES = ['swap', 'match', 'scene', 'build', 'story', 'less', 'rung', 'senses'];
const WISELY = [2, 5];
const ITEM_ID = /^([FI][1-8]|W[1-6]|V[1-6]|J[1-3])-\d{2}$/;
// The book friend: only the colour and the accessory worn are saved. An accessory counts only once its zone has enough cards.
const ZONE_OF_PREFIX = { F: 'feelings', I: 'idioms', W: 'words', V: 'show', J: 'showjr' };
const ACCESSORY_AT = { heart: ['feelings', 24], bubble: ['idioms', 24], wings: ['words', 18], glasses: ['show', 18], lantern: ['showjr', 9] };
function cleanPet(raw, cards) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const pet = { c: cap(d.c, 3), w: '', set: !!d.set };
  const zc = {};
  for (const id of Object.keys(cards)) { const z = ZONE_OF_PREFIX[id[0]]; if (z) zc[z] = (zc[z] || 0) + 1; }
  const rule = ACCESSORY_AT[d.w];
  if (rule && (zc[rule[0]] || 0) >= rule[1]) pet.w = d.w;
  return pet;
}
const cap = (n, max) => Math.max(0, Math.min(max, Number.isFinite(+n) ? Math.floor(+n) : 0));

export function fresh() {
  return { v: 1, levels: {}, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 0, pet: { c: 0, w: '', set: false } };
}

// Keeps only what the game itself can make, and clamps it. Anything else (and the sound and motion settings, which stay on the device) is dropped.
export function sanitize(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const out = fresh();
  for (const l of LEVELS) {
    const v = d.levels && d.levels[l];
    if (v && v.done) out.levels[l] = { done: true, stars: Math.max(1, cap(v.stars, 3)) };
  }
  for (const [k, n] of Object.entries((d.cards && typeof d.cards === 'object') ? d.cards : {})) if (ITEM_ID.test(k) && n) out.cards[k] = 1;
  for (const [k, n] of Object.entries((d.missed && typeof d.missed === 'object') ? d.missed : {})) {
    if (ITEM_ID.test(k) && cap(n, 999)) out.missed[k] = cap(n, 999);
  }
  for (const a of ACTIVITIES) if (d.seen && d.seen[a]) out.seen[a] = true;
  for (const l of WISELY) if (d.wisely && d.wisely[l]) out.wisely[l] = true;
  out.rounds = cap(d.rounds, 99999);
  out.pet = cleanPet(d.pet, out.cards);
  return out;
}

// merge(old, incoming): done and cards are kept once earned, stars and counts only go up.
export function merge(a, b) {
  const x = sanitize(a), y = sanitize(b), out = fresh();
  for (const l of LEVELS) {
    const p = x.levels[l], q = y.levels[l];
    if (p || q) out.levels[l] = { done: true, stars: Math.max(p ? p.stars : 0, q ? q.stars : 0) };
  }
  for (const k of new Set([...Object.keys(x.cards), ...Object.keys(y.cards)])) out.cards[k] = 1;
  for (const k of new Set([...Object.keys(x.missed), ...Object.keys(y.missed)])) out.missed[k] = Math.max(x.missed[k] || 0, y.missed[k] || 0);
  for (const a of ACTIVITIES) if (x.seen[a] || y.seen[a]) out.seen[a] = true;
  for (const l of WISELY) if (x.wisely[l] || y.wisely[l]) out.wisely[l] = true;
  out.rounds = Math.max(x.rounds, y.rounds);
  out.pet = cleanPet(y.pet.set ? y.pet : x.pet, out.cards); // a choice made on a device wins; otherwise keep what the account had
  return out;
}
