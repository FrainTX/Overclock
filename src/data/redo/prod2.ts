// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Производство II: ткацкий станок, литейка, кабельный завод, линия плат, упаковщик, переработка, стекольный, бумажный.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, strip, conveyor, pad, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, elbow, handwheel, gauge, motor, gearbox, cabinet, louver, chute, plate, stack, beacon } from './kit';

/** Ткацкий станок: деревянная рама, навой с нитями основы, ремиз, бёрдо, товарный вал с тканью, паровой привод с маховиком справа. */
function loom() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12, C.STONE_D);
  for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.55]) g.box(x, 0.12, z, 0.1, 1.5, 0.1, C.TIMBER);
  for (const x of [-0.75, 0.75]) { g.box(x, 1.55, 0, 0.1, 0.1, 1.25, C.TIMBER); g.box(x, 0.45, 0, 0.08, 0.08, 1.25, C.TIMBER); }
  g.box(0, 1.6, -0.6, 1.6, 0.08, 0.08, C.TIMBER); g.box(0, 1.6, 0.55, 1.6, 0.08, 0.08, C.TIMBER);
  g.cyl(0, 0.9, -0.55, 0.14, 1.45, C.WOOD_D, 12, 'x');                                     // навой
  g.cyl(0, 0.9, -0.55, 0.16, 1.3, C.CREAM, 12, 'x');                                       // нити на навое
  for (let i = 0; i < 14; i++) strip(g, [-0.62 + i * 0.095, 1.05, -0.5], [-0.62 + i * 0.095, 0.95, 0.35], 0.012, 0.006, C.CREAM);   // основа
  g.box(0, 1.15, -0.05, 1.45, 0.05, 0.05, C.WOOD); g.box(0, 0.82, -0.05, 1.45, 0.05, 0.05, C.WOOD);   // ремизки
  for (let i = 0; i < 14; i++) g.box(-0.62 + i * 0.095, 0.86, -0.05, 0.01, 0.3, 0.01, C.STEEL_L);
  g.box(0, 0.9, 0.2, 1.45, 0.24, 0.05, C.WOOD_D);                                          // батан с бёрдом
  g.cyl(0, 0.85, 0.5, 0.12, 1.45, C.WOOD_D, 12, 'x'); g.cyl(0, 0.85, 0.5, 0.15, 1.25, 0x6a8ab8, 12, 'x');   // товарный вал с тканью
  // привод: вал вдоль X к маховику справа, ремень от парового цилиндра
  g.box(0.86, 0.12, -0.3, 0.14, 0.58, 0.14, C.STEEL_D); g.cyl(0.8, 0.7, -0.3, 0.04, 0.2, C.CHROME, 8, 'x');
  g.cyl(0.55, 0.12, -0.85, 0.15, 0.6, C.COPPER, 12, 'y'); ringBolts(g, 0.55, 0.72, -0.85, 0.13, 6); g.cyl(0.55, 0.72, -0.85, 0.05, 0.35, C.SOOT, 8, 'y');
  chute(g, 0.5, 1.15);
  return g.build();
}

/** Литейка: плавильная печь-вагранка, ковш на кране, формовочная площадка с опоками, литники, вытяжка и труба. */
function foundry() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.16, C.CONC_D);
  // вагранка — кирпичная шахта с кожухом и фурмами
  g.cyl(-0.6, 0.16, -0.4, 0.55, 2.0, C.STEEL_D, 14, 'y'); for (const y of [0.6, 1.2, 1.8]) g.cyl(-0.6, y, -0.4, 0.58, 0.06, C.STEEL, 14, 'y');
  g.cyl(-0.6, 2.16, -0.4, 0.4, 0.2, C.BRICK, 12, 'y'); g.cyl(-0.6, 2.36, -0.4, 0.22, 0.95, C.SOOT, 10, 'y'); g.cyl(-0.6, 3.3, -0.4, 0.3, 0.06, C.STEEL_D, 10, 'y');
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; pipe(g, [-0.6 + Math.cos(a) * 0.58, 0.5, -0.4 + Math.sin(a) * 0.58], [-0.6 + Math.cos(a) * 0.72, 0.5, -0.4 + Math.sin(a) * 0.72], 0.04, C.STEEL); }
  g.box(-0.6, 0.4, 0.13, 0.3, 0.14, 0.4, C.STEEL_D, { rotX: 0.3 });                         // жёлоб выпуска
  // кран-балка с ковшом
  for (const x of [-1.3, 1.3]) { g.box(x, 0.16, 0.6, 0.14, 2.5, 0.14, C.YEL); g.box(x, 0.16, 0.6, 0.28, 0.06, 0.28, C.STEEL_D); }
  g.box(0, 2.66, 0.6, 2.8, 0.18, 0.18, C.YEL); hazard(g, 0, 2.62, 0.7, 2.6);
  g.box(0.2, 2.42, 0.6, 0.3, 0.24, 0.3, C.STEEL_D); g.box(0.2, 1.7, 0.6, 0.03, 0.7, 0.03, C.DARK);
  g.cyl(0.2, 1.3, 0.6, 0.22, 0.38, C.STEEL_D, 12, 'y'); g.box(0.2, 1.62, 0.6, 0.5, 0.04, 0.04, C.STEEL);   // ковш
  // формовочная: опоки с песком, остывшие отливки
  for (let i = 0; i < 3; i++) { const x = -0.2 + i * 0.5; g.box(x, 0.16, 0.95, 0.42, 0.22, 0.42, C.STEEL_D); g.box(x, 0.38, 0.95, 0.38, 0.02, 0.38, 0x8a7a5a); g.cyl(x, 0.38, 0.95, 0.04, 0.03, C.DARK, 8, 'y'); }
  for (let i = 0; i < 3; i++) g.box(0.9, 0.16 + i * 0.07, -0.6 + i * 0.05, 0.4, 0.06, 0.2, C.STEEL, { rotY: i * 0.2 });
  // вытяжка с вентилятором
  g.box(0.6, 0.16, -0.9, 0.7, 1.0, 0.6, C.STEEL_D); louver(g, 0.6, 0.4, -0.59, 0.5, 0.5);
  cabinet(g, 1.2, -1.15, 0.36, 1.0, 0.24, Math.PI / 2);
  chute(g, 0, 1.65);
  return g.build();
}
const foundryGlow = () => { const g = new GeoBuilder(); g.box(-0.6, 0.47, 0.15, 0.22, 0.04, 0.36, C.FIRE, { rotX: 0.3 }); g.cyl(0.2, 1.62, 0.6, 0.19, 0.03, 0xffb040, 12, 'y'); for (let i = 0; i < 3; i++) g.cyl(-0.2 + i * 0.5, 0.4, 0.95, 0.03, 0.02, C.FIRE, 8, 'y'); return g.build(); };

/** Кабельный завод: волочильный стан, катушки на подставках, ванна охлаждения, экструдер изоляции, намоточный барабан (крутится). */
function cableMill() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.14);
  // отдающая катушка с медной проволокой
  for (const s of [-1, 1]) g.box(-1.15, 0.14, -0.1 + s * 0.3, 0.08, 0.7, 0.08, C.STEEL_D);
  g.cyl(-1.15, 0.75, -0.1, 0.32, 0.5, C.WOOD, 14, 'z'); g.cyl(-1.15, 0.75, -0.1, 0.24, 0.46, C.COPPER, 14, 'z');
  // волочильный стан
  g.box(-0.55, 0.14, -0.1, 0.6, 0.7, 0.6, C.GREEN); g.box(-0.55, 0.84, -0.1, 0.64, 0.05, 0.64, C.GREEN_D);
  for (let i = 0; i < 3; i++) g.cyl(-0.72 + i * 0.17, 0.95, -0.1, 0.07, 0.3, C.CHROME, 10, 'z');
  // ванна охлаждения
  g.box(0.15, 0.14, -0.1, 0.8, 0.4, 0.4, C.STEEL); g.box(0.15, 0.5, -0.1, 0.74, 0.02, 0.34, 0x3f7fbf);
  // экструдер: бункер гранул, шнек, головка
  g.box(0.6, 0.14, 0.45, 0.3, 0.6, 0.3, C.STEEL_D); g.cyl(0.6, 0.74, 0.45, 0.1, 0.35, C.STEEL_L, 10, 'x');
  g.box(0.6, 0.9, 0.45, 0.28, 0.28, 0.28, C.CREAM, { taper: 1.4 }); motor(g, 0.25, 0.74, 0.45, 0.1, 0.26, 'x', C.BLUE_D);
  // проволока по линии
  strip(g, [-1.15, 0.92, -0.1], [1.0, 0.92, -0.1], 0.015, 0.015, C.COPPER);
  // опора намоточного барабана (барабан крутится у [1.2, 1.0, -0.55])
  for (const z of [-0.85, -0.25]) g.box(1.2, 0.14, z, 0.12, 0.86, 0.12, C.STEEL_D);
  g.cyl(1.2, 1.0, -0.55, 0.05, 0.75, C.CHROME, 8, 'z');
  cabinet(g, -1.15, 0.65, 0.4, 0.9, 0.24, 0);
  hazard(g, 0, 0.15, 0.97, 2.9);
  chute(g, 0, 1.15);
  return g.build();
}
const cableDrum = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.42, 0.06, C.WOOD_D, 16, 'z'); g.cyl(0, 0, 0.44, 0.42, 0.06, C.WOOD_D, 16, 'z'); g.cyl(0, 0, 0.22, 0.3, 0.38, C.DARK, 16, 'z'); for (let i = 0; i < 6; i++) g.box(0, -0.02, 0.22, 0.04, 0.04, 0.8, C.WOOD, { rotZ: (i * Math.PI) / 6, rotX: Math.PI / 2 }); return g.build(); };

/** Линия печатных плат: конвейер с платами, печь пайки, установщик компонентов (портал), инспекция, пульт. */
function pcbLine() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.12, C.WHITE);
  g.box(0, 0.12, 0.0, 2.8, 0.62, 0.6, C.CREAM); g.box(0, 0.74, 0, 2.84, 0.04, 0.64, C.STEEL_D);
  conveyor(g, [-1.4, 0.8, 0], [1.4, 0.8, 0], 0.4);
  // установщик компонентов: портал с головкой
  for (const x of [-1.38, -0.12]) for (const s of [-1, 1]) g.box(x, 0.78, s * 0.36, 0.06, 0.55, 0.06, C.STEEL_L);
  for (const s of [-1, 1]) g.box(-0.75, 1.36, s * 0.36, 1.32, 0.06, 0.06, C.STEEL);
  // питатели компонентов вдоль задней кромки (лотки сырья)
  for (let i = 0; i < 7; i++) { const x = -1.25 + i * 0.15; g.box(x, 0.76, -0.26, 0.12, 0.02, 0.09, C.DARK); g.cyl(x, 0.79, -0.33, 0.045, 0.02, C.BLUE_D, 12, 'z'); }
  // печь пайки с окнами
  g.box(0.45, 0.78, 0, 0.9, 0.42, 0.6, C.STEEL_L); g.box(0.45, 0.88, 0.305, 0.7, 0.14, 0.01, C.DARK); louver(g, 0.45, 1.22, 0.0, 0.5, 0.1);
  // инспекция с камерой
  g.box(1.2, 0.78, -0.2, 0.06, 0.6, 0.06, C.STEEL); g.box(1.2, 1.36, 0, 0.1, 0.1, 0.3, C.DARK);
  cabinet(g, -1.15, -0.7, 0.4, 1.1, 0.24, 0);
  chute(g, 0, 1.15);
  return g.build();
}
const pcbGlow = () => { const g = new GeoBuilder(); g.box(0.45, 0.89, 0.31, 0.66, 0.1, 0.01, 0xff7a3a); g.box(1.2, 1.32, 0.0, 0.04, 0.02, 0.1, 0xff4040); g.box(-1.0, 0.95, -0.57, 0.05, 0.05, 0.01, C.OK); return g.build(); };

/** Упаковщик: подающий конвейер, автомат с плёнкой и прижимом, рулон плёнки, стопка готовых ящиков. */
function packer() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12);
  conveyor(g, [-0.95, 0.6, 0.3], [0.95, 0.6, 0.3], 0.42);
  for (const x of [-0.8, 0.8]) for (const s of [-1, 1]) g.box(x, 0.12, 0.3 + s * 0.2, 0.05, 0.48, 0.05, C.STEEL_D);
  // автомат: арка с прижимом
  for (const s of [-1, 1]) g.box(s * 0.32, 0.12, 0.3, 0.12, 1.4, 0.6, C.BLUE);
  g.box(0, 1.52, 0.3, 0.8, 0.2, 0.62, C.BLUE_D); g.box(0, 1.12, 0.3, 0.5, 0.08, 0.5, C.STEEL); g.box(0, 1.2, 0.3, 0.06, 0.32, 0.06, C.CHROME);
  g.box(0, 0.62, 0.62, 0.5, 0.3, 0.02, C.GLASS);
  // рулон плёнки и стопка ящиков
  g.cyl(-0.6, 1.0, -0.4, 0.16, 0.4, C.CREAM, 12, 'z'); g.box(-0.6, 0.12, -0.4, 0.06, 0.88, 0.06, C.STEEL_D);
  for (let i = 0; i < 3; i++) g.box(0.55, 0.12 + i * 0.26, -0.55, 0.42, 0.24, 0.42, 0xb89060, { rotY: i * 0.1 });
  cabinet(g, -0.75, -0.75, 0.34, 0.9, 0.22, 0);
  chute(g, 0.5, 1.15);
  return g.build();
}
const packerGlow = () => { const g = new GeoBuilder(); g.box(0.28, 1.4, 0.61, 0.05, 0.05, 0.01, C.OK); g.box(0.18, 1.4, 0.61, 0.05, 0.05, 0.01, C.WARN); return g.build(); };

/** Переработка: приёмный бункер с отходами, шредер с валами, магнитный сепаратор над конвейером, контейнеры с фракциями. */
function recycler() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.12, C.CONC_D);
  g.box(-0.3, 0.12, -0.2, 1.0, 1.1, 1.0, C.GREEN); g.box(-0.3, 1.22, -0.2, 1.05, 0.06, 1.05, C.GREEN_D);
  g.box(-0.3, 1.28, -0.2, 1.0, 0.7, 0.9, C.STEEL, { taper: 1.35 });                        // бункер
  for (let i = 0; i < 6; i++) g.blob(-0.5 + (i % 3) * 0.2, 1.75, -0.35 + Math.floor(i / 3) * 0.3, 0.12, [0x8a6a42, C.STEEL, 0x4a6a8a, C.RED, C.CREAM, C.DARK][i], i, 0.4, 1, 0.3);
  for (let i = 0; i < 2; i++) g.cyl(-0.3, 1.05, -0.38 + i * 0.36, 0.14, 0.9, C.STEEL_D, 10, 'x');      // валы шредера (видны сверху)
  motor(g, -0.95, 0.6, 0.35, 0.14, 0.34, 'z', C.BLUE_D); gearbox(g, -0.85, 0.12, -0.75, 0.3, 0.3, 0.3);
  conveyor(g, [-0.3, 0.42, 0.35], [0.6, 0.3, 0.95], 0.34);
  g.box(0.4, 0.95, 0.7, 0.5, 0.12, 0.4, C.RED); g.box(0.4, 0.95, 0.7, 0.04, 0.5, 0.04, C.STEEL_D, {});   // магнит над лентой
  for (let i = 0; i < 2; i++) { g.box(0.6 + i * 0.0, 0.12, -0.55 + i * 0.5, 0.6, 0.45, 0.42, i ? C.BLUE : 0x5a8a4a); g.box(0.6, 0.57, -0.55 + i * 0.5, 0.62, 0.04, 0.44, C.STEEL_D); }
  hazard(g, 0, 0.13, 0.97, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}

/** Стекольный завод: стекловаренная печь со сводом, выработочные окна, лента отжига, стеллаж с листами, газовые горелки. */
function glassworks() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.14, C.STONE_D);
  g.box(-0.15, 0.14, -0.15, 1.3, 1.0, 1.3, C.BRICK); for (const y of [0.4, 0.8]) g.box(-0.15, y, -0.15, 1.34, 0.05, 1.34, C.STEEL_D);
  g.cyl(-0.15, 1.14, -0.15, 0.65, 0.12, C.BRICK_D, 14, 'y'); g.cone(-0.15, 1.26, -0.15, 0.62, 0.5, C.BRICK, 14, 0, 0.22);   // свод
  g.cyl(-0.15, 1.76, -0.15, 0.17, 0.95, C.BRICK_D, 10, 'y'); g.cyl(-0.15, 2.7, -0.15, 0.22, 0.08, C.STEEL_D, 10, 'y');
  for (const x of [-0.5, 0.2]) g.cyl(x, 0.6, 0.51, 0.12, 0.04, C.DARK, 10, 'z');            // выработочные окна
  for (const [x, z] of [[-0.82, -0.6], [0.52, -0.6]]) { g.box(x, 0.14, z, 0.1, 0.5, 0.1, C.STEEL_D); pipe(g, [x, 0.6, z], [x * 0.85, 0.6, z * 0.8], 0.04, C.YEL); }
  // лента отжига к лотку и листы стекла
  g.box(0.6, 0.14, 0.55, 0.65, 0.4, 0.5, C.STEEL); conveyor(g, [0.3, 0.56, 0.55], [0.9, 0.56, 0.55], 0.34);
  for (let i = 0; i < 4; i++) g.box(0.75, 0.6 + i * 0.03, 0.55, 0.3, 0.02, 0.28, C.GLASS);
  g.box(-0.85, 0.14, 0.7, 0.08, 1.0, 0.4, C.STEEL_D); for (let i = 0; i < 5; i++) g.box(-0.78, 0.2, 0.55 + i * 0.07, 0.02, 0.85, 0.02, C.GLASS, { rotZ: -0.15 });   // стеллаж листов
  chute(g, 0.5, 1.15);
  return g.build();
}
const glassGlow = () => { const g = new GeoBuilder(); for (const x of [-0.5, 0.2]) g.cyl(x, 0.6, 0.53, 0.09, 0.01, 0xffb040, 10, 'z'); return g.build(); };

/** Бумажная фабрика: бассейн массы, сеточный стол, сушильные цилиндры, накат рулона (крутится), паровые трубы. */
function paperMill() {
  const g = new GeoBuilder();
  pad(g, 2.96, 1.96, 0.14);
  g.box(-1.1, 0.14, 0.1, 0.6, 0.6, 1.2, C.CONC); g.box(-1.1, 0.72, 0.1, 0.5, 0.02, 1.1, 0xd8d0b8);           // бассейн массы
  g.box(-0.4, 0.14, 0.2, 0.8, 0.55, 0.9, C.STEEL_D); strip(g, [-0.8, 0.72, 0.2], [0.0, 0.72, 0.2], 0.8, 0.02, 0xcfc6b0);   // сеточный стол
  for (let i = 0; i < 4; i++) { const x = 0.15 + i * 0.3; g.cyl(x, 0.9, 0.2, 0.18, 0.9, C.STEEL_L, 14, 'z'); g.box(x, 0.14, 0.2, 0.12, 0.6, 0.94, C.STEEL_D); }   // сушильные цилиндры
  strip(g, [0.0, 1.08, 0.2], [1.1, 1.08, 0.2], 0.85, 0.01, 0xd6d0c0);                                   // полотно
  pipe(g, [0.0, 1.4, -0.4], [1.2, 1.4, -0.4], 0.05, C.COPPER); for (let i = 0; i < 4; i++) pipe(g, [0.15 + i * 0.3, 1.1, -0.4], [0.15 + i * 0.3, 1.38, -0.4], 0.03, C.COPPER, false);
  // опора наката рулона у [-0.4, 0.95, -0.72] (рулон крутится)
  for (const x of [-0.9, 0.1]) g.box(x, 0.14, -0.72, 0.1, 0.85, 0.12, C.STEEL_D);
  hazard(g, 0, 0.15, 0.97, 2.9);
  chute(g, 0, 1.15);
  return g.build();
}
const paperRoll = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.24, 0.9, 0xd6d0c0, 16, 'x'); g.cyl(0, 0, 0, 0.06, 1.0, C.STEEL_D, 8, 'x'); return g.build(); };

export const PROD2: Record<string, Partial<BDef>> = {
  loom: { model: loom },
  foundry: { model: foundry, glow: foundryGlow, smoke: [[-0.6, 3.4, -0.4]] },
  cable_mill: { model: cableMill, spin: { geo: cableDrum, at: [1.2, 1.0, -0.77], axis: 'z', speed: 3 } },
  pcb_line: { model: pcbLine, glow: pcbGlow },
  packer: { model: packer, glow: packerGlow }, recycler: { model: recycler },
  glassworks: { model: glassworks, glow: glassGlow, smoke: [[-0.15, 2.8, -0.15]] },
  paper_mill: { model: paperMill, spin: { geo: paperRoll, at: [-0.4, 0.95, -0.72], axis: 'x', speed: 2 } },
};
void beam; void bolts; void railing; void ladder; void catwalk; void elbow; void handwheel; void gauge; void plate; void stack; void beacon;
