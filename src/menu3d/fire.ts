// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Костёр: языки пламени (шейдер, один вызов отрисовки), раскалённые угли и поленья с тлеющими трещинами,
// искры, дым и мерцающий свет с тенями.
import * as THREE from 'three';
import { GeoBuilder } from '@n1ks/engine';
import { NOISE, rng } from './glsl';
import { U, natureMat } from './nature';
import { SmokeFx } from '../render/smoke';

// ───────── пламя ─────────
const FLAME_VERT = /* glsl */`
attribute vec3 aOff; attribute vec3 aSz;   // смещение языка; ширина, высота, сид
uniform float uTime; uniform vec2 uWind; uniform float uGust; uniform float uFireK;
varying vec2 vUv; varying float vSeed;
void main() {
  vUv = uv; vSeed = aSz.z;
  vec3 c = (modelMatrix * vec4(aOff, 1.0)).xyz;
  vec3 toCam = cameraPosition - c; toCam.y = 0.0;
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  float h = aSz.y * (0.85 + 0.25 * uFireK) * (0.9 + 0.2 * sin(uTime * (3.0 + aSz.z * 2.0) + aSz.z * 30.0));
  vec3 wp = c + right * position.x * aSz.x + vec3(0.0, 1.0, 0.0) * position.y * h;
  float lean = position.y * position.y;
  wp.xz += uWind * (0.35 + uGust) * lean * h * 0.6;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const FLAME_FRAG = /* glsl */`
uniform float uTime; uniform float uBright;
varying vec2 vUv; varying float vSeed;
${NOISE}
void main() {
  vec2 uv = vUv;
  float t = uTime;
  float n = mfbm(vec2(uv.x * 2.6 + vSeed * 7.0, uv.y * 1.9 - t * 2.1 + vSeed * 3.0));
  float n2 = mfbm(vec2(uv.x * 5.5 - vSeed * 5.0, uv.y * 3.6 - t * 3.4));
  float x = (uv.x - 0.5) * 2.0;
  x += (n - 0.5) * 0.9 * uv.y + sin(uv.y * 6.0 - t * 5.0 + vSeed * 9.0) * 0.08 * uv.y;
  float w = mix(0.85, 0.02, pow(uv.y, 0.75));
  float body = 1.0 - smoothstep(w * 0.35, w, abs(x));
  float h = uv.y + (n2 - 0.5) * 0.55 * uv.y;
  body *= 1.0 - smoothstep(0.45, 0.95, h);
  body *= smoothstep(0.0, 0.12, uv.y);
  float heat = clamp(body * (1.1 - h * 1.15) * 1.1, 0.0, 1.0);
  vec3 col = mix(vec3(0.55, 0.06, 0.01), vec3(1.0, 0.33, 0.04), smoothstep(0.0, 0.35, heat));
  col = mix(col, vec3(1.0, 0.62, 0.18), smoothstep(0.4, 0.78, heat));
  col = mix(col, vec3(1.0, 0.88, 0.6), smoothstep(0.82, 1.0, heat) * 0.7);
  // синеватое основание у самых углей
  col = mix(col, vec3(0.35, 0.45, 1.0), (1.0 - smoothstep(0.0, 0.1, uv.y)) * body * 0.4);
  float a = body * smoothstep(0.02, 0.25, heat + 0.1);
  gl_FragColor = vec4(col * a * uBright, a);
}`;

/** Языки пламени: перекрещённые вертикальные «листы», повёрнутые к камере вокруг вертикали. */
function makeFlames(): THREE.Mesh {
  const base = new THREE.PlaneGeometry(1, 1); base.translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('uv', base.getAttribute('uv'));
  const r = rng(9), off: number[] = [], sz: number[] = [];
  // большой центральный язык, вокруг — поменьше
  const L: [number, number, number, number][] = [[0, 0, 0.5, 1.0], [0.04, 0.03, 0.34, 1.2], [-0.05, -0.02, 0.4, 0.8]];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + r() * 0.5, d = 0.12 + r() * 0.16; L.push([Math.cos(a) * d, Math.sin(a) * d, 0.28 + r() * 0.2, 0.45 + r() * 0.45]); }
  for (const [x, z, w, h] of L) { off.push(x, 0.1, z); sz.push(w, h, r()); }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(new Float32Array(off), 3));
  g.setAttribute('aSz', new THREE.InstancedBufferAttribute(new Float32Array(sz), 3));
  g.instanceCount = L.length;
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uWind: U.uWind, uGust: U.uGust, uFireK: U.uFireK, uBright: { value: 2.6 } },
    vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

// ───────── тлеющее дерево: поленья и угли ─────────
/** Материал с тлением: чем ближе к сердцу костра и ниже — тем темнее (обуглено) и ярче светятся трещины. */
function emberMat(base: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uFirePos: U.uFirePos, uFireK: U.uFireK });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform float uTime; uniform vec3 uFirePos; uniform float uFireK;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fd = length(vW.xz - uFirePos.xz);
        float heat = smoothstep(${(0.55 + base * 0.2).toFixed(2)}, 0.0, fd + max(vW.y - 0.05, 0.0) * 0.9);
        diffuseColor.rgb *= mix(1.0, 0.12, smoothstep(0.0, 0.5, heat));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cr = mn3(vW * 11.0 + vec3(0.0, uTime * 0.05, 0.0));
          float cracks = smoothstep(0.52, 0.8, cr) + smoothstep(0.7, 0.95, mn3(vW * 27.0)) * 0.6;
          float fl = 0.7 + 0.3 * sin(uTime * 3.0 + cr * 25.0) * sin(uTime * 1.7 + vW.x * 9.0);
          totalEmissiveRadiance += vec3(1.0, 0.27, 0.04) * heat * heat * (0.18 + cracks * 3.2) * fl * uFireK; }`);
  };
  m.customProgramCacheKey = () => 'menu-ember-' + base;
  return m;
}

function firewood(): THREE.Group {
  const grp = new THREE.Group(), r = rng(31);
  const BARK = [0x4a3424, 0x553b28, 0x3e2c1f], END = 0xb88a55;
  const logs = new GeoBuilder();
  // «шалаш» из поленьев: наклонены к центру
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, d = 0.42;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    const top = [Math.cos(a) * 0.05, 0.62 + r() * 0.12, Math.sin(a) * 0.05];
    logs.tube([bx, 0.02, bz], top, 0.055 + r() * 0.02, BARK[i % 3], 7);
  }
  // два лежачих полена у основания и угли
  logs.tube([-0.5, 0.06, 0.12], [0.45, 0.09, -0.18], 0.075, BARK[1], 8);
  logs.tube([-0.2, 0.06, -0.45], [0.25, 0.07, 0.42], 0.07, BARK[2], 8);
  for (const [x, z] of [[-0.5, 0.12], [0.45, -0.18]]) logs.cyl(x, 0.075, z, 0.06, 0.02, END, 8, 'x');
  const lm = new THREE.Mesh(logs.build(), emberMat(1));
  lm.castShadow = true; lm.receiveShadow = true;
  grp.add(lm);
  const coals = new GeoBuilder();
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.5;
    coals.blob(Math.cos(a) * d, -0.02, Math.sin(a) * d, 0.04 + r() * 0.05, r() < 0.5 ? 0x231a14 : 0x2e2219, 100 + i, 0.35, 0.6, 0.25);
  }
  grp.add(new THREE.Mesh(coals.build(), emberMat(0)));
  // кольцо камней: внутренняя сторона закопчена
  const st = new GeoBuilder();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + r() * 0.15, d = 0.78 + r() * 0.06;
    const c = [0x6f6c69, 0x5f5c5a, 0x7a7672, 0x55524f][i % 4];
    st.blob(Math.cos(a) * d, 0.0, Math.sin(a) * d, 0.13 + r() * 0.05, c, 200 + i, 0.25, 0.75, 0.2, true);
    st.blob(Math.cos(a) * (d + 0.02), 0.1, Math.sin(a) * (d + 0.02), 0.07, 0xe8eef8, 300 + i, 0.3, 0.35, 0.2, true); // снег на камне
  }
  const sm = new THREE.Mesh(st.build(), natureMat(0)); sm.castShadow = true; sm.receiveShadow = true;
  grp.add(sm);
  return grp;
}

// ───────── искры ─────────
const SPARK_VERT = /* glsl */`
attribute float aLife; attribute float aSize;
uniform float uPx;
varying float vL;
void main() { vL = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * aSize / -mv.z, 1.0, 14.0) * (0.4 + 0.6 * aLife); }`;
const SPARK_FRAG = /* glsl */`
varying float vL;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d);
  vec3 c = mix(vec3(1.0, 0.18, 0.02), vec3(1.0, 0.75, 0.3), vL) * (1.5 + vL * 2.5);
  gl_FragColor = vec4(c * a * smoothstep(0.0, 0.25, vL), 1.0); }`;

class Sparks {
  readonly points: THREE.Points;
  private n = 220;
  private p = new Float32Array(this.n * 3); private v = new Float32Array(this.n * 3);
  private life = new Float32Array(this.n); private max = new Float32Array(this.n); private size = new Float32Array(this.n);
  private aLife: THREE.BufferAttribute;
  private mat: THREE.ShaderMaterial;
  private acc = 0;
  rate = 22;
  constructor() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.aLife = new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aLife', this.aLife);
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uPx: { value: 900 } }, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  setPx(px: number) { this.mat.uniforms.uPx.value = px; }
  burst(n: number) { for (let i = 0; i < n; i++) this.spawn(true); }
  private spawn(pop = false) {
    for (let i = 0; i < this.n; i++) if (this.life[i] <= 0) {
      const r = Math.random;
      const a = r() * 6.28, d = r() * 0.25;
      this.p[i * 3] = Math.cos(a) * d; this.p[i * 3 + 1] = 0.25 + r() * 0.4; this.p[i * 3 + 2] = Math.sin(a) * d;
      const sp = pop ? 1.6 : 0.6;
      this.v[i * 3] = (r() - 0.5) * sp; this.v[i * 3 + 1] = 1.2 + r() * (pop ? 2.6 : 1.4); this.v[i * 3 + 2] = (r() - 0.5) * sp;
      this.max[i] = 1.2 + r() * 1.8; this.life[i] = 1; this.size[i] = 0.025 + r() * 0.03;
      this.points.geometry.getAttribute('aSize').needsUpdate = true;
      return;
    }
  }
  update(dt: number, t: number, mul: number) {
    this.acc += dt * this.rate * mul;
    while (this.acc > 1) { this.acc--; this.spawn(); }
    const wx = U.uWind.value.x * (0.6 + U.uGust.value), wz = U.uWind.value.y * (0.6 + U.uGust.value);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.p[i * 3 + 1] = -100; continue; }
      this.life[i] -= dt / this.max[i];
      const k = i * 3, px = this.p[k], py = this.p[k + 1], pz = this.p[k + 2];
      // завихрения: синусы по высоте и времени — искры кружат, а не летят по прямой
      this.v[k] += (Math.sin(py * 3.1 + t * 2.3 + i) * 1.6 + (wx - this.v[k]) * 0.8) * dt;
      this.v[k + 2] += (Math.cos(py * 2.7 + t * 1.9 + i * 0.7) * 1.6 + (wz - this.v[k + 2]) * 0.8) * dt;
      this.v[k + 1] += (0.15 - this.v[k + 1] * 0.35) * dt;
      this.p[k] = px + this.v[k] * dt; this.p[k + 1] = py + this.v[k + 1] * dt; this.p[k + 2] = pz + this.v[k + 2] * dt;
    }
    for (let i = 0; i < this.n; i++) if (this.life[i] < 0) this.life[i] = 0;
    this.points.geometry.getAttribute('position').needsUpdate = true; this.aLife.needsUpdate = true;
  }
  dispose() { this.points.geometry.dispose(); this.mat.dispose(); }
}

// ───────── сам костёр ─────────
export class Campfire {
  readonly group = new THREE.Group();
  readonly light = new THREE.PointLight(0xff8c42, 10, 22, 1.7);
  private fill = new THREE.PointLight(0xff6a2a, 6, 6, 2);
  private flames = makeFlames();
  private sparks = new Sparks();
  smoke: SmokeFx;
  private smokeAcc = 0;
  private popT = 2;
  /** Сила огня 0..1.5 (настройка сцены). */
  power = 1;
  /** Множитель частиц из настроек графики. */
  particles = 1;
  /** Треск: звук «щелчка» в момент выброса искр. */
  onPop: ((k: number) => void) | null = null;
  k = 1;

  constructor(scene: THREE.Scene) {
    this.group.add(firewood(), this.flames, this.sparks.points);
    this.light.position.set(0, 0.75, 0);
    this.light.shadow.bias = -0.004; this.light.shadow.normalBias = 0.03; this.light.shadow.camera.near = 0.2;
    this.fill.position.set(0, 0.25, 0);
    this.group.add(this.light, this.fill);
    this.smoke = new SmokeFx(scene);
    this.smoke.setLight(new THREE.Color(0.55, 0.5, 0.52));
  }
  setShadow(size: number) {
    this.light.castShadow = size > 0;
    if (size > 0 && this.light.shadow.mapSize.x !== size) { this.light.shadow.mapSize.set(size, size); this.light.shadow.map?.dispose(); this.light.shadow.map = null; }
  }
  setPx(px: number) { this.sparks.setPx(px); }
  update(dt: number, t: number) {
    // мерцание: сумма синусов + шум, вспышки после «щелчков»
    const f = 0.82 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1 + 1.3) * 0.04 + Math.sin(t * 2.1) * 0.06 + (Math.random() - 0.5) * 0.05;
    this.popT -= dt;
    let pop = 0;
    if (this.popT <= 0) { this.popT = 0.6 + Math.random() * 3.2; pop = 0.5 + Math.random() * 0.5; this.sparks.burst(Math.round((6 + pop * 18) * this.particles)); this.onPop?.(pop); }
    this.k += ((f + pop * 0.35) * this.power - this.k) * Math.min(1, dt * 12);
    U.uFireK.value = this.k;
    this.light.intensity = 10 * this.k; this.fill.intensity = 2.5 * this.k;
    this.light.position.set(Math.sin(t * 5.1) * 0.06, 0.75 + Math.sin(t * 3.7) * 0.05, Math.cos(t * 4.3) * 0.06);
    (this.flames.material as THREE.ShaderMaterial).uniforms.uBright.value = 0.95 * Math.min(1.3, 0.55 + this.power * 0.55);
    this.sparks.update(dt, t, this.particles * this.power);
    // дым: светлые клубы, сносятся ветром
    this.smoke.wind = { x: U.uWind.value.x * (0.8 + U.uGust.value), z: U.uWind.value.y * (0.8 + U.uGust.value) };
    this.smokeAcc += dt * 3.5 * this.particles;
    while (this.smokeAcc > 1) { this.smokeAcc--; this.smoke.puff('dark', (Math.random() - 0.5) * 0.3, 1.15, (Math.random() - 0.5) * 0.3, 0.6); }
    this.smoke.update(dt);
  }
  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | undefined; mt?.dispose?.(); });
    this.sparks.dispose(); this.smoke.dispose(); this.light.dispose(); this.fill.dispose();
  }
}
