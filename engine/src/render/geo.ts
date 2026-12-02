// N1ks Engine · построитель low-poly геометрии: коробки/пирамиды с цветом вершин и UV с постоянной плотностью пикселей.
// Для шейдера построек каждая вершина несёт ещё: координаты на грани в метрах и размер грани (surf — фаски,
// швы, кладка, волокна) и класс материала (mtl — сталь, латунь, кирпич, дерево, стекло, раскалённое…).
import * as THREE from 'three';

/** Палитра материалов игры: цвет грани → класс материала для шейдера (номер 0..255). По умолчанию 0. */
let classify: (hex: number) => number = () => 0;
/** Подключить палитру материалов (OVERCLOCK — render/matclass). Действует на все GeoBuilder. */
export function setMaterialClassifier(fn: (hex: number) => number) { classify = fn; }

const TEX_SCALE = 0.5; // 32px текстура на 2 м → 16 px/м
const _c = new THREE.Color();
/** Грань без рёбер (торцы цилиндров, треугольники конусов): ни фасок, ни швов по краям. */
const NOSURF = [500, 500, 1000, 1000];

export interface BoxOpts { rotY?: number; rotX?: number; rotZ?: number; taper?: number; taperZ?: number; shade?: number; /** y — центр бокса (поворот вокруг середины) */ cy?: boolean }

export class GeoBuilder {
  private pos: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];
  private sf: number[] = [];
  private mt: number[] = [];
  /** Класс материала для следующих граней (по цвету; NaN — определить по цвету). */
  private mcur = 0;

  private tri(a: number[], b: number[], c: number[], r: number, g: number, bl: number, ua: number[], ub: number[], uc: number[], sa = NOSURF, sb = NOSURF, sc = NOSURF) {
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.col.push(r, g, bl, r, g, bl, r, g, bl);
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    this.sf.push(...sa, ...sb, ...sc);
    this.mt.push(this.mcur, this.mcur, this.mcur);
  }
  /** Грань-четырёхугольник. soft — грань цилиндра/конуса: боковые рёбра не фаски (соседняя грань продолжает поверхность). */
  private quad(a: number[], b: number[], c: number[], d: number[], hex: number, k: number, soft = false) {
    _c.setHex(hex);
    this.mcur = classify(hex);
    const r = _c.r * k, g = _c.g * k, bl = _c.b * k;
    const wm = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hm = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const w = wm * TEX_SCALE, h = hm * TEX_SCALE;
    const o = (a[0] * 0.37 + a[1] * 0.61 + a[2] * 0.83) % 1; // сдвиг, чтобы грани не повторялись
    const u0 = [o, o], u1 = [o + w, o], u2 = [o + w, o + h], u3 = [o, o + h];
    // координаты на грани (м) и её размер; у «мягких» граней ширина условно огромная — рёбер по ширине нет
    const W = soft ? 1000 : wm, x0 = soft ? 500 : 0, x1 = soft ? 500 + wm : wm;
    const s0 = [x0, 0, W, hm], s1 = [x1, 0, W, hm], s2 = [x1, hm, W, hm], s3 = [x0, hm, W, hm];
    this.tri(a, b, c, r, g, bl, u0, u1, u2, s0, s1, s2);
    this.tri(a, c, d, r, g, bl, u0, u2, u3, s0, s2, s3);
  }

  /** Скругление коробок: доля от наименьшего размера (0 — острые рёбра). Персонаж строится со скруглением. */
  static ROUND = 0;

  /** Коробка: (x, yНиз, z) — центр основания. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, hex: number, o: BoxOpts = {}): this {
    if (GeoBuilder.ROUND > 0 && Math.min(w, h, d) > 0.025) return this.cbox(x, y, z, w, h, d, hex, o, Math.min(w, h, d) * GeoBuilder.ROUND);
    const tx = o.taper ?? 1, tz = o.taperZ ?? o.taper ?? 1;
    const hw = w / 2, hd = d / 2;
    const y0 = o.cy ? -h / 2 : 0, y1t = y0 + h;
    const raw = [
      [-hw, y0, -hd], [hw, y0, -hd], [hw, y0, hd], [-hw, y0, hd],
      [-hw * tx, y1t, -hd * tz], [hw * tx, y1t, -hd * tz], [hw * tx, y1t, hd * tz], [-hw * tx, y1t, hd * tz],
    ];
    const cy = Math.cos(o.rotY ?? 0), sy = Math.sin(o.rotY ?? 0);
    const cx = Math.cos(o.rotX ?? 0), sx = Math.sin(o.rotX ?? 0);
    const cz = Math.cos(o.rotZ ?? 0), sz = Math.sin(o.rotZ ?? 0);
    const p = raw.map(([px, py, pz]) => {
      // поворот вокруг основания: X, затем Z, затем Y
      let y1 = py * cx - pz * sx, z1 = py * sx + pz * cx;
      let x1 = px * cz - y1 * sz; y1 = px * sz + y1 * cz;
      const x2 = x1 * cy + z1 * sy, z2 = -x1 * sy + z1 * cy;
      return [x + x2, y + y1, z + z2];
    });
    const s = o.shade ?? 1;
    const [b0, b1, b2, b3, t0, t1, t2, t3] = p;
    this.quad(t3, t2, t1, t0, hex, s * 1.06);   // верх
    this.quad(b0, b1, b2, b3, hex, s * 0.7);    // низ
    this.quad(b3, b2, t2, t3, hex, s);          // +z
    this.quad(b1, b0, t0, t1, hex, s * 0.92);   // -z
    this.quad(b2, b1, t1, t2, hex, s * 0.96);   // +x
    this.quad(b0, b3, t3, t0, hex, s * 0.88);   // -x
    return this;
  }

  /** Коробка с фаской по всем рёбрам и углам (26 граней) — мягкий силуэт. */
  cbox(x: number, y: number, z: number, w: number, h: number, d: number, hex: number, o: BoxOpts, b: number): this {
    const tx = o.taper ?? 1, tz = o.taperZ ?? o.taper ?? 1, hw = w / 2, hh = h / 2, hd = d / 2;
    const cy = Math.cos(o.rotY ?? 0), sy = Math.sin(o.rotY ?? 0), cx = Math.cos(o.rotX ?? 0), sx = Math.sin(o.rotX ?? 0), cz = Math.cos(o.rotZ ?? 0), sz = Math.sin(o.rotZ ?? 0);
    const P = (px: number, py: number, pz: number): number[] => {
      const f = (py + hh) / h, kx = 1 + (tx - 1) * f, kz = 1 + (tz - 1) * f;   // сужение к верху
      px *= kx; pz *= kz; py += hh;
      let y1 = py * cx - pz * sx; const z1 = py * sx + pz * cx;
      const x1 = px * cz - y1 * sz; y1 = px * sz + y1 * cz;
      return [x + x1 * cy + z1 * sy, y + y1, z + -x1 * sy + z1 * cy];
    };
    // для угла (sx, sy, sz) три точки: сдвинутая по X-грани, по Y-грани, по Z-грани
    const cX = (a: number, bb: number, c: number) => P(a * hw, bb * (hh - b), c * (hd - b));
    const cY = (a: number, bb: number, c: number) => P(a * (hw - b), bb * hh, c * (hd - b));
    const cZ = (a: number, bb: number, c: number) => P(a * (hw - b), bb * (hh - b), c * hd);
    const s = o.shade ?? 1;
    // грани
    for (const a of [-1, 1]) {
      this.quad(cX(a, -1, -1), cX(a, -1, 1), cX(a, 1, 1), cX(a, 1, -1), hex, s * (a > 0 ? 0.96 : 0.88));
      this.quad(cY(-1, a, -1), cY(1, a, -1), cY(1, a, 1), cY(-1, a, 1), hex, s * (a > 0 ? 1.06 : 0.7));
      this.quad(cZ(-1, -1, a), cZ(1, -1, a), cZ(1, 1, a), cZ(-1, 1, a), hex, s * (a > 0 ? 1 : 0.92));
    }
    // рёбра
    for (const a of [-1, 1]) for (const c of [-1, 1]) {
      this.quad(cX(a, c, -1), cX(a, c, 1), cY(a, c, 1), cY(a, c, -1), hex, s * (c > 0 ? 1.02 : 0.8));   // X–Y, вдоль Z
      this.quad(cX(a, -1, c), cX(a, 1, c), cZ(a, 1, c), cZ(a, -1, c), hex, s * 0.94);                    // X–Z, вдоль Y
      this.quad(cY(-1, a, c), cY(1, a, c), cZ(1, a, c), cZ(-1, a, c), hex, s * (a > 0 ? 1.03 : 0.78));   // Y–Z, вдоль X
    }
    // углы
    _c.setHex(hex); this.mcur = classify(hex);
    for (const a of [-1, 1]) for (const bb of [-1, 1]) for (const c of [-1, 1]) {
      const k = s * (bb > 0 ? 1.02 : 0.78);
      this.tri(cX(a, bb, c), cY(a, bb, c), cZ(a, bb, c), _c.r * k, _c.g * k, _c.b * k, [0, 0], [0.1, 0], [0, 0.1]);
    }
    return this;
  }

  /** Пирамида/конус с n гранями; (x, yНиз, z) — центр основания. topR>0 — усечённая. */
  cone(x: number, y: number, z: number, r: number, h: number, hex: number, sides = 4, rot = 0, topR = 0): this {
    _c.setHex(hex);
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i / sides) * Math.PI * 2, a1 = rot + ((i + 1) / sides) * Math.PI * 2;
      const k = 0.86 + 0.18 * ((i * 7) % sides) / sides;
      const p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r];
      const p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r];
      if (topR > 0) {
        const q0 = [x + Math.cos(a0) * topR, y + h, z + Math.sin(a0) * topR];
        const q1 = [x + Math.cos(a1) * topR, y + h, z + Math.sin(a1) * topR];
        this.quad(p1, p0, q0, q1, hex, k, sides > 5);
      } else {
        const w = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) * TEX_SCALE, hh = Math.hypot(r, h) * TEX_SCALE;
        this.mcur = classify(hex);
        this.tri(p1, p0, [x, y + h, z], _c.r * k, _c.g * k, _c.b * k, [0, 0], [w, 0], [w / 2, hh]);
      }
    }
    if (topR > 0) { // крышка
      this.mcur = classify(hex);
      for (let i = 0; i < sides; i++) {
        const a0 = rot + (i / sides) * Math.PI * 2, a1 = rot + ((i + 1) / sides) * Math.PI * 2;
        this.tri([x, y + h, z], [x + Math.cos(a1) * topR, y + h, z + Math.sin(a1) * topR], [x + Math.cos(a0) * topR, y + h, z + Math.sin(a0) * topR],
          _c.r * 1.06, _c.g * 1.06, _c.b * 1.06, [0, 0], [topR, 0], [0, topR]);
      }
    }
    return this;
  }

  /** Призма-цилиндр. axis 'y': (x,y,z) — центр основания; 'x'/'z': (x,y,z) — центр цилиндра. */
  cyl(x: number, y: number, z: number, r: number, len: number, hex: number, sides = 8, axis: 'x' | 'y' | 'z' = 'y', rot = Math.PI / 8): this {
    const map = (a: number, t: number): number[] => {
      const u = Math.cos(a) * r, v = Math.sin(a) * r;
      if (axis === 'y') return [x + u, y + t, z + v];
      if (axis === 'x') return [x + t - len / 2, y + v, z + u];
      return [x + u, y + v, z + t - len / 2];
    };
    for (let i = 0; i < sides; i++) {
      const a0 = rot + (i / sides) * Math.PI * 2, a1 = rot + ((i + 1) / sides) * Math.PI * 2;
      // освещённость грани зависит от её нормали (верх светлее)
      const ny = axis === 'y' ? 0 : Math.sin((a0 + a1) / 2);
      const k = 0.84 + 0.2 * (ny * 0.5 + 0.5);
      if (axis === 'y') this.quad(map(a1, 0), map(a0, 0), map(a0, len), map(a1, len), hex, k, sides > 5);
      else this.quad(map(a0, 0), map(a1, 0), map(a1, len), map(a0, len), hex, k, sides > 5);
    }
    // торцы
    _c.setHex(hex); this.mcur = classify(hex);
    for (const [t, k, flip] of [[0, 0.8, true], [len, 1.04, false]] as [number, number, boolean][]) {
      const c = axis === 'y' ? [x, y + t, z] : axis === 'x' ? [x + t - len / 2, y, z] : [x, y, z + t - len / 2];
      for (let i = 0; i < sides; i++) {
        const a0 = rot + (i / sides) * Math.PI * 2, a1 = rot + ((i + 1) / sides) * Math.PI * 2;
        const p0 = map(a0, t), p1 = map(a1, t);
        const f = axis === 'y' ? !flip : flip;
        if (f) this.tri(c, p0, p1, _c.r * k, _c.g * k, _c.b * k, [0, 0], [r * TEX_SCALE, 0], [0, r * TEX_SCALE]);
        else this.tri(c, p1, p0, _c.r * k, _c.g * k, _c.b * k, [0, 0], [r * TEX_SCALE, 0], [0, r * TEX_SCALE]);
      }
    }
    return this;
  }

  /** Труба между двумя любыми точками (напорные водоводы, раскосы-трубы): боковая поверхность и торцы. */
  tube(a: number[], b: number[], r: number, hex: number, sides = 10, caps = true): this {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]);
    if (L < 1e-5) return this;
    const w = [d[0] / L, d[1] / L, d[2] / L];
    const h = Math.abs(w[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
    let u = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]; const ul = Math.hypot(u[0], u[1], u[2]); u = [u[0] / ul, u[1] / ul, u[2] / ul];
    const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const P = (o: number[], ang: number) => { const c = Math.cos(ang) * r, s2 = Math.sin(ang) * r; return [o[0] + u[0] * c + v[0] * s2, o[1] + u[1] * c + v[1] * s2, o[2] + u[2] * c + v[2] * s2]; };
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const ny = (u[1] * Math.cos((a0 + a1) / 2) + v[1] * Math.sin((a0 + a1) / 2));
      this.quad(P(a, a0), P(a, a1), P(b, a1), P(b, a0), hex, 0.84 + 0.2 * (ny * 0.5 + 0.5), true);
    }
    if (caps) {
      _c.setHex(hex); this.mcur = classify(hex);
      for (const [o, flip] of [[a, true], [b, false]] as [number[], boolean][]) for (let i = 0; i < sides; i++) {
        const p0 = P(o, (i / sides) * Math.PI * 2), p1 = P(o, ((i + 1) / sides) * Math.PI * 2);
        if (flip) this.tri(o, p1, p0, _c.r * 0.9, _c.g * 0.9, _c.b * 0.9, [0, 0], [r * TEX_SCALE, 0], [0, r * TEX_SCALE]);
        else this.tri(o, p0, p1, _c.r * 0.9, _c.g * 0.9, _c.b * 0.9, [0, 0], [r * TEX_SCALE, 0], [0, r * TEX_SCALE]);
      }
    }
    return this;
  }

  /**
   * Неровный «комок» (крона, валун): икосаэдр, разбитый на 80 граней, вершины сдвинуты шумом; каждая грань
   * своего оттенка (k — разброс). sy — сплющивание по высоте, flat — срезать низ (камень лежит на земле).
   */
  blob(x: number, y: number, z: number, r: number, hex: number, seed = 1, rough = 0.22, sy = 1, k = 0.18, flat = false): this {
    const t = (1 + Math.sqrt(5)) / 2;
    const V: number[][] = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; });
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    const mid = new Map<string, number>();
    const mp = (a: number, b: number) => { const key = a < b ? a + '_' + b : b + '_' + a; let i = mid.get(key); if (i === undefined) { const v = [(V[a][0] + V[b][0]) / 2, (V[a][1] + V[b][1]) / 2, (V[a][2] + V[b][2]) / 2], l = Math.hypot(v[0], v[1], v[2]); V.push([v[0] / l, v[1] / l, v[2] / l]); i = V.length - 1; mid.set(key, i); } return i; };
    F = F.flatMap(([a, b, c]) => { const ab = mp(a, b), bc = mp(b, c), ca = mp(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const P = V.map((v) => { const d = 1 + (rnd() - 0.5) * 2 * rough; let py = v[1] * r * d * sy; if (flat && py < -r * 0.25 * sy) py = -r * 0.25 * sy + (py + r * 0.25 * sy) * 0.15; return [x + v[0] * r * d, y + py, z + v[2] * r * d]; });
    _c.setHex(hex); this.mcur = classify(hex);
    for (const [a, b, c] of F) {
      const ny = (P[a][1] + P[b][1] + P[c][1]) / 3 - y;
      const sh = (1 - k / 2 + rnd() * k) * (0.86 + 0.22 * Math.max(-1, Math.min(1, ny / (r * sy))));  // верх светлее
      this.tri(P[a], P[b], P[c], _c.r * sh, _c.g * sh, _c.b * sh, [0, 0], [r * TEX_SCALE, 0], [0, r * TEX_SCALE]);
    }
    return this;
  }

  /** Корпус-«выдавка» (кузова машин): замкнутый выпуклый профиль точек [z, y, полуширина] против часовой стрелки
   *  (z вправо, y вверх — снизу спереди вверх, по крыше назад, вниз по корме), поперёк — x. Полуширина у каждой точки
   *  своя: так получаются завал боковин и сужение к носу. (x, y, z) — сдвиг всего профиля. */
  hull(x: number, y: number, z: number, prof: [number, number, number][], hex: number, o: { shade?: number } = {}): this {
    const s = o.shade ?? 1, n = prof.length;
    const P = (i: number, side: number) => { const [pz, py, hw] = prof[(i + n) % n]; return [x + side * hw, y + py, z + pz]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, dz = prof[j][0] - prof[i][0], dy = prof[j][1] - prof[i][1], L = Math.hypot(dz, dy) || 1, ny = -dz / L;
      this.quad(P(i, -1), P(i, 1), P(j, 1), P(j, -1), hex, s * (ny >= 0 ? 0.94 + 0.12 * ny : 0.94 + 0.24 * ny));
    }
    _c.setHex(hex); this.mcur = classify(hex);
    const uv = (p: number[]) => [p[2] * TEX_SCALE, p[1] * TEX_SCALE];
    for (const side of [1, -1]) {
      const k = s * (side > 0 ? 0.96 : 0.88), r = _c.r * k, g = _c.g * k, b = _c.b * k, a = P(0, side);
      for (let i = 1; i < n - 1; i++) {
        const p = P(i, side), q = P(i + 1, side);
        if (side > 0) this.tri(a, q, p, r, g, b, uv(a), uv(q), uv(p)); else this.tri(a, p, q, r, g, b, uv(a), uv(p), uv(q));
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('surf', new THREE.Float32BufferAttribute(this.sf, 4));
    g.setAttribute('mtl', new THREE.Float32BufferAttribute(this.mt, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}
