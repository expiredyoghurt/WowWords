import test from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from '../helpers/d1.mjs';
import worker from '../../src/index.js';
import { merge, sanitize } from '../../src/progress.js';
import { VERSION } from '../../src/version.js';
import { readFileSync } from 'node:fs';

const call = async (env, method, path, body, token) => {
  const r = await worker.fetch(new Request('https://x.test' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  return { status: r.status, data: await r.json().catch(() => null) };
};

async function setup() {
  const { env, db } = makeEnv();
  const t = (await call(env, 'POST', '/api/teacher/login', { username: 'admin', password: 'admin-pass-123' })).data.token;
  const cls = (await call(env, 'POST', '/api/t/classes', { name: '5A' }, t)).data.class;
  await call(env, 'POST', `/api/t/classes/${cls.id}/pupils`, { names: ['Mei', 'Raj'] }, t);
  const login = async (name) => {
    const l = (await call(env, 'POST', '/api/class', { code: cls.code })).data;
    const p = l.pupils.find((x) => x.name === name);
    return (await call(env, 'POST', '/api/login', { code: cls.code, pupilId: p.id })).data.token;
  };
  return { env, db, t, cls, login };
}
const res = (id, first, kind = 'swap') => ({ id, level: +id[1], first, revealed: !first, kind });

test('version matches', () => assert.equal(VERSION, JSON.parse(readFileSync('package.json', 'utf8')).version));

test('rounds are recorded once, bad ids are dropped, and the table reports misses and heat', async () => {
  const { env, t, cls, login } = await setup();
  const mei = await login('Mei'), raj = await login('Raj');
  const body = { rid: 'round-0001', mode: 'level', level: 1, stars: 3, results: [res('F1-01', false), res('F1-01', false), res('F1-02', true), res('F1-03', false, 'build'), res('F1-04', false), res('X9-99', false), res('F9-01', false)] };
  assert.equal((await call(env, 'POST', '/api/round', body, mei)).data.counted, true);
  assert.equal((await call(env, 'POST', '/api/round', body, mei)).data.counted, false, 'same rid counts once');
  await call(env, 'POST', '/api/round', { rid: 'round-0002', mode: 'level', level: 2, stars: 9, results: [res('F2-01', false)] }, raj);
  const tab = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  const m = tab.rows.find((r) => r.name === 'Mei');
  assert.deepEqual(m.topMisses.map((x) => x.id), ['F1-01', 'F1-03', 'F1-04'], 'top three, most missed first, ties by id');
  assert.equal(m.topMisses[0].misses, 2);
  assert.equal(m.levels[1], 3);
  assert.ok(m.lastPlayed > 0);
  assert.equal(tab.rows.find((r) => r.name === 'Raj').levels[2], 3, 'stars are clamped to 3');
  const h1 = tab.heat.find((c) => c.id === 'F1-01');
  assert.deepEqual([h1.attempts, h1.misses, h1.pupils], [2, 2, 1]);
  assert.ok(!tab.heat.some((c) => c.id === 'F9-01' || c.id === 'X9-99'));
  assert.equal(Object.keys(tab.levels).length, 22, 'a normal class sees Feelings, Idioms and Show It (levels 1 to 16 and 23 to 28)');
  assert.equal(tab.levels[23], 'Body Language');
  assert.equal(tab.levels[9], 'Easy and Excellent');
});

test('an Idioms round is recorded under its own level and shows in the heat map', async () => {
  const { env, t, cls, login } = await setup();
  const mei = await login('Mei');
  const r = await call(env, 'POST', '/api/round', { rid: 'idiom-0001', mode: 'level', level: 9, stars: 2, results: [res('I1-01', false), res('I1-01', false), res('I1-02', true)] }, mei);
  assert.equal(r.data.counted, true);
  const tab = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  assert.equal(tab.rows.find((x) => x.name === 'Mei').levels[9], 2);
  assert.deepEqual(tab.heat.find((c) => c.id === 'I1-01') && tab.heat.find((c) => c.id === 'I1-01').misses, 2);
});

test('Junior mode: off by default, the teacher can switch it, pupils and the table follow it', async () => {
  const { env, t, cls, login } = await setup();
  assert.equal((await call(env, 'POST', '/api/class', { code: cls.code })).data.junior, false);
  const r = await call(env, 'PATCH', `/api/t/classes/${cls.id}`, { junior: true }, t);
  assert.equal(r.status, 200);
  assert.equal((await call(env, 'POST', '/api/class', { code: cls.code })).data.junior, true);
  const list = (await call(env, 'GET', '/api/t/classes', undefined, t)).data.classes.find((c) => c.id === cls.id);
  assert.equal(list.junior, true);
  const tab = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  assert.equal(tab.junior, true);
  assert.deepEqual(Object.keys(tab.levels), ['17', '18', '19', '20', '21', '22', '29', '30', '31'], 'a Junior class sees Words and Show Me');
  const mei = await login('Mei');
  const rr = await call(env, 'POST', '/api/round', { rid: 'junior-0001', mode: 'level', level: 17, stars: 3, results: [res('W1-01', true), res('W1-02', false)] }, mei);
  assert.equal(rr.data.counted, true);
  assert.equal((await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data.rows[0].ahead, false);
  // Trailblazer: finishing every Words level earns the flag, and a played Feelings level adds its column
  for (let l = 17; l <= 22; l++) await call(env, 'POST', '/api/round', { rid: 'junior-l' + l, mode: 'level', level: l, stars: 1, results: [res('W' + (l - 16) + '-01', true)] }, mei);
  await call(env, 'POST', '/api/round', { rid: 'junior-f1', mode: 'level', level: 1, stars: 2, results: [res('F1-01', true)] }, mei);
  const tab2 = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  assert.equal(tab2.rows.find((x) => x.name === 'Mei').ahead, true);
  assert.deepEqual(Object.keys(tab2.levels), ['1', '17', '18', '19', '20', '21', '22', '29', '30', '31']);
  assert.equal((await call(env, 'PATCH', `/api/t/classes/${cls.id}`, { junior: false }, t)).status, 200);
  assert.equal((await call(env, 'POST', '/api/class', { code: cls.code })).data.junior, false);
});

test('a Less is more answer is recorded with its kind', async () => {
  const { env, db, login } = await setup();
  const mei = await login('Mei');
  await call(env, 'POST', '/api/round', { rid: 'round-0009', mode: 'level', level: 3, stars: 1, results: [res('F3-01', false, 'less')] }, mei);
  assert.equal(db.prepare("SELECT kind FROM answers WHERE item_id = 'F3-01'").get().kind, 'less');
});

test('practise rounds count for misses but not stars', async () => {
  const { env, t, cls, login } = await setup();
  const mei = await login('Mei');
  await call(env, 'POST', '/api/round', { rid: 'round-0003', mode: 'practise', results: [res('F5-02', false, 'story')] }, mei);
  const tab = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  assert.deepEqual(tab.rows[0].levels, {});
  assert.equal(tab.rows[0].topMisses[0].id, 'F5-02');
});

test('progress saves and merges without losing anything', async () => {
  const { env, login } = await setup();
  const mei = await login('Mei');
  await call(env, 'PUT', '/api/progress', { progress: { levels: { 1: { done: true, stars: 3 } }, cards: { 'F1-01': 1, 'bad': 1 }, rounds: 4 } }, mei);
  const r = (await call(env, 'PUT', '/api/progress', { progress: { levels: { 1: { done: true, stars: 1 }, 2: { done: true, stars: 2 } }, wisely: { 2: true, 3: true }, rounds: 2 } }, mei)).data.progress;
  assert.equal(r.levels[1].stars, 3);
  assert.equal(r.levels[2].stars, 2);
  assert.deepEqual(r.cards, { 'F1-01': 1 });
  assert.deepEqual(r.wisely, { 2: true });
  assert.equal(r.rounds, 4);
});

test('server progress rules agree with the device (net.js)', () => {
  const win = { addEventListener() {}, WW: { u: {} } };
  new Function('window', 'localStorage', readFileSync('public/js/net.js', 'utf8'))(win, { getItem: () => null, setItem() {}, removeItem() {} });
  const dev = win.WW.net;
  assert.equal(typeof dev.merge, 'function', 'net.js must expose merge');
  const synced = (o) => { const { mute, calm, v, ...rest } = JSON.parse(JSON.stringify(o)); return rest; };
  const a = { levels: { 1: { done: true, stars: 2 } }, cards: { 'F1-01': 1, bad: 1 }, missed: { 'F1-02': 3 }, seen: { swap: true }, wisely: { 2: true, 3: true }, rounds: 5 };
  const b = { levels: { 1: { done: true, stars: 3 }, 8: { done: true, stars: 1 }, 9: { done: true, stars: 3 } }, cards: { 'F8-01': 1 }, missed: { 'F1-02': 1, 'F1-03': 2 }, rounds: 9 };
  assert.deepEqual(synced(dev.merge(a, b)), synced(merge(a, b)));
  assert.deepEqual(synced(dev.sanitize(a)), synced(sanitize(a)));
});

test('sanitize drops junk', () => {
  const s = sanitize({ levels: { 32: { done: true, stars: 3 }, 9: { done: true, stars: 3 }, 1: { done: true, stars: 99 } }, cards: { 'F1-01': 1, 'I1-01': 1, 'W1-01': 1, 'V6-10': 1, 'J3-01': 1, 'F9-01': 1, 'I9-01': 1, 'W7-01': 1, 'V7-01': 1, 'J4-01': 1 }, missed: { 'F1-01': -5 }, rounds: 'x', extra: 1 });
  assert.deepEqual(s.levels, { 1: { done: true, stars: 3 }, 9: { done: true, stars: 3 } });
  assert.deepEqual(s.cards, { 'F1-01': 1, 'I1-01': 1, 'W1-01': 1, 'V6-10': 1, 'J3-01': 1 });
  assert.deepEqual(s.missed, {});
  assert.equal(s.rounds, 0);
  assert.equal(s.extra, undefined);
});

test('Show It and Show Me rounds are recorded with their own levels and kinds, and the table follows the class type', async () => {
  const { env, db, t, cls, login } = await setup();
  const mei = await login('Mei');
  const r1 = await call(env, 'POST', '/api/round', { rid: 'show-0001', mode: 'level', level: 26, stars: 2, results: [{ id: 'V4-01', level: 26, first: false, revealed: false, kind: 'senses' }, { id: 'V4-02', level: 26, first: true, revealed: false, kind: 'rung' }] }, mei);
  assert.equal(r1.data.counted, true);
  const bad = await call(env, 'POST', '/api/round', { rid: 'show-0002', mode: 'level', level: 31, stars: 1, results: [{ id: 'V7-01', level: 26, first: true, revealed: false, kind: 'swap' }, { id: 'J3-10', level: 31, first: false, revealed: true, kind: 'rung' }, { id: 'J3-10', level: 40, first: true, revealed: false, kind: 'rung' }] }, mei);
  assert.equal(bad.data.counted, true);
  assert.deepEqual(db.prepare('SELECT item_id, kind FROM answers WHERE rid = ? ORDER BY id').all('show-0001').map((x) => x.kind), ['senses', 'rung']);
  assert.deepEqual(db.prepare('SELECT item_id FROM answers WHERE rid = ?').all('show-0002').map((x) => x.item_id), ['J3-10'], 'a bad id and a bad level are dropped');
  const tab = (await call(env, 'GET', `/api/t/classes/${cls.id}/table`, undefined, t)).data;
  assert.equal(tab.rows.find((x) => x.name === 'Mei').levels[26], 2);
  assert.ok(tab.levels[26] === 'Senses' && tab.levels[31] === 'See and Hear', 'played levels are listed even in a class of the other type');
  const prog = (await call(env, 'PUT', '/api/progress', { progress: { levels: { 31: { done: true, stars: 2 }, 26: { done: true, stars: 3 } }, cards: { 'V4-01': 1 }, seen: { rung: true, senses: true } } }, mei)).data.progress;
  assert.deepEqual([prog.levels[31].stars, prog.levels[26].stars, prog.cards['V4-01'], prog.seen.rung, prog.seen.senses], [2, 3, 1, true, true]);
});

const feelingCards = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`F${Math.floor(i / 10) + 1}-${String((i % 10) + 1).padStart(2, '0')}`, 1]));

test('the book friend: colour and accessory are saved, an accessory counts only once its zone has the cards, a device choice wins, and the device agrees with the server', async () => {
  const { env, login } = await setup();
  const mei = await login('Mei');
  const put = async (progress) => (await call(env, 'PUT', '/api/progress', { progress }, mei)).data.progress;
  let p = await put({ cards: feelingCards(10), pet: { c: 2, w: 'heart', set: true } });
  assert.deepEqual(p.pet, { c: 2, w: '', set: true }, '10 Feelings cards do not unlock the heart (24 needed)');
  p = await put({ cards: feelingCards(24), pet: { c: 2, w: 'heart', set: true } });
  assert.deepEqual(p.pet, { c: 2, w: 'heart', set: true });
  p = await put({ pet: { c: 9, w: 'crown', set: true } });
  assert.deepEqual(p.pet, { c: 3, w: '', set: true }, 'a bad colour is clamped and an unknown accessory dropped');
  p = await put({ cards: {}, pet: { c: 0, w: '', set: false } });
  assert.equal(p.pet.c, 3, 'a device that never chose does not overwrite the account');
  const win = { addEventListener() {}, WW: { u: {} } };
  new Function('window', 'localStorage', readFileSync('public/js/net.js', 'utf8'))(win, { getItem: () => null, setItem() {}, removeItem() {} });
  const dev = win.WW.net, norm = (o) => JSON.parse(JSON.stringify(o)).pet;
  const a = { cards: feelingCards(30), pet: { c: 1, w: 'heart', set: true } }, b = { cards: feelingCards(5), pet: { c: 3, w: 'wings', set: true } }, c = { pet: { c: 2, w: 'bubble', set: false } };
  for (const [x, y] of [[a, b], [b, a], [a, c], [c, a], [c, b]]) assert.deepEqual(norm(dev.merge(x, y)), norm(merge(x, y)));
  assert.deepEqual(norm(dev.sanitize(a)), norm(sanitize(a)));
});
