import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countValidOrders, countStoryOrders } from '../../scripts/check-content.mjs';

const require = createRequire(import.meta.url);
const E = require('../../public/js/engine.js');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const data = JSON.parse(readFileSync(join(ROOT, 'content/items.json'), 'utf8'));
const ix = E.index(data);
const seeds = [1, 2, 3, 7, 11, 42];

test('220 items, 22 levels of 10, 22 stories, in three zones', () => {
  assert.equal(data.items.length, 220);
  for (let l = 1; l <= 22; l++) assert.equal(ix.byLevel[l].length, 10);
  assert.equal(data.stories.length, 22);
  assert.deepEqual(data.zones.map((z) => [z.id, z.first, z.last]), [['feelings', 1, 8], ['idioms', 9, 16], ['words', 17, 22]]);
  assert.ok(ix.byLevel[1].every((i) => /^F[1-8]-/.test(i.id)) && ix.byLevel[9].every((i) => /^I1-/.test(i.id)));
});

test('Zones: each zone opens on its own, levels open one at a time inside a zone, Practise waits for a new zone', () => {
  const prog = E.freshProgress();
  assert.ok(E.unlocked(prog, 1) && E.unlocked(prog, 9) && !E.unlocked(prog, 2) && !E.unlocked(prog, 10));
  assert.equal(E.nextInZone(8), 0); assert.equal(E.nextInZone(16), 0); assert.equal(E.nextInZone(9), 10); assert.equal(E.nextInZone(3), 4);
  assert.equal(E.currentLevel(prog, E.ZONES[1]), 9);
  const inPractise = (p) => { const s = new Set(); for (let k = 1; k <= 20; k++) E.newRound(ix, 'practise', 0, p, E.mulberry32(k)).questions.forEach((q) => q.itemIds.forEach((i) => s.add(i))); return s; };
  assert.ok([...inPractise(prog)].every((i) => i.startsWith('F')), 'a new zone must not leak into Practise');
  E.applyRound(prog, play(E.newRound(ix, 'level', 9, prog, E.mulberry32(5)), () => 0));
  assert.ok(prog.levels[9].done && E.unlocked(prog, 10) && !E.unlocked(prog, 11));
  assert.ok([...inPractise(prog)].some((i) => i.startsWith('I')), 'a played idiom level joins Practise');
  assert.ok(!prog.levels[2], 'playing an idiom level does not touch Feelings progress');
});

test('Swap and Scene: exactly one right tile, two wrong tiles from two other feelings, never chatty or held', () => {
  for (const it of data.items) for (const s of seeds) {
    for (const make of [E.swapQuestion, E.sceneQuestion]) {
      const q = make(ix, it, E.mulberry32(s));
      assert.equal(q.tiles.length, 3);
      assert.equal(q.tiles.filter((t) => t.right).length, 1);
      assert.equal(E.checkTile(q, q.right), 'ok');
      const wrong = q.tiles.filter((t) => !t.right);
      const groups = wrong.map((t) => ix.byId[t.itemId].group);
      assert.notEqual(groups[0], groups[1], 'two wrong tiles share a feeling');
      for (const t of wrong) {
        const o = ix.byId[t.itemId];
        assert.notEqual(o.group, it.group);
        assert.ok(data.allowed[it.group].includes(o.group), `${o.group} not allowed beside ${it.group}`);
        assert.equal(o.register, 'writing');
        assert.equal(o.hold, false);
        assert.notEqual(t.text, q.tiles[q.right].text);
      }
      for (let i = 0; i < 3; i++) if (i !== q.right) assert.equal(E.checkTile(q, i), 'wrong');
    }
  }
});

test('Swap sentence reads right with the right tile in it', () => {
  for (const it of data.items) {
    const q = E.swapQuestion(ix, it, E.mulberry32(5));
    const text = q.before + q.tiles[q.right].text + q.after;
    assert.ok(it.forms.some((f) => text.includes(f)), it.id + ' ' + text);
    assert.ok(!/\{|\}/.test(text));
  }
});

test('Build: exactly one valid order (checker agrees), engine accepts only that order, shuffle is never already solved', () => {
  for (const it of data.items) {
    assert.equal(countValidOrders(it.build.sentence.split('|')), 1, it.id);
    for (const s of seeds) {
      const q = E.buildQuestion(ix, it, E.mulberry32(s));
      assert.notDeepEqual(q.tray, q.chunks);
      assert.deepEqual([...q.tray].sort(), [...q.chunks].sort());
      assert.equal(E.checkSeq(q, q.chunks).status, 'ok');
      assert.equal(E.checkSeq(q, q.chunks.slice(0, -1)).status, 'incomplete');
      assert.equal(E.checkSeq(q, []).status, 'incomplete');
      const swapped = q.chunks.slice(); [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      const r = E.checkSeq(q, swapped);
      assert.equal(r.status, 'wrong');
      assert.deepEqual(r.wrong, [0, 1]);
    }
  }
});

test('Story order: one sensible order (checker agrees), right / wrong / unfinished', () => {
  for (let l = 1; l <= 22; l++) {
    const q = E.storyQuestion(ix, l, E.mulberry32(3));
    assert.equal(countStoryOrders(q.answer), 1);
    assert.notDeepEqual(q.tray, q.answer);
    assert.equal(E.checkSeq(q, q.answer).status, 'ok');
    assert.equal(E.checkSeq(q, q.answer.slice(0, 2)).status, 'incomplete');
    assert.equal(E.checkSeq(q, [q.answer[1], q.answer[0], q.answer[2]]).status, 'wrong');
    assert.ok(q.reason.length > 5);
  }
});

test('Match: right pair locks, wrong pair does not, second miss shows the answer', () => {
  const items = ix.byLevel[1].slice(0, 4);
  const q = E.matchQuestion(ix, items, E.mulberry32(9));
  const [a, b] = q.itemIds;
  assert.equal(E.matchTap(q, a, b), 'nearly');
  assert.ok(!q.locked[a]);
  assert.equal(E.matchTap(q, a, a), 'ok');
  assert.ok(q.locked[a]);
  assert.equal(E.matchTap(q, a, a), 'locked');
  assert.equal(E.matchTap(q, b, a), 'nearly');
  assert.equal(E.matchTap(q, b, a), 'look');
  assert.ok(q.locked[b] && q.revealed[b]);
  assert.ok(!E.matchDone(q));
  q.itemIds.slice(2).forEach((id) => E.matchTap(q, id, id));
  assert.ok(E.matchDone(q));
  assert.equal(new Set(q.left).size, 4);
  assert.equal(new Set(q.right).size, 4);
});

test('Stars: 5 right first time gives 3, 3 or 4 gives 2, fewer gives 1', () => {
  assert.deepEqual([5, 4, 3, 2, 1, 0].map(E.starsFor), [3, 2, 2, 1, 1, 1]);
});

function play(round, plan) {
  // plan(q, n) -> number of misses before the right answer (0, 1 or 2+)
  let n = 0;
  while (!round.done) {
    const q = E.current(round), miss = plan(q, n++);
    if (q.kind === 'match') {
      q.itemIds.forEach((id) => { for (let k = 0; k < miss; k++) E.matchTap(q, id, q.itemIds.find((x) => x !== id)); if (!q.locked[id]) E.matchTap(q, id, id); });
    } else {
      for (let k = 0; k < miss; k++) { const r = E.attempt(q, false); if (r === 'look') break; }
      if (!q.revealed[q.itemIds[0]]) E.attempt(q, true);
    }
    E.finish(round);
  }
  return round;
}

test('A level round: first time through all five activities, Story last; later rounds lean on Swap and Match', () => {
  const prog = E.freshProgress();
  const r1 = E.newRound(ix, 'level', 1, prog, E.mulberry32(4));
  assert.deepEqual(r1.questions.map((q) => q.kind), ['swap', 'match', 'scene', 'build', 'story']);
  prog.levels[1] = { done: true, stars: 1 };
  const r2 = E.newRound(ix, 'level', 1, prog, E.mulberry32(4));
  const kinds = r2.questions.map((q) => q.kind);
  assert.equal(kinds.filter((k) => k === 'swap').length + kinds.filter((k) => k === 'match').length, 4);
  assert.ok(!kinds.includes('story'));
});

test('All right first time: 3 stars, cards earned, level done, next level opens', () => {
  const prog = E.freshProgress();
  const round = play(E.newRound(ix, 'level', 1, prog, E.mulberry32(8)), () => 0);
  assert.equal(E.stars(round), 3);
  const out = E.applyRound(prog, round);
  assert.equal(out.stars, 3);
  assert.ok(out.newCards.length >= 6);
  assert.ok(prog.levels[1].done && E.unlocked(prog, 2) && !E.unlocked(prog, 3));
  assert.equal(E.currentLevel(prog), 2);
  assert.deepEqual(prog.missed, {});
});

test('Two misses show the answer and bring the item back once, later in the round', () => {
  const prog = E.freshProgress();
  const round = E.newRound(ix, 'level', 1, prog, E.mulberry32(8));
  const q0 = E.current(round), id = q0.itemIds[0];
  assert.equal(E.attempt(q0, false), 'nearly');
  assert.equal(E.attempt(q0, false), 'look');
  E.finish(round);
  assert.equal(round.questions.length, 6);
  const again = round.questions[5];
  assert.deepEqual(again.itemIds, [id]);
  // missing the re-ask again does not queue a third copy
  while (round.i < 5) { const q = E.current(round); if (q.kind === 'match') q.itemIds.forEach((x) => E.matchTap(q, x, x)); else E.attempt(q, true); E.finish(round); }
  const q = E.current(round); E.attempt(q, false); E.attempt(q, false); E.finish(round);
  assert.equal(round.questions.length, 6);
  assert.ok(round.done);
  assert.equal(round.firstRight, 4);
  assert.equal(E.stars(round), 2);
});

test('One miss then right: no card for that phrase, miss counted, still 2 stars with 4 right', () => {
  const prog = E.freshProgress();
  const round = E.newRound(ix, 'level', 1, prog, E.mulberry32(2));
  const first = E.current(round).itemIds[0];
  E.attempt(E.current(round), false); E.attempt(E.current(round), true); E.finish(round);
  while (!round.done) { const q = E.current(round); if (q.kind === 'match') q.itemIds.forEach((x) => E.matchTap(q, x, x)); else E.attempt(q, true); E.finish(round); }
  E.applyRound(prog, round);
  assert.ok(!prog.cards[first]);
  assert.equal(prog.missed[first], 1);
  assert.equal(E.stars(round), 2);
});

test('A card is earned once and a later wrong answer never removes it', () => {
  const prog = E.freshProgress();
  const id = 'F1-03';
  prog.cards[id] = 1;
  const round = E.newRound(ix, 'practise', 0, prog, E.mulberry32(1));
  round.results.push({ kind: 'swap', ids: [id], first: { [id]: false }, revealed: [], base: true });
  E.applyRound(prog, round);
  assert.equal(prog.cards[id], 1);
});

test('Level with fewer than 3 right still gives 1 star and opens the next level', () => {
  const prog = E.freshProgress();
  const round = play(E.newRound(ix, 'level', 1, prog, E.mulberry32(6)), () => 2);
  assert.equal(E.stars(round), 1);
  E.applyRound(prog, round);
  assert.equal(prog.levels[1].stars, 1);
  assert.ok(E.unlocked(prog, 2));
  // a later 3-star round raises it; a later 1-star round never lowers it
  const better = play(E.newRound(ix, 'level', 1, prog, E.mulberry32(6)), () => 0);
  E.applyRound(prog, better);
  assert.equal(prog.levels[1].stars, 3);
  const worse = play(E.newRound(ix, 'level', 1, prog, E.mulberry32(6)), () => 2);
  E.applyRound(prog, worse);
  assert.equal(prog.levels[1].stars, 3);
});

test('Use-it-wisely card comes once, after Level 2 and after Level 5', () => {
  const prog = E.freshProgress();
  const seen = [];
  for (let l = 1; l <= 8; l++) {
    const out = E.applyRound(prog, play(E.newRound(ix, 'level', l, prog, E.mulberry32(l)), () => 0));
    if (out.wisely) seen.push(out.wisely);
  }
  assert.deepEqual(seen, [2, 5]);
  const again = E.applyRound(prog, play(E.newRound(ix, 'level', 2, prog, E.mulberry32(2)), () => 0));
  assert.equal(again.wisely, null);
});

test('Practise: no score, leans towards missed phrases, uses only unlocked levels', () => {
  const prog = E.freshProgress();
  prog.levels[1] = { done: true, stars: 3 };
  const target = 'F2-05';
  prog.missed[target] = 6;
  let hits = 0, runs = 60;
  for (let s = 0; s < runs; s++) {
    const r = E.newRound(ix, 'practise', 0, prog, E.mulberry32(s));
    const ids = r.questions.flatMap((q) => q.itemIds);
    assert.ok(ids.every((id) => ix.byId[id].level <= 2));
    if (ids.includes(target)) hits++;
    assert.equal(E.stars(play(r, () => 0)), 0);
  }
  assert.ok(hits > runs * 0.4, `missed phrase appeared in only ${hits}/${runs} rounds`);
});

test('same seed, same questions', () => {
  const prog = E.freshProgress();
  const a = E.newRound(ix, 'level', 3, prog, E.mulberry32(99)).questions;
  const b = E.newRound(ix, 'level', 3, prog, E.mulberry32(99)).questions;
  assert.deepEqual(a, b);
});

test('Less is more: every paragraph has exactly one right answer, and the engine agrees', () => {
  assert.equal(data.less.length, 32);
  for (let level = 1; level <= 16; level++) assert.ok(ix.less[level].length >= 2);
  for (let r = 0; r < 12; r++) for (let level = 1; level <= 16; level++) {
    const q = E.lessQuestion(ix, level, { rounds: r });
    assert.equal(q.sentences.length, 3);
    assert.deepEqual(q.itemIds, [q.sentences[q.keep].itemId]);
    for (let keep = 0; keep < 3; keep++) {
      const removed = [0, 1, 2].filter((i) => i !== keep);
      assert.equal(E.checkLess(q, removed).status, keep === q.keep ? 'ok' : 'wrong');
    }
    assert.equal(E.checkLess(q, []).status, 'incomplete');
    assert.equal(E.checkLess(q, [0]).status, 'incomplete');
  }
});

test('Less is more: the paragraph changes from one appearance to the next, and appears one repeat round in three', () => {
  const prog = { ...E.freshProgress(), levels: { 1: { done: true, stars: 2 } } };
  const ids = new Set(), kinds = [];
  for (let r = 0; r < 6; r++) {
    prog.rounds = r;
    const qs = E.levelQuestions(ix, 1, prog, E.mulberry32(r + 1));
    kinds.push(qs[4].kind);
    if (qs[4].kind === 'less') ids.add(qs[4].paragraph);
  }
  assert.deepEqual(kinds, ['scene', 'build', 'less', 'scene', 'build', 'less']);
  assert.equal(ids.size, 2);
  const first = E.levelQuestions(ix, 2, E.freshProgress(), E.mulberry32(1));
  assert.deepEqual(first.map((q) => q.kind), ['swap', 'match', 'scene', 'build', 'story'], 'a level first round keeps the five original activities');
});

test('hint: Swap and Scene give the right phrase\'s meaning; Build and Story give a right start of at least one piece; Match and Less give none', () => {
  for (const it of data.items.slice(0, 40)) for (const s of seeds) {
    for (const make of [E.swapQuestion, E.sceneQuestion]) {
      const q = make(ix, it, E.mulberry32(s));
      assert.deepEqual(E.hint(ix, q, q.right === 0 ? 1 : 0), { type: 'meaning', text: it.meaning });
    }
    const b = E.buildQuestion(ix, it, E.mulberry32(s));
    for (const wrong of [b.chunks.slice().reverse(), b.chunks.slice(0, 1).concat(b.chunks.slice(1).reverse())]) {
      const h = E.hint(ix, b, wrong);
      assert.ok(h.keep.length >= 1 && h.keep.every((t, i) => t === b.chunks[i]));
      let n = 0; while (n < b.chunks.length && wrong[n] === b.chunks[n]) n++;
      assert.equal(h.keep.length, Math.max(1, n));
    }
  }
  for (let l = 1; l <= 22; l++) {
    const st = E.storyQuestion(ix, l, E.mulberry32(3));
    const h = E.hint(ix, st, st.answer.slice().reverse());
    assert.ok(h.keep.length >= 1 && h.keep.every((t, i) => t === st.answer[i]));
    if (l <= 16) assert.equal(E.hint(ix, E.lessQuestion(ix, l, { rounds: 0 }), [0, 1]), null);
  }
  const m = E.matchQuestion(ix, ix.byLevel[1].slice(0, 4), E.mulberry32(1));
  assert.equal(E.hint(ix, m, null), null);
});

test('hint: the miss is counted before the hint, so a hinted answer is never first time right', () => {
  const q = E.swapQuestion(ix, data.items[0], E.mulberry32(1));
  assert.equal(E.attempt(q, false), 'nearly');
  assert.equal(E.attempt(q, true), 'ok');
  assert.equal(q.misses[q.itemIds[0]], 1);
});

test('Junior (Words zone): regular classes see every zone, Junior sees Words only, Practise stays inside the active zone, repeat rounds never use Less is more', () => {
  assert.deepEqual(E.visibleZones().map((z) => z.id), ['feelings', 'idioms', 'words'], 'regular classes have all zones');
  E.setActiveZones(['words']);
  try {
    assert.deepEqual(E.visibleZones().map((z) => z.id), ['words']);
    const prog = E.freshProgress();
    const seen = new Set();
    for (let k = 1; k <= 20; k++) E.newRound(ix, 'practise', 0, prog, E.mulberry32(k)).questions.forEach((q) => q.itemIds.forEach((i) => seen.add(i)));
    assert.ok([...seen].length && [...seen].every((i) => i.startsWith('W')), 'Practise must only use Words phrases');
    prog.levels[17] = { done: true, stars: 3 };
    for (let r = 0; r < 9; r++) { prog.rounds = r; const rd = E.newRound(ix, 'level', 17, prog, E.mulberry32(r + 1)); assert.ok(rd.questions.every((q) => q.kind !== 'less'), 'no Less is more in Junior'); }
  } finally { E.setActiveZones(null); }
  assert.ok(data.items.filter((i) => i.zone === 'words').every((i) => i.source.file === 'authored'));
});

test('Trailblazer: all six Words levels finished unlocks Feelings and Idioms for Junior', () => {
  const prog = E.freshProgress();
  assert.equal(E.wordsComplete(prog), false);
  assert.deepEqual(E.juniorZones(prog), ['words']);
  for (let l = 17; l <= 21; l++) prog.levels[l] = { done: true, stars: 3 };
  assert.equal(E.wordsComplete(prog), false, 'five of six is not enough');
  prog.levels[22] = { done: true, stars: 1 };
  assert.equal(E.wordsComplete(prog), true);
  assert.deepEqual(E.juniorZones(prog).sort(), ['feelings', 'idioms', 'words']);
  assert.equal(E.BADGE_NAME, 'Trailblazer');
  E.setActiveZones(E.juniorZones(prog));
  try { assert.deepEqual(E.visibleZones().map((z) => z.id), ['feelings', 'idioms', 'words']); } finally { E.setActiveZones(null); }
});
