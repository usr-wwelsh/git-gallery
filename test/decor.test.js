import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spans } from '../src/decor.js';

test('returns the whole range when there are no cuts', () => {
  assert.deepEqual(spans(10, 0, []), [[0, 10]]);
});

test('splits the range around a cut in the middle', () => {
  assert.deepEqual(spans(0, 10, [[4, 6]]), [[0, 4], [6, 10]]);
});

test('drops the empty piece when a cut touches the start', () => {
  assert.deepEqual(spans(0, 10, [[-1, 3]]), [[3, 10]]);
});

test('drops the empty piece when a cut touches the end', () => {
  assert.deepEqual(spans(0, 10, [[8, 12]]), [[0, 8]]);
});

test('merges overlapping cuts and ignores unsorted input order', () => {
  assert.deepEqual(spans(0, 10, [[6, 8], [2, 4], [3, 7]]), [[0, 2], [8, 10]]);
});

test('ignores cuts outside the range', () => {
  assert.deepEqual(spans(0, 10, [[20, 30], [-9, -5]]), [[0, 10]]);
});

test('returns nothing when a cut swallows the range', () => {
  assert.deepEqual(spans(0, 10, [[-5, 15]]), []);
});
