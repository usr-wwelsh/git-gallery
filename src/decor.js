import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SKYLIGHT_W = 5;
export const LOBBY_WINDOW_XS = [-7, -3.5, 3.5, 7];
export const DOOR_W = 2.6;
export const DOOR_H = 3.2;
const DOOR_CUT = DOOR_W / 2 + 0.4;
const CROWN_DROP = 0.42;

export function spans(start, end, cuts = []) {
  const lo = Math.min(start, end);
  const hi = Math.max(start, end);
  const sorted = cuts
    .map(([a, b]) => [Math.min(a, b), Math.max(a, b)])
    .sort((p, q) => p[0] - q[0]);
  const out = [];
  let cursor = lo;
  for (const [a, b] of sorted) {
    if (a > cursor) out.push([cursor, Math.min(a, hi)]);
    cursor = Math.max(cursor, b);
    if (cursor >= hi) break;
  }
  if (cursor < hi) out.push([cursor, hi]);
  return out;
}

const mat = (params) => new THREE.MeshStandardMaterial(params);
const M = {
  stone:  mat({ color: '#d8d0c0', roughness: 0.55, metalness: 0.05 }),
  dark:   mat({ color: '#6e675c', roughness: 0.4,  metalness: 0.05 }),
  wood:   mat({ color: '#4a3426', roughness: 0.6,  metalness: 0.05 }),
  brass:  mat({ color: '#c9a24a', roughness: 0.35, metalness: 0.3, emissive: '#3a2c0c', emissiveIntensity: 0.4 }),
  lamp:   new THREE.MeshBasicMaterial({ color: '#fff0cc' }),
  fabric: mat({ color: '#20242c', roughness: 0.95, metalness: 0 }),
};

const colored = new Map();
function tint(hex) {
  if (!colored.has(hex)) colored.set(hex, mat({ color: hex, roughness: 0.6, metalness: 0.05 }));
  return colored.get(hex);
}

const accents = new Map();
function accent(hex) {
  if (!accents.has(hex)) accents.set(hex, new THREE.MeshBasicMaterial({ color: hex }));
  return accents.get(hex);
}

const beams = new Map();
function beam(hex) {
  if (!beams.has(hex)) {
    beams.set(hex, new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }));
  }
  return beams.get(hex);
}

export function createBatch() {
  const parts = new Map();
  const geo = (material, g, x, y, z) => {
    g.translate(x, y, z);
    if (!parts.has(material)) parts.set(material, []);
    parts.get(material).push(g);
  };
  const box = (material, w, h, d, x, y, z) => geo(material, new THREE.BoxGeometry(w, h, d), x, y, z);
  const build = (parent) => {
    for (const [material, list] of parts) {
      const merged = mergeGeometries(list);
      list.forEach(g => g.dispose());
      parent.add(new THREE.Mesh(merged, material));
    }
    parts.clear();
  };
  return { geo, box, build };
}

export function offsetBatch(b, ox, oz) {
  return {
    geo: (material, g, x, y, z) => b.geo(material, g, x + ox, y, z + oz),
    box: (material, w, h, d, x, y, z) => b.box(material, w, h, d, x + ox, y, z + oz),
  };
}

function strip(b, material, axis, a0, a1, cuts, y, h, depth, fixed) {
  for (const [lo, hi] of spans(a0, a1, cuts)) {
    const len = hi - lo;
    const mid = (lo + hi) / 2;
    if (axis === 'z') b.box(material, depth, h, len, fixed, y, mid);
    else b.box(material, len, h, depth, mid, y, fixed);
  }
}

function trim(b, axis, a0, a1, cuts, face, inward, ceilY, hall, railCuts = cuts) {
  const run = (material, y, h, depth, cutList) =>
    strip(b, material, axis, a0, a1, cutList, y, h, depth, face + inward * depth / 2);
  run(M.stone, 0.14, 0.28, 0.1, cuts);
  if (hall) {
    run(M.wood, 0.6, 1.2, 0.05, cuts);
    run(M.stone, 1.25, 0.1, 0.12, railCuts);
  }
  run(M.stone, ceilY - 0.15, 0.3, 0.22, []);
  run(M.stone, ceilY - 0.36, 0.12, 0.12, []);
}

function pilaster(b, face, inward, z, ceilY) {
  const crownBottom = ceilY - CROWN_DROP;
  const capH = 0.35;
  const shaftTop = crownBottom - capH;
  const at = (depth) => face + inward * depth / 2;
  b.box(M.stone, 0.45, 0.3, 0.7, at(0.45), 0.15, z);
  b.box(M.stone, 0.3, shaftTop - 0.3, 0.46, at(0.3), (shaftTop + 0.3) / 2, z);
  b.box(M.stone, 0.42, capH, 0.62, at(0.42), shaftTop + capH / 2, z);
  b.box(M.stone, 0.5, 0.08, 0.72, at(0.5), crownBottom - 0.04, z);
}

function doorFrame(b, wx, z, color) {
  const jambX = DOOR_W / 2 + 0.17;
  const hdr = DOOR_H + 0.2;
  b.box(M.stone, 0.5, DOOR_H + 0.1, 0.34, wx, (DOOR_H + 0.1) / 2, z - jambX);
  b.box(M.stone, 0.5, DOOR_H + 0.1, 0.34, wx, (DOOR_H + 0.1) / 2, z + jambX);
  b.box(M.stone, 0.5, 0.4, DOOR_W + 0.68, wx, hdr, z);
  b.box(M.stone, 0.7, 0.14, DOOR_W + 1.1, wx, DOOR_H + 0.47, z);
  b.box(M.stone, 0.62, 0.08, DOOR_W + 0.9, wx, DOOR_H + 0.56, z);
  b.box(accent(color), 0.3, 0.06, DOOR_W, wx, DOOR_H - 0.03, z);
  b.box(M.brass, 0.5, 0.02, DOOR_W, wx, 0.01, z);
}

export const windowSpec = (wallH) => ({ w: 1.6, base: 1.5, top: wallH - 1 });

export function windowedWall(group, wallMat, { width, wallH, z, xs, w, base, top }) {
  const add = (len, h, x, y, solid) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.2), wallMat);
    m.position.set(x, y, z);
    if (solid) m.userData.isWall = true;
    group.add(m);
  };
  add(width, base, 0, base / 2, true);
  add(width, wallH - top, 0, top + (wallH - top) / 2, false);
  const cuts = xs.map(x => [x - w / 2, x + w / 2]);
  for (const [lo, hi] of spans(-width / 2, width / 2, cuts)) {
    add(hi - lo, top - base, (lo + hi) / 2, (base + top) / 2, true);
  }
}

function windowTrim(b, { z, dir, xs, w, base, top }) {
  const h = top - base;
  const cz = z + dir * 0.15;
  for (const x of xs) {
    b.box(M.stone, w + 0.5, 0.08, 0.35, x, base + 0.04, z + dir * 0.175);
    b.box(M.stone, w + 0.5, 0.15, 0.3, x, top + 0.075, cz);
    for (const j of [-1, 1]) b.box(M.stone, 0.2, h, 0.3, x + j * (w / 2 + 0.1), base + h / 2, cz);
  }
}

let carpetTex = null;
function getCarpetTexture() {
  if (carpetTex) return carpetTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#5e1822';
  g.fillRect(0, 0, S, S);
  g.strokeStyle = '#7a2431';
  g.lineWidth = 2;
  for (let i = -S; i < S * 2; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
    g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke();
  }
  g.fillStyle = '#c9a24a';
  g.fillRect(0, 0, 14, S);
  g.fillRect(S - 14, 0, 14, S);
  g.fillStyle = '#2f0c12';
  g.fillRect(14, 0, 8, S);
  g.fillRect(S - 22, 0, 8, S);
  g.fillStyle = '#c9a24a';
  g.beginPath();
  g.moveTo(S / 2, S / 2 - 40); g.lineTo(S / 2 + 26, S / 2);
  g.lineTo(S / 2, S / 2 + 40); g.lineTo(S / 2 - 26, S / 2);
  g.closePath(); g.fill();
  carpetTex = new THREE.CanvasTexture(c);
  carpetTex.wrapS = carpetTex.wrapT = THREE.RepeatWrapping;
  carpetTex.colorSpace = THREE.SRGBColorSpace;
  carpetTex.anisotropy = 4;
  return carpetTex;
}

function buildCarpet(group, z0, z1) {
  const width = 2.4;
  const length = Math.abs(z1 - z0);
  const tex = getCarpetTexture().clone();
  tex.repeat.set(1, length / width);
  tex.needsUpdate = true;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.015, (z0 + z1) / 2);
  group.add(mesh);
}

let benchGeo = null;
function getBenchGeometry() {
  if (benchGeo) return benchGeo;
  const parts = [
    new THREE.BoxGeometry(0.5, 0.1, 2.4).translate(0, 0.5, 0),
    new THREE.BoxGeometry(0.44, 0.45, 0.12).translate(0, 0.225, -1.05),
    new THREE.BoxGeometry(0.44, 0.45, 0.12).translate(0, 0.225, 1.05),
  ];
  benchGeo = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return benchGeo;
}

function addBench(group, x, z) {
  const bench = new THREE.Mesh(getBenchGeometry(), M.wood);
  bench.position.set(x, 0, z);
  bench.userData.isWall = true;
  group.add(bench);
}

export function buildHallDecor(group, b, { repos, hallWidth, hallLength, wallH, hallLen }) {
  const ceilY = wallH - 0.1;
  const faceX = hallWidth - 0.1;
  const total = repos.length;

  const doorsBySide = { 1: [], '-1': [] };
  repos.forEach((_, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const slotZ = -((i + 1) * hallLength);
    doorsBySide[side].push([slotZ - DOOR_CUT, slotZ + DOOR_CUT]);
  });

  for (const side of [1, -1]) {
    trim(b, 'z', 0, -hallLen, doorsBySide[side], side * faceX, -side, ceilY, true);
    b.box(M.dark, 0.45, 0.02, hallLen, side * (faceX - 0.225), 0.011, -hallLen / 2);
  }
  trim(b, 'x', -faceX, faceX, [], -hallLen, 1, ceilY, true);

  for (let k = 0; k <= total + 1; k++) {
    const z = -(k + 0.5) * hallLength;
    for (const side of [1, -1]) pilaster(b, side * faceX, -side, z, ceilY);
    b.box(M.wood, faceX * 2, 0.4, 0.45, 0, ceilY - 0.2, z);
  }

  for (let k = 1; k <= total + 1; k++) {
    b.box(M.lamp, 1.2, 0.04, 3.2, 0, ceilY - 0.02, -k * hallLength);
  }

  repos.forEach((_, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const slotZ = -((i + 1) * hallLength);
    addBench(group, -side * (faceX - 0.25), slotZ);
  });

  buildCarpet(group, 0, -hallLen);
}

export function buildDoor(b, wx, slotZ, langColor) {
  doorFrame(b, wx, slotZ, langColor);
}

export function buildRoomDecor(b, { rw, rh, rd, side, langColor, podiumZ }) {
  const ceilY = rh - 0.1;
  const innerFace = rw / 2 - 0.1;
  const frontFace = rd / 2 - 0.1;

  trim(b, 'x', -innerFace, innerFace, [], -rd / 2, 1, ceilY, false);
  trim(b, 'x', -innerFace, innerFace, [], frontFace, -1, ceilY, false);
  trim(b, 'z', -rd / 2, frontFace, [], side * innerFace, -side, ceilY, false);
  trim(b, 'z', -rd / 2, frontFace, [[-DOOR_CUT, DOOR_CUT]], -side * innerFace, side, ceilY, false);

  for (const z of [-rd / 4, rd / 4]) {
    if (Math.abs(z - podiumZ) < SKYLIGHT_W / 2 + 0.3) continue;
    b.box(M.wood, innerFace * 2, 0.3, 0.35, 0, ceilY - 0.15, z);
  }

  const skyW = SKYLIGHT_W;
  const f = 0.22;
  const half = skyW / 2 + f / 2;
  b.box(M.stone, skyW + f * 2, 0.1, f, 0, ceilY - 0.05, podiumZ - half);
  b.box(M.stone, skyW + f * 2, 0.1, f, 0, ceilY - 0.05, podiumZ + half);
  b.box(M.stone, f, 0.1, skyW, -half, ceilY - 0.05, podiumZ);
  b.box(M.stone, f, 0.1, skyW, half, ceilY - 0.05, podiumZ);

  const rug = 6.4;
  b.box(tint('#' + new THREE.Color(langColor).multiplyScalar(0.55).getHexString()), rug, 0.01, rug, 0, 0.012, podiumZ);
  b.box(M.fabric, rug - 0.6, 0.01, rug - 0.6, 0, 0.018, podiumZ);
  b.geo(tint(langColor), new THREE.RingGeometry(1.85, 2.1, 48).rotateX(-Math.PI / 2), 0, 0.026, podiumZ);

  b.geo(M.stone, new THREE.CylinderGeometry(1.15, 1.2, 0.14, 32), 0, 0.07, podiumZ);

  const railR = 1.7;
  b.geo(M.brass, new THREE.TorusGeometry(railR, 0.03, 8, 48).rotateX(Math.PI / 2), 0, 0.95, podiumZ);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    b.geo(M.brass, new THREE.CylinderGeometry(0.035, 0.05, 0.95, 8), Math.cos(a) * railR, 0.475, podiumZ + Math.sin(a) * railR);
  }

  b.geo(beam(langColor), new THREE.CylinderGeometry(SKYLIGHT_W * Math.SQRT1_2, SKYLIGHT_W * Math.SQRT1_2, ceilY - 0.05, 4, 1, true).rotateY(Math.PI / 4), 0, ceilY / 2, podiumZ);
}

const frameGeos = new Map();
export function addFrame(mesh) {
  const { width: w, height: h } = mesh.geometry.parameters;
  const key = `${w}x${h}`;
  if (!frameGeos.has(key)) {
    const bw = 0.09;
    const t = 0.06;
    const parts = [
      new THREE.BoxGeometry(w + bw * 2, bw, t).translate(0, (h + bw) / 2, -t / 2),
      new THREE.BoxGeometry(w + bw * 2, bw, t).translate(0, -(h + bw) / 2, -t / 2),
      new THREE.BoxGeometry(bw, h, t).translate(-(w + bw) / 2, 0, -t / 2),
      new THREE.BoxGeometry(bw, h, t).translate((w + bw) / 2, 0, -t / 2),
    ];
    frameGeos.set(key, mergeGeometries(parts));
    parts.forEach(g => g.dispose());
  }
  mesh.add(new THREE.Mesh(frameGeos.get(key), M.brass));
}

function makeLabel(text, color, w, h) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.strokeRect(6, 6, c.width - 12, c.height - 12);
  g.fillStyle = color;
  g.font = 'bold 56px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

function chandelier(b, x, y, z, ceilY) {
  const r = 2.2;
  b.geo(M.brass, new THREE.TorusGeometry(r, 0.05, 8, 48).rotateX(Math.PI / 2), x, y, z);
  b.geo(M.brass, new THREE.TorusGeometry(r * 0.55, 0.04, 8, 36).rotateX(Math.PI / 2), x, y + 0.35, z);
  const drop = ceilY - y;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.geo(M.brass, new THREE.CylinderGeometry(0.02, 0.02, drop, 6), x + Math.cos(a) * r, y + drop / 2, z + Math.sin(a) * r);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.geo(M.lamp, new THREE.SphereGeometry(0.14, 8, 6), x + Math.cos(a) * r, y + 0.18, z + Math.sin(a) * r);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.geo(M.lamp, new THREE.SphereGeometry(0.11, 8, 6), x + Math.cos(a) * r * 0.55, y + 0.5, z + Math.sin(a) * r * 0.55);
  }
}

export function buildLobbyDecor(group, b, o) {
  const { floorW, floorBack, wallH, hallWidth, windowZs, windowW, windowH, windowBottom, gridW, gridD, gridZ } = o;
  const ceilY = wallH - 0.1;
  const faceX = floorW / 2;
  const front = 0.1;
  const winCuts = windowZs.map(z => [z - windowW / 2 - 0.2, z + windowW / 2 + 0.2]);
  const green = '#39d353';

  for (const side of [1, -1]) {
    trim(b, 'z', front, floorBack, [], side * faceX, -side, ceilY, true, winCuts);
    b.box(M.dark, 0.45, 0.02, floorBack - front, side * (faceX - 0.225), 0.011, (floorBack + front) / 2);
    const x = side * faceX - side * 0.175;
    for (const wz of windowZs) {
      b.box(M.stone, 0.35, 0.08, windowW + 0.5, x, windowBottom + 0.04, wz);
      b.box(M.stone, 0.3, 0.15, windowW + 0.5, x, windowBottom + windowH + 0.075, wz);
      for (const j of [-1, 1]) {
        b.box(M.stone, 0.3, windowH, 0.2, x, windowBottom + windowH / 2, wz + j * (windowW / 2 + 0.1));
      }
      addBench(group, side * (faceX - 0.25), wz);
    }
  }

  trim(b, 'x', -faceX, faceX, [], floorBack, -1, ceilY, true);
  for (const side of [1, -1]) {
    trim(b, 'x', side * hallWidth, side * faceX, [], front, 1, ceilY, true);
  }
  windowTrim(b, { z: floorBack, dir: -1, xs: LOBBY_WINDOW_XS, ...windowSpec(wallH) });

  const jx = hallWidth + 0.25;
  for (const side of [1, -1]) {
    b.box(M.stone, 0.5, 3.9, 0.5, side * jx, 1.95, 0);
    b.box(M.stone, 0.7, 0.3, 0.7, side * jx, 0.15, 0);
  }
  b.box(M.stone, hallWidth * 2 + 1, 0.4, 0.5, 0, 3.6, 0);
  b.box(M.stone, hallWidth * 2 + 1.5, 0.14, 0.7, 0, 3.97, 0);
  b.box(M.stone, hallWidth * 2 + 1.2, 0.08, 0.62, 0, 4.08, 0);
  b.box(accent(green), hallWidth * 2, 0.06, 0.3, 0, 3.37, 0);
  b.box(M.brass, hallWidth * 2, 0.02, 0.5, 0, 0.01, 0);
  const portalSign = makeLabel('Repositories', green, 4.4, 0.8);
  portalSign.position.set(0, 4.8, 0.12);
  group.add(portalSign);
  addFrame(portalSign);

  for (const z of [windowZs[0] / 2, ...windowZs.slice(0, -1).map((v, i) => (v + windowZs[i + 1]) / 2), (windowZs[windowZs.length - 1] + floorBack) / 2]) {
    b.box(M.wood, faceX * 2, 0.4, 0.45, 0, ceilY - 0.2, z);
  }
  for (const z of windowZs) {
    for (const x of [-7, 7]) b.box(M.lamp, 2, 0.04, 1.2, x, ceilY - 0.02, z);
  }

  const bx = gridW + 1.2;
  const bz = gridD + 1.2;
  for (const s of [1, -1]) {
    b.box(M.dark, bx + 0.25, 0.02, 0.25, 0, 0.011, gridZ + s * (bz / 2));
    b.box(M.dark, 0.25, 0.02, bz, s * (bx / 2), 0.011, gridZ);
    b.box(M.brass, bx - 0.25, 0.02, 0.04, 0, 0.012, gridZ + s * (bz / 2 - 0.3));
    b.box(M.brass, 0.04, 0.02, bz - 0.5, s * (bx / 2 - 0.3), 0.012, gridZ);
  }
  buildCarpet(group, front, gridZ - bz / 2 - 0.2);

  chandelier(b, 0, ceilY - 1.4, gridZ, ceilY);
}
