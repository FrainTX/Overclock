// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Эффекты персонажа: пыль из-под ног, щепки/искры, брызги и круги на воде, шлейф инструмента, пламя ранца.
// Свои пулы частиц (не делят лимит с частицами мира).
import * as THREE from 'three';

type Kind = 0 | 1 | 2 | 3; // 0 пыль (всплывает, растёт, тает), 1 осколок (гравитация, вращение), 2 капля, 3 свечение (искра/пламя)
interface P { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; rot: number; kind: Kind; floor: number }
interface Ring { m: THREE.Mesh; t: number; dur: number; size: number }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(0.5, 0.7, 0.2).normalize(), _c = new THREE.Color();
const TRAIL_N = 12;

export class CharFx {
  private solid: THREE.InstancedMesh; private glow: THREE.InstancedMesh;
  private ls: P[] = []; private lg: P[] = [];
  private rings: Ring[] = [];
  private trail: THREE.Mesh; private trailPts: { a: THREE.Vector3; b: THREE.Vector3; age: number }[] = [];
  private trailCol = new THREE.Color(0xfff0d0); private trailLive = false;
  private jetLight = new THREE.PointLight(0xff9a3a, 0, 9, 1.8);
  private jetK = 0;

  /** Множитель количества частиц из настроек графики (0..2). */
  mul = 1;
  constructor(private scene: THREE.Scene, private waterY = 0) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    this.solid = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), 260);
    this.glow = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }), 160);
    for (const m of [this.solid, this.glow]) { m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set(0xffffff)); scene.add(m); }
    const ringGeo = new THREE.RingGeometry(0.82, 1, 20).rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false; m.renderOrder = 3; scene.add(m);
      this.rings.push({ m, t: 1, dur: 1, size: 1 });
    }
    // шлейф: лента из TRAIL_N пар точек (основание–кончик), цвет вершин гаснет к хвосту
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false; this.trail.visible = false; scene.add(this.trail);
    scene.add(this.jetLight);
  }

  private add(glow: boolean, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, kind: Kind, color: number, k = 1, floor = -1e9) {
    const L = glow ? this.lg : this.ls, mesh = glow ? this.glow : this.solid, cap = glow ? 160 : 260;
    if (L.length >= cap || (this.mul < 1 && Math.random() >= this.mul)) return;
    L.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx, vy, vz), life, max: life, size, rot: Math.random() * 6, kind, floor });
    mesh.setColorAt(L.length - 1, _c.setHex(color).multiplyScalar(k));
  }

  /** Пыль: n мягких клубов, расходятся от точки. dir — направление сноса (обычно против движения). */
  dust(x: number, y: number, z: number, color: number, n: number, spread = 0.6, up = 0.5, dx = 0, dz = 0, size = 0.11) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = spread * (0.4 + Math.random() * 0.8);
      this.add(false, x + Math.cos(a) * 0.08, y + 0.04, z + Math.sin(a) * 0.08, Math.cos(a) * sp + dx, up * (0.4 + Math.random() * 0.8), Math.sin(a) * sp + dz, 0.45 + Math.random() * 0.4, size * (0.7 + Math.random() * 0.7), 0, color, 0.85 + Math.random() * 0.3);
    }
  }
  /** Кольцо пыли при приземлении. */
  landRing(x: number, y: number, z: number, color: number, power: number) {
    const n = Math.round(8 + power * 10);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.3, sp = 1.4 + power * 2.2 + Math.random() * 0.6;
      this.add(false, x + Math.cos(a) * 0.2, y + 0.05, z + Math.sin(a) * 0.2, Math.cos(a) * sp, 0.35 + Math.random() * 0.5, Math.sin(a) * sp, 0.5 + Math.random() * 0.35, 0.12 + power * 0.08 + Math.random() * 0.06, 0, color, 0.85 + Math.random() * 0.3);
    }
  }
  /** Осколки/щепки: летят веером от удара в сторону (dx, dz). */
  chips(x: number, y: number, z: number, color: number, n: number, dx = 0, dz = 0, floor = -1e9) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = 1 + Math.random() * 2.4;
      this.add(false, x, y, z, Math.cos(a) * sp + dx * 2.5, 1.8 + Math.random() * 3.2, Math.sin(a) * sp + dz * 2.5, 0.5 + Math.random() * 0.5, 0.05 + Math.random() * 0.07, 1, color, 0.8 + Math.random() * 0.4, floor);
    }
  }
  /** Искры (светятся). */
  sparks(x: number, y: number, z: number, color: number, n: number, speed = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = speed * (0.3 + Math.random() * 0.8);
      this.add(true, x, y, z, Math.cos(a) * sp, 1 + Math.random() * speed * 0.8, Math.sin(a) * sp, 0.18 + Math.random() * 0.3, 0.035 + Math.random() * 0.035, 3, color, 1);
    }
  }
  /** Всплеск: капли вверх и круг на воде. */
  splash(x: number, z: number, power: number) {
    const n = Math.round(6 + power * 16);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = (0.5 + Math.random() * 1.6) * (0.5 + power);
      this.add(false, x + Math.cos(a) * 0.15, this.waterY + 0.05, z + Math.sin(a) * 0.15, Math.cos(a) * sp, (2 + Math.random() * 3.5) * (0.5 + power * 0.7), Math.sin(a) * sp, 0.5 + Math.random() * 0.4, 0.05 + Math.random() * 0.06, 2, Math.random() < 0.5 ? 0xdff2ff : 0x9fd4f2, 1, this.waterY);
    }
    this.ripple(x, z, 0.9 + power * 1.6, 0.9 + power * 0.5);
    if (power > 0.5) this.ripple(x, z, 0.5 + power, 0.6);
  }
  /** Расходящийся круг на воде. */
  ripple(x: number, z: number, size = 0.9, dur = 0.9) {
    let r = this.rings[0];
    for (const o of this.rings) { if (o.t >= 1) { r = o; break; } if (o.t > r.t) r = o; }
    r.t = 0; r.dur = dur; r.size = size; r.m.position.set(x, this.waterY + 0.03, z); r.m.visible = true;
  }

  /** Шлейф инструмента: вызывать каждый кадр; k — сила размаха 0..1 (0 — шлейф гаснет). */
  swingTrail(base: THREE.Vector3, tip: THREE.Vector3, k: number, color = 0xfff0d0) {
    if (k > 0.02) {
      if (!this.trailLive) { this.trailPts.length = 0; this.trailLive = true; }
      this.trailCol.setHex(color);
      this.trailPts.unshift({ a: base.clone(), b: tip.clone(), age: 0 });
      if (this.trailPts.length > TRAIL_N) this.trailPts.pop();
    } else this.trailLive = false;
  }

  /** Пламя ранца: два сопла. on — тяга включена. */
  jet(on: boolean, l: THREE.Vector3, r: THREE.Vector3, dt: number, vx = 0, vz = 0) {
    this.jetK += ((on ? 1 : 0) - this.jetK) * Math.min(1, dt * 12);
    this.jetLight.intensity = this.jetK * (9 + Math.random() * 5);
    this.jetLight.position.set((l.x + r.x) / 2, l.y - 0.4, (l.z + r.z) / 2);
    if (!on) return;
    for (const p of [l, r]) {
      for (let i = 0; i < 2; i++) this.add(true, p.x + (Math.random() - 0.5) * 0.05, p.y - Math.random() * 0.1, p.z + (Math.random() - 0.5) * 0.05, vx * 0.4 + (Math.random() - 0.5) * 0.7, -5 - Math.random() * 3, vz * 0.4 + (Math.random() - 0.5) * 0.7, 0.14 + Math.random() * 0.14, 0.1 + Math.random() * 0.07, 3, Math.random() < 0.4 ? 0xfff0b0 : Math.random() < 0.6 ? 0xffa23a : 0xff5a1a, 1);
      if (Math.random() < dt * 22) this.add(false, p.x, p.y - 0.5, p.z, vx * 0.2 + (Math.random() - 0.5) * 0.6, -1.6, vz * 0.2 + (Math.random() - 0.5) * 0.6, 0.7 + Math.random() * 0.5, 0.14 + Math.random() * 0.08, 0, 0x6a6660, 0.8 + Math.random() * 0.4);
    }
  }

  update(dt: number) {
    for (const [L, mesh] of [[this.ls, this.solid], [this.lg, this.glow]] as [P[], THREE.InstancedMesh][]) {
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i];
        p.life -= dt;
        if (p.life <= 0) {
          const last = L.length - 1;
          if (i !== last) { L[i] = L[last]; mesh.getColorAt(last, _c); mesh.setColorAt(i, _c); }
          L.pop(); continue;
        }
        if (p.kind === 0) { const d = Math.exp(-dt * 3.2); p.v.x *= d; p.v.z *= d; p.v.y += (0.35 - p.v.y) * dt * 3; }
        else if (p.kind === 3) { p.v.y -= 9 * dt; const d = Math.exp(-dt * 2.5); p.v.x *= d; p.v.z *= d; }
        else p.v.y -= 16 * dt;
        p.p.addScaledVector(p.v, dt);
        if (p.p.y < p.floor && p.v.y < 0) { if (p.kind === 2) { if (Math.random() < 0.25) this.ripple(p.p.x, p.p.z, 0.25, 0.5); p.life = 0.001; } else { p.p.y = p.floor; p.v.y *= -0.3; p.v.x *= 0.5; p.v.z *= 0.5; } }
      }
      for (let i = 0; i < L.length; i++) {
        const p = L[i], u = 1 - p.life / p.max;
        const s = p.kind === 0 ? p.size * (0.6 + u * 2.2) * Math.min(1, p.life * 3.5) : p.kind === 3 ? p.size * (1 - u * 0.7) : p.size * Math.min(1, p.life * 5);
        _q.setFromAxisAngle(_ax, p.rot + (p.kind === 0 ? u * 1.5 : p.life * 9));
        mesh.setMatrixAt(i, _m.compose(p.p, _q, _s.set(s, s, s)));
      }
      mesh.count = L.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt / r.dur);
      const s = r.size * (0.25 + 0.75 * (1 - (1 - r.t) ** 2));
      r.m.scale.set(s, 1, s);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - r.t) ** 1.5;
      if (r.t >= 1) r.m.visible = false;
    }
    // шлейф
    const pts = this.trailPts;
    for (const p of pts) p.age += dt;
    while (pts.length && pts[pts.length - 1].age > 0.16) pts.pop();
    if (pts.length < 2) { this.trail.visible = false; return; }
    const pos = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute, col = this.trail.geometry.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < TRAIL_N; i++) {
      const p = pts[Math.min(i, pts.length - 1)], k = i < pts.length ? Math.max(0, 1 - p.age / 0.16) ** 1.5 * 0.55 : 0;
      pos.setXYZ(i * 2, p.a.x, p.a.y, p.a.z); pos.setXYZ(i * 2 + 1, p.b.x, p.b.y, p.b.z);
      col.setXYZ(i * 2, this.trailCol.r * k * 0.25, this.trailCol.g * k * 0.25, this.trailCol.b * k * 0.25);
      col.setXYZ(i * 2 + 1, this.trailCol.r * k, this.trailCol.g * k, this.trailCol.b * k);
    }
    pos.needsUpdate = true; col.needsUpdate = true; this.trail.visible = true;
  }

  dispose() {
    for (const m of [this.solid, this.glow, this.trail, ...this.rings.map((r) => r.m)]) { this.scene.remove(m); (m.material as THREE.Material).dispose(); }
    this.solid.geometry.dispose(); this.trail.geometry.dispose(); this.rings[0].m.geometry.dispose();
    this.scene.remove(this.jetLight);
  }
}
