// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Транспорт и логика: рельсы, станция, депо грузовиков, дронопорт, логические блоки.
// У логических блоков сигнальная лампа — там, где свечение (0, 0.83, 0); у рельсов — колея как у отводов (x ±0.26).
import type { BDef } from '../buildings';
import { C, GeoBuilder, bolts, hazard, railing, pipe, cabinet, louver, plate, beacon } from './kit';

const TIE = 0x5a3e28, BALLAST = 0x6e665c;
function rail() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.98, 0.05, 0.98, BALLAST);
  for (let i = 0; i < 10; i++) g.blob(-0.42 + (i % 5) * 0.21, 0.04, -0.3 + Math.floor(i / 5) * 0.6, 0.05, (i % 3) ? 0x7a7268 : 0x5e5850, i, 0.3, 0.6, 0.2);
  g.box(0, 0.03, 0, 0.82, 0.08, 0.16, TIE); g.box(0, 0.03, 0, 0.16, 0.08, 0.82, TIE);
  for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) { g.box(x, 0.1, z, 0.14, 0.02, 0.14, C.STEEL_D); }
  return g.build();
}
function station() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.98, 0.05, 0.98, BALLAST);
  g.box(0.68, 0, 0, 0.3, 0.45, 0.98, C.STONE); g.box(0.68, 0.45, 0, 0.32, 0.05, 1.0, C.STONE_D);
  hazard(g, 0.53, 0.5, 0, 0.98, false, 0.03);
  for (const z of [-0.42, 0.42]) { g.box(0.78, 0.5, z, 0.07, 1.9, 0.07, C.STEEL_D); }
  g.box(0.6, 2.4, 0, 0.9, 0.06, 1.1, C.RED, { rotZ: -0.15 }); g.box(0.78, 2.32, 0, 0.1, 0.1, 0.92, C.STEEL_D);
  g.box(0.78, 1.55, 0, 0.04, 0.32, 0.6, C.CREAM); g.box(0.76, 1.6, 0, 0.03, 0.2, 0.5, C.BLUE_D);           // табличка
  g.box(0.78, 1.95, 0.3, 0.12, 0.2, 0.06, C.DARK); g.cyl(0.78, 2.05, 0.33, 0.07, 0.02, C.INS, 12, 'z');     // часы
  g.box(0.82, 0.5, -0.2, 0.1, 0.4, 0.5, C.WOOD_D); g.box(0.82, 0.7, -0.2, 0.12, 0.04, 0.5, C.PLANK);        // скамья
  g.box(0.7, 0.5, 0.25, 0.2, 0.22, 0.2, C.PLANK);
  return g.build();
}
function truckDepot() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.12, 1.96, C.CONC);
  g.box(0, 0.12, -0.2, 1.8, 1.7, 1.4, C.CREAM); g.box(0, 1.82, -0.2, 1.9, 0.12, 1.5, C.STEEL_D, { taper: 0.96 });
  g.box(-0.2, 0.12, 0.51, 1.1, 1.3, 0.04, C.STEEL); for (let i = 0; i < 9; i++) g.box(-0.2, 0.2 + i * 0.14, 0.535, 1.08, 0.02, 0.02, C.STEEL_D);   // рольставня
  hazard(g, -0.2, 0.12, 0.55, 1.1); g.box(-0.2, 1.45, 0.52, 1.2, 0.1, 0.06, C.YEL);
  g.box(0.72, 0.12, 0.6, 0.28, 0.9, 0.22, C.RED); g.box(0.72, 0.6, 0.715, 0.18, 0.18, 0.01, C.DARK);         // колонка
  g.box(0.86, 0.6, 0.6, 0.03, 0.2, 0.03, C.RUBBER);
  plate(g, 0.6, 1.5, 0.51, 0.4, 0.18, C.BLUE_D);
  for (let i = 0; i < 2; i++) g.cyl(-0.8, 0.12, 0.7 - i * 0.28, 0.12, 0.42, C.OLIVE, 10, 'y');
  louver(g, -0.5, 1.2, -0.91, 0.6, 0.3);
  return g.build();
}
const depotGlow = () => { const g = new GeoBuilder(); g.box(0.72, 0.62, 0.72, 0.14, 0.12, 0.005, 0x7fd8ff); return g.build(); };
function dronePort() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.98, 0.42, 0.98, C.BLUE_D, { taper: 0.94 });
  louver(g, 0, 0.1, 0.47, 0.6, 0.2);
  g.box(0, 0.42, 0, 0.98, 0.06, 0.98, C.YEL);
  g.box(0, 0.48, 0, 0.78, 0.02, 0.78, C.DARK);
  g.cyl(0, 0.49, 0, 0.3, 0.012, C.WHITE, 20, 'y'); g.cyl(0, 0.495, 0, 0.26, 0.012, C.DARK, 20, 'y');
  g.box(-0.07, 0.5, 0, 0.04, 0.01, 0.22, C.WHITE); g.box(0.07, 0.5, 0, 0.04, 0.01, 0.22, C.WHITE); g.box(0, 0.5, 0, 0.14, 0.01, 0.04, C.WHITE);   // «H»
  for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) g.box(x, 0.48, z, 0.06, 0.08, 0.06, C.STEEL_D);
  g.box(0.4, 0.48, 0.0, 0.04, 0.4, 0.04, C.STEEL); g.box(0.4, 0.86, 0.0, 0.02, 0.02, 0.18, C.STEEL_L);       // антенна
  return g.build();
}
const droneGlow = () => { const g = new GeoBuilder(); for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) g.box(x, 0.56, z, 0.05, 0.03, 0.05, C.OK); return g.build(); };

/** Логический блок: литое основание, корпус-шкафчик с цветной полосой, сигнальный фонарь сверху, кабельный ввод. */
function logic(col: number, face: (g: GeoBuilder) => void) {
  return () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.82, 0.12, 0.82, C.STEEL_D); bolts(g, -0.32, 0.1, 0.41, 0.32, 0.1, 0.41, 2);
    g.box(0, 0.12, 0, 0.62, 0.62, 0.56, C.CREAM);
    g.box(0, 0.62, 0, 0.64, 0.12, 0.58, col);
    g.box(0, 0.74, 0, 0.66, 0.04, 0.6, C.STEEL_D);
    g.cyl(0, 0.78, 0, 0.12, 0.04, C.DARK, 10, 'y');                       // основание фонаря (лампа — в свечении)
    g.cyl(0, 0.97, 0, 0.11, 0.03, C.DARK, 10, 'y');
    g.cyl(0, 0.12, -0.32, 0.05, 0.1, C.DARK, 8, 'z');                     // кабельный ввод
    face(g);
    return g.build();
  };
}
const lever = logic(C.RED, (g) => { g.box(0, 0.4, 0.29, 0.3, 0.2, 0.03, C.STEEL); g.box(0, 0.48, 0.3, 0.06, 0.06, 0.06, C.STEEL_D); g.box(0, 0.48, 0.32, 0.04, 0.3, 0.04, C.RED, { rotX: 0.6 }); });
const gate = logic(C.BLUE, (g) => { for (const x of [-0.15, 0.15]) g.box(x, 0.4, 0.285, 0.12, 0.12, 0.02, C.BRASS); g.box(0, 0.56, 0.285, 0.4, 0.04, 0.02, C.INS); });
const sensor = logic(0x4f8a5f, (g) => { g.cyl(0, 0.42, 0.28, 0.13, 0.06, C.BRASS, 12, 'z'); g.cyl(0, 0.42, 0.32, 0.08, 0.04, C.SOOT, 12, 'z'); });
const beltSensor = logic(0x8a6a3a, (g) => { g.box(0, 0.38, 0.29, 0.34, 0.12, 0.03, C.DARK); g.box(0, 0.44, 0.305, 0.3, 0.02, 0.01, C.ALARM); });
const timer = logic(0x8a4a6a, (g) => { g.cyl(0, 0.42, 0.28, 0.18, 0.03, C.INS, 16, 'z'); g.box(0, 0.42, 0.3, 0.02, 0.13, 0.01, C.DARK); g.box(0.04, 0.42, 0.3, 0.09, 0.02, 0.01, C.DARK, { rotZ: 0.4 }); });
const counter = logic(0x5a5a8a, (g) => { g.box(0, 0.42, 0.285, 0.44, 0.18, 0.02, C.DARK); for (let i = 0; i < 3; i++) g.box(-0.13 + i * 0.13, 0.43, 0.3, 0.1, 0.14, 0.01, C.INS); });
function controller() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.85, 0.12, 0.85, C.STEEL_D);
  g.box(0, 0.12, -0.05, 0.75, 1.05, 0.6, C.BLUE_D); g.box(0, 1.17, -0.05, 0.8, 0.05, 0.65, C.STEEL_D);
  g.box(0, 0.5, 0.26, 0.6, 0.52, 0.03, C.DARK);                                                       // экран
  for (let i = 0; i < 4; i++) g.box(-0.24 + i * 0.16, 0.25, 0.27, 0.1, 0.08, 0.03, [C.RED, C.YEL, 0x4f9a5a, C.BLUE][i]);   // кнопки A–D
  louver(g, 0, 0.9, 0.26, 0.5, 0.15);
  return g.build();
}
const controllerGlow = () => { const g = new GeoBuilder(); g.box(0, 0.55, 0.28, 0.54, 0.44, 0.005, 0x7fff90); return g.build(); };

export const TRANSPORT: Record<string, Partial<BDef>> = {
  rail: { model: rail }, station: { model: station },
  truck_depot: { model: truckDepot, glow: depotGlow }, drone_port: { model: dronePort, glow: droneGlow },
  lever: { model: lever }, gate: { model: gate }, sensor: { model: sensor }, beltsensor: { model: beltSensor },
  timer: { model: timer }, counter: { model: counter }, controller: { model: controller, glow: controllerGlow },
};
void railing; void pipe; void cabinet; void beacon;
