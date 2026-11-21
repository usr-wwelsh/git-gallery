import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickNearest } from '../src/lightpool.js';

const src = (id, x, z) => ({ id, x, z });

test('returns the k sources closest to the player in XZ', () => {
  const sources = [src('far', 100, 0), src('near', 1, 0), src('mid', 10, 0)];
  const ids = pickNearest(sources, 0, 0, 2).map(s => s.id);
  assert.deepEqual(ids, ['near', 'mid']);
});

test('returns every source when fewer than k exist', () => {
  assert.equal(pickNearest([src('a', 0, 0)], 5, 5, 4).length, 1);
});

test('measures distance on both axes', () => {
  const sources = [src('x', 5, 0), src('z', 0, 3)];
  assert.equal(pickNearest(sources, 0, 0, 1)[0].id, 'z');
});

test('does not mutate the source list', () => {
  const sources = [src('b', 9, 0), src('a', 1, 0)];
  pickNearest(sources, 0, 0, 2);
  assert.deepEqual(sources.map(s => s.id), ['b', 'a']);
});
