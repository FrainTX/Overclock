// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Оборона: стены (во всю ширину клетки по X — соседние смыкаются), ворота, турели (головы — на прежних шарнирах),
// катушка Теслы, громоотвод.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, bolts, hazard, ladder, plate, beacon } from './kit';

function wallWood() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.12, 0.5, C.STONE_D);
  for (let i = 0; i < 5; i++) { const x = -0.4 + i * 0.2, h = 1.8 + ((i * 7) % 3) * 0.08; g.cyl(x, 0.08, 0, 0.1, h, i % 2 ? C.WOOD : C.WOOD_D, 8, 'y'); g.cone(x, 0.08 + h, 0, 0.1, 0.26, C.TIMBER, 8); }
  for (const y of [0.5, 1.4]) { g.box(0, y, -0.12, 1.0, 0.1, 0.06, C.TIMBER); for (let i = 0; i < 5; i++) g.cyl(-0.4 + i * 0.2, y + 0.05, -0.15, 0.025, 0.02, C.IRON, 6, 'z'); }
  beam(g, [-0.3, 0.12, -0.55], [-0.3, 1.2, -0.12], 0.08, C.TIMBER);                                           // подпорка
  return g.build();
}
function wallGate() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.06, 0.5, C.STONE_D);
  for (const s of [-1, 1]) { g.box(s * 0.44, 0.06, 0, 0.12, 2.35, 0.22, C.TIMBER); g.cone(s * 0.44, 2.41, 0, 0.1, 0.18, C.TIMBER, 4, Math.PI / 4); }
  g.box(0, 2.0, 0, 1.0, 0.12, 0.18, C.TIMBER);
  for (const s of [-1, 1]) {                                                                                   // створки
    for (let i = 0; i < 3; i++) g.box(s * (0.1 + i * 0.1), 0.12, 0.0, 0.09, 1.75, 0.06, i % 2 ? C.WOOD : C.WOOD_D);
    g.box(s * 0.2, 0.4, 0.04, 0.36, 0.08, 0.03, C.IRON); g.box(s * 0.2, 1.5, 0.04, 0.36, 0.08, 0.03, C.IRON);
    beam(g, [s * 0.36, 0.45, 0.06], [s * 0.04, 1.5, 0.06], 0.05, C.TIMBER);
  }
  g.box(0.04, 0.9, 0.07, 0.04, 0.12, 0.03, C.BRASS);
  return g.build();
}
function wallStone() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.28, 0.66, C.STONE_D);
  for (let r = 0; r < 4; r++) {
    const y = 0.28 + r * 0.44, cuts = r % 2 ? [[-0.5, -0.17], [-0.17, 0.17], [0.17, 0.5]] : [[-0.5, 0], [0, 0.5]];
    cuts.forEach(([a, b], k) => g.box((a + b) / 2, y, 0, b - a - 0.025, 0.42, 0.56 - (r * 0.02), [C.STONE, C.STONE_L, C.STONE_D][(r + k) % 3]));
  }
  g.box(0, 2.04, 0, 1.0, 0.06, 0.6, C.STONE_D);
  for (const x of [-0.3, 0.3]) g.box(x, 2.1, 0, 0.34, 0.3, 0.56, C.STONE);                                    // зубцы
  return g.build();
}
function wallSteel() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.15, 0.5, C.CONC);
  for (const s of [-1, 1]) { g.box(s * 0.47, 0.15, 0, 0.06, 2.45, 0.3, C.STEEL_D); g.box(s * 0.47, 0.15, 0, 0.16, 2.45, 0.05, C.STEEL_D); }
  for (let r = 0; r < 3; r++) { const y = 0.18 + r * 0.8; g.box(0, y, 0, 0.9, 0.76, 0.12, C.STEEL, { shade: 0.95 + r * 0.04 }); for (const z of [-0.065, 0.065]) bolts(g, -0.38, y + 0.06, z, 0.38, y + 0.06, z, 6, 'z'); }
  g.box(0, 2.58, 0, 1.0, 0.04, 0.32, C.STEEL_D); hazard(g, 0, 0.17, 0.27, 1.0);
  return g.build();
}
function wallConcrete() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.25, 0.6, C.CONC_D);
  g.box(0, 0.25, 0, 0.98, 2.2, 0.4, C.CONC, { taperZ: 0.85 });
  for (const s of [-1, 1]) g.box(0, 0.25, s * 0.2, 0.02, 2.2, 0.01, C.CONC_D);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.cyl(-0.3 + i * 0.3, 1.3, s * 0.19, 0.02, 0.01, C.STEEL_D, 6, 'z');   // стяжки опалубки
  g.box(0, 2.45, 0, 1.0, 0.1, 0.38, C.CONC_D); for (let i = 0; i < 3; i++) g.box(-0.3 + i * 0.3, 2.55, 0, 0.03, 0.08, 0.03, C.STEEL_D);   // выпуски арматуры
  return g.build();
}
function wallFerro() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.3, 0.72, C.CONC_D);
  g.box(0, 0.3, 0, 0.98, 2.3, 0.56, C.CONC, { taperZ: 0.8 });
  for (const y of [0.8, 1.6]) for (const s of [-1, 1]) g.box(0, y, s * 0.25, 1.0, 0.1, 0.03, C.STEEL_D);
  hazard(g, 0, 0.3, 0.37, 1.0, true, 0.06);
  g.box(0, 2.6, 0, 1.0, 0.2, 0.46, C.STEEL_D);
  return g.build();
}
function gateSteel() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.08, 0.5, C.CONC);
  for (const s of [-1, 1]) { g.box(s * 0.45, 0.08, 0, 0.1, 2.5, 0.3, C.STEEL_D); }
  g.box(0, 2.3, 0, 1.0, 0.3, 0.3, C.STEEL_D); hazard(g, 0, 2.3, 0.16, 1.0, true, 0.05);
  g.box(0, 0.1, 0.0, 0.8, 2.1, 0.08, C.STEEL);                                                               // полотно
  for (let i = 0; i < 6; i++) g.box(0, 0.25 + i * 0.33, 0.05, 0.78, 0.04, 0.02, C.STEEL_D);
  g.box(0.3, 0.9, 0.06, 0.05, 0.2, 0.03, C.STEEL_L);
  beacon(g, 0.45, 2.6, 0);
  return g.build();
}
function wallGlass() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.25, 0.45, C.CONC);
  for (const s of [-1, 1]) g.box(s * 0.47, 0.25, 0, 0.06, 2.3, 0.2, C.STEEL_D);
  g.box(0, 0.25, 0, 0.9, 0.08, 0.2, C.STEEL_D); g.box(0, 2.47, 0, 1.0, 0.1, 0.22, C.STEEL_D);
  g.box(0, 0.33, 0, 0.88, 2.14, 0.08, C.GLASS); g.box(0, 1.35, 0, 0.9, 0.05, 0.12, C.STEEL_D);
  return g.build();
}
function wallBrick() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.0, 0.2, 0.5, C.STONE_D);
  for (let r = 0; r < 12; r++) { const o = r % 2 ? 0.125 : 0; for (let i = -1; i < 4; i++) { const x0 = Math.max(-0.5, -0.5 + i * 0.25 + o), x1 = Math.min(0.5, -0.5 + (i + 1) * 0.25 + o); if (x1 - x0 < 0.05) continue; g.box((x0 + x1) / 2, 0.2 + r * 0.17, 0, x1 - x0 - 0.015, 0.155, 0.4, (r + i) % 3 ? C.BRICK : C.BRICK_D); } }
  g.box(0, 2.24, 0, 1.0, 0.1, 0.48, C.STONE_L);                                                              // карниз
  return g.build();
}
function wallSandbag() {
  const g = new GeoBuilder();
  for (let r = 0; r < 5; r++) { const o = r % 2 ? 0.17 : 0; for (let i = -1; i < 3; i++) { const x = -0.33 + i * 0.34 + o; if (x < -0.45 || x > 0.45) continue; g.blob(x, 0.12 + r * 0.24, (r % 2) * 0.03, 0.2, r % 2 ? 0xa8946a : 0x9a8660, r * 7 + i, 0.12, 0.55, 0.1, true); } }
  return g.build();
}

/** Основание турели: бетонная тумба, лестничка, ящик с патронами, поворотный круг. */
function turretBase(col: number, ammo = true) {
  return () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.94, 0.16, 0.94, C.CONC);
    g.box(0, 0.16, 0, 0.7, 0.4, 0.7, col, { taper: 0.85 }); bolts(g, -0.25, 0.3, 0.32, 0.25, 0.3, 0.32, 3);
    g.cyl(0, 0.56, 0, 0.32, 0.12, C.STEEL_D, 14, 'y');
    hazard(g, 0, 0.16, 0.36, 0.7);
    if (ammo) { g.box(0.32, 0.16, -0.32, 0.22, 0.22, 0.18, C.OLIVE); g.box(0.32, 0.38, -0.32, 0.24, 0.03, 0.2, C.STEEL_D); }
    return g.build();
  };
}
const steamHead = () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.5, 0.36, 0.56, C.BRASS); g.box(0, 0.36, -0.05, 0.38, 0.1, 0.38, C.BRASS_D); bolts(g, -0.2, 0.3, 0.29, 0.2, 0.3, 0.29, 4); g.cyl(0, 0.2, 0.55, 0.07, 0.75, C.STEEL_D, 10, 'z'); g.cyl(0, 0.2, 0.92, 0.09, 0.06, C.BRASS, 10, 'z'); g.cyl(-0.27, 0.18, -0.1, 0.08, 0.3, C.COPPER, 10, 'z'); return g.build(); };
const mgHead = () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.54, 0.38, 0.6, C.OLIVE); g.box(0, 0.38, -0.08, 0.42, 0.08, 0.4, C.STEEL_D); for (const x of [-0.09, 0.09]) { g.cyl(x, 0.2, 0.62, 0.045, 0.8, C.STEEL_D, 8, 'z'); g.cyl(x, 0.2, 0.95, 0.06, 0.12, C.DARK, 8, 'z'); } g.box(0.3, 0.1, 0, 0.1, 0.18, 0.3, C.BRASS_D); return g.build(); };
const laserHeadT = () => { const g = new GeoBuilder(); g.box(0, -0.1, 0, 0.42, 0.42, 0.5, C.WHITE); g.cyl(0, 0.1, 0.4, 0.1, 0.5, C.STEEL_L, 12, 'z'); g.cyl(0, 0.1, 0.66, 0.12, 0.05, C.STEEL_D, 12, 'z'); for (const s of [-1, 1]) g.box(s * 0.24, -0.05, 0, 0.06, 0.3, 0.4, C.STEEL_D); return g.build(); };
const rocketHead = () => { const g = new GeoBuilder(); g.box(0, -0.1, 0, 0.9, 0.18, 0.9, C.OLIVE); for (const s of [-1, 1]) { g.box(s * 0.32, 0.08, 0, 0.42, 0.42, 0.9, C.OLIVE_D_SAFE); for (let i = 0; i < 4; i++) g.cyl(s * 0.32 + ((i % 2) - 0.5) * 0.2, 0.18 + Math.floor(i / 2) * 0.2, 0.46, 0.07, 0.02, C.DARK, 8, 'z'); } g.box(0, 0.1, -0.2, 0.18, 0.3, 0.3, C.STEEL_D); return g.build(); };

function laserBase() { const g = new GeoBuilder(); g.box(0, 0, 0, 0.94, 0.16, 0.94, C.CONC); g.cyl(0, 0.16, 0, 0.3, 1.0, C.STEEL_L, 14, 'y'); for (const a of [0, 2.1, 4.2]) beam(g, [Math.cos(a) * 0.42, 0.16, Math.sin(a) * 0.42], [Math.cos(a) * 0.22, 0.9, Math.sin(a) * 0.22], 0.06, C.STEEL_D); g.cyl(0, 1.16, 0, 0.36, 0.1, C.STEEL_D, 14, 'y'); hazard(g, 0, 0.16, 0.42, 0.9); return g.build(); }
function rocketBase() { const g = new GeoBuilder(); g.box(0, 0, 0, 1.94, 0.2, 1.94, C.CONC); g.box(0, 0.2, 0, 1.3, 0.9, 1.3, C.OLIVE, { taper: 0.8 }); g.cyl(0, 1.1, 0, 0.5, 0.2, C.STEEL_D, 16, 'y'); hazard(g, 0, 0.21, 0.97, 1.9); for (let i = 0; i < 3; i++) g.cyl(-0.7 + i * 0.25, 0.2, 0.75, 0.08, 0.6, C.OLIVE, 8, 'y'); plate(g, 0, 0.6, 0.6, 0.3, 0.1, C.HAZ); return g.build(); }

function tesla() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.94, 0.2, 0.94, C.CONC);
  g.cyl(0, 0.2, 0, 0.38, 0.32, C.BLUE_D, 12, 'y');
  for (let i = 0; i < 6; i++) { g.cyl(0, 0.52 + i * 0.28, 0, 0.21 - i * 0.012, 0.1, C.INS, 12, 'y'); g.cyl(0, 0.62 + i * 0.28, 0, 0.13, 0.18, C.COPPER, 12, 'y'); }
  g.cyl(0, 2.3, 0, 0.08, 0.35, C.COPPER, 8, 'y');
  g.blob(0, 2.85, 0, 0.32, C.CHROME, 7, 0.02, 0.55, 0.06);                                                    // тороид
  for (const [x, z] of [[-0.38, 0], [0.38, 0], [0, 0.38], [0, -0.38]]) beam(g, [x, 0.2, z], [x * 0.5, 0.8, z * 0.5], 0.06, C.STEEL_D);
  hazard(g, 0, 0.2, 0.45, 0.9);
  return g.build();
}
const teslaGlow = () => { const g = new GeoBuilder(); g.blob(0, 2.85, 0, 0.34, 0x9fd8ff, 7, 0.1, 0.5, 0.1); return g.build(); };

function lightningRod() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.7, 0.18, 0.7, C.CONC);
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) beam(g, [x, 0.18, z], [x * 0.2, 5.4, z * 0.2], 0.05, C.STEEL);
  for (let k = 0; k < 7; k++) { const y = 0.7 + k * 0.7, s = 0.25 - y * 0.04; beam(g, [-s, y, -s], [s, y, -s], 0.03, C.STEEL_D); beam(g, [-s, y, s], [s, y, s], 0.03, C.STEEL_D); beam(g, [-s, y, -s], [-s, y, s], 0.03, C.STEEL_D); beam(g, [s, y, -s], [s, y, s], 0.03, C.STEEL_D); }
  g.cyl(0, 5.4, 0, 0.04, 0.95, C.COPPER, 8, 'y'); g.cone(0, 6.35, 0, 0.05, 0.1, C.COPPER, 8);
  for (let i = 0; i < 3; i++) g.cyl(0, 5.6 + i * 0.2, 0, 0.12, 0.03, C.INS, 10, 'y');
  g.box(0.3, 0.18, 0.3, 0.02, 0.1, 0.02, C.COPPER); beam(g, [0.04, 5.4, 0.0], [0.3, 0.2, 0.3], 0.025, C.COPPER);   // токоотвод
  ladder(g, 0.0, 0.26, 0.18, 4.0, 0);
  return g.build();
}

export const DEFENSE: Record<string, Partial<BDef>> = {
  wall_wood: { model: wallWood }, wall_gate: { model: wallGate }, wall_stone: { model: wallStone }, wall_steel: { model: wallSteel },
  wall_concrete: { model: wallConcrete }, wall_ferro: { model: wallFerro }, gate_steel: { model: gateSteel }, wall_glass: { model: wallGlass },
  wall_brick: { model: wallBrick }, wall_sandbag: { model: wallSandbag },
  turret_steam: { model: turretBase(C.BRASS_D), spin: { geo: steamHead, at: [0, 0.78, 0], axis: 'y', speed: 0 } },
  turret_elec: { model: turretBase(C.OLIVE), spin: { geo: mgHead, at: [0, 0.78, 0], axis: 'y', speed: 0 } },
  laser_turret: { model: laserBase, spin: { geo: laserHeadT, at: [0, 1.5, 0], axis: 'y', speed: 0 } },
  rocket_turret: { model: rocketBase, spin: { geo: rocketHead, at: [0, 1.6, 0], axis: 'y', speed: 0 } },
  tesla: { model: tesla, glow: teslaGlow }, lightning_rod: { model: lightningRod },
};
