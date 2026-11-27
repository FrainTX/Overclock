// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Живой фон интро и главного меню: стена сцепленных low-poly шестерён (Three.js, пиксельный рендер)
// и слой 2D-эффектов поверх (искры, пар, угольки, ударные кольца, вспышка).
import * as THREE from 'three';
import { makeDetailTex } from '../render/textures';

const PIX = 3; // размер «пикселя» на экране

interface GearDef { parent: number; ang: number; teeth: number; brass: boolean; z?: number }
// Дерево шестерён: каждая сцеплена с родителем под углом ang (градусы). Модуль зуба общий → зубья сходятся точно.
const GEARS: GearDef[] = [
  { parent: -1, ang: 0, teeth: 30, brass: true },
  { parent: 0, ang: -18, teeth: 14, brass: false },
  { parent: 1, ang: 38, teeth: 22, brass: true },
  { parent: 2, ang: -42, teeth: 12, brass: false },
  { parent: 3, ang: -22, teeth: 32, brass: true },
  { parent: 0, ang: -100, teeth: 16, brass: false },
  { parent: 5, ang: -160, teeth: 24, brass: true },
  { parent: 2, ang: 74, teeth: 16, brass: false },
  { parent: 4, ang: 78, teeth: 13, brass: false },
  { parent: 7, ang: 8, teeth: 26, brass: true },
  { parent: 0, ang: 118, teeth: 18, brass: false },
  { parent: 6, ang: -60, teeth: 14, brass: false },
];
const ROOT_POS: [number, number] = [-5.4, 1.5];
const MOD = 0.105; // радиус делительной окружности = teeth * MOD

function gearGeo(teeth: number): THREE.BufferGeometry {
  const R = teeth * MOD, r0 = R - 0.12, r1 = R + 0.13, s = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, w = Math.PI / teeth;
    const pts: [number, number][] = [[a - w * 0.5, r0], [a - w * 0.28, r1], [a + w * 0.28, r1], [a + w * 0.5, r0]];
    pts.forEach(([aa, rr], k) => { const x = Math.cos(aa) * rr, y = Math.sin(aa) * rr; if (i === 0 && k === 0) s.moveTo(x, y); else s.lineTo(x, y); });
  }
  s.closePath();
  const hole = (x: number, y: number, r: number, n = 8) => { const h = new THREE.Path(); for (let i = 0; i <= n; i++) { const a = -(i / n) * Math.PI * 2; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i === 0) h.moveTo(px, py); else h.lineTo(px, py); } s.holes.push(h); };
  hole(0, 0, Math.max(0.12, R * 0.09), 6);
  if (teeth >= 14) { const n = teeth >= 24 ? 6 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.3; hole(Math.cos(a) * R * 0.56, Math.sin(a) * R * 0.56, R * (teeth >= 24 ? 0.17 : 0.19), 8); } }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -0.18);
  return g;
}
function hubGeo(R: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(R * 0.26 + 0.08, R * 0.3 + 0.1, 0.56, 8); g.rotateX(Math.PI / 2); return g;
}

interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; kind: 0 | 1 | 2; size: number }
interface Ring { x: number; y: number; t: number; max: number }

export class Backdrop {
  readonly root = document.createElement('div');
  private glCv = document.createElement('canvas');
  private fxCv = document.createElement('canvas');
  private fx: CanvasRenderingContext2D;
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
  private gears: { m: THREE.Group; def: GearDef; x: number; y: number; R: number; rot: number }[] = [];
  private forge = new THREE.PointLight(0xffa860, 0, 60, 1.2);
  private forge2 = new THREE.PointLight(0xffc080, 0, 60, 1.2);
  private parts: Part[] = [];
  private rings: Ring[] = [];
  private raf = 0; private last = 0; private running = false;
  private ang = 0; private mx = 0; private my = 0; private cx = 0; private cy = 0; private time = 0;
  private flashA = 0; private steamA = 0;
  private disposers: (() => void)[] = [];

  /** Скорость главной шестерни (рад/с), накал света 0..1, тряска (px), появление каждой шестерни 0..1, количество угольков. */
  speed = 0.22; heat = 0.75; shake = 0; emberRate = 14;
  gearIn: number[] = GEARS.map(() => 1);
  /** Затемнение по центру (для читаемости текста) делает CSS; здесь — общая яркость сцены. */
  dim = 1;

  constructor(parent: HTMLElement) {
    this.root.className = 'backdrop';
    this.glCv.className = 'backdrop-gl'; this.fxCv.className = 'backdrop-fx';
    const shade = document.createElement('div'); shade.className = 'backdrop-shade';
    this.root.append(this.glCv, shade, this.fxCv);
    parent.prepend(this.root);
    this.fx = this.fxCv.getContext('2d')!;
    this.r = new THREE.WebGLRenderer({ canvas: this.glCv, antialias: false, powerPreference: 'low-power' });
    this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.setClearColor(0x0b0908);
    this.scene.fog = new THREE.Fog(0x0b0908, 14, 34);

    const tex = makeDetailTex(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.5, 0.5);
    const brass = new THREE.MeshPhongMaterial({ color: 0xc9973a, specular: 0x6a5020, shininess: 14, flatShading: true, map: tex });
    const brassD = new THREE.MeshPhongMaterial({ color: 0x8a6220, specular: 0x4a3818, shininess: 10, flatShading: true, map: tex });
    const steel = new THREE.MeshPhongMaterial({ color: 0x8a94a0, specular: 0x4a5560, shininess: 16, flatShading: true, map: tex });
    const steelD = new THREE.MeshPhongMaterial({ color: 0x4c545e, specular: 0x8a94a0, shininess: 16, flatShading: true, map: tex });
    const wallMat = new THREE.MeshPhongMaterial({ color: 0x2b241f, specular: 0x4a3a2a, shininess: 8, flatShading: true, map: tex });

    // задняя стена из клёпаных плит и трубы
    const wall = new THREE.Group();
    for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.9, 2.9, 0.3), wallMat); p.position.set(i * 4, j * 3 + (i & 1 ? 1.5 : 0), -1.5 - ((i * 7 + j * 3) & 1) * 0.12); wall.add(p);
      for (const [dx, dy] of [[-1.7, -1.2], [1.7, -1.2], [-1.7, 1.2], [1.7, 1.2]]) { const rv = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), brassD); rv.position.set(p.position.x + dx, p.position.y + dy, p.position.z + 0.2); wall.add(rv); }
    }
    for (const [y, rad, mat] of [[5.6, 0.34, brassD], [4.9, 0.2, steelD], [-5.7, 0.4, steelD], [-4.9, 0.18, brassD]] as [number, number, THREE.Material][]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 44, 8), mat); pipe.rotation.z = Math.PI / 2; pipe.position.set(0, y, -0.9); wall.add(pipe);
      for (let x = -18; x <= 18; x += 4.5) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.35, rad * 1.35, 0.3, 8), brass); fl.rotation.z = Math.PI / 2; fl.position.set(x + (y > 0 ? 1 : 0), y, -0.9); wall.add(fl); }
    }
    this.scene.add(wall);

    // шестерни
    GEARS.forEach((def, i) => {
      const R = def.teeth * MOD;
      let x = ROOT_POS[0], y = ROOT_POS[1];
      if (def.parent >= 0) { const p = this.gears[def.parent], a = (def.ang * Math.PI) / 180; x = p.x + Math.cos(a) * (p.R + R); y = p.y + Math.sin(a) * (p.R + R); }
      const g = new THREE.Group();
      g.add(new THREE.Mesh(gearGeo(def.teeth), def.brass ? brass : steel));
      g.add(new THREE.Mesh(hubGeo(R), def.brass ? brassD : steelD));
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 6), def.brass ? steel : brass); axle.rotation.x = Math.PI / 2; g.add(axle);
      g.position.set(x, y, (def.z ?? 0) + (i % 3) * 0.02);
      this.scene.add(g);
      this.gears.push({ m: g, def, x, y, R, rot: 0 });
    });

    this.scene.add(new THREE.AmbientLight(0x6a5646, 1.1));
    const rim = new THREE.DirectionalLight(0x9fb8ff, 0.7); rim.position.set(-5, 9, 7); this.scene.add(rim);
    this.forge.position.set(4, -5, 11); this.forge2.position.set(-9, 6, 10);
    this.scene.add(this.forge, this.forge2);
    this.cam.position.set(0, 0, 17);

    const on = (t: EventTarget, ev: string, fn: (e: any) => void) => { t.addEventListener(ev, fn); this.disposers.push(() => t.removeEventListener(ev, fn)); };
    on(window, 'resize', () => this.resize());
    on(window, 'mousemove', (e: MouseEvent) => { this.mx = (e.clientX / window.innerWidth) * 2 - 1; this.my = (e.clientY / window.innerHeight) * 2 - 1; });
    this.resize();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.r.setSize(Math.max(160, Math.round(w / PIX)), Math.max(90, Math.round(h / PIX)), false);
    this.fxCv.width = Math.max(160, Math.round(w / PIX)); this.fxCv.height = Math.max(90, Math.round(h / PIX));
    this.cam.aspect = w / h;
    // на узких экранах отодвигаем камеру, чтобы механизм помещался
    this.cam.position.z = 17 * Math.max(1, (16 / 9) / this.cam.aspect * 0.9);
    this.cam.updateProjectionMatrix();
  }

  /** Экранные координаты (CSS px) центра шестерни — для искр в точке удара. */
  gearScreen(i: number): [number, number] {
    const g = this.gears[i], v = new THREE.Vector3(g.x, g.y, 0).project(this.cam);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight];
  }
  get gearCount() { return GEARS.length; }

  // ── эффекты (координаты — CSS px) ──
  sparks(x: number, y: number, n: number, pow = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (30 + Math.random() * 150) * pow;
      this.parts.push({ x: x / PIX, y: y / PIX, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50 * pow, life: 0, max: 0.35 + Math.random() * 0.7, kind: 0, size: 1 });
    }
  }
  steam(x: number, y: number, n: number, pow = 1, spread = 60) {
    for (let i = 0; i < n; i++) this.parts.push({ x: (x + (Math.random() - 0.5) * spread) / PIX, y: y / PIX, vx: (Math.random() - 0.5) * 40 * pow, vy: -(20 + Math.random() * 70) * pow, life: 0, max: 1.0 + Math.random() * 1.4, kind: 1, size: 4 + Math.random() * 10 });
  }
  ring(x: number, y: number, max = 0.7) { this.rings.push({ x: x / PIX, y: y / PIX, t: 0, max }); }
  flash(a = 1) { this.flashA = Math.max(this.flashA, a); }
  /** Белая паровая завеса 0..1 (переход между сценами интро). */
  veil(a: number) { this.steamA = a; }

  start() {
    if (this.running) return;
    this.running = true; this.root.classList.remove('off'); this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      this.frame(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  /** Остановить отрисовку (на время игры). */
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.root.classList.add('off'); this.parts = []; this.rings = []; }

  private frame(dt: number) {
    this.time += dt; this.ang += this.speed * dt;
    // вращение по дереву сцепления
    this.gears.forEach((g, i) => {
      if (g.def.parent < 0) g.rot = this.ang;
      else { const p = this.gears[g.def.parent], th = (g.def.ang * Math.PI) / 180; g.rot = th + Math.PI - Math.PI / g.def.teeth + ((th - p.rot) * p.def.teeth) / g.def.teeth; }
      const k = this.gearIn[i] ?? 1;
      if (k >= 1) { g.m.position.set(g.x, g.y, g.m.position.z); g.m.rotation.set(0, 0, g.rot); g.m.visible = true; } else if (k <= 0) g.m.visible = false;
      else {
        // влёт: издалека по дуге, с доворотом и «отскоком» в конце
        const e = 1 - Math.pow(1 - k, 3), back = Math.sin(k * Math.PI) * 0.06;
        const d = Math.hypot(g.x, g.y) || 1, far = (1 - e) * 16 - back * 3;
        g.m.visible = true;
        g.m.position.set(g.x + (g.x / d) * far, g.y + (g.y / d) * far * 0.7, (1 - e) * 9);
        g.m.rotation.set((1 - e) * 1.4, (1 - e) * -1.1, g.rot + (1 - e) * 5);
      }
    });
    const flick = 0.92 + Math.sin(this.time * 9) * 0.04 + Math.sin(this.time * 23) * 0.04;
    this.forge.intensity = 34 * this.heat * flick * this.dim; this.forge2.intensity = 22 * this.heat * (2 - flick) * this.dim;
    this.forge.color.setRGB(1, 0.6 + 0.08 * this.heat, 0.34 + 0.06 * this.heat);
    // камера: медленный дрейф + параллакс от мыши + тряска
    this.cx += (this.mx - this.cx) * Math.min(1, dt * 2.5); this.cy += (this.my - this.cy) * Math.min(1, dt * 2.5);
    const sx = this.shake ? (Math.random() - 0.5) * this.shake * 0.02 : 0, sy = this.shake ? (Math.random() - 0.5) * this.shake * 0.02 : 0;
    this.cam.position.x = Math.sin(this.time * 0.11) * 0.5 + this.cx * 0.7 + sx;
    this.cam.position.y = Math.cos(this.time * 0.09) * 0.3 - this.cy * 0.45 + sy;
    this.cam.lookAt(this.cx * 0.2, -this.cy * 0.12, 0);
    this.r.render(this.scene, this.cam);

    // ── 2D-слой ──
    const c = this.fx, W = this.fxCv.width, H = this.fxCv.height;
    c.clearRect(0, 0, W, H);
    // угольки поднимаются снизу
    if (Math.random() < this.emberRate * dt) this.parts.push({ x: Math.random() * W, y: H + 2, vx: (Math.random() - 0.5) * 8, vy: -(10 + Math.random() * 22), life: 0, max: 3 + Math.random() * 4, kind: 2, size: Math.random() < 0.25 ? 2 : 1 });
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += dt;
      if (p.life > p.max) { this.parts.splice(i, 1); continue; }
      const k = p.life / p.max;
      if (p.kind === 0) {
        p.vy += 420 * dt; p.vx *= 1 - dt * 1.2; p.x += (p.vx * dt) / PIX; p.y += (p.vy * dt) / PIX;
        c.fillStyle = k < 0.25 ? '#fff8dc' : k < 0.6 ? '#ffb23e' : '#c8501e';
        c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        if (k < 0.5) { c.fillStyle = 'rgba(255,170,70,0.35)'; c.fillRect(Math.round(p.x - (p.vx * 0.012) / PIX), Math.round(p.y - (p.vy * 0.012) / PIX), 1, 1); }
      } else if (p.kind === 1) {
        p.x += (p.vx * dt) / PIX; p.y += (p.vy * dt) / PIX; p.vx *= 1 - dt * 0.6;
        const s = Math.round(p.size * (0.5 + k * 1.4));
        c.fillStyle = `rgba(232,226,214,${0.42 * (1 - k)})`;
        c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      } else {
        p.x += ((p.vx + Math.sin(this.time * 1.3 + p.max * 7) * 6) * dt) / PIX * PIX * 0.34; p.y += (p.vy * dt) / PIX;
        const a = Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k) * (0.5 + 0.5 * Math.sin(this.time * 6 + p.max * 9));
        c.fillStyle = `rgba(255,${150 + Math.round(60 * (1 - k))},70,${a * 0.9})`;
        c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt;
      if (r.t > r.max) { this.rings.splice(i, 1); continue; }
      const k = r.t / r.max, rad = (1 - Math.pow(1 - k, 3)) * Math.max(W, H) * 0.55;
      c.strokeStyle = `rgba(255,214,150,${0.55 * (1 - k)})`; c.lineWidth = Math.max(1, 5 * (1 - k));
      c.beginPath(); c.arc(r.x, r.y, rad, 0, Math.PI * 2); c.stroke();
    }
    if (this.steamA > 0.003) { c.fillStyle = `rgba(236,230,218,${Math.min(1, this.steamA)})`; c.fillRect(0, 0, W, H); }
    if (this.flashA > 0.003) { c.fillStyle = `rgba(255,236,196,${Math.min(1, this.flashA)})`; c.fillRect(0, 0, W, H); this.flashA *= Math.exp(-dt * 7); }
  }

  dispose() {
    this.stop();
    for (const d of this.disposers) d();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.r.dispose(); this.root.remove();
  }
}
