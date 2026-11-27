// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Собственные модели машин эпохи электричества и Mk II (раньше — перекрашенные паровые). Старшие тиры
// (Mk IV–V) строятся из этих моделей. Точки работы совпадают с паровыми машинами: наковальня пресса,
// ось станка, верх верстака, лоток выхода — их использует видимое производство (game/workvis.ts).
import type * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import type { Spin } from './buildings';
import { lattice, strip, beam } from './redo/kit';

const STEEL = 0x8e98a4, STEEL_D = 0x5c646e, STEEL_L = 0xb4bcc6, DARK = 0x2a2c33, RUBBER = 0x1b1a1a;
const GREEN = 0x4f6b58, GREEN_D = 0x3a5244, CREAM = 0xe2ddd0, HAZ = 0xe0b020, COPPER = 0xc97b45, BRASS = 0xc9973a;
const BRICK = 0xa8553c, BRICK_D = 0x8a4330, CONC = 0x9a968f, GLASS = 0x8fd0e8, INS = 0xe8e2d4, RED = 0xb8402c, FIRE = 0xff8a2a;
const ROBOT = 0xd8a020, ROBOT_D = 0x9a7418;

function chute(g: GeoBuilder, x: number, z: number) {
  g.box(x, 0.22, z, 0.5, 0.06, 0.34, STEEL_D);
  g.box(x - 0.24, 0.22, z, 0.04, 0.16, 0.34, STEEL); g.box(x + 0.24, 0.22, z, 0.04, 0.16, 0.34, STEEL);
}
function hazardStrip(g: GeoBuilder, x: number, y: number, z: number, w: number, rotY = 0) {
  const n = Math.max(2, Math.round(w / 0.16));
  for (let i = 0; i < n; i++) g.box(x - w / 2 + (i + 0.5) * (w / n), y, z, w / n, 0.03, 0.03, i % 2 ? HAZ : DARK, { rotY });
}
function bolts(g: GeoBuilder, x0: number, x1: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) g.cyl(x0 + ((x1 - x0) * i) / Math.max(1, n - 1), y, z, 0.025, 0.02, STEEL_L, 6, 'z');
}
/** Шкаф управления с кнопками и индикаторами (индикаторы светятся в glow). */
function cabinet(g: GeoBuilder, x: number, z: number, h: number, rotY = 0) {
  g.box(x, 0, z, 0.42, h, 0.28, CREAM, { rotY }); g.box(x, h, z, 0.46, 0.04, 0.32, GREEN_D, { rotY });
  g.box(x, 0, z, 0.44, 0.08, 0.3, DARK, { rotY });
}

// ───────── дуговая печь: ковш на люльке, свод, три графитовых электрода, трансформатор ─────────
export function arcFurnace(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.16, 1.96, CONC);
  for (const x of [-0.45, 0.45]) { g.box(x, 0.16, 0.05, 0.14, 0.3, 1.5, STEEL_D, { taper: 0.9 }); }        // люлька
  g.cyl(0, 0.42, 0.1, 0.74, 0.86, STEEL_D, 16, 'y');                                                       // кожух ванны
  for (let i = 0; i < 4; i++) g.cyl(0, 0.5 + i * 0.2, 0.1, 0.77, 0.05, COPPER, 16, 'y');                     // водоохлаждаемые панели
  g.cyl(0, 1.28, 0.1, 0.8, 0.08, BRICK_D, 16, 'y');                                                        // огнеупорный борт
  g.cone(0, 1.36, 0.1, 0.78, 0.32, STEEL, 16, 0, 0.3);                                                     // свод
  for (const [a, r] of [[0, 0.2], [2.09, 0.2], [4.19, 0.2]] as [number, number][]) g.cyl(Math.cos(a) * r, 1.62, 0.1 + Math.sin(a) * r, 0.11, 0.06, INS, 8, 'y'); // уплотнения электродов
  // мачта электрододержателей (сзади слева) и консоли к электродам
  g.box(-0.78, 0.16, -0.75, 0.22, 2.5, 0.22, STEEL_D); g.box(-0.78, 2.62, -0.75, 0.3, 0.1, 0.3, STEEL);
  // слив (носок) к лотку и рабочее окно
  g.box(0.5, 0.7, 0.86, 0.3, 0.18, 0.45, STEEL_D, { rotX: 0.35, taper: 0.7 });
  g.box(-0.2, 0.55, 0.83, 0.4, 0.32, 0.06, DARK);                                                         // окно загрузки
  g.box(-0.2, 0.9, 0.84, 0.48, 0.06, 0.08, STEEL);
  // трансформатор: бак с рёбрами радиатора, изоляторы, шины
  g.box(0.62, 0.16, -0.62, 0.64, 0.9, 0.6, GREEN);
  for (let i = 0; i < 6; i++) g.box(0.36 + i * 0.1, 0.25, -0.31, 0.03, 0.7, 0.08, GREEN_D);
  for (const x of [0.45, 0.62, 0.79]) { g.cyl(x, 1.06, -0.62, 0.05, 0.24, INS, 8, 'y'); g.cyl(x, 1.12, -0.62, 0.075, 0.03, INS, 8, 'y'); g.cyl(x, 1.2, -0.62, 0.075, 0.03, INS, 8, 'y'); }
  for (const x of [0.45, 0.62, 0.79]) g.box(x - 0.25, 1.32, -0.5, 0.06, 0.06, 0.6, COPPER, { rotY: 0.6 });   // гибкие шины
  hazardStrip(g, 0, 0.17, 0.97, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
/** Электроды с консолями: ходят вверх-вниз, поддерживая дугу. */
export const arcElectrodes: Spin = {
  geo: () => {
    const g = new GeoBuilder();
    for (const [a, r] of [[0, 0.2], [2.09, 0.2], [4.19, 0.2]] as [number, number][]) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      g.cyl(x, -0.3, z, 0.065, 1.25, DARK, 8, 'y');                         // графит
      g.box(x, 0.75, z, 0.16, 0.12, 0.16, COPPER);                          // зажим
      g.box((x - 0.78) / 2, 0.82, (z - 0.85) / 2, Math.hypot(x + 0.78, z + 0.85), 0.08, 0.1, STEEL, { rotY: -Math.atan2(z + 0.85, x + 0.78) }); // консоль к мачте
    }
    return g.build();
  },
  at: [0, 1.6, 0.1], axis: 'y', speed: 0, move: [0, 0.14, 0], moveSpeed: 0.7,
};
export const arcGlow = () => { const g = new GeoBuilder(); g.cyl(0, 1.3, 0.1, 0.5, 0.06, 0xffe0a0, 12, 'y'); g.box(-0.2, 0.58, 0.85, 0.34, 0.26, 0.02, FIRE); g.box(0.5, 0.78, 1.0, 0.16, 0.04, 0.2, FIRE, { rotX: 0.35 }); return g.build(); };

// ───────── гидропресс: станина, четыре колонны, траверса с цилиндрами, гидростанция, пульт ─────────
export function hydroPress(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.94, 0.3, 1.94, STEEL_D);
  g.box(0, 0.3, 0.1, 1.3, 0.45, 1.1, GREEN, { taper: 0.95 });                                           // станина
  g.box(0, 0.75, 0.1, 0.92, 0.08, 0.92, STEEL_L);                                                        // подштамповая плита (верх 0.83)
  for (const [x, z] of [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.55], [0.55, 0.55]]) { g.cyl(x, 0.75, z, 0.07, 1.65, STEEL_L, 10, 'y'); g.cyl(x, 0.75, z, 0.1, 0.06, STEEL, 10, 'y'); }
  g.box(0, 2.35, 0.1, 1.45, 0.4, 1.2, GREEN, { taper: 0.96 });                                           // траверса
  g.box(0, 2.75, 0.1, 1.2, 0.06, 0.95, GREEN_D);
  for (const x of [-0.3, 0.3]) { g.cyl(x, 2.0, 0.1, 0.16, 0.85, STEEL, 12, 'y'); g.cyl(x, 2.82, 0.1, 0.12, 0.12, STEEL_D, 10, 'y'); } // гидроцилиндры
  bolts(g, -0.6, 0.6, 2.55, 0.71, 7);
  // гидростанция: бак, мотор, насос, шланги
  g.box(-0.72, 0.3, -0.7, 0.5, 0.55, 0.5, GREEN_D);
  g.cyl(-0.72, 0.95, -0.7, 0.16, 0.36, STEEL, 12, 'x'); g.box(-0.72, 0.85, -0.7, 0.3, 0.06, 0.3, STEEL_D);
  for (const [z, y] of [[-0.6, 1.1], [-0.5, 1.3]]) g.box(-0.62, y, z, 0.05, 1.6, 0.05, RUBBER, { rotX: 0.2, rotZ: -0.35 });
  // пульт с кнопками, световые завесы
  cabinet(g, 0.75, -0.55, 1.15);
  for (const x of [-0.7, 0.7]) { g.box(x, 0.3, 0.86, 0.06, 1.3, 0.06, HAZ); g.box(x, 1.6, 0.86, 0.1, 0.08, 0.1, DARK); }
  hazardStrip(g, 0, 0.31, 0.96, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
export const hydroRam: Spin = {
  geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.78, 0.18, 0.78, STEEL); g.box(0, -0.03, 0, 0.66, 0.04, 0.66, STEEL_L); for (const x of [-0.3, 0.3]) g.cyl(x, 0.18, 0, 0.07, 0.75, STEEL_L, 10, 'y'); return g.build(); },
  at: [0, 1.1, 0.1], axis: 'y', speed: 0, move: [0, -0.26, 0], moveSpeed: 3,
};
export const hydroGlow = () => { const g = new GeoBuilder(); g.box(0.72, 1.0, -0.4, 0.06, 0.06, 0.02, 0x7fff90); g.box(0.82, 1.0, -0.4, 0.06, 0.06, 0.02, 0xffd060); for (const x of [-0.7, 0.7]) g.box(x, 1.2, 0.86, 0.03, 0.3, 0.07, 0xff5050); return g.build(); };

// ───────── станок с ЧПУ: станина-шкаф, защитный кожух со стеклом, пульт на кронштейне, СОЖ ─────────
export function cncLathe(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.94, 0.12, 1.3, DARK);
  g.box(0, 0.12, 0, 1.85, 0.62, 1.05, CREAM);                                                            // тумба
  g.box(0, 0.74, 0, 1.85, 0.08, 1.05, GREEN_D);
  g.box(0, 0.12, 0.53, 1.6, 0.5, 0.02, GREEN, {});                                                       // дверцы тумбы
  g.box(0, 0.78, 0, 1.6, 0.06, 0.6, STEEL_D);                                                            // станина
  for (const z of [-0.18, 0.18]) g.box(0.15, 0.84, z, 1.4, 0.05, 0.1, STEEL_L);                          // направляющие
  g.box(-0.66, 0.84, 0, 0.5, 0.56, 0.62, CREAM);                                                         // шпиндельная бабка
  g.box(-0.66, 1.4, 0, 0.54, 0.06, 0.66, GREEN_D);
  g.cyl(-0.66, 1.1, -0.33, 0.18, 0.1, STEEL_D, 12, 'z');                                                  // мотор шпинделя
  g.box(0.68, 0.84, 0, 0.28, 0.34, 0.4, CREAM);                                                          // задняя бабка
  g.cyl(0.46, 1.08, 0, 0.05, 0.3, STEEL_L, 8, 'x');
  // защитный кожух: каркас + стекло сверху и спереди
  for (const x of [-0.95, 0.95]) g.box(x, 0.82, 0.42, 0.05, 0.9, 0.05, GREEN_D);
  g.box(0, 1.7, 0.18, 1.95, 0.05, 0.55, GREEN_D);
  g.box(0.2, 1.05, 0.44, 1.2, 0.62, 0.015, GLASS);                                                       // смотровое стекло
  g.box(0.2, 1.38, 0.44, 1.24, 0.04, 0.04, STEEL);
  // пульт на поворотном кронштейне
  g.box(0.95, 1.2, 0.3, 0.06, 0.06, 0.4, STEEL); g.box(1.0, 1.0, 0.5, 0.36, 0.42, 0.1, DARK, { rotY: -0.5 });
  // сопло СОЖ и шланг
  g.box(0.05, 1.4, 0.15, 0.03, 0.3, 0.03, COPPER, { rotX: 0.5 });
  g.box(0, 0.5, -0.56, 1.5, 0.08, 0.14, STEEL_D);                                                       // лоток стружки
  chute(g, 0.5, 1.15);
  return g.build();
}
export const cncGlow = () => { const g = new GeoBuilder(); g.box(1.02, 1.05, 0.56, 0.26, 0.2, 0.01, 0x7fd8ff, { rotY: -0.5 }); g.box(-0.95, 1.75, 0.42, 0.08, 0.12, 0.08, 0x7fff90); return g.build(); };

// ───────── роботизированная сборочная ячейка: стол, два робота-манипулятора, ограждение, шкаф ─────────
export function robotCell(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 2.94, 0.12, 2.94, CONC);
  for (let i = 0; i < 6; i++) g.box(-1.22 + i * 0.49, 0.12, 0, 0.02, 0.01, 2.9, HAZ);                  // разметка
  g.box(0, 0.12, 0.2, 1.4, 0.85, 1.0, STEEL_D);                                                         // стол
  g.box(0, 0.97, 0.2, 1.6, 0.1, 1.2, STEEL_L);                                                          // столешница (верх 1.07)
  for (const x of [-0.6, 0.6]) for (const z of [-0.25, 0.65]) g.box(x, 0.12, z, 0.08, 0.85, 0.08, DARK);
  // основания роботов
  for (const x of [-0.95, 0.95]) { g.cyl(x, 0.12, -0.85, 0.28, 0.35, ROBOT_D, 12, 'y'); g.cyl(x, 0.47, -0.85, 0.22, 0.1, DARK, 12, 'y'); }
  // ограждение: стойки и сетка
  for (const [x, z] of [[-1.42, -1.42], [1.42, -1.42], [-1.42, 1.0], [1.42, 1.0]]) g.box(x, 0.12, z, 0.06, 1.6, 0.06, HAZ);
  for (const z of [-1.42]) { g.box(0, 0.4, z, 2.84, 0.02, 0.02, DARK); g.box(0, 1.0, z, 2.84, 0.02, 0.02, DARK); g.box(0, 1.6, z, 2.88, 0.05, 0.05, HAZ); }
  for (const x of [-1.42, 1.42]) { g.box(x, 0.4, -0.2, 0.02, 0.02, 2.4, DARK); g.box(x, 1.0, -0.2, 0.02, 0.02, 2.4, DARK); g.box(x, 1.6, -0.2, 0.05, 0.05, 2.44, HAZ); }
  for (let i = 0; i < 12; i++) g.box(-1.32 + i * 0.24, 0.12, -1.42, 0.01, 1.5, 0.01, STEEL);
  cabinet(g, 1.15, 1.25, 1.3);
  strip(g, [0, 1.03, 0.8], [0, 0.32, 1.48], 0.46, 0.03, STEEL_D); for (const s of [-1, 1]) beam(g, [s * 0.24, 1.06, 0.8], [s * 0.24, 0.35, 1.48], 0.03, STEEL);   // жёлоб в лоток
  for (const s of [-1, 1]) g.box(s * 0.2, 0.12, 1.3, 0.05, 0.44, 0.05, STEEL_D);
  chute(g, 0, 1.65);
  return g.build();
}
const robotArm = (mirror: number) => () => {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.17, 0.25, ROBOT, 12, 'y');                                            // поворотная колонна
  g.box(0, 0.25, 0, 0.22, 0.85, 0.22, ROBOT, { rotX: -0.45 * mirror, taper: 0.85 });   // плечо
  g.cyl(0, 1.0, -0.38 * mirror, 0.12, 0.3, DARK, 10, 'x');                              // локоть
  g.box(0, 1.0, -0.38 * mirror, 0.16, 0.16, 0.95, ROBOT, { rotX: 0.35 * mirror, taper: 0.8 }); // предплечье
  g.box(0, 0.68, 0.5 * mirror, 0.1, 0.2, 0.1, STEEL_D);                                 // кисть
  g.box(0, 0.6, 0.5 * mirror, 0.16, 0.05, 0.06, STEEL_L); g.box(-0.06, 0.52, 0.5 * mirror, 0.025, 0.1, 0.04, STEEL_L); g.box(0.06, 0.52, 0.5 * mirror, 0.025, 0.1, 0.04, STEEL_L); // захват
  return g.build();
};
export const robotArms: Spin[] = [
  { geo: robotArm(1), at: [-0.95, 0.57, -0.85], axis: 'y', speed: 1.3, rock: 0.75 },
  { geo: robotArm(1), at: [0.95, 0.57, -0.85], axis: 'y', speed: 1.1, rock: 0.7, phase: 1.7 },
];
export const robotGlow = () => { const g = new GeoBuilder(); g.box(1.1, 1.0, 1.4, 0.06, 0.06, 0.02, 0x7fff90); g.box(1.2, 1.0, 1.4, 0.06, 0.06, 0.02, 0xffd060); g.cyl(1.42, 1.65, 1.0, 0.06, 0.12, 0xff7a3a, 8, 'y'); return g.build(); };

// ───────── электробуровая установка: салазки, решётчатая вышка, верхний привод, кабельный барабан ─────────
export function rigDrill(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.22, 1.96, STEEL_D);
  for (const z of [-0.85, 0.85]) g.box(0, 0, z, 1.96, 0.3, 0.18, DARK);                                  // салазки
  // вышка: четыре ноги с распорками и раскосами
  lattice(g, 0.22, 3.45, 0.7, 0.38, 4, HAZ, 0.07, DARK);
  g.box(0, 3.45, 0, 0.75, 0.16, 0.75, STEEL);                                                           // кронблок
  g.box(0, 2.55, 0, 0.6, 0.45, 0.5, GREEN);                                                             // верхний привод (мотор)
  g.cyl(0, 2.6, -0.32, 0.16, 0.2, STEEL_D, 10, 'z');
  // кабельный барабан и пульт бурильщика
  g.cyl(-0.75, 0.55, 0.0, 0.3, 0.3, RED, 14, 'x'); g.cyl(-0.75, 0.55, 0.0, 0.18, 0.34, DARK, 10, 'x');
  cabinet(g, 0.72, 0.6, 1.0);
  g.box(0, 0.22, 0, 0.7, 0.16, 0.7, DARK);                                                              // устье
  chute(g, 0.5, 1.15);
  return g.build();
}
export const rigGlow = () => { const g = new GeoBuilder(); g.box(0.72, 0.85, 0.75, 0.2, 0.12, 0.01, 0x7fd8ff); g.cyl(0, 3.62, 0, 0.06, 0.1, 0xff4040, 8, 'y'); return g.build(); };

// ───────── кирпичная печь (Mk II): кирпичный корпус с арочным устьем, железные стяжки, высокая труба ─────────
export function brickFurnace(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.94, 0.22, 1.94, CONC);
  g.box(0, 0.22, 0, 1.75, 1.2, 1.75, BRICK);
  g.box(0, 1.42, 0, 1.85, 0.12, 1.85, BRICK_D);
  g.box(0, 1.54, 0, 1.55, 0.5, 1.55, BRICK, { taper: 0.6 });
  for (const y of [0.5, 1.05]) for (const z of [-0.885, 0.885]) g.box(0, y, z, 1.8, 0.06, 0.03, STEEL_D);    // стяжки
  for (const y of [0.5, 1.05]) for (const x of [-0.885, 0.885]) g.box(x, y, 0, 0.03, 0.06, 1.8, STEEL_D);
  for (const [x, z] of [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]]) g.box(x, 0.22, z, 0.08, 1.3, 0.08, STEEL_D);
  // арочное устье и чугунная дверца
  g.box(0, 0.28, 0.88, 0.8, 0.6, 0.06, DARK);
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; g.box(Math.cos(a) * 0.42, 0.88 + Math.sin(a) * 0.14, 0.9, 0.14, 0.12, 0.1, BRICK_D, { rotZ: a - Math.PI / 2 }); }
  for (let i = 0; i < 5; i++) g.box(-0.24 + i * 0.12, 0.34, 0.93, 0.04, 0.44, 0.04, STEEL_D);
  // труба с поясами
  g.box(-0.5, 1.6, -0.5, 0.56, 2.0, 0.56, BRICK, { taper: 0.86 });
  for (const y of [2.1, 2.9]) g.box(-0.5, y, -0.5, 0.56, 0.08, 0.56, STEEL_D, { taper: 0.95 });
  g.box(-0.5, 3.6, -0.5, 0.6, 0.12, 0.6, BRICK_D);
  chute(g, 0.5, 1.15);
  g.box(-0.5, 0.22, 1.06, 0.6, 0.24, 0.2, STEEL_D);
  return g.build();
}
export const brickFurnaceGlow = () => { const g = new GeoBuilder(); g.box(0, 0.3, 0.86, 0.72, 0.56, 0.04, FIRE); g.box(0, 0.3, 0.55, 0.6, 0.22, 0.5, 0xffc04a); return g.build(); };

// ───────── котёл Mk II: два барабана (верхний паровой, нижний водяной) с кипятильными трубами ─────────
export function doubleBoiler(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (let row = 0; row < 3; row++) g.box(0, row * 0.26, 0, 1.94 - row * 0.02, 0.26, 1.94 - row * 0.02, row % 2 ? BRICK_D : BRICK);
  g.box(0, 0.78, 0, 1.85, 0.06, 1.85, STEEL_D);
  g.cyl(0, 1.15, -0.05, 0.42, 1.75, COPPER, 14, 'z');                                                      // нижний барабан
  g.cyl(0, 1.95, -0.05, 0.5, 1.75, COPPER, 14, 'z');                                                       // верхний барабан
  for (const z of [-0.75, -0.25, 0.25, 0.75]) { g.cyl(0, 1.15, z, 0.45, 0.06, BRASS, 14, 'z'); g.cyl(0, 1.95, z, 0.53, 0.06, BRASS, 14, 'z'); }
  for (let i = 0; i < 7; i++) g.cyl(-0.3 + i * 0.1, 1.4, -0.05, 0.03, 0.4, STEEL_D, 6, 'y');               // кипятильные трубы
  g.cyl(0.3, 2.42, 0.3, 0.12, 0.3, BRASS, 8, 'y'); g.cyl(-0.3, 2.42, 0.3, 0.1, 0.36, BRASS, 8, 'y');         // клапаны
  g.cyl(0.42, 1.95, 0.86, 0.14, 0.05, INS, 10, 'z'); g.cyl(0.42, 1.95, 0.83, 0.16, 0.04, BRASS, 10, 'z');   // манометр
  g.cyl(0.55, 1.9, -0.65, 0.18, 1.9, DARK, 8, 'y'); g.cyl(0.55, 3.75, -0.65, 0.24, 0.1, STEEL_D, 8, 'y');    // дымовая труба
  g.box(0, 0.12, 0.95, 0.7, 0.46, 0.05, DARK);
  for (let i = 0; i < 4; i++) g.box(-0.24 + i * 0.16, 0.18, 0.99, 0.04, 0.36, 0.03, STEEL_D);
  return g.build();
}
