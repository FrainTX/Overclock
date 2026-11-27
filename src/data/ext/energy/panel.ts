// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пульт оператора по описанию: стол вдоль x (оператор стоит со стороны +z), вертикальная приборная доска,
// рычаги с лампами, кнопки, стрелочные приборы, синхроскоп, мониторы на кронштейнах. Возвращает статическую
// геометрию (рисуется в модели станции) и подвижные части с органами управления.
import type { PlantBld, DynPart, Control } from '../../plant';
import { clamp } from '../../plant';
import { C, plate } from '../../redo/kit';
import { E, dial, leverBase, leverGeo, buttonGeo, needleGeo, lampGeo, hazard, type G } from './kit';

export interface PanelSpec {
  x0: number; x1: number; z: number; fl: number;
  levers: { id: string; label: string; x: number; on: (b: PlantBld) => boolean; knob?: number; hint?: (b: PlantBld) => string }[];
  buttons: { id: string; label: string; x: number; col: number; big?: boolean; hint: (b: PlantBld) => string; lamp?: [number, (b: PlantBld, t: number) => boolean] }[];
  dials: { x: number; f: (b: PlantBld) => number; red?: number; label?: number }[];
  /** синхроскоп: x, угол стрелки (рад, 0 — вверху), «можно включать» */
  sync?: { x: number; ang: (b: PlantBld) => number; ok: (b: PlantBld) => boolean };
  /** лампа аварии над кнопками */ alarm?: [number, (b: PlantBld, t: number) => boolean];
  /** указатель уставки (0..1) */ setpoint?: [number, (b: PlantBld) => number];
  monitors?: number[];
  /** нажатая кнопка (для анимации) */ pressed: (b: PlantBld, id: string) => boolean;
}

/** Статическая часть пульта. */
export function panelModel(g: G, p: PanelSpec) {
  const { x0, x1, z, fl } = p, w = x1 - x0, m = (x0 + x1) / 2, zb = z - 0.38;
  g.box(m, fl, z, w, 0.78, 0.7, E.DESK); g.box(m, fl + 0.78, z, w + 0.06, 0.05, 0.84, E.DESK_L);
  g.box(m, fl + 0.83, zb, w, 0.66, 0.08, E.DESK);
  hazard(g, m, fl + 0.8, z + 0.43, w - 0.2, true, 0.02);
  for (const d of p.dials) { dial(g, d.x, fl + 1.17, zb + 0.04, 0.16, d.red ?? 0.85); plate(g, d.x, fl + 0.9, zb + 0.045, 0.36, 0.06, C.WHITE); }
  if (p.sync) { g.cyl(p.sync.x, fl + 1.17, zb + 0.04, 0.19, 0.05, C.DARK, 18, 'z'); g.cyl(p.sync.x, fl + 1.17, zb + 0.07, 0.17, 0.01, 0x1a1a1a, 18, 'z'); g.box(p.sync.x, fl + 1.27, zb + 0.085, 0.06, 0.07, 0.005, C.OK); plate(g, p.sync.x, fl + 0.9, zb + 0.045, 0.36, 0.06, C.WHITE); }
  for (const l of p.levers) leverBase(g, l.x, fl + 0.83, z + 0.07, 2);
  // хромированные ободки сигнальных ламп (сами линзы — светящиеся подвижные части)
  const bezel = (x: number, y: number, r: number) => { g.cyl(x, y, zb + 0.046, r + 0.014, 0.012, C.CHROME, 16, 'z'); g.cyl(x, y, zb + 0.05, r + 0.004, 0.006, C.DARK, 16, 'z'); };
  for (const l of p.levers) bezel(l.x, fl + 1.43, 0.035);
  for (const b of p.buttons) if (b.lamp) bezel(b.x, fl + 1.38, 0.045);
  if (p.sync) bezel(p.sync.x, fl + 1.43, 0.04);
  if (p.alarm) bezel(p.alarm[0], fl + 1.4, 0.06);
  if (p.buttons.length) {
    const bx0 = Math.min(...p.buttons.map((b) => b.x)) - 0.3, bx1 = Math.max(...p.buttons.map((b) => b.x)) + 0.3;
    g.box((bx0 + bx1) / 2, fl + 0.95, zb + 0.04, bx1 - bx0, 0.4, 0.02, C.STEEL_D);
    for (const b of p.buttons) g.cyl(b.x, fl + 1.12, zb + 0.04, b.big ? 0.11 : 0.08, 0.03, b.big ? C.HAZ : C.DARK, 12, 'z');
  }
  for (const x of p.monitors ?? []) { g.box(x, fl + 1.49, zb, 0.06, 0.45, 0.06, C.STEEL_D); g.box(x, fl + 1.9, zb - 0.02, 1.5, 0.9, 0.06, C.DARK); }
}

/** Подвижные части и органы управления пульта. */
export function panelParts(p: PanelSpec): { parts: DynPart[]; controls: Control[] } {
  const { z, fl } = p, zb = z - 0.38, parts: DynPart[] = [], controls: Control[] = [];
  for (const l of p.levers) {
    parts.push({ geo: leverGeo(l.knob ?? C.DARK), at: [l.x, fl + 0.86, z + 0.07], axis: 'x', pose: (b) => (l.on(b) ? 0.55 : -0.55) });
    parts.push({ geo: lampGeo(C.OK), at: [l.x, fl + 1.43, zb + 0.045], glow: true, pose: (b) => [0, 0, l.on(b)] });
    controls.push({ id: l.id, at: [l.x, fl + 1.05, z + 0.07], label: l.label, hint: l.hint ?? ((b) => (l.on(b) ? 'выключить' : 'включить')) });
  }
  for (const bt of p.buttons) {
    parts.push({ geo: buttonGeo(bt.col), at: [bt.x, fl + 1.12, zb + 0.05], move: [0, 0, -0.03], pose: (b) => [0, p.pressed(b, bt.id) ? 1 : 0] });
    controls.push({ id: bt.id, at: [bt.x, fl + 1.05, zb + 0.23], label: bt.label, hint: bt.hint });
    if (bt.lamp) { const [col, f] = [bt.lamp[0], bt.lamp[1]]; parts.push({ geo: lampGeo(col, 0.045), at: [bt.x, fl + 1.38, zb + 0.045], glow: true, pose: (b, t) => [0, 0, f(b, t)] }); }
  }
  for (const d of p.dials) parts.push({ geo: needleGeo(0.15), at: [d.x, fl + 1.17, zb + 0.045], axis: 'z', pose: (b) => 2.2 - 4.4 * clamp(d.f(b), 0, 1) });
  if (p.sync) {
    const s = p.sync;
    parts.push({ geo: needleGeo(0.17, C.WHITE), at: [s.x, fl + 1.17, zb + 0.075], axis: 'z', pose: (b) => -s.ang(b) });
    parts.push({ geo: lampGeo(C.OK, 0.04), at: [s.x, fl + 1.43, zb + 0.045], glow: true, pose: (b) => [0, 0, s.ok(b)] });
  }
  if (p.alarm) { const [x, f] = p.alarm; parts.push({ geo: lampGeo(C.ALARM, 0.06), at: [x, fl + 1.4, zb + 0.045], glow: true, pose: (b, t) => [0, 0, f(b, t)] }); }
  if (p.setpoint) { const [x, f] = p.setpoint; parts.push({ geo: needleGeo(0.12, C.HAZ), at: [x, fl + 1.32, zb + 0.045], axis: 'z', pose: (b) => 1.2 - 2.4 * clamp(f(b), 0, 1) }); }
  return { parts, controls };
}

/** Угол синхроскопа, приведённый к (−π, π]: близко к 0 — стрелка вверху. */
export const syncOff = (ph: number) => Math.abs((((ph + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
