// Toda importação entre módulos precisa existir e estar na lista do service worker, senão o app não abre offline.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
test('módulos e service worker em dia', () => {
  const l = fs.readdirSync('src', { recursive: true }).map(f => f.replace(/\\/g, '/')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
  const sw = fs.readFileSync('sw.js', 'utf8'), m = eval(/\.\.\.(\['app'[\s\S]*?\+ t\)\])\.map/.exec(sw)[1]).sort();
  assert.deepEqual(m, l);
});
