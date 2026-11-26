import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('one version everywhere: package.json, sw.js, app.js, src/version.js and the top CHANGELOG entry', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')).version;
  const sw = readFileSync('public/sw.js', 'utf8').match(/var VERSION = '([^']+)'/)[1];
  const app = readFileSync('public/js/app.js', 'utf8').match(/var VERSION = '([^']+)'/)[1];
  const srv = readFileSync('src/version.js', 'utf8').match(/VERSION = '([^']+)'/)[1];
  const top = readFileSync('CHANGELOG.md', 'utf8').match(/^## \[?(\d+\.\d+\.\d+)\]?/m)[1];
  assert.deepEqual([sw, app, srv, top], [pkg, pkg, pkg, pkg]);
});
