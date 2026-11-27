// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Энергия: паровой генератор, ветряк, аккумуляторы, столбы ЛЭП, солнечные, дизель, газовая турбина, ветрогенератор, солнечная ферма.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, lattice, pad, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, elbow, handwheel, gauge, motor, louver, cabinet, plate, beacon } from './kit';

function steamGen() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  g.box(0, 0.16, 0, 1.8, 0.2, 1.1, C.STEEL_D);                                         // рама
  // турбина: корпус ступенями, фланец разъёма
  g.cyl(-0.42, 0.78, 0, 0.34, 0.75, C.STEEL, 14, 'x'); g.cyl(-0.42, 0.78, 0, 0.42, 0.06, C.STEEL_D, 14, 'x');
  g.cyl(-0.7, 0.78, 0, 0.26, 0.22, C.STEEL, 12, 'x');
  g.box(-0.42, 0.78, 0, 0.78, 0.04, 0.72, C.STEEL_D); bolts(g, -0.75, 0.82, 0.36, -0.1, 0.82, 0.36, 6, 'y');
  // генератор: оребрённый корпус, клеммная коробка, возбудитель
  g.cyl(0.42, 0.78, 0, 0.44, 0.8, C.GREEN, 14, 'x');
  for (let i = 0; i < 7; i++) g.cyl(0.1 + i * 0.105, 0.78, 0, 0.47, 0.03, C.GREEN_D, 14, 'x');
  g.box(0.42, 1.22, 0, 0.36, 0.2, 0.3, C.GREEN_D); plate(g, 0.42, 0.8, 0.45, 0.24, 0.12, C.BRASS);
  g.cyl(0.9, 0.78, 0, 0.18, 0.16, C.GREEN_D, 10, 'x');
  for (const x of [-0.42, 0.42]) g.box(x, 0.36, 0, 0.5, 0.22, 0.9, C.STEEL_D);          // опоры
  // паропровод с задвижкой и манометром
  pipe(g, [-0.42, 1.14, 0], [-0.42, 1.7, 0], 0.07); elbow(g, -0.42, 1.74, 0, 0.07); pipe(g, [-0.42, 1.74, 0], [-0.42, 1.74, -0.9], 0.07);
  handwheel(g, -0.42, 1.98, 0, 0.13, C.RED, 'z'); gauge(g, -0.15, 1.5, 0.3, 0.08);
  // пульт с приборами
  cabinet(g, 0.6, 0.7, 0.5, 0.95, 0.24, 0);
  for (let i = 0; i < 3; i++) gauge(g, 0.45 + i * 0.15, 0.85, 0.83, 0.05);
  g.cyl(-0.6, 0.16, -0.6, 0.12, 2.25, C.SOOT, 8, 'y'); g.cyl(-0.6, 2.41, -0.6, 0.16, 0.06, C.STEEL_D, 8, 'y');
  hazard(g, 0, 0.17, 0.97, 1.9);
  return g.build();
}
const steamGenGlow = () => { const g = new GeoBuilder(); g.box(0.48, 1.0, 0.83, 0.05, 0.05, 0.01, C.OK); g.box(0.6, 1.0, 0.83, 0.05, 0.05, 0.01, C.WARN); return g.build(); };
const governor = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.28, 0.08, C.STEEL_D, 16, 'x'); g.cyl(0, 0, 0, 0.22, 0.1, C.DARK, 16, 'x'); for (let i = 0; i < 6; i++) g.box(0.0, -0.02, 0, 0.06, 0.04, 0.46, C.STEEL, { rotX: (i * Math.PI) / 6 }); g.cyl(0, 0, 0, 0.07, 0.16, C.BRASS, 8, 'x'); return g.build(); };

/** Ветряк-«ромашка»: решётчатая башня, площадка, головка с хвостом, многолопастный ротор. */
function windmill() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.18);
  lattice(g, 0.18, 6.2, 0.78, 0.45, 6, C.STEEL, 0.06);
  for (const [x, z] of [[-0.78, -0.78], [0.78, -0.78], [-0.78, 0.78], [0.78, 0.78]]) g.box(x, 0.18, z, 0.3, 0.06, 0.3, C.STEEL_D);
  ladder(g, 0.0, 0.84, 0.18, 6.0, 0);
  catwalk(g, 0, 6.2, 0, 1.0, 1.0); railing(g, -0.5, -0.5, 0.5, -0.5, 6.2); railing(g, -0.5, -0.5, -0.5, 0.5, 6.2); railing(g, 0.5, -0.5, 0.5, 0.5, 6.2);
  // головка: поворотный стол, редуктор, хвостовая балка и флюгер
  g.cyl(0, 6.25, 0, 0.32, 0.12, C.STEEL_D, 12, 'y');
  g.box(0, 6.37, 0.1, 0.5, 0.42, 0.9, C.RED, { taper: 0.9 }); g.box(0, 6.79, 0.1, 0.42, 0.06, 0.8, C.STEEL_D);
  g.box(0, 6.6, -1.0, 0.08, 0.08, 1.6, C.STEEL); g.box(0, 6.25, -1.75, 0.04, 0.8, 0.9, C.CREAM, { taper: 0.8 });
  g.box(0, 6.4, -1.75, 0.03, 0.16, 0.92, C.RED);
  // тяга насоса вниз по оси башни и бак
  g.box(0, 0.18, 0, 0.04, 6.1, 0.04, C.STEEL_L);
  g.box(0.5, 0.18, -0.4, 0.5, 0.5, 0.5, C.GREEN_D); plate(g, 0.5, 0.5, -0.14, 0.3, 0.12);
  return g.build();
}
const windRotor = () => {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.22, 0.25, C.STEEL_D, 12, 'z'); g.cone(0, 0, 0.12, 0.2, 0.24, C.RED, 10);
  // 8 спиц от ступицы до внешнего обода, обода — кольца из отрезков (не сплошные диски)
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 16; beam(g, [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0], [Math.cos(a) * 1.32, Math.sin(a) * 1.32, 0], 0.05, C.STEEL); }
  for (const R of [0.6, 1.32]) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, b = ((i + 1) / 24) * Math.PI * 2; beam(g, [Math.cos(a) * R, Math.sin(a) * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0], 0.04, C.STEEL_D); }
  // 16 лопастей между ободами (каждая вторая — на спице), повёрнуты по своей оси
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + Math.PI / 16; g.box(Math.cos(a) * 0.96, Math.sin(a) * 0.96, 0, 0.72, 0.2, 0.02, i % 2 ? C.CREAM : C.STONE_L, { cy: true, rotX: 0.35, rotZ: a }); }
  return g.build();
};

/** Аккумуляторная: стеллажи с банками (стекло, свинцовые пластины), шины, изоляторы, шкаф контроля. */
function battery() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.14);
  for (const z of [-0.45, 0.35]) {
    for (const x of [-0.88, 0.62]) for (const zz of [-0.25, 0.25]) g.box(x, 0.14, z + zz, 0.05, 1.3, 0.05, C.STEEL_D);
    for (const y of [0.18, 0.7, 1.22]) g.box(-0.13, y, z, 1.55, 0.04, 0.56, C.STEEL);
    for (const y of [0.22, 0.74]) for (let i = 0; i < 6; i++) {
      const x = -0.78 + i * 0.26;
      g.box(x, y, z, 0.2, 0.4, 0.44, C.GLASS); g.box(x, y + 0.02, z, 0.16, 0.3, 0.4, C.DARK, { shade: 0.8 });
      g.box(x - 0.05, y + 0.4, z, 0.04, 0.06, 0.04, C.COPPER); g.box(x + 0.05, y + 0.4, z, 0.04, 0.06, 0.04, C.STEEL_L);
    }
    g.box(-0.13, 1.18, z + 0.18, 1.5, 0.04, 0.05, C.COPPER); g.box(-0.13, 1.18, z - 0.18, 1.5, 0.04, 0.05, C.COPPER);   // шины
  }
  cabinet(g, 0.85, 0.7, 0.24, 0.9, 0.4, Math.PI / 2, C.CREAM);
  for (let i = 0; i < 3; i++) { g.cyl(0.85, 1.05, -0.2 + i * 0.2, 0.04, 0.22, C.INS, 8, 'y'); g.cyl(0.85, 1.12, -0.2 + i * 0.2, 0.06, 0.03, C.INS, 8, 'y'); }
  plate(g, 0.98, 0.6, 0.0, 0.22, 0.16, C.HAZ);
  return g.build();
}
const batteryGlow = () => { const g = new GeoBuilder(); for (let i = 0; i < 4; i++) g.box(0.98, 0.7 + i * 0.07, 0.72, 0.01, 0.04, 0.12, i < 3 ? C.OK : C.WARN); return g.build(); };

/** Столб ЛЭП: деревянная опора с подкосами, траверса, фарфоровые изоляторы, ступени-когти. */
function pole() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.4, 0.12, 0.4, C.CONC);
  g.cone(0, 0.12, 0, 0.13, 4.0, C.TIMBER, 8, 0.2, 0.09);
  for (let i = 0; i < 5; i++) g.box(0.12 * (i % 2 ? 1 : -1), 0.9 + i * 0.45, 0, 0.12, 0.03, 0.03, C.STEEL_D);           // скобы
  g.box(0, 3.62, 0, 1.3, 0.12, 0.12, C.WOOD_D);                                         // траверса
  for (const s of [-1, 1]) g.box(s * 0.25, 3.2, 0, 0.05, 0.6, 0.05, C.STEEL_D, { rotZ: -s * 0.6 });
  for (const x of [-0.55, 0, 0.55]) { g.box(x, 3.74, 0, 0.03, 0.08, 0.03, C.STEEL_D); g.cyl(x, 3.8, 0, 0.06, 0.04, C.INS, 10, 'y'); g.cyl(x, 3.85, 0, 0.075, 0.03, C.INS, 10, 'y'); g.cyl(x, 3.9, 0, 0.05, 0.05, C.INS, 10, 'y'); }
  plate(g, 0, 1.6, 0.11, 0.14, 0.1, C.HAZ);
  return g.build();
}
/** Опора ЛЭП высокого напряжения: решётчатая стальная, траверсы, гирлянды изоляторов. */
function poleHv() {
  const g = new GeoBuilder();
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) g.box(x, 0, z, 0.22, 0.25, 0.22, C.CONC);
  lattice(g, 0.25, 8.0, 0.42, 0.12, 9, C.STEEL, 0.045, C.STEEL);
  for (const [y, w] of [[7.0, 2.4], [7.9, 1.6]] as [number, number][]) {
    g.box(0, y, 0, w, 0.08, 0.12, C.STEEL);
    for (const s of [-1, 1]) { beam(g, [s * 0.14, y - 0.35, 0], [s * w * 0.48, y, 0], 0.04, C.STEEL); for (let i = 0; i < 4; i++) g.cyl(s * w * 0.46, y - 0.12 - i * 0.07, 0, 0.06, 0.04, C.GLASS, 10, 'y'); }
  }
  for (let i = 0; i < 4; i++) g.cyl(0, 8.1 - i * 0.07, 0, 0.06, 0.04, C.GLASS, 10, 'y');
  g.box(0, 8.35, 0, 0.05, 0.3, 0.05, C.STEEL);
  plate(g, 0, 2.0, 0.37, 0.2, 0.14, C.HAZ);
  return g.build();
}

/** Солнечная панель: наклонный стол на стойках, ячейки в рамке, инвертор. */
function solarModel() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.1);
  for (const x of [-0.7, 0.7]) { g.box(x, 0.1, -0.5, 0.08, 0.75, 0.08, C.STEEL); g.box(x, 0.1, 0.45, 0.08, 0.34, 0.08, C.STEEL); }
  // стол панели наклонён к фасаду (+z): ячейки лежат точно на его плоскости
  const A = 0.42, ca = Math.cos(A), sa = Math.sin(A), Y0 = 0.6, Z0 = 0.05;
  const on = (u: number, h: number): [number, number] => [Y0 + h * ca - u * sa, Z0 + h * sa + u * ca];   // точка плоскости: u — вдоль наклона, h — над столом
  g.box(0, Y0, Z0, 1.92, 0.05, 1.5, C.STEEL_L, { rotX: A });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const [y, z] = on(-0.525 + j * 0.35, 0.05);
    g.box(-0.78 + i * 0.312, y, z, 0.29, 0.015, 0.32, (i + j) % 2 ? C.BLUE_D : 0x24304a, { rotX: A });
  }
  g.box(0.75, 0.1, 0.75, 0.3, 0.4, 0.16, C.CREAM); plate(g, 0.75, 0.3, 0.84, 0.16, 0.08);
  return g.build();
}

/** Дизель-генератор в кожухе: салазки, кожух с жалюзи, радиатор, глушители, топливный бак, пульт. */
function dieselGen() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12);
  g.box(0, 0.12, 0, 1.86, 0.22, 1.4, C.STEEL_D);                                        // бак-рама
  g.box(0, 0.34, 0, 1.8, 1.0, 1.3, C.OLIVE);
  g.box(0, 1.34, 0, 1.86, 0.08, 1.36, C.GREEN_D);
  for (const s of [-1, 1]) { louver(g, -0.45, 0.55, s * 0.66, 0.6, 0.5); louver(g, 0.35, 0.55, s * 0.66, 0.4, 0.5); }
  g.box(0.91, 0.42, 0, 0.04, 0.84, 1.1, C.STEEL_D); for (let i = 0; i < 12; i++) g.box(0.93, 0.46 + i * 0.065, 0, 0.02, 0.025, 1.0, C.STEEL_L);   // радиатор
  for (const s of [-1, 1]) { g.box(-0.2, 0.34, s * 0.66, 0.04, 0.95, 0.04, C.STEEL_D); }
  // глушители к дымовым точкам
  for (const x of [0.6, 0.3]) { g.cyl(x, 1.42, -0.6, 0.09, 0.3, C.STEEL, 10, 'y'); g.cyl(x, 1.72, -0.6, 0.07, 0.45, C.SOOT, 8, 'y'); g.cyl(x, 2.12, -0.6, 0.09, 0.06, C.STEEL_D, 8, 'y'); }
  g.cyl(0.45, 1.5, -0.4, 0.13, 0.5, C.STEEL_L, 12, 'x');
  cabinet(g, -0.7, 0.8, 0.4, 0.7, 0.2, 0, C.CREAM);
  g.cyl(-0.7, 0.34, -0.6, 0.06, 0.1, C.YEL, 8, 'y'); plate(g, 0, 0.95, 0.66, 0.4, 0.12, C.CREAM);
  hazard(g, 0, 0.13, 0.71, 1.8);
  return g.build();
}
const dieselGlow = () => { const g = new GeoBuilder(); g.box(-0.78, 0.72, 0.91, 0.05, 0.05, 0.01, C.OK); g.box(-0.62, 0.72, 0.91, 0.05, 0.05, 0.01, C.WARN); return g.build(); };

/** Газовая турбина: длинный кожух, воздухозаборник с фильтрами наверху, выхлоп, генератор, вентиляторы. */
function gasTurbine() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.14);
  g.box(-0.2, 0.14, 0, 2.3, 1.2, 1.4, C.CREAM); g.box(-0.2, 1.34, 0, 2.36, 0.08, 1.46, C.STEEL_D);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(-1.2 + i * 0.5, 0.2, s * 0.705, 0.02, 1.1, 0.02, C.STEEL_D);       // швы панелей
  for (const s of [-1, 1]) louver(g, -0.8, 0.5, s * 0.71, 0.6, 0.5);
  // фильтр-дом
  g.box(-0.7, 1.42, 0, 0.9, 0.8, 1.3, C.STEEL); for (let i = 0; i < 4; i++) g.box(-0.7, 1.5 + i * 0.18, 0.66, 0.84, 0.12, 0.02, C.STEEL_D);
  // выхлопная улитка и труба
  g.box(0.95, 0.14, -0.6, 0.5, 1.5, 0.5, C.STEEL_D); g.cyl(0.95, 1.6, -0.6, 0.2, 0.85, C.STEEL_L, 12, 'y'); g.cyl(0.95, 2.45, -0.6, 0.25, 0.06, C.STEEL_D, 12, 'y');
  // генератор и вентиляторы на крыше
  g.box(1.15, 0.14, 0.25, 0.6, 1.0, 0.9, C.GREEN); for (let i = 0; i < 6; i++) g.box(1.46, 0.2 + i * 0.14, 0.25, 0.02, 0.06, 0.8, C.GREEN_D);
  for (const x of [0.2, 0.7]) { g.cyl(x, 1.42, 0.3, 0.22, 0.12, C.STEEL_D, 14, 'y'); g.cyl(x, 1.54, 0.3, 0.2, 0.02, C.DARK, 14, 'y'); }
  pipe(g, [-1.35, 0.5, -0.5], [-1.35, 0.5, 0.5], 0.06, C.YEL);
  hazard(g, -0.2, 0.15, 0.97, 2.8);
  plate(g, -0.2, 0.9, 0.71, 0.5, 0.14);
  return g.build();
}
const gasGlow = () => { const g = new GeoBuilder(); g.box(-1.0, 1.05, 0.72, 0.06, 0.06, 0.01, C.OK); beacon(g, 0.95, 2.5, -0.35); return g.build(); };

/** Ветрогенератор: коническая белая башня, гондола, дверь и трансформатор у основания (ротор — свой, прежний). */
function wind2() {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.95, 0.25, C.CONC, 16, 'y');
  g.cone(0, 0.25, 0, 0.5, 9.75, C.WHITE, 16, 0, 0.26);
  for (const y of [3.3, 6.6]) g.cyl(0, y, 0, 0.5 - y * 0.025, 0.04, C.STEEL_L, 16, 'y');
  g.box(0, 0.25, 0.47, 0.3, 0.6, 0.04, C.STEEL_D); g.box(0, 0.85, 0.5, 0.42, 0.05, 0.12, C.STEEL); for (let i = 0; i < 3; i++) g.box(0, 0.25 + i * 0.08, 0.6 + i * 0.08, 0.4, 0.04, 0.1, C.STEEL);  // дверь и ступени
  g.box(0.75, 0, -0.55, 0.45, 0.7, 0.4, C.GREEN_D); plate(g, 0.75, 0.35, -0.34, 0.2, 0.12, C.HAZ);
  // гондола
  g.box(0, 9.95, -0.1, 0.8, 0.8, 1.9, C.WHITE, { taper: 0.92 }); g.box(0, 10.75, -0.1, 0.6, 0.05, 1.6, C.CREAM);
  g.box(0, 10.8, -0.8, 0.04, 0.3, 0.04, C.STEEL); g.box(0.15, 10.95, -0.8, 0.3, 0.04, 0.04, C.STEEL);   // анемометр
  beacon(g, 0, 10.8, -0.3);
  return g.build();
}

/** Солнечная ферма: четыре ряда наклонных панелей на трекерах, кабельные короба, инверторная. */
function solar2() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 3.96, 0.08, 3.96, 0x8a7a5a);
  for (let r = 0; r < 4; r++) {
    const z = -1.45 + r * 0.95;
    for (const x of [-1.4, 0, 1.4]) { g.box(x, 0.08, z, 0.08, 0.8, 0.08, C.STEEL); }
    g.box(0, 0.84, z, 3.8, 0.06, 0.06, C.STEEL_L);
    for (let i = 0; i < 6; i++) { g.box(-1.6 + i * 0.64, 0.87, z, 0.6, 0.03, 0.7, C.STEEL_L, { rotX: 0.4 }); g.box(-1.6 + i * 0.64, 0.87 + 0.03 * Math.cos(0.4), z + 0.03 * Math.sin(0.4), 0.56, 0.015, 0.64, i % 2 ? C.BLUE_D : 0x24304a, { rotX: 0.4 }); }
  }
  g.box(1.7, 0.08, 1.75, 0.5, 0.6, 0.4, C.CREAM); plate(g, 1.7, 0.4, 1.96, 0.3, 0.12);
  g.box(0, 0.08, 1.9, 3.4, 0.08, 0.1, C.STEEL_D);
  return g.build();
}

export const ENERGY: Record<string, Partial<BDef>> = {
  steam_gen: { model: steamGen, glow: steamGenGlow, height: 2.2, smoke: [[-0.6, 2.5, -0.6]], spin: { geo: governor, at: [1.05, 0.95, 0], axis: 'x', speed: 18 } },
  windmill: { model: windmill, spin: { geo: windRotor, at: [0, 6.6, 0.62], axis: 'z', speed: 2 } },
  battery: { model: battery, glow: batteryGlow },
  pole: { model: pole }, pole_hv: { model: poleHv },
  solar: { model: solarModel },
  diesel_gen: { model: dieselGen, glow: dieselGlow, height: 1.8, smoke: [[0.6, 2.2, -0.6], [0.3, 2.2, -0.6]], spin: undefined },
  gas_turbine: { model: gasTurbine, glow: gasGlow },
  wind2: { model: wind2 },
  solar2: { model: solar2 },
};
void ringBolts;
