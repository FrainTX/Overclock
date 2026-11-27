// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Логистика: разделитель, сортировщик, ящик, склад, силос, пневмостанция, паропровод.
import type { BDef } from '../buildings';
import { C, GeoBuilder, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, gauge, motor, louver, chute, plate, beacon } from './kit';

/** Основание узла на ленте: стальной короб от земли до уровня ленты (модель смещена на +0.3). */
function beltNode(g: GeoBuilder) {
  g.box(0, -0.3, 0, 0.92, 0.36, 0.92, C.STEEL_D, { taper: 0.96 });
  g.box(0, 0.06, 0, 0.96, 0.06, 0.96, C.STEEL);
  for (const s of [-1, 1]) { bolts(g, -0.38, 0.0, s * 0.47, 0.38, 0.0, s * 0.47, 4); }
  for (const s of [-1, 1]) g.box(s * 0.47, -0.25, 0, 0.02, 0.22, 0.5, C.STEEL, {});           // люки
}
function splitter() {
  const g = new GeoBuilder();
  beltNode(g);
  g.box(0, 0.12, 0, 0.9, 0.06, 0.9, C.RUBBER);                                                   // резиновый стол
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.box(Math.cos(a) * 0.38, 0.12, Math.sin(a) * 0.38, 0.12, 0.3, 0.12, C.STEEL, { rotY: -a }); } // угловые стойки
  g.cyl(0, 0.18, 0, 0.2, 0.22, C.BRASS_D, 12, 'y'); ringBolts(g, 0, 0.4, 0, 0.17, 8);          // ступица
  // направляющие окна выходов с жёлтыми рамками
  for (const [x, z, r] of [[0, 0.45, 0], [0.45, 0, Math.PI / 2], [-0.45, 0, Math.PI / 2]] as [number, number, number][]) { g.box(x, 0.12, z, 0.34, 0.2, 0.04, C.HAZ, { rotY: r }); g.box(x, 0.14, z, 0.26, 0.14, 0.05, C.DARK, { rotY: r }); }
  g.box(0, 0.62, 0, 0.1, 0.08, 0.1, C.BRASS);
  return g.build();
}
const splitterSpin = () => { const g = new GeoBuilder(); for (const r of [0, Math.PI / 2]) { g.box(0, 0, 0, 0.66, 0.1, 0.05, C.BRASS, { rotY: r }); g.box(0, 0.1, 0, 0.6, 0.03, 0.08, C.BRASS_D, { rotY: r }); } g.cyl(0, 0, 0, 0.08, 0.14, C.STEEL_L, 8, 'y'); return g.build(); };

function sorter() {
  const g = new GeoBuilder();
  beltNode(g);
  g.box(0, 0.12, 0, 0.88, 0.05, 0.88, C.RUBBER);
  // корпус-сканер: арка над лентой со стеклом
  for (const s of [-1, 1]) g.box(s * 0.36, 0.12, 0, 0.12, 0.5, 0.5, C.BLUE, { taper: 0.9 });
  g.box(0, 0.62, 0, 0.86, 0.12, 0.54, C.BLUE_D);
  g.box(0, 0.5, 0.26, 0.6, 0.1, 0.02, C.GLASS);
  g.box(0, 0.74, 0, 0.3, 0.12, 0.3, C.BRASS, { taper: 0.8 });
  // заслонки выходов: вперёд — зелёная, вбок — красные
  g.box(0, 0.16, 0.42, 0.34, 0.12, 0.05, 0x4f9a5a); g.box(0.42, 0.16, 0, 0.05, 0.12, 0.34, C.RED); g.box(-0.42, 0.16, 0, 0.05, 0.12, 0.34, C.RED);
  g.box(0.3, 0.5, 0.28, 0.08, 0.08, 0.02, C.STEEL_D); plate(g, -0.22, 0.42, 0.27, 0.14, 0.06);
  return g.build();
}
const sorterGlow = () => { const g = new GeoBuilder(); g.box(0, 0.44, 0.0, 0.5, 0.012, 0.012, C.ALARM); g.box(0.3, 0.52, 0.29, 0.05, 0.05, 0.01, C.OK); return g.build(); };

function crate() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.94, 0.08, 0.94, C.TIMBER);                                                  // поддон
  for (const x of [-0.36, 0, 0.36]) g.box(x, 0.08, 0, 0.12, 0.06, 0.94, C.WOOD_D);
  g.box(0, 0.14, 0, 0.9, 0.74, 0.9, C.PLANK);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { g.box(-0.36 + i * 0.18, 0.14, s * 0.452, 0.17, 0.74, 0.012, i % 2 ? C.PLANK : C.WOOD); g.box(s * 0.452, 0.14, -0.36 + i * 0.18, 0.012, 0.74, 0.17, i % 2 ? C.WOOD : C.PLANK); }
  for (const y of [0.16, 0.5, 0.82]) for (const s of [-1, 1]) { g.box(0, y, s * 0.462, 0.94, 0.06, 0.02, C.WOOD_D); g.box(s * 0.462, y, 0, 0.02, 0.06, 0.94, C.WOOD_D); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box(sx * 0.45, 0.14, sz * 0.45, 0.05, 0.76, 0.05, C.STEEL_D);   // уголки
  g.box(0, 0.88, 0, 0.9, 0.04, 0.9, C.WOOD);                                                  // крышка
  g.box(0, 0.92, 0, 0.5, 0.02, 0.05, C.WOOD_D); g.box(0, 0.4, 0.47, 0.3, 0.16, 0.012, C.CREAM);  // трафарет
  return g.build();
}

function warehouse() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 2.96, 0.2, 2.96, C.CONC); g.box(0, 0.2, 1.3, 2.9, 0.04, 0.4, C.CONC_D);         // пандус
  // стены из досок по брусовому каркасу
  for (const [x, z] of [[-1.42, -1.42], [1.42, -1.42], [-1.42, 1.42], [1.42, 1.42]]) g.box(x, 0.2, z, 0.16, 2.5, 0.16, C.TIMBER);
  for (const s of [-1, 1]) { g.box(0, 0.2, s * 1.42, 2.8, 2.5, 0.1, C.PLANK); g.box(s * 1.42, 0.2, 0, 0.1, 2.5, 2.8, C.WOOD); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.box(-1.3 + i * 0.325, 0.2, s * 1.48, 0.02, 2.5, 0.02, C.WOOD_D);
  for (const y of [0.9, 1.8]) for (const s of [-1, 1]) g.box(0, y, s * 1.49, 2.9, 0.08, 0.03, C.TIMBER);
  // двускатная крыша с черепицей и коньком
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.box(s * (0.12 + i * 0.25), 2.7 + (5 - i) * 0.16, 0, 0.3, 0.06, 3.2, i % 2 ? C.BRICK : C.BRICK_D, { rotZ: -s * 0.55 });
  g.box(0, 3.55, 0, 0.16, 0.12, 3.24, C.BRICK_D);
  for (const s of [-1, 1]) g.box(0, 2.7, s * 1.5, 3.0, 0.8, 0.05, C.WOOD, { taper: 0.05, taperZ: 1 });  // фронтоны
  // ворота: створки из досок с диагональю, петли; окно; фонарь
  g.box(0, 0.2, 1.5, 1.3, 1.7, 0.05, C.DARK);
  for (const s of [-1, 1]) { g.box(s * 0.33, 0.2, 1.53, 0.62, 1.66, 0.05, C.WOOD_D); g.box(s * 0.33, 0.25, 1.56, 0.06, 1.6, 0.03, C.TIMBER, { rotZ: s * 0.35 }); for (const y of [0.5, 1.5]) g.box(s * 0.6, y, 1.57, 0.14, 0.05, 0.02, C.STEEL_D); }
  g.box(0.9, 1.3, 1.5, 0.4, 0.4, 0.04, C.GLASS); g.box(0.9, 1.3, 1.52, 0.44, 0.04, 0.04, C.TIMBER); g.box(0.9, 1.48, 1.52, 0.04, 0.44, 0.04, C.TIMBER);
  plate(g, 0, 2.1, 1.53, 0.8, 0.22, C.CREAM);
  g.box(-0.9, 2.0, 1.55, 0.06, 0.06, 0.2, C.STEEL_D); g.box(-0.9, 1.92, 1.66, 0.12, 0.1, 0.12, C.BRASS);
  for (let i = 0; i < 3; i++) g.box(-1.0 + i * 0.35, 0.24, 1.9, 0.3, 0.3, 0.3, C.PLANK);                // ящики у входа
  chute(g, 0, 1.65);
  return g.build();
}
const warehouseGlow = () => { const g = new GeoBuilder(); g.box(-0.9, 1.94, 1.66, 0.09, 0.08, 0.09, C.LAMP); return g.build(); };

function silo() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.18, 1.96, C.CONC);
  for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62]]) { g.box(x, 0.18, z, 0.14, 1.5, 0.14, C.STEEL_D); g.box(x, 0.18, z, 0.3, 0.05, 0.3, C.STEEL); }
  for (const y of [0.8, 1.4]) { for (const s of [-1, 1]) { g.box(0, y, s * 0.62, 1.24, 0.06, 0.06, C.STEEL_D); g.box(s * 0.62, y, 0, 0.06, 0.06, 1.24, C.STEEL_D); } }
  g.cone(0, 1.0, 0, 0.18, 0.7, C.STEEL, 14, 0, 0.82);                                            // воронка
  g.cyl(0, 1.7, 0, 0.84, 3.6, C.CHROME, 18, 'y');                                                // гофрированный бак
  for (let i = 0; i < 12; i++) g.cyl(0, 1.85 + i * 0.29, 0, 0.86, 0.035, C.STEEL_L, 18, 'y');
  g.cone(0, 5.3, 0, 0.86, 0.6, C.STEEL, 18, 0, 0.12); g.cyl(0, 5.9, 0, 0.14, 0.12, C.STEEL_D, 10, 'y');
  // лестница-спираль: стремянка + площадка наверху с перилами
  ladder(g, 0.88, 0.0, 0.18, 5.2, Math.PI / 2);
  catwalk(g, 0.55, 5.35, 0, 0.5, 0.6); railing(g, 0.8, -0.3, 0.8, 0.3, 5.35);
  // выпуск: задвижка над лотком
  g.box(0.5, 0.6, 0.7, 0.22, 0.4, 0.22, C.STEEL_D); g.box(0.5, 0.45, 0.82, 0.2, 0.18, 0.2, C.STEEL, { rotX: 0.4 });
  plate(g, 0, 3.2, 0.86, 0.5, 0.2);
  chute(g, 0.5, 1.15);
  return g.build();
}

function pneumo() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.94, 0.12, 0.94, C.CONC);
  g.box(0, 0.12, 0, 0.84, 0.78, 0.84, C.BRASS_D, { taper: 0.92 });
  for (const y of [0.3, 0.6]) g.box(0, y, 0, 0.86, 0.04, 0.86, C.BRASS);
  bolts(g, -0.32, 0.86, 0.43, 0.32, 0.86, 0.43, 5);
  // приёмная камера с дверцей и стеклом
  g.cyl(0, 0.5, 0.41, 0.18, 0.12, C.STEEL_D, 14, 'z'); g.cyl(0, 0.5, 0.48, 0.12, 0.02, C.GLASS, 14, 'z');
  g.box(0.2, 0.5, 0.48, 0.08, 0.04, 0.03, C.STEEL_L);
  // вертикальная пневмотруба с муфтами и компрессор сбоку
  g.cyl(0, 0.9, 0, 0.2, 0.62, C.COPPER, 12, 'y'); for (const y of [1.0, 1.3]) g.cyl(0, y, 0, 0.23, 0.05, C.BRASS, 12, 'y');
  g.cyl(0, 1.52, 0, 0.27, 0.08, C.BRASS, 12, 'y');
  motor(g, -0.3, 0.3, -0.3, 0.1, 0.26, 'z');
  gauge(g, 0.3, 0.7, 0.43, 0.06);
  return g.build();
}
const pneumoGlow = () => { const g = new GeoBuilder(); g.box(0.3, 0.32, 0.43, 0.05, 0.05, 0.01, C.OK); return g.build(); };

/** Паропровод: опора с хомутом, корпус узла с фланцами и манометром-краником. */
function steamPipe() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.34, 0.05, 0.34, C.CONC);
  g.box(0, 0.05, 0, 0.1, 0.42, 0.1, C.STEEL_D); g.box(0, 0.05, 0, 0.18, 0.04, 0.18, C.STEEL);
  g.box(0, 0.38, 0, 0.3, 0.05, 0.08, C.STEEL_D);                                                 // хомут
  g.cyl(0, 0.44, 0, 0.2, 0.32, C.COPPER, 12, 'y');
  g.cyl(0, 0.42, 0, 0.23, 0.05, C.BRASS, 12, 'y'); g.cyl(0, 0.75, 0, 0.23, 0.05, C.BRASS, 12, 'y');
  ringBolts(g, 0, 0.78, 0, 0.19, 6);
  g.cyl(0, 0.8, 0, 0.05, 0.1, C.BRASS, 6, 'y'); g.box(0.05, 0.88, 0, 0.1, 0.02, 0.02, C.RED);      // краник
  return g.build();
}

export const LOGI: Record<string, Partial<BDef>> = {
  splitter: { model: splitter, spin: { geo: splitterSpin, at: [0, 0.5, 0], axis: 'y', speed: 4 } },
  sorter: { model: sorter, glow: sorterGlow }, crate: { model: crate },
  warehouse: { model: warehouse, glow: warehouseGlow }, silo: { model: silo }, pneumo: { model: pneumo, glow: pneumoGlow },
  pipe: { model: steamPipe },
};
void hazard; void louver; void pipe; void beacon;
