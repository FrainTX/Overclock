// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Жидкости и химия: трубопровод, цистерна, насосы, нефтекачалка, НПЗ, химзавод, скруббер, электролизёр, буровая.
import type { BDef } from '../buildings';
import { C, GeoBuilder, lattice, pad, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, elbow, handwheel, gauge, motor, gearbox, louver, cabinet, chute, plate, beacon, stack } from './kit';

function fpipe() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.32, 0.05, 0.32, C.CONC);
  g.box(0, 0.05, 0, 0.09, 0.38, 0.09, C.STEEL_D); g.box(0, 0.38, 0, 0.32, 0.05, 0.1, C.STEEL_D);
  g.cyl(0, 0.42, 0, 0.19, 0.28, C.STEEL, 12, 'y'); ringBolts(g, 0, 0.7, 0, 0.17, 6);
  g.cyl(0, 0.4, 0, 0.22, 0.04, C.STEEL_D, 12, 'y'); g.cyl(0, 0.7, 0, 0.22, 0.04, C.STEEL_D, 12, 'y');
  handwheel(g, 0, 0.82, 0, 0.09, C.BLUE, 'z');
  return g.build();
}

/** Цистерна: вертикальный бак на опорах, швы, кольца жёсткости, лестница, площадка, уровнемер, люк. */
function tank() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.box(x, 0.16, z, 0.12, 0.4, 0.12, C.STEEL_D);
  g.cyl(0, 0.5, 0, 0.88, 2.2, C.STEEL_L, 18, 'y');
  for (const y of [0.55, 1.2, 1.9, 2.6]) g.cyl(0, y, 0, 0.9, 0.05, C.STEEL, 18, 'y');
  g.cone(0, 2.7, 0, 0.9, 0.24, C.STEEL, 18, 0, 0.3); g.cyl(0, 2.94, 0, 0.26, 0.1, C.STEEL_D, 12, 'y'); ringBolts(g, 0, 3.04, 0, 0.22, 8);
  ladder(g, 0.93, 0.25, 0.16, 2.95, Math.PI / 2);
  for (const z of [0.05, 0.45]) g.box(0.93, 2.6, z, 0.04, 0.55, 0.04, C.HAZ); g.box(0.93, 3.12, 0.25, 0.04, 0.04, 0.44, C.HAZ);   // поручни у лестницы
  g.box(-0.9, 0.7, 0.3, 0.04, 1.8, 0.06, C.STEEL_D); g.box(-0.92, 0.8, 0.3, 0.02, 1.6, 0.03, C.GLASS);   // уровнемер
  g.cyl(0, 0.8, 0.86, 0.2, 0.06, C.STEEL_D, 12, 'z');                  // люк
  pipe(g, [0, 0.3, 0.75], [0, 0.3, 1.0], 0.07, C.STEEL); handwheel(g, 0.15, 0.45, 0.95, 0.07, C.BLUE, 'x');
  plate(g, 0, 1.6, 0.9, 0.5, 0.16, C.HAZ);
  return g.build();
}

/** Водяной насос: улитка, электромотор, всасывающая труба к воде, напорная с задвижкой. */
function waterPump() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  g.box(0, 0.16, 0, 1.6, 0.16, 0.9, C.STEEL_D);
  g.cyl(0.2, 0.75, 0, 0.42, 0.34, C.BLUE, 16, 'z');                  // улитка
  g.box(0.2, 0.32, 0, 0.5, 0.25, 0.4, C.BLUE);
  motor(g, -0.5, 0.75, 0, 0.26, 0.6, 'x', C.GREEN);
  g.box(-0.15, 0.62, 0, 0.18, 0.26, 0.3, C.STEEL, {});                                               // муфта
  pipe(g, [0.62, 0.75, 0], [0.62, 0.75, -0.95], 0.13, C.STEEL); elbow(g, 0.62, 0.75, -0.98, 0.13, C.STEEL);
  pipe(g, [0.2, 1.17, 0], [0.2, 1.55, 0], 0.11, C.STEEL); elbow(g, 0.2, 1.58, 0, 0.11, C.STEEL); pipe(g, [0.2, 1.58, 0], [0.2, 1.58, 0.95], 0.11, C.STEEL);
  handwheel(g, 0.2, 1.75, 0.55, 0.1, C.RED, 'z'); gauge(g, 0.45, 1.3, 0.2, 0.07);
  cabinet(g, -0.7, 0.7, 0.4, 0.8, 0.2, 0);
  hazard(g, 0, 0.17, 0.97, 1.9);
  return g.build();
}

/** Нефтекачалка: рама, стойка-«самсон», редуктор с кривошипами и противовесами, мотор, устьевая арматура (балансир — прежний). */
function oilRig() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.18, C.CONC_D);
  g.box(0, 0.18, 0, 1.9, 0.16, 0.5, C.STEEL_D); bolts(g, -0.85, 0.3, 0.26, 0.85, 0.3, 0.26, 6);
  for (const s of [-1, 1]) g.box(0.1, 0.34, s * 0.22, 0.14, 2.4, 0.12, C.YEL, { rotZ: s * 0.0, rotX: -s * 0.08 });     // стойка
  g.box(0.1, 2.6, 0, 0.3, 0.12, 0.5, C.STEEL_D);
  gearbox(g, 0.75, 0.34, 0, 0.5, 0.5, 0.42, C.YEL);
  for (const s of [-1, 1]) { g.box(0.75, 0.6, s * 0.28, 0.12, 0.6, 0.04, C.STEEL, { rotZ: 0.5 }); g.box(0.95, 0.3, s * 0.3, 0.46, 0.34, 0.06, C.DARK, { rotZ: 0.5 }); }   // кривошипы и противовесы
  motor(g, 0.75, 0.55, -0.62, 0.16, 0.36, 'z', C.GREEN);
  g.box(0.75, 0.55, -0.4, 0.06, 0.06, 0.3, C.RUBBER);
  // устье: обсадная колонна, тройник, задвижки, сальник
  g.cyl(-1.1, 0.18, 0, 0.16, 0.5, C.STEEL, 10, 'y'); ringBolts(g, -1.1, 0.5, 0, 0.14, 6);
  pipe(g, [-1.1, 0.5, 0], [-1.1, 0.5, 0.6], 0.07, C.STEEL); handwheel(g, -1.1, 0.68, 0.35, 0.07, C.RED, 'z');
  g.cyl(-1.1, 0.68, 0, 0.05, 0.9, C.CHROME, 8, 'y');                                                     // полированный шток
  hazard(g, 0, 0.19, 0.97, 1.9);
  return g.build();
}

/** НПЗ: ректификационная колонна с тарелками и площадками, печь, теплообменники, факел, трубная эстакада. */
function refinery() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.16);
  // колонна
  g.cyl(-0.6, 0.16, -0.6, 0.48, 4.3, C.STEEL_L, 16, 'y');
  for (let i = 0; i < 6; i++) g.cyl(-0.6, 0.6 + i * 0.7, -0.6, 0.5, 0.04, C.STEEL, 16, 'y');
  for (const y of [1.6, 3.0]) { g.cyl(-0.6, y, -0.6, 0.72, 0.05, C.STEEL_D, 16, 'y'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(-0.6 + Math.cos(a) * 0.7, y + 0.05, -0.6 + Math.sin(a) * 0.7, 0.03, 0.5, 0.03, C.HAZ); } }
  g.cone(-0.6, 4.46, -0.6, 0.48, 0.3, C.STEEL, 16, 0, 0.1);
  ladder(g, -0.05, -0.6, 0.16, 4.2, Math.PI / 2);
  // трубчатая печь
  g.box(0.75, 0.16, -0.7, 0.9, 1.4, 0.9, C.BRICK); g.box(0.75, 1.56, -0.7, 0.95, 0.06, 0.95, C.STEEL_D);
  stack(g, 0.75, -0.7, 1.62, 0.9, 0.14, C.STEEL, true);
  g.box(0.75, 0.3, -0.24, 0.5, 0.3, 0.02, C.DARK);
  // теплообменники (горизонтальные цилиндры на сёдлах)
  for (const z of [0.35, 0.85]) { g.cyl(-0.2, 0.75, z, 0.24, 1.6, C.STEEL, 12, 'x'); for (const x of [-0.8, 0.4]) g.box(x, 0.16, z, 0.12, 0.4, 0.4, C.STEEL_D); }
  // факел
  g.cyl(1.0, 0.16, -1.0, 0.08, 5.0, C.STEEL_D, 8, 'y'); for (let y = 1; y < 5; y += 1) g.box(1.0, y, -1.0, 0.4, 0.03, 0.03, C.STEEL_D, { rotY: y });
  // эстакада трубопроводов
  for (const x of [-1.2, 0.0, 1.2]) g.box(x, 0.16, 1.25, 0.08, 1.5, 0.08, C.STEEL_D);
  g.box(0, 1.62, 1.25, 2.6, 0.06, 0.3, C.STEEL_D);
  for (const [z, col] of [[1.15, C.STEEL], [1.35, C.YEL]] as [number, number][]) pipe(g, [-1.3, 1.75, z], [1.3, 1.75, z], 0.06, col, false);
  pipe(g, [-0.6, 2.4, -0.12], [-0.6, 2.4, 1.15], 0.06, C.STEEL); elbow(g, -0.6, 2.4, 1.15, 0.06, C.STEEL); pipe(g, [-0.6, 1.8, 1.15], [-0.6, 2.38, 1.15], 0.06, C.STEEL, false);
  cabinet(g, 1.15, 0.5, 0.46, 1.0, 0.26, -Math.PI / 2);
  hazard(g, 0, 0.17, 1.47, 2.9);
  chute(g, 0, 1.65);
  return g.build();
}
const refineryGlow = () => { const g = new GeoBuilder(); g.cyl(1.0, 5.18, -1.0, 0.12, 0.28, 0xff8a3a, 8, 'y'); g.box(0.75, 0.33, -0.235, 0.44, 0.24, 0.01, C.FIRE); beacon(g, -0.6, 4.56, -0.6); return g.build(); };

/** Химзавод: два реактора с мешалками, змеевик, кислотостойкие баки, вытяжка, шкаф КИП. */
function chem() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  g.box(0, 0.16, 0, 1.9, 0.04, 1.9, 0x9aa8a0);                                                         // кислотостойкий пол
  for (const x of [-0.45, 0.45]) {
    g.cyl(x, 0.5, 0.1, 0.36, 1.1, C.WHITE, 16, 'y'); g.cone(x, 1.6, 0.1, 0.36, 0.2, C.STEEL, 16, 0, 0.12); g.cone(x, 0.5, 0.1, 0.36, -0.2, C.STEEL, 16);
    for (const y of [0.75, 1.3]) g.cyl(x, y, 0.1, 0.38, 0.04, C.TEAL, 16, 'y');
    for (const s of [-1, 1]) g.box(x + s * 0.3, 0.2, 0.1, 0.06, 0.4, 0.06, C.STEEL_D);
    motor(g, x, 1.95, 0.1, 0.1, 0.24, 'z', C.TEAL); g.cyl(x, 1.8, 0.1, 0.03, 0.18, C.CHROME, 6, 'y');
    g.box(x, 1.0, 0.47, 0.06, 0.4, 0.02, C.GLASS);                                                        // смотровое окно
  }
  catwalk(g, 0, 1.65, -0.55, 1.8, 0.5); railing(g, -0.9, -0.3, 0.9, -0.3, 1.65); ladder(g, 0.95, -0.55, 0.16, 1.5, Math.PI / 2);
  for (const x of [-0.6, 0.6]) { g.cyl(x, 0.2, -0.75, 0.18, 0.9, 0x5a8a6a, 12, 'y'); g.cyl(x, 1.1, -0.75, 0.2, 0.04, C.STEEL_D, 12, 'y'); }
  pipe(g, [-0.45, 1.3, 0.47], [0.45, 1.3, 0.47], 0.04, C.STEEL); pipe(g, [-0.6, 0.6, -0.55], [-0.6, 0.6, -0.2], 0.04, C.YEL);
  g.cyl(-0.6, 1.7, -0.6, 0.14, 1.3, C.STEEL, 10, 'y'); g.cone(-0.6, 3.0, -0.6, 0.16, 0.1, C.STEEL_D, 10, 0, 0.12);   // вытяжка
  cabinet(g, 0.7, 0.75, 0.36, 0.9, 0.22, 0);
  hazard(g, 0, 0.21, 0.97, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
const chemGlow = () => { const g = new GeoBuilder(); for (const x of [-0.45, 0.45]) g.box(x, 1.05, 0.475, 0.04, 0.3, 0.01, 0x7fe8a8); g.box(0.62, 0.8, 0.87, 0.04, 0.04, 0.01, C.OK); return g.build(); };

/** Скруббер: башня-колонна с насадкой, вентилятор сверху (прежний), циклон, фильтры, насос орошения. */
function scrubber() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  g.cyl(0, 0.16, 0, 0.62, 2.4, C.STEEL_L, 16, 'y');
  for (let i = 0; i < 5; i++) g.cyl(0, 0.5 + i * 0.45, 0, 0.64, 0.04, C.STEEL, 16, 'y');
  g.cyl(0, 2.56, 0, 0.66, 0.06, C.STEEL_D, 16, 'y'); g.cyl(0, 2.62, 0, 0.6, 0.18, C.STEEL, 16, 'y');      // кожух вентилятора
  for (let i = 0; i < 6; i++) g.box(0, 2.8, 0, 1.2, 0.03, 0.03, C.STEEL_D, { rotY: (i * Math.PI) / 6 });
  g.cone(-0.7, 0.16, 0.6, 0.12, 0.6, C.STEEL, 12, 0, 0.26); g.cyl(-0.7, 0.76, 0.6, 0.26, 0.7, C.STEEL, 12, 'y');  // циклон
  pipe(g, [-0.7, 1.3, 0.6], [-0.2, 1.3, 0.6], 0.08, C.STEEL); elbow(g, -0.18, 1.3, 0.55, 0.08, C.STEEL);
  for (let i = 0; i < 3; i++) g.box(0.75, 0.2 + i * 0.4, -0.3 + i * 0.0, 0.35, 0.32, 0.8, i % 2 ? C.CREAM : 0xd8d4c8);   // фильтры
  motor(g, 0.65, 0.4, 0.7, 0.12, 0.3, 'x', C.GREEN); pipe(g, [0.5, 0.6, 0.7], [0.5, 2.0, 0.7], 0.04, C.BLUE, false);
  ladder(g, 0.66, 0, 0.16, 2.4, Math.PI / 2);
  plate(g, 0, 1.2, 0.64, 0.4, 0.14, C.HAZ);
  return g.build();
}

/** Электролизёр: ряды ванн с электродами, шины, выпрямитель, газоотводы. */
function electrolyzer() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.14);
  for (let i = 0; i < 4; i++) {
    const x = -1.05 + i * 0.6;
    g.box(x, 0.14, -0.15, 0.5, 0.75, 1.1, 0x5a6a62); g.box(x, 0.89, -0.15, 0.54, 0.05, 1.14, C.STEEL_D);
    for (let k = 0; k < 4; k++) g.box(x, 0.94, -0.55 + k * 0.27, 0.36, 0.22, 0.03, C.STEEL_L);   // электроды
    g.cyl(x, 1.16, -0.15, 0.05, 0.6, C.STEEL_L, 8, 'y'); g.cyl(x, 1.76, -0.15, 0.07, 0.05, C.STEEL, 8, 'y');
  }
  g.box(0, 1.2, 0.45, 2.6, 0.06, 0.08, C.COPPER); g.box(0, 1.2, -0.75, 2.6, 0.06, 0.08, C.COPPER);
  pipe(g, [-1.3, 1.8, -0.15], [1.3, 1.8, -0.15], 0.06, C.STEEL_L, false);
  g.box(1.2, 0.14, 0.65, 0.5, 1.0, 0.5, C.GREEN); for (let i = 0; i < 5; i++) g.box(1.46, 0.2 + i * 0.17, 0.65, 0.02, 0.08, 0.4, C.GREEN_D);
  for (const x of [1.05, 1.35]) { g.cyl(x, 1.14, 0.65, 0.05, 0.25, C.INS, 8, 'y'); g.cyl(x, 1.2, 0.65, 0.07, 0.03, C.INS, 8, 'y'); }
  hazard(g, 0, 0.15, 0.97, 2.9);
  chute(g, 0, 1.15);
  return g.build();
}
const elGlow = () => { const g = new GeoBuilder(); g.box(1.2, 0.9, 0.91, 0.06, 0.06, 0.01, C.OK); for (let i = 0; i < 4; i++) g.box(-1.05 + i * 0.6, 0.88, -0.15, 0.46, 0.02, 1.06, 0x9fe8ff); return g.build(); };

/** Насосная станция: два агрегата, коллектор, щит, павильон-навес. */
function waterPump2() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.16);
  for (const z of [-0.6, 0.5]) {
    g.box(0, 0.16, z, 2.2, 0.14, 0.7, C.STEEL_D);
    g.cyl(0.5, 0.7, z, 0.36, 0.32, C.BLUE, 16, 'z'); motor(g, -0.4, 0.7, z, 0.24, 0.6, 'x', C.GREEN);
    pipe(g, [0.85, 0.7, z], [1.4, 0.7, z], 0.12, C.STEEL); pipe(g, [0.5, 1.06, z], [0.5, 1.5, z], 0.1, C.STEEL);
  }
  pipe(g, [0.5, 1.55, -0.95], [0.5, 1.55, 1.3], 0.13, C.STEEL); handwheel(g, 0.5, 1.8, 0.9, 0.12, C.RED, 'z');
  for (const [x, z] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) g.box(x, 0.16, z, 0.1, 2.1, 0.1, C.STEEL);
  g.box(0, 2.26, 0, 3.0, 0.1, 3.0, C.STEEL_L, { taper: 0.95 });
  cabinet(g, -1.0, 1.1, 0.6, 1.1, 0.26, 0);
  hazard(g, 0, 0.17, 1.47, 2.9);
  return g.build();
}

/** Нефтяная буровая: вышка-мачта с талевой системой, лебёдка, мостки, насос, амбар. */
function oilRig2() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.2, C.CONC_D);
  g.box(0, 0.2, 0, 2.2, 0.6, 2.2, C.STEEL_D); catwalk(g, 0, 0.85, 0, 2.2, 2.2);                        // подроторное основание
  lattice(g, 0.85, 6.85, 0.8, 0.3, 7, C.YEL, 0.07, C.STEEL_D);
  g.box(0, 6.85, 0, 0.6, 0.18, 0.6, C.STEEL);                                                           // кронблок
  g.box(0, 3.6, 0, 0.04, 3.2, 0.04, C.DARK); g.box(0, 3.4, 0, 0.3, 0.4, 0.2, C.YEL);                    // талевый блок
  railing(g, -1.1, 1.1, 1.1, 1.1, 0.85); railing(g, -1.1, -1.1, -1.1, 1.1, 0.85);
  g.box(-1.1, 0.2, -1.1, 0.7, 0.6, 0.6, C.RED); g.cyl(-1.1, 0.95, -1.1, 0.22, 0.6, C.DARK, 12, 'z');        // лебёдка
  g.box(1.05, 0.2, -1.05, 0.7, 0.55, 0.7, C.BLUE); motor(g, 1.05, 0.95, -1.05, 0.15, 0.4, 'x');           // буровой насос
  for (let i = 0; i < 4; i++) g.cyl(-0.6 + i * 0.2, 0.9, 1.3, 0.05, 1.3, C.STEEL, 8, 'x');                 // трубы на мостках
  ladder(g, 1.2, 0.3, 0.2, 0.7, Math.PI / 2);
  return g.build();
}
const oilRig2Glow = () => { const g = new GeoBuilder(); beacon(g, 0, 7.03, 0); return g.build(); };

export const FLUIDS: Record<string, Partial<BDef>> = {
  fpipe: { model: fpipe }, tank: { model: tank },
  water_pump: { model: waterPump, spin: undefined },
  oil_rig: { model: oilRig },
  refinery: { model: refinery, glow: refineryGlow },
  chem: { model: chem, glow: chemGlow },
  scrubber: { model: scrubber },
  electrolyzer: { model: electrolyzer, glow: elGlow },
  water_pump2: { model: waterPump2 },
  oil_rig2: { model: oilRig2, glow: oilRig2Glow },
};
void louver;
