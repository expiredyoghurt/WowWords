/* All art is drawn here in SVG: icons, the eight feeling faces and the star. No image files. */
(function () {
  'use strict';
  var D = window.WW, s = D.u.s;

  function svg(box, kids, attrs) {
    return s('svg', Object.assign({ viewBox: box || '0 0 48 48', 'aria-hidden': 'true', focusable: 'false' }, attrs || {}), kids);
  }
  var INK = '#1F2A44';
  function stroke(d, extra) { return s('path', Object.assign({ d: d, fill: 'none', stroke: 'currentColor', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, extra || {})); }

  var ICONS = {
    speaker: function () { return svg(null, [s('path', { d: 'M8 19h8l10-8v26l-10-8H8z', fill: 'currentColor' }), stroke('M32 18c3 3 3 9 0 12'), stroke('M37 13c6 6 6 16 0 22')]); },
    muted: function () { return svg(null, [s('path', { d: 'M8 19h8l10-8v26l-10-8H8z', fill: 'currentColor' }), stroke('M33 18l10 12'), stroke('M43 18L33 30')]); },
    home: function () { return svg(null, [stroke('M8 24L24 9l16 15'), stroke('M13 21v18h22V21'), stroke('M21 39V28h6v11')]); },
    book: function () { return svg(null, [stroke('M8 10h13c2 0 3 1 3 3v26c0-2-1-3-3-3H8z'), stroke('M40 10H27c-2 0-3 1-3 3v26c0-2 1-3 3-3h13z')]); },
    lock: function () { return svg(null, [s('rect', { x: 11, y: 21, width: 26, height: 20, rx: 4, fill: 'currentColor' }), stroke('M16 21v-5a8 8 0 0 1 16 0v5')]); },
    tap: function () { return svg(null, [stroke('M19 24V11a3 3 0 0 1 6 0v13'), stroke('M25 21a3 3 0 0 1 6 0v3'), stroke('M31 23a3 3 0 0 1 6 0v8c0 6-4 10-10 10h-3c-4 0-6-2-8-5l-5-8a3 3 0 0 1 5-3l3 4')]); },
    swap: function () { return svg(null, [stroke('M10 17h26l-6-6'), stroke('M38 31H12l6 6')]); },
    match: function () { return svg(null, [s('circle', { cx: 12, cy: 15, r: 5, fill: 'currentColor' }), s('circle', { cx: 36, cy: 33, r: 5, fill: 'currentColor' }), stroke('M16 18l16 12')]); },
    scene: function () { return svg(null, [stroke('M8 12h32v24H8z'), stroke('M16 24h8', { 'stroke-dasharray': '1 6' }), s('rect', { x: 27, y: 21, width: 9, height: 6, rx: 2, fill: 'currentColor' })]); },
    build: function () { return svg(null, [s('rect', { x: 6, y: 18, width: 10, height: 12, rx: 3, fill: 'currentColor' }), s('rect', { x: 19, y: 18, width: 10, height: 12, rx: 3, fill: 'currentColor' }), s('rect', { x: 32, y: 18, width: 10, height: 12, rx: 3, fill: 'currentColor' })]); },
    story: function () { return svg(null, [stroke('M10 12h28'), stroke('M10 24h28'), stroke('M10 36h18')]); },
    less: function () { return svg(null, [stroke('M8 14h32'), stroke('M8 24h32', { 'stroke-dasharray': '2 7' }), stroke('M8 34h32', { 'stroke-dasharray': '2 7' })]); },
    help: function () { return svg(null, [s('circle', { cx: 24, cy: 24, r: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 4 }), stroke('M18 19c0-4 3-6 6-6s6 2 6 5c0 4-6 4-6 8'), s('circle', { cx: 24, cy: 35, r: 2.5, fill: 'currentColor' })]); },
    check: function () { return svg(null, [stroke('M11 25l9 9 18-20', { 'stroke-width': 6 })]); },
    motion: function () { return svg(null, [stroke('M8 30c4-10 8-10 12 0s8 10 12 0 6-8 8-8')]); },
    still: function () { return svg(null, [stroke('M8 24h32'), stroke('M8 32h32'), stroke('M8 16h32')]); },
    info: function () { return svg(null, [s('circle', { cx: 24, cy: 24, r: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 4 }), stroke('M24 22v12'), s('circle', { cx: 24, cy: 15, r: 2.5, fill: 'currentColor' })]); }
  };

  function icon(name, on) {
    if (name === 'star') {
      return svg('0 0 48 48', [s('path', { d: 'M24 4l6.2 12.6 13.8 2-10 9.8 2.4 13.8L24 35.6 11.6 42.2 14 28.4 4 18.6l13.8-2z', fill: on ? '#FFD23F' : '#fff', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' })]);
    }
    return ICONS[name]();
  }

  /* The eight feelings, each a round face. */
  var FACE_COLOURS = { Happiness: '#FFD23F', Sadness: '#CFE8FF', Anger: '#FFB4AB', Fear: '#E4D4FF', Surprise: '#FFE0B2', Excitement: '#FFC2E2', Pain: '#D9F0C4', Tiredness: '#DDE3EE',
    'Easy and Excellent': '#FFE08A', 'Hard Work': '#C9E7B5', 'Secrets and Talk': '#CFE0FF', 'Tempers': '#FFC8A8', 'Friends and Fairness': '#FFC2E2', 'Chances and Plans': '#E4D4FF', 'Knowing and Learning': '#BFEBE6', 'Everyday Life': '#FFD9D9',
    'Size and Things': '#FFE08A', 'Feeling Words': '#FFC2E2', 'Looks and Feels': '#CFE0FF', 'Moving': '#C9E7B5', 'Speaking': '#E4D4FF', 'Eating and Looking': '#FFD9D9' };
  var FACE_NAMES = { Happiness: 'Happy', Sadness: 'Sad', Anger: 'Angry', Fear: 'Scared', Surprise: 'Surprised', Excitement: 'Excited', Pain: 'Hurt', Tiredness: 'Tired',
    'Easy and Excellent': 'Easy and Excellent', 'Hard Work': 'Hard Work', 'Secrets and Talk': 'Secrets and Talk', 'Tempers': 'Tempers', 'Friends and Fairness': 'Friends and Fairness', 'Chances and Plans': 'Chances and Plans', 'Knowing and Learning': 'Knowing and Learning', 'Everyday Life': 'Everyday Life',
    'Size and Things': 'Size and Things', 'Feeling Words': 'Feeling Words', 'Looks and Feels': 'Looks and Feels', 'Moving': 'Moving', 'Speaking': 'Speaking', 'Eating and Looking': 'Eating and Looking' };
  var eye = function (x, y, r) { return s('circle', { cx: x, cy: y, r: r || 2.8, fill: INK }); };
  var line = function (d, w) { return s('path', { d: d, fill: 'none', stroke: INK, 'stroke-width': w || 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); };
  var FACES = {
    Happiness: function () { return [eye(17, 20), eye(31, 20), line('M14 29c4 8 16 8 20 0')]; },
    Sadness: function () { return [eye(17, 21), eye(31, 21), line('M16 35c4-6 12-6 16 0'), s('path', { d: 'M33 26c2 3 2 5 0 6-2-1-2-3 0-6z', fill: '#4AA3FF' })]; },
    Anger: function () { return [line('M11 14l9 4'), line('M37 14l-9 4'), eye(18, 22), eye(30, 22), line('M16 34c5-5 11-5 16 0')]; },
    Fear: function () { return [eye(17, 20, 4), eye(31, 20, 4), s('ellipse', { cx: 24, cy: 33, rx: 4, ry: 5, fill: INK }), line('M12 11l7 3'), line('M36 11l-7 3')]; },
    Surprise: function () { return [eye(17, 20, 3.5), eye(31, 20, 3.5), s('circle', { cx: 24, cy: 33, r: 4, fill: 'none', stroke: INK, 'stroke-width': 3 }), line('M12 11c3-3 7-3 9 0'), line('M27 11c3-3 7-3 9 0')]; },
    Excitement: function () { return [eye(17, 20), eye(31, 20), s('path', { d: 'M13 28h22c0 8-5 12-11 12s-11-4-11-12z', fill: INK }), line('M40 6v6'), line('M37 9h6')]; },
    Pain: function () { return [line('M13 17l7 4-7 4'), line('M35 17l-7 4 7 4'), line('M16 36c3-3 5-1 8-3s5 0 8 3')]; },
    Tiredness: function () { return [line('M13 21c3 3 7 3 9 0'), line('M26 21c3 3 7 3 9 0'), s('ellipse', { cx: 24, cy: 34, rx: 4, ry: 3, fill: INK }), line('M36 8h6l-6 6h6')]; },
    /* The idiom levels have no faces; each gets a simple badge. */
    'Easy and Excellent': function () { return [s('path', { d: 'M24 9l4.6 9.4 10.3 1.5-7.5 7.3 1.8 10.3L24 32.6 14.8 37.5l1.8-10.3-7.5-7.3 10.3-1.5z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; },
    'Hard Work': function () { return [s('path', { d: 'M9 36L20 14l6 10 4-6 9 18z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; },
    'Secrets and Talk': function () { return [s('path', { d: 'M13 14h22a3 3 0 013 3v11a3 3 0 01-3 3H23l-7 6v-6h-3a3 3 0 01-3-3V17a3 3 0 013-3z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }), eye(18, 22, 2), eye(24, 22, 2), eye(30, 22, 2)]; },
    'Tempers': function () { return [s('path', { d: 'M27 7L14 27h9l-3 14 14-21h-9z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; },
    'Friends and Fairness': function () { return [s('circle', { cx: 18, cy: 24, r: 9, fill: 'none', stroke: INK, 'stroke-width': 2.8 }), s('circle', { cx: 30, cy: 24, r: 9, fill: 'none', stroke: INK, 'stroke-width': 2.8 })]; },
    'Chances and Plans': function () { return [s('rect', { x: 12, y: 12, width: 24, height: 24, rx: 5, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), eye(19, 19, 2.3), eye(29, 19, 2.3), eye(24, 24, 2.3), eye(19, 29, 2.3), eye(29, 29, 2.3)]; },
    'Knowing and Learning': function () { return [s('circle', { cx: 24, cy: 20, r: 9, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), line('M20 33h8'), line('M21 37h6'), line('M21 29c0-3 2-4 3-6 1 2 3 3 3 6')]; },
    'Size and Things': function () { return [s('rect', { x: 8, y: 22, width: 12, height: 12, rx: 2, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), s('rect', { x: 22, y: 10, width: 20, height: 24, rx: 3, fill: '#fff', stroke: INK, 'stroke-width': 2.5 })]; },
    'Feeling Words': function () { return [s('path', { d: 'M24 37C9 27 11 14 18 13c3-.4 5 1.5 6 4.5 1-3 3-4.9 6-4.5 7 1 9 14-6 24z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; },
    'Looks and Feels': function () { return [s('circle', { cx: 24, cy: 24, r: 6, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), line('M24 8v6'), line('M24 34v6'), line('M8 24h6'), line('M34 24h6'), line('M13 13l4 4'), line('M31 31l4 4'), line('M35 13l-4 4'), line('M17 31l-4 4')]; },
    'Moving': function () { return [s('path', { d: 'M10 24h22', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }), s('path', { d: 'M26 14l10 10-10 10', fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]; },
    'Speaking': function () { return [s('path', { d: 'M13 14h22a3 3 0 013 3v11a3 3 0 01-3 3H23l-7 6v-6h-3a3 3 0 01-3-3V17a3 3 0 013-3z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; },
    'Eating and Looking': function () { return [s('ellipse', { cx: 14, cy: 24, rx: 6, ry: 4, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), s('ellipse', { cx: 34, cy: 24, rx: 6, ry: 4, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), eye(14, 24, 2), eye(34, 24, 2), line('M20 24h8')]; },
    'Everyday Life': function () { return [s('path', { d: 'M24 37C9 27 11 14 18 13c3-.4 5 1.5 6 4.5 1-3 3-4.9 6-4.5 7 1 9 14-6 24z', fill: '#fff', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' })]; }
  };
  function face(group) {
    return svg('0 0 48 48', [s('circle', { cx: 24, cy: 24, r: 21, fill: FACE_COLOURS[group] || '#fff', stroke: INK, 'stroke-width': 3 })].concat(FACES[group]()));
  }


  /* The walking dictionary: an original character, a small blue book with eyes, arms and feet. Four poses. */
  var BOOK = '#4AA3FF';
  function mascot(pose) {
    var arm = function (d) { return s('path', { d: d, fill: 'none', stroke: INK, 'stroke-width': 4, 'stroke-linecap': 'round' }); };
    var hand = function (x, y) { return s('circle', { cx: x, cy: y, r: 4.5, fill: '#FFD23F', stroke: INK, 'stroke-width': 2.5 }); };
    var arms = {
      wave: [arm('M72 46q14-2 14-18'), hand(86, 26), arm('M24 48q-10 6-10 16'), hand(14, 66)],
      point: [arm('M72 48h16'), hand(92, 48), arm('M24 48q-10 6-10 16'), hand(14, 66)],
      cheer: [arm('M72 44q14-4 14-22'), hand(86, 20), arm('M24 44q-14-4-14-22'), hand(10, 20)],
      think: [arm('M72 52q10 2 4 12'), hand(75, 66), arm('M24 48q-10 6-10 16'), hand(14, 66)]
    };
    var mouths = {
      wave: line('M42 54q8 7 16 0', 3), point: line('M42 54q8 7 16 0', 3),
      cheer: s('path', { d: 'M40 52h20c0 8-4 12-10 12s-10-4-10-12z', fill: INK }), think: line('M43 58h14', 3)
    };
    var extra = pose === 'think' ? [s('text', { x: 78, y: 18, 'font-size': 20, 'font-weight': 700, fill: INK, 'font-family': 'Andika, sans-serif' }, '?')] : [];
    var kids = [
      s('ellipse', { cx: 38, cy: 88, rx: 9, ry: 5, fill: INK }), s('ellipse', { cx: 62, cy: 88, rx: 9, ry: 5, fill: INK }),
      s('rect', { x: 24, y: 12, width: 52, height: 72, rx: 9, fill: BOOK, stroke: INK, 'stroke-width': 3 }),
      s('rect', { x: 68, y: 16, width: 8, height: 64, rx: 3, fill: '#fff', stroke: INK, 'stroke-width': 2 }),
      line('M32 14v68', 2.5),
      s('circle', { cx: 44, cy: 36, r: 6, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }), s('circle', { cx: 60, cy: 36, r: 6, fill: '#fff', stroke: INK, 'stroke-width': 2.5 }),
      eye(pose === 'think' ? 46 : 45, 37, 2.6), eye(pose === 'think' ? 62 : 61, 37, 2.6),
      mouths[pose] || mouths.wave,
      s('rect', { x: 40, y: 68, width: 26, height: 9, rx: 3, fill: '#fff', stroke: INK, 'stroke-width': 2 })
    ].concat(arms[pose] || arms.wave, extra);
    var el = svg('0 0 100 96', kids, { class: 'mascot mascot-' + pose });
    return el;
  }

  /* Trailblazer rosette: a gold seal with a star and two ribbon tails. */
  function rosette() {
    var pts = [], i;
    for (i = 0; i < 16; i++) { var a = Math.PI * i / 8, r = i % 2 ? 19 : 23; pts.push((24 + r * Math.sin(a)).toFixed(1) + ',' + (24 - r * Math.cos(a)).toFixed(1)); }
    var svg = s('svg', { viewBox: '0 0 48 56', width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' });
    [s('path', { d: 'M16 42l-4 13 8-4 4 5 2-14z', fill: '#4AA3FF', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      s('path', { d: 'M32 42l4 13-8-4-4 5-2-14z', fill: '#FF6B6B', stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
      s('polygon', { points: pts.join(' '), fill: '#FFC93C', stroke: INK, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }),
      s('circle', { cx: 24, cy: 24, r: 13, fill: '#fff', stroke: INK, 'stroke-width': 2 }),
      s('path', { d: 'M24 14l3 6.3 6.9 1-5 4.8 1.2 6.9L24 29.8l-6.1 3.2 1.2-6.9-5-4.8 6.9-1z', fill: '#FFC93C', stroke: INK, 'stroke-width': 1.8, 'stroke-linejoin': 'round' })].forEach(function (n) { svg.appendChild(n); });
    return svg;
  }
  D.art = { rosette: rosette, mascot: mascot, icon: icon, face: face, FACE_NAMES: FACE_NAMES, FACE_COLOURS: FACE_COLOURS };
})();
