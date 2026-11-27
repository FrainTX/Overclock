// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Производство III: типография, сепаратор, прокатный стан, ферментёр, фармацевтика, лазерная резка,
// центрифуга, чистая комната, столярка. Всё стоит на площадке, детали соединены.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, strip, conveyor, pad, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, elbow, handwheel, gauge, motor, gearbox, cabinet, louver, chute, plate, beacon, column } from './kit';

/** Типография: станина, красочный аппарат с валиками, печатный цилиндр (маховик слева крутится), стопа листов, приёмка. */
function printing() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12, C.STONE_D);
  for (const s of [-1, 1]) g.box(s * 0.45, 0.12, 0.05, 0.12, 1.2, 1.1, C.GREEN_D, { taper: 0.92 });       // боковины
  for (let i = 0; i < 4; i++) g.cyl(0, 0.6 + i * 0.16, -0.3 + (i % 2) * 0.08, 0.06, 0.8, i % 2 ? C.DARK : C.CHROME, 10, 'x');   // красочные валики
  g.cyl(0, 0.75, 0.2, 0.22, 0.85, C.STEEL_L, 16, 'x');                                                     // печатный цилиндр
  g.box(0, 1.32, 0.05, 1.0, 0.06, 1.15, C.GREEN);
  g.box(0, 1.38, -0.35, 0.7, 0.08, 0.3, 0x3f5aa8);                                                         // красочный ящик
  g.box(0, 0.12, 0.75, 0.7, 0.35, 0.5, C.WOOD_D); for (let i = 0; i < 6; i++) g.box(0, 0.47 + i * 0.012, 0.75, 0.55, 0.01, 0.4, i % 2 ? C.CREAM : 0xd6d0c0);   // приёмка
  g.box(0.75, 0.12, -0.5, 0.4, 0.5, 0.5, C.WOOD); for (let i = 0; i < 8; i++) g.box(0.75, 0.62 + i * 0.012, -0.5, 0.36, 0.01, 0.44, 0xd6d0c0);   // стопа бумаги
  // привод: вал к маховику слева, подшипник
  g.box(-0.6, 0.12, 0.1, 0.12, 0.98, 0.14, C.STEEL_D); g.cyl(-0.65, 1.1, 0.1, 0.05, 0.3, C.CHROME, 8, 'x');
  g.cyl(-0.65, 0.12, -0.65, 0.14, 0.5, C.COPPER, 12, 'y'); ringBolts(g, -0.65, 0.62, -0.65, 0.12, 6);
  chute(g, 0.5, 1.15);
  return g.build();
}

/** Сепаратор: опорная рама, конический корпус с крышкой, ротор (крутится), подводящие и отводящие трубы, площадка. */
function separator() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.16);
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.55], [0.75, 0.55]]) column(g, x, z, 0.16, 1.2, C.STEEL_D);
  g.box(0, 1.36, -0.1, 1.7, 0.1, 1.5, C.STEEL_D);
  g.cone(0, 1.46, -0.1, 0.45, -0.7, C.STEEL_L, 16, 0, 0.18);                                              // нижний конус (вниз)
  g.cyl(0, 1.46, -0.1, 0.62, 0.7, C.STEEL_L, 18, 'y'); ringBolts(g, 0, 2.16, -0.1, 0.58, 12);
  g.cone(0, 2.16, -0.1, 0.62, 0.32, C.STEEL, 18, 0, 0.16);
  motor(g, 0, 2.62, -0.1, 0.14, 0.3, 'z', C.BLUE_D);
  for (const a of [0.6, 2.4, 4.2]) pipe(g, [Math.cos(a) * 0.62, 1.8, -0.1 + Math.sin(a) * 0.62], [Math.cos(a) * 1.05, 1.8, -0.1 + Math.sin(a) * 1.05], 0.06, C.STEEL);
  pipe(g, [0, 0.76, -0.1], [0, 0.4, -0.1], 0.07, C.STEEL); elbow(g, 0, 0.36, -0.1, 0.07, C.STEEL); pipe(g, [0, 0.36, -0.1], [0, 0.36, 1.2], 0.07, C.STEEL);
  catwalk(g, 0, 1.36, 1.0, 1.7, 0.6); railing(g, -0.85, 1.28, 0.85, 1.28, 1.36); ladder(g, 1.0, 1.0, 0.16, 1.2, Math.PI / 2);
  cabinet(g, -1.15, 1.15, 0.4, 1.0, 0.24, 0);
  chute(g, 0, 1.65);
  return g.build();
}

/** Прокатный стан: рольганг, две клети с валками (верхний вал крутится), привод через редуктор, индукционный подогреватель. */
function rollingMill() {
  const g = new GeoBuilder();
  pad(g, 3.96, 1.96, 0.14);
  conveyor(g, [-1.9, 0.7, 0], [1.9, 0.7, 0], 0.5);                                                         // рольганг
  for (let i = 0; i < 14; i++) g.cyl(-1.8 + i * 0.28, 0.72, 0, 0.05, 0.5, C.CHROME, 8, 'z');
  for (let i = 0; i < 6; i++) g.box(-1.7 + i * 0.68, 0.14, 0, 0.1, 0.56, 0.5, C.STEEL_D);
  for (const x of [-0.3, 0.6]) {                                                                           // клети
    for (const s of [-1, 1]) g.box(x, 0.14, s * 0.42, 0.42, 1.55, 0.16, C.STEEL, { taper: 0.92 });
    g.box(x, 1.69, 0, 0.5, 0.18, 1.0, C.STEEL_D); bolts(g, x - 0.18, 1.78, 0.51, x + 0.18, 1.78, 0.51, 3);
    g.cyl(x, 0.85, 0, 0.18, 0.7, C.CHROME, 14, 'z');                                                         // нижний валок
  }
  gearbox(g, -0.3, 0.14, -0.85, 0.5, 0.6, 0.3, C.GREEN_D); motor(g, -0.9, 0.5, -0.85, 0.2, 0.5, 'x', C.GREEN);
  g.box(-1.3, 0.76, 0, 0.5, 0.5, 0.62, C.STEEL_D); g.box(-1.3, 0.86, 0.315, 0.3, 0.2, 0.01, C.DARK);       // индуктор
  cabinet(g, 1.6, -0.75, 0.4, 1.1, 0.24, 0);
  hazard(g, 0, 0.15, 0.97, 3.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
const rollingGlow = () => { const g = new GeoBuilder(); g.box(-1.3, 0.87, 0.32, 0.26, 0.16, 0.01, C.FIRE); g.box(-0.9, 0.73, 0, 0.5, 0.03, 0.2, 0xff7a20); return g.build(); };
const upperRoll = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.18, 0.7, C.CHROME, 14, 'z'); g.cyl(0, 0, 0, 0.06, 0.9, C.STEEL_D, 8, 'z'); return g.build(); };

/** Ферментёр: два вертикальных биореактора в рубашке, мешалки, датчики, площадка, трубы подачи. */
function fermenter() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.14, C.WHITE);
  for (const x of [-0.7, 0.7]) {
    for (const s of [-1, 1]) for (const t of [-1, 1]) g.box(x + s * 0.4, 0.14, -0.1 + t * 0.4, 0.06, 0.5, 0.06, C.STEEL_L);
    g.cone(x, 0.64, -0.1, 0.55, -0.2, C.STEEL_L, 16, 0, 0.18);
    g.cyl(x, 0.64, -0.1, 0.56, 1.7, C.CHROME, 18, 'y'); for (const y of [1.0, 1.6, 2.2]) g.cyl(x, y, -0.1, 0.58, 0.05, C.STEEL, 18, 'y');
    g.cone(x, 2.34, -0.1, 0.56, 0.26, C.STEEL_L, 18, 0, 0.14); motor(g, x, 2.72, -0.1, 0.1, 0.24, 'z', C.TEAL);
    g.box(x, 1.4, 0.47, 0.1, 0.36, 0.02, C.GLASS); gauge(g, x + 0.3, 1.5, 0.42, 0.06);
  }
  catwalk(g, 0, 1.95, -0.85, 2.8, 0.4); railing(g, -1.4, -1.0, 1.4, -1.0, 1.95); ladder(g, 1.35, -0.85, 0.14, 1.85, Math.PI / 2);
  pipe(g, [-0.7, 0.5, 0.5], [0.7, 0.5, 0.5], 0.04, C.STEEL_L); pipe(g, [-0.14, 2.1, -0.1], [0.14, 2.1, -0.1], 0.05, C.STEEL_L);
  chute(g, 0, 1.15);
  return g.build();
}

/** Фармацевтика: чистый модуль с окнами, реактор, таблеточный пресс, блистер-линия, вентиляция. */
function pharma() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12, C.WHITE);
  g.box(0, 0.12, -0.35, 1.8, 1.6, 1.1, C.WHITE); g.box(0, 1.72, -0.35, 1.86, 0.06, 1.16, C.STEEL_L);
  for (const x of [-0.5, 0.3]) g.box(x, 0.85, 0.205, 0.5, 0.5, 0.02, C.GLASS);
  g.box(0.75, 0.12, 0.21, 0.36, 1.2, 0.02, C.STEEL_L);                                                     // дверь шлюза
  louver(g, -0.5, 1.8, -0.35, 0.6, 0.18); g.box(0.4, 1.78, -0.35, 0.4, 0.3, 0.4, C.STEEL_L);
  g.box(-0.3, 0.12, 0.6, 1.2, 0.7, 0.4, C.STEEL_L); conveyor(g, [-0.9, 0.84, 0.6], [0.3, 0.84, 0.6], 0.26);   // блистер-линия
  for (let i = 0; i < 4; i++) g.box(-0.7 + i * 0.25, 0.88, 0.6, 0.14, 0.02, 0.1, 0xe8a0c0);
  g.cyl(0.6, 0.12, 0.55, 0.18, 0.8, C.CHROME, 14, 'y'); g.cone(0.6, 0.92, 0.55, 0.18, 0.12, C.STEEL_L, 14, 0, 0.05);
  chute(g, 0.5, 1.15);
  return g.build();
}
const pharmaGlow = () => { const g = new GeoBuilder(); for (const x of [-0.5, 0.3]) g.box(x, 0.86, 0.21, 0.46, 0.46, 0.005, 0xd8f0ff); return g.build(); };

/** Лазерная резка: станина со столом и листом, портал, кожух с окном, лазерный источник, вытяжка (головка крутится/ездит). */
function laserCutter() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.12);
  g.box(0, 0.12, 0, 2.4, 0.75, 1.3, C.STEEL_D); g.box(0, 0.87, 0, 2.3, 0.04, 1.2, C.DARK);
  for (let i = 0; i < 18; i++) g.box(-1.1 + i * 0.13, 0.91, 0, 0.02, 0.06, 1.15, C.STEEL);                // ламели
  g.box(0.1, 0.97, 0, 1.6, 0.02, 1.0, C.STEEL_L);                                                           // лист
  for (const s of [-1, 1]) g.box(s * 1.15, 0.91, 0, 0.1, 0.5, 1.25, C.YEL);
  g.box(0, 1.41, 0, 2.4, 0.06, 0.16, C.YEL);                                                                // портал
  g.box(-1.35, 0.12, -0.75, 0.35, 0.9, 0.4, C.CREAM); g.box(-1.35, 1.02, -0.75, 0.4, 0.04, 0.44, C.GREEN_D);   // источник
  pipe(g, [-1.15, 0.9, -0.75], [-1.15, 1.4, -0.75], 0.04, C.DARK, false);
  g.box(1.3, 0.12, -0.75, 0.35, 1.3, 0.35, C.STEEL); g.cyl(1.3, 1.42, -0.75, 0.12, 0.5, C.STEEL_L, 10, 'y');   // вытяжка
  g.box(0, 0.12, 0.66, 2.4, 0.06, 0.02, C.HAZ);
  cabinet(g, -1.25, 0.75, 0.3, 1.0, 0.2, 0);
  chute(g, 0, 1.15);
  return g.build();
}
const laserGlow = () => { const g = new GeoBuilder(); g.box(-1.3, 1.0, -0.54, 0.05, 0.05, 0.01, C.OK); return g.build(); };
const laserHead = () => { const g = new GeoBuilder(); g.box(0, -0.25, 0, 0.18, 0.3, 0.18, C.STEEL_L); g.cyl(0, -0.4, 0, 0.04, 0.15, C.DARK, 8, 'y'); g.box(0, 0.0, 0, 0.26, 0.08, 0.26, C.YEL); return g.build(); };

/** Центрифуга: каскад вертикальных центрифуг в обвязке, коллекторы, площадка, щит управления. */
function centrifuge() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.16, C.WHITE);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const x = -0.8 + i * 0.8, z = -0.8 + j * 0.7;
    if (i === 2 && j === 2) continue;
    g.cyl(x, 0.16, z, 0.16, 2.3, C.CHROME, 12, 'y'); g.cyl(x, 2.46, z, 0.18, 0.08, C.STEEL, 12, 'y'); g.cyl(x, 0.16, z, 0.2, 0.12, C.STEEL_D, 12, 'y');
  }
  for (const z of [-0.8, -0.1, 0.6]) pipe(g, [-1.0, 2.62, z], [1.0, 2.62, z], 0.04, C.STEEL_L, false);
  for (const x of [-0.8, 0, 0.8]) pipe(g, [x, 2.62, -1.0], [x, 2.62, 0.8], 0.03, C.YEL, false);
  cabinet(g, 0.85, 0.75, 0.5, 1.4, 0.3, 0);
  plate(g, 0.85, 1.7, 0.92, 0.4, 0.14, C.HAZ);
  chute(g, 0, 1.65);
  return g.build();
}
const centrifugeGlow = () => { const g = new GeoBuilder(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if (i === 2 && j === 2) continue; g.cyl(-0.8 + i * 0.8, 1.3, -0.8 + j * 0.7, 0.165, 0.04, 0x7fe8ff, 12, 'y'); } return g.build(); };

/** Чистая комната: модуль с панелями, шлюз, фильтры на крыше, окна, кондиционеры, табло. */
function cleanroom() {
  const g = new GeoBuilder();
  pad(g, 3.96, 3.96, 0.14);
  g.box(0, 0.14, -0.1, 3.7, 2.8, 3.4, C.WHITE); g.box(0, 2.94, -0.1, 3.8, 0.1, 3.5, C.STEEL_L);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(-1.55 + i * 0.62, 0.2, -0.1 + s * 1.705, 0.02, 2.7, 0.01, C.STEEL_L);   // швы панелей
  for (const x of [-1.2, 0.0, 1.2]) g.box(x, 1.3, 1.605, 0.8, 0.9, 0.02, C.GLASS);
  g.box(1.45, 0.14, 1.75, 0.8, 2.1, 0.5, C.STEEL_L); g.box(1.45, 0.2, 2.0, 0.6, 1.9, 0.02, C.GLASS);       // шлюз
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.box(-1.3 + i * 0.85, 3.04, -1.1 + j * 1.0, 0.6, 0.18, 0.6, C.STEEL);   // FFU-фильтры
  for (const x of [-1.3, 0.0]) { g.box(x, 0.14, -1.92, 0.9, 0.8, 0.3, C.CREAM); louver(g, x, 0.25, -2.08, 0.7, 0.5); }   // кондиционеры сзади
  plate(g, -0.4, 2.4, 1.61, 1.0, 0.22, C.BLUE_D);
  chute(g, -0.5, 2.15);
  return g.build();
}
const cleanGlow = () => { const g = new GeoBuilder(); for (const x of [-1.2, 0.0, 1.2]) g.box(x, 1.31, 1.6, 0.76, 0.86, 0.005, 0xe8f4ff); g.box(-0.4, 2.41, 1.62, 0.96, 0.18, 0.005, 0x7fd8ff); return g.build(); };

/** Столярная мастерская: верстак, циркулярка, рейсмус, стеллаж с брусом, паровой привод (шкив справа крутится). */
function carpentry() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.12, C.WOOD_D);
  for (let i = 0; i < 9; i++) g.box(-1.3 + i * 0.33, 0.12, 0, 0.32, 0.02, 1.9, i % 2 ? C.PLANK : C.WOOD);
  // верстак
  for (const x of [-1.2, -0.2]) for (const z of [-0.2, 0.3]) g.box(x, 0.14, z, 0.08, 0.72, 0.08, C.TIMBER);
  g.box(-0.7, 0.86, 0.05, 1.15, 0.08, 0.65, C.PLANK); g.box(-1.1, 0.94, 0.25, 0.2, 0.12, 0.12, C.STEEL_D);
  for (let i = 0; i < 3; i++) g.box(-0.6 + i * 0.15, 0.95, 0.05, 0.1, 0.02, 0.5, C.WOOD);
  // циркулярка
  g.box(0.5, 0.14, 0.2, 0.7, 0.72, 0.7, C.GREEN_D); g.box(0.5, 0.86, 0.2, 0.8, 0.05, 0.8, C.STEEL_L);
  g.cyl(0.5, 0.95, 0.2, 0.2, 0.02, C.CHROME, 16, 'x'); g.box(0.5, 1.05, 0.2, 0.06, 0.12, 0.3, C.STEEL_D);
  // стеллаж с брусом сзади
  for (const x of [-1.2, -0.2, 0.8]) g.box(x, 0.14, -0.75, 0.08, 1.4, 0.08, C.STEEL_D);
  for (const y of [0.6, 1.1]) { g.box(-0.2, y, -0.75, 2.1, 0.04, 0.3, C.STEEL); for (let i = 0; i < 4; i++) g.box(-0.2, y + 0.06 + (i % 2) * 0.08, -0.85 + i * 0.07, 2.0, 0.07, 0.06, C.WOOD); }
  // паровой привод и опора шкива
  g.cyl(1.1, 0.14, 0.55, 0.15, 0.6, C.COPPER, 12, 'y'); ringBolts(g, 1.1, 0.74, 0.55, 0.13, 6);
  g.box(1.1, 0.14, -0.4, 0.14, 1.0, 0.14, C.STEEL_D); g.cyl(1.0, 1.24, -0.4, 0.04, 0.2, C.CHROME, 8, 'x');
  chute(g, 0, 1.15);
  return g.build();
}

export const PROD3: Record<string, Partial<BDef>> = {
  printing: { model: printing },
  separator: { model: separator },
  rolling_mill: { model: rollingMill, glow: rollingGlow, spin: { geo: upperRoll, at: [0.6, 1.25, 0], axis: 'z', speed: 6 } },
  fermenter: { model: fermenter },
  pharma: { model: pharma, glow: pharmaGlow },
  laser_cutter: { model: laserCutter, glow: laserGlow, spin: undefined, anims: [{ geo: laserHead, at: [-0.6, 1.42, 0], axis: 'y', speed: 0, move: [1.6, 0, 0], moveSpeed: 0.9 }] },
  centrifuge: { model: centrifuge, glow: centrifugeGlow },
  cleanroom: { model: cleanroom, glow: cleanGlow },
  carpentry: { model: carpentry },
};
void beam; void strip; void hazard; void handwheel; void beacon;
