import * as THREE from 'three';

const SKY_R = 80;
const STAR_COUNT = 7000;

const NOISE = `
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
`;

function createDome() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vDir;
      ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        vec3 bandN = normalize(vec3(0.25, 0.9, -0.35));
        float lat = dot(d, bandN);
        float core = exp(-lat * lat * 38.0);
        float wide = exp(-lat * lat * 7.0);

        vec3 q = d * 2.2 + vec3(uTime * 0.004, 0.0, uTime * 0.003);
        float warp = fbm(q + fbm(q * 1.7) * 1.4);
        float dust = fbm(d * 5.0 + 3.0);

        vec3 col = vec3(0.004, 0.006, 0.016);
        vec3 violet = vec3(0.34, 0.10, 0.55);
        vec3 teal = vec3(0.05, 0.38, 0.52);
        vec3 rose = vec3(0.75, 0.18, 0.38);
        vec3 gold = vec3(1.0, 0.72, 0.38);

        float neb = smoothstep(0.35, 0.85, warp);
        col += mix(violet, teal, smoothstep(0.3, 0.7, fbm(d * 3.0 + 7.0))) * neb * (0.25 + 1.1 * wide);
        col += rose * pow(smoothstep(0.5, 0.95, fbm(d * 2.4 - 4.0)), 2.0) * 0.55 * wide;
        col += gold * core * (0.35 + warp * 0.9) * smoothstep(0.25, 0.6, dust + 0.25);
        col *= 1.0 - core * smoothstep(0.55, 0.8, fbm(d * 9.0 + 1.0)) * 0.75;

        vec3 gA = normalize(vec3(0.12, 1.0, -0.1));
        vec3 gU = normalize(cross(gA, vec3(1.0, 0.0, 0.0)));
        vec3 gV = cross(gA, gU);
        vec3 gp = d / max(dot(d, gA), 0.05);
        vec2 gc = vec2(dot(gp, gU), dot(gp, gV)) * 1.9;
        float gr = length(gc);
        float ga = atan(gc.y, gc.x);
        float arms = 0.5 + 0.5 * cos(2.0 * (ga - log(gr + 0.02) * 3.2) + warp * 2.5);
        float disc = exp(-gr * 1.6) * smoothstep(1.6, 0.2, gr);
        float gal = disc * (0.25 + 0.9 * pow(arms, 2.0)) * (0.6 + 0.8 * dust) * step(0.0, dot(d, gA));
        col += mix(vec3(0.45, 0.55, 1.0), vec3(1.0, 0.85, 0.6), exp(-gr * 5.0)) * gal * 0.9;
        col += vec3(1.0, 0.9, 0.7) * exp(-gr * gr * 60.0) * step(0.0, dot(d, gA)) * 0.9;

        float haze = vnoise(d * 40.0);
        col += vec3(0.8, 0.85, 1.0) * core * pow(haze, 6.0) * 0.5;

        col += (hash(vec3(gl_FragCoord.xy, uTime)) - 0.5) / 128.0;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 64, 48), material);
  dome.renderOrder = 1000;
  dome.frustumCulled = false;
  return { dome, material };
}

function createStars() {
  const positions = new Float32Array(STAR_COUNT * 3);
  const colors = new Float32Array(STAR_COUNT * 3);
  const sizes = new Float32Array(STAR_COUNT);
  const phases = new Float32Array(STAR_COUNT);
  const tint = new THREE.Color();
  const bandN = new THREE.Vector3(0.25, 0.9, -0.35).normalize();
  const v = new THREE.Vector3();

  for (let i = 0; i < STAR_COUNT; i++) {
    for (;;) {
      v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      const l = v.length();
      if (l > 0.01 && l <= 1) { v.divideScalar(l); break; }
    }
    const lat = v.dot(bandN);
    const keep = 0.35 + 0.65 * Math.exp(-lat * lat * 10);
    if (Math.random() > keep) { i--; continue; }

    positions.set([v.x * 78, v.y * 78, v.z * 78], i * 3);
    const t = Math.random();
    if (t < 0.55) tint.setHSL(0.6, 0.15, 0.95);
    else if (t < 0.75) tint.setHSL(0.58, 0.7, 0.78);
    else if (t < 0.9) tint.setHSL(0.1, 0.7, 0.8);
    else tint.setHSL(0.02, 0.8, 0.7);
    colors.set([tint.r, tint.g, tint.b], i * 3);
    sizes[i] = 2.2 + Math.pow(Math.random(), 6) * 6;
    phases[i] = Math.random() * 6.2832;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aPhase;
      uniform float uTime; uniform float uScale;
      varying vec3 vColor; varying float vGlow;
      void main() {
        float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aSize * 0.5) + aPhase);
        vColor = aColor;
        vGlow = tw;
        gl_PointSize = aSize * uScale * (0.85 + 0.3 * tw);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vColor; varying float vGlow;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = exp(-r * r * 4.0) * (1.0 - smoothstep(0.8, 1.0, r));
        gl_FragColor = vec4(vColor * a * vGlow * 1.5, 1.0);
      }
    `,
  });
  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  stars.renderOrder = 1001;
  return { stars, material };
}

function createPlanet({ radius, dir, sunDir, base, bands, ring }) {
  const group = new THREE.Group();
  group.position.copy(dir).normalize().multiplyScalar(70);

  const material = new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uSun: { value: sunDir.clone().normalize() },
      uA: { value: new THREE.Color(base[0]) },
      uB: { value: new THREE.Color(base[1]) },
      uBands: { value: bands },
    },
    vertexShader: `
      varying vec3 vObj; varying vec3 vWorldN; varying vec3 vView;
      void main() {
        vObj = position;
        vWorldN = normalize(mat3(modelMatrix) * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun; uniform vec3 uA; uniform vec3 uB; uniform float uBands;
      varying vec3 vObj; varying vec3 vWorldN; varying vec3 vView;
      ${NOISE}
      void main() {
        vec3 p = normalize(vObj);
        float n = fbm(vec3(p.x * 2.0, p.y * uBands, p.z * 2.0));
        float band = 0.5 + 0.5 * sin(p.y * uBands * 3.0 + n * 5.0);
        vec3 albedo = mix(uA, uB, band * 0.8 + n * 0.3);
        float lit = clamp(dot(normalize(vWorldN), uSun), 0.0, 1.0);
        float terminator = smoothstep(0.0, 0.35, lit);
        vec3 col = albedo * (0.04 + terminator * 1.15);
        float rim = pow(1.0 - clamp(dot(normalize(vWorldN), vView), 0.0, 1.0), 3.0);
        col += mix(uB, vec3(0.6, 0.8, 1.0), 0.5) * rim * (0.25 + 1.2 * terminator);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), material);
  sphere.renderOrder = 1002;
  group.add(sphere);

  if (ring) {
    const ringMat = new THREE.ShaderMaterial({
      fog: false,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { uInner: { value: radius * 1.35 }, uOuter: { value: radius * 2.4 }, uTint: { value: new THREE.Color(ring) } },
      vertexShader: `
        varying vec3 vPos;
        void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uInner; uniform float uOuter; uniform vec3 uTint;
        varying vec3 vPos;
        void main() {
          float t = (length(vPos.xy) - uInner) / (uOuter - uInner);
          float g = 0.5 + 0.5 * sin(t * 60.0 + sin(t * 17.0) * 2.0);
          float gap = smoothstep(0.52, 0.55, t) * (1.0 - smoothstep(0.58, 0.61, t));
          float a = (0.25 + 0.65 * g) * (1.0 - gap * 0.95) * smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.9, 1.0, t));
          gl_FragColor = vec4(uTint * (0.6 + 0.6 * g), a);
        }
      `,
    });
    const r = new THREE.Mesh(new THREE.RingGeometry(radius * 1.35, radius * 2.4, 96, 1), ringMat);
    r.rotation.set(Math.PI / 2 - 0.42, 0.18, 0.3);
    r.renderOrder = 1003;
    group.add(r);
  }
  return group;
}

export function createStarfield(scene, camera, renderer) {
  const sky = new THREE.Group();
  const { dome, material: domeMat } = createDome();
  const { stars, material: starMat } = createStars();
  sky.add(dome, stars);

  const sun = new THREE.Vector3(-0.6, 0.35, 0.5);
  sky.add(createPlanet({
    radius: 9, dir: new THREE.Vector3(0.18, 0.2, 1), sunDir: sun,
    base: ['#c98a4b', '#5a3a6e'], bands: 7, ring: '#e6c89a',
  }));
  sky.add(createPlanet({
    radius: 2.6, dir: new THREE.Vector3(-0.55, 0.3, 1), sunDir: sun,
    base: ['#6fb8d8', '#1e3a68'], bands: 3, ring: null,
  }));

  scene.add(sky);

  return function update(elapsed) {
    sky.position.copy(camera.position);
    sky.scale.setScalar(camera.far * 0.9 / SKY_R);
    domeMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uScale.value = renderer.getPixelRatio();
  };
}
