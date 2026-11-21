import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterRepos } from '../src/excludes.js';

const repo = (name, fork = false) => ({ name, fork });

test('drops repos named in the exclude list', () => {
  const names = filterRepos([repo('a'), repo('b')], ['b']).map(r => r.name);
  assert.deepEqual(names, ['a']);
});

test('matches names case-insensitively', () => {
  assert.equal(filterRepos([repo('Docs')], ['docs']).length, 0);
});

test('drops forks', () => {
  assert.equal(filterRepos([repo('a', true)], []).length, 0);
});

test('keeps everything when the list is empty', () => {
  assert.equal(filterRepos([repo('a'), repo('b')], []).length, 2);
});
