const COLUMNS = ['dt', 'renderMs', 'calls', 'triangles', 'programs', 'lights'];

export function createRecorder({ maxFrames = 36000, spikeMs = 100 } = {}) {
  const frames = [];
  const marks = [];
  const spikes = [];
  let firstPrograms = null;
  let lastPrograms = 0;
  let total = 0;

  return {
    mark(type, name) {
      marks.push({ at: total, type, name });
    },

    push(s) {
      if (firstPrograms === null) firstPrograms = s.programs;
      lastPrograms = s.programs;
      if (s.dt > spikeMs) {
        spikes.push({ ...s, frame: total, lastMark: marks[marks.length - 1] || null });
      }
      frames.push(s);
      if (frames.length > maxFrames) frames.shift();
      total++;
    },

    summary() {
      const dts = frames.map(f => f.dt).sort((a, b) => a - b);
      const sum = dts.reduce((a, b) => a + b, 0);
      const avg = dts.length ? sum / dts.length : 0;
      return {
        frames: total,
        avgFps: avg ? Math.round(1000 / avg) : 0,
        p99Ms: dts.length ? dts[Math.min(dts.length - 1, Math.ceil(dts.length * 0.99) - 1)] : 0,
        maxMs: dts.length ? dts[dts.length - 1] : 0,
        spikes: spikes.length,
        programsGained: firstPrograms === null ? 0 : lastPrograms - firstPrograms,
      };
    },

    export() {
      const cols = {};
      for (const c of COLUMNS) cols[c] = frames.map(f => f[c]);
      return { summary: this.summary(), spikes, marks, frames: cols };
    },
  };
}
