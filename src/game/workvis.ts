// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Видимое производство: что машина делает прямо сейчас, — моделями самих предметов, по ходу цикла рецепта
// (b.progress 0..1), а не зацикленной анимацией. У каждого вида машины — свой процесс:
//   печь — руда раскаляется в топке и оседает, слиток выходит в изложницу ярко-оранжевым и остывает;
//   пресс — заготовка на наковальне сплющивается под пуансоном в лист;
//   станок — заготовка крутится в патроне, под резцом превращается в деталь;
//   сборка — детали съезжаются на верстак и становятся изделием;
//   лесопилка — бревно идёт под пилу, сзади растёт стопка досок; дробилка/мельница — кусок крошится в кучку;
//   остальные — сырьё у задней стенки убывает, изделие на лотке выхода растёт.
// Координаты — в системе постройки (центр площадки, +z — фасад с выходом).
import type { BDef } from '../data/buildings';

/** Добавить предмет в кадр: id, точка, поворот вокруг Y, масштаб (x, y, z), нагрев 0..1 (светится). */
export type Push = (id: string, x: number, y: number, z: number, rotY: number, sx: number, sy: number, sz: number, heat?: number, rotX?: number) => void;
export interface WorkCtx { def: BDef; p: number; ins: string[]; outs: string[]; t: number; push: Push }

const ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Лоток выхода (как chute() в моделях): над передним краем у клетки outI. */
export function chuteAt(def: BDef): [number, number] { const [w, d] = def.size; return [-w / 2 + (def.outI ?? 0) + 0.5, d / 2 + 0.15]; }

type Proc = (c: WorkCtx) => void;

/** Плавка: сырьё в топке краснеет и оседает; слиток в изложнице у выхода остывает от оранжевого до своего цвета. */
const smelt: Proc = ({ def, p, ins, outs, push }) => {
  const [w, d] = def.size, [cx, cz] = chuteAt(def);
  const fz = d / 2 + 0.02;                        // в устье топки, перед решёткой — видно снаружи
  if (ins[0] && p < 0.75) {
    const melt = 1 - ss(0.5, 0.75, p) * 0.85, heat = ss(0.05, 0.55, p);
    push(ins[0], -0.12, 0.34, fz, 0.4, melt * 0.8, melt * 0.7, melt * 0.8, heat);
    if (ins[1]) push(ins[1], 0.14, 0.34, fz - 0.05, 1.3, melt * 0.7, melt * 0.6, melt * 0.7, heat);
  }
  if (outs[0] && p > 0.55) {
    const grow = ss(0.55, 0.72, p), heat = 1 - ss(0.65, 1.0, p) * 0.9;
    push(outs[0], cx, 0.27, cz, 0, grow, grow, grow, heat);
  }
  void w;
};

/** Пресс: пуансон опускается (см. anims.drive), заготовка сплющивается и раздаётся вширь, лист уезжает на лоток. */
const press: Proc = ({ p, ins, outs, def, push }) => {
  const [cx, cz] = chuteAt(def), down = ss(0.28, 0.5, p);
  if (p < 0.55 && ins[0]) push(ins[0], 0, 0.86, 0.1, 0.2, 1 + down * 0.5, 1 - down * 0.65, 1 + down * 0.5, down * 0.3);
  if (p >= 0.55 && outs[0]) {
    const slide = ss(0.75, 0.95, p);
    push(outs[0], cx * slide, 0.86 - slide * 0.6, 0.1 + (cz - 0.1) * slide, 0.2, 1, 1, 1, (1 - ss(0.55, 0.8, p)) * 0.35);
  }
};

/** Токарный: заготовка вращается между бабками, под резцом сменяется деталью, деталь падает на лоток. */
const lathe: Proc = ({ p, ins, outs, def, t, push }) => {
  const [cx, cz] = chuteAt(def), spin = t * 22;
  if (p < 0.9) {
    const k = ss(0.2, 0.8, p);
    if (ins[0]) push(ins[0], 0.1, 1.02, 0, 0, 0.9 * (1 - k * 0.7), 0.9 * (1 - k * 0.7), 0.9 * (1 - k * 0.7), 0.1 * k, spin);
    if (outs[0]) push(outs[0], 0.1, 1.02, 0, 0, 0.85 * k, 0.85 * k, 0.85 * k, 0.15 * k, spin);
  } else if (outs[0]) push(outs[0], cx, 0.27, cz, 0, 1, 1, 1);
};

/** Сборка: детали лежат по краям верстака, к середине цикла съезжаются в центр, из них «вырастает» изделие. */
const assemble: Proc = ({ p, ins, outs, push }) => {
  const k = ss(0.15, 0.65, p), top = 1.07;
  ins.slice(0, 4).forEach((id, i) => {
    const a = (i / Math.max(1, Math.min(4, ins.length))) * Math.PI * 2 + 0.6, r = 0.6 * (1 - k * 0.85);
    const s = 1 - ss(0.6, 0.75, p);
    if (s > 0.02) push(id, Math.cos(a) * r, top, 0.2 + Math.sin(a) * r * 0.55, a, s, s, s);
  });
  if (outs[0] && p > 0.6) { const g = ss(0.6, 0.8, p), lift = ss(0.85, 1, p); push(outs[0], 0, top + lift * 0.4, 0.2, p * 0.5, g * 1.15, g * 1.15, g * 1.15); }
};

/** Лесопилка: бревно сдвигается под пилу (anims.drive), за пилой растёт стопка досок. */
const saw: Proc = ({ p, outs, push }) => {
  if (!outs[0]) return;
  const n = Math.floor(ss(0.3, 0.95, p) * 3 + 0.001);
  for (let i = 0; i < n; i++) push(outs[0], 0.45, 0.93 + i * 0.05, -0.55, 0.05 * i, 0.9, 0.9, 0.9);
};

/** Дробилка/мельница: кусок в приёмнике трясётся и крошится, внизу растёт кучка. */
const crush: Proc = ({ p, ins, outs, t, def, push }) => {
  const [cx, cz] = chuteAt(def), sh = Math.sin(t * 40) * 0.02;
  if (ins[0] && p < 0.8) { const s = 1 - ss(0.2, 0.8, p) * 0.85; push(ins[0], sh, def.height * 0.8, sh * 0.5, t * 0.5, s, s, s); }
  if (outs[0]) { const g = 0.3 + ss(0.1, 0.95, p) * 0.7; push(outs[0], cx, 0.27, cz, 0, g, g, g); }
};

/** Общий: сырьё у задней стенки убывает, изделие на лотке выхода растёт. */
const generic: Proc = ({ p, ins, outs, def, push }) => {
  const [w, d] = def.size, [cx, cz] = chuteAt(def);
  if (ins[0]) { const s = 1 - ss(0.1, 0.8, p) * 0.9; if (s > 0.05) push(ins[0], -w / 2 + 0.35, 0.3, -d / 2 + 0.35, 0.3, s, s, s); }
  if (outs[0]) { const g = 0.25 + ss(0.05, 0.95, p) * 0.75; push(outs[0], cx, 0.27, cz, 0, g, g, g); }
};

const BY_MACHINE: Record<string, Proc> = {
  furnace: smelt, foundry: smelt, glassworks: smelt, kitchen: smelt,
  press: press, lathe: lathe, assembler: assemble, sawmill: saw, carpentry: saw,
  crusher: crush, mill: crush, mixer: crush, quarry: crush,
};
/** Процесс для машины (по её «базовой» машине: Mk II–V показывают то же). */
export function workProc(machine: string): Proc { return BY_MACHINE[machine] ?? generic; }
/** Пуансон пресса и бревно пилы идут по ходу цикла, а не по таймеру. */
export const DRIVE: Record<string, (p: number) => number> = {
  press: (p) => ss(0.28, 0.5, p) * (1 - ss(0.55, 0.78, p)),
  sawmill: (p) => ss(0.05, 0.9, p),
  lathe: (p) => ss(0.15, 0.85, p),
};
