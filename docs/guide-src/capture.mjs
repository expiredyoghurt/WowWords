import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const P = '/home/claude/ww/wow-words';
const require = createRequire(P + '/');
const { chromium } = require('playwright');
const { makeEnv } = await import(P + '/test/helpers/d1.mjs');
const worker = (await import(P + '/src/index.js')).default;
const OUT = new URL('./shots/', import.meta.url).pathname;
const { env } = makeEnv();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const root = P + '/public';
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await worker.fetch(new Request('http://127.0.0.1' + req.url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  try { let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = normalize(join(root, p)); res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }).end(await readFile(f)); }
  catch { res.writeHead(404).end('no'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}`;
const call = async (m, p, b, t) => { const r = await fetch(url + p, { method: m, headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return r.json(); };

/* ---- seed a realistic class through the real API ---- */
const admin = (await call('POST', '/api/teacher/login', { username: 'admin', password: 'admin-pass-123' })).token;
const cls = (await call('POST', '/api/t/classes', { name: '5 Kindness' }, admin)).class;
const names = ['Aisyah', 'Daniel', 'Hui Min', 'Jun Hao', 'Kai', 'Mei', 'Nora', 'Priya', 'Raj', 'Su Lin', 'Wei Jie', 'Zara'];
await call('POST', `/api/t/classes/${cls.id}/pupils`, { names }, admin);
await call('POST', '/api/t/classes', { name: '5 Courage' }, admin);
const items = []; for (let l = 1; l <= 8; l++) for (let n = 1; n <= 10; n++) items.push(`F${l}-${String(n).padStart(2, '0')}`);
const hard = new Set(['F2-05', 'F4-03', 'F4-02', 'F7-06', 'F3-04', 'F5-06', 'F8-09']);
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const login = await call('POST', '/api/class', { code: cls.code });
let rid = 1000;
for (const [pi, p] of login.pupils.entries()) {
  const tok = (await call('POST', '/api/login', { code: cls.code, pupilId: p.id })).token;
  const upTo = [8, 6, 5, 7, 3, 4, 8, 2, 6, 5, 3, 1][pi];
  for (let l = 1; l <= upTo; l++) for (let r = 0; r < 2; r++) {
    const ids = items.filter((i) => +i[1] === l).sort(() => rnd() - .5).slice(0, 7);
    const results = ids.map((id) => { const miss = rnd() < (hard.has(id) ? .65 : .15); return { id, level: l, first: !miss, revealed: miss && rnd() < .4, kind: ['swap', 'match', 'scene', 'build', 'story'][Math.floor(rnd() * 5)] }; });
    await call('POST', '/api/round', { rid: 'seed-round-' + rid++, mode: 'level', level: l, stars: 1 + Math.floor(rnd() * 3), results }, tok);
  }
}
await call('POST', '/api/t/teachers', { name: 'Ms Tan', username: 'ms.tan' }, admin);
const jcls = (await call('POST', '/api/t/classes', { name: '2 Rose' }, admin)).class;
await call('PATCH', `/api/t/classes/${jcls.id}`, { junior: true }, admin);
await call('POST', `/api/t/classes/${jcls.id}/pupils`, { names: ['Alya', 'Ben', 'Chloe', 'Dev', 'Ella'] }, admin);
{
  const jl = await call('POST', '/api/class', { code: jcls.code });
  const upTo = { Alya: 22, Ben: 19, Chloe: 18, Dev: 17, Ella: 20 };
  for (const p of jl.pupils) {
    const tok = (await call('POST', '/api/login', { code: jcls.code, pupilId: p.id })).token;
    for (let l = 17; l <= upTo[p.name]; l++) {
      const ids = Array.from({ length: 10 }, (_, i) => `W${l - 16}-${String(i + 1).padStart(2, '0')}`).sort(() => rnd() - .5).slice(0, 7);
      const results = ids.map((id) => { const miss = rnd() < .2; return { id, level: l, first: !miss, revealed: false, kind: ['swap', 'match', 'scene', 'build', 'story'][Math.floor(rnd() * 5)] }; });
      await call('POST', '/api/round', { rid: 'seed-round-' + rid++, mode: 'level', level: l, stars: 1 + Math.floor(rnd() * 3), results }, tok);
    }
    if (p.name === 'Alya') { // a Trailblazer has also started Feelings
      const results = Array.from({ length: 6 }, (_, i) => ({ id: `F1-0${i + 1}`, level: 1, first: i % 3 !== 0, revealed: false, kind: 'swap' }));
      await call('POST', '/api/round', { rid: 'seed-round-' + rid++, mode: 'level', level: 1, stars: 2, results }, tok);
    }
  }
}

const browser = await chromium.launch();
const mk = async (w, h, dpr, extra = {}) => { const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: 'en-GB', colorScheme: 'light', reducedMotion: 'reduce', hasTouch: w < 700, ...extra }); await ctx.addInitScript(() => { window.WW_NO_HOWTO = true; }); const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', e.message)); return { ctx, page }; };
const shot = async (page, name, opts = {}) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150); await page.screenshot({ path: OUT + name + '.png', ...opts }); };

/* ---- teacher / admin (desktop) ---- */
{
  const { ctx, page } = await mk(1180, 760, 1.5);
  await page.goto(url + '/teacher.html');
  await shot(page, 't-login');
  await page.fill('#user', 'admin'); await page.fill('#pass', 'admin-pass-123');
  await page.click('button.primary');
  await page.waitForSelector('text=Your classes'); await shot(page, 't-classes');
  await page.click('button[aria-label="Open 5 Kindness"]');
  await page.waitForSelector('text=Class heat map'); await page.waitForTimeout(300);
  await shot(page, 't-class-top', { clip: { x: 0, y: 0, width: 1180, height: 760 } });
  await shot(page, 't-class-full', { fullPage: true });
  await page.locator('section[aria-labelledby="h-progress"]').screenshot({ path: OUT + 't-progress.png' });
  await page.locator('section[aria-labelledby="h-heat"]').screenshot({ path: OUT + 't-heat.png' });
  const add = page.locator('section[aria-labelledby="h-add"]'); await add.scrollIntoViewIfNeeded();
  await page.fill('textarea', '1. Aisyah\n2. Ben Lim\n3. Charlotte\n4. Mei T.');
  await page.click('text=Preview'); await page.waitForTimeout(400);
  await add.screenshot({ path: OUT + 't-add.png' });
  await page.click('text=Class code card'); await page.waitForSelector('.print-card'); await page.evaluate(() => { const u = document.querySelector('.print-card .url'); if (u) u.textContent = 'https://your-wow-words-site.example/'; }); await shot(page, 't-card');
  await page.click('nav >> text=Teachers'); await page.waitForSelector('text=Teacher accounts'); await page.waitForTimeout(300);
  await shot(page, 't-teachers');
  await page.click('nav >> text=Password'); await page.waitForTimeout(300); await shot(page, 't-password');
  await ctx.close();
}
{ // the Junior class on the teacher page
  const { ctx, page } = await mk(1180, 760, 1.5);
  await page.goto(url + '/teacher.html');
  await page.fill('#user', 'admin'); await page.fill('#pass', 'admin-pass-123'); await page.click('button.primary');
  await page.waitForSelector('text=Your classes'); await shot(page, 't-classes-junior');
  await page.click('button[aria-label="Open 2 Rose"]');
  await page.waitForSelector('text=Class heat map'); await page.waitForTimeout(300);
  await shot(page, 't-junior-top', { clip: { x: 0, y: 0, width: 1180, height: 560 } });
  await page.locator('section[aria-labelledby="h-progress"]').screenshot({ path: OUT + 't-junior-progress.png' });
  await ctx.close();
}
console.log('CODE', cls.code);

/* ---- pupil (phone) ---- */
const ANSWER = (right) => {
  const { q } = window.WW.app.current(), $ = (x) => document.querySelector(x), $$ = (x) => [...document.querySelectorAll(x)];
  if (q.kind === 'match') { for (const id of q.left) { if (q.locked[id]) continue; const other = q.right.find((x) => x !== id && !q.locked[x]); $(`.col.phrases [data-id="${id}"]`).click(); $(`.col.meanings [data-id="${right ? id : other}"]`).click(); if (!right) return; } return; }
  if (q.kind === 'less') { $$('.less .tile.out').forEach((b) => b.click()); const keep = right ? q.keep : [0, 1, 2].find((i) => i !== q.keep); [0, 1, 2].filter((i) => i !== keep).forEach((i) => $(`.less .tile[data-i="${i}"]`).click()); $('#primary').click(); return; }
  let k = 0; while ($('.line .tile') && k++ < 30) $('.line .tile').click();
  if (q.kind === 'swap' || q.kind === 'scene') { if (q.kind === 'swap' && $('.tiles').hidden) $('.plain').click(); const i = right ? q.right : q.tiles.findIndex((_, n) => n !== q.right && !$(`.tile[data-i="${n}"]`).disabled); $(`.tile.phrase[data-i="${i}"]`).click(); }
  else { const order = q.kind === 'story' ? q.answer : q.chunks; for (const t of (right ? order : order.slice().reverse())) $$('.tray .tile').find((b) => b.dataset.token === t).click(); }
  const c = $('#primary'); if (c) c.click();
};
const PROG = { v: 1, mute: false, calm: false, levels: Object.fromEntries([1, 2, 3, 4, 5, 6].map((l) => [l, { done: true, stars: l === 5 ? 3 : 2 }])), cards: Object.fromEntries(['F1-01', 'F1-02', 'F1-04', 'F2-01', 'F2-03', 'F3-02', 'F4-05', 'F5-01', 'F6-02', 'F6-07', 'F1-03', 'F2-08'].map((id) => [id, 1])), missed: {}, seen: { swap: 1, match: 1, scene: 1, build: 1, story: 1 }, wisely: { 2: true, 5: true }, rounds: 2 };
{ // class sign-in journey
  const { ctx, page } = await mk(390, 844, 2); await page.goto(url + '/');
  await shot(page, 'p-welcome');
  await page.click('text=My class'); await shot(page, 'p-code');
  await page.fill('.code-input', cls.code); await page.click('button:has-text("Go")'); await page.waitForSelector('.btn.name');
  await shot(page, 'p-names');
  await page.click('.btn.name >> text=Mei'); await page.waitForSelector('[data-level="1"]'); await shot(page, 'p-home-new');
  await page.click('[data-level="1"]'); await shot(page, 'p-learn');
  await page.click('button.primary'); await shot(page, 'p-swap-1');
  await page.click('.btn.help'); await shot(page, 'p-help');
  await page.click('#help-close'); await page.click('.plain'); await shot(page, 'p-swap-2');
  await page.evaluate(ANSWER, false); await shot(page, 'p-hint');
  await page.evaluate(ANSWER, true); await shot(page, 'p-right');
  await ctx.close();
}
{ // seeded guest: every activity, end, book, about
  const { ctx, page } = await mk(390, 844, 2, {}); await ctx.addInitScript((p) => localStorage.setItem('ww.progress', JSON.stringify(p)), { ...PROG, rounds: 0 });
  await page.goto(url + '/'); await page.click('button.primary'); await shot(page, 'p-home');
  await page.click('[data-level="7"]'); await page.click('button.primary');
  for (let i = 0; i < 5; i++) {
    const k = await page.evaluate(() => window.WW.app.current().q.kind);
    if (k === 'swap') { await page.click('.plain'); }
    await shot(page, 'p-act-' + k);
    if (k === 'build') { await page.evaluate(ANSWER, false); await shot(page, 'p-build-hint'); }
    await page.evaluate(ANSWER, true); await page.click('#primary');
  }
  await shot(page, 'p-end');
  await page.getByRole('button', { name: 'Phrase Book' }).click(); await shot(page, 'p-book');
  await page.click('.pcard.got >> nth=0'); await shot(page, 'p-card');
  await page.getByRole('button', { name: 'Back' }).click(); await page.getByRole('button', { name: 'Home', exact: true }).last().click();
  await page.getByRole('button', { name: 'About' }).click(); await shot(page, 'p-about');
  await ctx.close();
}
{ // less is more
  const { ctx, page } = await mk(390, 844, 2); await ctx.addInitScript((p) => localStorage.setItem('ww.progress', JSON.stringify(p)), { ...PROG, rounds: 2, levels: { 1: { done: true, stars: 2 }, 2: { done: true, stars: 2 } } });
  await page.goto(url + '/'); await page.click('button.primary'); await page.click('[data-level="2"]'); await page.click('button.primary');
  for (let i = 0; i < 4; i++) { await page.evaluate(ANSWER, true); await page.click('#primary'); }
  await shot(page, 'p-act-less'); await page.click('.less .tile[data-i="0"]'); await shot(page, 'p-less-out');
  await ctx.close();
}
{ // zones in a regular class
  const { ctx, page } = await mk(390, 844, 2); await ctx.addInitScript((p) => localStorage.setItem('ww.progress', JSON.stringify(p)), { ...PROG, rounds: 0 });
  await page.goto(url + '/'); await page.click('button.primary');
  await page.click('[data-zone="idioms"]'); await shot(page, 'p-zone-idioms');
  await page.click('[data-zone="words"]'); await shot(page, 'p-zone-words');
  await ctx.close();
}
const JPROG = (n) => ({ v: 1, mute: true, calm: true, levels: Object.fromEntries(Array.from({ length: n }, (_, i) => [17 + i, { done: true, stars: 2 }])), cards: Object.fromEntries(['W1-01', 'W1-02', 'W1-03', 'W2-01', 'W2-04'].map((id) => [id, 1])), missed: {}, seen: { swap: 1, match: 1, scene: 1, build: 1, story: 1 }, wisely: {}, rounds: 3 });
const asJunior = async (page) => { await page.evaluate((c) => { window.WW.net.saveClass({ code: c, name: '2 Rose', junior: true }); window.WW.app.applyJunior(); }, jcls.code); await page.click('button.primary'); await page.waitForSelector('.btn.name'); await page.click('text=Just try it'); await page.waitForSelector('[data-level="17"]'); };
{ // a Junior pupil: Words only, big buttons, read aloud
  const { ctx, page } = await mk(390, 844, 2); await ctx.addInitScript((p) => { localStorage.setItem('ww.progress', JSON.stringify(p)); }, JPROG(2));
  await page.goto(url + '/'); await asJunior(page); await shot(page, 'p-junior-home');
  await page.click('[data-level="19"]'); await page.click('button.primary'); await page.waitForTimeout(300); await shot(page, 'p-junior-q');
  await ctx.close();
}
{ // the Trailblazer moment
  const { ctx, page } = await mk(390, 844, 2); await ctx.addInitScript((p) => { localStorage.setItem('ww.progress', JSON.stringify(p)); }, JPROG(5));
  await page.goto(url + '/'); await asJunior(page);
  await page.click('[data-level="22"]'); await page.click('button.primary');
  for (let i = 0; i < 5; i++) {
    const k = await page.evaluate(() => window.WW.app.current().q.kind);
    if (k === 'swap') { await page.click('.plain'); }
    await page.evaluate(ANSWER, true); await page.click('#primary');
  }
  await page.waitForSelector('.trail'); await page.waitForTimeout(700); await shot(page, 'p-trail-end', { fullPage: true });
  await page.getByRole('button', { name: 'Home', exact: true }).last().click(); await page.waitForSelector('.badge-chip'); await shot(page, 'p-trail-home');
  await ctx.close();
}
await browser.close(); server.close();
