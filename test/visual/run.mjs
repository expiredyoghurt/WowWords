// Visual suite. Every screen at six sizes: baselines, 56 px touch targets, 12 px gaps, text size, no sideways scroll, reduced motion.
// First run (or after a design change): npm run test:visual:update. Then npm run test:visual compares against the saved pictures.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { serve } from '../../scripts/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = join(HERE, 'baselines'), DIFF = join(HERE, 'diffs');
const UPDATE = !!process.env.UPDATE;
mkdirSync(BASE, { recursive: true });

const ALL_VIEWPORTS = [
  ['phone-small', 360, 640], ['phone', 390, 844], ['phone-landscape', 844, 390],
  ['tablet', 820, 1180], ['tablet-landscape', 1180, 820], ['laptop', 1366, 768]
];
const VIEWPORTS = process.env.ONLY ? ALL_VIEWPORTS.filter((v) => process.env.ONLY.split(',').includes(v[0])) : ALL_VIEWPORTS;
const LEVELS_DONE = Object.fromEntries([1, 2, 3, 4, 5, 6].map((l) => [l, { done: true, stars: l === 5 ? 3 : 2 }]));
const CARDS = Object.fromEntries(['F1-01', 'F1-02', 'F1-04', 'F2-01', 'F2-03', 'F3-02', 'F4-05', 'F5-01', 'F6-02', 'F6-07'].map((id) => [id, 1]));
const PROGRESS = { v: 1, mute: false, calm: false, levels: LEVELS_DONE, cards: CARDS, missed: {}, seen: { swap: true, match: true, scene: true, build: true, story: true }, wisely: { 2: true, 5: true }, rounds: 6 };
const KEY = 'ww.progress';

const failures = [], notes = [];
const fail = (m) => failures.push(m);

/* Runs inside the page. Returns every problem on the screen that is showing. */
const AUDIT = () => {
  const shown = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[hidden]'); };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).toString().trim().slice(0, 30);
  const targets = [...document.querySelectorAll('button, [role="button"], a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(shown).filter((e) => !e.closest('.demo-stage') && !e.closest('[inert]'))
    .filter((e) => { const t = e.closest('.task'); if (!t) return true; const a = e.getBoundingClientRect(), b = t.getBoundingClientRect(); return !(a.bottom > b.bottom + 0.5 || a.top < b.top - 0.5); }); // scrolled out of the question area: reached by scrolling, not covered by Check
  const out = { small: [], tight: [], tiny: [], wide: false, running: 0, tall: false, count: targets.length };
  const R = targets.map((e) => e.getBoundingClientRect());
  R.forEach((r, i) => { if (r.width < 55.5 || r.height < 55.5) out.small.push(`${label(targets[i])} ${Math.round(r.width)}x${Math.round(r.height)}`); });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    if (targets[i].contains(targets[j]) || targets[j].contains(targets[i])) continue;
    const a = R[i], b = R[j];
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const gx = Math.max(b.left - a.right, a.left - b.right), gy = Math.max(b.top - a.bottom, a.top - b.bottom);
    if ((oy > 0 && gx < 11.5) || (ox > 0 && gy < 11.5)) out.tight.push(`${label(targets[i])} / ${label(targets[j])}`);
  }
  document.querySelectorAll('main *').forEach((el) => {
    if (!shown(el) || el.closest('svg')) return;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && parseFloat(getComputedStyle(el).fontSize) < 21.9) out.tiny.push(label(el));
  });
  out.wide = document.documentElement.scrollWidth > window.innerWidth + 1 || document.body.scrollWidth > window.innerWidth + 1;
  out.running = document.getAnimations().filter((a) => a.playState === 'running').length;
  out.tall = document.documentElement.scrollHeight > window.innerHeight + 1;
  return out;
};

/* Answer the question on screen from inside the page: right, or wrong. Swap needs the plain words tapped first. */
const ANSWER = (right) => {
  const { q } = window.WW.app.current(), $ = (x) => document.querySelector(x), $$ = (x) => [...document.querySelectorAll(x)];
  if (q.kind === 'match') {
    for (const id of q.left) {
      if (q.locked[id]) continue;
      const other = q.right.find((x) => x !== id && !q.locked[x]);
      $(`.col.phrases [data-id="${id}"]`).click(); $(`.col.meanings [data-id="${right ? id : other}"]`).click();
      if (!right) return;
    }
    return;
  }
  if (q.kind === 'less') {
    $$('.less .tile.out').forEach((b) => b.click());
    const keep = right ? q.keep : [0, 1, 2].find((i) => i !== q.keep);
    [0, 1, 2].filter((i) => i !== keep).forEach((i) => $(`.less .tile[data-i="${i}"]`).click());
    $('#primary').click();
    return;
  }
  if (q.kind === 'rung') {
    q.rows.forEach((row, i) => { const label = right ? row.label : q.labels.find((l) => l !== row.label); $(`.rungrow[data-i="${i}"] .tile.lab[data-label="${label}"]`).click(); });
    $('#primary').click();
    return;
  }
  let k = 0; while ($('.line .tile') && k++ < 30) $('.line .tile').click();
  if (q.kind === 'swap' || q.kind === 'scene' || q.kind === 'senses') {
    if (q.kind === 'swap' && $('.tiles').hidden) $('.plain').click();
    const i = right ? q.right : q.tiles.findIndex((_, n) => n !== q.right && !$(`.tile[data-i="${n}"]`).disabled);
    $(`.tile.phrase[data-i="${i}"]`).click();
  } else {
    const order = q.kind === 'story' ? q.answer : q.chunks;
    for (const t of (right ? order : order.slice().reverse())) $$('.tray .tile').find((b) => b.dataset.token === t).click();
  }
  const c = $('#primary'); if (c) c.click();
};

function compare(name, buf) {
  const file = join(BASE, name + '.png');
  if (UPDATE || !existsSync(file)) {
    if (!UPDATE) { fail(`${name}: no baseline (run npm run test:visual:update)`); return; }
    writeFileSync(file, buf); return;
  }
  const a = PNG.sync.read(readFileSync(file)), b = PNG.sync.read(buf);
  if (a.width !== b.width || a.height !== b.height) { fail(`${name}: size changed ${a.width}x${a.height} to ${b.width}x${b.height}`); return; }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  if (n > a.width * a.height * 0.0005) { mkdirSync(DIFF, { recursive: true }); writeFileSync(join(DIFF, name + '.png'), PNG.sync.write(diff)); fail(`${name}: ${n} pixels differ (see test/visual/diffs)`); }
}

async function openPage(browser, vp, { progress = null, reduced = true, url, dark = true, howto = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: vp[1], height: vp[2] }, deviceScaleFactor: 1, locale: 'en-GB', reducedMotion: reduced ? 'reduce' : 'no-preference', colorScheme: dark ? 'dark' : 'light', hasTouch: true });
  if (!howto) await ctx.addInitScript(() => { window.WW_NO_HOWTO = true; });
  if (progress) await ctx.addInitScript((p) => localStorage.setItem('ww.progress', JSON.stringify(p)), progress);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1|file:|data:)/.test(r.url())) errs.push('outside request ' + r.url()); });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return { page, ctx, errs };
}

async function snap(page, vp, name, tag, { reduced = true } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(60);
  const id = `${vp[0]}-${name}`;
  const a = await page.evaluate(AUDIT);
  if (a.small.length) fail(`${id}: touch target under 56 px: ${a.small.join('; ')}`);
  if (a.tight.length) fail(`${id}: targets less than 12 px apart: ${a.tight.slice(0, 4).join('; ')}`);
  if (a.tiny.length) fail(`${id}: text under 22 px: ${[...new Set(a.tiny)].join('; ')}`);
  if (a.wide) fail(`${id}: horizontal scroll`);
  if (reduced && a.running) fail(`${id}: ${a.running} animations running under reduced motion`);
  if (a.tall && vp[0] === 'phone-small') notes.push(`${id} scrolls down`);
  compare(id, await page.screenshot({ fullPage: false }));
  return a;
}

const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/index.html?seed=7`;
const browser = await chromium.launch();
let shots = 0;

for (const vp of VIEWPORTS) {
  /* A new child: Welcome, Home with locked stones, Learn card, Swap in both stages, a wrong answer, then the answer shown. */
  {
    const { page, ctx, errs } = await openPage(browser, vp, { url });
    await snap(page, vp, 'welcome'); shots++;
    await page.click('button.primary');
    await snap(page, vp, 'home-new'); shots++;
    await page.click('[data-zone="idioms"]');
    await snap(page, vp, 'home-idioms'); shots++;
    await page.click('[data-level="9"]');
    await snap(page, vp, 'learn-9'); shots++;
    await page.click('button.primary');
    await snap(page, vp, 'round-9-swap'); shots++;
    // A Junior class: Words zone only, bigger buttons.
    await page.evaluate(() => { window.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true }); window.WW.app.applyJunior(); });
    await page.click('[aria-label="Home"]');
    await snap(page, vp, 'junior-home'); shots++;
    await page.click('[data-level="17"]');
    await snap(page, vp, 'junior-learn'); shots++;
    await page.click('button.primary');
    await snap(page, vp, 'junior-swap'); shots++;
    // Trailblazer: every Words level done, so Feelings and Idioms open and the badge shows.
    await page.evaluate(() => { const p = window.WW.u.load(); for (let l = 17; l <= 22; l++) p.levels[l] = { done: true, stars: 3 }; window.WW.u.save(); window.WW.app.applyJunior(); });
    await page.click('[aria-label="Home"]');
    await snap(page, vp, 'trailblazer-home'); shots++;
    await page.evaluate(() => { window.WW.net.forgetClass(); window.WW.app.applyJunior(); });
    await page.goto(url);
    await page.click('button.primary');
    await page.click('[data-zone="feelings"]');
    await page.click('[data-level="1"]');
    await snap(page, vp, 'learn-1'); shots++;
    await page.click('button.primary');
    await snap(page, vp, 'round-1-swap'); shots++;
    await page.click('.btn.help');
    await snap(page, vp, 'help-swap'); shots++;
    await page.click('#help-close');
    await page.evaluate(() => { window.WW_IDLE_MS = 250; document.querySelector('.plain').dispatchEvent(new Event('pointerdown', { bubbles: true })); });
    await page.waitForTimeout(500);
    await snap(page, vp, 'glow-swap'); shots++;
    await page.evaluate(() => { window.WW_IDLE_MS = 8000; });
    await page.click('.plain');
    await snap(page, vp, 'round-1-swap-pick'); shots++;
    await page.evaluate(ANSWER, false);
    await snap(page, vp, 'round-1-nearly'); shots++;
    await page.evaluate(ANSWER, false);
    await snap(page, vp, 'round-1-look'); shots++;
    errs.forEach((e) => fail(`${vp[0]}: ${e}`));
    await ctx.close();
  }
  /* A child who has played: a whole first round of Level 7 (all five activities), the end screen, Phrase Book, a card, About. */
  {
    const { page, ctx, errs } = await openPage(browser, vp, { url, progress: PROGRESS });
    await page.click('button.primary');
    await snap(page, vp, 'home-played'); shots++;
    await page.click('[data-level="7"]'); await page.click('button.primary');
    for (let i = 0; i < 5; i++) {
      const kind = await page.evaluate(() => window.WW.app.current().q.kind);
      await snap(page, vp, `round-7-${i}-${kind}`); shots++;
      if (i === 3) { await page.click('.btn.help'); await snap(page, vp, 'help-build'); shots++; await page.click('#help-close'); }
      if (i === 3) { await page.evaluate(ANSWER, false); await snap(page, vp, 'round-7-build-nearly'); shots++; }
      await page.evaluate(ANSWER, true);
      await snap(page, vp, `round-7-${i}-${kind}-done`); shots++;
      await page.click('#primary');
    }
    await snap(page, vp, 'round-end'); shots++;
    await page.getByRole('button', { name: 'Phrase Book' }).click();
    await snap(page, vp, 'phrase-book'); shots++;
    await page.click('.pcard.got >> nth=0');
    await snap(page, vp, 'phrase-card'); shots++;
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Home', exact: true }).last().click();
    await page.getByRole('button', { name: 'About' }).click();
    await snap(page, vp, 'about'); shots++;
    errs.forEach((e) => fail(`${vp[0]}: ${e}`));
    await ctx.close();
  }
  /* The Use it wisely card at the end of Level 2, and a Practise round. */
  {
    const { page, ctx, errs } = await openPage(browser, vp, { url, progress: { ...PROGRESS, levels: { 1: { done: true, stars: 2 } }, wisely: {}, cards: {} } });
    await page.click('button.primary'); await page.click('[data-level="2"]'); await page.click('button.primary');
    for (let i = 0; i < 5; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
    await snap(page, vp, 'end-wisely'); shots++;
    await page.getByRole('button', { name: 'Home', exact: true }).last().click();
    await page.getByRole('button', { name: 'Practise' }).click();
    await snap(page, vp, 'practise'); shots++;
    errs.forEach((e) => fail(`${vp[0]}: ${e}`));
    await ctx.close();
  }
}

/* Less is more: the last question of a repeat round (rounds = 2 puts it in that slot). */
for (const vp of VIEWPORTS) {
  const { page, ctx, errs } = await openPage(browser, vp, { url, progress: { ...PROGRESS, rounds: 2, levels: { 1: { done: true, stars: 2 }, 2: { done: true, stars: 2 } } } });
  await page.click('button.primary'); await page.click('[data-level="2"]'); await page.click('button.primary');
  for (let i = 0; i < 4; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
  const kind = await page.evaluate(() => window.WW.app.current().q.kind);
  if (kind !== 'less') fail(`${vp[0]}: expected Less is more as the fifth question, got ${kind}`);
  else {
    await snap(page, vp, 'less-start'); shots++;
    await page.click('.btn.help'); await snap(page, vp, 'help-less'); shots++; await page.click('#help-close');
    await page.click('.less .tile[data-i="0"]');
    await snap(page, vp, 'less-one-out'); shots++;
    const keep = await page.evaluate(() => window.WW.app.current().q.keep);
    const wrongKeep = [0, 1, 2].find((i) => i !== keep && i !== 0) ?? 1;
    await page.evaluate((k) => { /* leave a wrong sentence standing */ document.querySelectorAll('.less .tile.out').forEach((b) => b.click()); const rm = [0, 1, 2].filter((i) => i !== k); rm.forEach((i) => document.querySelector(`.less .tile[data-i="${i}"]`).click()); }, wrongKeep);
    await page.click('#primary');
    await snap(page, vp, 'less-nearly'); shots++;
    await page.evaluate(ANSWER, true);
    await snap(page, vp, 'less-done'); shots++;
  }
  errs.forEach((e) => fail(`${vp[0]}: ${e}`));
  await ctx.close();
}

/* Show It and Show Me (v0.7): Home, Learn, Tell/idiom/show, Which sense, the Phrase Book card with its ladder, Show Me for a Junior class. */
const SHOW_DONE = Object.fromEntries([23, 24, 25, 26].map((l) => [l, { done: true, stars: 2 }]));
const SHOW_CARDS = Object.fromEntries(['V1-01', 'V1-02', 'V1-04', 'V4-01', 'V4-02'].map((id) => [id, 1]));
for (const vp of VIEWPORTS) {
  const { page, ctx, errs } = await openPage(browser, vp, { url, progress: { ...PROGRESS, levels: { ...PROGRESS.levels, ...SHOW_DONE }, cards: { ...CARDS, ...SHOW_CARDS }, rounds: 2 } });
  await page.click('button.primary');
  await page.click('[data-zone="show"]');
  await snap(page, vp, 'home-show'); shots++;
  await page.click('[data-level="26"]');
  await snap(page, vp, 'learn-26'); shots++;
  await page.click('button.primary');
  await snap(page, vp, 'show-swap'); shots++;
  for (let i = 0; i < 4; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
  const kind = await page.evaluate(() => window.WW.app.current().q.kind);
  if (kind !== 'rung') fail(`${vp[0]}: expected Tell, idiom or show? as the fifth question, got ${kind}`);
  else {
    await snap(page, vp, 'show-rung'); shots++;
    await page.click('.btn.help'); await snap(page, vp, 'help-rung'); shots++; await page.click('#help-close');
    await page.evaluate(ANSWER, false);
    await snap(page, vp, 'show-rung-nearly'); shots++;
    await page.evaluate(ANSWER, true);
    await snap(page, vp, 'show-rung-done'); shots++;
  }
  await page.click('[aria-label="Home"]');
  await page.evaluate(() => { const p = window.WW.u.load(); p.rounds = 3; window.WW.u.save(); });
  await page.click('[data-level="26"]'); await page.click('button.primary');
  for (let i = 0; i < 4; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
  const kind2 = await page.evaluate(() => window.WW.app.current().q.kind);
  if (kind2 !== 'senses') fail(`${vp[0]}: expected Which sense? as the fifth question, got ${kind2}`);
  else {
    await snap(page, vp, 'show-senses'); shots++;
    await page.evaluate(ANSWER, false);
    await snap(page, vp, 'show-senses-nearly'); shots++;
    await page.evaluate(ANSWER, true);
    await snap(page, vp, 'show-senses-done'); shots++;
  }
  await page.click('[aria-label="Home"]');
  await page.getByRole('button', { name: 'Phrase Book' }).click();
  await page.click('.pcard.got[data-id="V1-01"]');
  await snap(page, vp, 'show-card'); shots++;
  // Show Me, for a Junior class
  await page.evaluate(() => { window.WW.net.saveClass({ code: 'ABCDEF', name: 'P2 Rose', junior: true }); window.WW.app.applyJunior(); const p = window.WW.u.load(); p.levels[29] = { done: true, stars: 2 }; p.rounds = 2; window.WW.u.save(); });
  await page.click('[aria-label="Home"]');
  await page.click('[data-zone="showjr"]');
  await snap(page, vp, 'showme-home'); shots++;
  await page.click('[data-level="30"]'); await page.click('button.primary');
  await snap(page, vp, 'showme-swap'); shots++;
  for (let i = 0; i < 4; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
  await snap(page, vp, 'showme-rung'); shots++;
  errs.forEach((e) => fail(`${vp[0]}: ${e}`));
  await ctx.close();
}

/* v0.8: the book friend, Continue, the first-time how-to card, and a long question with Check kept on screen. */
const PET_CARDS = Object.fromEntries(Array.from({ length: 52 }, (_, i) => [`F${Math.floor(i / 10) + 1}-${String((i % 10) + 1).padStart(2, '0')}`, 1]));
for (const vp of VIEWPORTS) {
  const { page, ctx, errs } = await openPage(browser, vp, { url, progress: { ...PROGRESS, cards: { ...PET_CARDS, 'I1-01': 1 }, pet: { c: 2, w: 'heart', set: true } } });
  await page.click('button.primary');
  await snap(page, vp, 'home-v8'); shots++;
  await page.click('.pet-btn');
  await snap(page, vp, 'pet'); shots++;
  await page.click('.swatch.sw1');
  await page.click('[data-acc="heart"]');
  await snap(page, vp, 'pet-changed'); shots++;
  await page.click('[aria-label="Home"]');
  await page.click('#continue'); await snap(page, vp, 'continue-learn'); shots++;
  errs.forEach((e) => fail(`${vp[0]}: ${e}`));
  await ctx.close();
  const fresh = await openPage(browser, vp, { url, howto: true, progress: { v: 1, levels: {}, cards: {}, missed: {}, seen: {}, wisely: {}, rounds: 0 } });
  await fresh.page.click('button.primary');
  await fresh.page.click('[data-level="1"]'); await fresh.page.click('button.primary');
  await snap(fresh.page, vp, 'howto-auto'); shots++;
  fresh.errs.forEach((e) => fail(`${vp[0]}: ${e}`));
  await fresh.ctx.close();
}

/* Class screens: the code, the name tiles, and Home with a name chip. The server is faked, so the pictures never depend on it. */
for (const vp of VIEWPORTS) {
  const { page, ctx, errs } = await openPage(browser, vp, { url });
  const pupils = ['Aisha Binte Omar', 'Mei Tan', 'Raj Singh', 'Siti', 'Wei Jie', 'Zara', 'Arun', 'Chloe'].map((name, i) => ({ id: i + 1, name }));
  const reply = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/class', (r) => reply(r, { className: 'P5 Kindness', pupils }));
  await page.route('**/api/login', (r) => reply(r, { token: 'x', pupil: pupils[1] }));
  await page.route('**/api/progress', (r) => reply(r, { progress: PROGRESS }));
  await page.route('**/api/round', (r) => reply(r, { ok: true }));
  await page.getByRole('button', { name: 'My class' }).click();
  await snap(page, vp, 'class-code'); shots++;
  await page.fill('.code-input', 'ABC234'); await page.click('button[type="submit"]');
  await page.waitForSelector('.btn.name');
  await snap(page, vp, 'class-names'); shots++;
  await page.click('.btn.name >> nth=1');
  await page.waitForSelector('[data-level="1"]');
  await snap(page, vp, 'class-home'); shots++;
  errs.forEach((e) => fail(`${vp[0]}: ${e}`));
  await ctx.close();
}

/* Motion is on when the device allows it, and off when it asks for reduced motion. */
{
  const vp = VIEWPORTS[1] || VIEWPORTS[0];
  const on = await openPage(browser, vp, { url, reduced: false });
  await on.page.click('button.primary'); await on.page.click('[data-level="1"]');
  const running = await on.page.evaluate(() => document.getAnimations().length);
  if (!running) fail('motion test: no animations on the Learn card even with motion allowed (the reduced-motion check would prove nothing)');
  await on.ctx.close();
  const off = await openPage(browser, vp, { url, reduced: true });
  await off.page.click('button.primary'); await off.page.click('[data-level="1"]');
  const still = await off.page.evaluate(() => document.getAnimations().length);
  if (still) fail(`motion test: ${still} animations with reduced motion`);
  await off.ctx.close();
}

/* The theme stays light when the device is in dark mode (every screenshot above used a dark-mode device). */
{
  const { page, ctx } = await openPage(browser, VIEWPORTS[1] || VIEWPORTS[0], { url, dark: true });
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (bg !== 'rgb(255, 248, 231)') fail('light theme: body background is ' + bg);
  await ctx.close();
}

/* Real keyboard, no mouse: Tab shows a focus ring, Enter and Space play a whole Level 1 round. */
{
  const { page, ctx, errs } = await openPage(browser, VIEWPORTS[1] || VIEWPORTS[0], { url });
  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { tag: document.activeElement.tagName, w: s.outlineWidth, st: s.outlineStyle }; });
  if (ring.tag !== 'BUTTON' || ring.st === 'none' || parseFloat(ring.w) < 3) fail('keyboard: no clear focus ring after Tab ' + JSON.stringify(ring));
  await page.evaluate(() => document.querySelector('button.primary').focus());
  await page.keyboard.press('Enter');
  await page.evaluate(() => document.querySelector('[data-level="1"]').focus());
  await page.keyboard.press('Space');
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Play').focus());
  await page.keyboard.press('Enter');
  for (let i = 0; i < 5; i++) {
    /* Answer by real key presses on the real buttons. */
    const q = await page.evaluate(() => { const c = window.WW.app.current().q; return { kind: c.kind, right: c.right, answer: c.answer, chunks: c.chunks, left: c.left }; });
    const press = async (sel) => { await page.evaluate((x) => document.querySelector(x).focus(), sel); await page.keyboard.press('Enter'); };
    if (q.kind === 'match') {
      for (const id of q.left) { await press(`.col.phrases [data-id="${id}"]`); await press(`.col.meanings [data-id="${id}"]`); }
    } else if (q.kind === 'swap' || q.kind === 'scene') {
      if (q.kind === 'swap') await press('.plain');
      await press(`.tile.phrase[data-i="${q.right}"]`);
      await page.evaluate(() => document.querySelector('#primary').focus()); await page.keyboard.press('Space');
    } else {
      for (const t of (q.kind === 'story' ? q.answer : q.chunks)) {
        await page.evaluate((tok) => [...document.querySelectorAll('.tray .tile')].find((b) => b.dataset.token === tok).focus(), t);
        await page.keyboard.press('Enter');
      }
      await page.evaluate(() => document.querySelector('#primary').focus()); await page.keyboard.press('Space');
    }
    await page.evaluate(() => document.querySelector('#primary').focus());
    await page.keyboard.press('Space');
  }
  const screen = await page.evaluate(() => document.querySelector('main').dataset.screen);
  if (screen !== 'end') fail('keyboard: round did not finish, on ' + screen);
  errs.forEach((e) => fail('keyboard: ' + e));
  await ctx.close();
}

/* Opened straight from a folder, no server. */
{
  const file = pathToFileURL(join(HERE, '..', '..', 'public', 'index.html')).href + '?seed=7';
  const { page, ctx, errs } = await openPage(browser, VIEWPORTS[1] || VIEWPORTS[0], { url: file });
  await page.click('button.primary'); await page.click('[data-level="1"]'); await page.click('button.primary');
  const screen = await page.evaluate(() => document.querySelector('main').dataset.screen);
  if (screen !== 'round') fail('file://: could not reach a round, on ' + screen);
  const font = await page.evaluate(() => document.fonts.check('22px Andika'));
  if (!font) fail('file://: Andika did not load');
  errs.forEach((e) => fail('file://: ' + e));
  await ctx.close();
}

await browser.close(); server.close();
console.log(`${shots} screens checked at ${VIEWPORTS.length} sizes. ${UPDATE ? 'Baselines written.' : 'Compared with baselines.'}`);
if (notes.length) console.log('Needs a scroll on the smallest phone (fine, but worth knowing):\n  ' + notes.join('\n  '));
if (failures.length) { console.error('VISUAL SUITE FAILED\n' + failures.map((f) => ' - ' + f).join('\n')); process.exit(1); }
console.log('Visual suite passed.');
