/* The five tap-only activities. Each mount() returns the element, what the child has chosen so far, and how to show right / wrong. */
(function () {
  'use strict';
  var D = window.WW, h = D.u.h, E = D.engine, A = D.art, U = D.u;

  var INSTRUCTIONS = {
    swapPlain: ['Tap the plain words.', 'swap'],
    swapPick: ['Pick a better phrase.', 'swap'],
    scene: ['Pick the phrase that fits.', 'scene'],
    match: ['Tap each pair.', 'match'],
    build: ['Tap the chunks in order.', 'build'],
    story: ['Tap the sentences in order.', 'story'],
    less: ['Tap the extras. Keep one phrase.', 'less'],
    rungThree: ['Tell, idiom or show?', 'rung'],
    rungTwo: ['Tell or show?', 'rung'],
    senses: ['Which sense is it?', 'senses'],
    ladder: ['Tap from mild to strong.', 'ladder'],
    strength: ['Which fits better?', 'strength'],
    showPlain: ['Tap the telling words.', 'swap'],
    showPick: ['Pick the line that shows.', 'swap'],
    showScene: ['Pick the line that shows.', 'scene']
  };
  function instructionFor(q, stage) {
    if (q.kind === 'swap') return q.shows ? (stage === 0 ? INSTRUCTIONS.showPlain : INSTRUCTIONS.showPick) : (stage === 0 ? INSTRUCTIONS.swapPlain : INSTRUCTIONS.swapPick);
    if (q.kind === 'scene' && q.shows) return INSTRUCTIONS.showScene;
    if (q.kind === 'rung') return q.labels.length === 3 ? INSTRUCTIONS.rungThree : INSTRUCTIONS.rungTwo;
    return INSTRUCTIONS[q.kind];
  }

  function setText(el, text) { while (el.firstChild) el.removeChild(el.firstChild); el.appendChild(document.createTextNode(text)); }

  /* Tiles of three phrases. Used by Swap it and Fits the scene. */
  function phraseTiles(q, onPick) {
    var row = h('div', { class: 'tiles phrases', role: 'group', 'aria-label': 'Phrases' }), btns = [];
    q.tiles.forEach(function (t, i) {
      var b = h('button', { type: 'button', class: 'tile phrase', 'data-i': i, onclick: function () { onPick(i); } }, t.text);
      btns.push(b); row.appendChild(b);
    });
    return { el: row, btns: btns };
  }

  function swap(q, hooks) {
    var stage = 0, chosen = null, done = false;
    var slot = h('button', { type: 'button', class: 'plain', 'data-role': 'plain', onclick: function () { if (done) return; if (stage === 0) { stage = 1; tiles.el.hidden = false; hooks.onStage(stage); try { tiles.btns[0].focus(); } catch (e) { /* ignore */ } } } }, q.plain);
    var tiles = phraseTiles(q, function (i) {
      if (done) return;
      chosen = i; paint(); hooks.onChange();
    });
    tiles.el.hidden = true;
    var sentence = h('p', { class: 'sentence' }, q.before, slot, q.after);
    function paint() {
      tiles.btns.forEach(function (b, i) { b.classList.toggle('on', i === chosen); b.setAttribute('aria-pressed', i === chosen ? 'true' : 'false'); });
      if (chosen == null) { setText(slot, q.plain); slot.classList.remove('chosen'); slot.setAttribute('aria-label', 'Plain words: ' + q.plain + '. Tap to change them.'); }
      else { setText(slot, q.tiles[chosen].text); slot.classList.add('chosen'); slot.setAttribute('aria-label', 'Your phrase: ' + q.tiles[chosen].text); }
    }
    paint();
    return {
      el: h('div', { class: 'swap' }, sentence, tiles.el),
      response: function () { return chosen; },
      stage: function () { return stage; },
      showRight: function () { done = true; chosen = q.right; paint(); slot.disabled = true; slot.classList.add('right'); tiles.btns.forEach(function (b, i) { b.disabled = true; b.classList.toggle('right', i === q.right); }); },
      showWrong: function () { var b = tiles.btns[chosen]; b.classList.add('wrong'); b.disabled = true; chosen = null; paint(); }
    };
  }

  function scene(q, hooks) {
    var chosen = null, done = false;
    var blank = h('span', { class: 'blank', 'aria-label': 'Blank' }, '');
    var tiles = phraseTiles(q, function (i) { if (done) return; chosen = i; paint(); hooks.onChange(); });
    function paint() {
      tiles.btns.forEach(function (b, i) { b.classList.toggle('on', i === chosen); b.setAttribute('aria-pressed', i === chosen ? 'true' : 'false'); });
      setText(blank, chosen == null ? '      ' : q.tiles[chosen].text);
      blank.classList.toggle('filled', chosen != null);
    }
    paint();
    return {
      el: h('div', { class: 'scene' }, h('p', { class: 'sentence' }, q.before, blank, q.after), tiles.el),
      response: function () { return chosen; },
      stage: function () { return 1; },
      showRight: function () { done = true; chosen = q.right; paint(); blank.classList.add('right'); tiles.btns.forEach(function (b, i) { b.disabled = true; b.classList.toggle('right', i === q.right); }); },
      showWrong: function () { var b = tiles.btns[chosen]; b.classList.add('wrong'); b.disabled = true; chosen = null; paint(); }
    };
  }

  /* Build it and Story order: tap pieces into a row, tap a placed piece to take it back. */
  function sequence(q, hooks) {
    var pieces = q.tray, placed = [], wrong = [], done = false;
    var line = h('div', { class: 'line', role: 'group', 'aria-label': 'Your answer' });
    var tray = h('div', { class: 'tray', role: 'group', 'aria-label': 'Pieces' });
    var wide = q.kind === 'story' ? ' wide' : '';
    function paint() {
      while (line.firstChild) line.removeChild(line.firstChild);
      while (tray.firstChild) tray.removeChild(tray.firstChild);
      placed.forEach(function (t, i) {
        line.appendChild(h('button', { type: 'button', class: 'tile on' + wide + (wrong.indexOf(i) >= 0 ? ' wrong' : '') + (done ? ' right' : ''), 'data-token': t, disabled: done, onclick: function () {
          if (done) return; placed.splice(i, 1); wrong = []; paint(); hooks.onChange();
        } }, t));
      });
      pieces.forEach(function (t) {
        if (placed.indexOf(t) >= 0) return;
        tray.appendChild(h('button', { type: 'button', class: 'tile' + wide, 'data-token': t, disabled: done, onclick: function () {
          if (done) return; placed.push(t); wrong = []; paint(); hooks.onChange();
        } }, t));
      });
      line.classList.toggle('empty', !placed.length);
    }
    paint();
    return {
      el: h('div', { class: 'build' }, line, tray),
      response: function () { return placed.slice(); },
      stage: function () { return 1; },
      showRight: function () { done = true; placed = (q.kind === 'story' ? q.answer : q.chunks).slice(); wrong = []; paint(); },
      showWrong: function (info) { wrong = info && info.wrong ? info.wrong.slice() : []; paint(); },
      showHint: function (hint) { if (hint && hint.keep) { placed = hint.keep.slice(); wrong = []; paint(); } }
    };
  }

  /* Less is more: three sentences, each one a big button. Tap a sentence to take its phrase out (the plain words show instead).
     Take out two and leave one. Tap again to put a phrase back. */
  function less(q, hooks) {
    var out = {}, wrong = -1, done = false, rows = [];
    var box = h('div', { class: 'less', role: 'group', 'aria-label': 'Sentences' });
    q.sentences.forEach(function (st, i) {
      var b = h('button', { type: 'button', class: 'tile row', 'data-i': i, onclick: function () {
        if (done) return;
        out[i] = !out[i]; wrong = -1; paint(); hooks.onChange();
      } });
      rows.push(b); box.appendChild(b);
    });
    function paint() {
      rows.forEach(function (b, i) {
        var st = q.sentences[i], gone = !!out[i];
        while (b.firstChild) b.removeChild(b.firstChild);
        b.appendChild(document.createTextNode(st.before));
        if (gone) b.appendChild(document.createTextNode(st.plain)); else b.appendChild(h('mark', { class: 'ph' }, st.phrase));
        b.appendChild(document.createTextNode(st.after));
        b.classList.toggle('out', gone); b.classList.toggle('wrong', wrong === i);
        b.setAttribute('aria-pressed', gone ? 'true' : 'false');
        b.setAttribute('aria-label', 'Sentence ' + (i + 1) + ': ' + (gone ? 'phrase taken out. ' : 'phrase "' + st.phrase + '". ') + st.before + (gone ? st.plain : st.phrase) + st.after + ' Tap to ' + (gone ? 'put it back.' : 'take it out.'));
      });
    }
    function removed() { return [0, 1, 2].filter(function (i) { return out[i]; }); }
    paint();
    return {
      el: h('div', { class: 'lessbox' }, box),
      response: function () { return removed(); },
      stage: function () { return 1; },
      showRight: function () { done = true; out = {}; [0, 1, 2].forEach(function (i) { if (i !== q.keep) out[i] = true; }); wrong = -1; paint(); rows.forEach(function (b, i) { b.disabled = true; b.classList.toggle('right', i === q.keep); }); },
      showWrong: function (info) { wrong = info && info.wrong && info.wrong.length ? info.wrong[0] : -1; paint(); }
    };
  }

  /* Match: tap a phrase, then its meaning. A right pair locks; a wrong pair shakes and lets go. */
  function match(q, hooks) {
    var ix = hooks.ix, selected = null;
    var left = h('div', { class: 'col phrases', role: 'group', 'aria-label': 'Phrases' }), right = h('div', { class: 'col meanings', role: 'group', 'aria-label': 'Meanings' });
    var L = {}, R = {};
    q.left.forEach(function (id) {
      L[id] = h('button', { type: 'button', class: 'tile phrase', 'data-id': id, 'aria-pressed': 'false', onclick: function () {
        if (q.locked[id]) return;
        selected = selected === id ? null : id; paint(); hooks.onChange();
      } }, ix.byId[id].headword);
      left.appendChild(L[id]);
    });
    q.right.forEach(function (id) {
      R[id] = h('button', { type: 'button', class: 'tile meaning', 'data-id': id, onclick: function () {
        if (q.locked[id] && !q.revealed[id]) return;
        if (selected == null) { hooks.onNudge && hooks.onNudge(); return; }
        var ph = selected, res = E.matchTap(q, ph, id);
        selected = null;
        if (res === 'ok') { mark(ph, 'right'); }
        else if (res === 'look') { mark(ph, 'look'); }
        else if (res === 'nearly') {
          L[ph].classList.add('wrong'); R[id].classList.add('wrong');
          setTimeout(function () { L[ph].classList.remove('wrong'); R[id].classList.remove('wrong'); }, 700);
        }
        paint();
        hooks.onMatch(res, ph, id);
      } }, ix.byId[id].meaning);
      right.appendChild(R[id]);
    });
    function mark(id, cls) { [L[id], R[id]].forEach(function (b) { b.classList.add(cls); b.disabled = true; }); }
    function paint() {
      Object.keys(L).forEach(function (id) { var on = selected === id; L[id].classList.toggle('on', on); L[id].setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    return {
      el: h('div', { class: 'match' }, left, right),
      response: function () { return null; },
      stage: function () { return 1; },
      showRight: function () { },
      showWrong: function () { }
    };
  }

  /* Tell, idiom or show?: each sentence has its own row of label buttons. Tap one label for every sentence, then Check. */
  function rung(q, hooks) {
    var picks = q.rows.map(function () { return null; }), wrong = [], done = false, groups = [];
    var box = h('div', { class: 'rungbox', role: 'group', 'aria-label': 'Sentences' });
    /* The moment is written once on top; each row is only what the person does or is. */
    var lead = /^([\s\S]*?), and (he|she) $/.exec(q.rows[0].before), ctx = lead ? lead[1] + '.' : '', pron = lead ? lead[2].charAt(0).toUpperCase() + lead[2].slice(1) + ' ' : '';
    if (lead) box.appendChild(h('p', { class: 'rungctx' }, ctx));
    q.rows.forEach(function (row, i) {
      var btns = q.labels.map(function (lab) {
        return h('button', { type: 'button', class: 'tile lab', 'data-label': lab, onclick: function () { if (done) return; picks[i] = picks[i] === lab ? null : lab; wrong = wrong.filter(function (w) { return w !== i; }); paint(); hooks.onChange(); } }, lab);
      });
      var line = h('p', { class: 'rungline' }, lead ? pron : row.before, h('mark', { class: 'ph' }, row.mid), row.after);
      var card = h('div', { class: 'rungrow', 'data-i': i }, line, h('div', { class: 'tiles labels', role: 'group', 'aria-label': 'Label for sentence ' + (i + 1) }, btns));
      groups.push({ card: card, btns: btns }); box.appendChild(card);
    });
    function paint() {
      groups.forEach(function (g, i) {
        g.card.classList.toggle('wrong', wrong.indexOf(i) >= 0);
        g.btns.forEach(function (b) { var on = picks[i] === b.getAttribute('data-label'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      });
    }
    paint();
    return {
      el: h('div', { class: 'rungwrap' }, box),
      response: function () { return picks.slice(); },
      stage: function () { return 1; },
      showRight: function () { done = true; picks = q.rows.map(function (r) { return r.label; }); wrong = []; paint(); groups.forEach(function (g) { g.card.classList.add('right'); g.btns.forEach(function (b) { b.disabled = true; }); }); },
      showWrong: function (info) { wrong = info && info.wrong ? info.wrong.slice() : []; picks = picks.map(function (p, i) { return wrong.indexOf(i) >= 0 ? null : p; }); paint(); }
    };
  }

  /* Which sense? A show sentence with the detail picked out, and three sense words. */
  function senses(q, hooks) {
    var chosen = null, done = false;
    var tiles = phraseTiles(q, function (i) { if (done) return; chosen = i; paint(); hooks.onChange(); });
    var line = h('p', { class: 'sentence' }, q.before, h('mark', { class: 'ph' }, q.detail), q.after);
    function paint() { tiles.btns.forEach(function (b, i) { b.classList.toggle('on', i === chosen); b.setAttribute('aria-pressed', i === chosen ? 'true' : 'false'); }); }
    paint();
    return {
      el: h('div', { class: 'senses' }, line, tiles.el),
      response: function () { return chosen; },
      stage: function () { return 1; },
      showRight: function () { done = true; chosen = q.right; paint(); tiles.btns.forEach(function (b, i) { b.disabled = true; b.classList.toggle('right', i === q.right); }); },
      showWrong: function () { var b = tiles.btns[chosen]; b.classList.add('wrong'); b.disabled = true; chosen = null; paint(); }
    };
  }

  /* Mild to strong: the same tap-in-order row as Build it, with a scale above so the direction is clear. */
  function ladder(q, hooks) {
    var inner = sequence(q, hooks);
    var scale = h('div', { class: 'scale', 'aria-hidden': 'true' }, h('span', { class: 'lo' }, 'Mild'), h('span', { class: 'bar' }), h('span', { class: 'hi' }, 'Strong'));
    return { el: h('div', { class: 'ladderwrap' }, scale, inner.el), response: inner.response, stage: inner.stage, showRight: inner.showRight, showWrong: inner.showWrong, showHint: inner.showHint };
  }

  function mount(q, hooks) {
    return { swap: swap, scene: scene, strength: scene, build: sequence, story: sequence, ladder: ladder, match: match, less: less, rung: rung, senses: senses }[q.kind](q, hooks);
  }

  D.act = { mount: mount, instructionFor: instructionFor, INSTRUCTIONS: INSTRUCTIONS };
})();
