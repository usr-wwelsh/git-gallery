import { createRecorder } from './perf-core.js';

export const perfEnabled = new URLSearchParams(location.search).has('perf');

export function createPerf(renderer, scene) {
  const rec = createRecorder();
  const hud = document.createElement('pre');
  hud.style.cssText = 'position:fixed;top:8px;right:8px;margin:0;padding:6px 8px;background:#000a;color:#39d353;font:11px monospace;z-index:9999;pointer-events:none;white-space:pre';
  document.body.appendChild(hud);

  let last = performance.now();
  let hudAt = 0;
  let lights = 0;
  let lightsAt = 0;

  function countLights() {
    let n = 0;
    scene.traverseVisible(o => { if (o.isLight && !o.isAmbientLight) n++; });
    return n;
  }

  function exportData() {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const data = {
      meta: {
        at: new Date().toISOString(),
        ua: navigator.userAgent,
        gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
        pixelRatio: renderer.getPixelRatio(),
        viewport: [innerWidth, innerHeight],
      },
      ...rec.export(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `perf-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  addEventListener('keydown', e => { if (e.code === 'F9') { e.preventDefault(); exportData(); } });

  return {
    mark: (type, name) => rec.mark(type, name),
    export: exportData,

    frame(render) {
      const t0 = performance.now();
      render();
      const t1 = performance.now();
      if (t1 - lightsAt > 250) { lights = countLights(); lightsAt = t1; }
      const info = renderer.info;
      rec.push({
        dt: Math.round(t1 - last),
        renderMs: Math.round(t1 - t0),
        calls: info.render.calls,
        triangles: info.render.triangles,
        programs: info.programs ? info.programs.length : 0,
        lights,
      });
      last = t1;
      if (t1 - hudAt > 500) {
        const s = rec.summary();
        hud.textContent =
          `fps ${s.avgFps}  p99 ${s.p99Ms}ms  max ${s.maxMs}ms\n` +
          `calls ${info.render.calls}  tris ${info.render.triangles}\n` +
          `programs ${info.programs ? info.programs.length : 0} (+${s.programsGained})  lights ${lights}\n` +
          `spikes ${s.spikes}   F9 = export`;
        hudAt = t1;
      }
    },
  };
}
