// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Чертежи сборки: из каких деталей, где и в каком порядке собирается каждое изделие (game/assembly.ts).
// Начало координат — середина основания изделия на верстаке; детали — из render/asmParts.ts (основание y = 0).
// Деталь берётся из лотка своего сырья (f — какие предметы рецепта подходят; первый найденный), цвет — его.
// Повороты r = [x, y, z] (порядок YXZ). Действия: weld — сварка, screw — винты, rivet — заклёпки, solder — пайка,
// press — запрессовка, wind — намотка, glue/clip/insert — посадка. fin — финал: paint, light, spin, test.
export type V3 = [number, number, number];
export type Act = 'place' | 'weld' | 'screw' | 'rivet' | 'solder' | 'press' | 'wind' | 'glue' | 'clip' | 'insert';
export interface Part {
  k: string; at: V3; r?: V3; s?: number | V3; c?: number | string; c2?: number | string; src?: number; act?: Act;
  n?: number; paint?: boolean; light?: boolean; spin?: 'x' | 'y' | 'z';
}
export interface Plan { parts: Part[]; fin?: 'paint' | 'light' | 'spin' | 'test' }

const H = Math.PI / 2;
interface Opt { f?: string; r?: V3; s?: number | V3; a?: Act; c?: string; c2?: string; n?: number; paint?: boolean; light?: boolean; spin?: 'x' | 'y' | 'z' }
type Mk = (k: string, x: number, y: number, z: number, o?: Opt) => Part;

/** Конструктор чертежа: P — деталь (f — из какого сырья), has — есть ли такое сырьё в рецепте. */
function kit(ins: string[]) {
  const find = (f?: string) => { if (!f) return -1; for (const id of f.split(' ')) { const i = ins.indexOf(id); if (i >= 0) return i; } return -1; };
  const P: Mk = (k, x, y, z, o = {}) => {
    const i = find(o.f);
    return { k, at: [x, y, z], r: o.r, s: o.s, src: i, c: o.c ?? (i >= 0 ? i : 'steel'), c2: o.c2, act: o.a ?? 'place', n: o.n, paint: o.paint, light: o.light, spin: o.spin };
  };
  const has = (f: string) => find(f) >= 0;
  return { P, has, find };
}
type Bp = (ins: string[]) => Plan;

// ───── общие узлы ─────
const PLATES = 'iron_plate steel_plate bronze_plate copper_plate aluminium_plate sheet_metal steel_ingot';
const GEARS = 'gear iron_gear steel_gear';
const RODS = 'iron_rod steel_pipe';
const WIRE = 'copper_wire insulated_wire';
const vRod = (P: Mk, x: number, y0: number, z: number, len: number, f = RODS, a: Act = 'press', c?: string) => P('rod', x, y0 + len / 2, z, { f, r: [0, 0, H], s: [len / 0.4, 1, 1], a, c });
const wallZ = (P: Mk, x: number, y0: number, z: number, w: number, h: number, f: string, a: Act = 'weld', o: Opt = {}) => P('sheet', x, y0 + h / 2, z, { f, r: [H, 0, 0], s: [w / 0.3, 1, h / 0.22], a, ...o });
const wallX = (P: Mk, x: number, y0: number, z: number, w: number, h: number, f: string, a: Act = 'weld', o: Opt = {}) => P('sheet', x, y0 + h / 2, z, { f, r: [H, H, 0], s: [w / 0.3, 1, h / 0.22], a, ...o });

/** Модуль машины: лоток-основание, начинка, крышка с цветной полосой. */
const modBox = (inner: (P: Mk, has: (f: string) => boolean) => Part[]): Bp => (ins) => {
  const { P, has } = kit(ins);
  return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: PLATES + ' plastic filter', s: [1, 1, 1], a: 'place' }),
    ...inner(P, has),
    P('housing', 0, 0.018, 0, { f: PLATES + ' plastic', s: [1, 0.55, 1], a: 'screw', c: 'o', paint: false }),
    P('knob', 0.1, 0.106, 0.08, { c: 'o2', light: true, a: 'press' }),
  ] };
};

const BP: Record<string, Bp> = {
  // ═════ рамы и механизмы ═════
  frame: (ins) => { const { P, has } = kit(ins); const fix: Act = has('bolts') ? 'screw' : 'weld'; return { fin: 'test', parts: [
    P('rod', 0, 0, -0.14, { f: RODS, a: 'place' }), P('rod', 0, 0, 0.14, { f: RODS, a: 'weld' }),
    P('rod', -0.17, 0.032, 0, { f: RODS, r: [0, H, 0], s: [0.8, 1, 1], a: 'weld' }), P('rod', 0.17, 0.032, 0, { f: RODS, r: [0, H, 0], s: [0.8, 1, 1], a: 'weld' }),
    P('sheet', 0, 0.064, 0, { f: PLATES, s: [1.15, 1, 1.3], a: fix, n: 4 }),
    wallZ(P, 0, 0.082, -0.13, 0.36, 0.07, PLATES, fix), wallZ(P, 0, 0.082, 0.112, 0.36, 0.07, PLATES, fix),
  ] }; },
  alloy_frame: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('tube', 0, 0, -0.13, { f: 'aluminium_plate', s: [1, 0.6, 0.6], a: 'place' }), P('tube', 0, 0, 0.13, { f: 'aluminium_plate', s: [1, 0.6, 0.6], a: 'weld' }),
    P('rod', -0.16, 0.04, 0, { f: RODS, r: [0, H, 0], s: [0.75, 1, 1], a: 'weld' }), P('rod', 0.16, 0.04, 0, { f: RODS, r: [0, H, 0], s: [0.75, 1, 1], a: 'weld' }),
    P('sheet', 0, 0.072, 0, { f: 'aluminium_plate', s: [1.1, 1, 1.25], a: 'screw', n: 6 }),
  ] }; },
  mechanism: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('sheet', 0, 0, 0, { f: 'bronze_plate iron_plate steel_ingot', s: [0.9, 1, 0.9], a: 'place' }),
    vRod(P, -0.075, 0.018, 0, 0.17), vRod(P, 0.075, 0.018, 0, 0.17), vRod(P, 0, 0.018, 0.085, 0.17),
    { ...P('gear', -0.075, 0.05, 0, { f: GEARS, a: 'press' }), spin: 'y' }, { ...P('gear', 0.075, 0.05, 0, { f: GEARS, a: 'press' }), spin: 'y' },
    { ...P('gear', 0, 0.1, 0.085, { f: GEARS, s: 0.65, a: 'press' }), spin: 'y' },
    P('spring', -0.1, 0.018, -0.08, { f: 'spring', a: 'clip' }),
    P('sheet', 0, 0.188, 0, { f: 'bronze_plate iron_plate steel_ingot', s: [0.9, 1, 0.9], a: 'screw' }),
  ] }; },
  boiler_unit: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('brick', -0.09, 0, -0.07, { f: 'brick refractory_brick', a: 'place' }), P('brick', 0.04, 0, -0.07, { f: 'brick refractory_brick', a: 'press' }),
    P('brick', -0.09, 0, 0.07, { f: 'brick refractory_brick', a: 'press' }), P('brick', 0.04, 0, 0.07, { f: 'brick refractory_brick', a: 'press' }),
    P('tube', -0.03, 0.06, 0, { f: 'copper_plate', s: [0.75, 2.2, 2.2], a: 'rivet', n: 4 }),
    P('tube', -0.02, 0.21, -0.05, { f: 'copper_pipe', s: [0.6, 0.7, 0.7], a: 'weld' }), P('tube', -0.02, 0.21, 0.05, { f: 'copper_pipe', s: [0.6, 0.7, 0.7], a: 'weld' }),
    P('valve', 0.13, 0.13, 0, { f: 'valve copper_pipe', a: 'screw', n: 2 }),
  ] }; },
  mod_speed: modBox((P) => [ { ...P('gear', -0.05, 0.018, 0, { f: GEARS, s: 0.8, a: 'press' }), spin: 'y' }, P('tube', 0.05, 0.018, 0, { f: 'copper_pipe', s: [0.4, 0.6, 0.6], r: [0, H, 0], a: 'solder' }), P('sheet', 0.05, 0.06, 0, { f: 'bronze_plate', s: 0.35, a: 'rivet', n: 2 }) ]),
  mod_eff: modBox((P) => [ P('gear', -0.06, 0.018, -0.03, { f: GEARS, s: 0.6, a: 'press' }), P('gear', 0.04, 0.018, 0.03, { f: GEARS, s: 0.6, a: 'press' }), P('tube', 0, 0.06, 0, { f: 'copper_pipe', s: [0.5, 0.5, 0.5], a: 'solder' }) ]),
  mod_prod: modBox((P) => [ P('sheet', 0, 0.018, 0, { f: 'bronze_plate', s: 0.6, a: 'rivet', n: 4 }), P('gear', -0.04, 0.036, 0, { f: 'mechanism', s: 0.7, c: 'brass', a: 'press' }), P('gear', 0.06, 0.036, 0.02, { f: 'mechanism', s: 0.45, c: 'brass', a: 'press' }) ]),
  mod_quality: modBox((P) => [ P('gear', -0.05, 0.018, 0, { f: 'mechanism', s: 0.7, c: 'brass', a: 'press' }), P('gear', 0.06, 0.018, -0.02, { f: GEARS, s: 0.5, a: 'press' }), P('sheet', 0.05, 0.06, 0.05, { f: 'copper_plate', s: 0.3, a: 'solder' }) ]),
  mod_clean: modBox((P) => [ P('canister', -0.07, 0.018, 0, { f: 'filter', s: 0.7, a: 'insert' }), P('canister', 0.0, 0.018, 0, { f: 'filter', s: 0.7, a: 'insert' }), P('board', 0.08, 0.018, 0, { f: 'circuit', s: 0.35, a: 'screw', n: 2 }), P('tube', 0, 0.12, 0, { f: 'copper_pipe', s: [0.6, 0.4, 0.4], a: 'solder' }) ]),
  mod_star: modBox((P) => [ P('dome', 0, 0.018, 0, { f: 'star_crystal', s: 0.8, a: 'insert', light: true }), P('board', 0.08, 0.018, 0.04, { f: 'circuit', s: 0.3, a: 'solder' }), P('gear', -0.08, 0.018, 0.04, { f: GEARS, s: 0.4, a: 'press' }) ]),

  // ═════ электрика ═════
  coil: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('rod', 0, 0, 0, { f: 'iron_rod', s: [0.45, 1, 1], a: 'place' }),
    P('coil', -0.045, 0.032, 0, { f: WIRE, r: [0, 0, H], s: [1, 0.75, 1], a: 'wind', spin: 'x' }),
    P('wire', 0.05, 0.03, 0.05, { f: WIRE, s: 0.3, r: [0, -0.6, 0], a: 'solder' }),
  ] }; },
  motor: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('sheet', 0, 0, 0, { f: 'iron_plate steel_plate', s: [0.9, 1, 0.9], a: 'place' }),
    P('coil', -0.035, 0.03, 0, { f: 'coil insulated_wire', s: [0.7, 0.75, 0.7], a: 'press' }), P('coil', 0.035, 0.03, 0, { f: 'coil insulated_wire', s: [0.7, 0.75, 0.7], a: 'press' }),
    { ...P('motor', 0, 0.018, 0, { f: 'iron_plate steel_plate', s: 1.3, c: 'o', a: 'screw', n: 4 }), spin: 'x' },
    { ...P('gear', 0.2, 0.065, 0, { f: GEARS, s: 0.6, r: [0, 0, H], a: 'press' }), spin: 'x' },
  ] }; },
  relay: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'iron_plate', s: [0.6, 1, 0.5], a: 'place' }), P('coil', -0.04, 0.018, 0, { f: 'coil', s: 0.8, a: 'press' }),
    P('spring', 0.05, 0.018, 0, { f: 'spring', a: 'clip' }), P('sheet', 0.02, 0.11, 0, { f: 'copper_wire iron_plate', s: [0.4, 1, 0.12], c: 'copper', a: 'rivet', n: 2 }),
    P('wire', 0, 0.02, 0.07, { f: 'copper_wire', s: 0.5, a: 'solder' }), { ...P('knob', 0.06, 0.018, -0.06, { c: 'red', a: 'press' }), light: true },
  ] }; },
  bulb: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('comp', 0, 0, 0, { f: 'insulator', s: [1.4, 0.6, 1.4], a: 'place' }), P('wire', 0, 0.025, 0, { f: 'copper_wire', s: [0.12, 1, 1], r: [0, 0, H], a: 'solder' }),
    { ...P('bulb', 0, 0.02, 0, { f: 'glass_tube insulator', c: 'glass', a: 'press' }), light: true },
  ] }; },
  battery_cell: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('cell', 0, 0, 0, { f: 'copper_plate', s: [1.6, 1, 1.6], c: 'copper', a: 'place' }), P('comp', 0, 0.03, 0, { f: 'salt', s: [2, 1, 2], c: 'white', a: 'insert' }),
    P('cell', 0, 0.0, 0, { f: 'tin_ingot', s: [1.75, 0.98, 1.75], c: 'o', a: 'press' }), { ...P('knob', 0, 0.085, 0, { c: 'red', a: 'press' }), light: true },
  ] }; },
  transformer: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'iron_plate steel_plate', s: [1, 1, 0.8], a: 'place' }),
    wallX(P, -0.1, 0.018, 0, 0.16, 0.18, 'iron_plate steel_plate', 'weld'), wallX(P, 0.1, 0.018, 0, 0.16, 0.18, 'iron_plate steel_plate', 'weld'),
    P('coil', -0.05, 0.02, 0, { f: 'coil insulated_wire', s: [0.9, 1.2, 0.9], a: 'press' }), P('coil', 0.05, 0.02, 0, { f: 'coil insulated_wire', s: [0.9, 1.2, 0.9], a: 'press' }),
    P('sheet', 0, 0.17, 0, { f: 'iron_plate steel_plate', s: [0.8, 1, 0.75], a: 'screw' }),
    P('comp', -0.07, 0.188, 0, { f: 'insulator', s: [1.6, 1.4, 1.6], c: 'white', a: 'screw', n: 1 }), P('comp', 0.07, 0.188, 0, { f: 'insulator', s: [1.6, 1.4, 1.6], c: 'white', a: 'screw', n: 1 }),
  ] }; },
  heater: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'sheet_metal', s: [1, 1, 0.6], a: 'place' }),
    P('comp', -0.1, 0.018, 0, { f: 'insulator', s: 1.3, a: 'press' }), P('comp', 0.1, 0.018, 0, { f: 'insulator', s: 1.3, a: 'press' }),
    { ...P('coil', 0, 0.06, 0, { f: 'coil', r: [0, 0, H], s: [0.9, 1.6, 0.9], a: 'solder' }), light: true },
    wallZ(P, 0, 0.018, -0.065, 0.3, 0.13, 'sheet_metal', 'rivet'), P('sheet', 0, 0.14, 0, { f: 'sheet_metal', s: [1, 1, 0.6], a: 'rivet', n: 4 }),
  ] }; },
  ore_scanner: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('housing', 0, 0, 0, { f: 'iron_plate copper_plate', s: [0.7, 0.5, 0.6], a: 'place' }),
    P('coil', -0.05, 0.08, 0, { f: 'coil', s: 0.6, a: 'press' }), P('coil', 0.03, 0.08, 0, { f: 'coil', s: 0.6, a: 'press' }),
    P('comp', 0.08, 0.08, 0.04, { f: 'insulator', s: 1, a: 'press' }),
    P('cover', 0, 0.08, 0, { f: 'iron_plate copper_plate', s: [0.7, 1, 0.6], a: 'screw' }),
    { ...P('bulb', 0.07, 0.1, -0.03, { f: 'bulb', s: 0.6, c: 'glass', a: 'screw', n: 1 }), light: true },
    P('rod', -0.05, 0.13, -0.03, { f: 'copper_plate', r: [0, 0, 1.1], s: [0.35, 0.6, 0.6], c: 'copper', a: 'solder' }),
  ] }; },
  neon_sign: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'paint', c: 'dark', s: [1.4, 1, 0.5], a: 'place' }),
    P('housing', 0.13, 0.018, -0.07, { f: 'transformer', s: [0.25, 0.4, 0.25], a: 'screw', n: 2 }),
    ...[-0.14, -0.07, 0, 0.07].map((x, i) => ({ ...P('rod', x, 0.025, 0.02 + (i % 2) * 0.03, { f: 'glass_tube', s: [0.3, 0.7, 0.7], r: [0, 0.6 - i * 0.4, 0], c: 'o', a: 'glue' }), light: true })),
    P('wire', 0, 0.02, -0.05, { f: 'glass_tube', c: 'dark', s: 0.8, a: 'solder' }),
  ] }; },
  desk_lamp: (ins) => { const { P, has } = kit(ins); return { fin: 'light', parts: [
    P('cell', 0, 0, 0, { f: 'copper_plate aluminium_plate', s: [3, 0.25, 3], a: 'place' }),
    vRod(P, -0.03, 0.017, 0, 0.2, 'copper_plate aluminium_plate', 'screw'),
    P('rod', 0.035, 0.2, 0, { f: 'copper_plate aluminium_plate', r: [0, 0, 0.3], s: [0.36, 0.6, 0.6], a: 'screw', n: 1 }),
    P('cone', 0.1, 0.175, 0, { f: 'cloth aluminium_plate', s: [0.9, 1.2, 0.9], a: 'clip' }),
    { ...P(has('led') ? 'chip' : 'bulb', 0.1, 0.16, 0, { f: 'bulb led', s: 0.45, c: has('led') ? 'white' : 'glass', a: 'screw', n: 1 }), light: true },
    P('wire', -0.08, 0.012, 0.03, { f: 'insulated_wire', s: 0.5, a: 'solder' }),
  ] }; },
  telephone: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('plank', 0, 0, 0, { f: 'plank', s: [0.7, 1, 2], a: 'place' }), P('housing', 0, 0.025, 0, { f: 'plank', s: [0.8, 0.45, 0.75], c: 'wood', a: 'screw' }),
    P('coil', -0.05, 0.1, 0.02, { f: 'relay', s: 0.5, a: 'press' }), P('cone', 0.06, 0.1, 0.02, { f: 'speaker', s: 0.6, a: 'press' }),
    P('rod', 0, 0.135, -0.03, { f: 'plank', c: 'black', s: [0.55, 1.8, 1.8], a: 'clip' }),
    P('knob', 0.0, 0.1, 0.07, { f: 'relay', c: 'brass', s: [2.5, 0.8, 2.5], a: 'screw', n: 1 }), P('wire', 0.1, 0.012, 0.06, { f: 'copper_wire', s: 0.4, a: 'solder' }),
  ] }; },

  // ═════ быт ═════
  samovar: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('cell', 0, 0, 0, { f: 'bronze_plate', s: [3.6, 0.5, 3.6], a: 'place' }),
    { ...P('canister', 0, 0.035, 0, { f: 'copper_plate', s: [1.9, 1.3, 1.9], a: 'rivet', n: 4 }), paint: true },
    P('tube', 0, 0.21, 0, { f: 'copper_pipe', r: [0, 0, H], s: [0.3, 0.6, 0.6], a: 'weld' }),
    P('valve', 0.09, 0.08, 0, { f: 'valve', s: 0.7, a: 'screw', n: 2 }),
    P('dome', 0, 0.21, 0, { f: 'copper_plate', s: [1.2, 0.8, 1.2], a: 'press' }),
    P('rod', -0.085, 0.13, 0, { f: 'bronze_plate', s: [0.12, 0.8, 0.8], r: [0, 0, H], c: 'wood', a: 'glue' }),
  ] }; },
  pocket_watch: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('cell', 0, 0, 0, { f: 'bronze_plate', s: [3.4, 0.35, 3.4], a: 'place' }),
    { ...P('gear', -0.02, 0.026, 0.01, { f: GEARS, s: 0.5, a: 'press' }), spin: 'y' }, { ...P('gear', 0.03, 0.026, -0.02, { f: GEARS, s: 0.35, a: 'press' }), spin: 'y' },
    P('spring', -0.035, 0.026, -0.03, { f: 'spring', s: [1, 0.4, 1], a: 'clip' }), P('spring', 0.03, 0.026, 0.03, { f: 'spring', s: [1, 0.4, 1], a: 'clip' }),
    P('dome', 0, 0.045, 0, { f: 'glass', s: [1.15, 0.5, 1.15], c: 'glass', a: 'press' }),
    P('knob', 0, 0.02, -0.078, { f: 'bronze_plate', r: [H, 0, 0], s: [0.7, 0.8, 0.7], a: 'screw', n: 1 }),
  ] }; },
  stove: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('brick', -0.06, 0, -0.03, { f: 'brick', a: 'place' }), P('brick', 0.06, 0, -0.03, { f: 'brick', a: 'press' }),
    P('housing', 0, 0.055, 0, { f: 'cast_iron_part', s: [0.85, 0.9, 0.9], c: 'dark', a: 'weld' }),
    { ...P('sheet', 0, 0.09, 0.1, { f: 'cast_iron_part', r: [H, 0, 0], s: [0.5, 1, 0.45], c: 'steel_d', a: 'rivet', n: 2 }), light: true },
    P('cover', 0, 0.2, 0, { f: 'sheet_metal cast_iron_part', s: [0.9, 1, 0.95], a: 'rivet' }),
    P('tube', 0.08, 0.31, -0.05, { f: 'sheet_metal cast_iron_part', r: [0, 0, H], s: [0.5, 0.8, 0.8], c: 'dark', a: 'weld' }),
  ] }; },
  lantern: (ins) => { const { P, has } = kit(ins); return { fin: 'light', parts: [
    P('cell', 0, 0, 0, { f: 'sheet_metal', s: [2.6, 0.4, 2.6], a: 'place' }),
    { ...P(has('candle') ? 'comp' : 'canister', 0, 0.028, 0, { f: 'candle seed_oil', s: has('candle') ? [1.8, 1.5, 1.8] : [0.6, 0.4, 0.6], a: 'insert' }), light: true },
    P('canister', 0, 0.028, 0, { f: 'glass', s: [1.25, 0.9, 1.25], c: 'glass', a: 'press' }),
    ...[0, 1, 2, 3].map((i) => vRod(P, Math.cos(i * H + 0.78) * 0.05, 0.028, Math.sin(i * H + 0.78) * 0.05, 0.12, 'sheet_metal', 'rivet')),
    P('cone', 0, 0.148, 0, { f: 'sheet_metal', s: [1, 0.8, 1], a: 'rivet', n: 2 }),
    P('rod', 0, 0.2, 0, { f: 'sheet_metal', r: [H, 0, 0], s: [0.15, 0.4, 0.4], a: 'weld' }),
  ] }; },
  kettle: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('cell', 0, 0, 0, { f: 'sheet_metal copper_plate', s: [3.4, 0.3, 3.4], a: 'place' }),
    { ...P('canister', 0, 0.02, 0, { f: 'sheet_metal copper_plate', s: [1.8, 0.9, 1.8], a: 'weld' }), paint: true },
    P('tube', 0.1, 0.09, 0, { f: 'sheet_metal copper_plate', r: [0, 0, 0.7], s: [0.25, 0.5, 0.5], a: 'weld' }),
    P('dome', 0, 0.13, 0, { f: 'sheet_metal copper_plate', s: [1.1, 0.6, 1.1], a: 'press' }),
    P('rod', -0.03, 0.2, 0, { f: 'plank', s: [0.35, 1.2, 1.2], c: 'wood', a: 'screw', n: 2 }),
  ] }; },
  toy: (ins) => { const { P, has } = kit(ins); return { fin: has('paint') ? 'paint' : 'spin', parts: [
    { ...P('housing', 0, 0, 0, { f: 'sheet_metal', s: [0.6, 0.6, 0.35], a: 'place' }), paint: true },
    P('spring', 0, 0.03, 0, { f: 'spring', s: [1.4, 0.8, 1.4], a: 'wind', spin: 'y' }),
    { ...P('wheel', -0.07, -0.01, 0.045, { f: 'sheet_metal', s: 0.25, c: 'red', a: 'clip' }), spin: 'x' }, { ...P('wheel', 0.07, -0.01, 0.045, { f: 'sheet_metal', s: 0.25, c: 'red', a: 'clip' }), spin: 'x' },
    { ...P('dome', 0, 0.096, 0, { f: 'sheet_metal', s: [1, 0.9, 0.9], a: 'rivet', n: 2 }), paint: true },
    P('knob', 0.1, 0.05, 0, { f: 'spring', r: [0, 0, H], c: 'brass', a: 'screw', n: 1 }),
  ] }; },
  sewing_machine: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('plank', 0, 0, 0, { f: 'cast_iron_part', s: [0.9, 1.2, 2], c: 'wood', a: 'place' }),
    { ...P('housing', -0.08, 0.03, 0, { f: 'cast_iron_part', s: [0.35, 1, 0.45], c: 'black', a: 'screw' }), paint: true },
    { ...P('housing', 0.02, 0.18, 0, { f: 'cast_iron_part', s: [0.85, 0.35, 0.4], c: 'black', a: 'weld' }), paint: true },
    P('gear', -0.06, 0.12, 0.06, { f: 'mechanism', s: 0.5, r: [H, 0, 0], c: 'brass', a: 'press' }),
    vRod(P, 0.12, 0.12, 0, 0.06, 'spring', 'press', 'chrome'), P('spring', 0.12, 0.12, 0.04, { f: 'spring', s: 0.5, a: 'clip' }),
    { ...P('wheel', -0.15, 0.11, 0, { f: 'cast_iron_part', s: 0.35, c: 'dark', a: 'press' }), spin: 'x' },
  ] }; },
  gramophone: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'plank', s: [0.9, 0.55, 0.9], c: 'wood', a: 'place' }),
    P('gear', 0, 0.09, 0, { f: 'mechanism', s: 0.7, c: 'brass', a: 'press' }),
    { ...P('cell', 0, 0.1, 0, { f: 'plank', s: [4.5, 0.12, 4.5], c: 'black', a: 'press' }), spin: 'y' },
    P('spring', 0.1, 0.088, 0.08, { f: 'spring', s: 0.5, a: 'clip' }),
    P('tube', 0.08, 0.13, -0.06, { f: 'copper_pipe', r: [0, 0.8, 0.9], s: [0.4, 0.5, 0.5], a: 'solder' }),
    P('cone', 0.12, 0.2, -0.12, { f: 'copper_pipe', r: [-1.0, 0.6, 0], s: [1.6, 2.2, 1.6], c: 'brass', a: 'screw', n: 2 }),
  ] }; },
  typewriter: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    { ...P('housing', 0, 0, 0, { f: 'sheet_metal', s: [1, 0.45, 0.9], c: 'black', a: 'place' }), paint: true },
    P('gear', 0, 0.075, -0.02, { f: 'mechanism', s: 0.7, c: 'brass', a: 'press' }),
    ...[-0.08, -0.03, 0.03, 0.08].map((x) => P('spring', x, 0.072, 0.04, { f: 'spring', s: [0.6, 0.4, 0.6], a: 'clip' })),
    ...[-0.09, -0.045, 0, 0.045, 0.09].map((x, i) => P('knob', x, 0.04, 0.1 - (i % 2) * 0.02, { f: 'sheet_metal', s: 0.8, c: 'cream', a: 'press' })),
    P('rod', 0, 0.12, -0.08, { f: 'sheet_metal', s: [0.8, 1.8, 1.8], c: 'black', a: 'screw', n: 2 }),
    P('canister', 0.08, 0.075, -0.04, { f: 'ink', s: 0.35, c: 'blue', a: 'insert' }),
  ] }; },
  camera: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('housing', 0, 0, 0, { f: 'plywood', s: [0.65, 0.65, 0.55], c: 'wood', a: 'place' }),
    P('gear', 0.06, 0.104, 0.03, { f: GEARS, s: 0.35, a: 'press' }),
    P('tube', 0, 0.03, 0.07, { f: 'sheet_metal', r: [0, H, 0], s: [0.22, 1.1, 1.1], c: 'black', a: 'screw', n: 2 }),
    { ...P('lens', 0, 0.025, 0.105, { f: 'lens', s: 0.85, c: 'glass', a: 'press' }), light: true }, P('lens', 0, 0.025, 0.115, { f: 'lens', s: 0.6, c: 'glass', a: 'press' }),
    P('sheet', 0, 0.104, 0, { f: 'sheet_metal', s: [0.65, 1, 0.55], a: 'rivet', n: 4 }),
  ] }; },
  microscope: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'bronze_plate', s: [0.6, 1.5, 0.7], a: 'place' }),
    vRod(P, -0.06, 0.018, -0.04, 0.2, 'iron_rod', 'screw'),
    P('sheet', -0.01, 0.08, 0.01, { f: 'bronze_plate', s: [0.35, 1, 0.35], a: 'screw', n: 2 }),
    P('tube', -0.01, 0.12, 0.01, { f: 'bronze_plate', r: [0, 0, H], s: [0.3, 0.6, 0.6], c: 'black', a: 'clip' }),
    { ...P('lens', -0.01, 0.115, 0.01, { f: 'lens', r: [H, 0, 0], s: 0.6, c: 'glass', a: 'press' }), light: true }, P('lens', -0.01, 0.24, 0.01, { f: 'lens', r: [H, 0, 0], s: 0.5, c: 'glass', a: 'press' }),
  ] }; },
  steam_engine: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'cast_iron_part', s: [1.2, 0.3, 0.9], c: 'dark', a: 'place' }),
    P('tube', -0.08, 0.05, -0.04, { f: 'cast_iron_part', s: [0.45, 1.3, 1.3], c: 'steel_d', a: 'screw', n: 4 }),
    P('piston', -0.08, 0.05, 0.05, { f: 'piston', r: [0, 0, -H], s: 1.2, a: 'insert' }), P('piston', 0.02, 0.05, 0.05, { f: 'piston', r: [0, 0, -H], s: 1.2, a: 'insert' }),
    { ...P('wheel', 0.15, 0.048, 0, { f: 'cast_iron_part', s: 0.9, c: 'red', a: 'press' }), spin: 'x' },
    P('valve', -0.08, 0.12, -0.04, { f: 'valve', s: 0.8, a: 'screw', n: 2 }), P('valve', 0.03, 0.12, -0.04, { f: 'valve', s: 0.8, a: 'screw', n: 2 }),
    P('tube', -0.03, 0.2, -0.04, { f: 'copper_pipe', s: [0.5, 0.6, 0.6], a: 'solder' }),
  ] }; },
  tent: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    vRod(P, -0.14, 0, 0, 0.24, 'iron_rod', 'press'), vRod(P, 0.14, 0, 0, 0.24, 'iron_rod', 'press'),
    P('rod', 0, 0.225, 0, { f: 'iron_rod', s: [0.75, 1, 1], a: 'clip' }),
    P('cloth', 0, 0.12, -0.1, { f: 'canvas', r: [-0.85, 0, 0], s: [1.15, 1, 0.85], a: 'glue' }), P('cloth', 0, 0.12, 0.1, { f: 'canvas', r: [0.85, 0, 0], s: [1.15, 1, 0.85], a: 'glue' }),
    P('wire', -0.2, 0.08, 0.12, { f: 'rope', r: [0, -0.5, 0.6], s: 0.5, c: 'cream', a: 'clip' }), P('wire', 0.2, 0.08, -0.12, { f: 'rope', r: [0, 2.6, 0.6], s: 0.5, c: 'cream', a: 'clip' }),
  ] }; },
  umbrella: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    vRod(P, 0, 0, 0, 0.3, 'iron_rod', 'place'),
    ...[0, 1, 2, 3, 4, 5].map((i) => P('rod', Math.cos(i * 1.047) * 0.08, 0.245, Math.sin(i * 1.047) * 0.08, { f: 'iron_rod', r: [0, -i * 1.047, -0.35], s: [0.42, 0.5, 0.5], a: 'clip' })),
    P('spring', 0, 0.16, 0, { f: 'spring', s: 0.6, a: 'clip' }),
    P('cone', 0, 0.22, 0, { f: 'canvas', s: [2.8, 1.2, 2.8], a: 'glue' }),
  ] }; },
  flatiron: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('housing', 0, 0, 0, { f: 'cast_iron_part', s: [0.7, 0.3, 0.45], c: 'steel', a: 'place' }),
    { ...P('coil', 0, 0.048, 0, { f: 'coil', r: [0, 0, H], s: [0.6, 1.4, 0.6], a: 'solder' }), light: true },
    P('cover', 0, 0.048, 0, { f: 'cast_iron_part', s: [0.65, 1.4, 0.4], c: 'black', a: 'screw', n: 2 }),
    P('plank', 0, 0.13, 0, { f: 'plank', s: [0.35, 1.2, 0.35], c: 'wood', a: 'screw', n: 2 }),
    vRod(P, -0.05, 0.083, 0, 0.05, 'cast_iron_part', 'press', 'black'), vRod(P, 0.05, 0.083, 0, 0.05, 'cast_iron_part', 'press', 'black'),
  ] }; },
  chair: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    ...[[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]].map(([x, z]) => vRod(P, x, 0, z, 0.16, 'iron_rod', 'place')),
    P('sheet', 0, 0.16, 0, { f: 'plywood', s: [0.75, 1, 1], c: 'wood', a: 'screw', n: 4 }),
    vRod(P, -0.09, 0.178, -0.1, 0.16, 'iron_rod', 'screw'), vRod(P, 0.09, 0.178, -0.1, 0.16, 'iron_rod', 'screw'),
    wallZ(P, 0, 0.24, -0.11, 0.22, 0.1, 'plywood', 'screw', { c: 'wood' }),
  ] }; },

  // ═════ оружие и снаряжение ═════
  rifle: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('plank', 0, 0, 0, { f: 'plank', s: [1.2, 1.4, 0.5], a: 'place' }),
    P('sheet', 0.06, 0.035, 0, { f: 'iron_plate', s: [0.5, 2, 0.15], c: 'steel_d', a: 'rivet', n: 2 }),
    P('rod', 0.16, 0.05, 0, { f: 'iron_rod', s: [1, 0.9, 0.9], c: 'dark', a: 'screw', n: 2 }),
    P('gear', 0.02, 0.07, 0, { f: GEARS, s: [0.3, 1, 0.3], a: 'press' }),
    P('rod', 0.05, 0.075, -0.02, { f: 'iron_rod', r: [0, 0.9, 0], s: [0.12, 0.6, 0.6], a: 'clip' }),
    P('lens', 0.02, 0.085, 0, { f: 'iron_rod', r: [0, H, 0], s: 0.35, c: 'dark', a: 'screw', n: 1 }),
  ] }; },
  armor_steel: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('cloth', 0, 0, 0, { f: 'armor_leather', s: [0.9, 1.5, 0.75], a: 'place' }),
    ...[[-0.06, 0.02, 0], [0.06, 0.02, 0], [0, 0.03, -0.07], [0, 0.03, 0.07], [-0.07, 0.04, 0.07], [0.07, 0.04, -0.07]].map(([x, y, z]) => ({ ...P('sheet', x, y, z, { f: 'iron_plate steel_plate', s: [0.38, 1.5, 0.38], a: 'rivet' as Act, n: 2 }), paint: true })),
  ] }; },
  armor_composite: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('sheet', 0, 0, 0, { f: 'armor_steel', s: [0.9, 1, 0.75], c: 'steel_d', a: 'place' }),
    P('cloth', 0, 0.018, 0, { f: 'rubber', s: [0.88, 2, 0.72], a: 'glue' }),
    ...[-0.08, 0, 0.08].map((x) => ({ ...P('slab', x, 0.034, 0, { f: 'plastic', s: [0.25, 0.4, 1], a: 'glue' as Act }), paint: true })),
  ] }; },
  gas_mask: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('dome', 0, 0, 0, { f: 'rubber', s: [1.5, 1.6, 1.3], a: 'place' }),
    P('lens', -0.04, 0.03, 0.06, { f: 'iron_plate', r: [-0.4, 0.3, 0], s: 0.55, c: 'glass', a: 'press' }), P('lens', 0.04, 0.03, 0.06, { f: 'iron_plate', r: [-0.4, -0.3, 0], s: 0.55, c: 'glass', a: 'press' }),
    P('canister', 0, 0.0, 0.1, { f: 'filter', r: [1.2, 0, 0], s: 0.6, a: 'screw', n: 1 }),
    P('wire', 0, 0.05, -0.06, { f: 'rubber', s: 0.5, c: 'rubber', a: 'clip' }),
  ] }; },
  plasma: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('housing', 0, 0, 0, { f: 'plastic', s: [1.1, 0.4, 0.45], a: 'place' }),
    P('motor', -0.06, 0.06, 0, { f: 'motor', s: 0.6, a: 'screw', n: 2 }),
    P('board', 0.06, 0.06, 0, { f: 'circuit', s: 0.35, a: 'solder' }), P('board', 0.06, 0.07, 0, { f: 'circuit', s: 0.3, a: 'solder' }),
    ...[-0.03, 0.03].map((z) => P('tube', 0.18, 0.04, z, { f: 'copper_pipe', s: [0.45, 0.4, 0.4], a: 'weld' as Act })),
    P('cover', 0, 0.064, 0, { f: 'plastic', s: [1.1, 1, 0.45], a: 'screw' }),
    { ...P('lens', 0.27, 0.025, 0, { f: 'copper_pipe', r: [0, H, 0], s: 0.5, c: 'blue', a: 'press' }), light: true },
  ] }; },
  jetpack: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    wallZ(P, 0, 0, -0.04, 0.24, 0.24, 'iron_plate', 'place'),
    P('canister', -0.06, 0.02, 0.03, { f: 'iron_plate', s: [1, 1.6, 1], c: 'o', a: 'weld' }), P('canister', 0.06, 0.02, 0.03, { f: 'iron_plate', s: [1, 1.6, 1], c: 'o', a: 'weld' }),
    P('motor', -0.06, -0.0, 0.03, { f: 'motor', r: [0, 0, H], s: 0.45, a: 'screw', n: 2 }), P('motor', 0.06, -0.0, 0.03, { f: 'motor', r: [0, 0, H], s: 0.45, a: 'screw', n: 2 }),
    P('tube', 0, 0.2, 0.03, { f: 'copper_pipe', s: [0.4, 0.5, 0.5], a: 'weld' }),
    { ...P('board', 0, 0.12, 0.0, { f: 'circuit', r: [H, 0, 0], s: 0.3, a: 'solder' }), light: true },
  ] }; },
  rocket_launcher: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('tube', 0, 0, 0, { f: 'steel_pipe', s: [1.3, 1.3, 1.3], c: 'olive', a: 'place' }), P('tube', 0, 0.06, 0, { f: 'steel_pipe', s: [1.3, 1.3, 1.3], c: 'olive', a: 'weld' }),
    P('housing', -0.04, 0.0, 0.08, { f: 'plastic', s: [0.4, 0.4, 0.3], a: 'screw', n: 2 }),
    P('cell', -0.04, 0.065, 0.08, { f: 'battery_pack', s: [1.5, 0.6, 1.5], a: 'insert' }),
    { ...P('lens', 0.1, 0.135, 0.0, { f: 'sensor_unit', r: [0, H, 0], s: 0.5, a: 'screw', n: 1 }), light: true }, { ...P('chip', 0.06, 0.155, 0, { f: 'sensor_unit', s: 0.7, a: 'solder' }), light: true },
  ] }; },
  rocket_ammo: (ins) => { const { P, has } = kit(ins); return { fin: 'test', parts: [
    P('tube', 0, 0, 0, { f: 'steel_pipe', s: [0.6, 0.9, 0.9], c: 'olive', a: 'place' }),
    P('canister', -0.04, 0.0, 0, { f: 'gunpowder dynamite', r: [0, 0, H], s: [0.6, 0.6, 0.6], c: has('dynamite') ? 'red' : 'dark', a: 'insert' }),
    P('cone', 0.12, 0.03, 0, { f: 'depleted_uranium steel_pipe', r: [0, 0, -H], s: 0.5, c: 'silver', a: 'press' }),
    ...[0, 1, 2].map((i) => P('sheet', -0.12, 0.03, 0, { f: 'steel_pipe', r: [i * 2.09, 0, 0], s: [0.15, 1, 0.3], c: 'olive', a: 'weld' as Act })),
  ] }; },

  // ═════ транспорт и инструмент ═════
  bicycle: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('tube', 0, 0.12, 0, { f: 'frame alloy_frame', s: [0.6, 0.45, 0.45], a: 'place' }),
    P('tube', -0.08, 0.17, 0, { f: 'frame alloy_frame', r: [0, 0, 0.9], s: [0.45, 0.45, 0.45], a: 'weld' }),
    P('tube', 0.1, 0.17, 0, { f: 'frame alloy_frame', r: [0, 0, -1.0], s: [0.4, 0.45, 0.45], a: 'weld' }),
    { ...P('wheel', -0.19, 0, 0, { f: 'tire', r: [0, H, 0], s: 0.75, a: 'insert' }), spin: 'z' }, { ...P('wheel', 0.19, 0, 0, { f: 'tire', r: [0, H, 0], s: 0.75, a: 'insert' }), spin: 'z' },
    { ...P('gear', -0.01, 0.09, 0.035, { f: GEARS + ' chain', r: [H, 0, 0], s: 0.6, a: 'press' }), spin: 'z' },
    P('chain', -0.1, 0.085, 0.04, { f: 'chain', s: [0.55, 1, 1], a: 'clip' }),
    P('seat', -0.1, 0.22, 0, { f: 'frame alloy_frame', r: [0, H, 0], c: 'black', a: 'screw', n: 1 }),
    P('rod', 0.15, 0.3, 0, { f: 'frame alloy_frame', r: [0, H, 0], s: [0.4, 0.8, 0.8], c: 'black', a: 'screw', n: 1 }),
  ] }; },
  chainsaw: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    { ...P('housing', -0.06, 0, 0, { f: 'iron_plate', s: [0.6, 0.6, 0.5], c: 'o', a: 'place' }), paint: true },
    P('motor', -0.06, 0.02, 0, { f: 'motor', s: 0.6, a: 'screw', n: 2 }),
    P('sheet', 0.14, 0.03, 0, { f: 'iron_plate', s: [0.9, 1, 0.2], a: 'screw', n: 2 }),
    { ...P('chain', 0.14, 0.048, 0, { f: 'chain', s: [0.75, 1, 1], a: 'clip' }), spin: 'x' },
    P('rod', -0.08, 0.13, 0, { f: 'iron_plate', s: [0.35, 1.2, 1.2], c: 'black', a: 'screw', n: 2 }),
  ] }; },
  jackhammer: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('housing', 0, 0.05, 0, { f: 'compressor', s: [0.4, 0.9, 0.4], a: 'place' }),
    P('piston', 0, 0.0, 0, { f: 'piston', s: 0.9, a: 'insert' }),
    vRod(P, 0, -0.06, 0, 0.12, 'tool_steel', 'press', 'steel'),
    P('rod', 0, 0.21, 0, { f: 'compressor', s: [0.5, 1.4, 1.4], c: 'black', a: 'weld' }),
  ] }; },
  servo: (ins) => { const { P, has } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'motor', s: [0.6, 0.5, 0.45], c: 'o', a: 'place' }),
    P('motor', -0.03, 0.02, 0, { f: 'motor', s: 0.5, a: 'press' }),
    has('sensor_unit') ? P('board', 0.05, 0.05, 0, { f: 'sensor_unit', s: 0.25, a: 'solder' }) : P('comp', 0.05, 0.05, 0, { f: 'resistor', a: 'solder' }),
    P('cover', 0, 0.08, 0, { f: 'motor', s: [0.6, 1, 0.45], c: 'o', a: 'screw' }),
    { ...P('gear', 0.05, 0.105, 0, { f: GEARS, s: 0.5, a: 'press' }), spin: 'y' },
  ] }; },
  drone: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'plastic', s: [0.5, 0.3, 0.5], a: 'place' }),
    P('cell', 0, 0.048, 0, { f: 'battery_pack', s: [1.8, 0.4, 1.8], a: 'insert' }), P('chip', 0, 0.05, 0.04, { f: 'microchip', a: 'solder' }),
    ...[0, 1, 2, 3].map((i) => P('rod', Math.cos(i * H + 0.78) * 0.11, 0.03, Math.sin(i * H + 0.78) * 0.11, { f: 'plastic', r: [0, -(i * H + 0.78), 0], s: [0.4, 0.5, 0.5], a: 'screw' as Act, n: 1 })),
    ...[0, 1, 2, 3].map((i) => P('motor', Math.cos(i * H + 0.78) * 0.19, 0.04, Math.sin(i * H + 0.78) * 0.19, { f: 'motor', r: [0, 0, H], s: 0.3, a: 'screw' as Act, n: 1 })),
    ...[0, 1, 2, 3].map((i) => ({ ...P('prop', Math.cos(i * H + 0.78) * 0.19, 0.09, Math.sin(i * H + 0.78) * 0.19, { f: 'plastic', c: 'dark', a: 'press' as Act }), spin: 'y' as const })),
    { ...P('lens', 0, 0.0, 0.07, { f: 'sensor_unit', s: 0.45, a: 'clip' }), light: true },
  ] }; },

  // ═════ сборочный цех ═════
  bearing: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('bearing', -0.06, 0, 0, { f: 'steel_ingot', s: [1.4, 1.4, 1.2], c: 'steel', a: 'place' }), P('bearing', 0.08, 0, 0, { f: 'steel_ingot', s: [1.4, 1.4, 1.2], c: 'steel', a: 'press' }),
    P('sheet', 0.01, 0, 0.06, { f: 'iron_plate', s: [0.5, 1, 0.2], a: 'clip' }),
  ] }; },
  engine: (ins) => { const { P, has } = kit(ins); return { fin: 'spin', parts: [
    has('steel_beam') ? P('beam', 0, 0, 0, { f: 'steel_beam', s: [1, 1, 1.6], a: 'place' }) : P('housing', 0, 0, 0, { f: 'cast_iron_part', s: [1, 0.35, 0.8], c: 'dark', a: 'place' }),
    P('block', 0, 0.06, 0, { f: 'cast_iron_part steel_beam', s: [1.1, 1.1, 1.1], c: 'steel_d', a: 'screw', n: 4 }),
    { ...P('crank', 0, 0.02, 0.1, { f: 'crankshaft bearing', s: 0.8, a: 'insert' }), spin: 'x' },
    ...[-0.08, -0.025, 0.025, 0.08].map((x) => P('piston', x, 0.2, 0, { f: 'piston copper_wire', s: 0.8, c: 'chrome', a: 'insert' as Act })),
    P('bearing', -0.14, 0.04, 0.1, { f: 'bearing', r: [0, H, 0], s: 0.7, a: 'press' }), P('bearing', 0.14, 0.04, 0.1, { f: 'bearing', r: [0, H, 0], s: 0.7, a: 'press' }),
    P('coil', 0.15, 0.1, -0.05, { f: 'copper_wire', s: 0.6, a: 'wind' }),
    P('cover', 0, 0.26, 0, { f: 'cast_iron_part steel_beam', s: [0.75, 1, 0.6], c: 'o', a: 'screw', n: 6 }),
  ] }; },
  chassis: (ins) => { const { P, has } = kit(ins); const rail = has('steel_beam') ? 'beam' : 'tube'; return { fin: 'paint', parts: [
    P(rail, 0, 0, -0.13, { f: 'steel_beam alloy_frame', s: [1.5, 1, 1], a: 'place' }), P(rail, 0, 0, 0.13, { f: 'steel_beam alloy_frame', s: [1.5, 1, 1], a: 'weld' }),
    ...[-0.3, 0, 0.3].map((x) => P(rail, x, 0.0, 0, { f: 'steel_beam alloy_frame', r: [0, H, 0], s: [0.5, 1, 1], a: 'weld' as Act })),
    ...[-0.2, 0.2].map((x) => ({ ...P('sheet', x, 0.08, 0, { f: 'iron_plate steel_plate', s: [1.2, 1, 1.35], a: has('bolts') ? 'screw' as Act : 'rivet' as Act, n: 6 }), paint: true })),
  ] }; },
  machine_tool: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    { ...P('housing', 0, 0, 0, { f: 'chassis', s: [1.5, 0.6, 1], a: 'place' }), paint: true },
    P('block', -0.12, 0.1, 0, { f: 'engine', s: 0.9, a: 'screw', n: 4 }),
    P('sheet', 0.1, 0.1, 0, { f: 'chassis', s: [0.8, 1, 0.8], c: 'steel', a: 'screw' }),
    vRod(P, 0.16, 0.12, -0.06, 0.24, 'chassis', 'weld', 'steel_d'),
    P('motor', 0.1, 0.25, -0.02, { f: 'engine', r: [0, 0, H], s: 0.6, c: 'blue', a: 'screw', n: 2 }),
    { ...P('board', -0.15, 0.27, -0.05, { f: 'circuit', r: [H, 0, 0], s: 0.35, a: 'solder' }), light: true }, { ...P('display', -0.15, 0.2, 0.0, { f: 'circuit', s: 0.4, a: 'screw', n: 2 }), light: true },
  ] }; },
  gearbox: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'cast_iron_part', s: [0.8, 0.45, 0.7], c: 'steel_d', a: 'place' }),
    P('bearing', -0.1, 0.04, 0.05, { f: 'bearing', s: 0.6, a: 'press' }),
    ...[[-0.06, 0], [0.04, -0.03], [0.1, 0.04]].map(([x, z], i) => ({ ...P('gear', x, 0.074, z, { f: GEARS, s: [0.8 - i * 0.15, 1, 0.8 - i * 0.15], a: 'press' as Act }), spin: 'y' as const })),
    P('cover', 0, 0.074, 0, { f: 'cast_iron_part', s: [0.8, 1, 0.7], c: 'o', a: 'screw', n: 6 }),
    P('rod', 0.18, 0.04, 0, { f: GEARS, s: [0.3, 1.5, 1.5], a: 'press' }),
  ] }; },
  compressor: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'cast_iron_part', s: [0.9, 0.4, 0.7], c: 'dark', a: 'place' }),
    { ...P('motor', -0.1, 0.064, 0, { f: 'motor', s: 0.8, a: 'screw', n: 4 }), spin: 'x' },
    P('block', 0.08, 0.064, 0, { f: 'cast_iron_part', s: 0.6, c: 'steel_d', a: 'screw', n: 2 }),
    P('piston', 0.05, 0.17, 0, { f: 'piston', s: 0.6, a: 'insert' }), P('piston', 0.11, 0.17, 0, { f: 'piston', s: 0.6, a: 'insert' }),
    P('valve', 0.08, 0.2, -0.05, { f: 'valve', s: 0.6, a: 'screw', n: 2 }), P('valve', 0.08, 0.2, 0.05, { f: 'valve', s: 0.6, a: 'screw', n: 2 }),
  ] }; },
  fridge: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'sheet_metal', s: [0.9, 1, 0.8], a: 'place' }),
    P('housing', 0, 0.018, -0.04, { f: 'compressor', s: [0.6, 0.4, 0.4], c: 'dark', a: 'screw', n: 2 }),
    P('tube', 0, 0.03, -0.1, { f: 'steel_pipe', s: [0.6, 0.4, 0.4], a: 'weld' }),
    ...[-0.12, 0.12].map((x) => wallX(P, x, 0.018, 0, 0.17, 0.42, 'sheet_metal', 'rivet', { paint: true })),
    ...[0.1, 0.2, 0.3].map((y) => P('slab', 0, y, 0, { f: 'foam', s: [0.75, 0.4, 0.8], a: 'glue' as Act })),
    { ...wallZ(P, 0, 0.018, -0.088, 0.26, 0.42, 'sheet_metal', 'rivet'), paint: true }, P('sheet', 0, 0.44, 0, { f: 'sheet_metal', s: [0.85, 1, 0.8], a: 'rivet', n: 4, paint: true }),
    { ...wallZ(P, 0, 0.018, 0.07, 0.26, 0.42, 'sheet_metal', 'screw', { c: 'o' }), paint: true }, { ...P('knob', 0.09, 0.3, 0.095, { c: 'chrome', r: [H, 0, 0], a: 'press' }), light: true },
  ] }; },
  washing_machine: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('sheet', 0, 0, 0, { f: 'sheet_metal', s: [0.9, 1, 0.85], a: 'place' }),
    P('motor', 0, 0.018, -0.03, { f: 'motor', s: 0.7, a: 'screw', n: 4 }),
    { ...P('cell', 0, 0.14, -0.02, { f: 'sheet_metal', r: [H, 0, 0], s: [4.5, 1.4, 4.5], c: 'chrome', a: 'insert' }), spin: 'z' },
    ...[-0.13, 0.13].map((x) => ({ ...wallX(P, x, 0.018, 0, 0.18, 0.32, 'sheet_metal', 'rivet'), paint: true })),
    { ...wallZ(P, 0, 0.018, -0.095, 0.26, 0.32, 'sheet_metal', 'rivet'), paint: true }, { ...P('sheet', 0, 0.34, 0, { f: 'sheet_metal', s: [0.9, 1, 0.85], a: 'rivet', paint: true }) },
    P('lens', 0, 0.1, 0.095, { f: 'rubber', s: 2, c: 'glass', a: 'press' }), { ...P('knob', 0.09, 0.3, 0.1, { f: 'relay', r: [H, 0, 0], c: 'chrome', a: 'press' }), light: true },
  ] }; },
  vacuum_cleaner: (ins) => { const { P } = kit(ins); return { fin: 'spin', parts: [
    P('housing', 0, 0, 0, { f: 'plastic', s: [0.75, 0.6, 0.55], a: 'place' }),
    { ...P('motor', -0.03, 0.03, 0, { f: 'motor', s: 0.6, a: 'screw', n: 2 }), spin: 'x' }, P('canister', 0.08, 0.03, 0, { f: 'filter', s: 0.7, a: 'insert' }),
    P('cloth', 0, 0.096, 0, { f: 'cloth', s: [0.7, 1, 0.5], a: 'glue' }), P('cover', 0, 0.096, 0, { f: 'plastic', s: [0.75, 1, 0.55], c: 'o', a: 'clip' }),
    P('tube', 0.18, 0.04, 0, { f: 'plastic', r: [0, 0, 0.5], s: [0.6, 0.5, 0.5], c: 'dark', a: 'clip' }),
  ] }; },
  motorcycle: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('tube', 0, 0.13, 0, { f: 'alloy_frame', s: [0.75, 0.55, 0.55], a: 'place' }), P('tube', 0.15, 0.2, 0, { f: 'alloy_frame', r: [0, 0, -1], s: [0.45, 0.55, 0.55], a: 'weld' }),
    P('block', -0.02, 0.06, 0, { f: 'engine', s: 0.55, a: 'screw', n: 4 }),
    { ...P('wheel', -0.24, 0, 0, { f: 'tire', r: [0, H, 0], s: 0.8, a: 'insert' }), spin: 'z' }, { ...P('wheel', 0.24, 0, 0, { f: 'tire', r: [0, H, 0], s: 0.8, a: 'insert' }), spin: 'z' },
    { ...P('canister', 0.03, 0.18, 0, { f: 'paint', r: [0, 0, H], s: [0.9, 1.1, 0.9], c: 'o', a: 'screw', n: 2 }), paint: true },
    P('seat', -0.1, 0.17, 0, { f: 'alloy_frame', r: [0, H, 0], s: 1.2, c: 'black', a: 'screw', n: 1 }), P('rod', 0.2, 0.3, 0, { f: 'alloy_frame', r: [0, H, 0], s: [0.5, 0.9, 0.9], c: 'black', a: 'screw', n: 1 }),
  ] }; },
  tractor: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('beam', 0, 0.08, -0.07, { f: 'chassis', s: [1.3, 1, 1], a: 'place' }), P('beam', 0, 0.08, 0.07, { f: 'chassis', s: [1.3, 1, 1], a: 'weld' }),
    { ...P('block', 0.15, 0.16, 0, { f: 'engine', s: [1, 0.9, 0.9], c: 'o', a: 'screw', n: 4 }), paint: true },
    ...[[-0.2, -0.17, 1.15], [-0.2, 0.17, 1.15], [0.2, -0.15, 0.7], [0.2, 0.15, 0.7]].map(([x, z, s]) => ({ ...P('wheel', x, 0, z, { f: 'tire', s, a: 'insert' as Act }), spin: 'x' as const })),
    { ...P('housing', -0.12, 0.16, 0, { f: 'chassis', s: [0.5, 1, 0.75], c: 'o', a: 'weld' }), paint: true }, P('pane', -0.12, 0.33, 0, { f: 'chassis', s: [0.7, 1, 1], c: 'o', a: 'weld', paint: true }),
    P('hydro', -0.33, 0.16, 0, { f: 'hydraulic_cylinder', r: [0, 0, 0.5], s: 0.7, a: 'screw', n: 2 }),
    P('tube', 0.18, 0.34, 0.04, { f: 'engine', r: [0, 0, H], s: [0.35, 0.5, 0.5], c: 'dark', a: 'weld' }),
  ] }; },
  car: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('beam', 0, 0.06, -0.1, { f: 'chassis', s: [1.5, 1, 1], a: 'place' }), P('beam', 0, 0.06, 0.1, { f: 'chassis', s: [1.5, 1, 1], a: 'weld' }),
    P('block', 0.24, 0.12, 0, { f: 'engine', s: 0.75, a: 'screw', n: 4 }),
    ...[[-0.25, -0.17], [-0.25, 0.17], [0.25, -0.17], [0.25, 0.17]].map(([x, z]) => ({ ...P('wheel', x, 0, z, { f: 'tire', s: 0.65, a: 'insert' as Act }), spin: 'x' as const })),
    { ...P('housing', 0, 0.12, 0, { f: 'chassis', s: [2.4, 0.75, 1.55], c: 'o', a: 'weld' }), paint: true },
    { ...P('housing', -0.04, 0.24, 0, { f: 'chassis', s: [1.3, 0.6, 1.4], c: 'o', a: 'weld' }), paint: true },
    P('pane', 0.15, 0.27, 0, { f: 'glass_pane', r: [0, 0, 0.9], s: [0.5, 1, 1.6], c: 'glass', a: 'glue' }), P('pane', -0.23, 0.27, 0, { f: 'glass_pane', r: [0, 0, -0.9], s: [0.45, 1, 1.6], c: 'glass', a: 'glue' }),
    P('pane', -0.04, 0.26, 0.155, { f: 'glass_pane', r: [H, 0, 0], s: [1.5, 1, 0.45], c: 'glass', a: 'glue' }), P('pane', -0.04, 0.26, -0.155, { f: 'glass_pane', r: [H, 0, 0], s: [1.5, 1, 0.45], c: 'glass', a: 'glue' }),
    { ...P('board', -0.08, 0.21, 0.05, { f: 'radio_set', s: 0.3, a: 'clip' }), light: true },
  ] }; },
  excavator: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('beam', 0, 0, -0.14, { f: 'chassis', s: [1.4, 1.2, 1.5], c: 'dark', a: 'place' }), P('beam', 0, 0, 0.14, { f: 'chassis', s: [1.4, 1.2, 1.5], c: 'dark', a: 'weld' }),
    P('housing', 0, 0.1, 0, { f: 'gearbox', s: [0.4, 0.3, 0.4], c: 'dark', a: 'screw', n: 4 }),
    { ...P('housing', -0.05, 0.15, 0, { f: 'steel_plate', s: [1.2, 0.8, 1.1], c: 'o', a: 'weld' }), paint: true },
    P('block', -0.1, 0.28, 0, { f: 'engine', s: 0.6, a: 'screw', n: 4 }),
    { ...P('housing', 0.1, 0.28, 0.06, { f: 'steel_plate', s: [0.35, 0.8, 0.45], c: 'o', a: 'weld' }), paint: true }, P('pane', 0.15, 0.32, 0.06, { f: 'steel_plate', r: [0, 0, H], s: [0.5, 1, 0.5], c: 'glass', a: 'glue' }),
    { ...P('beam', 0.25, 0.33, -0.05, { f: 'steel_plate', r: [0, 0, 0.7], s: [0.8, 0.6, 0.6], c: 'o', a: 'weld' }), paint: true },
    P('hydro', 0.2, 0.25, -0.1, { f: 'hydraulic_cylinder', r: [0, 0, 0.9], s: 0.7, a: 'screw', n: 2 }), P('hydro', 0.33, 0.4, -0.05, { f: 'hydraulic_cylinder', r: [0, 0, -0.8], s: 0.6, a: 'screw', n: 2 }),
    P('crate', 0.4, 0.15, -0.05, { f: 'steel_plate', s: [0.3, 0.45, 0.4], c: 'steel_d', a: 'weld' }),
  ] }; },
  prefab_panel: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('slab', 0, 0, 0, { f: 'reinforced_concrete', s: [1.3, 1, 1.5], a: 'place' }),
    ...[-0.12, 0.12].map((x) => P('slab', x, 0.05, 0, { f: 'foam', s: [0.5, 0.6, 1.3], a: 'glue' as Act })),
    P('pane', 0.0, 0.085, 0, { f: 'insulated_glass', s: [0.7, 1, 1], c: 'glass', a: 'glue' }),
    P('slab', 0, 0.085, -0.13, { f: 'reinforced_concrete', s: [1.3, 0.5, 0.3], a: 'press' }), P('slab', 0, 0.085, 0.13, { f: 'reinforced_concrete', s: [1.3, 0.5, 0.3], a: 'press' }),
  ] }; },
  prefab_house: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('slab', 0, 0, 0, { f: 'prefab_panel', s: [1.6, 1, 1.9], a: 'place' }),
    ...[-0.22, 0.22].map((x) => wallX(P, x, 0.05, 0, 0.36, 0.22, 'prefab_panel', 'press')),
    wallZ(P, 0, 0.05, -0.18, 0.46, 0.22, 'prefab_panel', 'press'), wallZ(P, 0, 0.05, 0.162, 0.46, 0.22, 'prefab_panel', 'press'),
    ...[-0.18, 0, 0.18].map((x) => P('beam', x, 0.27, 0, { f: 'wood_beam', r: [0, H, 0], s: [0.8, 0.5, 0.5], c: 'wood', a: 'screw' as Act, n: 2 })),
    P('sheet', 0, 0.33, -0.1, { f: 'roof_tile', r: [-0.55, 0, 0], s: [1.65, 1, 1.05], c: 'o', a: 'rivet', n: 4 }), P('sheet', 0, 0.33, 0.1, { f: 'roof_tile', r: [0.55, 0, 0], s: [1.65, 1, 1.05], c: 'o', a: 'rivet', n: 4 }),
  ] }; },
  wind_blade: (ins) => { const { P } = kit(ins); return { fin: 'paint', parts: [
    P('tube', -0.12, 0, 0, { f: 'steel_pipe', s: [1.2, 0.7, 0.7], a: 'place' }),
    { ...P('blade', 0.02, 0.02, 0, { f: 'fiberglass', s: [1.2, 1.6, 1.4], c: 'white', a: 'glue' }), paint: true },
    { ...P('blade', 0.02, 0.05, 0, { f: 'fiberglass', s: [1.2, 1, 1.4], c: 'white', a: 'glue' }), paint: true },
    P('canister', 0.15, 0.06, 0.08, { f: 'epoxy', s: 0.4, a: 'glue' }),
  ] }; },
  safe: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('sheet', 0, 0, 0, { f: 'steel_plate', s: [0.95, 1.4, 0.9], a: 'place' }),
    ...[-0.135, 0.135].map((x) => wallX(P, x, 0.025, 0, 0.19, 0.3, 'steel_plate', 'weld')), wallZ(P, 0, 0.025, -0.1, 0.28, 0.3, 'steel_plate', 'weld'),
    P('sheet', 0, 0.325, 0, { f: 'steel_plate', s: [0.95, 1.4, 0.9], a: 'weld' }),
    P('gear', 0.04, 0.14, 0.0, { f: 'mechanism', r: [H, 0, 0], s: 0.6, c: 'brass', a: 'press' }),
    { ...wallZ(P, 0, 0.025, 0.085, 0.27, 0.3, 'steel_plate', 'screw', { c: 'o' }), n: 6 }, P('knob', 0.03, 0.2, 0.11, { f: 'mechanism', r: [H, 0, 0], s: [2.4, 1, 2.4], c: 'chrome', a: 'press' }),
  ] }; },
  mri: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('sheet', 0, 0, 0, { f: 'steel_plate', s: [1.6, 1.4, 1.2], a: 'place' }),
    ...[-0.08, 0, 0.08].map((x) => P('wheel', x, 0.025, 0, { f: 'superconductor', s: [0.7, 1.1, 1.1], c: 'copper', a: 'weld' as Act })),
    { ...P('wheel', 0, 0.02, 0, { f: 'steel_plate', s: [3.6, 1.2, 1.2], c: 'white', a: 'weld' }), paint: true },
    P('plank', 0.22, 0.12, 0, { f: 'steel_plate', s: [0.8, 1, 0.9], c: 'cream', a: 'screw', n: 2 }),
    P('housing', -0.2, 0.025, 0.12, { f: 'computer', s: [0.35, 0.6, 0.3], a: 'screw', n: 2 }), { ...P('display', -0.2, 0.12, 0.12, { f: 'display', s: 0.5, a: 'screw', n: 2 }), light: true },
  ] }; },
  spare_parts: (ins) => { const { P } = kit(ins); return { fin: 'test', parts: [
    P('crate', 0, 0, 0, { f: 'resin spring', s: [0.8, 0.5, 0.8], c: 'wood', a: 'place' }),
    P('gear', -0.06, 0.1, -0.03, { f: GEARS + ' bolts', s: 0.6, a: 'insert' }), P('spring', 0.05, 0.1, 0.03, { f: 'spring iron_rod', a: 'insert' }),
    P('rod', 0, 0.1, 0.06, { f: 'iron_rod bolts', s: [0.6, 1, 1], a: 'insert' }), P('bolt', 0.07, 0.1, -0.05, { f: 'bolts', s: 1.5, a: 'insert' }),
  ] }; },
  circuit: (ins) => { const { P } = kit(ins); return { fin: 'light', parts: [
    P('board', 0, 0, 0, { f: 'plastic', c: 'green', a: 'place' }),
    ...[-0.08, 0, 0.08].map((x) => P('wire', x, 0.012, 0, { f: WIRE, r: [0, H, 0], s: [0.5, 0.5, 0.5], c: 'copper', a: 'solder' as Act })),
    P('chip', -0.05, 0.012, 0.04, { f: 'tin_ingot solder', c: 'dark', a: 'solder' }), { ...P('comp', 0.07, 0.012, -0.05, { f: 'tin_ingot solder', c: 'blue', a: 'solder' }), light: true },
  ] }; },
};

// ═════ линия плат ═════
const pcb = (comps: (P: Mk, has: (f: string) => boolean) => Part[], fin: Plan['fin'] = 'light', board = 'plastic'): Bp => (ins) => {
  const { P, has } = kit(ins);
  return { fin, parts: [P('board', 0, 0, 0, { f: board, c: 'green' }), ...comps(P, has)] };
};
Object.assign(BP, {
  vacuum_tube: (ins: string[]) => { const { P } = kit(ins); return { fin: 'light', parts: [ P('comp', 0, 0, 0, { f: 'copper_wire', s: [1.8, 0.6, 1.8], c: 'dark' }), P('wire', 0, 0.02, 0, { f: 'copper_wire', r: [0, 0, H], s: [0.2, 1, 1], a: 'solder' }), { ...P('tubelamp', 0, 0.02, 0, { f: 'glass_tube', s: 1.5, c: 'glass', a: 'press' }), light: true } ] }; },
  resistor: pcb((P) => [0, 1, 2, 3].map((i) => P('comp', -0.08 + i * 0.055, 0.012, 0, { f: 'clay charcoal', r: [0, 0, H], s: [1, 1.4, 1], c: 'cream', a: 'solder' })), 'test', 'copper_wire'),
  capacitor: pcb((P, has) => [0, 1].map((i) => P('comp', -0.04 + i * 0.08, 0.012, 0, { f: has('aluminium_plate') ? 'aluminium_plate' : 'paper', s: [1.8, 1.3, 1.8], c: has('aluminium_plate') ? 'blue' : 'cream', a: 'solder' })).concat([P('wire', 0, 0.015, 0.05, { f: 'sheet_metal plastic', s: 0.4, a: 'solder' })]), 'test', 'sheet_metal plastic'),
  diode: pcb((P) => [0, 1, 2, 3].map((i) => P('comp', -0.08 + i * 0.055, 0.012, 0.0, { f: 'silicon wafer', r: [0, 0, H], s: [0.9, 1.1, 0.9], c: 'black', a: 'solder' })), 'light', 'copper_wire'),
  transistor: pcb((P) => [0, 1, 2].map((i) => P('chip', -0.07 + i * 0.07, 0.012, 0, { f: 'silicon', s: [0.4, 1.6, 0.6], c: 'black', a: 'solder' })), 'test', 'copper_wire'),
  led: pcb((P) => [0, 1, 2].map((i) => ({ ...P('bulb', -0.07 + i * 0.07, 0.012, 0, { f: 'diode glass', s: 0.45, c: ['red', 'green', 'blue'][i], a: 'solder' as Act }), light: true }))),
  microchip: pcb((P) => [P('chip', 0, 0.012, 0, { f: 'transistor', s: [1.6, 1.2, 1.6], c: 'black', a: 'press' }), ...[0, 1, 2, 3].map((i) => P('chip', -0.09 + i * 0.06, 0.012, 0.07, { f: 'transistor', s: 0.4, c: 'dark', a: 'solder' as Act }))], 'light', 'circuit'),
  speaker: (ins: string[]) => { const { P } = kit(ins); return { fin: 'test', parts: [ P('cell', 0, 0, 0, { f: 'iron_plate', s: [3.5, 0.4, 3.5], c: 'dark' }), P('coil', 0, 0.03, 0, { f: 'copper_wire', s: 0.6, a: 'wind', spin: 'y' }), P('cone', 0, 0.03, 0, { f: 'paper', s: [1.3, 1.2, 1.3], c: 'cream', a: 'glue' }), P('cell', 0, 0.035, 0, { f: 'iron_plate', s: [3.7, 0.15, 3.7], c: 'steel_d', a: 'rivet' }) ] }; },
  sensor_unit: pcb((P) => [P('comp', -0.07, 0.012, -0.04, { f: 'resistor', a: 'solder' }), P('comp', -0.03, 0.012, -0.04, { f: 'resistor', a: 'solder' }), P('chip', 0.06, 0.012, -0.03, { f: 'transistor', s: 0.6, a: 'solder' }), { ...P('lens', 0, 0.012, 0.05, { f: 'lens', s: 0.6, c: 'glass', a: 'press' }), light: true }], 'light', 'transistor'),
  display: pcb((P) => [...[0, 1, 2].map((i) => ({ ...P('bulb', -0.07 + i * 0.07, 0.012, -0.05, { f: 'led', s: 0.3, c: 'green', a: 'solder' as Act }), light: true })), P('chip', 0.07, 0.012, 0.05, { f: 'microchip', s: 0.6, a: 'solder' }), { ...P('pane', 0, 0.035, 0, { f: 'glass_pane', s: [1.25, 1, 1.25], c: 'glass', a: 'glue' }), light: true }], 'light', 'microchip'),
  control_unit: pcb((P) => [P('chip', -0.07, 0.012, 0, { f: 'microchip', s: 0.8, a: 'solder' }), P('coil', 0.03, 0.012, -0.05, { f: 'relay', s: 0.4, a: 'solder' }), P('coil', 0.08, 0.012, -0.05, { f: 'relay', s: 0.4, a: 'solder' }), P('wire', 0, 0.015, 0.06, { f: 'insulated_wire', s: 0.7, a: 'solder' }), { ...P('display', 0.05, 0.012, 0.04, { f: 'display', s: 0.35, a: 'clip' }), light: true }], 'light', 'microchip'),
  battery_pack: (ins: string[]) => { const { P } = kit(ins); return { fin: 'light', parts: [ P('housing', 0, 0, 0, { f: 'plastic', s: [0.75, 0.25, 0.55] }), ...[[-0.06, -0.03], [0, -0.03], [0.06, -0.03], [-0.06, 0.03], [0, 0.03], [0.06, 0.03]].map(([x, z]) => P('cell', x, 0.02, z, { f: 'battery_cell', s: [1, 0.7, 1], a: 'insert' as Act })), P('wire', 0, 0.075, 0, { f: 'insulated_wire', s: 0.5, a: 'solder' }), { ...P('cover', 0, 0.075, 0, { f: 'plastic', s: [0.75, 1, 0.55], c: 'o', a: 'clip' }), light: true } ] }; },
  radio_set: (ins: string[]) => { const { P, has } = kit(ins); return { fin: 'light', parts: [ P('board', 0, 0, 0, { f: 'plywood plastic', c: 'green' }), ...[0, 1, 2].map((i) => has('vacuum_tube') ? { ...P('tubelamp', -0.08 + i * 0.05, 0.012, -0.04, { f: 'vacuum_tube', s: 0.8, c: 'glass', a: 'press' as Act }), light: true } : P('chip', -0.08 + i * 0.05, 0.012, -0.04, { f: 'transistor', s: 0.5, a: 'solder' as Act })), P('comp', 0.04, 0.012, -0.05, { f: 'capacitor', a: 'solder' }), P('comp', 0.07, 0.012, -0.05, { f: 'resistor', a: 'solder' }), P('cone', 0.07, 0.012, 0.04, { f: 'speaker', s: 0.6, a: 'screw', n: 2 }), P('housing', 0, -0.005, 0, { f: 'plywood plastic', s: [1.05, 0.55, 1.05], c: 'wood', a: 'clip' }) ] }; },
  computer: (ins: string[]) => { const { P } = kit(ins); return { fin: 'light', parts: [ P('board', 0, 0, 0, { f: 'processor microchip', c: 'green' }), P('chip', -0.04, 0.012, -0.02, { f: 'processor microchip', s: 1.1, a: 'press' }), P('chip', 0.05, 0.012, -0.05, { f: 'memory_chip', s: [0.4, 1, 1.4], a: 'press' }), P('chip', 0.08, 0.012, -0.05, { f: 'memory_chip', s: [0.4, 1, 1.4], a: 'press' }), P('cell', 0.08, 0.012, 0.05, { f: 'battery_pack', s: [1.5, 0.5, 1.5], a: 'clip' }), P('housing', 0, -0.005, 0, { f: 'battery_pack', s: [1, 0.35, 0.95], c: 'o', a: 'screw' }), { ...P('display', 0, 0.05, -0.1, { f: 'display', s: 0.9, a: 'screw', n: 2 }), light: true } ] }; },
  tv: (ins: string[]) => { const { P } = kit(ins); return { fin: 'light', parts: [ P('board', 0, 0, 0, { f: 'microchip', c: 'green' }), P('chip', 0, 0.012, 0, { f: 'microchip', a: 'solder' }), P('cone', -0.09, 0.012, 0.05, { f: 'speaker', s: 0.5, a: 'screw', n: 2 }), P('cone', 0.09, 0.012, 0.05, { f: 'speaker', s: 0.5, a: 'screw', n: 2 }), P('housing', 0, -0.005, 0, { f: 'plywood', s: [1.05, 0.4, 1.05], c: 'wood', a: 'screw' }), { ...P('display', 0, 0.06, -0.04, { f: 'display', s: [1, 1, 1], a: 'screw', n: 2 }), light: true } ] }; },
  smartphone: (ins: string[]) => { const { P } = kit(ins); return { fin: 'light', parts: [ P('sheet', 0, 0, 0, { f: 'plastic', s: [0.45, 0.6, 0.9], c: 'o' }), P('chip', 0, 0.012, -0.04, { f: 'processor', s: 0.6, a: 'press' }), P('chip', 0.03, 0.012, -0.04, { f: 'memory_chip', s: [0.3, 1, 0.6], a: 'press' }), P('cell', 0, 0.012, 0.03, { f: 'battery_pack', s: [2.2, 0.15, 2.2], a: 'clip' }), { ...P('pane', 0, 0.024, 0, { f: 'display', s: [0.6, 1, 1.2], c: 'dark', a: 'glue' }), light: true } ] }; },
  laser: (ins: string[]) => { const { P, has } = kit(ins); return { fin: 'light', parts: [ P('board', 0, 0, 0, { f: 'coil diode led' }), ...[0, 1, 2].map((i) => P('comp', -0.08 + i * 0.03, 0.012, -0.04, { f: 'diode led', s: 0.8, c: has('led') ? 'red' : 'black', a: 'solder' as Act })), P('coil', -0.06, 0.012, 0.04, { f: 'coil', s: 0.4, a: 'solder' }), P('lens', 0.04, 0.012, 0, { f: 'mirror', r: [0, H, 0], s: 0.5, c: 'chrome', a: 'glue' }), { ...P('lens', 0.1, 0.012, 0, { f: 'lens', r: [0, H, 0], s: 0.5, c: 'glass', a: 'glue' }), light: true }, P('tube', 0.02, 0.02, 0, { f: 'mirror', s: [0.55, 0.9, 0.9], c: 'black', a: 'screw', n: 2 }) ] }; },
});

/** Общий чертёж для изделий без своего: основание, детали сырья в ряд, корпус, крышка. */
function generic(ins: string[]): Plan {
  const { P } = kit(ins);
  const parts: Part[] = [P('sheet', 0, 0, 0, { f: ins[0], s: [1, 1, 0.9] })];
  ins.slice(0, 4).forEach((id, i) => parts.push(P('canister', -0.09 + i * 0.06, 0.018, 0, { f: id, s: 0.5, a: (['press', 'solder', 'screw', 'weld'] as Act[])[i % 4] })));
  parts.push(P('housing', 0, 0.018, 0, { f: ins[0], s: [0.95, 0.55, 0.85], c: 'o', a: 'screw' }));
  return { fin: 'test', parts };
}

export function planFor(out: string, ins: string[]): Plan { return (BP[out] ?? generic)(ins); }
/** Для проверки: у каких изделий есть свой чертёж. */
export const HAS_PLAN = (out: string) => !!BP[out];
