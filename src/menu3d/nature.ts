// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Природа сцены меню: заснеженная поляна (рельеф, блёстки снега), небо (звёзды, луна, сияние, облака),
// дальние горы, ели под снегом (качаются от ветра), падающий снег (целиком на видеокарте).
import * as THREE from 'three';
import { GeoBuilder } from '@n1ks/engine';
import { NOISE, rng, vnoise, smooth } from './glsl';

/** Общие юниформы сцены: время, костёр, ветер, луна, «ночь» (0 — сумерки, 1 — глубокая ночь). */
export const U = {
  uTime: { value: 0 },
  uFirePos: { value: new THREE.Vector3(0, 0.45, 0) },
  uFireK: { value: 1 },
  uWind: { value: new THREE.Vector2(0.6, 0.15) },
  uGust: { value: 0 },
  uMoonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() },
  uNight: { value: 1 },
  uCloud: { value: 0.25 },
  uAurora: { value: 1 },
};

/** Тёплый свет костра на поверхности (для своего «излучения» — блёстки, снежинки). */
const FIRE_GLOW = /* glsl */`
vec3 fireGlow(vec3 p) { vec3 d = p - uFirePos; return vec3(1.0, 0.5, 0.2) * uFireK * 2.2 / (1.0 + dot(d, d) * 0.9); }
`;

// ───────── земля ─────────
export function groundHeight(x: number, z: number) {
  const r = Math.hypot(x, z);
  let h = (vnoise(x * 0.35, z * 0.35) - 0.5) * 0.22 + (vnoise(x * 1.3 + 7, z * 1.3) - 0.5) * 0.05;
  h += smooth(12, 70, r) * (2.5 + 7 * vnoise(Math.atan2(z, x) * 3 + 11, r * 0.03)); // поляна в низине, вокруг — холмы
  h *= smooth(1.4, 3.6, r);                                   // у костра снег утоптан и ровный
  h -= 0.05 * (1 - smooth(0.5, 1.15, r));                     // кострище
  return h;
}

export function makeGround(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(220, 220, 220, 220);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute, col: number[] = [];
  const snow = new THREE.Color(0xeef3ff), shade = new THREE.Color(0xc9d4ea), ash = new THREE.Color(0x15110e), wet = new THREE.Color(0x7b7f8a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    // сетка гуще у костра: сжимаем координаты к центру
    let x = pos.getX(i), z = pos.getZ(i);
    const r0 = Math.hypot(x, z), k = r0 > 0 ? Math.pow(r0 / 156, 1.7) * 156 / r0 : 1;
    x *= k; z *= k;
    const y = groundHeight(x, z), r = Math.hypot(x, z);
    pos.setXYZ(i, x, y, z);
    c.copy(snow).lerp(shade, vnoise(x * 0.6, z * 0.6) * 0.5);
    c.lerp(wet, (1 - smooth(1.05, 2.1, r)) * 0.55);
    c.lerp(ash, 1 - smooth(0.7, 1.12, r));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFirePos: U.uFirePos, uFireK: U.uFireK, uTime: U.uTime });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform vec3 uFirePos; uniform float uFireK; uniform float uTime;\n' + NOISE + FIRE_GLOW)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        // мелкие застругi: рельеф по шуму
        { float e = 0.04; float h0 = mn2(vW.xz * 3.0), hx = mn2((vW.xz + vec2(e, 0.0)) * 3.0), hz = mn2((vW.xz + vec2(0.0, e)) * 3.0);
          vec3 bw = vec3(h0 - hx, 0.0, h0 - hz) * 0.9; normal = normalize(normal + (viewMatrix * vec4(bw, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 cell = floor(vW * 48.0);
          float h = mh31(cell);
          vec3 vd = normalize(cameraPosition - vW);
          float tw = mh31(cell + floor(vd * 26.0) * 7.31);
          float sp = step(0.991, h) * smoothstep(0.55, 1.0, tw);
          float dist = length(cameraPosition - vW);
          sp *= 1.0 / (1.0 + dist * 0.12);
          totalEmissiveRadiance += sp * (vec3(0.55, 0.65, 0.9) * 0.9 + fireGlow(vW) * 2.5); }`);
  };
  m.customProgramCacheKey = () => 'menu-snow';
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  return mesh;
}

// ───────── небо ─────────
const SKY_FRAG = /* glsl */`
uniform float uTime; uniform vec3 uMoonDir; uniform float uNight; uniform float uCloud; uniform float uAurora;
varying vec3 vDir;
${NOISE}
vec3 starField(vec3 d) {
  vec3 s = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float sc = k == 0 ? 220.0 : 520.0;
    vec3 p = d * sc; vec3 c = floor(p); vec3 f = fract(p) - 0.5;
    float h = mh31(c + float(k) * 13.0);
    if (h > (k == 0 ? 0.985 : 0.965)) {
      vec3 o = vec3(mh31(c + 1.7), mh31(c + 3.1), mh31(c + 5.3)) - 0.5;
      float r = length(f - o * 0.6);
      float tw = 0.65 + 0.35 * sin(uTime * (1.5 + h * 4.0) + h * 60.0);
      float b = smoothstep(k == 0 ? 0.11 : 0.07, 0.0, r) * tw * (k == 0 ? 1.6 : 0.55) * (h - 0.96) * 30.0;
      vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), mh31(c + 9.0));
      s += tint * b;
    }
  }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  float hz = 1.0 - smoothstep(0.0, 0.55, max(y, 0.0));
  // ночь: густо-синий зенит → светлее у горизонта; сумерки — сиреневый горизонт
  vec3 zen = mix(vec3(0.03, 0.06, 0.16), vec3(0.008, 0.016, 0.045), uNight);
  vec3 hor = mix(vec3(0.33, 0.26, 0.42), vec3(0.06, 0.1, 0.2), uNight);
  vec3 c = mix(zen, hor, pow(hz, 1.6));
  // Млечный Путь: полоса через небо
  vec3 mw = normalize(vec3(0.35, 0.55, 0.76));
  float band = exp(-pow(dot(d, mw) * 4.0, 2.0));
  float mwn = mfbm(vec2(atan(d.z, d.x) * 3.0, d.y * 5.0) * 2.0);
  c += vec3(0.07, 0.08, 0.12) * band * smoothstep(0.35, 0.8, mwn) * uNight;
  // звёзды (гаснут к горизонту и в сумерках)
  c += starField(d) * smoothstep(0.02, 0.25, y) * mix(0.25, 1.0, uNight) * (1.0 - uCloud * 0.85);
  // луна и ореол
  float md = dot(d, uMoonDir);
  float ang = acos(clamp(md, -1.0, 1.0));
  float disc = smoothstep(0.034, 0.03, ang);
  vec2 mp = vec2(dot(d, normalize(cross(uMoonDir, vec3(0, 1, 0)))), d.y - uMoonDir.y) * 60.0;
  float mare = 0.82 + 0.18 * mn2(mp * 0.9 + 3.0) - 0.1 * smoothstep(0.55, 0.7, mn2(mp * 0.35 + 9.0));
  c = mix(c, vec3(1.0, 0.98, 0.92) * 1.6 * mare, disc);
  c += vec3(0.55, 0.65, 0.9) * (exp(-ang * 14.0) * 0.35 + exp(-ang * 4.0) * 0.06);
  // северное сияние: занавеси у горизонта
  if (uAurora > 0.01 && y > 0.0) {
    float a = atan(d.z, d.x);
    float h = y / 0.55;
    float curtain = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float off = sin(a * (2.0 + fi) + uTime * (0.05 + fi * 0.02) + fi * 2.0) * 0.12;
      float base = 0.12 + fi * 0.07 + off;
      float ray = mn2(vec2(a * (26.0 + fi * 9.0) + uTime * 0.12, fi * 3.0)) * 0.7 + 0.3;
      float k = smoothstep(base, base + 0.03, h) * exp(-(h - base) * (4.5 + fi));
      curtain += k * ray * (0.75 - fi * 0.18);
    }
    float side = smoothstep(-0.2, 0.6, sin(a * 0.9 - 2.3)) ;
    vec3 ac = mix(vec3(0.12, 1.0, 0.55), vec3(0.75, 0.3, 1.0), smoothstep(0.25, 0.75, h));
    c += ac * curtain * side * 0.22 * uAurora * uNight * (1.0 - uCloud * 0.7);
  }
  // облака: лёгкие перистые, подсвечены луной
  if (uCloud > 0.01 && y > 0.0) {
    vec2 cp = d.xz / (y + 0.12) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
    float n = mfbm(cp) * 0.7 + mfbm(cp * 2.7 + 5.0) * 0.3;
    float cov = smoothstep(1.0 - uCloud * 0.85, 1.05 - uCloud * 0.55, n) * smoothstep(0.0, 0.18, y);
    vec3 cc = mix(vec3(0.05, 0.07, 0.12), vec3(0.22, 0.26, 0.36), smoothstep(0.85, 1.0, md) * 0.8 + 0.2);
    c = mix(c, cc * mix(1.6, 1.0, uNight), cov * 0.85);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export function makeSky(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uMoonDir: U.uMoonDir, uNight: U.uNight, uCloud: U.uCloud, uAurora: U.uAurora },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), m);
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

// ───────── дальние горы ─────────
export function makeMountains(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), N = 220, pos: number[] = [], col: number[] = [], idx: number[] = [];
  const R1 = 160, R2 = 175;
  const dark = new THREE.Color(0x0d1426), cap = new THREE.Color(0x56658a), c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const h = 14 + 26 * Math.pow(vnoise(a * 4, 1.3), 1.4) + 9 * vnoise(a * 13, 4.1) + 3 * vnoise(a * 37, 9.2);
    const ca = Math.cos(a), sa = Math.sin(a);
    pos.push(ca * R2, -4, sa * R2, ca * R1, h, sa * R1);
    c.copy(dark); col.push(c.r, c.g, c.b);
    c.copy(dark).lerp(cap, 0.55 + 0.45 * vnoise(a * 21, 2)); col.push(c.r, c.g, c.b);
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -5;
  return mesh;
}

// ───────── ели под снегом ─────────
const NEEDLE = [0x1b3a26, 0x1f432b, 0x234a30, 0x285236, 0x1d3f2a];
const SNOW = 0xeef3fb, SNOW2 = 0xdfe8f6, BARK = 0x4a3524;

/** Ель: ярусы хвои, на каждом — снежная шапка и комья снега по краю. */
export function snowPine(seed: number, tiers = 7, full = 1): THREE.BufferGeometry {
  const r = rng(seed), g = new GeoBuilder();
  const H = 5.6;
  g.cone(0, 0, 0, 0.2, H * 0.85, BARK, 7, 0.3, 0.05);
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const y = 0.7 + u * (H - 1.6);
    const rad = (1.75 - u * 1.35) * full * (0.92 + r() * 0.16);
    const h = 1.5 - u * 0.65;
    const rot = r() * 6.28;
    const sides = 9 + (i % 2);
    g.cone(0, y, 0, rad, h, NEEDLE[i % NEEDLE.length], sides, rot);
    g.cone(0, y - 0.1, 0, rad * 0.94, 0.22, NEEDLE[(i + 2) % NEEDLE.length], sides, rot + 0.3, rad * 0.7);
    // снег лежит на верхней стороне яруса
    g.cone(0, y + h * 0.18, 0, rad * 0.86, h * 0.62, i % 2 ? SNOW : SNOW2, sides, rot + 0.15);
    // комья снега на концах лап
    const n = 4 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      const a = rot + (k / n) * 6.28 + r() * 0.4;
      g.blob(Math.cos(a) * rad * 0.8, y + 0.14, Math.sin(a) * rad * 0.8, 0.12 + r() * 0.08, SNOW, seed * 7 + i * 13 + k, 0.3, 0.5, 0.2, true);
    }
  }
  g.cone(0, H - 0.6, 0, 0.3, 0.95, NEEDLE[2], 7, 0.1);
  g.cone(0, H - 0.45, 0, 0.22, 0.55, SNOW, 7, 0.2);
  return g.build();
}

/** Материал природы: PBR по цветам вершин; ветер качает верхушки (вес — высота над корнем). */
export function natureMat(sway: number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  if (sway > 0) {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: U.uTime, uWind: U.uWind, uGust: U.uGust });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind; uniform float uGust;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { float ph = 0.0;
            #ifdef USE_INSTANCING
              ph = dot(instanceMatrix[3].xz, vec2(0.37, 0.71));
            #endif
            float k = pow(max(position.y, 0.0) / 5.5, 2.0) * ${sway.toFixed(3)};
            float s = sin(uTime * 0.9 + ph) * 0.6 + sin(uTime * 2.3 + ph * 1.7) * 0.25;
            transformed.x += (uWind.x * (0.5 + uGust) + s * 0.25) * k;
            transformed.z += (uWind.y * (0.5 + uGust) + cos(uTime * 1.1 + ph) * 0.15) * k; }`);
    };
    m.customProgramCacheKey = () => 'menu-sway-' + sway;
  }
  return m;
}

/** Лес вокруг поляны: три формы ели, экземплярами. Перед камерой — просвет. */
export function makeForest(cam: THREE.Vector3, count: number): THREE.Group {
  const grp = new THREE.Group(), r = rng(77);
  const geos = [snowPine(11, 7), snowPine(23, 8, 1.08), snowPine(37, 6, 0.92)];
  const mat = natureMat(0.18);
  const lists: THREE.Matrix4[][] = [[], [], []];
  const camDir = new THREE.Vector2(cam.x, cam.z).normalize();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let placed = 0, guard = 0;
  const pts: THREE.Vector2[] = [];
  while (placed < count && guard++ < count * 40) {
    const a = r() * Math.PI * 2, d = 8.5 + Math.pow(r(), 0.8) * 48;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const v = new THREE.Vector2(x, z);
    // просвет между камерой и костром, и подальше от самой камеры
    if (v.clone().normalize().dot(camDir) > 0.15 && d < 26) continue;
    if (Math.hypot(x - cam.x, z - cam.z) < 9) continue;
    if (pts.some((o) => o.distanceTo(v) < 2.2 + d * 0.03)) continue;
    pts.push(v);
    const sc = 0.75 + r() * 0.9 + d * 0.012;
    p.set(x, groundHeight(x, z) - 0.15, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); s.set(sc * (0.9 + r() * 0.2), sc, sc * (0.9 + r() * 0.2));
    lists[placed % 3].push(m4.compose(p, q, s).clone());
    placed++;
  }
  lists.forEach((L, i) => {
    const im = new THREE.InstancedMesh(geos[i], mat, L.length);
    L.forEach((M, k) => im.setMatrixAt(k, M));
    im.castShadow = true; im.receiveShadow = true;
    grp.add(im);
  });
  return grp;
}

// ───────── падающий снег (GPU) ─────────
const SNOW_VERT = /* glsl */`
attribute vec4 aSeed;
uniform float uTime; uniform vec2 uWind; uniform float uGust; uniform vec3 uBox; uniform vec3 uCenter; uniform float uFall; uniform float uPx;
uniform vec3 uFirePos; uniform float uFireK; uniform vec3 uLight;
varying float vA; varying vec3 vC;
${FIRE_GLOW}
void main() {
  vec3 p = aSeed.xyz * uBox;
  float sp = 0.55 + aSeed.w * 0.8;
  p.y -= uTime * sp * uFall;
  p.x += uTime * uWind.x * (1.0 + uGust) * (0.7 + aSeed.w * 0.6) + sin(uTime * 0.8 + aSeed.x * 40.0) * 0.4;
  p.z += uTime * uWind.y * (1.0 + uGust) + cos(uTime * 0.65 + aSeed.z * 40.0) * 0.35;
  p = mod(p, uBox) - uBox * 0.5 + uCenter;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float z = -mv.z;
  gl_PointSize = clamp(uPx * (0.018 + aSeed.w * 0.03) / z, 1.0, 40.0);
  vA = smoothstep(1.2, 3.5, z) * (1.0 - smoothstep(uBox.z * 0.35, uBox.z * 0.5, z)) * (0.55 + aSeed.w * 0.45);
  vC = vec3(0.72, 0.8, 0.98) * uLight + fireGlow(p) * 0.9;
}`;
const SNOW_FRAG = /* glsl */`
varying float vA; varying vec3 vC;
void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; float a = smoothstep(1.0, 0.2, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }`;

/** Юниформы снегопада: время, ветер, порыв, костёр (подсветка снежинок). В игре — свои, в меню — общие со сценой. */
export type SnowU = Pick<typeof U, 'uTime' | 'uWind' | 'uGust' | 'uFirePos' | 'uFireK'>;
export function makeSnowU(): SnowU {
  return { uTime: { value: 0 }, uWind: { value: new THREE.Vector2(0.6, 0.15) }, uGust: { value: 0 }, uFirePos: { value: new THREE.Vector3(0, -1000, 0) }, uFireK: { value: 0 } };
}

export class Snowfall {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(max = 9000, su: SnowU = U) {
    const g = new THREE.BufferGeometry(), r = rng(5);
    const seed = new Float32Array(max * 4);
    for (let i = 0; i < max * 4; i++) seed[i] = r();
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: su.uTime, uWind: su.uWind, uGust: su.uGust, uFirePos: su.uFirePos, uFireK: su.uFireK, uLight: { value: new THREE.Color(1, 1, 1) },
        uBox: { value: new THREE.Vector3(26, 14, 26) }, uCenter: { value: new THREE.Vector3() }, uFall: { value: 1 }, uPx: { value: 900 } },
      vertexShader: SNOW_VERT, fragmentShader: SNOW_FRAG, transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 3;
  }
  set(count: number, center: THREE.Vector3, px: number, fall = 1) {
    this.points.geometry.setDrawRange(0, Math.max(0, Math.floor(count)));
    this.points.visible = count > 0;
    this.mat.uniforms.uCenter.value.copy(center); this.mat.uniforms.uPx.value = px; this.mat.uniforms.uFall.value = fall;
  }
  /** Освещённость снежинок (небо + солнце). */
  setLight(c: THREE.Color) { this.mat.uniforms.uLight.value.copy(c); }
  dispose() { this.points.geometry.dispose(); this.mat.dispose(); }
}
