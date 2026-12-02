// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Реквизит сцены меню: наряженная ёлка (гирлянда с бегущими огнями, шары, звезда, подарки), брёвна-скамейки,
// пень с фонарём, чайник у огня, поленница, термос; кружки и палочки с маршмеллоу для рук персонажей.
import * as THREE from 'three';
import { GeoBuilder } from '@n1ks/engine';
import { rng } from './glsl';
import { natureMat } from './nature';

const SNOW = 0xeef3fb, BARK = 0x4f3826, BARK2 = 0x5a4130, WOOD_END = 0xc9a070, RING = 0x9a7048;

// ───────── ёлка ─────────
const TREE_NEEDLE = [0x1c4a2c, 0x21533a, 0x1a4428, 0x265c3a];
interface Tier { y: number; r: number; h: number }

export class XmasTree {
  readonly group = new THREE.Group();
  private bulbs: THREE.InstancedMesh;
  private bulbCol: THREE.Color[] = [];
  private bulbS: number[] = [];
  private star: THREE.Mesh;
  private glow: THREE.Mesh;
  readonly light = new THREE.PointLight(0xffc27a, 2.5, 7, 2);
  /** Режим гирлянды: 0 — бегущие огни, 1 — мерцание, 2 — ровный свет. Меняется сам каждые ~20 с. */
  private mode = 0; private modeT = 20;
  private disposables: { dispose(): void }[] = [];

  constructor(H = 3.7) {
    const r = rng(2027), g = new GeoBuilder();
    const tiers: Tier[] = [];
    g.cone(0, 0, 0, 0.13, 0.7, BARK, 7, 0, 0.1);
    const N = 9;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = 0.45 + u * (H - 1.25);
      const rad = 1.28 - u * 1.02, h = 1.05 - u * 0.45, rot = r() * 6.28, sides = 11;
      tiers.push({ y, r: rad, h });
      g.cone(0, y, 0, rad, h, TREE_NEEDLE[i % 4], sides, rot);
      g.cone(0, y - 0.08, 0, rad * 0.95, 0.18, TREE_NEEDLE[(i + 1) % 4], sides, rot + 0.28, rad * 0.75);
      // лёгкий снег на ярусах (ёлка стоит под открытым небом)
      g.cone(0, y + h * 0.42, 0, rad * 0.6, h * 0.42, SNOW, sides, rot + 0.14);
    }
    g.cone(0, H - 0.75, 0, 0.18, 0.7, TREE_NEEDLE[1], 8, 0.2);
    const tm = new THREE.Mesh(g.build(), natureMat(0.06));
    tm.castShadow = true; tm.receiveShadow = true;
    this.group.add(tm);
    this.disposables.push(tm.geometry, tm.material as THREE.Material);

    // радиус хвои на высоте y (огибающая ярусов)
    const env = (y: number) => { let m = 0; for (const t of tiers) if (y >= t.y && y <= t.y + t.h) m = Math.max(m, t.r * (1 - (y - t.y) / t.h)); return m; };

    // гирлянда: провод по спирали, лампочки на равных шагах
    const pts: THREE.Vector3[] = [];
    const turns = 6.2, y0 = 0.62, y1 = H - 0.9;
    for (let i = 0; i <= 400; i++) {
      const s = i / 400, y = y0 + (y1 - y0) * s, a = s * turns * Math.PI * 2;
      const rr = env(y) * 0.93 + 0.02;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, y + Math.sin(a * 3) * 0.02, Math.sin(a) * rr));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 600, 0.006, 4), new THREE.MeshStandardMaterial({ color: 0x0f1a12, roughness: 0.6 }));
    this.group.add(wire); this.disposables.push(wire.geometry, wire.material as THREE.Material);
    const NB = 130;
    const bgeo = new THREE.SphereGeometry(0.03, 8, 6); bgeo.scale(1, 1.35, 1);
    this.bulbs = new THREE.InstancedMesh(bgeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), NB);
    const PAL = [0xffc46b, 0xff4a4a, 0x55c8ff, 0x7dff8a, 0xffe08a, 0xff7ad9];
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NB; i++) {
      const p = curve.getPointAt((i + 0.5) / NB);
      m4.makeTranslation(p.x * 1.02, p.y - 0.025, p.z * 1.02);
      this.bulbs.setMatrixAt(i, m4);
      this.bulbCol.push(new THREE.Color(PAL[i % PAL.length]));
      this.bulbS.push((i + 0.5) / NB);
      this.bulbs.setColorAt(i, this.bulbCol[i]);
    }
    this.group.add(this.bulbs); this.disposables.push(bgeo, this.bulbs.material as THREE.Material);

    // шары: стекло с металлом, отражают огонь
    const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.75 }), 34);
    const caps = new GeoBuilder();
    const BPAL = [0xc8202a, 0xd9a632, 0xb8c4d4, 0x2a5bc8, 0x8a1a3a, 0xd9a632];
    const used: THREE.Vector3[] = [];
    let k = 0, guard = 0;
    while (k < 34 && guard++ < 2000) {
      const y = 0.6 + r() * (H - 1.65), a = r() * 6.28;
      const rr = env(y) * 0.9;
      if (rr < 0.12) continue;
      const p = new THREE.Vector3(Math.cos(a) * rr, y - 0.05, Math.sin(a) * rr);
      if (used.some((q) => q.distanceTo(p) < 0.3)) continue;
      used.push(p);
      const s = 0.055 + r() * 0.04 * (1 - y / H) + 0.015;
      balls.setMatrixAt(k, m4.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
      balls.setColorAt(k, new THREE.Color(BPAL[k % BPAL.length]));
      caps.cyl(p.x, p.y + s * 0.85, p.z, s * 0.28, s * 0.35, 0xc9973a, 6);
      k++;
    }
    balls.count = k; balls.castShadow = true;
    this.group.add(balls); this.disposables.push(balls.geometry, balls.material as THREE.Material);
    const capsM = new THREE.Mesh(caps.build(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.3 }));
    this.group.add(capsM); this.disposables.push(capsM.geometry, capsM.material as THREE.Material);

    // звезда
    const sh = new THREE.Shape();
    for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, rr = i % 2 ? 0.1 : 0.24; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
    const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
    sg.translate(0, 0, -0.02);
    this.star = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xffb43a, emissiveIntensity: 2.2, metalness: 0.6, roughness: 0.3 }));
    this.star.position.set(0, H + 0.05, 0);
    this.group.add(this.star); this.disposables.push(sg, this.star.material as THREE.Material);
    // мягкое свечение звезды — плоскость с радиальным градиентом (всегда к камере)
    const gm = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); c.xy += position.xy * 1.4; gl_Position = projectionMatrix * c; }',
      fragmentShader: 'uniform float uK; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = exp(-d * d * 7.0) * 0.5 + exp(-d * 18.0) * 0.6; float rays = pow(max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) < 0.012 ? 1.0 : 0.0, 1.0) * (1.0 - d) * 0.4; gl_FragColor = vec4(vec3(1.0, 0.78, 0.4) * (a + rays) * uK, 1.0); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gm);
    this.glow.position.copy(this.star.position); this.glow.renderOrder = 6;
    this.group.add(this.glow); this.disposables.push(this.glow.geometry, gm);
    this.light.position.set(0, H * 0.55, 0.9);
    this.group.add(this.light);

    // подарки под ёлкой
    const gifts = new GeoBuilder();
    const G: [number, number, number, number, number, number, number][] = [
      [0.75, 0.55, 0.34, 0.3, 0.3, 0xb23a28, 0xd8b048], [0.28, 0.85, 0.26, 0.22, 0.26, 0x2e5a8a, 0xe8e2d4], [-0.7, 0.6, 0.4, 0.26, 0.32, 0x2f6f3b, 0xd23a2a], [-0.2, 0.95, 0.2, 0.18, 0.2, 0x7a4fc0, 0xd8b048],
    ];
    for (const [x, z, w, h, d, c, rb] of G) {
      const rot = (x + z) * 2;
      gifts.box(x, 0, z, w, h, d, c, { rotY: rot });
      gifts.box(x, 0, z, w + 0.01, h + 0.005, 0.035, rb, { rotY: rot });
      gifts.box(x, 0, z, 0.035, h + 0.005, d + 0.01, rb, { rotY: rot });
      gifts.blob(x, h + 0.01, z, 0.05, rb, Math.round(x * 100), 0.2, 0.6, 0.2);
      gifts.box(x, h, z, w * 0.9, 0.025, d * 0.9, SNOW, { rotY: rot + 0.05, taper: 0.85 });
    }
    const gfm = new THREE.Mesh(gifts.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    gfm.castShadow = true; gfm.receiveShadow = true;
    this.group.add(gfm); this.disposables.push(gfm.geometry, gfm.material as THREE.Material);
  }

  update(dt: number, t: number) {
    this.modeT -= dt;
    if (this.modeT <= 0) { this.mode = (this.mode + 1) % 3; this.modeT = 16 + Math.random() * 10; }
    const c = new THREE.Color();
    for (let i = 0; i < this.bulbCol.length; i++) {
      const s = this.bulbS[i];
      let k: number;
      if (this.mode === 0) k = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin((s * 40 - t * 2.2) * Math.PI * 0.5), 3);
      else if (this.mode === 1) k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.3 + (i % 7) * 0.31) + i * 2.1));
      else k = 0.85 + 0.1 * Math.sin(t * 2 + i);
      c.copy(this.bulbCol[i]).multiplyScalar(0.6 + k * 2.6);
      this.bulbs.setColorAt(i, c);
    }
    this.bulbs.instanceColor!.needsUpdate = true;
    this.star.rotation.y = Math.sin(t * 0.4) * 0.25;
    (this.glow.material as THREE.ShaderMaterial).uniforms.uK.value = 0.85 + 0.15 * Math.sin(t * 1.7);
    this.light.intensity = 2.2 + 0.6 * Math.sin(t * 2.1);
  }
  dispose() { for (const d of this.disposables) d.dispose(); this.light.dispose(); }
}

// ───────── скамейки, пень, поленница ─────────
/** Бревно-скамейка вдоль оси x, длина L; сверху стёрт снег там, где сидят. */
export function logBench(L: number, seed: number): THREE.BufferGeometry {
  const g = new GeoBuilder(), r = rng(seed);
  g.cyl(0, 0.2, 0, 0.21, L, BARK, 11, 'x');
  for (const s of [-1, 1]) { g.cyl(s * (L / 2 + 0.005), 0.2, 0, 0.19, 0.012, WOOD_END, 11, 'x'); g.cyl(s * (L / 2 + 0.01), 0.2, 0, 0.1, 0.006, RING, 9, 'x'); }
  for (let i = 0; i < 9; i++) { const x = -L / 2 + 0.1 + r() * (L - 0.2), a = r() * 6.28; g.box(x, 0.2 + Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.18 + r() * 0.2, 0.02, 0.03, BARK2, { rotX: a, cy: true }); }
  // подпорки, чтобы бревно не каталось
  for (const s of [-1, 1]) g.box(s * (L / 2 - 0.25), 0, 0.16, 0.08, 0.14, 0.1, BARK2, { rotX: -0.4 }), g.box(s * (L / 2 - 0.25), 0, -0.16, 0.08, 0.14, 0.1, BARK2, { rotX: 0.4 });
  // снег по краям (в середине — сидят)
  for (const s of [-1, 1]) g.box(s * (L / 2 - 0.14), 0.4, 0, 0.24, 0.05, 0.2, SNOW, { taper: 0.7 });
  return g.build();
}

export function stump(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cone(0, 0, 0, 0.3, 0.46, BARK, 10, 0.2, 0.26);
  g.cyl(0, 0.46, 0, 0.255, 0.012, WOOD_END, 10);
  for (const rr of [0.18, 0.11, 0.05]) g.cyl(0, 0.462 + (0.2 - rr) * 0.01, 0, rr, 0.004, RING, 10);
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; g.box(Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26, 0.12, 0.18, 0.22, BARK2, { rotY: -a, rotX: 0.5, taper: 0.4 }); }
  return g.build();
}

export function woodpile(): THREE.BufferGeometry {
  const g = new GeoBuilder(), r = rng(8);
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5 - row; i++) {
    const x = (i - (4 - row) / 2) * 0.2, y = 0.1 + row * 0.17, rr = 0.085 + r() * 0.015;
    g.cyl(x, y, 0, rr, 0.7 + r() * 0.1, BARK, 7, 'z', r());
    g.cyl(x, y, 0.37, rr * 0.9, 0.01, WOOD_END, 7, 'z');
  }
  g.box(0, 0.78, 0, 0.8, 0.07, 0.62, SNOW, { taper: 0.7 });
  return g.build();
}

// ───────── предметы на земле (материал построек: металл, эмаль, стекло) ─────────
export function kettle(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const CU = 0xb86a3a, DK = 0x2c2a2e;
  g.cone(0, 0, 0, 0.13, 0.05, DK, 12, 0, 0.13);
  g.cone(0, 0.04, 0, 0.13, 0.15, CU, 12, 0, 0.09);
  g.cone(0, 0.19, 0, 0.09, 0.03, CU, 12, 0, 0.05);
  g.cyl(0, 0.22, 0, 0.025, 0.025, DK, 8);
  g.tube([0.1, 0.07, 0], [0.2, 0.17, 0], 0.018, CU, 8);
  g.tube([-0.09, 0.2, 0], [-0.05, 0.28, 0], 0.008, DK, 6); g.tube([-0.05, 0.28, 0], [0.05, 0.28, 0], 0.008, DK, 6); g.tube([0.05, 0.28, 0], [0.09, 0.2, 0], 0.008, DK, 6);
  return g.build();
}
export function thermos(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.045, 0.26, 0x2f6f3b, 12); g.cyl(0, 0.26, 0, 0.047, 0.06, 0x9aa2ac, 12); g.cyl(0, 0.1, 0, 0.046, 0.02, 0x9aa2ac, 12);
  return g.build();
}
export function lanternGeo(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const DK = 0x2c2a2e, BR = 0xc9973a;
  g.cyl(0, 0, 0, 0.08, 0.03, DK, 8); g.cyl(0, 0.2, 0, 0.075, 0.025, DK, 8); g.cone(0, 0.225, 0, 0.075, 0.06, DK, 8, 0, 0.02);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.box(Math.cos(a) * 0.065, 0.03, Math.sin(a) * 0.065, 0.012, 0.17, 0.012, DK); }
  g.tube([-0.05, 0.29, 0], [0, 0.34, 0], 0.006, BR, 6); g.tube([0, 0.34, 0], [0.05, 0.29, 0], 0.006, BR, 6);
  return g.build();
}

/** Кружка: эмаль с тёмным ободком, ручка; поверхность напитка. Ось — +Y, ручка — по +X. */
export function mugGeo(body: number, drink: number, marsh = false): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.042, 0.095, body, 12);
  g.cyl(0, 0.092, 0, 0.044, 0.008, 0x2a2c33, 12);
  g.cyl(0, 0.078, 0, 0.038, 0.004, drink, 12);
  g.tube([0.04, 0.075, 0], [0.068, 0.068, 0], 0.008, body, 6); g.tube([0.068, 0.068, 0], [0.07, 0.03, 0], 0.008, body, 6); g.tube([0.07, 0.03, 0], [0.04, 0.022, 0], 0.008, body, 6);
  if (marsh) for (const [x, z, a] of [[-0.012, 0.01, 0.3], [0.014, -0.008, 1.2], [0.0, -0.02, 2.1], [-0.016, -0.014, 0.8]]) g.box(x, 0.08, z, 0.018, 0.016, 0.018, 0xf2efe6, { rotY: a, taper: 0.9 });
  return g.build();
}

/** Палочка для маршмеллоу: ось — +Y (от ладони к концу), длина ~0.95. Маршмеллоу — отдельный меш (меняет цвет). */
export function roastStick(): { stick: THREE.BufferGeometry; marsh: THREE.BufferGeometry } {
  const g = new GeoBuilder();
  g.tube([0, -0.08, 0], [0, 0.55, 0], 0.011, 0x7a5232, 6);
  g.tube([0, 0.55, 0], [0.012, 0.93, 0.008], 0.007, 0x7a5232, 5);
  g.tube([0, 0.4, 0], [0.06, 0.5, 0.01], 0.004, 0x7a5232, 4); // сучок
  const m = new GeoBuilder();
  m.cyl(0, -0.022, 0, 0.022, 0.044, 0xf2efe6, 10);
  return { stick: g.build(), marsh: m.build() };
}
