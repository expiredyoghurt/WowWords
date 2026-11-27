// jsdom harness: loads public/index.html and its scripts the way a browser would, with stubs for speech.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PUB = join(ROOT, 'public');

export async function loadGame({ seed = 7, voice = true, store = null, holdMs, idleMs, server = null, storage = null, howto = false } = {}) {
  const html = readFileSync(join(PUB, 'index.html'), 'utf8');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => { if (!/not implemented/i.test(e.message)) errors.push(e.message); });
  vc.on('error', (m) => errors.push(String(m)));
  const dom = new JSDOM(html, { url: `http://localhost/?seed=${seed}`, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, doc = w.document;
  w.scrollTo = () => {};
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.__spoken = [];
  if (voice) {
    w.speechSynthesis = { getVoices: () => [{ lang: 'en-GB', name: 'Test voice' }], speak: (u) => w.__spoken.push(u.text), cancel() {}, addEventListener() {} };
    w.SpeechSynthesisUtterance = function (t) { this.text = t; };
  }
  w.__network = 0; w.__calls = [];
  // With a server, requests go straight into the real Worker code (no network). `w.__down` pretends there is no signal;
  // `w.__lose` lets the server act but loses the reply, like wifi dropping at the wrong moment.
  w.fetch = async (url, init = {}) => {
    w.__network++; w.__calls.push(`${init.method || 'GET'} ${url}`);
    if (!server || w.__down) throw new TypeError('no signal');
    const { signal, ...rest } = init;
    const res = await server.worker.fetch(new Request('http://localhost' + url, rest), server.env);
    if (w.__lose) throw new TypeError('reply lost');
    return res;
  };
  if (!howto) w.WW_NO_HOWTO = true; // tests turn the first-time how-to card on with { howto: true }
  if (holdMs) w.WW_HOLD_MS = holdMs;
  if (idleMs) w.WW_IDLE_MS = idleMs;
  if (store) w.localStorage.setItem('ww.progress', JSON.stringify(store));
  for (const [k, v] of Object.entries(storage || {})) w.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(readFileSync(join(PUB, m[1]), 'utf8'));
  if (doc.readyState !== 'complete') await new Promise((r) => w.addEventListener('load', r));

  const g = {
    w, doc, errors,
    $: (s) => doc.querySelector(s),
    $$: (s) => [...doc.querySelectorAll(s)],
    screen: () => doc.querySelector('main.card')?.dataset.screen,
    text: () => doc.body.textContent.replace(/\s+/g, ' ').trim(),
    progress: () => JSON.parse(w.localStorage.getItem('ww.progress') || 'null'),
    close: () => w.close()
  };

  /* Activation by finger/mouse, or by keyboard as a browser does it: Enter on keydown, Space on keyup. */
  g.activate = (el, how = 'tap', key = 'Enter') => {
    if (!el) throw new Error('nothing to activate');
    if (how === 'tap') { el.click(); return; }
    if (el.disabled || el.hidden || el.tabIndex < 0) throw new Error('not reachable by keyboard: ' + el.outerHTML.slice(0, 80));
    el.focus();
    const ev = (t) => el.dispatchEvent(new w.KeyboardEvent(t, { key, bubbles: true, cancelable: true }));
    if (key === 'Enter') { if (ev('keydown')) el.click(); ev('keyup'); }
    else { ev('keydown'); if (ev('keyup')) el.click(); }
  };
  g.go = (label, how) => {
    const b = g.$$('button').find((x) => x.textContent.trim() === label && !x.hidden);
    if (!b) throw new Error('no button ' + label + ' on ' + g.screen());
    g.activate(b, how, how === 'key' ? ' ' : 'Enter');
  };
  g.cur = () => w.WW.app.current();

  /* Give the right answer (or a wrong one) for the question on screen, the way a child would: by taps (or keys). */
  g.clear = () => { let els, k = 0; while ((els = g.$$('.line .tile')).length && k++ < 30) els[0].click(); };
  g.respond = (right, how = 'tap') => {
    const { q } = g.cur();
    const a = (el, k) => g.activate(el, how, k);
    if (q.kind === 'match') {
      for (const id of q.left) {
        if (q.locked[id]) continue;
        const wrongId = q.right.find((x) => x !== id && !q.locked[x]);
        a(g.$(`.col.phrases [data-id="${id}"]`));
        a(g.$(`.col.meanings [data-id="${right ? id : wrongId}"]`));
        if (!right) return;
      }
      return;
    }
    g.clear();
    if (q.kind === 'less') {
      g.$$('.less .tile.out').forEach((b) => b.click());
      const keep = right ? q.keep : [0, 1, 2].find((i) => i !== q.keep);
      for (const i of [0, 1, 2]) if (i !== keep) a(g.$(`.less .tile[data-i="${i}"]`));
      a(g.$('#primary'), ' ');
      return;
    }
    if (q.kind === 'rung') {
      q.rows.forEach((row, i) => {
        const label = right ? row.label : q.labels.find((l) => l !== row.label);
        a(g.$(`.rungrow[data-i="${i}"] .tile.lab[data-label="${label}"]`));
      });
      a(g.$('#primary'), ' ');
      return;
    }
    if (q.kind === 'swap' || q.kind === 'scene' || q.kind === 'senses') {
      if (q.kind === 'swap' && g.$('.plain') && !g.$('.plain').classList.contains('chosen') && g.$('.tiles').hidden) a(g.$('.plain'));
      const i = right ? q.right : q.tiles.findIndex((_, k) => k !== q.right && !g.$(`.tile[data-i="${k}"]`).disabled);
      a(g.$(`.tile.phrase[data-i="${i}"]`));
    } else {
      const order = right ? (q.kind === 'story' ? q.answer : q.chunks) : (q.kind === 'story' ? q.answer : q.chunks).slice().reverse();
      for (const t of order) a(g.$$('.tray .tile').find((b) => b.dataset.token === t));
    }
    a(g.$('#primary'), ' ');
  };
  g.next = (how = 'tap') => g.activate(g.$('#primary'), how, ' ');

  /* Play a whole round. firstRight = how many questions are answered right first time. */
  g.playRound = (firstRight = 99, how = 'tap') => {
    let n = 0, guard = 0;
    while (g.screen() === 'round' && guard++ < 60) {
      const ok = n < firstRight;
      if (ok) g.respond(true, how);
      else { g.respond(false, how); if (!g.cur().resolved) g.respond(false, how); }
      n++;
      g.next(how);
    }
  };
  g.startLevel = (l, how = 'tap') => {
    // Home shows one zone at a time: switch to the level's zone first if its stone is not on screen.
    if (!g.$(`[data-level="${l}"]`)) g.activate(g.$(`[data-zone="${l > 28 ? 'showjr' : l > 22 ? 'show' : l > 16 ? 'words' : l > 8 ? 'idioms' : 'feelings'}"]`), how);
    g.activate(g.$(`[data-level="${l}"]`), how);
    g.go('Play', how);
  };
  g.toEnd = () => { if (g.screen() === 'welcome') g.go('Start'); };
  return g;
}

export const wordsOf = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/* Wait until a condition is true (the game talks to the server asynchronously). */
export async function until(fn, what = 'condition', ms = 3000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return; await new Promise((r) => setTimeout(r, 10)); }
  throw new Error('timed out waiting for ' + what);
}

/* Accessibility problems on whatever is on screen. The list must be empty. */
export function problems(g) {
  const out = [], where = g.screen();
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim();
  g.$$('button, [role="button"], a[href], input, select, textarea').forEach((el) => { if (!name(el)) out.push(`${where}: control without a name: ${el.outerHTML.slice(0, 70)}`); });
  g.$$('[role="img"]').forEach((el) => { if (!el.getAttribute('aria-label')) out.push(`${where}: image without a name`); });
  g.$$('svg').forEach((el) => {
    const labelled = el.getAttribute('role') === 'img' && el.getAttribute('aria-label');
    if (!labelled && el.getAttribute('aria-hidden') !== 'true' && !el.closest('[aria-hidden="true"], [role="img"]')) out.push(`${where}: svg neither hidden nor named`);
  });
  const ids = g.$$('[id]').map((e) => e.id);
  if (new Set(ids).size !== ids.length) out.push(`${where}: duplicate ids`);
  if (!g.$('main')) out.push(`${where}: no main region`);
  if (g.doc.documentElement.lang !== 'en-GB') out.push('html lang is not en-GB');
  g.$$('[aria-pressed]').forEach((e) => { if (!['true', 'false'].includes(e.getAttribute('aria-pressed'))) out.push(`${where}: bad aria-pressed`); });
  return out;
}

