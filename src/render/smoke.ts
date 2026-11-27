// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Дым, пар и пламя: мягкие клубы-billboard'ы (раньше — кубики). Один инстансный меш на все клубы:
// позиция, размер, поворот, цвет и прозрачность — атрибуты инстанса; форма клуба — шум в шейдере.
import * as THREE from 'three';

export type PuffKind = 'dark' | 'light' | 'steam' | 'fire' | 'dust' | 'vapor';
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; rot: number; spin: number; r: number; g: number; b: number; a: number; emis: number; seed: number; drag: number }

const CAP = 1200;

const VERT = /* glsl */`
attribute vec3 aPos;
attribute vec4 aCol;   // rgb, прозрачность
attribute vec4 aSz;    // размер, поворот, свечение, сид
varying vec2 vUv;
varying vec4 vCol;
varying vec2 vE;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vCol = aCol; vE = aSz.zw;
  vec4 mvPosition = modelViewMatrix * vec4(aPos, 1.0);
  float c = cos(aSz.y), s = sin(aSz.y);
  vec2 q = position.xy * aSz.x;
  mvPosition.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const FRAG = /* glsl */`
uniform vec3 uLight;
varying vec2 vUv;
varying vec4 vCol;
varying vec2 vE;
#include <fog_pars_fragment>
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
void main() {
  vec2 p = vUv - 0.5;
  float d = length(p) * 2.0;
  float n = n2(vUv * 3.5 + vE.y * 17.0) * 0.6 + n2(vUv * 7.0 - vE.y * 9.0) * 0.4;
  float a = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.55) * vCol.a;
  if (a < 0.01) discard;
  // освещение: сверху светлее (клуб — шар), свечение пламени не зависит от света
  float lit = 0.78 + 0.32 * (0.5 - p.y) ;
  vec3 col = mix(vCol.rgb * uLight * lit, vCol.rgb * (1.2 + 0.4 * n), vE.x);
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}
`;

export class SmokeFx {
  private list: Puff[] = [];
  private mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private aPos = new Float32Array(CAP * 3); private aCol = new Float32Array(CAP * 4); private aSz = new Float32Array(CAP * 4);
  private mat: THREE.ShaderMaterial;
  /** Множитель количества (настройка «Частицы»). */
  mul = 1;
  constructor(private scene: THREE.Scene) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index; this.geo.setAttribute('position', base.getAttribute('position')); this.geo.setAttribute('uv', base.getAttribute('uv'));
    this.geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(this.aPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(this.aCol, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSz', new THREE.InstancedBufferAttribute(this.aSz, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLight: { value: new THREE.Color(1, 1, 1) } }]),
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }
  /** Освещённость клубов (небо + солнце), задаётся каждый кадр. */
  setLight(c: THREE.Color) { this.mat.uniforms.uLight.value.copy(c); }

  /** Клуб: дым (тёмный/светлый), пар, пламя, пыль. k — размер. */
  puff(kind: PuffKind, x: number, y: number, z: number, k = 1, vx = 0, vz = 0) {
    if (this.list.length >= CAP) return;
    const r = Math.random;
    let c: [number, number, number], a = 0.75, life = 3.2, size = 0.55, grow = 0.55, vy = 1.4 + r() * 0.6, emis = 0, drag = 0.25;
    if (kind === 'dark') { const g = 0.2 + r() * 0.1; c = [g, g * 0.98, g * 0.96]; a = 0.8; life = 4 + r() * 1.5; size = 0.6; grow = 0.7; }
    else if (kind === 'light') { const g = 0.72 + r() * 0.12; c = [g, g, g * 1.02]; a = 0.6; life = 3.4 + r(); size = 0.5; grow = 0.65; }
    else if (kind === 'steam') { c = [0.95, 0.96, 0.98]; a = 0.55; life = 1.4 + r() * 0.6; size = 0.32; grow = 0.9; vy = 1.1 + r() * 0.5; drag = 0.6; }
    else if (kind === 'vapor') { const g = 0.9 + r() * 0.08; c = [g, g, g * 1.01]; a = 0.5; life = 6 + r() * 2.5; size = 1.5; grow = 1.1; vy = 2.4 + r() * 0.8; drag = 0.12; }
    else if (kind === 'fire') { c = [1, 0.45 + r() * 0.25, 0.12]; a = 0.9; life = 0.5 + r() * 0.3; size = 0.32; grow = -0.25; vy = 1.8 + r(); emis = 1; }
    else { const g = 0.62 + r() * 0.1; c = [g * 1.05, g, g * 0.85]; a = 0.45; life = 1.6 + r() * 0.8; size = 0.45; grow = 0.5; vy = 0.3 + r() * 0.3; drag = 1.2; }
    this.list.push({ x: x + (r() - 0.5) * 0.15, y, z: z + (r() - 0.5) * 0.15, vx: vx + (r() - 0.5) * 0.4, vy, vz: vz + (r() - 0.5) * 0.4, life, max: life, size: size * k * (0.8 + r() * 0.4), grow: grow * k, rot: r() * 6.28, spin: (r() - 0.5) * 0.8, r: c[0], g: c[1], b: c[2], a, emis, seed: r(), drag });
  }
  /** Ветер (м/с) сносит дым. */
  wind = { x: 0.35, z: 0.1 };

  update(dt: number) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) { L[i] = L[L.length - 1]; L.pop(); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx = (p.vx - this.wind.x) * k + this.wind.x; p.vz = (p.vz - this.wind.z) * k + this.wind.z;
      p.vy *= Math.exp(-0.35 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.size = Math.max(0.05, p.size + p.grow * dt); p.rot += p.spin * dt;
    }
    for (let i = 0; i < L.length; i++) {
      const p = L[i], t = 1 - p.life / p.max; // 0 → 1
      const fade = Math.min(1, t * 6) * (1 - t) * (1 - t * 0.3);
      this.aPos[i * 3] = p.x; this.aPos[i * 3 + 1] = p.y; this.aPos[i * 3 + 2] = p.z;
      this.aCol[i * 4] = p.r; this.aCol[i * 4 + 1] = p.g; this.aCol[i * 4 + 2] = p.b; this.aCol[i * 4 + 3] = p.a * fade;
      this.aSz[i * 4] = p.size; this.aSz[i * 4 + 1] = p.rot; this.aSz[i * 4 + 2] = p.emis; this.aSz[i * 4 + 3] = p.seed;
    }
    this.geo.instanceCount = L.length;
    for (const n of ['aPos', 'aCol', 'aSz']) { const a = this.geo.getAttribute(n) as THREE.InstancedBufferAttribute; a.needsUpdate = true; a.clearUpdateRanges(); a.addUpdateRange(0, L.length * a.itemSize); }
  }
  get count() { return this.list.length; }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mat.dispose(); }
}
