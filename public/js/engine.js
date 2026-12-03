/* Wow Words: pure logic. Builds every question from the content, checks answers, runs a round, keeps progress. No DOM. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.WW = root.WW || {}; root.WW.engine = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LEVELS = 31; // levels 1 to 8 are the Feelings zone, 9 to 16 Idioms, 17 to 22 Words (P2/P3), 23 to 28 Show It (P4 to P6), 29 to 31 Show Me (P2/P3)
  var ZONE_STARTS = [1, 9, 17, 23, 29]; // the first level of each zone is open from the start
  var ZONES = [{ id: 'feelings', name: 'Feelings', first: 1, last: 8 }, { id: 'idioms', name: 'Idioms', first: 9, last: 16 }, { id: 'words', name: 'Words', first: 17, last: 22, junior: true },
    { id: 'show', name: 'Show It', first: 23, last: 28, shows: true }, { id: 'showjr', name: 'Show Me', first: 29, last: 31, junior: true, juniorOnly: true, shows: true }];
  /* Which zones this device shows: every zone except the Junior-only Show Me by default. A Junior class starts with Words and Show Me (see juniorZones). */
  var activeIds = null;
  /* Trailblazer: a Junior pupil who has finished every Words level (at least AHEAD_STARS stars on each) unlocks Feelings and Idioms.
     Change AHEAD_STARS to 2 to ask for more than one finished round. Keep the same number in src/classes.js. */
  var AHEAD_STARS = 1, BADGE_NAME = 'Trailblazer';
  function wordsComplete(prog) {
    var z = ZONES[2]; // Words
    for (var l = z.first; l <= z.last; l++) { var lv = prog && prog.levels && prog.levels[l]; if (!(lv && lv.done && lv.stars >= AHEAD_STARS)) return false; }
    return true;
  }
  /* Zones a Junior class sees for this pupil: Words, and all three once the badge is earned. */
  function juniorZones(prog) { return wordsComplete(prog) ? ['words', 'showjr', 'feelings', 'idioms', 'show'] : ['words', 'showjr']; }
  function setActiveZones(ids) { activeIds = ids && ids.length ? ids : null; }
  function visibleZones() { return ZONES.filter(function (z) { return activeIds ? activeIds.indexOf(z.id) >= 0 : !z.juniorOnly; }); }
  function zoneOf(level) { for (var i = 0; i < ZONES.length; i++) if (level >= ZONES[i].first && level <= ZONES[i].last) return ZONES[i]; return ZONES[0]; }
  /* The level that opens after this one, only inside the same zone (a zone's last level opens nothing). */
  function nextInZone(level) { var z = zoneOf(level); return level < z.last ? level + 1 : 0; }
  var ACTIVITIES = ['swap', 'match', 'scene', 'build', 'story', 'less', 'rung', 'senses', 'ladder', 'strength'];
  var ITEM_ID = /^([FI][1-8]|W[1-6]|V[1-6]|J[1-3])-\d{2}$/;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pickOne(arr, rnd) { return arr[Math.floor(rnd() * arr.length)]; }
  function cap(n, max) { n = +n; return Math.max(0, Math.min(max, isFinite(n) ? Math.floor(n) : 0)); }

  /* ---------- the clock (v1.0) ----------
     Review is scheduled in whole school days, in the device's own time zone. Tests can set the clock. */
  var DAY_MS = 86400000, clockFn = function () { return Date.now(); };
  function setClock(fn) { clockFn = fn || function () { return Date.now(); }; }
  function dayOf(ms, tzMin) { return Math.floor((ms - (tzMin || 0) * 60000) / DAY_MS); }
  function todayNum() { var now = clockFn(); return dayOf(now, new Date(now).getTimezoneOffset()); }

  /* ---------- data helpers ---------- */
  function index(data) {
    var byId = {}, byLevel = {};
    data.items.forEach(function (it) { byId[it.id] = it; (byLevel[it.level] = byLevel[it.level] || []).push(it); });
    var stories = {};
    data.stories.forEach(function (s) { stories[s.level] = s; });
    var less = {}, ladders = {}, strength = {};
    (data.less || []).forEach(function (p) { (less[p.level] = less[p.level] || []).push(p); });
    (data.ladders || []).forEach(function (p) { (ladders[p.level] = ladders[p.level] || []).push(p); });
    (data.strength || []).forEach(function (p) { (strength[p.level] = strength[p.level] || []).push(p); });
    return { data: data, byId: byId, byLevel: byLevel, stories: stories, less: less, ladders: ladders, strength: strength };
  }
  function resolveUse(use, g) { return use.replace(/\{his\}/g, g === 'f' ? 'her' : g === 'i' ? 'my' : 'his'); }
  function tileText(item) { return resolveUse(item.swap.use, item.g); }
  var PLAIN_RE = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/;

  /* Contexts (v1.0): the base sentences, then the two extra ones a Feelings or Idioms phrase has. A phrase is asked in a
     different context each time it is asked, so a pupil cannot answer from the story alone. */
  function contextsOf(it) { return [{ swap: it.swap, scene: it.scene, build: it.build }].concat(it.ctx || []); }
  function ctxFor(it, prog, extra) {
    var list = contextsOf(it), n = 0, m = prog && prog.mem && prog.mem[it.id];
    if (m) n = m.n || 0; else if (prog && prog.cards && prog.cards[it.id]) n = 1;
    return list[(n + (extra || 0)) % list.length];
  }

  /* Wrong-answer tiles: two items from two different feelings that cannot also fit. Never chatty, never held, never the same feeling. */
  function distractors(ix, item, rnd) {
    if (item.fam) {
      /* Show zones: a wrong tile is a detail that shows a different feeling family, so it can never also fit.
         Character-trait details (family 'trait') are only wrong tiles for each other's sentences, never for a feeling's. */
      var pool = ix.data.items.filter(function (o) { return o.zone === item.zone && o.fam !== item.fam && (item.fam === 'trait' || o.fam !== 'trait') && o.register === 'writing' && !o.hold; });
      var fams = shuffle(pool.map(function (o) { return o.fam; }).filter(function (f, i, a) { return a.indexOf(f) === i; }), rnd).slice(0, 2);
      return fams.map(function (f) { return pickOne(pool.filter(function (o) { return o.fam === f; }), rnd); });
    }
    var allowed = ix.data.allowed[item.group] || [];
    var groups = shuffle(allowed.filter(function (g) {
      return ix.data.items.some(function (o) { return o.group === g && o.register === 'writing' && !o.hold; });
    }), rnd).slice(0, 2);
    return groups.map(function (g) {
      var pool = ix.data.items.filter(function (o) { return o.group === g && o.register === 'writing' && !o.hold && o.id !== item.id; });
      return pickOne(pool, rnd);
    });
  }
  function tilesFor(ix, item, rnd) {
    var right = { text: tileText(item), itemId: item.id, right: true };
    var wrong = distractors(ix, item, rnd).map(function (o) { return { text: resolveUse(o.swap.use, item.g), itemId: o.id, right: false }; });
    var tiles = shuffle([right].concat(wrong), rnd);
    return { tiles: tiles, right: tiles.indexOf(right) };
  }

  /* ---------- the activities ---------- */
  function swapQuestion(ix, item, rnd, ctx) {
    var sw = (ctx && ctx.swap) || item.swap, m = PLAIN_RE.exec(sw.sentence);
    var t = tilesFor(ix, item, rnd);
    return { kind: 'swap', shows: !!zoneOf(item.level).shows, itemIds: [item.id], before: m[1], plain: m[2], after: m[3], tiles: t.tiles, right: t.right, misses: {}, revealed: {} };
  }
  function sceneQuestion(ix, item, rnd, ctx) {
    var sc = (ctx && ctx.scene) || item.scene, parts = sc.text.split('___');
    var t = tilesFor(ix, item, rnd);
    return { kind: 'scene', shows: !!zoneOf(item.level).shows, itemIds: [item.id], before: parts[0], after: parts[1], tiles: t.tiles, right: t.right, misses: {}, revealed: {} };
  }
  function buildQuestion(ix, item, rnd, ctx) {
    var b = (ctx && ctx.build) || item.build, chunks = b.sentence.split('|'), order = chunks.map(function (c, i) { return i; }), tries = 0;
    do { order = shuffle(order, rnd); tries++; } while (tries < 50 && order.every(function (v, i) { return v === i; }));
    return { kind: 'build', itemIds: [item.id], chunks: chunks, tray: order.map(function (i) { return chunks[i]; }), misses: {}, revealed: {} };
  }
  function storyQuestion(ix, level, rnd) {
    var s = ix.stories[level], order = [0, 1, 2], tries = 0;
    do { order = shuffle(order, rnd); tries++; } while (tries < 50 && order.every(function (v, i) { return v === i; }));
    return { kind: 'story', itemIds: [s.phraseId], answer: s.sentences.slice(), tray: order.map(function (i) { return s.sentences[i]; }), reason: s.reason, level: level, misses: {}, revealed: {} };
  }
  /* Less is more: three sentences, each wearing a phrase. The child takes out the two that do not belong; the one about the event stays.
     Each sentence is split into the words before the phrase, the phrase, the plain words that replace it, and the words after. */
  function lessQuestion(ix, level, prog) {
    var list = ix.less[level] || [], p = list[Math.floor(((prog && prog.rounds) || 0) / 4) % list.length];
    var sentences = p.s.map(function (x) {
      var m = /^([\s\S]*?)\{\{(.+?)\|(.+?)\}\}([\s\S]*)$/.exec(x.t);
      return { before: m[1], phrase: m[2], plain: m[3], after: m[4], itemId: x.item };
    });
    return { kind: 'less', itemIds: [p.s[p.keep].item], sentences: sentences, keep: p.keep, paragraph: p.id, level: level, misses: {}, revealed: {} };
  }
  /* Mild to strong (v1.0, Feelings): three phrases of one feeling, tapped in order from the mildest to the strongest. */
  function ladderQuestion(ix, lad, rnd) {
    var items = lad.items.map(function (id) { return ix.byId[id]; }), answer = items.map(function (it) { return it.headword; }), order = [0, 1, 2], tries = 0;
    do { order = shuffle(order, rnd); tries++; } while (tries < 50 && order.every(function (v, i) { return v === i; }));
    return { kind: 'ladder', itemIds: lad.items.slice(), chunks: answer, answer: answer, tray: order.map(function (i) { return answer[i]; }), reason: lad.reason, ladder: lad.id, lad: lad, level: lad.level, misses: {}, revealed: {} };
  }
  /* Better or too much? (v1.0, Feelings): two phrases of one feeling fit a sentence; only one matches how big the moment is. */
  function strengthQuestion(ix, sq, rnd) {
    var parts = sq.text.split('___'), opts = sq.options.map(function (o) { return { text: resolveUse(ix.byId[o.item].swap.use, sq.g), itemId: o.item, right: !!o.right }; });
    var tiles = shuffle(opts, rnd), right = tiles.findIndex(function (t) { return t.right; });
    return { kind: 'strength', shows: false, itemIds: [tiles[right].itemId], otherId: tiles[1 - right].itemId, before: parts[0], after: parts[1], tiles: tiles, right: right, why: sq.why, fits: sq.fits, sid: sq.id, misses: {}, revealed: {} };
  }
  /* Tell, idiom or show?  The same moment in two or three ways. The child labels each sentence.
     Show It has Tell, Idiom and Show (where the item has an idiom). Show Me has Tell and Show. */
  function rungQuestion(ix, item, rnd) {
    var m = PLAIN_RE.exec(item.swap.sentence), zone = zoneOf(item.level);
    var rows = [{ label: 'Tell', mid: m[2] }, { label: 'Show', mid: resolveUse(item.swap.use, item.g) }];
    var labels = ['Tell', 'Show'];
    if (item.idm && !zone.junior) { rows.splice(1, 0, { label: 'Idiom', mid: resolveUse(item.idm, item.g) }); labels = ['Tell', 'Idiom', 'Show']; }
    var order = shuffle(rows.map(function (r, i) { return i; }), rnd), tries = 0;
    while (tries++ < 50 && order.every(function (v, i) { return v === i; })) order = shuffle(order, rnd);
    return { kind: 'rung', itemIds: [item.id], labels: labels, rows: order.map(function (i) { return { label: rows[i].label, before: m[1], mid: rows[i].mid, after: m[3] }; }), misses: {}, revealed: {} };
  }
  /* Which sense? A show sentence with the detail picked out; the child names the sense the detail uses. */
  var SENSE_NAMES = { see: 'Sight', hear: 'Sound', smell: 'Smell', touch: 'Touch', taste: 'Taste' };
  /* Two wrong senses. Smell and taste can both fit food, so they never appear together as wrong tiles. */
  function twoSenses(others, rnd) {
    var o = shuffle(others, rnd), first = o[0], pair = { smell: 'taste', taste: 'smell' };
    var second = o.slice(1).filter(function (k) { return pair[first] !== k; })[0];
    return [first, second];
  }
  function sensesQuestion(ix, item, rnd) {
    var m = PLAIN_RE.exec(item.swap.sentence);
    var others = Object.keys(SENSE_NAMES).filter(function (k) { return k !== item.sense && !(item.sense === 'smell' && k === 'taste') && !(item.sense === 'taste' && k === 'smell'); });
    var tiles = shuffle([{ text: SENSE_NAMES[item.sense], sense: item.sense, right: true }].concat(twoSenses(others, rnd).map(function (k) { return { text: SENSE_NAMES[k], sense: k, right: false }; })), rnd);
    return { kind: 'senses', itemIds: [item.id], before: m[1], detail: resolveUse(item.swap.use, item.g), after: m[3], sense: item.sense, tiles: tiles, right: tiles.findIndex(function (t) { return t.right; }), misses: {}, revealed: {} };
  }
  function matchQuestion(ix, items, rnd) {
    var ids = items.map(function (i) { return i.id; });
    return { kind: 'match', itemIds: ids, left: shuffle(ids, rnd), right: shuffle(ids, rnd), locked: {}, misses: {}, revealed: {}, picks: {} };
  }

  /* ---------- checking ---------- */
  function checkTile(q, idx) { return idx === q.right ? 'ok' : 'wrong'; }
  /* Build, Story order and Mild to strong: placed is the list of chunks (or sentences, or phrases) the child tapped, in order. */
  function checkSeq(q, placed) {
    var answer = q.kind === 'story' ? q.answer : q.chunks;
    if (placed.length < answer.length) return { status: 'incomplete', wrong: [] };
    var wrong = [];
    placed.forEach(function (c, i) { if (c !== answer[i]) wrong.push(i); });
    return { status: wrong.length ? 'wrong' : 'ok', wrong: wrong };
  }
  /* Match: a phrase tapped, then a meaning tapped. The second miss on the same phrase shows the answer (look).
     The first wrong meaning chosen for a phrase is kept, so a teacher can see what it was confused with. */
  function matchTap(q, phraseId, meaningId) {
    if (q.locked[phraseId]) return 'locked';
    if (phraseId === meaningId) { q.locked[phraseId] = true; return 'ok'; }
    q.picks = q.picks || {};
    if (!q.picks[phraseId]) q.picks[phraseId] = meaningId;
    q.misses[phraseId] = (q.misses[phraseId] || 0) + 1;
    if (q.misses[phraseId] >= 2) { q.locked[phraseId] = true; q.revealed[phraseId] = true; return 'look'; }
    return 'nearly';
  }
  /* Less is more: removed is the list of sentence numbers the child took the phrase out of. Exactly two must go. */
  function checkLess(q, removed) {
    if (removed.length < 2) return { status: 'incomplete', wrong: [] };
    var kept = [0, 1, 2].filter(function (i) { return removed.indexOf(i) < 0; })[0];
    return { status: kept === q.keep ? 'ok' : 'wrong', wrong: kept === q.keep ? [] : [kept] };
  }
  /* Tell, idiom or show?: picks is one label (or null) for each sentence, in the order shown. */
  function checkRung(q, picks) {
    if (picks.length < q.rows.length || picks.some(function (p) { return p == null; })) return { status: 'incomplete', wrong: [] };
    var wrong = [];
    q.rows.forEach(function (r, i) { if (picks[i] !== r.label) wrong.push(i); });
    return { status: wrong.length ? 'wrong' : 'ok', wrong: wrong };
  }
  function matchDone(q) { return q.itemIds.every(function (id) { return q.locked[id]; }); }

  /* One answer for the one-item activities. Returns 'ok', 'nearly' (first miss) or 'look' (second miss: show the answer).
     picked is the tile the child chose, so the first wrong choice can be kept. Mild to strong counts a miss for all three phrases. */
  function attempt(q, ok, picked) {
    if (ok) return 'ok';
    if (q.tiles && picked != null && q.tiles[picked] && q.tiles[picked].itemId && !q.wrongPick) q.wrongPick = q.tiles[picked].itemId;
    var ids = q.kind === 'ladder' ? q.itemIds : [q.itemIds[0]];
    ids.forEach(function (id) { q.misses[id] = (q.misses[id] || 0) + 1; });
    if (q.misses[ids[0]] >= 2) { ids.forEach(function (id) { q.revealed[id] = true; }); return 'look'; }
    return 'nearly';
  }

  /* The hint on try two (after the first miss). The miss is already counted by attempt(), so a hinted answer never counts as first time right.
     Swap it and Fits the scene: the meaning of the right phrase. Better or too much?: how big the moment is.
     Build it, Story order and Mild to strong: the pieces that are right so far stay, and at least the first piece is given.
     Match and Less is more: no hint (Match locks right pairs already; Less is more marks the sentence that should not stay). */
  function hint(ix, q, resp) {
    if (q.kind === 'swap' || q.kind === 'scene') return { type: 'meaning', text: ix.byId[q.itemIds[0]].meaning };
    if (q.kind === 'strength') return { type: 'note', text: 'think about how big the moment is.' };
    if (q.kind === 'senses') return { type: 'note', text: 'think about which part of the body it used: eyes, ears, nose, skin or tongue.' };
    if (q.kind === 'build' || q.kind === 'story' || q.kind === 'ladder') {
      var answer = q.kind === 'story' ? q.answer : q.chunks, n = 0;
      while (n < answer.length && resp[n] === answer[n]) n++;
      n = Math.max(1, n);
      return { type: 'prefix', keep: answer.slice(0, n) };
    }
    return null;
  }

  /* ---------- progress ---------- */
  function freshProgress() { return { v: 1, mute: false, calm: false, levels: {}, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 0, pet: { c: 0, w: '', set: false }, mem: {}, lg: null, used: {} }; }

  /* ---------- what a pupil remembers (v1.0) ----------
     A card says a phrase was met: right first time, once. Memory says more. For each phrase the game keeps
       b   a box from 0 to 4: a right answer on a new day moves it up, a miss moves it down. It decides when the phrase is due again.
       ld  the school day it was last asked,   lr  the last day it was answered right first time
       d   how many different days it was answered right first time (up to 9)
       k   which activities it has been answered right in first time (a bit for each)
       n   how many times it has been asked (so each asking can use a different sentence)
       u   when this record last changed (the newest record wins when two devices meet)
       sec the Secure stamp: right first time on two different days, in two different activities. Once earned it stays.
     Review: a phrase is due again after 0, 1, 3, 7 and 21 days for boxes 0 to 4. */
  var INTERVALS = [0, 1, 3, 7, 21];
  var KIND_BIT = { swap: 1, match: 2, scene: 4, build: 8, story: 16, less: 32, rung: 64, senses: 128, ladder: 256, strength: 512 };
  function popcount(x) { var n = 0; while (x) { n += x & 1; x >>= 1; } return n; }
  function hashId(id) { var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); }
  function ensureLegacy(prog) { if (prog.lg == null) prog.lg = todayNum(); if (!prog.mem) prog.mem = {}; return prog; }
  /* A pupil from before v1.0 has cards but no memory: each card counts as a phrase seen once, due within three days. */
  function memOf(prog, id) {
    var m = prog.mem && prog.mem[id];
    if (m) return m;
    if (prog.cards && prog.cards[id]) {
      var lg = prog.lg == null ? todayNum() : prog.lg;
      return { b: 2, ld: lg - (hashId(id) % 4), lr: lg - 1, u: 0, d: 1, k: 0, n: 1, sec: 0, legacy: true };
    }
    return null;
  }
  function isDue(prog, id, today) { var m = memOf(prog, id); return !!m && m.ld + INTERVALS[m.b] <= (today == null ? todayNum() : today); }
  function isSecure(prog, id) { var m = prog.mem && prog.mem[id]; return !!(m && m.sec); }
  /* Folds one answer into the phrase's memory. */
  function recordAnswer(prog, id, kind, ok, now) {
    ensureLegacy(prog);
    var t = now == null ? clockFn() : now, day = dayOf(t, new Date(t).getTimezoneOffset()), m = prog.mem[id];
    if (!m) { var lm = memOf(prog, id); m = lm ? { b: lm.b, ld: lm.ld, lr: lm.lr, u: 0, d: lm.d, k: lm.k, n: lm.n, sec: 0 } : { b: 0, ld: -1, lr: -1, u: 0, d: 0, k: 0, n: 0, sec: 0 }; prog.mem[id] = m; }
    if (ok) {
      if (m.b === 0 || day > m.ld) m.b = Math.min(4, m.b + 1);
      if (m.lr !== day) { m.d = Math.min(9, m.d + 1); m.lr = day; }
      m.k |= (KIND_BIT[kind] || 0);
    } else m.b = Math.max(0, m.b - 1);
    m.ld = day; m.u = t; m.n = Math.min(99, m.n + 1);
    if (m.d >= 2 && popcount(m.k) >= 2) m.sec = 1;
    return m;
  }
  function weightOf(prog, id, today) {
    var m = memOf(prog, id), bonus = Math.min(2, (prog.missed && prog.missed[id]) || 0) * 0.3;
    if (!m) return 3 + bonus; // never met: new phrases come first
    return (m.ld + INTERVALS[m.b] <= today ? 2 + (4 - m.b) * 0.6 : 0.4) + bonus; // due phrases next, lower boxes first; others only to fill up
  }
  /* The phrases Practise and the due count draw from: every phrase in a level the pupil can reach in a zone they can see.
     A zone's first level only joins once it has been played, so a new zone never shows phrases the child has not met. */
  function practisePool(ix, prog) {
    var pool = [], shown = visibleZones(), home = shown.length ? shown[0].first : 1;
    for (var l = 1; l <= LEVELS; l++) if (shown.indexOf(zoneOf(l)) >= 0 && unlocked(prog, l) && (l === home || ZONE_STARTS.indexOf(l) < 0 || (prog.levels[l] && prog.levels[l].done))) pool = pool.concat(ix.byLevel[l] || []);
    return pool;
  }
  function dueCount(ix, prog) { var t = todayNum(); return practisePool(ix, prog).filter(function (it) { return isDue(prog, it.id, t); }).length; }
  /* What a level's stone shows: how many of its phrases are due for review, and how many are Secure. */
  function levelState(ix, prog, level) {
    var t = todayNum(), its = ix.byLevel[level] || [], st = { due: 0, secure: 0, met: 0, total: its.length };
    its.forEach(function (it) { if (prog.cards && prog.cards[it.id]) st.met++; if (isSecure(prog, it.id)) st.secure++; if (isDue(prog, it.id, t)) st.due++; });
    return st;
  }
  /* The one big button on Home. Review comes first once five or more phrases are due. */
  function playNext(ix, prog, zone) {
    var due = dueCount(ix, prog), level = continueLevel(prog, zone);
    if (due >= 5) return { type: 'review', due: due, level: level };
    if (level) return { type: 'level', due: due, level: level };
    return { type: 'practise', due: due, level: 0 };
  }

  /* Progress from a device or the server: keep only what the game can make, and clamp it. Same rules as src/progress.js. */
  function cleanMem(raw) {
    var out = {};
    Object.keys(raw && typeof raw === 'object' ? raw : {}).forEach(function (k) {
      var m = raw[k];
      if (!ITEM_ID.test(k) || !m || typeof m !== 'object') return;
      var e = { b: cap(m.b, 4), ld: cap(m.ld, 99999), lr: cap(m.lr, 99999), u: cap(m.u, 9e15), d: cap(m.d, 9), k: cap(m.k, 1023), n: cap(m.n, 99), sec: m.sec ? 1 : 0 };
      if (e.d >= 2 && popcount(e.k) >= 2) e.sec = 1;
      out[k] = e;
    });
    return out;
  }
  function mergeMem(a, b) {
    var out = {};
    Object.keys(a).concat(Object.keys(b)).forEach(function (k) {
      if (out[k]) return;
      var x = a[k], y = b[k];
      if (!x || !y) { out[k] = Object.assign({}, x || y); return; }
      var newer = y.u > x.u ? y : x; // the newest record decides the box and the day; what was earned is never lost
      var e = { b: newer.b, ld: newer.ld, lr: Math.max(x.lr, y.lr), u: Math.max(x.u, y.u), d: Math.max(x.d, y.d), k: x.k | y.k, n: Math.max(x.n, y.n), sec: (x.sec || y.sec) ? 1 : 0 };
      if (e.d >= 2 && popcount(e.k) >= 2) e.sec = 1;
      out[k] = e;
    });
    return out;
  }
  var ACCESSORY_AT = { heart: ['feelings', 24], bubble: ['idioms', 24], wings: ['words', 18], glasses: ['show', 18], lantern: ['showjr', 9], pen: ['writing', 3] };
  function cleanPet(raw, cards, usedCount) {
    var d = raw && typeof raw === 'object' ? raw : {}, pet = { c: cap(d.c, 3), w: '', set: !!d.set }, zc = { writing: usedCount || 0 };
    Object.keys(cards).forEach(function (id) { var z = ZONE_OF_PREFIX[id.charAt(0)]; if (z) zc[z] = (zc[z] || 0) + 1; });
    var rule = ACCESSORY_AT[d.w];
    if (rule && (zc[rule[0]] || 0) >= rule[1]) pet.w = d.w;
    return pet;
  }
  function sanitizeProgress(raw) {
    var d = raw && typeof raw === 'object' ? raw : {}, out = freshProgress();
    delete out.mute; delete out.calm;
    for (var l = 1; l <= LEVELS; l++) { var v = d.levels && d.levels[l]; if (v && v.done) out.levels[l] = { done: true, stars: Math.max(1, cap(v.stars, 3)) }; }
    Object.keys(d.cards && typeof d.cards === 'object' ? d.cards : {}).forEach(function (k) { if (ITEM_ID.test(k) && d.cards[k]) out.cards[k] = 1; });
    Object.keys(d.missed && typeof d.missed === 'object' ? d.missed : {}).forEach(function (k) { if (ITEM_ID.test(k) && cap(d.missed[k], 999)) out.missed[k] = cap(d.missed[k], 999); });
    Object.keys(d.used && typeof d.used === 'object' ? d.used : {}).forEach(function (k) { if (ITEM_ID.test(k) && d.used[k]) out.used[k] = 1; });
    ACTIVITIES.forEach(function (a) { if (d.seen && d.seen[a]) out.seen[a] = true; });
    [2, 5].forEach(function (l) { if (d.wisely && d.wisely[l]) out.wisely[l] = true; });
    out.rounds = cap(d.rounds, 99999);
    out.mem = cleanMem(d.mem);
    out.lg = d.lg == null ? null : cap(d.lg, 99999);
    out.pet = cleanPet(d.pet, out.cards, Object.keys(out.used).length);
    return out;
  }
  function union(a, b) { var o = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { o[k] = 1; }); return Object.keys(o); }
  /* Two copies of one pupil's progress become one. Nothing earned is lost: levels, cards and stamps are kept, counts only go up,
     and for each phrase's memory the newest record decides the box and the day. */
  function mergeProgress(a, b) {
    var x = sanitizeProgress(a), y = sanitizeProgress(b), out = freshProgress();
    delete out.mute; delete out.calm;
    for (var l = 1; l <= LEVELS; l++) { var p = x.levels[l], q = y.levels[l]; if (p || q) out.levels[l] = { done: true, stars: Math.max(p ? p.stars : 0, q ? q.stars : 0) }; }
    union(x.cards, y.cards).forEach(function (k) { out.cards[k] = 1; });
    union(x.missed, y.missed).forEach(function (k) { out.missed[k] = Math.max(x.missed[k] || 0, y.missed[k] || 0); });
    union(x.used, y.used).forEach(function (k) { out.used[k] = 1; });
    ACTIVITIES.forEach(function (k) { if (x.seen[k] || y.seen[k]) out.seen[k] = true; });
    [2, 5].forEach(function (l) { if (x.wisely[l] || y.wisely[l]) out.wisely[l] = true; });
    out.rounds = Math.max(x.rounds, y.rounds);
    out.mem = mergeMem(x.mem, y.mem);
    out.lg = x.lg == null ? y.lg : y.lg == null ? x.lg : Math.min(x.lg, y.lg);
    out.pet = cleanPet(y.pet.set ? y.pet : x.pet, out.cards, Object.keys(out.used).length);
    return out;
  }

  /* ---------- the book friend (v0.8) ----------
     Its growth is worked out from the cards a pupil has won, so there is no score to store or lose. Only the colour and the
     accessory worn are saved (progress.pet). The same numbers are in src/progress.js. v1.0 adds a gold pen for phrases a teacher saw in writing. */
  var PET_COLOURS = ['Blue', 'Green', 'Pink', 'Orange'];
  var STAGES = [{ at: 0, name: 'Notebook' }, { at: 15, name: 'Sketchbook' }, { at: 45, name: 'Storybook' }, { at: 100, name: 'Big Book' }, { at: 180, name: 'Golden Book' }, { at: 260, name: 'Great Book' }];
  var CARD_TOTALS = { feelings: 80, idioms: 80, words: 60, show: 60, showjr: 30, writing: 20 };
  var ZONE_OF_PREFIX = { F: 'feelings', I: 'idioms', W: 'words', V: 'show', J: 'showjr' };
  var ACCESSORIES = [{ id: 'heart', zone: 'feelings', name: 'Heart glow', at: 24 }, { id: 'bubble', zone: 'idioms', name: 'Speech bubble', at: 24 }, { id: 'wings', zone: 'words', name: 'Wings', at: 18 },
    { id: 'glasses', zone: 'show', name: 'Glasses', at: 18 }, { id: 'lantern', zone: 'showjr', name: 'Lantern', at: 9 }, { id: 'pen', zone: 'writing', name: 'Gold pen', at: 3, zoneName: 'in writing' }];
  function zoneCards(prog) {
    var n = { feelings: 0, idioms: 0, words: 0, show: 0, showjr: 0 };
    Object.keys(prog.cards || {}).forEach(function (id) { var z = ZONE_OF_PREFIX[id.charAt(0)]; if (z && prog.cards[id]) n[z]++; });
    return n;
  }
  function companion(prog) {
    var zc = zoneCards(prog), total = zc.feelings + zc.idioms + zc.words + zc.show + zc.showjr, stage = 0;
    zc.writing = Object.keys(prog.used || {}).length;
    STAGES.forEach(function (s, i) { if (total >= s.at) stage = i; });
    var next = stage < STAGES.length - 1 ? { at: STAGES[stage + 1].at, name: STAGES[stage + 1].name, need: STAGES[stage + 1].at - total } : null;
    var acc = ACCESSORIES.map(function (a) {
      var zone = ZONES.filter(function (z) { return z.id === a.zone; })[0];
      return { id: a.id, name: a.name, zone: a.zone, zoneName: a.zoneName || zone.name, have: zc[a.zone], at: a.at, need: Math.max(0, a.at - zc[a.zone]), unlocked: zc[a.zone] >= a.at, gold: zc[a.zone] >= CARD_TOTALS[a.zone] };
    });
    var pet = prog.pet || { c: 0, w: '', set: false };
    var worn = acc.filter(function (a) { return a.id === pet.w && a.unlocked; })[0];
    return { cards: total, stage: stage, stageName: STAGES[stage].name, next: next, acc: acc, colour: pet.c || 0, worn: worn ? worn.id : '', gold: acc.filter(function (a) { return a.gold; }).map(function (a) { return a.id; }) };
  }
  function setPet(prog, patch) {
    var pet = Object.assign({ c: 0, w: '', set: false }, prog.pet || {}, patch || {});
    pet.c = Math.max(0, Math.min(3, pet.c | 0)); pet.set = true;
    prog.pet = pet;
    if (companion(prog).worn !== pet.w) pet.w = '';
    return pet;
  }
  /* The level the Continue button goes to: the first open level with no stars, otherwise the lowest-starred level; 0 when every level has 3 stars. */
  function continueLevel(prog, zone) {
    var z = zone || ZONES[0], l, best = 0, bestStars = 4;
    for (l = z.first; l <= z.last; l++) if (unlocked(prog, l) && !(prog.levels[l] && prog.levels[l].done)) return l;
    for (l = z.first; l <= z.last; l++) { var st = prog.levels[l] ? prog.levels[l].stars : 0; if (st < bestStars) { best = l; bestStars = st; } }
    return bestStars < 3 ? best : 0;
  }

  function unlocked(prog, level) { return ZONE_STARTS.indexOf(level) >= 0 || !!(prog.levels[level - 1] && prog.levels[level - 1].done); }
  function currentLevel(prog, zone) { var z = zone || ZONES[0]; for (var l = z.first; l <= z.last; l++) if (unlocked(prog, l) && !(prog.levels[l] && prog.levels[l].done)) return l; return z.last; }
  function starsFor(firstTimeRight) { return firstTimeRight >= 5 ? 3 : firstTimeRight >= 3 ? 2 : 1; }

  /* ---------- rounds ---------- */
  /* Phrases to ask about, in order: ones never met, then ones due for review (lowest box first), then the rest. */
  function priority(items, prog, rnd) {
    var today = todayNum();
    return items.map(function (it) { return { it: it, s: weightOf(prog, it.id, today) + rnd() * 0.7 }; }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.it; });
  }
  /* The last question of a Feelings round after the first: Mild to strong and Better or too much? take turns. */
  function strengthEnd(ix, level, prog, rnd, L) {
    var lads = ix.ladders[level] || [], sqs = ix.strength[level] || [], block = Math.floor(((prog && prog.rounds) || 0) / 4);
    if (lads.length && (!sqs.length || block % 2 === 0)) return ladderQuestion(ix, lads[Math.floor(block / 2) % lads.length], rnd);
    if (sqs.length) return strengthQuestion(ix, sqs[Math.floor(block / 2) % sqs.length], rnd);
    return sceneQuestion(ix, L[3], rnd, ctxFor(L[3], prog));
  }

  /* A level round: five questions. The first time through a level you meet all five activities, ending with Story order.
     After that: Swap, Match, Swap, Match, and a last question that takes turns: Fits the scene, Build it, Less is more, then Mild to strong
     or Better or too much? (Feelings) or one more Fits the scene (the other zones). */
  function levelQuestions(ix, level, prog, rnd) {
    var L = priority(ix.byLevel[level], prog, rnd), first = !(prog.levels[level] && prog.levels[level].done), C = function (it) { return ctxFor(it, prog); };
    if (first) {
      return [swapQuestion(ix, L[0], rnd, C(L[0])), matchQuestion(ix, L.slice(1, 5), rnd), sceneQuestion(ix, L[5], rnd, C(L[5])), buildQuestion(ix, L[6], rnd, C(L[6])), storyQuestion(ix, level, rnd)];
    }
    if (zoneOf(level).shows) {
      /* Show zones: no Less is more. Later rounds end with Fits the scene, Build it, Tell/idiom/show, or Which sense (on a senses level; Fits the scene otherwise). */
      var t4 = (prog.rounds || 0) % 4, withIdm = L.filter(function (it) { return it.idm; })[0], withSense = L.filter(function (it) { return it.sense; })[0];
      var endQ = t4 === 0 ? sceneQuestion(ix, L[1], rnd) : t4 === 1 ? buildQuestion(ix, L[2], rnd) : t4 === 2 ? rungQuestion(ix, withIdm || L[1], rnd) : withSense ? sensesQuestion(ix, withSense, rnd) : sceneQuestion(ix, L[3], rnd);
      return [swapQuestion(ix, L[0], rnd), matchQuestion(ix, L.slice(1, 5), rnd), swapQuestion(ix, L[5], rnd), matchQuestion(ix, L.slice(6, 10), rnd), endQ];
    }
    var turn = (prog.rounds || 0) % 4;
    // Less is more needs fluent reading, so the Words zone (Junior) has another Swap in its place.
    var last = turn === 0 ? sceneQuestion(ix, L[1], rnd, C(L[1])) : turn === 1 ? buildQuestion(ix, L[2], rnd, C(L[2])) : turn === 2 ? (zoneOf(level).junior ? swapQuestion(ix, L[2], rnd, C(L[2])) : lessQuestion(ix, level, prog)) : (level <= 8 ? strengthEnd(ix, level, prog, rnd, L) : sceneQuestion(ix, L[3], rnd, C(L[3])));
    return [swapQuestion(ix, L[0], rnd, C(L[0])), matchQuestion(ix, L.slice(1, 5), rnd), swapQuestion(ix, L[5], rnd, C(L[5])), matchQuestion(ix, L.slice(6, 10), rnd), last];
  }
  /* Practise: phrases that are due come first, lowest box first; new ones next; ones not yet due only to fill up. No score. */
  function practiseQuestions(ix, prog, rnd) {
    var pool = practisePool(ix, prog), today = todayNum(), C = function (it) { return ctxFor(it, prog); };
    var chosen = [], left = pool.slice();
    while (chosen.length < 8 && left.length) {
      var w = left.map(function (it) { return Math.max(0.05, weightOf(prog, it.id, today)); }), total = w.reduce(function (a, b) { return a + b; }, 0), r = rnd() * total, k = 0;
      while (k < w.length - 1 && r >= w[k]) { r -= w[k]; k++; }
      chosen.push(left[k]); left.splice(k, 1);
    }
    while (chosen.length < 8) chosen.push(pool[chosen.length % pool.length]);
    return [swapQuestion(ix, chosen[0], rnd, C(chosen[0])), matchQuestion(ix, chosen.slice(1, 5), rnd), sceneQuestion(ix, chosen[5], rnd, C(chosen[5])), buildQuestion(ix, chosen[6], rnd, C(chosen[6])), swapQuestion(ix, chosen[7], rnd, C(chosen[7]))];
  }

  function newRound(ix, mode, level, prog, rnd) {
    ensureLegacy(prog);
    var qs = mode === 'practise' ? practiseQuestions(ix, prog, rnd) : levelQuestions(ix, level, prog, rnd);
    return { ix: ix, mode: mode, level: mode === 'practise' ? 0 : level, rnd: rnd, prog: prog, questions: qs, base: qs.length, i: 0, results: [], firstRight: 0, requeued: {}, done: false };
  }
  function current(round) { return round.questions[round.i]; }

  /* Call when a question is finished (answered right, or its answer was shown). Records the result, queues one re-ask of anything
     whose answer was shown, and moves on. Returns the next question or null when the round is over. */
  function finish(round) {
    var q = current(round), isBase = round.i < round.base;
    var first = {}, anyMiss = false, chosen = {};
    q.itemIds.forEach(function (id) {
      var missed = !!q.misses[id];
      first[id] = !missed;
      if (missed) anyMiss = true;
      var wrongId = q.kind === 'match' ? (q.picks && q.picks[id]) : (id === q.itemIds[0] ? q.wrongPick : '');
      if (missed && wrongId && wrongId !== id) chosen[id] = wrongId;
    });
    round.results.push({ kind: q.kind, ids: q.itemIds.slice(), first: first, chosen: chosen, revealed: Object.keys(q.revealed || {}).filter(function (k) { return q.revealed[k]; }), base: isBase });
    if (isBase && !anyMiss) round.firstRight++;
    var shown = Object.keys(q.revealed || {}).filter(function (id) { return q.revealed[id] && !round.requeued[id]; });
    if (q.kind === 'ladder' && shown.length) {
      shown.forEach(function (id) { round.requeued[id] = true; });
      round.questions.push(ladderQuestion(round.ix, q.lad, round.rnd));
    } else shown.forEach(function (id) {
      round.requeued[id] = true;
      var item = round.ix.byId[id], ctx = ctxFor(item, round.prog, 1);
      round.questions.push(q.kind === 'story' ? storyQuestion(round.ix, q.level, round.rnd) : (q.kind === 'build' ? buildQuestion(round.ix, item, round.rnd, ctx) : swapQuestion(round.ix, item, round.rnd, ctx)));
    });
    round.i++;
    if (round.i >= round.questions.length) { round.done = true; return null; }
    return round.questions[round.i];
  }
  function stars(round) { return round.mode === 'practise' ? 0 : starsFor(round.firstRight); }

  /* Fold a finished round into progress. Cards are earned once and never lost. Returns {newCards, newSecure, stars, wisely}. */
  function applyRound(prog, round, now) {
    ensureLegacy(prog);
    var newCards = [], newSecure = [], t = now == null ? clockFn() : now;
    round.results.forEach(function (r) {
      r.ids.forEach(function (id) {
        var ok = !!r.first[id], before = prog.mem[id], wasSecure = !!(before && before.sec);
        if (ok) { if (!prog.cards[id]) { prog.cards[id] = 1; if (newCards.indexOf(id) < 0) newCards.push(id); } }
        else prog.missed[id] = (prog.missed[id] || 0) + 1;
        var m = recordAnswer(prog, id, r.kind, ok, t);
        if (m.sec && !wasSecure && newSecure.indexOf(id) < 0) newSecure.push(id);
      });
      prog.seen[r.kind] = true;
    });
    var st = stars(round), wisely = null;
    if (round.mode === 'level') {
      var prev = prog.levels[round.level];
      prog.levels[round.level] = { done: true, stars: Math.max(prev ? prev.stars : 0, st) };
      if ((round.level === 2 || round.level === 5) && !prog.wisely[round.level] && !wisely) { prog.wisely[round.level] = true; wisely = round.level; }
    }
    prog.rounds = (prog.rounds || 0) + 1;
    return { newCards: newCards, newSecure: newSecure, stars: st, wisely: wisely };
  }
  /* The phrase to take to a pupil's own writing after a round: a new Secure one, then a new card, then any answered right first time. Never a chatty phrase. */
  function writeIdea(ix, round, outcome) {
    var order = (outcome ? outcome.newSecure.concat(outcome.newCards) : []);
    round.results.forEach(function (r) { r.ids.forEach(function (id) { if (r.first[id] && order.indexOf(id) < 0) order.push(id); }); });
    round.results.forEach(function (r) { r.ids.forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); }); });
    for (var i = 0; i < order.length; i++) { var it = ix.byId[order[i]]; if (it && it.register === 'writing') return it.id; }
    return null;
  }

  return {
    companion: companion, setPet: setPet, continueLevel: continueLevel, STAGES: STAGES, ACCESSORIES: ACCESSORIES, PET_COLOURS: PET_COLOURS, CARD_TOTALS: CARD_TOTALS, ACCESSORY_AT: ACCESSORY_AT,
    LEVELS: LEVELS, ZONES: ZONES, setActiveZones: setActiveZones, wordsComplete: wordsComplete, juniorZones: juniorZones, BADGE_NAME: BADGE_NAME, AHEAD_STARS: AHEAD_STARS, visibleZones: visibleZones, zoneOf: zoneOf, nextInZone: nextInZone, ACTIVITIES: ACTIVITIES, mulberry32: mulberry32, shuffle: shuffle, index: index, resolveUse: resolveUse, tileText: tileText,
    swapQuestion: swapQuestion, sceneQuestion: sceneQuestion, rungQuestion: rungQuestion, sensesQuestion: sensesQuestion, checkRung: checkRung, SENSE_NAMES: SENSE_NAMES, buildQuestion: buildQuestion, storyQuestion: storyQuestion, matchQuestion: matchQuestion, ladderQuestion: ladderQuestion, strengthQuestion: strengthQuestion,
    checkTile: checkTile, checkSeq: checkSeq, checkLess: checkLess, hint: hint, lessQuestion: lessQuestion, matchTap: matchTap, matchDone: matchDone, attempt: attempt,
    freshProgress: freshProgress, unlocked: unlocked, currentLevel: currentLevel, starsFor: starsFor,
    levelQuestions: levelQuestions, practiseQuestions: practiseQuestions, newRound: newRound, current: current, finish: finish, stars: stars, applyRound: applyRound, writeIdea: writeIdea,
    // v1.0: memory, review and the shared progress rules
    setClock: setClock, dayOf: dayOf, todayNum: todayNum, INTERVALS: INTERVALS, KIND_BIT: KIND_BIT, memOf: memOf, isDue: isDue, isSecure: isSecure, recordAnswer: recordAnswer, dueCount: dueCount, levelState: levelState, playNext: playNext, practisePool: practisePool,
    ensureLegacy: ensureLegacy, contextsOf: contextsOf, ctxFor: ctxFor, sanitizeProgress: sanitizeProgress, mergeProgress: mergeProgress, cleanMem: cleanMem, mergeMem: mergeMem, ITEM_ID: ITEM_ID
  };
});
