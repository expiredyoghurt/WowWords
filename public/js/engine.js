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
  var ACTIVITIES = ['swap', 'match', 'scene', 'build', 'story', 'less', 'rung', 'senses'];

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

  /* ---------- data helpers ---------- */
  function index(data) {
    var byId = {}, byLevel = {};
    data.items.forEach(function (it) { byId[it.id] = it; (byLevel[it.level] = byLevel[it.level] || []).push(it); });
    var stories = {};
    data.stories.forEach(function (s) { stories[s.level] = s; });
    var less = {};
    (data.less || []).forEach(function (p) { (less[p.level] = less[p.level] || []).push(p); });
    return { data: data, byId: byId, byLevel: byLevel, stories: stories, less: less };
  }
  function resolveUse(use, g) { return use.replace(/\{his\}/g, g === 'f' ? 'her' : g === 'i' ? 'my' : 'his'); }
  function tileText(item) { return resolveUse(item.swap.use, item.g); }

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

  /* ---------- the five activities ---------- */
  function swapQuestion(ix, item, rnd) {
    var m = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/.exec(item.swap.sentence);
    var t = tilesFor(ix, item, rnd);
    return { kind: 'swap', shows: !!zoneOf(item.level).shows, itemIds: [item.id], before: m[1], plain: m[2], after: m[3], tiles: t.tiles, right: t.right, misses: {}, revealed: {} };
  }
  function sceneQuestion(ix, item, rnd) {
    var parts = item.scene.text.split('___');
    var t = tilesFor(ix, item, rnd);
    return { kind: 'scene', shows: !!zoneOf(item.level).shows, itemIds: [item.id], before: parts[0], after: parts[1], tiles: t.tiles, right: t.right, misses: {}, revealed: {} };
  }
  function buildQuestion(ix, item, rnd) {
    var chunks = item.build.sentence.split('|'), order = chunks.map(function (c, i) { return i; }), tries = 0;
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
    var list = ix.less[level] || [], p = list[Math.floor(((prog && prog.rounds) || 0) / 3) % list.length];
    var sentences = p.s.map(function (x) {
      var m = /^([\s\S]*?)\{\{(.+?)\|(.+?)\}\}([\s\S]*)$/.exec(x.t);
      return { before: m[1], phrase: m[2], plain: m[3], after: m[4], itemId: x.item };
    });
    return { kind: 'less', itemIds: [p.s[p.keep].item], sentences: sentences, keep: p.keep, paragraph: p.id, level: level, misses: {}, revealed: {} };
  }
  /* Tell, idiom or show?  The same moment in two or three ways. The child labels each sentence.
     Show It has Tell, Idiom and Show (where the item has an idiom). Show Me has Tell and Show. */
  function rungQuestion(ix, item, rnd) {
    var m = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/.exec(item.swap.sentence), zone = zoneOf(item.level);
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
    var m = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/.exec(item.swap.sentence);
    var others = Object.keys(SENSE_NAMES).filter(function (k) { return k !== item.sense && !(item.sense === 'smell' && k === 'taste') && !(item.sense === 'taste' && k === 'smell'); });
    var tiles = shuffle([{ text: SENSE_NAMES[item.sense], sense: item.sense, right: true }].concat(twoSenses(others, rnd).map(function (k) { return { text: SENSE_NAMES[k], sense: k, right: false }; })), rnd);
    return { kind: 'senses', itemIds: [item.id], before: m[1], detail: resolveUse(item.swap.use, item.g), after: m[3], sense: item.sense, tiles: tiles, right: tiles.findIndex(function (t) { return t.right; }), misses: {}, revealed: {} };
  }
  function matchQuestion(ix, items, rnd) {
    var ids = items.map(function (i) { return i.id; });
    return { kind: 'match', itemIds: ids, left: shuffle(ids, rnd), right: shuffle(ids, rnd), locked: {}, misses: {}, revealed: {} };
  }

  /* ---------- checking ---------- */
  function checkTile(q, idx) { return idx === q.right ? 'ok' : 'wrong'; }
  /* Build and Story: placed is the list of chunks (or sentences) the child tapped, in order. */
  function checkSeq(q, placed) {
    var answer = q.kind === 'story' ? q.answer : q.chunks;
    if (placed.length < answer.length) return { status: 'incomplete', wrong: [] };
    var wrong = [];
    placed.forEach(function (c, i) { if (c !== answer[i]) wrong.push(i); });
    return { status: wrong.length ? 'wrong' : 'ok', wrong: wrong };
  }
  /* Match: a phrase tapped, then a meaning tapped. The second miss on the same phrase shows the answer (look). */
  function matchTap(q, phraseId, meaningId) {
    if (q.locked[phraseId]) return 'locked';
    if (phraseId === meaningId) { q.locked[phraseId] = true; return 'ok'; }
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

  /* One answer for the one-item activities. Returns 'ok', 'nearly' (first miss) or 'look' (second miss: show the answer). */
  function attempt(q, ok) {
    if (ok) return 'ok';
    var id = q.itemIds[0];
    q.misses[id] = (q.misses[id] || 0) + 1;
    if (q.misses[id] >= 2) { q.revealed[id] = true; return 'look'; }
    return 'nearly';
  }

  /* The hint on try two (after the first miss). The miss is already counted by attempt(), so a hinted answer never counts as first time right.
     Swap it and Fits the scene: the meaning of the right phrase. Build it and Story order: the pieces that are right so far stay, and at least the first piece is given.
     Match and Less is more: no hint (Match locks right pairs already; Less is more marks the sentence that should not stay). */
  function hint(ix, q, resp) {
    if (q.kind === 'swap' || q.kind === 'scene') return { type: 'meaning', text: ix.byId[q.itemIds[0]].meaning };
    if (q.kind === 'senses') return { type: 'note', text: 'think about which part of the body it used: eyes, ears, nose, skin or tongue.' };
    if (q.kind === 'build' || q.kind === 'story') {
      var answer = q.kind === 'story' ? q.answer : q.chunks, n = 0;
      while (n < answer.length && resp[n] === answer[n]) n++;
      n = Math.max(1, n);
      return { type: 'prefix', keep: answer.slice(0, n) };
    }
    return null;
  }

  /* ---------- progress ---------- */
  function freshProgress() { return { v: 1, mute: false, calm: false, levels: {}, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 0, pet: { c: 0, w: '', set: false } }; }

  /* ---------- the book friend (v0.8) ----------
     Its growth is worked out from the cards a pupil has won, so there is no score to store or lose. Only the colour and the
     accessory worn are saved (progress.pet). The same numbers are in src/progress.js and public/js/net.js. */
  var PET_COLOURS = ['Blue', 'Green', 'Pink', 'Orange'];
  var STAGES = [{ at: 0, name: 'Notebook' }, { at: 15, name: 'Sketchbook' }, { at: 45, name: 'Storybook' }, { at: 100, name: 'Big Book' }, { at: 180, name: 'Golden Book' }, { at: 260, name: 'Great Book' }];
  var CARD_TOTALS = { feelings: 80, idioms: 80, words: 60, show: 60, showjr: 30 };
  var ZONE_OF_PREFIX = { F: 'feelings', I: 'idioms', W: 'words', V: 'show', J: 'showjr' };
  var ACCESSORIES = [{ id: 'heart', zone: 'feelings', name: 'Heart glow', at: 24 }, { id: 'bubble', zone: 'idioms', name: 'Speech bubble', at: 24 }, { id: 'wings', zone: 'words', name: 'Wings', at: 18 },
    { id: 'glasses', zone: 'show', name: 'Glasses', at: 18 }, { id: 'lantern', zone: 'showjr', name: 'Lantern', at: 9 }];
  function zoneCards(prog) {
    var n = { feelings: 0, idioms: 0, words: 0, show: 0, showjr: 0 };
    Object.keys(prog.cards || {}).forEach(function (id) { var z = ZONE_OF_PREFIX[id.charAt(0)]; if (z && prog.cards[id]) n[z]++; });
    return n;
  }
  function companion(prog) {
    var zc = zoneCards(prog), total = Object.keys(zc).reduce(function (t, k) { return t + zc[k]; }, 0), stage = 0;
    STAGES.forEach(function (s, i) { if (total >= s.at) stage = i; });
    var next = stage < STAGES.length - 1 ? { at: STAGES[stage + 1].at, name: STAGES[stage + 1].name, need: STAGES[stage + 1].at - total } : null;
    var acc = ACCESSORIES.map(function (a) {
      var zone = ZONES.filter(function (z) { return z.id === a.zone; })[0];
      return { id: a.id, name: a.name, zone: a.zone, zoneName: zone.name, have: zc[a.zone], at: a.at, need: Math.max(0, a.at - zc[a.zone]), unlocked: zc[a.zone] >= a.at, gold: zc[a.zone] >= CARD_TOTALS[a.zone] };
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
  function priority(items, prog, rnd) {
    return items.map(function (it) {
      return { it: it, s: (prog.missed[it.id] || 0) * 2 + (prog.cards[it.id] ? 0 : 1) + rnd() };
    }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.it; });
  }

  /* A level round: five questions. The first time through a level you meet all five activities, ending with Story order.
     After that: Swap, Match, Swap, Match, and Scene, Build or Less is more in turn. */
  function levelQuestions(ix, level, prog, rnd) {
    var L = priority(ix.byLevel[level], prog, rnd), first = !(prog.levels[level] && prog.levels[level].done);
    if (first) {
      return [swapQuestion(ix, L[0], rnd), matchQuestion(ix, L.slice(1, 5), rnd), sceneQuestion(ix, L[5], rnd), buildQuestion(ix, L[6], rnd), storyQuestion(ix, level, rnd)];
    }
    if (zoneOf(level).shows) {
      /* Show zones: no Less is more. Later rounds end with Fits the scene, Build it, Tell/idiom/show, or Which sense (on a senses level; Fits the scene otherwise). */
      var t4 = (prog.rounds || 0) % 4, withIdm = L.filter(function (it) { return it.idm; })[0], withSense = L.filter(function (it) { return it.sense; })[0];
      var endQ = t4 === 0 ? sceneQuestion(ix, L[1], rnd) : t4 === 1 ? buildQuestion(ix, L[2], rnd) : t4 === 2 ? rungQuestion(ix, withIdm || L[1], rnd) : withSense ? sensesQuestion(ix, withSense, rnd) : sceneQuestion(ix, L[3], rnd);
      return [swapQuestion(ix, L[0], rnd), matchQuestion(ix, L.slice(1, 5), rnd), swapQuestion(ix, L[5], rnd), matchQuestion(ix, L.slice(6, 10), rnd), endQ];
    }
    var turn = (prog.rounds || 0) % 3;
    // Less is more needs fluent reading, so the Words zone (Junior) has another Swap in its place.
    var last = turn === 0 ? sceneQuestion(ix, L[1], rnd) : turn === 1 ? buildQuestion(ix, L[2], rnd) : zoneOf(level).junior ? swapQuestion(ix, L[2], rnd) : lessQuestion(ix, level, prog);
    return [swapQuestion(ix, L[0], rnd), matchQuestion(ix, L.slice(1, 5), rnd), swapQuestion(ix, L[5], rnd), matchQuestion(ix, L.slice(6, 10), rnd), last];
  }
  /* Practise: leans towards phrases the child missed. No score. */
  function practiseQuestions(ix, prog, rnd) {
    var pool = [];
    // A zone's first level only joins Practise once it has been played, so a new zone never shows phrases the child has not met.
    var shown = visibleZones(), home = shown.length ? shown[0].first : 1;
    for (var l = 1; l <= LEVELS; l++) if (shown.indexOf(zoneOf(l)) >= 0 && unlocked(prog, l) && (l === home || ZONE_STARTS.indexOf(l) < 0 || (prog.levels[l] && prog.levels[l].done))) pool = pool.concat(ix.byLevel[l] || []);
    var chosen = [], left = pool.slice();
    while (chosen.length < 8 && left.length) {
      var w = left.map(function (it) { return 1 + 3 * (prog.missed[it.id] || 0); }), total = w.reduce(function (a, b) { return a + b; }, 0), r = rnd() * total, k = 0;
      while (k < w.length - 1 && r >= w[k]) { r -= w[k]; k++; }
      chosen.push(left[k]); left.splice(k, 1);
    }
    while (chosen.length < 8) chosen.push(pool[chosen.length % pool.length]);
    return [swapQuestion(ix, chosen[0], rnd), matchQuestion(ix, chosen.slice(1, 5), rnd), sceneQuestion(ix, chosen[5], rnd), buildQuestion(ix, chosen[6], rnd), swapQuestion(ix, chosen[7], rnd)];
  }

  function newRound(ix, mode, level, prog, rnd) {
    var qs = mode === 'practise' ? practiseQuestions(ix, prog, rnd) : levelQuestions(ix, level, prog, rnd);
    return { ix: ix, mode: mode, level: mode === 'practise' ? 0 : level, rnd: rnd, questions: qs, base: qs.length, i: 0, results: [], firstRight: 0, requeued: {}, done: false };
  }
  function current(round) { return round.questions[round.i]; }

  /* Call when a question is finished (answered right, or its answer was shown). Records the result, queues one re-ask of anything
     whose answer was shown, and moves on. Returns the next question or null when the round is over. */
  function finish(round) {
    var q = current(round), isBase = round.i < round.base;
    var first = {}, anyMiss = false;
    q.itemIds.forEach(function (id) {
      var missed = !!q.misses[id];
      first[id] = !missed;
      if (missed) anyMiss = true;
    });
    round.results.push({ kind: q.kind, ids: q.itemIds.slice(), first: first, revealed: Object.keys(q.revealed || {}).filter(function (k) { return q.revealed[k]; }), base: isBase });
    if (isBase && !anyMiss) round.firstRight++;
    Object.keys(q.revealed || {}).forEach(function (id) {
      if (!q.revealed[id] || round.requeued[id]) return;
      round.requeued[id] = true;
      var item = round.ix.byId[id];
      round.questions.push(q.kind === 'story' ? storyQuestion(round.ix, q.level, round.rnd) : (q.kind === 'build' ? buildQuestion(round.ix, item, round.rnd) : swapQuestion(round.ix, item, round.rnd)));
    });
    round.i++;
    if (round.i >= round.questions.length) { round.done = true; return null; }
    return round.questions[round.i];
  }
  function stars(round) { return round.mode === 'practise' ? 0 : starsFor(round.firstRight); }

  /* Fold a finished round into progress. Cards are earned once and never lost. Returns {newCards, stars, wisely}. */
  function applyRound(prog, round) {
    var newCards = [];
    round.results.forEach(function (r) {
      r.ids.forEach(function (id) {
        if (r.first[id]) { if (!prog.cards[id]) { prog.cards[id] = 1; if (newCards.indexOf(id) < 0) newCards.push(id); } }
        else prog.missed[id] = (prog.missed[id] || 0) + 1;
      });
      prog.seen[r.kind] = true;
    });
    var st = stars(round), wisely = null;
    if (round.mode === 'level') {
      var prev = prog.levels[round.level];
      prog.levels[round.level] = { done: true, stars: Math.max(prev ? prev.stars : 0, st) };
      if ((round.level === 2 || round.level === 5) && !prog.wisely[round.level]) { prog.wisely[round.level] = true; wisely = round.level; }
    }
    prog.rounds = (prog.rounds || 0) + 1;
    return { newCards: newCards, stars: st, wisely: wisely };
  }

  return {
    companion: companion, setPet: setPet, continueLevel: continueLevel, STAGES: STAGES, ACCESSORIES: ACCESSORIES, PET_COLOURS: PET_COLOURS, CARD_TOTALS: CARD_TOTALS,
    LEVELS: LEVELS, ZONES: ZONES, setActiveZones: setActiveZones, wordsComplete: wordsComplete, juniorZones: juniorZones, BADGE_NAME: BADGE_NAME, AHEAD_STARS: AHEAD_STARS, visibleZones: visibleZones, zoneOf: zoneOf, nextInZone: nextInZone, ACTIVITIES: ACTIVITIES, mulberry32: mulberry32, shuffle: shuffle, index: index, resolveUse: resolveUse, tileText: tileText,
    swapQuestion: swapQuestion, sceneQuestion: sceneQuestion, rungQuestion: rungQuestion, sensesQuestion: sensesQuestion, checkRung: checkRung, SENSE_NAMES: SENSE_NAMES, buildQuestion: buildQuestion, storyQuestion: storyQuestion, matchQuestion: matchQuestion,
    checkTile: checkTile, checkSeq: checkSeq, checkLess: checkLess, hint: hint, lessQuestion: lessQuestion, matchTap: matchTap, matchDone: matchDone, attempt: attempt,
    freshProgress: freshProgress, unlocked: unlocked, currentLevel: currentLevel, starsFor: starsFor,
    levelQuestions: levelQuestions, practiseQuestions: practiseQuestions, newRound: newRound, current: current, finish: finish, stars: stars, applyRound: applyRound
  };
});
