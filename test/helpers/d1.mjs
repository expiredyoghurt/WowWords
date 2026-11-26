// A small D1 look-alike over node:sqlite, so the real Worker code runs in tests exactly as written.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../../src/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function makeDb() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(join(ROOT, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) db.exec(readFileSync(join(ROOT, 'migrations', f), 'utf8'));
  const stmt = (sql) => {
    let params = [];
    const s = {
      bind(...p) { params = p; return s; },
      async all() { return { results: db.prepare(sql).all(...params) }; },
      async first() { return db.prepare(sql).get(...params) ?? null; },
      async run() { db.prepare(sql).run(...params); return { success: true }; },
      _run() { return db.prepare(sql).run(...params); },
    };
    return s;
  };
  // D1 runs a batch as one transaction; so does this.
  const d1 = {
    prepare: stmt,
    async batch(list) {
      db.exec('BEGIN');
      try { for (const s of list) s._run(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
      return [];
    },
  };
  return { db, d1 };
}

export function makeEnv(extra = {}) {
  const { db, d1 } = makeDb();
  const env = { DB: d1, teacher_user: 'admin', teacher_password: 'admin-pass-123', session_secret: 'test-secret', ASSETS: { fetch: async () => new Response('asset') }, ...extra };
  return { db, env };
}

// call(env, 'POST', '/api/class', { body, token }) -> { status, body }
export async function call(env, method, path, { body, token, ip } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  if (ip) headers['cf-connecting-ip'] = ip;
  const res = await worker.fetch(new Request('http://localhost' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  return { status: res.status, body: data };
}

export async function adminToken(env) {
  return (await call(env, 'POST', '/api/teacher/login', { body: { username: 'admin', password: 'admin-pass-123' } })).body.token;
}

// A teacher with a login, ready to use. Returns { id, token, password }.
export async function makeTeacher(env, admin, username = 'mrs.tan', name = 'Mrs Tan') {
  const r = await call(env, 'POST', '/api/t/teachers', { token: admin, body: { username, name } });
  if (r.status !== 200) throw new Error('makeTeacher: ' + JSON.stringify(r.body));
  const login = await call(env, 'POST', '/api/teacher/login', { body: { username, password: r.body.password } });
  return { id: r.body.teacher.id, token: login.body.token, password: r.body.password, username };
}

export async function makeClass(env, token, name = 'P2 Kindness', names = []) {
  const r = await call(env, 'POST', '/api/t/classes', { token, body: { name } });
  const cls = r.body.class;
  if (names.length) await call(env, 'POST', `/api/t/classes/${cls.id}/pupils`, { token, body: { names } });
  return cls;
}

export async function pupilLogin(env, code, name) {
  const look = await call(env, 'POST', '/api/class', { body: { code } });
  const p = look.body.pupils.find((x) => x.name === name);
  const r = await call(env, 'POST', '/api/login', { body: { code, pupilId: p.id } });
  return { token: r.body.token, id: p.id };
}
