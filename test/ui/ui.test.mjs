import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, problems, until, wordsOf } from './_helpers.mjs';
import { makeEnv } from '../helpers/d1.mjs';
import worker from '../../src/index.js';

const allDone = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, { done: true, stars: 2 }]));
const store = (n = 7) => ({ v: 1, levels: allDone(n), cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 3 });

test('welcome to home to a whole round, no script errors, no network', async () => {
  const g = await loadGame();
  assert.equal(g.screen(), 'welcome');
  assert.deepEqual(problems(g), []);
  g.go('Start'); assert.equal(g.screen(), 'home'); assert.deepEqual(problems(g), []);
  g.startLevel(1); assert.equal(g.screen(), 'round');
  g.playRound(99);
  assert.equal(g.screen(), 'end'); assert.deepEqual(problems(g), []);
  assert.equal(g.progress().levels[1].stars >= 1, true);
  assert.equal(Object.keys(g.progress().cards).length > 0, true, 'a card is earned');
  assert.equal(g.w.__network, 0, 'guest play never touches the network');
  assert.deepEqual(g.errors, []);
  g.close();
});

for (const how of ['tap', 'key']) {
  test(`every level, every activity, by ${how}, including wrong answers`, async () => {
    const g = await loadGame({ store: { ...store(7), rounds: 0 } });
    g.go('Start');
    const seen = new Set();
    for (let l = 1; l <= 9; l++) {
      g.startLevel(l > 8 ? 1 : l, how); // the ninth pass replays level 1: a repeat round, so Fits the scene or Build it by turn
      let guard = 0;
      while (g.screen() === 'round' && guard++ < 60) {
        const { q } = g.cur(); seen.add(q.kind);
        assert.deepEqual(problems(g), [], `level ${l} ${q.kind}`);
        // a miss first on some questions, so Nearly and Look both run
        if (guard % 3 === 0) { g.respond(false, how); if (!g.cur().resolved) { g.respond(false, how); } }
        else if (guard % 3 === 1) g.respond(true, how);
        if (!g.cur().resolved) g.respond(true, how);
        assert.equal(g.cur().resolved, true, `level ${l} ${q.kind} resolves`);
        g.next(how);
      }
      assert.equal(g.screen(), 'end', `level ${l} ends`);
      g.go('Home', how);
    }
    assert.deepEqual([...seen].sort(), ['build', 'less', 'match', 'scene', 'story', 'swap']);
    assert.deepEqual(g.errors, []);
    g.close();
  });
}

test('the Use it wisely card shows after levels 2 and 5, once', async () => {
  const g = await loadGame({ store: store(1) });
  g.go('Start'); g.startLevel(2); g.playRound(99);
  assert.match(g.text(), /Use it wisely/);
  g.go('Home'); g.startLevel(2); g.playRound(99);
  assert.doesNotMatch(g.text(), /Use it wisely/);
  assert.equal(g.progress().wisely[2], true);
  g.close();
});

test('Phrase Book: locked cards, earned cards open, About shows the version', async () => {
  const g = await loadGame();
  g.go('Start'); g.startLevel(1); g.playRound(99); g.go('Phrase Book');
  assert.equal(g.screen(), 'book'); assert.deepEqual(problems(g), []);
  assert.ok(g.$$('.pcard.got').length > 0 && g.$$('.pcard.locked').length > 0);
  g.$('.pcard.got').click(); assert.equal(g.screen(), 'cardview'); assert.deepEqual(problems(g), []);
  g.go('Back'); g.go('Home'); g.go('About');
  assert.match(g.text(), /Version 0\.8\.0/);
  g.close();
});

test('instructions are short and start with a verb; feedback is 1 to 4 words', async () => {
  const g = await loadGame();
  const ins = g.w.WW.act.INSTRUCTIONS;
  for (const [k, [text]] of Object.entries(ins)) { assert.ok(wordsOf(text) <= 8, k); assert.match(text, /^(Tap|Pick|Tell|Which)\b/, k); }
  g.go('Start'); g.startLevel(1);
  let seen = 0;
  for (let guard = 0; g.screen() === 'round' && guard < 40; guard++) {
    g.respond(false); const t = g.$('.fb-text'); if (t) { seen++; assert.ok(wordsOf(t.textContent) <= 4, t.textContent); }
    if (!g.cur().resolved) { g.respond(false); const u = g.$('.fb-text'); assert.ok(wordsOf(u.textContent) <= 4, u.textContent); }
    if (!g.cur().resolved) g.respond(true);
    const r = g.$('.fb-text'); if (r) assert.ok(wordsOf(r.textContent) <= 4, r.textContent);
    g.next();
  }
  assert.ok(seen > 0);
  g.close();
});

test('every item is asked: all 160 appear within a few rounds of each level', async () => {
  const ids = new Set();
  for (let l = 1; l <= 16; l++) {
    const g = await loadGame({ store: { ...store(0), levels: allDone(l - 1) } });
    g.go('Start');
    for (let r = 0; r < 6; r++) {
      g.startLevel(l);
      for (let guard = 0; g.screen() === 'round' && guard < 60; guard++) { g.cur().q.itemIds.forEach((i) => ids.add(i)); g.respond(true); g.next(); }
      g.go('Home');
    }
    g.close();
  }
  assert.equal(ids.size, 160);
});

test('same seed, same round', async () => {
  const run = async () => { const g = await loadGame({ seed: 11 }); g.go('Start'); g.startLevel(1); const a = []; for (let i = 0; g.screen() === 'round' && i < 40; i++) { a.push(g.cur().q.kind + g.cur().q.itemIds.join()); g.respond(true); g.next(); } g.close(); return a.join('|'); };
  assert.equal(await run(), await run());
});

test('class: code once, tap name, round is recorded once, teacher sees it', async () => {
  const { env } = makeEnv();
  const call = async (m, p, b, t) => (await worker.fetch(new Request('http://x' + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }), env)).json();
  const t = (await call('POST', '/api/teacher/login', { username: 'admin', password: 'admin-pass-123' })).token;
  const cls = (await call('POST', '/api/t/classes', { name: '5A' }, t)).class;
  await call('POST', `/api/t/classes/${cls.id}/pupils`, { names: ['Mei'] }, t);
  const g = await loadGame({ server: { worker, env } });
  g.go('My class');
  g.$('.code-input').value = cls.code; g.$('form').dispatchEvent(new g.w.Event('submit', { cancelable: true, bubbles: true }));
  await until(() => g.$('.btn.name'), 'names');
  g.$('.btn.name').click();
  await until(() => g.$('[data-level="1"]'), 'home');
  g.startLevel(1); g.playRound(99);
  await until(() => g.w.WW.net.pending() === 0, 'outbox empty');
  const tab = await call('GET', `/api/t/classes/${cls.id}/table`, undefined, t);
  assert.equal(tab.rows[0].levels[1] >= 1, true);
  assert.ok(tab.heat.length > 0);
  assert.deepEqual(g.errors, []);
  g.close();
});

test('hold to reset starts again', async () => {
  const g = await loadGame({ store: store(3), holdMs: 30 });
  g.go('Start'); g.go('About');
  const b = g.$('.hold'); b.dispatchEvent(new g.w.Event('pointerdown', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(g.screen(), 'welcome');
  assert.equal(g.progress(), null);
  g.close();
});

test('Help: a ? button on every activity opens a three-step demo, closes by button or Escape, and nothing breaks', async () => {
  const g = await loadGame();
  g.go('Start'); g.startLevel(1);
  const kinds = new Set();
  for (let guard = 0; g.screen() === 'round' && guard < 20; guard++) {
    const { q } = g.cur(); kinds.add(q.kind);
    const btn = g.$('.btn.help'); assert.ok(btn, 'help button on ' + q.kind); assert.equal(btn.getAttribute('aria-label'), 'Help');
    btn.click();
    const dlg = g.$('.overlay[role="dialog"]'); assert.ok(dlg, 'dialog opens');
    assert.equal(g.$$('.overlay .step').length, 3);
    for (const c of g.$$('.overlay .cap')) { assert.ok(wordsOf(c.textContent) <= 8); assert.match(c.textContent, /^(Tap|Read|Pick|Keep|Match)\b/); }
    assert.equal(g.w.document.activeElement.id, 'help-close', 'focus moves into the dialog');
    assert.ok(g.$('.screen > main').hasAttribute('inert') && g.$('.screen > .topbar').hasAttribute('inert'), 'the question behind is switched off');
    if (guard % 2) g.$('#help-close').click(); else g.w.document.dispatchEvent(new g.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(g.$('.overlay'), null, 'dialog closes');
    assert.ok(!g.$('.screen > main').hasAttribute('inert'), 'the question is back');
    g.respond(true); g.next();
  }
  assert.deepEqual([...kinds].sort(), ['build', 'match', 'scene', 'story', 'swap']);
  assert.deepEqual(g.errors, []);
  g.close();
});

test('Hint on try two: Swap and Scene show the meaning, Build and Story keep the right start, and a hinted answer is never first time right', async () => {
  const g = await loadGame();
  g.go('Start'); g.startLevel(1);
  const E = g.w.WW.engine;
  for (let guard = 0; g.screen() === 'round' && guard < 20; guard++) {
    const { q } = g.cur();
    if (q.kind === 'match') { g.respond(true); g.next(); continue; }
    g.respond(false);
    assert.ok(!g.cur().resolved, 'one miss does not end the question');
    if (q.kind === 'swap' || q.kind === 'scene') {
      assert.match(g.$('.fb-answer.hint').textContent, /Hint: it means /);
      assert.ok(g.$('.fb-answer.hint').textContent.includes(g.w.WW_DATA.items.find((i) => i.id === q.itemIds[0]).meaning));
    } else {
      assert.match(g.$('.fb-answer.hint').textContent, /Hint:/);
      const answer = q.kind === 'story' ? q.answer : q.chunks;
      const line = g.$$('.line .tile').map((b) => b.dataset.token);
      assert.ok(line.length >= 1 && line.every((t, i) => t === answer[i]), 'only the right start stays on the line');
      assert.equal(g.$$('.line .tile.wrong').length, 0);
    }
    assert.equal(q.misses[q.itemIds[0]], 1);
    g.respond(true);
    assert.ok(g.cur().resolved);
    assert.equal(q.misses[q.itemIds[0]], 1, 'the miss stays counted');
    g.next();
  }
  g.go('Phrase Book');
  assert.equal(g.$$('.pcard.got').length, 4, 'only the four Match pairs earned cards: hinted answers are not first time right');
  assert.deepEqual(g.errors, []);
  g.close();
});

test('Glow: after a pause the thing to tap pulses, then goes when the child taps', async () => {
  const g = await loadGame({ idleMs: 40 });
  g.go('Start'); g.startLevel(1);
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(g.$('.plain.glow'), 'Swap: the plain words glow first');
  g.$('.plain').click();
  assert.equal(g.$$('.glow').length, 0, 'glow clears on a tap');
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(g.$$('.tile.phrase.glow').length, 3, 'then the tiles');
  g.$('.tile.phrase').click();
  await new Promise((r) => setTimeout(r, 120));
  assert.ok(g.$('#primary.glow'), 'then Check');
  g.close();
});

test('Mascot: on Welcome, Learn and Round end; never in a question; it is hidden by the Calm setting in CSS', async () => {
  const g = await loadGame();
  assert.ok(g.$('.mascot-wrap .mascot-wave'));
  g.go('Start'); g.activate(g.$('[data-level="1"]'), 'tap');
  assert.ok(g.$('.mascot-wrap .mascot-point'));
  g.go('Play'); assert.equal(g.$$('.mascot').length, 0, 'no mascot during a question');
  g.playRound(99); assert.ok(g.$('.mascot-wrap .mascot-cheer'));
  assert.equal(g.$$('.mascot-wrap[aria-hidden="true"]').length, 1);
  g.close();
});

test('Zones: picker on Home, Idioms stones numbered 1 to 8 inside their zone, the second Idioms level starts locked, the choice is remembered', async () => {
  const g = await loadGame();
  g.go('Start');
  assert.deepEqual(g.$$('.zone').map((b) => b.textContent), ['Feelings', 'Idioms', 'Words', 'Show It'], 'a regular class has every zone but Show Me'); assert.equal(g.$('.zone.on').textContent, 'Feelings');
  assert.equal(g.$$('.stone').length, 8);
  g.activate(g.$('[data-zone="idioms"]'), 'tap');
  assert.equal(g.$('.zone.on').textContent, 'Idioms');
  const stones = g.$$('.stone');
  assert.equal(stones.length, 8);
  assert.deepEqual(stones.map((b) => b.querySelector('.num').textContent), ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.ok(stones[0].classList.contains('open') && stones[1].classList.contains('locked'));
  assert.match(stones[0].getAttribute('aria-label'), /^Level 1, Easy and Excellent/);
  assert.deepEqual(problems(g), []);
  g.startLevel(9); assert.equal(g.screen(), 'round');
  g.playRound(99); g.go('Home');
  assert.equal(g.$('.zone.on').textContent, 'Idioms', 'coming back from an Idioms round shows Idioms');
  assert.ok(g.$('[data-level="10"]').classList.contains('open'), 'finishing Idioms level 1 opens level 2');
  g.activate(g.$('[data-zone="words"]'), 'tap');
  assert.equal(g.$$('.stone').length, 6); assert.ok(g.$('[data-level="17"]').classList.contains('open'));
  g.close();
});

test('Junior class: Words and Show Me, sentences read aloud, tiles read aloud on tap, no Less is more, bigger buttons switch on', async () => {
  const g = await loadGame();
  const win = g.w;
  win.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true });
  win.WW.app.applyJunior();
  assert.ok(win.document.body.classList.contains('junior'));
  g.go('Start'); // no signal in this test: the names screen falls back to Just try it
  await new Promise((r) => setTimeout(r, 60));
  g.go('Just try it');
  assert.deepEqual(g.$$('.zone').map((b) => b.textContent), ['Words', 'Show Me'], 'a Junior class starts with Words and Show Me');
  assert.equal(g.$('.zone.on').textContent, 'Words');
  const stones = g.$$('.stone');
  assert.equal(stones.length, 6);
  assert.match(stones[0].getAttribute('aria-label'), /^Level 1, Size and Things/);
  assert.deepEqual(problems(g), []);
  g.startLevel(17); assert.equal(g.screen(), 'round');
  const first = g.cur().q;
  assert.ok(win.__spoken.some((t) => t.length > 8), 'the question is read aloud without a tap');
  const before = win.__spoken.length;
  g.$$('.tile')[0].click();
  assert.ok(win.__spoken.length > before, 'tapping a tile reads it aloud');
  g.close();
});

test('Junior Trailblazer: the sixth Words level shows the badge, then Feelings, Idioms and Show It open up', async () => {
  const lv = {}; for (let l = 17; l <= 21; l++) lv[l] = { done: true, stars: 3 };
  const g = await loadGame({ store: { ...store(1), levels: lv } });
  const win = g.w;
  win.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true });
  win.WW.app.applyJunior();
  g.go('Start'); await new Promise((r) => setTimeout(r, 60)); g.go('Just try it');
  assert.deepEqual(g.$$('.zone').map((b) => b.textContent), ['Words', 'Show Me'], 'still only Words and Show Me');
  assert.equal(g.$$('.badge-chip').length, 0);
  g.startLevel(22); g.playRound(99);
  assert.match(g.text(), /Trailblazer!/);
  assert.equal(g.$$('.trail').length, 1);
  g.go('Home');
  assert.deepEqual(g.$$('.zone').map((b) => b.textContent), ['Feelings', 'Idioms', 'Words', 'Show It', 'Show Me']);
  assert.equal(g.$$('.badge-chip').length, 1);
  g.startLevel(22); g.playRound(99);
  assert.doesNotMatch(g.text(), /Trailblazer!/, 'the celebration shows once');
  g.close();
});

const through = (l) => { const first = l >= 29 ? 29 : 23; return Array.from({ length: l - first + 1 }, (_, i) => first + i); };
const showStore = (levels, rounds) => ({ v: 1, levels: Object.fromEntries(levels.map((l) => [l, { done: true, stars: 2 }])), cards: {}, missed: {}, seen: {}, wisely: {}, rounds });

test('Show It: a regular class finds six stones with faces and a Learn card that says show, not just tell', async () => {
  const g = await loadGame();
  g.go('Start');
  g.activate(g.$('[data-zone="show"]'), 'tap');
  assert.equal(g.$('.zone.on').textContent, 'Show It');
  const stones = g.$$('.stone');
  assert.equal(stones.length, 6);
  assert.deepEqual(stones.map((b) => b.querySelector('.num').textContent), ['1', '2', '3', '4', '5', '6']);
  assert.match(stones[0].getAttribute('aria-label'), /^Level 1, Body Language/);
  assert.ok(stones[0].classList.contains('open') && stones[1].classList.contains('locked'));
  assert.deepEqual(problems(g), []);
  g.activate(stones[0], 'tap');
  assert.equal(g.screen(), 'learn');
  assert.match(g.text(), /Show it\. Do not just tell it\./);
  assert.ok(g.$('.bubble.example .old') && g.$('.bubble.example .new'), 'the example swaps telling words for a showing detail');
  g.go('Play');
  g.playRound(99);
  g.go('Home');
  assert.ok(g.$('[data-level="24"]').classList.contains('open'), 'finishing Show It level 1 opens level 2');
  assert.deepEqual(g.errors, []);
  g.close();
});

test('Show It: Swap and Scene use show wording, the hint says who the detail is for, the Phrase Book card shows the tell, idiom, show ladder', async () => {
  const g = await loadGame();
  g.go('Start'); g.startLevel(23);
  const { q } = g.cur();
  assert.equal(q.kind, 'swap');
  assert.match(g.$('.instruction .itext').textContent, /Tap the telling words\./);
  g.respond(false);
  assert.match(g.$('.instruction .itext').textContent, /Pick the line that shows\./);
  assert.match(g.$('.fb-answer.hint').textContent, /Hint: look for someone who is /);
  g.respond(true);
  assert.match(g.$('.fb-answer').textContent, /shows that someone is /);
  g.next();
  g.respond(true); g.next();
  g.playRound(99);
  g.go('Phrase Book');
  assert.ok(g.$$('.pcard.got').length > 0);
  g.activate(g.$('.pcard.got'), 'tap');
  assert.equal(g.screen(), 'cardview');
  assert.match(g.$('.means').textContent, /^Shows: someone who is /);
  const rows = g.$$('.ladder .rung').map((p) => p.textContent.split(':')[0]);
  assert.ok(rows.join() === 'Tell,Show' || rows.join() === 'Tell,Idiom,Show', rows.join());
  assert.deepEqual(problems(g), []);
  g.close();
});

test('Tell, idiom or show?: label buttons per sentence, nothing happens until every sentence has a label, a wrong label is clear and a hint-free second try, then the answer', async () => {
  const g = await loadGame({ store: showStore([23], 2) });
  g.go('Start'); g.startLevel(23);
  for (let i = 0; i < 4; i++) { g.respond(true); g.next(); }
  const { q } = g.cur();
  assert.equal(q.kind, 'rung');
  assert.match(g.$('.instruction .itext').textContent, /^Tell, idiom or show\?$/);
  assert.equal(g.$$('.rungrow').length, q.rows.length);
  assert.equal(g.$$('.rungrow .tile.lab').length, q.rows.length * q.labels.length);
  assert.deepEqual(problems(g), []);
  const first = g.$('.rungrow[data-i="0"] .tile.lab'); first.click();
  g.activate(g.$('#primary'), 'tap', ' ');
  assert.ok(!g.cur().resolved && !g.$('.fb-text'), 'Check with an unlabelled sentence only nudges');
  first.click(); // take the label back
  g.respond(false);
  assert.ok(!g.cur().resolved && g.$('.fb-text').textContent === 'Nearly! Try again.');
  assert.ok(g.$$('.rungrow.wrong').length > 0);
  g.respond(true);
  assert.ok(g.cur().resolved);
  assert.equal(g.$$('.rungrow.right').length, q.rows.length);
  assert.ok(g.$$('.rungrow .tile.lab').every((b) => b.disabled));
  g.next(); g.close();
});

test('Which sense?: the detail is picked out, a miss gives a body-part hint, two misses show the sense', async () => {
  const g = await loadGame({ store: showStore(through(26), 3) });
  g.go('Start'); g.startLevel(26);
  for (let i = 0; i < 4; i++) { g.respond(true); g.next(); }
  const { q } = g.cur();
  assert.equal(q.kind, 'senses');
  assert.match(g.$('.instruction .itext').textContent, /^Which sense is it\?$/);
  assert.equal(g.$('.senses mark.ph').textContent, q.detail);
  assert.equal(g.$$('.tile.phrase').length, 3);
  g.respond(false);
  assert.match(g.$('.fb-answer.hint').textContent, /eyes, ears, nose, skin or tongue/);
  g.respond(false);
  assert.ok(g.cur().resolved && /It uses /.test(g.$('.feedback').textContent));
  g.next();
  assert.equal(g.screen(), 'round', 'the missed item comes back once');
  assert.equal(g.cur().q.kind, 'swap');
  assert.deepEqual(problems(g), []);
  g.close();
});

test('Show Me: a Junior class plays Show Me with read-aloud questions, and the two-way Tell or show? screen', async () => {
  const g = await loadGame({ store: showStore([29], 2) });
  const win = g.w;
  win.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true });
  win.WW.app.applyJunior();
  g.go('Start'); await new Promise((r) => setTimeout(r, 60)); g.go('Just try it');
  g.activate(g.$('[data-zone="showjr"]'), 'tap');
  assert.equal(g.$('.zone.on').textContent, 'Show Me');
  assert.equal(g.$$('.stone').length, 3);
  assert.match(g.$('.stone').getAttribute('aria-label'), /^Level 1, My Body/);
  g.startLevel(29);
  for (let i = 0; i < 4; i++) { g.respond(true); g.next(); }
  const { q } = g.cur();
  assert.equal(q.kind, 'rung'); assert.equal(JSON.stringify(q.labels), '["Tell","Show"]');
  assert.match(g.$('.instruction .itext').textContent, /^Tell or show\?$/);
  assert.ok(win.__spoken.some((t) => /tell or a show/.test(t)), 'the question is read aloud');
  g.respond(true); assert.ok(g.cur().resolved);
  assert.deepEqual(problems(g), []);
  g.close();
});

test('Show zones: every activity in every Show level can be played with taps and with the keyboard, with no script errors', async () => {
  for (const l of [23, 24, 25, 26, 27, 28, 29, 30, 31]) for (const how of ['tap', 'key']) {
    const g = await loadGame({ store: showStore(through(l), 0) });
    const junior = l > 28;
    if (junior) { g.w.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true }); g.w.WW.app.applyJunior(); g.go('Start'); await new Promise((r) => setTimeout(r, 60)); g.go('Just try it'); } else g.go('Start');
    const kinds = new Set();
    for (let r = 0; r < 4; r++) {
      g.w.WW.engine && g.startLevel(l, how);
      for (let guard = 0; g.screen() === 'round' && guard < 20; guard++) { kinds.add(g.cur().q.kind); g.respond(true, how); g.next(how); }
      g.go('Home', how);
    }
    assert.ok(kinds.has('rung') && kinds.has('build') && kinds.has('scene'), `level ${l}: ${[...kinds]}`);
    assert.equal(kinds.has('senses'), [26, 31].includes(l), `level ${l}`);
    assert.equal(kinds.has('less'), false);
    assert.deepEqual(g.errors, [], `level ${l}`);
    g.close();
  }
});

/* ---------- v0.8 ---------- */
test('Continue: one tap to the next level (Learn card first for a new level, straight into a round for a played one); gone when the zone is finished', async () => {
  const g = await loadGame();
  g.go('Start');
  assert.ok(g.$('#continue'), 'Continue is on Home');
  assert.match(g.$('#continue').getAttribute('aria-label'), /^Continue: level 1, Happy/);
  g.activate(g.$('#continue'), 'tap');
  assert.equal(g.screen(), 'learn');
  g.go('Play'); g.playRound(99); g.go('Home');
  assert.match(g.$('#continue').getAttribute('aria-label'), /^Continue: level 2, Sad/);
  g.close();
  const done = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((l) => [l, { done: true, stars: 3 }]));
  const h = await loadGame({ store: { v: 1, levels: { ...done, 3: { done: true, stars: 2 } }, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 3 } });
  h.go('Start');
  assert.match(h.$('#continue').getAttribute('aria-label'), /^Continue: level 3, Angry/);
  h.activate(h.$('#continue'), 'tap');
  assert.equal(h.screen(), 'round', 'a played level goes straight into a round');
  h.close();
  const all = await loadGame({ store: { v: 1, levels: done, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 8 } });
  all.go('Start');
  assert.equal(all.$('#continue'), null);
  assert.ok(all.$$('.foot .btn.primary').some((b) => b.textContent === 'Practise'), 'Practise is primary when there is nothing to continue');
  all.close();
});

test('Zone picker: every zone button has an icon and its label, and still reads as the zone name', async () => {
  const g = await loadGame();
  g.go('Start');
  const zs = g.$$('.btn.zone');
  assert.deepEqual(zs.map((b) => b.textContent), ['Feelings', 'Idioms', 'Words', 'Show It']);
  assert.ok(zs.every((b) => b.querySelector('.zicon svg')));
  assert.deepEqual(problems(g), []);
  g.close();
});

test('First-time how-to card: opens by itself the first time an activity appears, once per round, is marked seen, never again', async () => {
  const g = await loadGame({ howto: true });
  g.go('Start'); g.startLevel(1);
  assert.ok(g.$('.overlay'), 'the how-to opens on the first question');
  assert.match(g.$('.overlay').textContent, /Tap the plain words\./);
  g.activate(g.$('#help-close'), 'tap');
  assert.equal(g.$('.overlay'), null);
  assert.equal(g.progress().seen.swap, true, 'marked seen as soon as it is closed');
  g.respond(true); g.next();
  assert.equal(g.cur().q.kind, 'match');
  assert.ok(g.$('.overlay'), 'Match opens its own card');
  g.activate(g.$('#help-close'), 'tap');
  g.respond(true); g.next();
  assert.equal(g.cur().q.kind, 'scene');
  assert.ok(g.$('.overlay'), 'Fits the scene opens its own card');
  g.activate(g.$('#help-close'), 'tap');
  g.respond(true); g.next(); g.respond(true); g.next(); g.respond(true); g.next();
  assert.equal(g.screen(), 'end');
  g.go('Home'); g.startLevel(1);
  assert.equal(g.$('.overlay'), null, 'a second round shows no card for activities already seen');
  g.close();
});

test('First-time how-to card: read aloud in a Junior class', async () => {
  const g = await loadGame({ howto: true });
  g.w.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true }); g.w.WW.app.applyJunior();
  g.go('Start'); await new Promise((r) => setTimeout(r, 60)); g.go('Just try it');
  g.startLevel(17);
  assert.ok(g.$('.overlay'));
  assert.ok(g.w.__spoken.some((t) => /Tap the plain words/.test(t)), 'the steps are read out');
  g.close();
});

test('Book friend: a button on Home, a screen with stage, colour and accessories; a locked accessory says what it needs; choices are saved', async () => {
  const cards = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`F${Math.floor(i / 10) + 1}-${String((i % 10) + 1).padStart(2, '0')}`, 1]));
  const g = await loadGame({ store: { v: 1, levels: { 1: { done: true, stars: 2 } }, cards, missed: {}, seen: {}, wisely: {}, rounds: 3 } });
  g.go('Start');
  assert.ok(g.$('.pet-btn'));
  g.activate(g.$('.pet-btn'), 'tap');
  assert.equal(g.screen(), 'pet');
  assert.equal(g.$('.pet-stage').textContent, 'Sketchbook');
  assert.match(g.text(), /24 cards\. 21 more cards to grow into a Storybook\./);
  assert.equal(g.$$('.swatch').length, 4);
  assert.equal(g.$$('.btn.acc').length, 5);
  assert.ok(!g.$('[data-acc="heart"]').classList.contains('locked'));
  assert.match(g.$('[data-acc="glasses"]').getAttribute('aria-label'), /locked\. 18 more Show It cards\./);
  g.activate(g.$('.swatch.sw2'), 'tap');
  g.activate(g.$('[data-acc="heart"]'), 'tap');
  g.activate(g.$('[data-acc="glasses"]'), 'tap');
  assert.deepEqual(g.progress().pet, { c: 2, w: 'heart', set: true });
  assert.equal(g.$('[data-acc="heart"]').getAttribute('aria-pressed'), 'true');
  g.activate(g.$('[data-acc="heart"]'), 'tap');
  assert.equal(g.progress().pet.w, '', 'tap again to take it off');
  assert.deepEqual(problems(g), []);
  g.go('Home');
  assert.equal(g.screen(), 'home');
  g.close();
});

test('Book friend: a round that grows it says so on the Round done screen', async () => {
  const cards = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`F${Math.floor(i / 10) + 5}-${String((i % 10) + 1).padStart(2, '0')}`, 1]));
  const g = await loadGame({ store: { v: 1, levels: {}, cards, missed: {}, seen: {}, wisely: {}, rounds: 0 } });
  g.go('Start'); g.startLevel(1);
  g.playRound(99);
  assert.equal(g.screen(), 'end');
  assert.match(g.$('.petnews').textContent, /Your book friend is now a Sketchbook!/);
  assert.deepEqual(problems(g), []);
  g.close();
});
