import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const P = '/home/claude/build/wow-words';
const require = createRequire('/home/claude/.npm-global/lib/node_modules/x.js');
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
const old = (await call('POST', '/api/t/classes', { name: '4 Old Class' }, admin)).class; await call('POST', `/api/t/classes/${old.id}/pupils`, { names: ['Sam', 'Tia'] }, admin); await call('PATCH', `/api/t/classes/${old.id}`, { archived: true }, admin);
await call('POST', '/api/t/classes', { name: '5 Courage' }, admin);
const items = []; for (let l = 1; l <= 8; l++) for (let n = 1; n <= 10; n++) items.push(`F${l}-${String(n).padStart(2, '0')}`);
const hard = new Set(['F2-05', 'F4-03', 'F4-02', 'F7-06', 'F3-04', 'F5-06', 'F8-09']);
let seed = 5; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const login = await call('POST', '/api/class', { code: cls.code });
let rid = 1000;
for (const [pi, p] of login.pupils.entries()) {
  const tok = (await call('POST', '/api/login', { code: cls.code, pupilId: p.id })).token;
  const upTo = [8, 6, 5, 7, 3, 4, 8, 2, 6, 5, 3, 1][pi];
  const won = {}, mem = {}, lv = {}, dayNow = Math.floor((Date.now() + 8 * 3600000) / 86400000);
  for (let l = 1; l <= upTo; l++) for (let r = 0; r < 2; r++) {
    const ids = items.filter((i) => +i[1] === l).sort(() => rnd() - .5).slice(0, 7);
    const results = ids.map((id) => { const miss = rnd() < (hard.has(id) ? .65 : .15); return { id, level: l, first: !miss, revealed: miss && rnd() < .4, kind: ['swap', 'match', 'scene', 'build', 'story', 'ladder'][Math.floor(rnd() * 6)], chosen: miss ? id.replace(/-\d\d$/, '-' + String(1 + Math.floor(rnd() * 10)).padStart(2, '0')) : undefined }; });
    await call('POST', '/api/round', { rid: 'seed-round-' + rid++, mode: 'level', level: l, stars: 1 + Math.floor(rnd() * 3), results }, tok);
    lv[l] = { done: true, stars: 1 + Math.floor(rnd() * 3) };
    for (const r of results) if (r.first) { won[r.id] = 1; const ago = Math.floor(rnd() * 12), two = rnd() < .35; mem[r.id] = { b: two ? 3 : 1 + Math.floor(rnd() * 2), ld: dayNow - ago, lr: dayNow - ago, u: Date.now() - ago * 86400000, d: two ? 2 : 1, k: two ? 3 : 1, n: 2 + Math.floor(rnd() * 3), sec: two ? 1 : 0 }; }
  }
  await call('PUT', '/api/progress', { progress: { v: 1, levels: lv, cards: won, mem, lg: dayNow - 14, rounds: upTo * 2 } }, tok);
}
{ const tb = await call('GET', `/api/t/classes/${cls.id}/table`, undefined, admin); const id = (n) => tb.rows.find((r) => r.name === n).id; await call('POST', `/api/t/classes/${cls.id}/writing`, { pupilId: id('Mei'), items: ['F1-01', 'F1-04', 'F2-01'] }, admin); await call('POST', `/api/t/classes/${cls.id}/writing`, { pupilId: id('Aisyah'), items: ['F6-02'] }, admin); }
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
  await page.waitForSelector('text=Your classes'); await page.waitForSelector('text=Retention'); await page.waitForTimeout(300); await shot(page, 't-classes');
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
  await page.locator('section[aria-labelledby="h-spots"]').screenshot({ path: OUT + 't-spots.png' });
  await page.locator('section[aria-labelledby="h-data"]').screenshot({ path: OUT + 't-datanote.png' });
  await page.locator('.heatbtn >> nth=7').click(); await page.waitForSelector('.teach'); await page.waitForTimeout(200); await shot(page, 't-teach', { clip: { x: 0, y: 0, width: 1180, height: 760 } });
  await page.click('text=← Back to 5 Kindness'); await page.waitForSelector('text=Class heat map');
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

await browser.close(); server.close();
