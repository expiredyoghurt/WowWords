/* Screens and the round. Welcome, Home, Learn card, Round, Round end, Phrase Book, About. */
(function () {
  'use strict';
  var D = window.WW, h = D.u.h, U = D.u, E = D.engine, A = D.art, ACT = D.act;
  var DATA = window.WW_DATA, ix = E.index(DATA);
  var VERSION = '1.0.0';
  var root = null, R = null, holdTimer = null;
  var HOLD_MS = window.WW_HOLD_MS || 3000;
  var ZKEY = 'ww.zone', zoneId = null;
  var CHEERS = ['Well done!', 'Super!', 'Great job!', 'Yes!', 'Hooray!'];
  var LEARN = {
    1: 'Happy has many shiny phrases.', 2: 'Sad has many quiet phrases.', 3: 'Angry has many fiery phrases.', 4: 'Scared has many shaky phrases.',
    5: 'Surprised has many sudden phrases.', 6: 'Excited has many bouncy phrases.', 7: 'Hurt has many sharp phrases.', 8: 'Tired has many sleepy phrases.',
    9: 'Easy and Excellent has many shining phrases.', 10: 'Hard Work has many busy phrases.', 11: 'Secrets and Talk has many whispering phrases.', 12: 'Tempers has many stormy phrases.',
    17: 'Size and Things has many describing words.', 18: 'Feeling Words has many strong feelings.', 19: 'Looks and Feels has many sense words.', 20: 'Moving has many action words.', 21: 'Speaking has many talking words.', 22: 'Eating and Looking has many busy words.',
    23: 'Hands, feet and shoulders can show a feeling.', 24: 'Faces and voices can show a feeling.', 25: 'What a person does can show a feeling.', 26: 'Eyes, ears, nose, skin and tongue can show a feeling.', 27: 'Weather and places can show a feeling.', 28: 'A small detail can show what a person is like.',
    29: 'My body can show a feeling.', 30: 'What I do can show a feeling.', 31: 'What I see and hear can show a feeling.',
    13: 'Friends and Fairness has many friendly phrases.', 14: 'Chances and Plans has many lucky phrases.', 15: 'Knowing and Learning has many clever phrases.', 16: 'Everyday Life has many handy phrases.'
  };
  var LEARN2 = 'Swap plain words for one that fits.', LEARN2_SHOW = 'Show it. Do not just tell it.';
  function zoneOfItem(it) { return E.zoneOf(it.level); }
  function showsItem(it) { return !!zoneOfItem(it).shows; }
  var WISELY = 'One good phrase is plenty. Pick it with care, only where it fits. Chatty phrases belong in speech.';

  function prog() { return U.load(); }
  function groupOf(l) { return DATA.groups[l - 1]; }
  function nameOf(l) { return A.FACE_NAMES[groupOf(l)]; }
  function zlevel(l) { return l - E.zoneOf(l).first + 1; } // a level's number inside its own zone
  /* Which zone the home screen shows. Kept on this device only (it is a view setting, not progress). */
  function currentZone() {
    if (!zoneId) { try { zoneId = window.localStorage.getItem(ZKEY); } catch (e) { zoneId = null; } }
    var vz = E.visibleZones();
    for (var i = 0; i < vz.length; i++) if (vz[i].id === zoneId) return vz[i];
    if (D.net.junior()) for (var k = 0; k < vz.length; k++) if (vz[k].id === 'words') return vz[k]; // Junior pupils start in Words
    return vz[0];
  }
  function setZone(z) { zoneId = z.id; try { window.localStorage.setItem(ZKEY, z.id); } catch (e) { /* the choice just is not remembered */ } }

  /* ---------- small building blocks ---------- */
  function speakBtn(text) {
    return h('button', { type: 'button', class: 'btn icon speak', 'data-speak': '', 'aria-label': 'Read aloud', hidden: !U.britishVoice(), onclick: function () { U.speak(text); } }, A.icon('speaker'));
  }
  function instruction(text, iconName) {
    return h('div', { class: 'instruction' }, speakBtn(text), iconName ? h('span', { class: 'act-icon' }, A.icon(iconName)) : null, h('p', { class: 'itext' }, text));
  }
  function toggleBtn(cls, labelOn, labelOff, iconOn, iconOff, key) {
    var b = h('button', { type: 'button', class: 'btn icon ' + cls, onclick: function () {
      var p = prog(); p[key] = !p[key]; U.save(); if (key === 'calm') U.applyCalm(); paint(); if (key === 'mute' && !p.mute) U.play('tap');
    } });
    function paint() {
      var off = !!prog()[key];
      b.setAttribute('aria-label', off ? labelOff : labelOn); b.setAttribute('aria-pressed', off ? 'true' : 'false');
      while (b.firstChild) b.removeChild(b.firstChild); b.appendChild(A.icon(off ? iconOff : iconOn));
    }
    paint(); return b;
  }
  function muteBtn() { return toggleBtn('mute', 'Sound on', 'Sound off', 'speaker', 'muted', 'mute'); }
  function motionBtn() { return toggleBtn('calm-btn', 'Calm: motion is on', 'Calm: motion is off', 'motion', 'still', 'calm'); }
  function helpBtn(onclick) { return h('button', { type: 'button', class: 'btn icon help', 'aria-label': 'Help', onclick: onclick }, A.icon('help')); }
  function homeBtn(to) { return h('button', { type: 'button', class: 'btn icon home', 'aria-label': 'Home', onclick: function () { R = null; (to || goHome)(); } }, A.icon('home')); }
  /* Short text under each icon button on every screen except a question, so a child (and a new teacher) never has to guess. */
  var BAR_LABELS = { home: 'Home', mute: 'Sound', 'calm-btn': 'Calm', help: 'Help', 'pet-btn': 'Friend' };
  function labelled(bar) {
    [].forEach.call(bar.querySelectorAll('.btn.icon'), function (b) {
      Object.keys(BAR_LABELS).forEach(function (k) { if (b.classList.contains(k) && !b.querySelector('.lbl')) { b.classList.add('has-lbl'); b.appendChild(h('span', { class: 'lbl', 'aria-hidden': 'true' }, BAR_LABELS[k])); } });
    });
    return bar;
  }
  function topbar(opts) {
    opts = opts || {};
    var bar = topbarBase(opts);
    return opts.round ? bar : labelled(bar);
  }
  function topbarBase(opts) {
    return h('header', { class: 'topbar' }, opts.home ? homeBtn(opts.homeTo) : opts.pet ? petBtn() : h('span', { class: 'spacer' }), opts.mid || h('span', { class: 'spacer' }), opts.help ? helpBtn(opts.help) : null, opts.motion ? motionBtn() : null, muteBtn());
  }
  /* The book friend on its own button, top left of Home. Still (no animation) when calm mode is on. */
  function petPicture(big) {
    var c = E.companion(prog());
    return A.companion({ c: c.colour, stage: c.stage, w: c.worn, gold: c.gold, pose: big ? 'wave' : 'still' });
  }
  function petBtn() { return h('button', { type: 'button', class: 'btn icon pet-btn', 'aria-label': 'My book friend', onclick: function () { U.play('tap'); companionScreen(goHome); } }, petPicture(false)); }
  function btn(label, kind, onclick, extra) { return h('button', Object.assign({ type: 'button', class: 'btn ' + kind, onclick: onclick }, extra || {}), label); }
  function stars(n, small) {
    var w = h('span', { class: 'stars' + (small ? ' small' : ''), role: 'img', 'aria-label': n + ' of 3 stars' });
    for (var i = 1; i <= 3; i++) w.appendChild(A.icon('star', i <= n));
    return w;
  }
  function show(name, bar, cardKids) {
    U.stopSpeaking(); stopIdle();
    var card = h('main', { class: 'card', tabindex: '-1', 'data-screen': name }, cardKids);
    while (root.firstChild) root.removeChild(root.firstChild);
    root.appendChild(h('div', { class: 'screen ' + name }, bar, card));
    U.refreshSpeakers();
    try { card.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    window.scrollTo && window.scrollTo(0, 0);
    return card;
  }
  /* The phrase inside its model sentence, picked out with a highlight. */
  function modelSentence(item) {
    var text = item.swap.sentence.replace(/\{\{(.+?)\}\}/, E.tileText(item));
    var best = null;
    item.forms.forEach(function (f) { var i = text.toLowerCase().indexOf(f.toLowerCase()); if (i >= 0 && (!best || f.length > best.len)) best = { i: i, len: f.length }; });
    if (!best) return [text];
    return [text.slice(0, best.i), h('mark', {}, text.slice(best.i, best.i + best.len)), text.slice(best.i + best.len)];
  }
  function plainModel(item) { return item.swap.sentence.replace(/\{\{(.+?)\}\}/, E.tileText(item)); }

  /* ---------- Welcome ---------- */
  function welcome() {
    show('welcome', topbar({ motion: true }), [
      h('h1', { class: 'logo' }, h('span', { class: 'logo-faces', 'aria-hidden': 'true' }, A.face('Happiness'), A.face('Surprise'), A.face('Excitement')), 'Wow Words'),
      h('div', { class: 'mascot-wrap big', 'aria-hidden': 'true' }, A.mascot('wave')),
      instruction('Tap Start.', 'tap'),
      h('div', { class: 'foot' },
        btn('Start', 'primary', function () { U.play('tap'); if (D.net.savedClass()) names(); else guest(); }),
        D.net.savedClass() ? null : btn('My class', 'secondary', function () { U.play('tap'); codeScreen(); }),
        btn('About', 'secondary', function () { U.play('tap'); about(welcome); }))
    ]);
  }

  /* ---------- Class sign-in: a grown-up types the code once, then each child taps their name ---------- */
  function guest() { D.net.signOut(); U.applyCalm(); goHome(); }
  function notice(kind, text) { return h('div', { class: 'feedback' + (kind ? ' ' + kind : ''), role: 'status', 'aria-live': 'polite' }, text || ''); }
  function codeScreen(message) {
    var input = h('input', { type: 'text', class: 'code-input', 'aria-label': 'Class code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', maxlength: '12', enterkeyhint: 'go' });
    var fb = notice(message ? 'wrong' : '', message);
    var go = function (e) {
      if (e) e.preventDefault();
      var code = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (code.length < 4) { fb.className = 'feedback wrong'; fb.textContent = 'Check the code.'; return; }
      fb.className = 'feedback'; fb.textContent = 'One moment.';
      D.net.lookup(code).then(function (r) { D.net.saveClass({ code: code, name: r.className, junior: !!r.junior }); applyJunior(); namesScreen(r); },
        function (err) { fb.className = 'feedback wrong'; fb.textContent = D.net.say(err, 'Code not found.'); });
    };
    show('code', topbar({ home: true, homeTo: welcome }), [
      instruction('Type the class code.', 'tap'),
      h('form', { class: 'code-form', onsubmit: go }, input, fb, h('div', { class: 'foot' }, h('button', { type: 'submit', class: 'btn primary' }, 'Go')))
    ]);
    try { input.focus(); } catch (e) { /* ignore */ }
  }
  function namesScreen(r, message) {
    var saved = D.net.savedClass(), fb = notice(message ? 'wrong' : '', message);
    var grid = h('div', { class: 'names', role: 'group', 'aria-label': 'Names' });
    (r.pupils || []).forEach(function (p) {
      grid.appendChild(h('button', { type: 'button', class: 'btn name', onclick: function () {
        U.play('tap'); fb.className = 'feedback'; fb.textContent = 'One moment.';
        D.net.signIn(saved.code, p).then(function () { U.applyCalm(); if (prog().rounds > 0) isThisYou(p, r); else goHome(); }, function (err) {
          fb.className = 'feedback wrong'; fb.textContent = D.net.say(err, 'Try again.');
          if (err && err.status === 404) { D.net.forgetClass(); applyJunior(); codeScreen('New code needed.'); }
        });
      } }, p.name));
    });
    show('names', topbar({ home: true, homeTo: welcome }), [
      h('h1', { class: 'title' }, r.className || saved.name),
      instruction('Tap your name.', 'tap'),
      (r.pupils || []).length ? grid : h('p', { class: 'msg' }, 'No names yet.'),
      fb,
      h('div', { class: 'foot row' }, btn('Just try it', 'secondary', guest), btn('Change class', 'secondary', function () { D.net.forgetClass(); applyJunior(); codeScreen(); }))
    ]);
  }
  /* A pupil who has played before sees their book friend and confirms it is them, so nobody carries on in a classmate's book by accident. */
  function isThisYou(p, r) {
    show('isyou', topbar({ home: true, homeTo: function () { D.net.signOut(); U.applyCalm(); namesScreen(r); } }), [
      h('h1', { class: 'title' }, 'Is this you?'),
      h('div', { class: 'pet-wrap big', 'aria-hidden': 'true' }, petPicture(true)),
      h('p', { class: 'msg who-name' }, p.name),
      h('div', { class: 'foot row' }, btn('Yes, it is me', 'primary', function () { U.play('tap'); goHome(); }, { id: 'yes-me' }), btn('Not me', 'secondary', function () { U.play('tap'); D.net.signOut(); U.applyCalm(); namesScreen(r); }, { id: 'not-me' }))
    ]);
  }
  function names() {
    var saved = D.net.savedClass();
    show('loading', topbar({ home: true, homeTo: welcome }), [h('h1', { class: 'title' }, saved.name), notice('', 'One moment.')]);
    D.net.lookup(saved.code).then(function (r) { D.net.saveClass({ code: saved.code, name: r.className, junior: !!r.junior }); applyJunior(); namesScreen(r); }, function (err) {
      if (err && err.status === 404) { D.net.forgetClass(); applyJunior(); codeScreen('New code needed.'); return; }
      namesScreen({ className: saved.name, pupils: [] }, D.net.say(err));
    });
  }
  function signOutToWelcome() { D.net.signOut(); U.applyCalm(); welcome(); }

  /* ---------- Home: a path of eight stones ---------- */
  function zonePicker(zone) {
    if (E.visibleZones().length < 2) return null;
    return h('div', { class: 'zones', role: 'group', 'aria-label': 'Pick a zone' }, E.visibleZones().map(function (z) {
      var on = z.id === zone.id;
      return h('button', { type: 'button', class: 'btn zone' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-zone': z.id, onclick: function () { U.play('tap'); setZone(z); goHome(); } }, h('span', { class: 'zicon', 'aria-hidden': 'true' }, A.icon('z' + z.id)), z.name);
    }));
  }
  function goHome() {
    R = null;
    if (D.net.junior()) E.setActiveZones(E.juniorZones(prog())); // Trailblazers also see Feelings and Idioms
    var p = prog(), path = h('div', { class: 'path' }), zone = currentZone();
    for (var l = zone.first; l <= zone.last; l++) (function (l) {
      var lv = p.levels[l], open = E.unlocked(p, l), done = !!(lv && lv.done), nm = nameOf(l);
      var st = E.levelState(ix, p, l), mark = st.met && st.secure >= st.total ? 'secure' : st.due > 0 && st.met ? 'due' : '';
      var label = 'Level ' + zlevel(l) + ', ' + nm + (done ? ', ' + lv.stars + ' stars' : open ? '' : ', locked') + (mark === 'secure' ? ', every phrase Secure' : mark === 'due' ? ', ' + st.due + ' to review' : '');
      var b = h('button', {
        type: 'button', class: 'btn stone' + (done ? ' done' : open ? ' open' : ' locked') + (mark ? ' ' + mark : ''), 'data-level': l, 'aria-label': label, 'aria-disabled': open ? null : 'true',
        onclick: function () { if (!open) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; } U.play('tap'); learn(l); }
      }, open ? h('span', { class: 'face' }, A.face(groupOf(l))) : A.icon('lock'), h('span', { class: 'num' }, String(zlevel(l))), mark ? h('span', { class: 'mark ' + mark, 'aria-hidden': 'true' }, mark === 'secure' ? '★' : '↻') : null);
      path.appendChild(h('div', { class: 'cell' }, b, h('span', { class: 'cell-name', 'aria-hidden': 'true' }, nm), done ? stars(lv.stars, true) : h('span', { class: 'stars small gap', 'aria-hidden': 'true' })));
    })(l);
    var who = D.net.pupil();
    var badge = D.net.junior() && E.wordsComplete(p) ? h('span', { class: 'badge-chip', role: 'img', 'aria-label': E.BADGE_NAME + ' badge' }, A.rosette()) : null;
    var chip = who ? h('button', { type: 'button', class: 'btn chip', 'aria-label': 'Not ' + who.name + '? Tap to change.', onclick: signOutToWelcome }, h('span', { class: 'chip-name' }, who.name)) : null;
    var pn = E.playNext(ix, p, zone), go = pn.level;
    var goLevel = function () { U.play('tap'); if (p.levels[go] && p.levels[go].done) startRound('level', go); else learn(go); };
    var contBtn = null, levelBtn = null;
    if (pn.type === 'review') {
      contBtn = btn('', 'primary go-on', function () { U.play('tap'); startRound('practise', 0); }, { 'aria-label': 'Play next: review ' + pn.due + ' phrases', id: 'continue', 'data-next': 'review' });
      contBtn.appendChild(h('span', { class: 'pn-main' }, 'Play next')); contBtn.appendChild(h('span', { class: 'pn-sub' }, 'Review ' + pn.due + ' phrases'));
      if (go) levelBtn = btn('Continue level ' + zlevel(go), 'secondary', goLevel, { id: 'continue-level', 'aria-label': 'Continue: level ' + zlevel(go) + ', ' + nameOf(go) });
    } else if (pn.type === 'level') {
      contBtn = btn('', 'primary go-on', goLevel, { 'aria-label': 'Play next: level ' + zlevel(go) + ', ' + nameOf(go), id: 'continue', 'data-next': 'level' });
      contBtn.appendChild(h('span', { class: 'pn-main' }, 'Play next')); contBtn.appendChild(h('span', { class: 'pn-sub' }, 'Level ' + zlevel(go) + ': ' + nameOf(go)));
    }
    show('home', topbar({ mid: chip, motion: true, pet: true }), [
      badge, zonePicker(zone), contBtn, levelBtn, instruction('Tap a stone.', 'tap'), path,
      h('div', { class: 'foot' }, h('div', { class: 'foot row' }, btn('Practise', contBtn ? 'secondary' : 'primary', function () { U.play('tap'); startRound('practise', 0); }), btn('Phrase Book', 'secondary', function () { U.play('tap'); book(); }), btn('About', 'secondary', function () { U.play('tap'); about(goHome); })))
    ]);
  }

  /* ---------- Learn card ---------- */
  function learnExample(l) {
    var it = ix.byLevel[l][0], m = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/.exec(it.swap.sentence);
    return h('div', { class: 'bubble example', 'aria-hidden': 'true' },
      h('p', { class: 'ln' }, m[1], h('span', { class: 'old' }, m[2]), m[3]),
      h('p', { class: 'ln late' }, m[1], h('mark', { class: 'new' }, E.tileText(it)), m[3]));
  }
  function learn(l) {
    setZone(E.zoneOf(l));
    var go = function () { U.play('tap'); startRound('level', l); };
    var l2 = E.zoneOf(l).shows ? LEARN2_SHOW : LEARN2, text = LEARN[l] + ' ' + l2;
    show('learn', topbar({ home: true }), [
      h('div', { class: 'title-row' }, h('div', { class: 'mascot-wrap', 'aria-hidden': 'true' }, A.mascot('point')), h('h1', { class: 'title' }, 'Level ' + zlevel(l) + ': ' + nameOf(l))),
      learnExample(l),
      h('div', { class: 'instruction learn-lines' }, speakBtn(text), h('div', {}, h('p', { class: 'itext' }, LEARN[l]), h('p', { class: 'itext' }, l2))),
      h('div', { class: 'foot' }, btn('Play', 'primary', go))
    ]);
  }

  /* ---------- Round ---------- */
  function startRound(mode, level) {
    var round = E.newRound(ix, mode, level, prog(), U.rnd);
    R = { round: round, mode: mode, level: level, q: null };
    var pp = prog(), first = mode === 'level' && !(pp.levels[level] && pp.levels[level].done) && !ix.byLevel[level].some(function (it) { return pp.cards[it.id] || (pp.mem && pp.mem[it.id]); });
    if (first && !window.WW_NO_MEET) meet(round); else renderQuestion();
  }
  /* The first time a level is played, its phrases are shown once with their meanings before the questions begin. */
  function meet(round) {
    var ids = [];
    round.questions.forEach(function (q) { q.itemIds.forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
    ids = ids.slice(0, 6);
    var list = h('div', { class: 'meet-list' }, ids.map(function (id) {
      var it = ix.byId[id];
      return h('div', { class: 'meet-row', 'data-id': id }, speakBtn(it.headword + '. ' + it.meaning), h('div', { class: 'meet-text' }, h('b', { class: 'meet-phrase' }, it.headword), h('span', { class: 'meet-means' }, (showsItem(it) ? 'shows someone who is ' : 'means ') + it.meaning)));
    }));
    show('meet', topbar({ home: true }), [
      h('h1', { class: 'title' }, 'Meet the phrases'),
      instruction('Read them. Then play.', 'book'),
      list,
      h('div', { class: 'foot' }, btn('Play', 'primary', function () { U.play('tap'); renderQuestion(); }, { id: 'meet-play' }))
    ]);
  }
  function dots() {
    var w = h('span', { class: 'dots', role: 'img' }), rd = R.round;
    rd.questions.forEach(function (q, i) { w.appendChild(h('span', { class: 'dot' + (i < rd.i || (i === rd.i && R.resolved) ? ' done' : '') + (i === rd.i ? ' now' : '') })); });
    w.setAttribute('aria-label', 'Question ' + (rd.i + 1) + ' of ' + rd.questions.length);
    return w;
  }
  function meaningLine(ids) {
    return ids.map(function (id) { var it = ix.byId[id]; return h('span', { class: 'fb-answer' }, h('b', {}, it.headword), showsItem(it) ? ' shows that someone is ' : ' means ', it.meaning + '.'); });
  }

  function renderQuestion() {
    var rd = R.round, q = E.current(rd), p = prog();
    R.q = q; R.resolved = false;
    var insEl, act, primary, fb = h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' }), foot;
    var top = topbar({ round: true, home: true, mid: dots(), help: function () { U.play('tap'); openHelp(q.kind); } }), dotsEl = top.querySelector('.dots');
    function setInstruction(stage) {
      var ins = ACT.instructionFor(q, stage), fresh = instruction(ins[0], ins[1]);
      if (insEl && insEl.parentNode) insEl.parentNode.replaceChild(fresh, insEl);
      insEl = fresh; U.refreshSpeakers();
    }
    function setFeedback(kind, text, extra) {
      while (fb.firstChild) fb.removeChild(fb.firstChild);
      fb.className = 'feedback' + (kind ? ' ' + kind : '');
      if (!kind) return;
      fb.appendChild(h('span', { class: 'fb-text' }, text));
      (extra || []).forEach(function (e) { fb.appendChild(e); });
      fb.classList.remove('bounce', 'wiggle'); void fb.offsetWidth; fb.classList.add(kind === 'wrong' ? 'wiggle' : 'bounce');
    }
    function nudge() { insEl.classList.remove('nudge'); void insEl.offsetWidth; insEl.classList.add('nudge'); }
    function setPrimary() {
      var last = rd.i >= rd.questions.length - 1, label = last ? 'Finish' : 'Next';
      // A fresh button each time: the Check button's own listener must not stay behind, or Next would fire twice.
      var fresh = btn(label, 'primary', advance, { id: 'primary' });
      if (primary && primary.parentNode) foot.replaceChild(fresh, primary); else foot.appendChild(fresh);
      primary = fresh;
      try { primary.focus(); } catch (e) { /* ignore */ }
    }
    function resolve() {
      R.resolved = true;
      var ds = dots(); dotsEl.parentNode.replaceChild(ds, dotsEl); dotsEl = ds;
      setPrimary();
    }
    function tellRight(first) {
      U.play(first ? 'star' : 'right');
      var more = q.kind === 'strength' ? [h('span', { class: 'fb-answer why' }, q.why)] : q.kind === 'ladder' ? [h('span', { class: 'fb-answer why' }, q.reason)] : [];
      setFeedback('right', CHEERS[Math.floor(U.rnd() * CHEERS.length)], q.kind === 'match' ? [] : (q.kind === 'ladder' ? [] : meaningLine(q.itemIds)).concat(more));
    }
    function check() {
      if (R.resolved) return;
      var ok, info = null, resp = act.response();
      if (q.kind === 'swap' || q.kind === 'scene' || q.kind === 'senses' || q.kind === 'strength') { if (resp == null) return nudge(); ok = E.checkTile(q, resp) === 'ok'; }
      else if (q.kind === 'rung') { info = E.checkRung(q, resp); if (info.status === 'incomplete') return nudge(); ok = info.status === 'ok'; }
      else if (q.kind === 'less') { info = E.checkLess(q, resp); if (info.status === 'incomplete') return nudge(); ok = info.status === 'ok'; }
      else { info = E.checkSeq(q, resp); if (info.status === 'incomplete') return nudge(); ok = info.status === 'ok'; }
      var out = E.attempt(q, ok, q.tiles ? resp : null), wrongMeaning = !ok && q.tiles && resp != null && q.tiles[resp] && q.tiles[resp].itemId && q.tiles[resp].itemId !== q.itemIds[0] ? ix.byId[q.tiles[resp].itemId] : null;
      if (out === 'ok') { act.showRight(); tellRight(!q.misses[q.itemIds[0]]); resolve(); }
      else if (out === 'nearly') {
        var hnt = E.hint(ix, q, resp);
        act.showWrong(info); U.play('wrong');
        if (hnt && hnt.type === 'prefix' && act.showHint) act.showHint(hnt);
        setFeedback('wrong', 'Nearly! Try again.', hnt && hnt.type === 'meaning' ? [h('span', { class: 'fb-answer hint' }, h('b', {}, 'Hint: '), (q.shows ? 'look for someone who is ' : 'it means ') + hnt.text + '.')] : hnt && hnt.type === 'note' ? [h('span', { class: 'fb-answer hint' }, h('b', {}, 'Hint: '), hnt.text)] : hnt && hnt.type === 'prefix' ? [h('span', { class: 'fb-answer hint' }, h('b', {}, 'Hint: '), 'the start is in place.')] : []);
        if (wrongMeaning) fb.appendChild(h('span', { class: 'fb-answer wrongmeans' }, h('b', {}, wrongMeaning.headword), ' means ', wrongMeaning.meaning + '.'));
        if (q.kind === 'swap') setInstruction(1);
      }
      else {
        act.showRight();
        var ans = q.kind === 'less' ? h('span', { class: 'fb-answer' }, q.sentences[q.keep].before + q.sentences[q.keep].phrase + q.sentences[q.keep].after) : q.kind === 'swap' ? h('span', { class: 'fb-answer' }, q.before + q.tiles[q.right].text + q.after) : (q.kind === 'scene' || q.kind === 'strength') ? h('span', { class: 'fb-answer' }, q.before + q.tiles[q.right].text + q.after) : q.kind === 'rung' ? h('span', { class: 'fb-answer' }, 'Top to bottom: ' + q.rows.map(function (r) { return r.label; }).join(', ') + '.') : q.kind === 'senses' ? h('span', { class: 'fb-answer' }, q.before + q.detail + q.after + ' It uses ' + q.tiles[q.right].text.toLowerCase() + '.') : h('span', { class: 'fb-answer' }, (q.kind === 'story' ? q.answer : q.chunks).join(q.kind === 'ladder' ? ' → ' : ' '));
        setFeedback('look', 'Look:', [ans].concat(meaningLine(q.itemIds), q.kind === 'strength' ? [h('span', { class: 'fb-answer why' }, q.why)] : q.kind === 'ladder' ? [h('span', { class: 'fb-answer why' }, q.reason)] : [])); resolve();
      }
    }
    function onMatch(res, ph) {
      if (res === 'ok') { U.play('right'); setFeedback('right', CHEERS[Math.floor(U.rnd() * CHEERS.length)]); }
      else if (res === 'nearly') { U.play('wrong'); setFeedback('wrong', 'Nearly! Try again.'); }
      else if (res === 'look') { setFeedback('look', 'Look:', meaningLine([ph])); }
      if (E.matchDone(q)) {
        if (!Object.keys(q.misses).length) { U.play('star'); setFeedback('right', 'Perfect!'); }
        resolve();
      }
    }
    act = ACT.mount(q, {
      ix: ix,
      onChange: function () { if (!R.resolved) setFeedback(null); },
      onStage: function (stg) { setInstruction(stg); },
      onNudge: nudge,
      onMatch: onMatch
    });
    var ins = ACT.instructionFor(q, 0); insEl = instruction(ins[0], ins[1]);
    primary = q.kind === 'match' ? null : btn('Check', 'primary check', check, { id: 'primary' });
    foot = h('div', { class: 'foot row' }, primary);
    D.app._act = act;
    show('round', top, [insEl, h('div', { class: 'task ' + q.kind }, act.el), fb, foot]);
    if (D.net.junior()) U.speak(qSpeech(q));
    R.helped = R.helped || {};
    if (!p.seen[q.kind] && !R.helped[q.kind] && !window.WW_NO_HOWTO) { R.helped[q.kind] = true; openHelp(q.kind, true); }
    var reset = function () { if (idleTimer || !R || !R.resolved) scheduleIdle(); };
    root.firstChild.addEventListener('pointerdown', reset); root.firstChild.addEventListener('keydown', reset); root.firstChild.addEventListener('click', reset);
    scheduleIdle();
  }

  /* ---------- Help: a short demo of the activity, opened by the ? button ---------- */
  var HELP = {
    swap: [['Tap the plain words.', 'plain'], ['Pick a better phrase.', 'tile'], ['Tap Check.', 'check']],
    match: [['Tap a phrase.', 'tile'], ['Tap its meaning.', 'tile2'], ['Match every pair.', 'pairs']],
    scene: [['Read the sentence.', 'blank'], ['Pick the phrase that fits.', 'tile'], ['Tap Check.', 'check']],
    build: [['Tap the first chunk.', 'chunk1'], ['Tap the rest in order.', 'chunks'], ['Tap Check.', 'check']],
    story: [['Read each sentence.', 'lines'], ['Tap them in order.', 'chunks'], ['Tap Check.', 'check']],
    less: [['Tap the extra phrases.', 'rowout'], ['Keep the best one.', 'rowkeep'], ['Tap Check.', 'check']],
    rung: [['Read each sentence.', 'lines'], ['Tap Tell, Idiom or Show.', 'labels'], ['Tap Check.', 'check']],
    senses: [['Read the sentence.', 'blank'], ['Tap the sense.', 'tile3'], ['Tap Check.', 'check']],
    ladder: [['Read the three phrases.', 'tile'], ['Tap mild first, strong last.', 'chunks'], ['Tap Check.', 'check']],
    strength: [['Read the moment.', 'blank'], ['Pick the right size.', 'tile'], ['Tap Check.', 'check']]
  };
  function mockFor(kind) {
    var t = function (txt, cls) { return h('span', { class: 'mt ' + (cls || '') }, txt); };
    switch (kind) {
      case 'plain': return h('span', { class: 'mock' }, 'Mei was ', t('happy', 'u'), '.');
      case 'labels': return h('span', { class: 'mock' }, t('Tell', 'on'), ' ', t('Idiom', ''), ' ', t('Show', ''));
      case 'tile3': return h('span', { class: 'mock' }, t('Sound', 'on'));
      case 'tile': return h('span', { class: 'mock' }, t('over the moon', 'on'));
      case 'tile2': return h('span', { class: 'mock' }, t('over the moon', 'on'), ' ', A.icon('match'), ' ', t('very glad', 'on'));
      case 'pairs': return h('span', { class: 'mock' }, t('✓ ✓ ✓ ✓', 'ok'));
      case 'blank': return h('span', { class: 'mock' }, 'Raj ', t('      ', 'blank'), ' today.');
      case 'chunk1': return h('span', { class: 'mock' }, t('She', 'on'), ' ', t('was glad', ''));
      case 'chunks': return h('span', { class: 'mock' }, t('She', 'on'), t('was glad', 'on'), t('today.', 'on'));
      case 'lines': return h('span', { class: 'mock' }, t('1', 'on'), t('2', 'on'), t('3', 'on'));
      case 'rowout': return h('span', { class: 'mock' }, t('as usual, was walking on air', 'out'));
      case 'rowkeep': return h('span', { class: 'mock' }, t('won the prize, was over the moon', 'on'));
      default: return h('span', { class: 'mock' }, t('Check', 'on'));
    }
  }
  /* While the help sheet is open, everything behind it is switched off for taps, Tab and screen readers. */
  function setInert(screen, on) {
    [].forEach.call(screen.children, function (el) {
      if (el.classList.contains('overlay')) return;
      if (on) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); } else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
    });
  }
  function openHelp(kind, auto) {
    var steps = HELP[kind], spoken = steps.map(function (x) { return x[0]; }).join(' ');
    var prev = document.activeElement, screen = root.firstChild;
    var close = function () { if (auto) { var pp = prog(); if (!pp.seen[kind]) { pp.seen[kind] = true; U.save(); } } setInert(screen, false); if (dlg.parentNode) dlg.parentNode.removeChild(dlg); U.stopSpeaking(); document.removeEventListener('keydown', onKey); if (R) scheduleIdle(); try { if (prev) prev.focus(); } catch (e) { /* ignore */ } };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    var list = h('ol', { class: 'demo' });
    steps.forEach(function (st, i) {
      list.appendChild(h('li', { class: 'step s' + i }, h('span', { class: 'hand', 'aria-hidden': 'true' }, A.icon('tap')), h('span', { class: 'cap' }, st[0]), h('span', { class: 'mockwrap', 'aria-hidden': 'true' }, mockFor(st[1]))));
    });
    var dlg = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How to play' },
      h('div', { class: 'sheet' },
        h('div', { class: 'sheet-head' }, A.mascot('point'), h('h2', { class: 'wise-title' }, 'How to play'), speakBtn(spoken)),
        list,
        h('div', { class: 'foot' }, btn('Got it', 'primary', close, { id: 'help-close' }))));
    document.addEventListener('keydown', onKey);
    screen.appendChild(dlg); setInert(screen, true); U.refreshSpeakers(); stopIdle();
    try { dlg.querySelector('#help-close').focus(); } catch (e) { /* ignore */ }
    D.app._closeHelp = close;
    if (auto && D.net.junior()) U.speak(spoken);
  }

  /* ---------- The glow: after a pause with no taps, the thing to tap pulses ---------- */
  var idleTimer = null;
  function stopIdle() { clearTimeout(idleTimer); idleTimer = null; var g = document.querySelectorAll ? document.querySelectorAll('.glow') : []; for (var i = 0; i < g.length; i++) g[i].classList.remove('glow'); }
  function scheduleIdle() {
    stopIdle();
    if (!R || !R.q || R.resolved) return;
    idleTimer = setTimeout(function () {
      if (!R || !R.q || R.resolved || document.querySelector('.overlay')) return;
      var q = R.q, resp = D.app._act && D.app._act.response ? D.app._act.response() : null;
      var ready = q.kind === 'match' ? false : q.kind === 'rung' ? resp.every(function (x) { return x != null; }) : q.kind === 'swap' || q.kind === 'scene' || q.kind === 'senses' || q.kind === 'strength' ? resp != null : q.kind === 'less' ? resp.length >= 2 : resp.length >= (q.kind === 'story' ? q.answer : q.chunks).length;
      var sel = ready ? '#primary' : q.kind === 'swap' ? (document.querySelector('.tiles').hidden ? '.plain' : '.tile.phrase:not(:disabled)')   : q.kind === 'scene' || q.kind === 'senses' || q.kind === 'strength' ? '.tile.phrase:not(:disabled)' : q.kind === 'rung' ? '.rungrow .tile.lab:not(:disabled)'
        : q.kind === 'match' ? '.col.phrases .tile:not(:disabled)' : q.kind === 'less' ? '.less .tile:not(:disabled)' : '.tray .tile:not(:disabled)';
      var els = document.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) els[i].classList.add('glow');
    }, window.WW_IDLE_MS || 8000);
  }

  function advance() {
    var next = E.finish(R.round);
    if (!next) endRound(); else renderQuestion();
  }

  /* ---------- Round end ---------- */
  function endRound() {
    var p = prog(), round = R.round, mode = R.mode, level = R.level;
    var hadBadge = D.net.junior() && E.wordsComplete(p), petBefore = E.companion(p);
    var out = E.applyRound(p, round), nextLevel = mode === 'level' ? E.nextInZone(level) : 0, unlockedNext = !!nextLevel && p.levels[level].stars >= 1;
    U.save();
    if (D.net.signedIn()) {
      var results = [];
      round.results.forEach(function (r) { r.ids.forEach(function (id) { results.push({ id: id, level: ix.byId[id].level, first: !!r.first[id], revealed: r.revealed.indexOf(id) >= 0, kind: r.kind, chosen: (r.chosen && r.chosen[id]) || undefined }); }); });
      D.net.recordRound({ mode: mode, level: level, stars: out.stars, results: results });
    }
    R = null;
    var newBadge = D.net.junior() && !hadBadge && E.wordsComplete(p);
    if (newBadge) E.setActiveZones(E.juniorZones(p));
    var idea = mode === 'practise' || mode === 'level' ? E.writeIdea(ix, round, out) : null, petAfter = E.companion(p), petNews = [];
    var bridge = idea ? (function () { var it = ix.byId[idea]; return h('div', { class: 'bridge', role: 'note' }, h('h2', { class: 'wise-title' }, 'Take it to your book'),
      h('div', { class: 'instruction' }, speakBtn('Take it to your book. ' + it.headword + '. ' + plainModel(it)), h('div', {}, h('p', { class: 'itext' }, h('b', {}, it.headword)), h('p', { class: 'itext bridge-model' }, modelSentence(it))))); })() : null;
    if (petAfter.stage > petBefore.stage) petNews.push('Your book friend is now a ' + petAfter.stageName + '!');
    petAfter.acc.forEach(function (a, i) { if (a.unlocked && !petBefore.acc[i].unlocked) petNews.push('New: ' + a.name + '!'); });
    U.play('star'); if (out.newCards.length) setTimeout(function () { U.play('card'); }, 500);
    var chips = h('div', { class: 'chips', role: 'list', 'aria-label': 'New cards' });
    out.newCards.forEach(function (id) { chips.appendChild(h('span', { class: 'chip-card', role: 'listitem' }, ix.byId[id].headword)); });
    show('end', topbar({ home: true }), [
      h('h1', { class: 'title' }, mode === 'level' ? 'Round done!' : 'Well done!'),
      h('div', { class: 'mascot-wrap small', 'aria-hidden': 'true' }, A.mascot('cheer')),
      mode === 'level' ? h('div', { class: 'big-stars' }, stars(out.stars, false)) : null,
      out.newCards.length ? h('div', { class: 'newcards' }, h('p', { class: 'msg' }, out.newCards.length === 1 ? '1 new card!' : out.newCards.length + ' new cards!'), chips) : h('p', { class: 'msg' }, 'No new cards.'),
      out.newSecure.length ? h('p', { class: 'msg secure-msg' }, out.newSecure.length === 1 ? '1 phrase is Secure!' : out.newSecure.length + ' phrases are Secure!') : null,
      bridge,
      out.wisely ? h('div', { class: 'wisely', role: 'note' }, h('h2', { class: 'wise-title' }, 'Use it wisely'), h('div', { class: 'instruction' }, speakBtn(WISELY), h('p', { class: 'itext' }, WISELY))) : null,
      unlockedNext && out.stars >= 1 && !(p.levels[nextLevel]) ? h('p', { class: 'msg unlock' }, 'New level!') : null,
      petNews.length ? h('div', { class: 'petnews', role: 'note' }, h('div', { class: 'pet-wrap small', 'aria-hidden': 'true' }, petPicture(true)), h('div', { class: 'instruction' }, speakBtn(petNews.join(' ')), h('div', {}, petNews.map(function (t) { return h('p', { class: 'itext' }, t); })))) : null,
      newBadge ? h('div', { class: 'trail', role: 'note' }, h('div', { class: 'rosette-big', 'aria-hidden': 'true' }, A.rosette()), h('h2', { class: 'wise-title' }, E.BADGE_NAME + '!'), h('div', { class: 'instruction' }, speakBtn(TRAIL), h('p', { class: 'itext' }, TRAIL))) : null,
      instruction('Tap Home.', 'tap'),
      h('div', { class: 'foot row' }, btn('Home', 'primary', goHome), btn('Phrase Book', 'secondary', book))
    ]);
  }

  /* ---------- Phrase Book ---------- */
  function cardView(id, back) {
    var it = ix.byId[id], speech = it.headword + '. ' + (showsItem(it) ? 'Shows someone who is ' : '') + it.meaning + '. ' + plainModel(it);
    show('cardview', topbar({ home: true }), [
      h('div', { class: 'big-card' },
        h('span', { class: 'big-face', 'aria-hidden': 'true' }, A.face(it.group)),
        h('h1', { class: 'phrase' }, it.headword),
        it.register === 'chatty' ? h('span', { class: 'chatty-tag' }, 'Chatty') : null,
        E.isSecure(prog(), id) ? h('span', { class: 'secure-tag' }, 'Secure') : null,
        (prog().used || {})[id] ? h('span', { class: 'used-tag' }, 'Used in your writing') : null,
        showsItem(it) ? h('p', { class: 'means' }, h('b', {}, 'Shows: '), 'someone who is ' + it.meaning) : h('p', { class: 'means' }, h('b', {}, 'Means: '), it.meaning),
        h('p', { class: 'model' }, modelSentence(it)),
        showsItem(it) ? ladder(it) : null,
        h('div', { class: 'speak-row' }, speakBtn(speech), h('span', { class: 'speak-label' }, 'Read aloud'))),
      h('div', { class: 'foot' }, btn('Back', 'primary', back || book))
    ]);
  }
  /* ---------- My book friend: stage, colour and accessories ---------- */
  function companionScreen(back) {
    var p = prog(), c = E.companion(p);
    var save = function () { U.save(); if (D.net.signedIn()) D.net.syncProgress(); companionScreen(back); };
    var status = c.next ? c.next.need + (c.next.need === 1 ? ' more card' : ' more cards') + ' to grow into a ' + c.next.name + '.' : 'Fully grown!';
    var speech = 'My book friend. A ' + c.stageName + '. ' + status;
    var swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, E.PET_COLOURS.map(function (name, i) {
      return h('button', { type: 'button', class: 'swatch sw' + i + (c.colour === i ? ' on' : ''), 'aria-label': name, 'aria-pressed': c.colour === i ? 'true' : 'false', onclick: function () { U.play('tap'); E.setPet(p, { c: i }); save(); } });
    }));
    var wardrobe = h('div', { class: 'wardrobe', role: 'group', 'aria-label': 'Accessories' }, c.acc.map(function (a) {
      var worn = c.worn === a.id;
      return h('button', {
        type: 'button', class: 'btn acc' + (worn ? ' on' : '') + (a.unlocked ? '' : ' locked'), 'data-acc': a.id, 'aria-pressed': a.unlocked ? (worn ? 'true' : 'false') : null, 'aria-disabled': a.unlocked ? null : 'true',
        'aria-label': a.unlocked ? a.name + (worn ? ', on' : '') : a.name + ', locked. ' + a.need + ' more ' + a.zoneName + ' cards.',
        onclick: function () { if (!a.unlocked) { U.play('tap'); return; } U.play('tap'); E.setPet(p, { w: worn ? '' : a.id }); save(); }
      }, a.unlocked ? A.accessoryIcon(a.id, a.gold) : A.icon('lock'), h('span', { class: 'acc-name' }, a.name), a.unlocked ? null : h('span', { class: 'acc-need' }, a.need + ' more ' + a.zoneName));
    }));
    show('pet', topbar({ home: true, homeTo: back }), [
      h('h1', { class: 'title' }, 'My book friend'),
      h('div', { class: 'pet-wrap big', 'aria-hidden': 'true' }, petPicture(true)),
      h('div', { class: 'instruction' }, speakBtn(speech), h('div', {}, h('p', { class: 'itext pet-stage' }, c.stageName), h('p', { class: 'itext' }, c.cards + ' cards. ' + status))),
      swatches, wardrobe,
      h('div', { class: 'foot' }, btn('Home', 'primary', back || goHome))
    ]);
  }
  /* Tell, idiom, show: the same moment three ways, on the card of a Show phrase. */
  function ladder(it) {
    var m = /^([\s\S]*?)\{\{(.+?)\}\}([\s\S]*)$/.exec(it.swap.sentence), rows = [['Tell', m[2]]];
    if (it.idm && !E.zoneOf(it.level).junior) rows.push(['Idiom', E.resolveUse(it.idm, it.g)]);
    rows.push(['Show', E.tileText(it)]);
    return h('div', { class: 'ladder' }, rows.map(function (r) { return h('p', { class: 'rung' }, h('b', {}, r[0] + ': '), r[1]); }));
  }
  var bookFilter = 'all';
  var BOOK_FILTERS = [['all', 'All'], ['secure', 'Secure'], ['due', 'Review'], ['new', 'Not met']];
  function book() {
    var p = prog(), have = 0, today = E.todayNum(), wrap = h('div', { class: 'book' });
    var pass = function (it) {
      var got = !!p.cards[it.id];
      return bookFilter === 'all' || (bookFilter === 'secure' && E.isSecure(p, it.id)) || (bookFilter === 'due' && got && E.isDue(p, it.id, today)) || (bookFilter === 'new' && !got);
    };
    DATA.groups.forEach(function (g, gi) {
      var zn = E.zoneOf(gi + 1), shown = ix.byLevel[gi + 1].filter(pass);
      ix.byLevel[gi + 1].forEach(function (it) { if (p.cards[it.id]) have++; });
      if (!shown.length) return;
      if (E.visibleZones().length > 1 && zn.first === gi + 1) wrap.appendChild(h('h2', { class: 'zone-title' }, zn.name));
      var grid = h('div', { class: 'cards' });
      shown.forEach(function (it) {
        var got = !!p.cards[it.id], sec = E.isSecure(p, it.id), used = !!(p.used && p.used[it.id]);
        grid.appendChild(got
          ? h('button', { type: 'button', class: 'pcard got' + (it.register === 'chatty' ? ' chatty' : '') + (sec ? ' secure' : '') + (used ? ' used' : ''), 'data-id': it.id, onclick: function () { U.play('tap'); cardView(it.id, book); } }, it.headword)
          : h('button', { type: 'button', class: 'pcard locked', 'data-id': it.id, 'aria-label': 'Locked card', 'aria-disabled': 'true' }, '?'));
      });
      wrap.appendChild(h('section', { class: 'book-group', 'aria-label': A.FACE_NAMES[g] }, h('h2', { class: 'group-title' }, h('span', { class: 'mini-face', 'aria-hidden': 'true' }, A.face(g)), A.FACE_NAMES[g]), grid));
    });
    if (!wrap.firstChild) wrap.appendChild(h('p', { class: 'msg' }, bookFilter === 'due' ? 'Nothing to review. Well done!' : bookFilter === 'secure' ? 'No Secure phrases yet.' : 'Nothing here.'));
    var filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Show' }, BOOK_FILTERS.map(function (f) {
      var on = bookFilter === f[0];
      return h('button', { type: 'button', class: 'btn filter' + (on ? ' on' : ''), 'data-filter': f[0], 'aria-pressed': on ? 'true' : 'false', onclick: function () { U.play('tap'); bookFilter = f[0]; book(); } }, f[1]);
    }));
    show('book', topbar({ home: true }), [
      instruction('Tap a card.', 'tap'),
      h('p', { class: 'tally' }, have + ' of ' + DATA.items.length), filters, wrap,
      h('div', { class: 'foot' }, btn('Home', 'primary', goHome))
    ]);
  }

  /* ---------- About ---------- */
  function holdButton() {
    var fill = h('span', { class: 'fill' }), b = h('button', { type: 'button', class: 'btn secondary hold', 'aria-describedby': 'hold-note' }, fill, h('span', { class: 'lab' }, 'Hold to reset'));
    function stop() { clearTimeout(holdTimer); holdTimer = null; b.classList.remove('holding'); }
    function start() { if (holdTimer) return; b.classList.add('holding'); holdTimer = setTimeout(function () { stop(); U.reset(); U.applyCalm(); welcome(); }, HOLD_MS); }
    b.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (e) { b.addEventListener(e, stop); });
    b.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(); } });
    b.addEventListener('keyup', function (e) { if (e.key === 'Enter' || e.key === ' ') stop(); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    return b;
  }
  function about(back) {
    show('about', topbar({ home: true, homeTo: back, motion: true }), [
      h('h1', { class: 'title' }, 'About'),
      instruction('Read about Wow Words.', null),
      h('p', { class: 'msg' }, 'Pick better phrases for your writing.'),
      h('p', { class: 'note' }, 'Swap words, match meanings and build sentences. Win a card for each phrase you get right first time.'),
      h('p', { class: 'note' }, 'Chatty phrases are for speech. Use one good phrase, only where it fits.'),
      h('p', { class: 'note ver' }, 'Version ' + VERSION),
      h('div', { class: 'foot' }, btn('Home', 'primary', back || goHome), h('a', { class: 'btn secondary', href: 'teacher.html' }, 'For teachers'),
        D.net.signedIn() ? null : holdButton(), D.net.signedIn() ? null : h('p', { id: 'hold-note', class: 'note' }, 'Grown-ups: hold for 3 seconds to start again.'))
    ]);
  }

  /* Junior mode (a class setting): Words zone only, every sentence read aloud, bigger buttons. */
  var TRAIL = 'You finished every Words level. Feelings, Idioms and Show It are open now.';
  function applyJunior() {
    var j = D.net.junior();
    E.setActiveZones(j ? E.juniorZones(prog()) : null);
    zoneId = null;
    if (document.body) document.body.classList.toggle('junior', j);
  }
  function qSpeech(q) {
    if (q.kind === 'swap') return q.before + q.plain + q.after;
    if (q.kind === 'scene') return q.before + 'blank' + q.after;
    if (q.kind === 'story') return 'Put the story in order.';
    if (q.kind === 'strength') return q.before + 'blank' + q.after + ' Which phrase is the right size?';
    if (q.kind === 'ladder') return 'Tap the phrases from mild to strong.';
    if (q.kind === 'build') return 'Put the pieces in order to make a sentence.';
    if (q.kind === 'match') return 'Match each word to its meaning.';
    if (q.kind === 'rung') return q.labels.length === 3 ? 'Is each sentence a tell, an idiom or a show?' : 'Is each sentence a tell or a show?';
    if (q.kind === 'senses') return q.before + q.detail + q.after + ' Which sense is it?';
    return '';
  }
  function start() {
    root = document.getElementById('app');
    U.applyCalm();
    applyJunior();
    // In Junior mode a tap on any word tile also reads it aloud.
    document.addEventListener('click', function (e) {
      if (!D.net.junior()) return;
      var t = e.target && e.target.closest ? e.target.closest('.tile') : null;
      if (t && t.textContent) U.speak(t.textContent);
    }, true);
    welcome();
    // A class code QR opens the game as /?c=CODE: look the class up and go straight to the names.
    var m = /[?&]c=([A-Za-z0-9]{4,12})(?:&|$)/.exec(window.location.search || '');
    if (m) {
      var code = m[1].toUpperCase();
      try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* ignore */ }
      D.net.lookup(code).then(function (r) { D.net.saveClass({ code: code, name: r.className, junior: !!r.junior }); applyJunior(); namesScreen(r); }, function (err) { codeScreen(D.net.say(err, 'Code not found.')); });
    }
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is optional */ });
    }
  }
  D.app = {
    start: start, version: VERSION, applyJunior: applyJunior,
    current: function () { return R && R.q ? { q: R.q, round: R.round, resolved: R.resolved } : null; },
    round: function () { return R; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
