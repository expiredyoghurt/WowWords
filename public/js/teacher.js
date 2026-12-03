/* Teacher console. Sign in, classes, paste names, class code card, one progress table per class.
   The admin also makes teacher accounts. Everything from the server is shown as text, never as markup. */
(function () {
  'use strict';
  var root = document.getElementById('app');
  var S = { token: null, me: null };
  try { S.token = sessionStorage.getItem('ww.teacher'); } catch (e) { /* ignore */ }

  function h(tag, attrs) {
    var el = document.createElement(tag), kids = [].slice.call(arguments, 2);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    (function add(list) { list.forEach(function (c) { if (c == null || c === false) return; if (Array.isArray(c)) add(c); else el.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }); })(kids);
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function btn(label, cls, fn, attrs) { return h('button', Object.assign({ type: 'button', class: cls || '', onclick: fn }, attrs || {}), label); }

  /* ---------- server ---------- */
  function api(method, path, body) {
    return fetch('/api/t' + path, { method: method, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + S.token }, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (res.status === 401) { signOut('Please sign in again.'); return Promise.reject({ handled: true }); }
          if (!res.ok) return Promise.reject({ message: (data && data.error) || 'Something went wrong.' });
          return data;
        });
      }, function () { return Promise.reject({ message: 'Could not reach the server. Check the connection.' }); });
  }
  function fail(e) { if (e && e.handled) return; flash('bad', (e && e.message) || 'Something went wrong.'); }
  function signOut(message) {
    S.token = null; S.me = null;
    try { sessionStorage.removeItem('ww.teacher'); } catch (e) { /* ignore */ }
    loginView(message);
  }

  /* ---------- page frame ---------- */
  var flashEl = null;
  function flash(kind, text) {
    if (!flashEl) return;
    clear(flashEl);
    if (text) flashEl.appendChild(h('div', { class: 'msg ' + kind }, text));
  }
  function frame(title, kids, nav) {
    flashEl = h('div', { id: 'flash', role: 'status', 'aria-live': 'polite' });
    clear(root);
    var top = h('header', { class: 'top' },
      h('div', { class: 'brand' }, h('span', { class: 'mark', 'aria-hidden': 'true' }, '“'), 'Wow Words', h('span', { class: 'mark', 'aria-hidden': 'true' }, '”'), ' Teachers'),
      S.me ? h('nav', { class: 'nav', 'aria-label': 'Main' },
        btn('Classes', '', classesView), S.me.admin ? btn('Teachers', '', function () { teachersView(); }) : null,
        btn('Password', '', passwordView), btn('Sign out', '', function () { signOut(); })) : null);
    root.appendChild(top);
    root.appendChild(h('main', { id: 'main' }, flashEl, kids));
    document.title = title + ' - Wow Words';
    window.scrollTo && window.scrollTo(0, 0);
  }
  var field = function (id, label, attrs) {
    return h('div', { class: 'grow' }, h('label', { for: id }, label), h('input', Object.assign({ id: id, type: 'text', autocomplete: 'off' }, attrs || {})));
  };

  /* ---------- sign in ---------- */
  function loginView(message) {
    S.me = null;
    var user = h('input', { id: 'user', type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' });
    var pass = h('input', { id: 'pass', type: 'password', autocomplete: 'current-password' });
    var form = h('form', { class: 'card', onsubmit: function (e) {
      e.preventDefault();
      flash('info', 'Signing in...');
      fetch('/api/teacher/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: user.value, password: pass.value }) })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (r) {
          if (!r.ok) { flash('bad', (r.d && r.d.error) || 'Could not sign in.'); return; }
          S.token = r.d.token; S.me = { admin: !!r.d.admin, name: r.d.name };
          try { sessionStorage.setItem('ww.teacher', S.token); } catch (e) { /* ignore */ }
          classesView();
        }, function () { flash('bad', 'Could not reach the server. Check the connection.'); });
    } },
      h('h1', {}, 'Teacher sign in'),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', { for: 'user' }, 'Username'), user), h('div', { class: 'grow' }, h('label', { for: 'pass' }, 'Password'), pass),
        h('button', { type: 'submit', class: 'primary' }, 'Sign in')));
    frame('Sign in', form);
    if (message) flash('info', message);
    user.focus();
  }

  /* ---------- classes ---------- */
  function classesView() {
    api('GET', '/classes').then(function (r) {
      var name = h('input', { id: 'newclass', type: 'text', maxlength: '60', autocomplete: 'off' });
      var cards = r.classes.map(function (c) {
        return h('article', { class: 'class-card' + (c.archived ? ' archived' : '') },
          h('h2', {}, c.name, ' ', c.junior ? h('span', { class: 'badge' }, 'Junior') : null, ' ', c.archived ? h('span', { class: 'badge' }, 'Archived') : null),
          h('div', { class: 'code', 'aria-label': 'Class code ' + c.code.split('').join(' ') }, c.code),
          h('p', { class: 'muted' }, c.pupils + (c.pupils === 1 ? ' pupil' : ' pupils')),
          h('div', { class: 'row' }, btn('Open', 'primary', function () { classView(c.id); }, { 'aria-label': 'Open ' + c.name })));
      });
      var ovBox = h('div', {});
      var loadOverview = function () {
        if (!S.me.admin) return;
        api('GET', '/overview').then(function (o) {
          clear(ovBox);
          ovBox.appendChild(h('section', { class: 'card', 'aria-labelledby': 'h-ov' }, h('h2', { id: 'h-ov' }, 'Overview'),
            h('div', { class: 'strip' },
              h('div', { class: 'stat' }, h('b', {}, String(o.classes)), h('span', {}, 'live classes')),
              h('div', { class: 'stat' }, h('b', {}, String(o.pupils)), h('span', {}, 'pupils')),
              h('div', { class: 'stat' }, h('b', {}, String(o.activeThisWeek)), h('span', {}, 'played this week')),
              h('div', { class: 'stat' }, h('b', {}, String(o.roundsThisWeek)), h('span', {}, 'rounds this week'))),
            h('h3', {}, 'Retention'),
            h('p', { class: 'small' }, o.retentionDays ? 'A class that has been archived for more than ' + o.retentionDays + ' days is deleted for good, with every pupil record in it. This runs once a week. Change the number with the RETENTION_DAYS setting; 0 switches it off.' : 'Automatic deletion is switched off (RETENTION_DAYS is 0). Archived classes stay until someone deletes them.'),
            o.archived.length ? h('ul', { class: 'names' }, o.archived.map(function (c) { return h('li', {}, h('span', {}, h('strong', {}, c.name), ' ', c.pupils + (c.pupils === 1 ? ' pupil' : ' pupils'), h('span', { class: 'small muted' }, c.purgeAt ? ' deleted after ' + new Date(c.purgeAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ' kept')), btn('Open', 'link', function () { classView(c.id); }, { 'aria-label': 'Open ' + c.name })); })) : h('p', { class: 'muted small' }, 'No archived classes.'),
            o.archived.length && o.retentionDays ? btn('Run clean-up now', '', function () { if (!window.confirm('Delete every archived class that is past the retention period now? This cannot be undone.')) return; api('POST', '/retention/run').then(function (r) { flash('ok', r.removed.length ? 'Deleted: ' + r.removed.join(', ') + '.' : 'Nothing was old enough yet.'); loadOverview(); }, fail); }) : null));
        }, function () { /* the overview is optional */ });
      };
      loadOverview();
      frame('Classes', [
        h('h1', {}, 'Your classes'),
        ovBox,
        h('form', { class: 'card', onsubmit: function (e) {
          e.preventDefault();
          if (!name.value.trim()) { flash('bad', 'Give the class a name.'); return; }
          api('POST', '/classes', { name: name.value }).then(function (d) { classView(d.class.id, 'ok', 'Class made. Now add the pupils’ names.'); }, fail);
        } }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', { for: 'newclass' }, 'New class name'), name), h('button', { type: 'submit', class: 'primary' }, 'Create class'))),
        r.classes.length ? h('section', { class: 'classes', 'aria-label': 'Classes' }, cards) : h('p', { class: 'muted' }, 'No classes yet. Make one above.')
      ]);
    }, fail);
  }

  var DAY = 86400000;
  function ago(ts) {
    if (!ts) return 'Never';
    var d0 = new Date(); d0.setHours(0, 0, 0, 0);
    var d1 = new Date(ts); d1.setHours(0, 0, 0, 0);
    var days = Math.round((d0 - d1) / DAY);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + ' days ago';
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  function stars(n) {
    if (!n) return h('span', { class: 'stars none', 'aria-label': 'Not played' }, '–');
    return h('span', { class: 'stars', 'aria-label': n + (n === 1 ? ' star' : ' stars') }, '★'.repeat(n) + '☆'.repeat(3 - n));
  }

  function classView(id, kind, text) {
    var today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
    Promise.all([api('GET', '/classes'), api('GET', '/classes/' + id + '/table?day=' + today), api('GET', '/classes/' + id + '/writing')]).then(function (res) {
      var cls = res[0].classes.filter(function (c) { return c.id === id; })[0], table = res[1], spots = res[2].spots || [];
      if (!cls) { classesView(); return; }
      var reload = function (k, t) { classView(id, k, t); };

      var head = h('section', { class: 'card' },
        h('h1', {}, cls.name, ' ', cls.archived ? h('span', { class: 'badge' }, 'Archived') : null),
        h('p', { class: 'muted' }, 'Class code'),
        h('div', { class: 'code', style: 'font-size:40px', 'aria-label': 'Class code ' + cls.code.split('').join(' ') }, cls.code),
        h('div', { class: 'row', style: 'margin-top:12px' },
          btn('Class code card', 'primary', function () { cardView(cls); }),
          btn('New code', '', function () {
            if (!window.confirm('Make a new class code? The old code stops working on every tablet, and signed-in children are signed out.')) return;
            api('POST', '/classes/' + id + '/regen', { signOut: true }).then(function () { reload('ok', 'New code made. Give out the new class code card.'); }, fail);
          }),
          btn('Rename', '', function () {
            var n = window.prompt('Class name', cls.name);
            if (n && n.trim()) api('PATCH', '/classes/' + id, { name: n }).then(function () { reload('ok', 'Renamed.'); }, fail);
          }),
          btn(cls.junior ? 'Junior mode: on' : 'Junior mode: off', cls.junior ? 'primary' : '', function () {
            var msg = cls.junior ? 'Switch Junior mode off? Pupils see Feelings, Idioms, Words and Show It again. Their progress is kept.' : 'Switch Junior mode on for P2/P3? Pupils start with the Words and Show Me zones (Feelings, Idioms and Show It unlock for each pupil who finishes all six Words levels), with every sentence read aloud and bigger buttons. Tablets pick the change up the next time the class code or names screen loads.';
            if (!window.confirm(msg)) return;
            api('PATCH', '/classes/' + id, { junior: !cls.junior }).then(function () { reload('ok', cls.junior ? 'Junior mode is off.' : 'Junior mode is on.'); }, fail);
          }),
          btn(cls.archived ? 'Restore' : 'Archive', '', function () {
            api('PATCH', '/classes/' + id, { archived: !cls.archived }).then(function () { reload('ok', cls.archived ? 'Class restored.' : 'Class archived. Its code no longer works.'); }, fail);
          }),
          cls.owned ? btn('Delete class', 'danger', function () {
            if (!window.confirm('Delete ' + cls.name + ' and every pupil’s record in it? This cannot be undone.')) return;
            api('DELETE', '/classes/' + id).then(function () { classesView(); }, fail);
          }) : null));

      var names = {};
      ((window.WW_DATA && window.WW_DATA.items) || []).forEach(function (it) { names[it.id] = it.headword; });
      var nm = function (id) { return names[id] || id; };
      var LV = Object.keys(table.levels).map(Number).sort(function (a, b) { return a - b; });
      var ZONES = [['Feelings', 1, 8], ['Idioms', 9, 16], ['Words', 17, 22], ['Show It', 23, 28], ['Show Me', 29, 31]];
      var zoneOf = function (l) { return ZONES.filter(function (z) { return l >= z[1] && l <= z[2]; })[0]; };
      var zoneName = function (l) { return zoneOf(l)[0]; }, zlev = function (l) { return l - zoneOf(l)[1] + 1; };
      var groupHeads = ZONES.map(function (z) { return [z[0], LV.filter(function (l) { return l >= z[1] && l <= z[2]; }).length]; }).filter(function (g) { return g[1]; });
      var levelHeads = LV.map(function (l) { return h('th', { scope: 'col' }, 'L' + zlev(l) + ' ', h('span', { class: 'small' }, table.levels[l])); });
      /* One line on why a pupil may need a look. Plain words, no score. */
      var flag = function (r) {
        var idle = r.lastPlayed ? Math.floor((Date.now() - r.lastPlayed) / DAY) : null;
        if (!r.rounds) return 'Not started';
        if (idle !== null && idle >= 7) return 'Not played for ' + idle + ' days';
        var stuck = r.topMisses.filter(function (m) { return m.misses >= 3; }).length;
        if (stuck >= 2) return 'Missing the same phrases';
        return '';
      };
      var played = table.rows.filter(function (r) { return r.weekRounds > 0; }).length;
      var strip = h('section', { class: 'card strip', 'aria-label': 'This week' },
        h('div', { class: 'stat' }, h('b', {}, String(table.weekRounds || 0)), h('span', {}, 'rounds this week')),
        h('div', { class: 'stat' }, h('b', {}, played + ' of ' + table.rows.length), h('span', {}, 'pupils played')),
        h('div', { class: 'stat' }, h('b', {}, String(table.rows.reduce(function (n, r) { return n + r.due; }, 0))), h('span', {}, 'phrases due for review')));
      var order = table.rows.slice().sort(function (x, y) { return (flag(y) ? 1 : 0) - (flag(x) ? 1 : 0) || (x.name < y.name ? -1 : 1); });
      var body = order.map(function (r) {
        var f = flag(r);
        return h('tr', {},
          h('th', { scope: 'row' }, r.name, r.ahead ? h('span', { class: 'small', title: 'Trailblazer badge: finished every Words level' }, ' \u2605 Trailblazer') : null),
          h('td', {}, f ? h('span', { class: 'look' }, f) : h('span', { class: 'muted' }, '–')),
          h('td', {}, ago(r.lastPlayed)), h('td', {}, String(r.weekRounds)), h('td', {}, String(r.met)), h('td', {}, String(r.secure)), h('td', {}, String(r.due)), h('td', {}, String(r.inWriting)),
          h('td', {}, r.topMisses.length ? r.topMisses.map(function (m, i) { return h('span', {}, i ? ', ' : '', h('strong', {}, nm(m.id)), h('span', { class: 'small muted' }, ' ×' + m.misses)); }) : h('span', { class: 'muted' }, '–')),
          LV.map(function (l) { return h('td', {}, stars(r.levels[l])); }));
      });
      var csvBtn = btn('Download CSV', '', function () {
        var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
        var lines = [['Pupil', 'Last played', 'Rounds this week', 'Phrases met', 'Secure', 'Due for review', 'Seen in writing', 'Most missed'].concat(LV.map(function (l) { return zoneName(l) + ' L' + zlev(l) + ' stars'; })).map(q).join(',')];
        table.rows.forEach(function (r) { lines.push([r.name, r.lastPlayed ? new Date(r.lastPlayed).toISOString().slice(0, 10) : '', r.weekRounds, r.met, r.secure, r.due, r.inWriting, r.topMisses.map(function (m) { return nm(m.id) + ' x' + m.misses; }).join('; ')].concat(LV.map(function (l) { return r.levels[l] || 0; })).map(q).join(',')); });
        var a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv' })), download: cls.name.replace(/[^A-Za-z0-9]+/g, '-') + '-wow-words.csv' });
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      });
      var progress = h('section', { class: 'card', 'aria-labelledby': 'h-progress' },
        h('div', { class: 'row center' }, h('h2', { id: 'h-progress', style: 'margin:0;flex:1' }, 'Progress'), table.rows.length ? csvBtn : null),
        table.rows.length ? [
          h('div', { class: 'tablewrap', tabindex: '0', role: 'region', 'aria-label': 'Progress table, scrolls sideways' },
            h('table', {}, h('caption', { class: 'small muted', style: 'text-align:left;padding:8px 12px' }, 'Pupils who may need a look come first. Met = phrases won as cards. Secure = right first time on two days in two different activities. Due = ready to be asked again. Stars are the best round at each level.'),
              h('thead', {},
                h('tr', {}, h('th', { scope: 'col', rowspan: 2 }, 'Pupil'), h('th', { scope: 'col', rowspan: 2 }, 'Needs a look'), h('th', { scope: 'col', rowspan: 2 }, 'Last played'), h('th', { scope: 'col', rowspan: 2 }, 'Rounds this week'), h('th', { scope: 'col', rowspan: 2 }, 'Met'), h('th', { scope: 'col', rowspan: 2 }, 'Secure'), h('th', { scope: 'col', rowspan: 2 }, 'Due'), h('th', { scope: 'col', rowspan: 2 }, 'In writing'), h('th', { scope: 'col', rowspan: 2 }, 'Most missed phrases'), groupHeads.map(function (g) { return h('th', { scope: 'colgroup', colspan: g[1] }, g[0]); })),
                h('tr', {}, levelHeads)),
              h('tbody', {}, body)))
        ] : h('p', { class: 'muted' }, 'No pupils yet. Paste their names below.'));

      /* Heat map: every phrase, shaded by the share of answers that were missed first time. Counts are always printed, never colour alone.
         A phrase with fewer than five answers is grey: too few to say anything. */
      var MIN = 5, heatBy = {}, hz = 'all';
      table.heat.forEach(function (c) { heatBy[c.id] = c; });
      var itemBy = {}; ((window.WW_DATA && window.WW_DATA.items) || []).forEach(function (it) { itemBy[it.id] = it; });
      var shade = function (c) { if (!c || c.attempts < MIN) return 'h0'; var r = c.misses / c.attempts; return r >= 0.5 ? 'h4' : r >= 0.35 ? 'h3' : r >= 0.2 ? 'h2' : 'h1'; };
      var KIND_NAMES = { swap: 'Swap it', match: 'Match', scene: 'Fits the scene', build: 'Build it', story: 'Story order', less: 'Less is more', rung: 'Tell, idiom or show', senses: 'Which sense', ladder: 'Mild to strong', strength: 'Better or too much' };
      var heatBox = h('div', {});
      var paintHeat = function () {
        clear(heatBox);
        var shown = LV.filter(function (l) { return hz === 'all' || (zoneOf(l)[0] === hz); });
        shown.forEach(function (l) {
          var cells = ((window.WW_DATA && window.WW_DATA.items) || []).filter(function (it) { return it.level === l; }).map(function (it) {
            var c = heatBy[it.id], conf = c && c.confused && c.confused.length && c.attempts >= MIN ? c.confused.map(function (x) { return nm(x.id); }).join(', ') : '';
            var kinds = c && c.kinds ? Object.keys(c.kinds).map(function (k) { return (KIND_NAMES[k] || k) + ' ' + c.kinds[k].misses + '/' + c.kinds[k].attempts; }).join('; ') : '';
            var tip = c ? c.misses + ' missed of ' + c.attempts + ', ' + c.pupils + (c.pupils === 1 ? ' pupil' : ' pupils') + (c.attempts < MIN ? '. Too few answers to read much into.' : '') + (kinds ? '. ' + kinds + '.' : '') : 'Not asked yet';
            return h('li', { class: 'heat ' + shade(c) },
              h('button', { type: 'button', class: 'heatbtn', title: tip, 'aria-label': it.headword + ': ' + tip + ' Open the teaching card.', onclick: function () { teachView(cls, it, c); } },
                h('span', {}, it.headword), h('span', { class: 'small' }, c ? c.misses + '/' + c.attempts : 'not yet'),
                conf ? h('span', { class: 'small conf' }, 'often mixed up with ' + conf) : null));
          });
          heatBox.appendChild(h('div', { class: 'heatrow' }, h('h3', {}, zoneName(l) + ' L' + zlev(l) + ' ' + table.levels[l]), h('ul', { class: 'heatlist' }, cells)));
        });
      };
      var zoneBtns = h('div', { class: 'row center', role: 'group', 'aria-label': 'Zone' }, ['all'].concat(ZONES.filter(function (z) { return LV.some(function (l) { return l >= z[1] && l <= z[2]; }); }).map(function (z) { return z[0]; })).map(function (z) {
        var b = btn(z === 'all' ? 'All zones' : z, hz === z ? 'primary' : '', function () { hz = z; [].forEach.call(zoneBtns.children, function (x) { x.className = x === b ? 'primary' : ''; x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); paintHeat(); }, { 'aria-pressed': hz === z ? 'true' : 'false' });
        return b;
      }));
      paintHeat();
      var heat = h('section', { class: 'card', 'aria-labelledby': 'h-heat' },
        h('h2', { id: 'h-heat' }, 'Class heat map'),
        h('p', { class: 'muted small' }, 'Each box is a phrase: misses / answers. Darker means more first-try misses. Grey means fewer than ' + MIN + ' answers, too few to read much into. Open a box to teach the phrase.'),
        table.heat.length ? [zoneBtns, heatBox] : h('p', { class: 'muted' }, 'Nothing to show until the class has played a round.'));

      /* Spotted in writing: the teacher marks a phrase a pupil used in their own writing. */
      var heads = ((window.WW_DATA && window.WW_DATA.items) || []).filter(function (it) { return it.register !== 'chatty'; });
      var who = h('select', { id: 'spot-pupil', 'aria-label': 'Pupil' }, table.rows.map(function (r) { return h('option', { value: String(r.id) }, r.name); }));
      var what = h('input', { type: 'text', id: 'spot-phrase', list: 'spot-list', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Phrase' });
      var dl = h('datalist', { id: 'spot-list' }, heads.map(function (it) { return h('option', { value: it.headword }); }));
      var spotMsg = h('p', { class: 'small muted', 'aria-live': 'polite' }, '');
      var spotted = h('section', { class: 'card', 'aria-labelledby': 'h-spots' },
        h('h2', { id: 'h-spots' }, 'Spotted in writing'),
        h('p', { class: 'muted small' }, 'When a pupil uses one of these phrases in their own writing, record it. It shows as a gold edge on the card in their Phrase Book. Three of them earn the pen for their book friend. Pupils never see who or when.'),
        table.rows.length ? h('form', { class: 'row', onsubmit: function (e) {
          e.preventDefault();
          var it = heads.filter(function (x) { return x.headword.toLowerCase() === what.value.trim().toLowerCase(); })[0];
          if (!it) { spotMsg.textContent = 'Pick a phrase from the list.'; return; }
          api('POST', '/classes/' + id + '/writing', { pupilId: +who.value, items: [it.id] }).then(function () { reload('ok', 'Recorded.'); }, fail);
        } }, h('div', { class: 'grow' }, h('label', { for: 'spot-pupil' }, 'Pupil'), who), h('div', { class: 'grow' }, h('label', { for: 'spot-phrase' }, 'Phrase they used'), what, dl), h('button', { type: 'submit', class: 'primary' }, 'Record')) : null,
        spotMsg,
        spots.length ? h('ul', { class: 'names' }, spots.slice(0, 40).map(function (x) {
          return h('li', {}, h('span', {}, h('strong', {}, x.pupil), ' ', nm(x.item), h('span', { class: 'small muted' }, ' ' + ago(x.ts))), btn('Undo', 'link', function () { api('DELETE', '/pupils/' + x.pupilId + '/writing/' + x.item).then(function () { reload('ok', 'Removed.'); }, fail); }, { 'aria-label': 'Undo ' + x.pupil + ' ' + nm(x.item) }));
        })) : h('p', { class: 'muted' }, 'Nothing recorded yet.'));

      var area = h('textarea', { id: 'paste', 'aria-describedby': 'paste-help', spellcheck: 'false' });
      var out = h('div', { 'aria-live': 'polite' });
      var add = h('section', { class: 'card', 'aria-labelledby': 'h-add' },
        h('h2', { id: 'h-add' }, 'Add pupils'),
        h('label', { for: 'paste' }, 'Paste the names, one on each line'),
        h('p', { id: 'paste-help', class: 'muted small' }, 'Children tap their name, so use what they can read: “Mei”, or “Mei T.” if two children share a name.'),
        area,
        h('div', { class: 'row', style: 'margin-top:12px' }, btn('Preview', 'blue', function () {
          api('POST', '/classes/' + id + '/pupils/preview', { text: area.value }).then(function (p) {
            clear(out);
            if (!p.rows.length) { out.appendChild(h('p', { class: 'muted' }, 'No names found.')); return; }
            var good = p.rows.filter(function (x) { return x.status === 'ok'; });
            out.appendChild(h('ul', { class: 'names' }, p.rows.map(function (x) {
              return h('li', {}, h('span', {}, x.name), x.status === 'ok' ? h('span', { class: 'small muted' }, 'new') : h('span', { class: 'pill-dup small' }, 'already here'));
            })));
            out.appendChild(h('div', { class: 'row', style: 'margin-top:12px' }, btn('Add ' + good.length + (good.length === 1 ? ' pupil' : ' pupils'), 'primary', function () {
              api('POST', '/classes/' + id + '/pupils', { names: good.map(function (x) { return x.name; }) }).then(function (d) {
                reload('ok', d.added + (d.added === 1 ? ' pupil added.' : ' pupils added.') + (d.skipped.length ? ' Left out: ' + d.skipped.map(function (s) { return s.name + ' (' + s.reason + ')'; }).join(', ') + '.' : ''));
              }, fail);
            }, good.length ? {} : { disabled: true })));
          }, fail);
        })), out);

      var pupils = h('section', { class: 'card', 'aria-labelledby': 'h-pupils' }, h('h2', { id: 'h-pupils' }, 'Pupils (' + table.rows.length + ')'),
        table.rows.length ? h('ul', { class: 'names' }, table.rows.map(function (r) {
          return h('li', {}, h('span', {}, r.name), btn('Export', 'link', function () {
            api('GET', '/pupils/' + r.id + '/export').then(function (d) {
              var a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })), download: r.name.replace(/[^A-Za-z0-9]+/g, '-') + '-wow-words-data.json' });
              document.body.appendChild(a); a.click(); document.body.removeChild(a);
            }, fail);
          }, { 'aria-label': 'Export data for ' + r.name }), btn('Remove', 'link', function () {
            if (!window.confirm('Remove ' + r.name + ' and everything held about them (progress, answers, writing records)? This cannot be undone.')) return;
            api('DELETE', '/pupils/' + r.id).then(function () { reload('ok', r.name + ' removed.'); }, fail);
          }, { 'aria-label': 'Remove ' + r.name }));
        })) : h('p', { class: 'muted' }, 'Nobody here yet.'));

      var note = h('section', { class: 'card', 'aria-labelledby': 'h-data' }, h('h2', { id: 'h-data' }, 'What Wow Words keeps'),
        h('p', { class: 'small' }, 'A pupil’s first name as you typed it, which phrases they have met and how they answered, and any phrase you record as spotted in writing. No surname, photo, email or free text from children. Progress and answers are visible only to the teachers of this class and the admin.'),
        h('p', { class: 'small' }, 'Export gives you everything held about one pupil. Remove deletes it all. An archived class is deleted automatically after the retention period shown to the admin (90 days unless changed).'));
      frame(cls.name, [h('p', {}, btn('← All classes', 'link', classesView)), head, strip, progress, heat, spotted, add, pupils, note]);
      if (kind) flash(kind, text);
    }, fail);
  }

  /* ---------- Teach this: one phrase, big enough for the board, printable as a writing prompt ---------- */
  function teachView(cls, it, c) {
    var pron = it.g === 'm' ? 'his' : it.g === 'f' ? 'her' : 'their';
    var fill = function (t) { return String(t).replace(/\{his\}/g, pron).replace(/\{he\}/g, it.g === 'm' ? 'he' : it.g === 'f' ? 'she' : 'they'); };
    var model = fill(it.swap.sentence.replace(/\{\{(.+?)\}\}/, it.swap.use));
    var plain = fill(it.swap.sentence.replace(/\{\{(.+?)\}\}/, '$1'));
    var prompts = [it.scene && it.scene.text].concat((it.ctx || []).map(function (x) { return x.scene && x.scene.text; })).filter(Boolean).slice(0, 3);
    var confused = c && c.confused && c.confused.length ? c.confused.map(function (x) { var o = ((window.WW_DATA && window.WW_DATA.items) || []).filter(function (y) { return y.id === x.id; })[0]; return o ? o.headword + ' (' + o.meaning + ')' : x.id; }) : [];
    frame('Teach this', [
      h('p', { class: 'noprint' }, btn('← Back to ' + cls.name, 'link', function () { classView(cls.id); })),
      h('section', { class: 'card teach' },
        h('h1', { class: 'teach-phrase' }, it.headword),
        h('p', { class: 'teach-means' }, h('b', {}, it.zone === 'show' || it.zone === 'showjr' ? 'Shows someone who is ' : 'Means '), it.meaning),
        h('p', { class: 'teach-line' }, h('span', { class: 'tag' }, 'Plain'), plain),
        h('p', { class: 'teach-line' }, h('span', { class: 'tag' }, 'Better'), model),
        c ? h('p', { class: 'muted' }, 'This class: ' + c.misses + ' missed of ' + c.attempts + ' answers' + (c.attempts < 5 ? ' (too few to read much into)' : '') + '.') : null,
        confused.length ? h('p', { class: 'muted' }, 'Often mixed up with: ' + confused.join('; ') + '.') : null,
        it.register === 'chatty' ? h('p', { class: 'badge' }, 'Chatty: for speech, not for writing') : null),
      h('section', { class: 'card teach' },
        h('h2', {}, 'Take it to your book'),
        h('p', { class: 'muted small' }, 'Finish the line in your own writing book, in your own words. Use the phrase only if it fits.'),
        h('ol', { class: 'bridge' }, prompts.map(function (t) { return h('li', {}, fill(t).replace('___', '__________')); })),
        h('p', { class: 'small muted' }, 'Written in pencil, not typed: children write in their books and a teacher records it under Spotted in writing.')),
      h('div', { class: 'noprint row center' }, btn('Print', 'primary', function () { window.print(); }))
    ]);
  }

  /* ---------- the class code card (this is what gets printed) ---------- */
  function qrSvg(text) {
    if (typeof window.qrcode !== 'function') return null;
    try {
      var qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
      var n = qr.getModuleCount(), q = 4, size = n + q * 2, d = '';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
      var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
      svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code that opens Wow Words with this class code filled in');
      svg.setAttribute('class', 'qr'); svg.setAttribute('shape-rendering', 'crispEdges');
      p.setAttribute('d', d); p.setAttribute('fill', '#000'); svg.appendChild(p);
      return svg;
    } catch (e) { return null; }
  }
  function cardView(cls) {
    frame('Class code card', [
      h('p', { class: 'noprint' }, btn('← Back to ' + cls.name, 'link', function () { classView(cls.id); })),
      h('section', { class: 'print-card', 'aria-label': 'Class code card' },
        h('h1', {}, h('span', { style: 'color:#C2410C' }, '“'), 'Wow Words', h('span', { style: 'color:#C2410C' }, '”')),
        h('p', { style: 'font-size:26px;font-weight:700;margin:0' }, cls.name),
        h('p', { class: 'muted', style: 'margin:12px 0 0' }, 'Class code'),
        h('div', { class: 'big', 'aria-label': 'Class code ' + cls.code.split('').join(' ') }, cls.code),
        qrSvg(location.origin + '/?c=' + cls.code),
        h('p', { class: 'small muted' }, 'Scan to open the game with the code ready. Or follow the steps below.'),
        h('ol', {}, h('li', {}, 'Open ', h('span', { class: 'url' }, location.origin + '/')), h('li', {}, 'Tap My class.'), h('li', {}, 'Type the code above once.'), h('li', {}, 'Each child taps their own name.'))),
      h('div', { class: 'noprint row center' }, btn('Print', 'primary', function () { window.print(); }))
    ]);
  }

  /* ---------- teacher accounts (admin) ---------- */
  function secretBox(who, password, what) {
    return h('div', { class: 'msg ok', role: 'alert' }, h('p', { style: 'margin:0 0 8px' }, what + ' for ' + who + '. It is shown only once, so write it down or copy it now:'), h('span', { class: 'secret' }, password));
  }
  function teachersView(secret) {
    Promise.all([api('GET', '/teachers'), api('GET', '/classes')]).then(function (res) {
      var teachers = res[0].teachers, classes = res[1].classes;
      var name = h('input', { id: 'tname', type: 'text', maxlength: '60', autocomplete: 'off' });
      var user = h('input', { id: 'tuser', type: 'text', maxlength: '30', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
      var create = h('form', { class: 'card', onsubmit: function (e) {
        e.preventDefault();
        api('POST', '/teachers', { name: name.value, username: user.value }).then(function (d) { teachersView(secretBox(d.teacher.name, d.password, 'Password')); }, fail);
      } }, h('h2', {}, 'Make a teacher account'),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', { for: 'tname' }, 'Name'), name), h('div', { class: 'grow' }, h('label', { for: 'tuser' }, 'Username (lowercase)'), user), h('button', { type: 'submit', class: 'primary' }, 'Create')));
      var cards = teachers.map(function (t) {
        var boxes = classes.map(function (c) {
          var cb = h('input', { type: 'checkbox', id: 'c-' + t.id + '-' + c.id, 'data-class': c.id });
          cb.checked = t.classes.indexOf(c.id) >= 0;
          return h('label', { class: 'check', for: cb.id }, cb, c.name + ' (' + c.code + ')');
        });
        return h('article', { class: 'card', 'aria-label': t.name },
          h('h2', {}, t.name, ' ', h('span', { class: 'badge' }, t.active ? 'On' : 'Switched off')),
          h('p', { class: 'muted small' }, 'Username: ' + t.username + '. Last sign-in: ' + ago(t.last_login) + '.'),
          h('fieldset', { style: 'border:0;padding:0;margin:0 0 12px' }, h('legend', { class: 'small muted' }, 'Classes this teacher can run'), boxes.length ? boxes : h('p', { class: 'muted small' }, 'No classes yet.')),
          h('div', { class: 'row' },
            btn('Save classes', 'blue', function (ev) {
              var ids = [].slice.call(ev.target.closest('article').querySelectorAll('input[data-class]')).filter(function (b) { return b.checked; }).map(function (b) { return +b.getAttribute('data-class'); });
              api('PATCH', '/teachers/' + t.id, { classes: ids }).then(function () { teachersView(); flashLater('ok', 'Classes saved.'); }, fail);
            }),
            btn('New password', '', function () {
              if (!window.confirm('Make a new password for ' + t.name + '? Their old password stops working.')) return;
              api('POST', '/teachers/' + t.id + '/reset-password').then(function (d) { teachersView(secretBox(t.name, d.password, 'New password')); }, fail);
            }),
            btn(t.active ? 'Switch off' : 'Switch on', '', function () { api('PATCH', '/teachers/' + t.id, { active: !t.active }).then(function () { teachersView(); }, fail); }),
            btn('Delete', 'danger', function () {
              if (!window.confirm('Delete ' + t.name + '’s account? Their classes stay, but only you can then delete them.')) return;
              api('DELETE', '/teachers/' + t.id).then(function () { teachersView(); }, fail);
            })));
      });
      frame('Teachers', [h('h1', {}, 'Teacher accounts'), secret || null, create, cards.length ? cards : h('p', { class: 'muted' }, 'No teacher accounts yet.')]);
    }, fail);
  }
  function flashLater(kind, text) { setTimeout(function () { flash(kind, text); }, 150); }

  /* ---------- my password ---------- */
  function passwordView() {
    var f = function (id) { return h('input', { id: id, type: 'password', autocomplete: id === 'cur' ? 'current-password' : 'new-password' }); };
    var cur = f('cur'), n1 = f('n1'), n2 = f('n2');
    frame('Password', [h('h1', {}, 'Change my password'),
      S.me && S.me.admin ? h('p', { class: 'muted' }, 'The admin password is set in Cloudflare (the teacher_password secret).') :
        h('form', { class: 'card', onsubmit: function (e) {
          e.preventDefault();
          if (n1.value !== n2.value) { flash('bad', 'The two new passwords are different.'); return; }
          api('POST', '/me/password', { current: cur.value, next: n1.value }).then(function () { cur.value = n1.value = n2.value = ''; flash('ok', 'Password changed.'); }, fail);
        } },
        h('div', { class: 'row' }, h('div', { class: 'grow' }, h('label', { for: 'cur' }, 'Current password'), cur), h('div', { class: 'grow' }, h('label', { for: 'n1' }, 'New password (8 or more characters)'), n1), h('div', { class: 'grow' }, h('label', { for: 'n2' }, 'New password again'), n2),
          h('button', { type: 'submit', class: 'primary' }, 'Change password')))]);
  }

  /* ---------- start ---------- */
  if (S.token) {
    api('GET', '/me').then(function (me) { S.me = { admin: !!me.admin, name: me.name }; classesView(); }, function () { /* signOut already showed the sign-in page */ });
  } else loginView();
})();
