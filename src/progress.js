// Saved progress: what a pupil has done, merged so that nothing is ever lost when two devices or a bad connection
// are involved. The same rules run in public/js/net.js on the device (test/server/progress.test.mjs checks they agree).

export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]; // 1 to 8 Feelings, 9 to 16 Idioms, 17 to 22 Words (P2/P3)
const ACTIVITIES = ['swap', 'match', 'scene', 'build', 'story', 'less'];
const WISELY = [2, 5];
const ITEM_ID = /^([FI][1-8]|W[1-6])-\d{2}$/;
const cap = (n, max) => Math.max(0, Math.min(max, Number.isFinite(+n) ? Math.floor(+n) : 0));

export function fresh() {
  return { v: 1, levels: {}, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 0 };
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
  return out;
}
