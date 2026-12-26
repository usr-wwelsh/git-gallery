import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

test('browser sources never read a token', () => {
  const dir = new URL('../src/', import.meta.url);
  const offenders = readdirSync(dir)
    .filter(f => f.endsWith('.js'))
    .filter(f => /import\.meta\.env|Authorization/.test(readFileSync(new URL(f, dir), 'utf-8')));
  assert.deepEqual(offenders, []);
});
