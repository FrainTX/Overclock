// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Видимая сборка на стендах: изделие собирается из настоящих деталей по своему чертежу (game/asmplans.ts),
// по ходу цикла рецепта. Деталь лежит в лотке своего сырья → оснастка подъезжает, берёт её, несёт, ставит
// на место → крепит (сварка, винты, заклёпки, пайка, запрессовка, намотка) → в конце проверка/покраска и
// готовое изделие уходит на лоток выхода.
// Оснастка: паровой стенд — мостовой кран с тросом и захватом; электро/робо/нано — два робота с расчётом
// суставов (левый берёт из левых лотков, правый — из правых); сборочный цех — изделие едет на поддоне по
// рольгангу через три портала; линия плат — плата едет по ленте: установщик → печь пайки → камера.
// Координаты — в системе постройки (центр площадки, +z — фасад). Всё считается заново каждый кадр от p.
import { ITEMS } from '../data/items';
import { PART_EXT } from '../render/asmParts';
import { planFor, type Plan, type Part, type V3 } from './asmplans';

export type FxKind = 'spark' | 'steam' | 'dust';
export interface AsmOut {
  /** деталь: вид, точка, повороты (YXZ), масштаб, основной и акцентный цвет, свечение 0..1 */
  part(kind: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, c: number, c2: number, glow: number): void;
  /** оснастка (цвета запечены) */
  rig(kind: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number): void;
  fx(kind: FxKind, x: number, y: number, z: number): void;
}
export type RigKind = 'crane' | 'robot' | 'line' | 'pcb';

const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lin = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// ───────── цвета ─────────
const NAMED: Record<string, number> = {
  steel: 0x8a929c, steel_d: 0x5a6068, dark: 0x2a2c30, rubber: 0x26272a, glass: 0x9fc8d8, copper: 0xb86a3a, brass: 0xc8a050,
  wood: 0x9a6a3e, white: 0xd8d4c8, red: 0xb83a2a, green: 0x2f7a4a, blue: 0x3a5f8a, yellow: 0xd8b030, black: 0x1c1d20,
  primer: 0x8e9298, cream: 0xd8ccb0, chrome: 0xc8ccd0, gold: 0xd8b048, silver: 0xb8bcc4, olive: 0x5a6a3a, orange: 0xc8642a,
};
const rgbHex = (c: number[]) => (c[0] << 16) | (c[1] << 8) | c[2];
const lighter = (c: number[]) => [Math.min(255, c[0] * 1.35 + 20), Math.min(255, c[1] * 1.35 + 20), Math.min(255, c[2] * 1.35 + 20)];
function colOf(c: number | string | undefined, ins: string[], out: string, acc: boolean): number {
  if (typeof c === 'number') {
    const it = ITEMS[ins[c]]; if (!it) return NAMED.steel;
    return rgbHex(acc ? (it.icon.c2 ?? lighter(it.icon.c)) : it.icon.c);
  }
  if (c === 'o' || c === 'o2') { const it = ITEMS[out]; if (!it) return NAMED.steel; return rgbHex(c === 'o2' || acc ? (it.icon.c2 ?? lighter(it.icon.c)) : it.icon.c); }
  return NAMED[c ?? 'steel'] ?? NAMED.steel;
}
const mixHex = (a: number, b: number, k: number) => {
  const r = mix((a >> 16) & 255, (b >> 16) & 255, k), g = mix((a >> 8) & 255, (b >> 8) & 255, k), bl = mix(a & 255, b & 255, k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};

// ───────── оснастка стендов ─────────
interface RigDef {
  kind: RigKind; F: V3; scale: number; lanes: V3[]; misc: V3; carry: number;
  /** точка, куда кладут готовое изделие, и куда оно съезжает (лоток выхода) */
  drop: V3; chute: V3;
  robots?: V3[];
  stations?: number[];
}
const RIGS: Record<RigKind, RigDef> = {
  crane: {
    kind: 'crane', F: [0, 1.07, 0.15], scale: 1.4, carry: 1.98,
    lanes: [[-0.66, 1.07, -0.22], [0.64, 1.07, -0.22], [-0.66, 1.07, 0.24], [0.64, 1.07, 0.2], [-0.66, 1.07, 0.64], [0.5, 1.07, -0.32]],
    misc: [0.02, 1.07, -0.34], drop: [0, 1.07, 0.66], chute: [0, 0.26, 1.62],
  },
  robot: {
    kind: 'robot', F: [0, 1.07, 0.22], scale: 1.4, carry: 1.84,
    lanes: [[-0.6, 1.07, -0.24], [0.6, 1.07, -0.24], [-0.6, 1.07, 0.24], [0.6, 1.07, 0.24], [-0.6, 1.07, 0.66], [0.6, 1.07, 0.66]],
    misc: [0, 1.07, -0.3], drop: [0, 1.07, 0.68], chute: [0, 0.26, 1.62],
    robots: [[-0.95, 0.57, -0.85], [0.95, 0.57, -0.85]],
  },
  line: {
    kind: 'line', F: [0, 0.73, 1.5], scale: 1.6, carry: 1.92,
    lanes: [[-0.5, 0.3, 1.02], [-0.25, 0.3, 1.02], [0, 0.3, 1.02], [0.25, 0.3, 1.02], [0.5, 0.3, 1.02], [0.38, 0.3, 1.93]],
    misc: [-0.38, 0.3, 1.93], drop: [-0.5, 0.73, 1.5], chute: [-0.5, 0.26, 2.12],
    stations: [2.1, 0.8, -0.5],
  },
  pcb: {
    kind: 'pcb', F: [-0.7, 0.825, 0], scale: 1, carry: 1.07,
    lanes: [[-1.25, 0.78, -0.26], [-1.1, 0.78, -0.26], [-0.95, 0.78, -0.26], [-0.8, 0.78, -0.26], [-0.65, 0.78, -0.26], [-0.5, 0.78, -0.26]],
    misc: [-0.35, 0.78, -0.26], drop: [1.25, 0.825, 0], chute: [0, 0.26, 1.15],
  },
};
export function rigFor(defId: string, machine: string): RigKind | null {
  if (machine === 'assembler') return defId === 'assembler' ? 'crane' : 'robot';
  if (machine === 'assembly_plant') return 'line';
  if (machine === 'pcb_line') return 'pcb';
  return null;
}

// ───────── план: разметка по времени ─────────
interface Step { part: Part; i: number; a: number; b: number; lane: V3; laneN: number; robot: number; station: number; c: number; c2: number }
interface Timed { plan: Plan; steps: Step[]; t0: number; t1: number; fin0: number; fin1: number; tr0: number; foot: number; height: number; ps: number }
const planCache = new Map<string, Timed>();

function ext(p: Part): [number, number, number] {
  const e = PART_EXT[p.k] ?? [0.05, 0.05, 0.05], s = p.s ?? 1;
  return typeof s === 'number' ? [e[0] * s, e[1] * s, e[2] * s] : [e[0] * s[0], e[1] * s[1], e[2] * s[2]];
}
function timed(rig: RigDef, out: string, ins: string[]): Timed {
  const key = rig.kind + '|' + out + '|' + ins.join(',');
  let T = planCache.get(key);
  if (T) return T;
  const plan = planFor(out, ins);
  const pcb = rig.kind === 'pcb';
  const t0 = pcb ? 0.06 : 0.03, t1 = pcb ? 0.6 : rig.kind === 'line' ? 0.78 : 0.8;
  const fin0 = t1, fin1 = pcb ? 0.86 : 0.9, tr0 = fin1;
  const N = plan.parts.length, L = (t1 - t0) / Math.max(1, N - (pcb ? 1 : 0));
  const laneCount = new Map<number, number>();
  const steps: Step[] = plan.parts.map((part, i) => {
    const src = part.src ?? -1;
    const lane = src >= 0 && src < rig.lanes.length ? rig.lanes[src] : rig.misc;
    const laneN = laneCount.get(src) ?? 0; laneCount.set(src, laneN + 1);
    // на линии плат первая деталь (плата) приезжает лентой — без слота времени
    const k = pcb ? i - 1 : i;
    const a = pcb && i === 0 ? 0 : t0 + k * L, b = pcb && i === 0 ? t0 : a + L;
    const robot = rig.robots ? (lane[0] < 0 ? 0 : 1) : 0;
    const station = rig.stations ? Math.min(2, Math.floor((i / N) * 3)) : 0;
    return { part, i, a, b, lane, laneN, robot, station, c: colOf(part.c, ins, out, false), c2: colOf(part.c2 ?? part.c, ins, out, true) };
  });
  let foot = 0.2, height = 0.1;
  for (const s of steps) { const e = ext(s.part), r = Math.max(e[0], e[2]); foot = Math.max(foot, Math.abs(s.part.at[0]) + r, Math.abs(s.part.at[2]) + r); height = Math.max(height, s.part.at[1] + e[1]); }
  const want = rig.kind === 'pcb' ? 0.13 : rig.kind === 'line' ? 0.3 : 0.24;
  const ps = Math.max(1, Math.min(rig.kind === 'pcb' ? 1.6 : 3, want / foot));
  T = { plan, steps, t0, t1, fin0, fin1, tr0, foot, height, ps };
  planCache.set(key, T);
  return T;
}

const FLAT = new Set(['sheet', 'cover', 'board', 'plank', 'slab', 'pane', 'cloth', 'tile', 'crate']);
// фазы шага (доли слота): подъезд к лотку, захват, перенос, опускание, отпуск, крепёж
const PH = { reach: 0.2, grab: 0.3, carry: 0.6, lower: 0.72, release: 0.78 };

/** Смещение j-й детали в лотке (стопкой; высокие — в ряд). */
function laneOffset(p: Part, j: number, sc: number): V3 {
  const e = ext(p);
  if (e[1] * sc > 0.07) return [((j % 3) - 1) * (e[0] * 2 * sc + 0.015), 0, Math.floor(j / 3) * (e[2] * 2 * sc + 0.015)];
  return [0, j * (e[1] * sc + 0.003), 0];
}

export interface AsmIn { rig: RigKind; out: string; ins: string[]; p: number; lp: number; t: number }

export function runAssembly(I: AsmIn, O: AsmOut) {
  const rig = RIGS[I.rig];
  const T = timed(rig, I.out, I.ins);
  const sc = rig.scale * T.ps, p = I.p;
  const steps = T.steps;
  robotStep = null;
  // откуда подъезжает оснастка к лотку: от предыдущей детали (того же робота), иначе — сверху
  const prevHead = (s: Step): V3 => {
    for (let j = s.i - 1; j >= 0; j--) { const q = steps[j]; if (rig.robots && q.robot !== s.robot) continue; const F = fixture(p), e = ext(q.part); return [F[0] + q.part.at[0] * sc, F[1] + (q.part.at[1] + e[1]) * sc, F[2] + q.part.at[2] * sc]; }
    return rig.robots ? [rig.robots[s.robot][0] * 0.55, 1.55, -0.35] : [fixture(p)[0], rig.carry, fixture(p)[2]];
  };
  // где стоит изделие (на линии — едет от поста к посту; на линии плат — по ленте)
  const fixture = (q: number): V3 => {
    if (rig.kind === 'line') {
      const st = rig.stations!;
      let x = st[0];
      for (let g = 1; g < 3; g++) { const first = steps.find((s) => s.station === g); if (!first) continue; const m = ss(first.a - 0.035, first.a + 0.01, q); x = mix(x, st[g], m); }
      return [x, rig.F[1], rig.F[2]];
    }
    if (rig.kind === 'pcb') {
      const x = q < T.t0 ? mix(-1.45, rig.F[0], ss(0, T.t0, q)) : q < T.fin0 ? rig.F[0] : mix(rig.F[0], 1.22, ss(T.fin0, T.fin1 - 0.02, q));
      return [x, rig.F[1], rig.F[2]];
    }
    return rig.F;
  };
  // перенос готового изделия: подъём → к точке сброса → спуск по жёлобу в лоток (масштаб — чтобы влезло в лоток)
  const fitK = Math.min(1, 0.34 / (T.foot * sc));
  const prodPose = (): { o: V3; k: number; pitch: number } => {
    const F = fixture(p);
    if (p < T.tr0) return { o: F, k: 1, pitch: 0 };
    const u = lin(T.tr0, 1, p);
    if (rig.kind === 'pcb' || rig.kind === 'line') {
      // линия плат — сталкивается с конца ленты в лоток; цех — портал снимает с поддона и ставит в лоток
      const lift: V3 = rig.kind === 'line' ? [F[0], rig.carry - T.height * sc, F[2]] : [F[0] + 0.1, F[1] + 0.05, F[2] + 0.3];
      const a = ss(0, 0.4, u), b = ss(0.4, 1, u);
      const o = mix3(mix3(F, lift, a), rig.chute, b);
      return { o, k: mix(1, fitK, ss(0.2, 0.9, u)), pitch: 0 };
    }
    const up: V3 = [F[0], rig.carry - T.height * sc, F[2]], over: V3 = [rig.drop[0], rig.carry - T.height * sc, rig.drop[2]];
    if (u < 0.55) {
      const a = ss(0, 0.2, u), b = ss(0.2, 0.42, u), c = ss(0.42, 0.55, u);
      return { o: mix3(mix3(mix3(F, up, a), over, b), rig.drop, c), k: mix(1, fitK, ss(0.1, 0.5, u)), pitch: 0 };
    }
    // жёлоб: от края верстака вниз в лоток
    const s = ss(0.6, 0.95, u), top: V3 = [rig.drop[0], rig.drop[1] - 0.04, rig.drop[2] + 0.18];
    const o = s <= 0 ? rig.drop : mix3(top, rig.chute, s);
    return { o, k: fitK, pitch: s > 0 && s < 1 ? -0.78 : 0 };
  };
  const prod = prodPose();
  const placeAt = (pt: Part, o: V3, k: number): V3 => [o[0] + pt.at[0] * sc * k, o[1] + pt.at[1] * sc * k, o[2] + pt.at[2] * sc * k];
  const pr = (pt: Part): V3 => pt.r ?? [0, 0, 0];
  const psc = (pt: Part, k = 1): V3 => { const s = pt.s ?? 1; return typeof s === 'number' ? [s * sc * k, s * sc * k, s * sc * k] : [s[0] * sc * k, s[1] * sc * k, s[2] * sc * k]; };

  // ── финальная обработка: покраска (цвет корпусов проявляется под распылителем), свет, вращение
  const fin = T.plan.fin ?? 'test';
  const finU = lin(T.fin0, T.fin1, p);
  const paintK = fin === 'paint' ? ss(T.fin0, T.fin1 - 0.01, p) : 1;

  // ── детали
  let head: V3 | null = null, headTool: string | null = null, jaw = 0.1, carried: Step | null = null;
  for (const s of steps) {
    const pt = s.part, L = s.b - s.a, u = (p - s.a) / L;
    const cMain0 = s.c, c2 = s.c2;   // посчитаны один раз на план
    const painted = pt.paint ? mixHex(NAMED.primer, cMain0, paintK) : cMain0;
    const [rx, ry, rz] = pr(pt);
    const scl = psc(pt, prod.k);
    const base = rig.kind === 'pcb' && s.i === 0;
    if (base) {   // плата: приезжает по ленте вместе с изделием
      const at = placeAt(pt, prod.o, prod.k);
      O.part(pt.k, at[0], at[1], at[2], rx + prod.pitch, ry, rz, scl[0], scl[1], scl[2], painted, c2, 0);
      continue;
    }
    // ещё в лотке
    if (u < PH.grab) {
      const off = laneOffset(pt, s.laneN, sc);
      // лоток показывает только то, что ещё не взято: эта деталь — на своём месте в стопке
      const at: V3 = [s.lane[0] + off[0], s.lane[1] + off[1], s.lane[2] + off[2]];
      const sv = psc(pt);
      O.part(pt.k, at[0], at[1], at[2], rx, ry, rz, sv[0], sv[1], sv[2], painted, c2, 0);
      if (u >= 0 && u < PH.grab) { const e = ext(pt); const gp: V3 = [at[0], at[1] + e[1] * sc, at[2]]; const from = prevHead(s); head = mix3(lift(from, rig.carry), gp, ss(0, PH.reach, u)); if (u > PH.reach) head = gp; jaw = u > PH.reach ? Math.min(0.09, ext(pt)[0] * sc + 0.012) : 0.1; carried = null; if (rig.robots) robotStep = s; }
      continue;
    }
    // несут
    const tgt = placeAt(pt, prod.o, prod.k);
    const press = pt.act === 'press' ? 0.04 * sc : 0;
    if (u < PH.lower) {
      const e = ext(pt), off = laneOffset(pt, s.laneN, sc);
      const from: V3 = [s.lane[0] + off[0], s.lane[1] + off[1], s.lane[2] + off[2]];
      const hiA: V3 = [from[0], rig.carry, from[2]], hiB: V3 = [tgt[0], rig.carry, tgt[2]];
      const k1 = ss(PH.grab, PH.grab + 0.08, u), k2 = ss(PH.grab + 0.06, PH.carry, u), k3 = ss(PH.carry, PH.lower, u);
      const lowT: V3 = [tgt[0], tgt[1] + press, tgt[2]];
      let at = mix3(from, hiA, k1); at = mix3(at, [hiB[0], rig.carry, hiB[2]], k2); if (k3 > 0) at = mix3([hiB[0], rig.carry, hiB[2]], lowT, k3);
      if (k1 < 1 && k2 === 0) at = mix3(from, [from[0], rig.carry, from[2]], k1);
      const sv = psc(pt);
      O.part(pt.k, at[0], at[1], at[2], rx, ry, rz, sv[0], sv[1], sv[2], painted, c2, 0);
      head = [at[0], at[1] + e[1] * sc, at[2]]; jaw = Math.min(0.09, e[0] * sc + 0.012); carried = s; if (rig.robots) robotStep = s;
      continue;
    }
    // на месте (вместе с изделием)
    const settle = pt.act === 'press' ? press * (1 - ss(PH.release, 0.95, u)) : 0;
    const at = placeAt(pt, prod.o, prod.k);
    let glow = 0, spinA = 0;
    // крепёж и его следы
    const fu = lin(PH.release, 1, u);
    if (pt.act === 'wind' && u < 1) spinA = fu * Math.PI * 6;
    // финал: свет/вращение
    // свет при проверке: отрицательное значение — деталь светится своим цветом (экран, лампа), а не «раскалённым»
    if (fin === 'light' && pt.light && p > T.fin0) glow = -(0.5 + 0.25 * Math.sin(I.t * 6)) * ss(T.fin0, T.fin0 + 0.03, p);
    if (fin === 'spin' && pt.spin && p > T.fin0 && p < T.tr0) spinA += (p - T.fin0) * 260;
    const axis = pt.spin ?? 'y';
    const sx = axis === 'x' ? spinA : 0, sy = axis === 'y' ? spinA : 0, sz = axis === 'z' ? spinA : 0;
    let px = at[0], py = at[1] + settle, pz = at[2];
    if (spinA && axis !== 'y') {
      // поворот вокруг центра: сдвигаем начало детали так, чтобы её середина осталась на месте
      const hc = ext(pt)[1] * 0.5 * sc * prod.k;
      const a0 = rotYXZ([0, hc, 0], rx + prod.pitch, ry, rz), a1 = rotYXZ([0, hc, 0], rx + sx + prod.pitch, ry + sy, rz + sz);
      px += a0[0] - a1[0]; py += a0[1] - a1[1]; pz += a0[2] - a1[2];
    }
    O.part(pt.k, px, py, pz, rx + sx + prod.pitch, ry + sy, rz + sz, scl[0], scl[1], scl[2], painted, c2, glow);
    // болты/заклёпки: появляются по очереди, вкручиваются
    if ((pt.act === 'screw' || pt.act === 'rivet') && u >= PH.release) {
      const e = ext(pt), n = pt.n ?? 4;
      const pts: V3[] = [[-0.75, 1, -0.75], [0.75, 1, 0.75], [0.75, 1, -0.75], [-0.75, 1, 0.75], [0, 1, -0.8], [0, 1, 0.8]].slice(0, n) as V3[];
      pts.forEach((q, j) => {
        const w0 = PH.release + (j / n) * (1 - PH.release), w1 = w0 + (1 - PH.release) / n;
        if (u < w0) return;
        const k = u >= 1 ? 1 : ss(w0, w1, u);
        // плоские детали — винты сверху; объёмные — во фланцы у основания, чуть снаружи
        const flat = FLAT.has(pt.k) && !rx && !rz, out = flat ? 1 : 1.12;
        const cs = Math.cos(ry), sn = Math.sin(ry), lx = q[0] * out * e[0], lz = q[2] * out * e[2];
        const bx = at[0] + (lx * cs + lz * sn) * sc * prod.k, bz = at[2] + (-lx * sn + lz * cs) * sc * prod.k, by = at[1] + (flat ? e[1] * sc : 0.018 * sc) * prod.k;
        const sink = pt.act === 'screw' ? (1 - k) * 0.03 : 0;
        O.part('bolt', bx, by - 0.026 * sc * prod.k + sink, bz, 0, pt.act === 'screw' ? k * 12 : 0, 0, sc * prod.k, sc * prod.k, sc * prod.k, NAMED.steel, NAMED.steel_d, 0);
        if (u < 1 && k > 0 && k < 1) { head = [bx, by + sink + 0.01, bz]; headTool = pt.act === 'screw' ? 'tool_driver' : 'tool_driver'; if (rig.robots) robotStep = s; }
        if (pt.act === 'rivet' && I.lp < w1 && p >= w1) O.fx('dust', bx, by, bz);
      });
    }
    if (u < 1 && u >= PH.release) {
      const e = ext(pt);
      if (pt.act === 'weld') {
        // шов идёт вдоль основания детали; горелка ведёт его, летят искры, остаются наплывы
        const cs = Math.cos(ry), sn = Math.sin(ry), lx = mix(-0.85, 0.85, fu) * e[0];
        const wx = at[0] + lx * cs * sc * prod.k, wz = at[2] - lx * sn * sc * prod.k + e[2] * 0.9 * sc * prod.k * Math.cos(ry), wy = at[1] + 0.005;
        head = [wx, wy + 0.02, wz]; headTool = 'tool_torch'; if (rig.robots) robotStep = s;
        if (Math.random() < 0.5) O.fx('spark', wx, wy + 0.02, wz);
      } else if (pt.act === 'solder') { head = [at[0], at[1] + e[1] * sc * prod.k + 0.005, at[2]]; headTool = 'tool_solder'; if (rig.robots) robotStep = s; if (Math.random() < 0.015) O.fx('steam', at[0], at[1] + 0.04, at[2]); }
      else if (pt.act === 'press' || pt.act === 'glue' || pt.act === 'insert' || pt.act === 'clip' || pt.act === 'wind') { head = [at[0], at[1] + e[1] * sc * prod.k + settle, at[2]]; headTool = null; jaw = pt.act === 'press' ? 0.02 : 0.1; if (rig.robots) robotStep = s; }
      if (pt.act === 'press' && I.lp < s.a + L * 0.9 && p >= s.a + L * 0.9) O.fx('dust', at[0], at[1] + 0.02, at[2]);
    }
    // следы сварки
    if (pt.act === 'weld' && u >= PH.release) {
      const e = ext(pt), done = u >= 1 ? 3 : Math.floor(fu * 3.999);
      for (let j = 0; j < done; j++) {
        const lx = mix(-0.7, 0.7, j / 2) * e[0], cs = Math.cos(ry), sn = Math.sin(ry);
        const g = Math.max(0, 0.8 - Math.max(0, p - (s.a + L * (PH.release + (j / 3) * (1 - PH.release)))) * 6);
        O.part('bead', at[0] + lx * cs * sc * prod.k, at[1], at[2] - lx * sn * sc * prod.k + e[2] * 0.9 * sc * prod.k * Math.cos(ry), 0, 0, 0, sc * prod.k, sc * prod.k, sc * prod.k, NAMED.steel_d, NAMED.steel_d, g);
      }
    }
  }
  // финал: покраска / проверка
  if (p >= T.fin0 && p < T.tr0) {
    const top = prod.o[1] + T.height * sc + 0.03, sweep = Math.sin(finU * Math.PI * 3) * T.foot * sc;
    if (fin === 'paint') { head = [prod.o[0] + sweep, top + 0.1, prod.o[2]]; headTool = 'tool_spray'; if (Math.random() < 0.035) O.fx('steam', head[0], top, head[2]); }
    else if (fin === 'test') { O.rig('scan', prod.o[0], top, prod.o[2] + mix(-1, 1, (finU * 2) % 1) * T.foot * sc, 0, 0, 0, T.foot * sc * 2.8, 1, 1); }
    if (rig.robots) robotStep = null;
  }
  // перенос готового: захват держит изделие
  if (p >= T.tr0 && rig.kind !== 'pcb') {
    const u = lin(T.tr0, 1, p);
    if (u < 0.6) { head = [prod.o[0], prod.o[1] + T.height * sc * prod.k, prod.o[2]]; jaw = u > 0.08 && u < 0.55 ? Math.min(0.09, T.foot * sc * prod.k) : 0.1; headTool = null; if (rig.robots) robotStep = { ...steps[0], robot: 0 }; }
  }
  void carried;
  drawRig(rig, head, headTool, jaw, I, O);
}

/** Поворот вектора эйлеровыми углами в порядке YXZ (как у деталей). */
function rotYXZ(v: V3, rx: number, ry: number, rz: number): V3 {
  const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
  let x = v[0] * cz - v[1] * sz, y = v[0] * sz + v[1] * cz, z = v[2];
  const y2 = y * cx - z * sx, z2 = y * sx + z * cx; y = y2; z = z2;
  return [x * cy + z * sy, y, -x * sy + z * cy];
}
const lift = (v: V3, y: number): V3 => [v[0], Math.max(v[1], y), v[2]];
let robotStep: Step | null = null;

// ───────── оснастка ─────────
const L1 = 1.12, L2 = 1.05, WR = 0.22;
function drawRig(rig: RigDef, head: V3 | null, tool: string | null, jaw: number, I: AsmIn, O: AsmOut) {
  if (rig.kind === 'crane') {
    const h = head ?? [0.0, rig.carry, -0.2];
    const bx = Math.max(-1.1, Math.min(1.1, h[0])), tz = Math.max(-1.1, Math.min(1.1, h[2]));
    O.rig('crane_bridge', bx, 2.72, 0, 0, 0, 0, 1, 1, 1);
    O.rig('crane_trolley', bx, 2.25, tz, 0, 0, 0, 1, 1, 1);
    hookAt(O, [bx, h[1], tz], tool, jaw, 2.25);
  } else if (rig.kind === 'line') {
    const st = rig.stations!;
    // активный пост — ближайший к голове; остальные порталы стоят над своими постами
    const hi = head ? st.reduce((bi, x, i) => Math.abs(x - head[0]) < Math.abs(st[bi] - head[0]) ? i : bi, 0) : -1;
    st.forEach((x, i) => {
      const h: V3 = i === hi && head ? head : [x, rig.carry, 1.45];
      const bx = Math.max(x - 0.62, Math.min(x + 0.62, h[0])), tz = Math.max(0.98, Math.min(1.95, h[2]));
      O.rig('crane_bridge', bx, 2.7, 1.45, 0, 0, 0, 1, 1, 0.41);
      O.rig('p_carriage', bx, 2.17, tz, 0, 0, 0, 1, 1, 1);
      const gy = h[1];
      O.rig('p_ram', bx, gy + 0.21, tz, 0, 0, 0, 1, Math.max(0.05, 2.17 - (gy + 0.21)), 1);
      hookAt(O, [bx, gy, tz], i === hi ? tool : null, i === hi ? jaw : 0.1, -1);
    });
  } else if (rig.kind === 'pcb') {
    const h = head ?? [-0.7, rig.carry, 0];
    const hx = Math.max(-1.3, Math.min(-0.2, h[0])), hz = Math.max(-0.3, Math.min(0.3, h[2]));
    O.rig('pl_rail', hx, 1.33, 0, 0, 0, 0, 1, 1, 1);
    O.rig('p_ram', hx, h[1] + 0.22, hz, 0, 0, 0, 0.45, Math.max(0.02, 1.33 - (h[1] + 0.22)), 0.45);
    if (tool) O.rig(tool, hx, h[1], hz, 0, 0, 0, 1, 1, 1); else O.rig('pl_head', hx, h[1], hz, 0, 0, 0, 1, 1, 1);
  } else if (rig.kind === 'robot') {
    const rb = rig.robots!;
    rb.forEach((b, i) => {
      const mine = robotStep ? robotStep.robot === i : false;
      const home: V3 = [b[0] * 0.55, 1.55, -0.35];
      const t = mine && head ? head : home;
      robotArm(O, b, t, mine ? tool : null, mine ? jaw : 0.1);
    });
  }
  void I;
}
/** Захват (губки) или инструмент на конце троса/штанги. ropeTop < 0 — без троса. */
function hookAt(O: AsmOut, h: V3, tool: string | null, jaw: number, ropeTop: number) {
  const gy = tool ? h[1] + 0.15 : h[1];
  if (ropeTop > 0) O.rig('rope', h[0], gy + 0.21, h[2], 0, 0, 0, 1, Math.max(0.02, ropeTop - (gy + 0.21)), 1);
  O.rig('grip', h[0], gy, h[2], 0, 0, 0, 1, 1, 1);
  if (tool) O.rig(tool, h[0], h[1], h[2], 0, 0, 0, 1, 1, 1);
  else for (const s of [-1, 1]) O.rig('jaw', h[0] + s * jaw, gy - 0.02, h[2], 0, 0, 0, 1, 1, 1);
}
/** Робот: колонна поворачивается к цели, плечо и предплечье — по двухзвенной задаче, кисть вниз. */
function robotArm(O: AsmOut, B: V3, T: V3, tool: string | null, jaw: number) {
  const S: V3 = [B[0], B[1] + 0.3, B[2]];
  const Wp: V3 = [T[0], T[1] + WR, T[2]];
  const dx = Wp[0] - S[0], dz = Wp[2] - S[2], d = Math.hypot(dx, dz), h = Wp[1] - S[1];
  const yaw = Math.atan2(dx, dz);
  let D = Math.hypot(d, h); D = Math.max(Math.abs(L1 - L2) + 0.02, Math.min(L1 + L2 - 0.002, D));
  const al = Math.atan2(h, d), be = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))));
  const ph1 = al + be;
  const ex = Math.sin(yaw) * Math.cos(ph1) * L1, ez = Math.cos(yaw) * Math.cos(ph1) * L1, ey = Math.sin(ph1) * L1;
  const E: V3 = [S[0] + ex, S[1] + ey, S[2] + ez];
  // конец второго звена: по направлению на запястье, длина L2 (если цель недостижима — тянется сколько может)
  const vx = Wp[0] - E[0], vy = Wp[1] - E[1], vz = Wp[2] - E[2], vh = Math.hypot(vx, vz);
  const ph2 = Math.atan2(vy, vh);
  const W2: V3 = [E[0] + Math.sin(yaw) * Math.cos(ph2) * L2, E[1] + Math.sin(ph2) * L2, E[2] + Math.cos(yaw) * Math.cos(ph2) * L2];
  O.rig('r_turret', B[0], B[1], B[2], 0, yaw, 0, 1, 1, 1);
  O.rig('r_joint', S[0], S[1], S[2], 0, yaw, 0, 1, 1, 1);
  O.rig('r_link1', S[0], S[1], S[2], -ph1, yaw, 0, 1, 1, L1);
  O.rig('r_joint', E[0], E[1], E[2], 0, yaw, 0, 0.8, 0.8, 0.8);
  O.rig('r_link2', E[0], E[1], E[2], -ph2, yaw, 0, 1, 1, L2);
  const tip: V3 = [W2[0], W2[1] - WR, W2[2]];
  O.rig('r_wrist', tip[0], tip[1], tip[2], 0, yaw, 0, 1, 1, 1);
  if (tool) O.rig(tool, tip[0], tip[1] - 0.02, tip[2], 0, yaw, 0, 1, 1, 1);
  else for (const s of [-1, 1]) O.rig('jaw', tip[0] + Math.cos(yaw) * s * jaw, tip[1] - 0.04, tip[2] - Math.sin(yaw) * s * jaw, 0, yaw, 0, 1, 1, 1);
}
