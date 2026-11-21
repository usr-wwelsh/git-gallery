import * as THREE from 'three';

export function pickNearest(sources, x, z, k) {
  return sources
    .map(s => ({ s, d: (s.x - x) ** 2 + (s.z - z) ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, k)
    .map(e => e.s);
}

export function createLightPool(scene, size) {
  scene.updateMatrixWorld(true);
  const sources = [];
  const found = [];
  scene.traverse(o => { if (o.isPointLight) found.push(o); });
  for (const l of found) {
    const p = l.getWorldPosition(new THREE.Vector3());
    sources.push({ x: p.x, y: p.y, z: p.z, color: l.color.clone(), intensity: l.intensity, distance: l.distance, decay: l.decay });
    l.parent.remove(l);
  }

  const pool = Array.from({ length: size }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 1);
    scene.add(l);
    return l;
  });

  return {
    update(pos) {
      const picked = pickNearest(sources, pos.x, pos.z, size);
      pool.forEach((l, i) => {
        const s = picked[i];
        if (!s) { l.intensity = 0; return; }
        l.position.set(s.x, s.y, s.z);
        l.color.copy(s.color);
        l.intensity = s.intensity;
        l.distance = s.distance;
        l.decay = s.decay;
      });
    },
  };
}
