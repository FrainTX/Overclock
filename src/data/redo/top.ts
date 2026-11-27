// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Вершина: стартовый стол и мегапроект-ускоритель (остальные постройки вершины уже подробные).
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, lattice, pad, bolts, hazard, railing, ladder, catwalk, pipe, cabinet, louver, chute, plate, beacon } from './kit';

/** Стартовый стол: бетонная площадка с газоотводным лотком, башня обслуживания с фермами, шаровые баки, молниеотводы. */
function launchPad() {
  const g = new GeoBuilder();
  pad(g, 5.96, 5.96, 0.3, C.CONC);
  g.box(0, 0.3, 0, 2.2, 0.06, 2.2, C.CONC_D);
  g.box(0, 0.32, 0, 1.4, 0.04, 1.4, C.SOOT);                                                          // газоотвод
  for (let i = 0; i < 7; i++) g.box(-0.6 + i * 0.2, 0.36, 0, 0.06, 0.04, 1.3, C.STEEL_D);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { g.box(s * 0.62, 0.3, t * 0.62, 0.3, 0.35, 0.3, C.STEEL_D); }   // опоры ракеты
  hazard(g, 0, 0.31, 1.15, 2.3); hazard(g, 0, 0.31, -1.15, 2.3); hazard(g, 1.15, 0.31, 0, 2.3, false); hazard(g, -1.15, 0.31, 0, 2.3, false);
  // башня обслуживания
  g.box(-1.9, 0.3, 0, 1.0, 0.1, 1.0, C.STEEL_D);
  for (let i = 0; i < 4; i++) { const y = 2.0 + i * 1.8; catwalk(g, -1.2, y, 0, 0.9, 0.5); railing(g, -1.6, 0.25, -0.75, 0.25, y); beam(g, [-1.45, y + 0.6, 0], [-0.75, y - 0.1, 0], 0.05, C.RED); }  // фермы обслуживания
  ladder(g, -2.38, 0, 0.4, 7.8, -Math.PI / 2);
  g.box(-1.9, 8.4, 0, 1.1, 0.12, 1.1, C.STEEL_D); beacon(g, -1.9, 8.52, 0);
  beam(g, [-1.9, 8.5, 0], [-0.6, 8.9, 0], 0.08, C.RED);                                               // кран-укосина
  // шаровые баки горючего и окислителя
  for (const [x, z, col] of [[1.9, -1.9, C.STEEL_L], [1.9, 1.9, C.CHROME]] as [number, number, number][]) {
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) beam(g, [x + dx, 0.3, z + dz], [x + dx * 0.5, 1.2, z + dz * 0.5], 0.08, C.STEEL_D);
    g.blob(x, 1.75, z, 0.75, col, 3, 0.01, 1, 0.05); ladder(g, x - 0.8, z, 0.3, 2.2, Math.PI / 2);
    pipe(g, [x - 0.7, 0.6, z], [0.9, 0.6, z * 0.4], 0.08, C.STEEL, false);
  }
  // молниеотводы по углам площадки
  for (const [x, z] of [[-2.7, -2.7], [2.7, 2.7], [-2.7, 2.7]]) { g.cyl(x, 0.3, z, 0.06, 8.6, C.STEEL, 8, 'y'); g.cone(x, 8.9, z, 0.06, 0.3, C.STEEL_D, 8); }
  // бункер управления
  g.box(2.0, 0.3, 0.0, 1.2, 0.8, 1.0, C.CONC_D); g.box(2.0, 1.1, 0, 1.3, 0.1, 1.1, C.CONC); g.box(1.39, 0.5, 0, 0.02, 0.3, 0.6, C.GLASS);
  chute(g, -0.5, 3.15);
  return g.build();
}
// башня — общей геометрией с моделью (решётка строится в отдельном GeoBuilder и вливается при сборке)
function launchPadFull() {
  const a = launchPad();
  const t = new GeoBuilder();
  lattice(t, 0.4, 8.4, 0.45, 0.45, 10, C.RED, 0.08, C.STEEL_D);
  const tg = t.build(); tg.translate(-1.9, 0, 0);
  return mergeGeo(a, tg);
}
const launchGlow = () => { const g = new GeoBuilder(); g.box(1.38, 0.5, 0, 0.005, 0.26, 0.56, 0x7fd8ff); beacon(g, -1.9, 8.52, 0); return g.build(); };

/** Ускоритель: кольцевой тоннель на опорах с магнитами, детектор в центре, пульт, градирни охлаждения. */
function megaproject() {
  const g = new GeoBuilder();
  pad(g, 6.96, 6.96, 0.25, C.CONC);
  const R = 2.7, N = 24;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R, a2 = ((i + 1) / N) * Math.PI * 2;
    beam(g, [x, 0.9, z], [Math.cos(a2) * R, 0.9, Math.sin(a2) * R], 0.42, C.WHITE);                   // тоннель
    g.box(x, 0.25, z, 0.25, 0.45, 0.25, C.CONC_D);                                                        // опора
    if (i % 2 === 0) g.box(x, 0.62, z, 0.6, 0.55, 0.6, C.BLUE, { rotY: -a });                         // магнит
  }
  // детектор в центре
  g.cyl(0, 0.25, 0, 1.0, 1.6, C.STEEL_L, 20, 'y'); for (const y of [0.6, 1.1, 1.6]) g.cyl(0, y, 0, 1.05, 0.08, C.YEL, 20, 'y');
  g.cyl(0, 1.85, 0, 0.7, 0.3, C.STEEL, 20, 'y'); g.cyl(0, 2.15, 0, 0.3, 0.4, C.DARK, 12, 'y');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; beam(g, [Math.cos(a) * 1.0, 0.25, Math.sin(a) * 1.0], [Math.cos(a) * 1.25, 1.5, Math.sin(a) * 1.25], 0.08, C.STEEL_D); }
  catwalk(g, 0, 1.9, 1.2, 1.6, 0.4); railing(g, -0.8, 1.4, 0.8, 1.4, 1.9); ladder(g, 1.0, 1.25, 0.25, 1.65, Math.PI / 2);
  // пульт и охлаждение
  g.box(-2.6, 0.25, 2.6, 1.3, 1.1, 1.1, C.CREAM); g.box(-2.6, 1.35, 2.6, 1.4, 0.08, 1.2, C.STEEL_D); g.box(-2.6, 0.7, 3.16, 0.9, 0.4, 0.02, C.GLASS);
  for (const [x, z] of [[2.7, -2.7], [2.7, 2.7]]) { g.cone(x, 0.25, z, 0.5, 1.6, C.CONC, 14, 0, 0.34); g.cyl(x, 1.85, z, 0.36, 0.1, C.CONC_D, 14, 'y'); }
  pipe(g, [2.2, 0.5, -2.7], [1.0, 0.5, -0.6], 0.07, C.STEEL, false);
  cabinet(g, -1.3, -2.9, 0.6, 1.3, 0.3, 0, C.BLUE_D);
  plate(g, -2.6, 1.1, 3.16, 0.6, 0.14, C.BLUE_D);
  return g.build();
}
const megaGlow = () => { const g = new GeoBuilder(); g.box(-2.6, 0.71, 3.17, 0.86, 0.36, 0.005, 0x7fd8ff); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.box(Math.cos(a) * 2.7, 0.92, Math.sin(a) * 2.7, 0.12, 0.04, 0.12, 0x7fe8ff); } return g.build(); };

import type * as THREE from 'three';
import { BufferGeometry, Float32BufferAttribute } from 'three';
/** Склеить геометрии (одинаковые атрибуты GeoBuilder). */
function mergeGeo(...gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['surf', 4], ['mtl', 1]] as [string, number][]) {
    const arr: number[] = [];
    for (const g of gs) { const a = g.getAttribute(name); if (a) arr.push(...(a.array as Float32Array)); else arr.push(...new Array(g.getAttribute('position').count * n).fill(0)); }
    out.setAttribute(name, new Float32BufferAttribute(arr, n));
  }
  out.computeBoundingSphere();
  return out;
}

export const TOP: Record<string, Partial<BDef>> = {
  launch_pad: { model: launchPadFull, glow: launchGlow },
  megaproject: { model: megaproject, glow: megaGlow },
};
void bolts; void louver;
