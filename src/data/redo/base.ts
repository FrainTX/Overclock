// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Город и база: сбытовой пункт, лаборатория, барак, фонари, космическая лаборатория.
// Плафоны фонарей — там, откуда игра светит (game.updateLights: смещение 0.38 / 0.5 и высота по виду).
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, pad, bolts, railing, ladder, pipe, cabinet, louver, chute, plate, beacon, stack } from './kit';

/** Сбытовой пункт: навес на столбах, прилавок с весами, приёмная воронка, вывеска с монетой, ящики и бочки. */
function sell() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.18, 1.96, C.WOOD_D);
  for (let i = 0; i < 6; i++) g.box(-0.82 + i * 0.33, 0.18, 0, 0.32, 0.03, 1.92, i % 2 ? C.PLANK : C.WOOD);
  for (const [x, z] of [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.85], [0.88, 0.85]]) g.box(x, 0.21, z, 0.1, 1.9, 0.1, C.TIMBER);
  // полосатый тент
  for (let i = 0; i < 7; i++) g.box(-0.84 + i * 0.28, 2.05, -0.02, 0.28, 0.05, 2.0, i % 2 ? C.CREAM : C.RED, { rotX: 0.16 });
  g.box(0, 2.0, 0.95, 2.0, 0.18, 0.03, C.RED); for (let i = 0; i < 7; i++) g.box(-0.84 + i * 0.28, 1.86, 0.97, 0.12, 0.14, 0.02, i % 2 ? C.CREAM : C.RED);
  // прилавок с весами
  g.box(0, 0.21, -0.5, 1.6, 0.85, 0.6, C.PLANK); g.box(0, 1.06, -0.5, 1.7, 0.07, 0.7, C.WOOD_D);
  for (let i = 0; i < 4; i++) g.box(-0.6 + i * 0.4, 0.3, -0.19, 0.3, 0.6, 0.01, C.WOOD);
  g.box(-0.45, 1.13, -0.5, 0.06, 0.3, 0.06, C.BRASS); g.box(-0.45, 1.43, -0.5, 0.4, 0.03, 0.03, C.BRASS);
  for (const s of [-1, 1]) { g.box(-0.45 + s * 0.18, 1.25, -0.5, 0.005, 0.18, 0.005, C.BRASS); g.cyl(-0.45 + s * 0.18, 1.22, -0.5, 0.08, 0.02, C.BRASS, 10, 'y'); }
  g.box(0.35, 1.13, -0.55, 0.3, 0.12, 0.22, C.STEEL_D); g.box(0.35, 1.25, -0.55, 0.26, 0.04, 0.18, C.WOOD);   // касса
  // вывеска
  g.box(0, 1.5, -0.93, 1.0, 0.5, 0.06, C.WOOD); g.cyl(0, 1.75, -0.89, 0.18, 0.04, C.BRASS, 14, 'z'); g.box(0, 1.67, -0.86, 0.04, 0.16, 0.02, C.BRASS_D);
  // приёмная воронка (принимает с конвейера)
  g.box(0.45, 0.21, 0.45, 0.6, 0.5, 0.6, C.STEEL_D, { taper: 1.3 }); g.box(0.45, 0.71, 0.45, 0.8, 0.06, 0.8, C.STEEL);
  for (let i = 0; i < 2; i++) { g.cyl(-0.55, 0.21, 0.45 + i * 0.0, 0.17, 0.5, C.WOOD, 10, 'y'); }
  for (const y of [0.3, 0.6]) g.cyl(-0.55, y, 0.45, 0.18, 0.03, C.STEEL_D, 10, 'y');
  g.box(-0.2, 0.21, 0.55, 0.3, 0.3, 0.3, C.PLANK); g.box(-0.18, 0.51, 0.55, 0.25, 0.25, 0.25, 0xb89060, { rotY: 0.3 });
  return g.build();
}

/** Лаборатория: каменный цоколь, стол с колбами и горелкой, вытяжной шкаф, стеллаж с реактивами, доска с формулами (прибор — свой, крутится). */
function lab() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.18, C.STONE_D);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.box(-0.72 + i * 0.48, 0.18, -0.72 + j * 0.48, 0.46, 0.02, 0.46, (i + j) % 2 ? C.CREAM : C.STONE_L);
  // стена с полками и доской
  g.box(0, 0.2, -0.9, 1.9, 1.9, 0.12, C.PLANK);
  for (let i = 0; i < 3; i++) { g.box(0.4, 1.0 + i * 0.3, -0.78, 0.9, 0.04, 0.2, C.WOOD); for (let k = 0; k < 5; k++) g.cyl(0.05 + k * 0.17, 1.04 + i * 0.3, -0.78, 0.04, 0.12 + (k % 2) * 0.06, [0x8fe0f0, 0x9cf07a, 0xf0b05a, 0xe07ac0, 0x8fe0f0][k], 8, 'y'); }
  g.box(-0.5, 1.0, -0.83, 0.7, 0.5, 0.02, C.DARK); for (let i = 0; i < 4; i++) g.box(-0.6 + (i % 2) * 0.2, 1.1 + i * 0.09, -0.82, 0.25 - i * 0.03, 0.015, 0.005, C.WHITE);
  // стол с колбами, горелка
  for (const x of [-0.8, 0.8]) for (const z of [-0.5, 0.0]) g.box(x, 0.2, z, 0.06, 0.8, 0.06, C.STEEL_D);
  g.box(0, 1.0, -0.25, 1.8, 0.07, 0.7, C.DARK);
  for (let i = 0; i < 4; i++) { const x = -0.7 + i * 0.28; g.cyl(x, 1.07, -0.35, 0.06, 0.18, C.GLASS, 10, 'y'); g.cyl(x, 1.25, -0.35, 0.02, 0.1, C.GLASS, 6, 'y'); }
  g.cyl(0.45, 1.07, -0.1, 0.16, 0.1, C.BRASS, 10, 'y'); g.cyl(0.45, 1.17, -0.1, 0.05, 0.45, C.STEEL_L, 8, 'y');   // стойка прибора
  g.cyl(-0.2, 1.07, -0.05, 0.05, 0.08, C.STEEL_D, 8, 'y');                                                   // горелка
  // вытяжной шкаф справа
  g.box(0.78, 0.2, 0.45, 0.38, 1.6, 0.7, C.WHITE); g.box(0.6, 0.9, 0.45, 0.02, 0.5, 0.6, C.GLASS); g.box(0.78, 1.8, 0.45, 0.2, 0.4, 0.2, C.STEEL);
  // стул и шкафчик
  g.box(-0.3, 0.2, 0.35, 0.3, 0.45, 0.3, C.WOOD); g.box(-0.3, 0.65, 0.2, 0.3, 0.4, 0.04, C.WOOD);
  g.box(0.75, 0.2, 0.55, 0.3, 0.6, 0.3, C.STEEL_D); g.cyl(0.75, 0.8, 0.55, 0.12, 0.4, C.COPPER, 8, 'y');
  return g.build();
}
const labGlow = () => { const g = new GeoBuilder(); g.cyl(0.45, 1.75, -0.1, 0.07, 0.14, 0x9cf0ff, 8, 'y'); g.cyl(-0.2, 1.15, -0.05, 0.03, 0.08, 0x6aa0ff, 6, 'y'); return g.build(); };

/** Барак рабочих: сруб на каменном фундаменте, двускатная крыша, крыльцо, окна со ставнями, печная труба, поленница. */
function hut() {
  const g = new GeoBuilder();
  g.box(0, 0, -0.1, 2.9, 0.3, 1.7, C.STONE);
  for (let i = 0; i < 8; i++) {                                                                          // венцы сруба
    const y = 0.3 + i * 0.22, col = i % 2 ? C.WOOD : C.WOOD_D;
    for (const s of [-1, 1]) { g.cyl(0, y + 0.11, -0.1 + s * 0.78, 0.11, 2.95, col, 8, 'x'); g.cyl(s * 1.38, y + 0.11, -0.1, 0.11, 1.75, col, 8, 'z'); }
  }
  g.box(0, 0.3, -0.1, 2.7, 1.76, 1.5, C.WOOD_D);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.box(0, 2.08 + i * 0.13, -0.1 + s * (0.92 - i * 0.17), 3.1, 0.06, 0.36, i % 2 ? C.TIMBER : C.WOOD_D, { rotX: s * 0.6 });   // крыша
  g.box(0, 2.85, -0.1, 3.1, 0.1, 0.12, C.TIMBER);
  for (const s of [-1, 1]) g.box(s * 1.39, 2.06, -0.1, 0.04, 0.8, 1.6, C.WOOD, { taperZ: 0.05, taper: 1 });   // фронтоны
  // крыльцо с навесом, дверь — перед брёвнами фасада (их наружная грань z ≈ 0.79)
  g.box(-0.6, 0.3, 1.0, 0.9, 0.1, 0.42, C.PLANK); g.box(-0.6, 0.15, 1.24, 0.9, 0.15, 0.1, C.PLANK);
  for (const x of [-0.98, -0.22]) g.box(x, 0.4, 1.18, 0.07, 1.42, 0.07, C.TIMBER);
  g.box(-0.6, 1.82, 1.0, 1.0, 0.05, 0.5, C.WOOD_D, { rotX: 0.15 });
  g.box(-0.6, 0.4, 0.8, 0.52, 1.18, 0.05, C.TIMBER); g.box(-0.6, 1.58, 0.81, 0.6, 0.07, 0.06, C.WOOD_D); g.box(-0.42, 0.95, 0.83, 0.04, 0.04, 0.03, C.BRASS);
  // окна со ставнями
  for (const x of [0.35, 0.95]) { g.box(x, 1.0, 0.8, 0.42, 0.42, 0.03, C.GLASS); g.box(x, 0.97, 0.82, 0.5, 0.05, 0.05, C.TIMBER); g.box(x, 1.42, 0.82, 0.5, 0.05, 0.05, C.TIMBER); for (const sd of [-1, 1]) g.box(x + sd * 0.32, 1.0, 0.83, 0.18, 0.44, 0.03, C.GREEN_D); }
  stack(g, 1.0, -0.5, 1.6, 1.2, 0.13, C.STONE_D);
  // поленница и колода с топором
  for (let i = 0; i < 6; i++) g.cyl(1.2, 0.07 + Math.floor(i / 3) * 0.14 + 0.3, 1.0 - (i % 3) * 0.14, 0.07, 0.4, C.WOOD, 7, 'x');
  g.cyl(0.45, 0.3, 1.15, 0.15, 0.3, C.WOOD_D, 10, 'y'); beam(g, [0.45, 0.6, 1.15], [0.62, 0.86, 1.15], 0.03, C.WOOD);
  chute(g, 0, 1.15);
  return g.build();
}
const hutGlow = () => { const g = new GeoBuilder(); for (const x of [0.35, 0.95]) g.box(x, 1.02, 0.815, 0.38, 0.38, 0.01, C.LAMP); return g.build(); };

/** Фонарь (керосиновый): каменная тумба, деревянный столб, кронштейн, фонарь со стёклами (плафон: x 0.38, y ~1.6). */
function lamp() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.42, 0.2, 0.42, C.STONE_D, { taper: 0.85 });
  g.box(0, 0.2, 0, 0.14, 2.0, 0.14, C.TIMBER, { taper: 0.85 });
  beam(g, [0.04, 2.1, 0], [0.42, 2.1, 0], 0.06, C.IRON); beam(g, [0.04, 1.8, 0], [0.3, 2.08, 0], 0.035, C.IRON);
  g.box(0.38, 1.98, 0, 0.03, 0.12, 0.03, C.IRON);
  g.box(0.38, 1.4, 0, 0.3, 0.06, 0.3, C.BRASS_D);
  for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) g.box(0.38 + x, 1.46, z, 0.03, 0.36, 0.03, C.BRASS);
  g.box(0.38, 1.82, 0, 0.32, 0.08, 0.32, C.BRASS_D, { taper: 0.55 }); g.box(0.38, 1.9, 0, 0.08, 0.06, 0.08, C.BRASS);
  return g.build();
}
const lampGlowK = () => { const g = new GeoBuilder(); g.box(0.38, 1.47, 0, 0.23, 0.34, 0.23, 0xffd27a); return g.build(); };

/** Электрофонарь: металлическая опора, изогнутый кронштейн, плафон-колокол (x 0.5, y ~2.4). */
function elamp() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.34, 0.14, 0.34, C.CONC);
  g.cyl(0, 0.14, 0, 0.07, 2.6, C.GREEN_D, 10, 'y'); g.cyl(0, 0.14, 0, 0.1, 0.35, C.GREEN_D, 10, 'y');
  beam(g, [0, 2.7, 0], [0.5, 2.62, 0], 0.05, C.GREEN_D); g.box(0.5, 2.5, 0, 0.03, 0.12, 0.03, C.GREEN_D);
  g.cone(0.5, 2.38, 0, 0.2, 0.14, C.GREEN_D, 12, 0, 0.06);
  g.box(0, 0.6, 0.08, 0.12, 0.18, 0.04, C.STEEL_D);                                                          // лючок
  return g.build();
}
const elampGlowK = () => { const g = new GeoBuilder(); g.cyl(0.5, 2.3, 0, 0.14, 0.08, C.LAMP, 12, 'y'); return g.build(); };

/** Уличный фонарь: высокая опора, консоль, светильник (x 0.38, y ~4.25). */
function streetLight() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.36, 0.2, 0.36, C.CONC);
  g.cone(0, 0.2, 0, 0.09, 4.2, C.STEEL, 10, 0, 0.05);
  beam(g, [0, 4.35, 0], [0.45, 4.42, 0], 0.06, C.STEEL); beam(g, [0, 4.0, 0], [0.3, 4.38, 0], 0.03, C.STEEL);
  g.box(0.42, 4.24, 0, 0.36, 0.12, 0.2, C.STEEL_D, { taper: 0.7 });
  g.box(0, 1.0, 0.09, 0.1, 0.2, 0.03, C.STEEL_D);
  return g.build();
}
const streetGlow = () => { const g = new GeoBuilder(); g.box(0.42, 4.22, 0, 0.3, 0.02, 0.16, C.LAMP); return g.build(); };

/** Прожекторная мачта: решётка, площадка, батарея прожекторов (x 0.38, y ~5.95). */
function floodlight() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.5, 0.2, 0.5, C.CONC);
  for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) beam(g, [x * 1.3, 0.2, z * 1.3], [x * 0.6, 5.7, z * 0.6], 0.05, C.STEEL);
  for (let k = 0; k < 8; k++) { const y = 0.6 + k * 0.65, s = 0.19 - y * 0.017; for (const zz of [-s, s]) { beam(g, [-s, y, zz], [s, y + 0.65, zz], 0.025, C.STEEL_D); beam(g, [-s, y, zz], [s, y, zz], 0.03, C.STEEL); } }
  g.box(0.1, 5.75, 0, 0.8, 0.05, 0.5, C.STEEL_D); railing(g, -0.3, 0.25, 0.5, 0.25, 5.8);
  for (const s of [-1, 1]) { g.box(0.38, 5.82, s * 0.13, 0.22, 0.22, 0.2, C.DARK, { rotX: 0.3 }); }
  g.box(0.38, 5.82, 0, 0.04, 0.3, 0.04, C.STEEL);
  ladder(g, -0.18, 0, 0.2, 5.55, -Math.PI / 2);
  return g.build();
}
const floodGlow = () => { const g = new GeoBuilder(); for (const s of [-1, 1]) g.box(0.38, 5.86, s * 0.13 + 0.1, 0.18, 0.18, 0.01, C.LAMP); return g.build(); };

/** Космическая лаборатория: купол обсерватории с телескопом, лабораторный корпус, антенна, вычислительный шкаф. */
function spaceLab() {
  const g = new GeoBuilder();
  pad(g, 2.96, 2.96, 0.18);
  g.box(0.4, 0.18, -0.3, 1.9, 1.6, 2.0, C.WHITE); g.box(0.4, 1.78, -0.3, 1.96, 0.08, 2.06, C.STEEL_L);
  for (const z of [-0.8, 0.2]) g.box(1.36, 0.9, z, 0.02, 0.5, 0.6, C.GLASS);
  g.box(0.4, 0.18, 0.71, 0.5, 1.2, 0.02, C.STEEL_L);                                                        // дверь
  // купол с телескопом
  g.cyl(-0.85, 0.18, -0.5, 0.65, 1.3, C.STEEL_L, 16, 'y'); g.blob(-0.85, 1.48, -0.5, 0.66, C.WHITE, 3, 0.02, 0.85, 0.04);
  g.box(-0.85, 1.6, -0.2, 0.22, 0.6, 0.06, C.DARK, { rotX: 0.6 }); g.cyl(-0.85, 2.0, 0.1, 0.1, 0.5, C.STEEL, 10, 'z');
  // антенна-тарелка на крыше
  g.cyl(0.8, 1.86, -0.8, 0.06, 0.5, C.STEEL, 8, 'y'); g.cone(0.8, 2.36, -0.8, 0.45, 0.2, C.WHITE, 14, 0, 0.05); g.box(0.8, 2.4, -0.8, 0.03, 0.4, 0.03, C.STEEL_D);
  cabinet(g, 1.15, 1.15, 0.5, 1.3, 0.3, 0, C.BLUE_D);
  beacon(g, 0.0, 1.86, 0.4);
  chute(g, 0, 1.65);
  return g.build();
}
const spaceGlow = () => { const g = new GeoBuilder(); for (const z of [-0.8, 0.2]) g.box(1.37, 0.91, z, 0.005, 0.46, 0.56, 0xd8f0ff); g.box(1.15, 1.0, 1.31, 0.3, 0.2, 0.01, 0x7fd8ff); return g.build(); };

export const BASE: Record<string, Partial<BDef>> = {
  sell: { model: sell }, lab: { model: lab, glow: labGlow }, hut: { model: hut, glow: hutGlow, smoke: [[1.0, 2.95, -0.5]] },
  lamp: { model: lamp, glow: lampGlowK }, elamp: { model: elamp, glow: elampGlowK },
  street_light: { model: streetLight, glow: streetGlow }, floodlight: { model: floodlight, glow: floodGlow },
  space_lab: { model: spaceLab, glow: spaceGlow, anims: undefined },
};
void bolts; void pipe; void louver; void plate;
