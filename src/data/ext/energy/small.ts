// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Энергетика»: утилизатор тепла, газоочистка доменного газа, диспетчерская (приоритеты питания, разгрузка).
import type { BDef } from '../../buildings';
import type { PlantBld, PlantSpec, DynPart, Control, ConsoleSpec } from '../../plant';
import { C, pad, pipe, elbow, motor, louver, plate, beacon, ladder, cabinet } from '../../redo/kit';
import { E, mk, wall, roof, railing, beam, bolts, type G } from './kit';
import { panelModel, panelParts, type PanelSpec } from './panel';

const Y0 = 0.14;

// ───────────── утилизатор тепла (ОЦР-установка) ─────────────
export const HEAT_REC: BDef = {
  id: 'heat_rec', name: 'Утилизатор тепла', desc: 'Органический цикл Ренкина: горячий воздух и газы соседней машины греют фреон, его пар крутит маленькую турбину. Ставьте вплотную к печи, домне, турбине или котлу — ток бесплатный, пока сосед работает: от 8 кВт у котла до 80 кВт у доменной печи (не больше 80 кВт на утилизатор).',
  cat: 'power', kind: 'wind', recover: 'heat', size: [2, 1], height: 1.9, price: 7000, kw: 80,
  craft: [['copper_pipe', 12], ['steel_plate', 6], ['turbine_blade', 2], ['coil', 2]],
  model: mk((g) => {
    pad(g, 1.96, 0.96, Y0, C.CONC_D);
    // пластинчатый теплообменник: короб с рёбрами (к соседу — горячая сторона, задняя кромка)
    g.box(-0.45, Y0, -0.12, 0.85, 1.25, 0.6, C.STEEL_D);
    for (let i = 0; i < 9; i++) g.box(-0.82 + i * 0.093, Y0 + 0.05, -0.12, 0.025, 1.15, 0.66, C.STEEL_L);
    g.box(-0.45, Y0 + 1.25, -0.12, 0.9, 0.06, 0.66, C.STEEL);
    g.box(-0.45, Y0 + 0.35, -0.45, 0.6, 0.5, 0.06, C.INS);                    // утеплённый патрубок к соседу
    bolts(g, -0.7, Y0 + 0.88, -0.48, -0.2, Y0 + 0.88, -0.48, 4, 'z');
    // турбина и генератор на раме
    g.box(0.5, Y0, 0.05, 0.85, 0.12, 0.7, C.STEEL_D);
    g.cyl(0.28, Y0 + 0.48, 0.05, 0.26, 0.36, E.TURB, 14, 'x');
    motor(g, 0.72, Y0 + 0.48, 0.05, 0.22, 0.42, 'x', E.GEN);
    // контур фреона: горячий отвод и холодный возврат
    pipe(g, [-0.02, Y0 + 1.0, -0.12], [0.28, Y0 + 1.0, -0.12], 0.05, C.COPPER, true);
    elbow(g, 0.28, Y0 + 1.0, -0.12, 0.05, C.COPPER); pipe(g, [0.28, Y0 + 0.74, -0.12], [0.28, Y0 + 1.0, -0.12], 0.05, C.COPPER, false);
    pipe(g, [-0.02, Y0 + 0.25, 0.25], [0.5, Y0 + 0.25, 0.25], 0.04, C.BLUE, true);
    // воздушный охладитель конденсатора сверху
    g.box(0.5, Y0 + 0.9, 0.05, 0.8, 0.08, 0.7, C.STEEL_D);
    for (const s of [-1, 1]) g.box(0.5 + s * 0.36, Y0 + 0.12, 0.05 + s * 0.3, 0.06, 0.78, 0.06, C.STEEL_D);
    g.cyl(0.5, Y0 + 0.98, 0.05, 0.3, 0.1, C.STEEL, 14, 'y');
    plate(g, -0.45, Y0 + 0.6, 0.19, 0.5, 0.18, C.HAZ);
  }),
  spin: { geo: mk((g) => { for (let i = 0; i < 4; i++) g.box(0, 0, 0, 0.5, 0.03, 0.08, C.STEEL_L, { rotY: (i * Math.PI) / 4, cy: true }); g.cyl(0, -0.03, 0, 0.06, 0.08, C.DARK, 8, 'y'); }), at: [0.5, Y0 + 1.1, 0.05], axis: 'y', speed: 9 },
};

// ───────────── газоочистка доменного газа ─────────────
export const GAS_REC: BDef = {
  id: 'gas_rec', name: 'Газоочистка доменного газа', desc: 'Колошниковый газ доменной печи (8 л/с), коксовый газ батареи (5 л/с), газ конвертера и крекинга раньше жгли на факеле. Скруббер отмывает пыль, и газ идёт в трубу — к газопоршневой станции или ПГУ. Ставьте вплотную к доменной печи, коксовой батарее, конвертеру или крекингу; выход газа — труба спереди. 10 кВт на вентиляторы.',
  cat: 'fluids', kind: 'pump', recover: 'gas', pump: ['gas', 0], power: 'elec', kw: 10, size: [2, 2], height: 3.6, price: 18000, outI: 0,
  craft: [['steel_plate', 14], ['steel_pipe', 8], ['valve', 3], ['motor', 1]],
  model: mk((g) => {
    pad(g, 1.96, 1.96, Y0, C.CONC_D);
    // скруббер (мокрая очистка): колонна с орошением
    g.cyl(-0.4, Y0, -0.35, 0.42, 2.9, C.STEEL_L, 16, 'y'); g.cone(-0.4, Y0 + 2.9, -0.35, 0.42, 0.25, C.STEEL_D, 16, 0, 0.12);
    for (const y of [0.8, 1.6, 2.4]) g.cyl(-0.4, Y0 + y, -0.35, 0.44, 0.05, C.STEEL_D, 16, 'y');
    ladder(g, -0.88, -0.35, Y0, 2.9, Math.PI / 2);
    // пылеуловитель-циклон
    g.cone(0.45, Y0 + 0.5, -0.45, 0.08, 0.6, C.STEEL, 12, 0, 0.32); g.cyl(0.45, Y0 + 1.1, -0.45, 0.32, 0.9, C.STEEL, 12, 'y'); g.cyl(0.45, Y0 + 2.0, -0.45, 0.12, 0.5, C.STEEL, 8, 'y');
    for (const [ox, oz] of [[0.2, -0.7], [0.7, -0.7], [0.2, -0.2], [0.7, -0.2]]) g.box(ox, Y0, oz, 0.05, 1.15, 0.05, C.STEEL_D);
    // входной газоход от соседа (задняя кромка)
    g.box(0.45, Y0 + 1.6, -0.85, 0.5, 0.4, 0.3, C.STEEL_D);
    pipe(g, [0.45, Y0 + 2.5, -0.45], [-0.1, Y0 + 2.5, -0.45], 0.1, C.STEEL, true);
    // дымосос с мотором и выход газа в трубу спереди (жёлтая — горючий газ)
    g.box(0.35, Y0, 0.5, 0.9, 0.2, 0.7, C.CONC_D);
    g.cyl(0.2, Y0 + 0.55, 0.5, 0.32, 0.25, C.STEEL, 14, 'x'); motor(g, 0.62, Y0 + 0.55, 0.5, 0.18, 0.35, 'x', C.GREEN_D);
    pipe(g, [-0.4, Y0 + 0.55, 0.06], [-0.4, Y0 + 0.55, 0.5], 0.1, C.STEEL, false); elbow(g, -0.4, Y0 + 0.55, 0.5, 0.1, C.STEEL); pipe(g, [-0.4, Y0 + 0.55, 0.5], [0.05, Y0 + 0.55, 0.5], 0.1, C.STEEL, true);
    pipe(g, [-0.5, Y0 + 0.4, 0.75], [-0.5, Y0 + 0.4, 0.98], 0.1, C.HAZ, true);
    pipe(g, [0.2, Y0 + 0.4, 0.62], [0.2, Y0 + 0.4, 0.75], 0.1, C.HAZ, false); pipe(g, [-0.5, Y0 + 0.4, 0.75], [0.2, Y0 + 0.4, 0.75], 0.1, C.HAZ, false);
    // свеча-факел на случай переполнения
    g.cyl(0.8, Y0, 0.8, 0.05, 3.3, C.STEEL_D, 8, 'y'); g.cyl(0.8, Y0 + 3.3, 0.8, 0.09, 0.15, C.STEEL, 8, 'y');
    plate(g, -0.4, Y0 + 1.2, 0.08, 0.5, 0.22, C.HAZ);
  }),
  anims: [{ geo: mk((g) => { g.cyl(0, 0, 0, 0.07, 0.05, C.HAZ, 8, 'x'); g.box(0, -0.06, 0, 0.04, 0.12, 0.02, C.DARK); }), at: [0.4, Y0 + 0.55, 0.5], axis: 'x', speed: 14 }],
};

// ───────────── диспетчерская ─────────────
// План 7×5: задняя стена — видеостена, перед ней пульт; дверь спереди.
const DWALK = ['#######', '#DDDDD#', '#.....#', '#....##', '###.###'];
const FL = Y0;
interface DSt { auto: number; manual: number; hist: [number, number][]; hT: number; _pb: string; _pt: number }
const dst = (b: PlantBld): DSt => { const c = b.cfg; if (c.hist === undefined) Object.assign(c, { auto: 1, manual: 0, hist: [], hT: 0, _pb: '', _pt: 0 }); return c as DSt; };
const PRN = ['', 'важные', 'обычные', 'второстепенные'];
const DPANEL: PanelSpec = {
  x0: -2.4, x1: 2.4, z: -1.0, fl: FL,
  levers: [{ id: 'auto', label: 'Автоматическая разгрузка', x: -2.0, on: (b) => !!dst(b).auto, knob: C.GREEN_D, hint: (b) => (dst(b).auto ? 'выключить: при нехватке все потребители замедлятся поровну' : 'включить: при нехватке отключать второстепенных, потом обычных') }],
  buttons: [
    { id: 'manual', label: 'Отключить второстепенных вручную', x: 1.15, col: C.HAZ, hint: (b) => (dst(b).manual ? 'включить их обратно' : 'отключить сейчас, даже без нехватки'), lamp: [C.WARN, (b) => !!dst(b).manual] },
    { id: 'restore', label: 'Сброс: включить всех', x: 1.6, col: C.OK, hint: () => 'снять ручное отключение' },
  ],
  dials: [{ x: -1.25, f: (b) => (b.dispNet?.supply ?? 0) / 6000 }, { x: -0.5, f: (b) => (b.dispNet?.demand ?? 0) / 6000, red: 0.9 }, { x: 0.25, f: (b) => (b.dispNet?.cap ? b.dispNet.stored / b.dispNet.cap : 0) }],
  alarm: [2.05, (b, t) => !!b.dispNet?.shed && Math.floor(t * 2) % 2 === 0],
  monitors: [],
  pressed: (b, id) => dst(b)._pb === id && dst(b)._pt > 0,
};
const kw = (v: number) => (v >= 1000 ? (v / 1000).toFixed(2) + ' МВт' : Math.round(v) + ' кВт');
function scrChart(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number) {
  const c = dst(b), s = W / 256, n = b.dispNet;
  g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1e3444'; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const y = 26 * s + ((H - 36 * s) * k) / 4; g.beginPath(); g.moveTo(8 * s, y); g.lineTo(W - 8 * s, y); g.stroke(); }
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('СЕТЬ · 3 мин', 8 * s, 15 * s);
  const mx = Math.max(100, ...c.hist.flatMap((h) => h)) * 1.1;
  for (const [k, col] of [[0, '#7fff90'], [1, '#ffb23e']] as const) {
    g.strokeStyle = col; g.lineWidth = 2.5 * s; g.beginPath();
    c.hist.forEach((h, i) => { const x = 8 * s + ((W - 16 * s) * i) / 89, y = H - 10 * s - ((H - 36 * s) * h[k]) / mx; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  }
  g.font = `${9 * s}px monospace`; g.fillStyle = '#7fff90'; g.fillText(`▬ выработка ${kw(n?.supply ?? 0)}`, 92 * s, 10 * s); g.fillStyle = '#ffb23e'; g.fillText(`▬ спрос ${kw(n?.demand ?? 0)}`, 92 * s, 21 * s);
}
function scrGens(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number) {
  const s = W / 256, n = b.dispNet;
  g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H);
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('ГЕНЕРАЦИЯ', 8 * s, 15 * s);
  const gens = n?.gens ?? [], mx = Math.max(1, ...gens.map((q) => q[1]));
  gens.forEach(([name, v], i) => { const y = (26 + i * 16) * s; g.fillStyle = '#1f3a4c'; g.fillRect(8 * s, y, (W - 16 * s), 12 * s); g.fillStyle = '#3f8fd0'; g.fillRect(8 * s, y, ((W - 16 * s) * v) / mx, 12 * s); g.fillStyle = '#e8f0f4'; g.font = `${9 * s}px monospace`; g.fillText(`${name.slice(0, 22)} ${kw(v)}`, 11 * s, y + 9.5 * s); });
  if (!gens.length) { g.fillStyle = '#ff8080'; g.fillText('нет генерации', 8 * s, 40 * s); }
}
function scrLoad(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number, t: number) {
  const s = W / 256, n = b.dispNet;
  g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H);
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('ПОТРЕБИТЕЛИ ПО ПРИОРИТЕТУ', 8 * s, 15 * s);
  for (let p = 1; p <= 3; p++) {
    const y = (28 + (p - 1) * 30) * s, off = !!n?.shed && p >= n.shed, v = n?.dP[p - 1] ?? 0;
    g.fillStyle = off ? '#5a1f1f' : '#1f4a2f'; g.fillRect(8 * s, y, W - 16 * s, 24 * s);
    g.fillStyle = '#e8f0f4'; g.font = `${10 * s}px monospace`; g.fillText(`${p}. ${PRN[p]}`, 12 * s, y + 10 * s); g.fillText(`${kw(v)} · ${off ? 'ОТКЛЮЧЕНЫ' : 'питание есть'}`, 12 * s, y + 21 * s);
  }
  if (n?.shed && Math.floor(t * 2) % 2) { g.fillStyle = '#ff5050'; g.fillText('⚠ НЕХВАТКА: РАЗГРУЗКА', 8 * s, H - 6 * s); }
}
const dparts: DynPart[] = [{ geo: mk((g) => beacon(g, 0, 0, 0)), at: [2.6, Y0 + 5.3, -1.6], glow: true, far: true, pose: (b, t) => [0, 0, Math.sin(t * 3) > 0] }];
const dpp = panelParts(DPANEL); dparts.push(...dpp.parts);
const DCONSOLE: ConsoleSpec = {
  remote: true,
  sections: [
    { title: 'Баланс сети', items: [
      { t: 'gauge', label: 'Выработка', unit: 'кВт', max: 6000, v: (b) => b.dispNet?.supply ?? 0 },
      { t: 'gauge', label: 'Спрос', unit: 'кВт', max: 6000, v: (b) => b.dispNet?.demand ?? 0, red: 0.9 },
      { t: 'bar', label: 'Аккумуляторы', unit: '%', max: 100, v: (b) => (b.dispNet?.cap ? (b.dispNet.stored / b.dispNet.cap) * 100 : 0) },
      { t: 'digit', label: 'резерв, кВт', v: (b) => { const n = b.dispNet; const r = n ? Math.round(n.avail - n.demand) : 0; return (r < 0 ? '-' : '+') + String(Math.abs(r)).padStart(5, ' '); } },
    ] },
    { title: 'Разгрузка по приоритетам', items: [
      { t: 'bar', label: '1 · важные', unit: 'кВт', max: 3000, v: (b) => b.dispNet?.dP[0] ?? 0 },
      { t: 'bar', label: '2 · обычные', unit: 'кВт', max: 3000, v: (b) => b.dispNet?.dP[1] ?? 0 },
      { t: 'bar', label: '3 · второстепенные', unit: 'кВт', max: 3000, v: (b) => b.dispNet?.dP[2] ?? 0 },
      { t: 'lamp', label: 'Обычные отключены', col: 'red', on: (b) => b.dispNet?.shed === 2 },
      { t: 'lamp', label: 'Второстеп. отключены', col: 'yellow', on: (b) => !!b.dispNet?.shed },
      { t: 'lever', id: 'auto', label: 'Автоматическая разгрузка', on: (b) => !!dst(b).auto, knob: 'green' },
      { t: 'button', id: 'manual', label: 'Отключить второстепенных', col: 'yellow', lamp: (b) => !!dst(b).manual },
      { t: 'button', id: 'restore', label: 'Включить всех', col: 'green' },
    ] },
  ],
  alarms: (b) => { const n = b.dispNet; return [
    ['НЕТ СВЯЗИ С СЕТЬЮ', !n], ['НЕХВАТКА МОЩНОСТИ', !!n && n.demand > n.supply + 1], ['РАЗГРУЗКА', !!n?.shed], ['РЕЗЕРВ < 10%', !!n && n.avail < n.demand * 1.1],
    ['АККУМУЛЯТОРЫ ПУСТЫ', !!n && n.cap > 0 && n.stored < n.cap * 0.05], ['РУЧНОЕ ОТКЛЮЧЕНИЕ', !!dst(b).manual],
  ]; },
  trends: [
    { label: 'Выработка', unit: 'кВт', max: 6000, col: '#7fff90', v: (b) => b.dispNet?.supply ?? 0 },
    { label: 'Спрос', unit: 'кВт', max: 6000, col: '#ffb23e', v: (b) => b.dispNet?.demand ?? 0 },
  ],
};
const dspec: PlantSpec = {
  console: DCONSOLE,
  parts: dparts, controls: dpp.controls as Control[],
  screens: [
    { at: [-1.7, FL + 2.3, -1.83], rotY: 0, w: 1.45, h: 0.85, draw: (g, b, W, H) => scrGens(g, b, W, H) },
    { at: [0, FL + 2.3, -1.83], rotY: 0, w: 1.6, h: 0.95, draw: (g, b, W, H) => scrChart(g, b, W, H) },
    { at: [1.7, FL + 2.3, -1.83], rotY: 0, w: 1.45, h: 0.85, draw: scrLoad },
  ],
  tick: (b, dt) => {
    const c = dst(b), n = b.dispNet; c._pt = Math.max(0, c._pt - dt);
    c.hT += dt; if (c.hT > 2) { c.hT = 0; c.hist.push([Math.round(n?.supply ?? 0), Math.round(n?.demand ?? 0)]); if (c.hist.length > 90) c.hist.shift(); }
    b.out = 0; b.dem = 10; b.working = true;
    b.status = !n ? 'Подключите к электросети' : n.shed ? `Разгрузка: отключены ${PRN[n.shed]}${n.shed === 2 ? ' и второстепенные' : ''} · выработка ${kw(n.supply)}, спрос ${kw(n.demand)}` : `Сеть в норме · выработка ${kw(n.supply)}, спрос ${kw(n.demand)}`;
  },
  act: (b, id, io) => {
    const c = dst(b); c._pb = id; c._pt = 0.3; io.fx('click', 0, 1, -0.8);
    if (id === 'auto') { c.auto ^= 1; return c.auto ? 'Автоматическая разгрузка включена: при нехватке первыми отключатся второстепенные' : 'Автоматическая разгрузка выключена'; }
    if (id === 'manual') { c.manual ^= 1; return c.manual ? 'Второстепенные потребители отключены вручную' : 'Второстепенные снова получают ток'; }
    if (id === 'restore') { c.manual = 0; return 'Ручное отключение снято'; }
    return null;
  },
  info: (b) => { const n = b.dispNet; return n ? [`Выработка ${kw(n.supply)} · спрос ${kw(n.demand)} · аккумуляторы ${n.cap ? Math.round((n.stored / n.cap) * 100) : 0}%`, `Важные ${kw(n.dP[0])} · обычные ${kw(n.dP[1])} · второстепенные ${kw(n.dP[2])}`, n.shed ? `Отключены: ${PRN[n.shed]}${n.shed === 2 ? ' и второстепенные' : ''}` : 'Все потребители получают ток'] : ['Не подключена к электросети']; },
};
export const DISPATCH: BDef = {
  id: 'dispatch', name: 'Диспетчерская', desc: 'Пункт управления электросетью: видеостена с графиком выработки и спроса, списком станций и потребителей. При нехватке тока не все машины замедляются поровну, а отключаются второстепенные, потом обычные — важные работают до последнего. Приоритет (важно / обычно / второстепенно) задаётся в окне каждой машины. Внутрь можно зайти, у пульта — рычаг автоматической разгрузки и кнопки ручного отключения. 10 кВт.',
  cat: 'power', kind: 'gen', size: [7, 5], height: 4.6, price: 16000, kw: 0, hp: 600,
  craft: [['brick', 40], ['glass', 16], ['circuit', 12], ['copper_wire', 30], ['steel_beam', 6]],
  walk: DWALK, walkY: { D: 0.85 }, walkCeil: 3.3, ctl: dspec, walkLights: [[0, FL + 3.0, 0.5, 6]],
  model: mk((g: G) => {
    pad(g, 6.96, 4.96, Y0, C.CONC_D);
    g.box(0, Y0, 0, 6.6, 0.03, 4.6, E.TILE);
    wall(g, 'x', 2.0, -3.0, 3.0, Y0, 3.6, 1, { col: C.BRICK, win: [[1.0, 1.5]], doors: [[0, 1.0, 2.3]], plinth: 0.4 });
    wall(g, 'x', -2.0, -3.0, 3.0, Y0, 3.6, -1, { col: C.BRICK, plinth: 0.4 });
    wall(g, 'z', -3.0, -2.0, 2.0, Y0, 3.6, -1, { col: C.BRICK, win: [[1.0, 1.5]], plinth: 0.4 });
    wall(g, 'z', 3.0, -2.0, 2.0, Y0, 3.6, 1, { col: C.BRICK, win: [[1.0, 1.5]], plinth: 0.4 });
    roof(g, -3.0, 3.0, -2.0, 2.0, Y0 + 3.6);
    g.box(0, Y0 + 3.45, 0, 5.8, 0.15, 3.8, E.CLAD_L);                                       // потолок
    for (const x of [-1.5, 1.5]) g.box(x, Y0 + 3.42, 0.6, 1.0, 0.04, 0.3, C.LAMP);
    // видеостена: рама на задней стене, три экрана (сами экраны — холсты)
    g.box(0, FL + 1.75, -1.88, 5.3, 1.15, 0.08, C.DARK);
    panelModel(g, DPANEL);
    for (const x of [-1.2, 1.0]) { g.cyl(x, FL, 0.1, 0.25, 0.05, C.DARK, 8, 'y'); g.cyl(x, FL + 0.05, 0.1, 0.04, 0.4, C.CHROME, 6, 'y'); g.box(x, FL + 0.45, 0.1, 0.48, 0.08, 0.45, E.DESK); g.box(x, FL + 0.5, 0.32, 0.46, 0.5, 0.06, E.DESK); }
    cabinet(g, 2.55, 1.2, 0.5, 1.9, 0.5, -Math.PI / 2, C.CREAM);
    // на крыше: мачта связи с антеннами и кондиционеры
    g.box(2.6, Y0 + 3.85, -1.6, 0.3, 0.2, 0.3, C.STEEL_D);
    for (const [ox, oz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) beam(g, [2.6 + ox * 2, Y0 + 4.05, -1.6 + oz * 2], [2.6, Y0 + 5.2, -1.6], 0.04, C.STEEL_L);
    g.cyl(2.6, Y0 + 4.6, -1.6, 0.25, 0.04, C.WHITE, 12, 'x');
    for (const x of [-2.0, -0.8]) { g.box(x, Y0 + 3.85, -1.0, 0.8, 0.5, 0.6, C.CREAM); louver(g, x, Y0 + 3.9, -0.69, 0.6, 0.4); }
    plate(g, 0, Y0 + 2.8, 2.09, 2.0, 0.35, E.BLUEG);
    railing(g, -2.9, -1.9, 2.9, -1.9, Y0 + 3.85, C.HAZ);
  }),
};
