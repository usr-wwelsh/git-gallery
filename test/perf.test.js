import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecorder } from '../src/perf-core.js';

const sample = (over = {}) => ({ dt: 16, renderMs: 4, calls: 100, triangles: 5000, programs: 8, lights: 6, ...over });

test('summary reports frame count and average fps', () => {
  const r = createRecorder();
  for (let i = 0; i < 10; i++) r.push(sample({ dt: 20 }));
  const s = r.summary();
  assert.equal(s.frames, 10);
  assert.equal(s.avgFps, 50);
});

test('frames over the spike threshold are logged with context', () => {
  const r = createRecorder({ spikeMs: 100 });
  r.push(sample());
  r.mark('room', 'alpha');
  r.push(sample({ dt: 9000, renderMs: 8900, programs: 15, lights: 9 }));
  const { spikes } = r.export();
  assert.equal(spikes.length, 1);
  assert.equal(spikes[0].dt, 9000);
  assert.equal(spikes[0].programs, 15);
  assert.equal(spikes[0].lastMark.name, 'alpha');
});

test('program count growth is reported', () => {
  const r = createRecorder();
  r.push(sample({ programs: 8 }));
  r.push(sample({ programs: 12 }));
  assert.equal(r.summary().programsGained, 4);
});

test('ring buffer keeps only the newest frames', () => {
  const r = createRecorder({ maxFrames: 3 });
  for (let i = 1; i <= 5; i++) r.push(sample({ dt: i }));
  assert.deepEqual(r.export().frames.dt, [3, 4, 5]);
});

test('p99 frame time is computed from the sorted samples', () => {
  const r = createRecorder();
  for (let i = 1; i <= 100; i++) r.push(sample({ dt: i }));
  assert.equal(r.summary().p99Ms, 99);
});
