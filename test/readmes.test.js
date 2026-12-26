import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchReadmes } from '../scripts/readmes.js';

const repos = [{ name: 'a', full_name: 'me/a' }];
const reply = (status, body = '') => async () => new Response(body, { status });

test('bakes the README text', async () => {
  assert.deepEqual(await fetchReadmes(repos, {}, reply(200, '# hi')), { a: '# hi' });
});

test('records a repo without a README as null', async () => {
  assert.deepEqual(await fetchReadmes(repos, {}, reply(404)), { a: null });
});

test('fails instead of baking a missing README when GitHub refuses', async () => {
  await assert.rejects(fetchReadmes(repos, {}, reply(429)), /429.*me\/a/);
});
