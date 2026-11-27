// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Детали больших станций (пакет «Энергетика»): стальные каркасы, обшивка с окнами, лестницы, градирня,
// дымовая труба, трансформатор, турбинные корпуса, пульты. Плюс геометрия органов управления и приборов,
// которые двигаются отдельно (рычаги, кнопки, стрелки, лампы).
// Правило: любая деталь опирается на что-то (фундамент, балку, стену) — ничего не висит в воздухе.
import { GeoBuilder } from '../../../render/geo';
import { C, beam, bolts, railing, hazard, motor } from '../../redo/kit';

export type G = GeoBuilder;
export const mk = (f: (g: G) => void) => () => { const g = new GeoBuilder(); f(g); return g.build(); };

/** Цвета энергетики. */
export const E = {
  CLAD: 0x8c99a6, CLAD_D: 0x6f7b88, CLAD_L: 0xa9b4bf, BLUEG: 0x4c6a8c, TURB: 0x3f7a6a, TURB_D: 0x2f5d51, GEN: 0x3d5f8a,
  YEL: 0xd8b030, RED: 0xb8402c, WHITE: 0xe8eef4, ROOF: 0x5b636c, FLOOR: 0x8f8c86, TILE: 0x9c9890,
  DESK: 0x46505c, DESK_L: 0x5d6976, SCREEN: 0x1a2430, INS: 0xd9d4c8, ALU: 0xb9c0c8,
};

// ───────────────────────── конструкции ─────────────────────────

/** Стальной каркас: колонны по сетке, ригели на уровнях, крестовые связи в крайних пролётах граней. */
export function frame(g: G, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, nx: number, nz: number, levels: number, col: number = C.STEEL_D, t = 0.22) {
  const xs = Array.from({ length: nx + 1 }, (_, i) => x0 + (x1 - x0) * (i / nx)), zs = Array.from({ length: nz + 1 }, (_, i) => z0 + (z1 - z0) * (i / nz));
  for (const x of xs) for (const z of zs) g.box(x, y0, z, t, y1 - y0, t, col);
  for (let l = 1; l <= levels; l++) {
    const y = y0 + ((y1 - y0) * l) / levels - 0.18;
    for (const z of zs) g.box((x0 + x1) / 2, y, z, x1 - x0 + t, 0.18, t * 0.8, col);
    for (const x of xs) g.box(x, y, (z0 + z1) / 2, t * 0.8, 0.18, z1 - z0 + t, col);
  }
  // связи: X в крайних пролётах каждой грани
  for (let l = 0; l < levels; l++) {
    const ya = y0 + ((y1 - y0) * l) / levels, yb = y0 + ((y1 - y0) * (l + 1)) / levels - 0.18;
    for (const z of [z0, z1]) for (const [a, b] of [[xs[0], xs[1]], [xs[nx - 1], xs[nx]]]) { beam(g, [a, ya, z], [b, yb, z], 0.09, col); beam(g, [b, ya, z], [a, yb, z], 0.09, col); }
    for (const x of [x0, x1]) for (const [a, b] of [[zs[0], zs[1]], [zs[nz - 1], zs[nz]]]) { beam(g, [x, ya, a], [x, yb, b], 0.09, col); beam(g, [x, ya, b], [x, yb, a], 0.09, col); }
  }
}

/** Стена из профлиста вдоль оси x (плоскость z = const) или z: рёбра, цоколь, ленты окон. side — куда смотрит лицо (±1). */
export function wall(g: G, axis: 'x' | 'z', c: number, a0: number, a1: number, y0: number, h: number, side: 1 | -1, o: { col?: number; win?: [number, number][]; plinth?: number; doors?: [number, number, number][] } = {}) {
  const col = o.col ?? E.CLAD, L = a1 - a0, mid = (a0 + a1) / 2, th = 0.14, pl = o.plinth ?? 1.0;
  const B = (p: number, y: number, w: number, hh: number, d: number, cc: number) => axis === 'x' ? g.box(p, y, c, w, hh, d, cc) : g.box(c, y, p, d, hh, w, cc);
  // цоколь из бетона и обшивка
  B(mid, y0, L, pl, th + 0.06, C.CONC);
  // обшивка по кускам: между окнами/воротами — сплошная, сами проёмы — пустые (окна вставляются)
  const holes: [number, number, number, number][] = []; // [a0, a1, y0, y1]
  for (const [wy, wh] of o.win ?? []) for (let p = a0 + 1.2; p < a1 - 1.8; p += 2.4) holes.push([p, p + 1.6, y0 + wy, y0 + wy + wh]);
  for (const [p, w, hh] of o.doors ?? []) holes.push([p - w / 2, p + w / 2, y0, y0 + hh]);
  // горизонтальные ленты обшивки между рядами проёмов
  const rows = [...new Set([y0 + pl, ...holes.flatMap((q) => [q[2], q[3]]), y0 + h])].sort((p, q) => p - q);
  for (let i = 0; i < rows.length - 1; i++) {
    const ya = rows[i], yb = rows[i + 1];
    if (yb - ya < 0.01) continue;
    const cut = holes.filter((q) => q[2] <= ya + 1e-3 && q[3] >= yb - 1e-3).sort((p, q) => p[0] - q[0]);
    let p = a0;
    for (const q of [...cut, [a1, a1, 0, 0] as [number, number, number, number]]) {
      if (q[0] - p > 0.01) B((p + q[0]) / 2, ya, q[0] - p, yb - ya, th, col);
      p = Math.max(p, q[1]);
    }
  }
  // вертикальные рёбра профлиста по лицу
  for (let p = a0 + 0.3; p < a1; p += 0.6) {
    const inHole = (y: number) => holes.some((q) => p > q[0] && p < q[1] && y > q[2] && y < q[3]);
    let ys = y0 + pl;
    for (let y = y0 + pl; y <= y0 + h + 0.01; y += 0.25) {
      const blocked = inHole(y + 0.12) || y >= y0 + h - 0.01;
      if (blocked) { if (y - ys > 0.2) axis === 'x' ? g.box(p, ys, c + side * (th / 2 + 0.02), 0.06, y - ys, 0.04, col, { shade: 0.86 }) : g.box(c + side * (th / 2 + 0.02), ys, p, 0.04, y - ys, 0.06, col, { shade: 0.86 }); ys = y + 0.25; }
    }
  }
  // окна: рама, переплёт, стекло (стекло — в плоскости стены)
  for (const q of holes) {
    const isDoor = (o.doors ?? []).some(([p, w]) => Math.abs(p - w / 2 - q[0]) < 1e-3);
    const w = q[1] - q[0], hh = q[3] - q[2], m = (q[0] + q[1]) / 2;
    if (isDoor) {
      // проём ворот: обрамление и козырёк
      B(q[0] - 0.08, q[2], 0.16, hh + 0.1, th + 0.1, C.STEEL_D); B(q[1] + 0.08, q[2], 0.16, hh + 0.1, th + 0.1, C.STEEL_D);
      B(m, q[3], w + 0.32, 0.14, th + 0.1, C.STEEL_D);
      axis === 'x' ? g.box(m, q[3] + 0.3, c + side * 0.5, w + 0.6, 0.08, 1.0, C.STEEL_D) : g.box(c + side * 0.5, q[3] + 0.3, m, 1.0, 0.08, w + 0.6, C.STEEL_D);
      continue;
    }
    B(m, q[2] - 0.06, w + 0.12, 0.06, th + 0.08, C.STEEL_L); B(m, q[3], w + 0.12, 0.06, th + 0.08, C.STEEL_D);
    B(q[0] - 0.03, q[2], 0.06, hh, th + 0.04, C.STEEL_D); B(q[1] + 0.03, q[2], 0.06, hh, th + 0.04, C.STEEL_D);
    B(m, q[2], w, hh, 0.04, C.GLASS);
    for (let k = 1; k < 4; k++) B(q[0] + (w * k) / 4, q[2], 0.035, hh, 0.07, C.STEEL_D);
    B(m, q[2] + hh / 2, w, 0.035, 0.07, C.STEEL_D);
  }
}

/** Плоская кровля с парапетом и фонарём верхнего света по оси x. */
export function roof(g: G, x0: number, x1: number, z0: number, z1: number, y: number, o: { lantern?: boolean; col?: number } = {}) {
  const w = x1 - x0, d = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  g.box(mx, y, mz, w + 0.3, 0.25, d + 0.3, o.col ?? E.ROOF);
  for (const s of [-1, 1]) { g.box(mx, y + 0.25, mz + s * (d / 2 + 0.1), w + 0.3, 0.45, 0.1, C.CONC_D); g.box(mx + s * (w / 2 + 0.1), y + 0.25, mz, 0.1, 0.45, d + 0.3, C.CONC_D); }
  if (o.lantern) {
    g.box(mx, y + 0.25, mz, w * 0.82, 0.9, 1.6, C.STEEL_D);
    g.box(mx, y + 0.35, mz - 0.81, w * 0.8, 0.6, 0.04, C.GLASS); g.box(mx, y + 0.35, mz + 0.81, w * 0.8, 0.6, 0.04, C.GLASS);
    g.box(mx, y + 1.15, mz, w * 0.84, 0.12, 1.9, o.col ?? E.ROOF);
    for (let x = x0 + 1; x < x1 - 0.5; x += 1.5) { g.box(x, y + 0.35, mz - 0.83, 0.05, 0.6, 0.05, C.STEEL_D); g.box(x, y + 0.35, mz + 0.83, 0.05, 0.6, 0.05, C.STEEL_D); }
  }
}

/** Фермы покрытия изнутри (видны из зала): нижний и верхний пояс, стойки и раскосы, по оси z через каждые step по x. */
export function trusses(g: G, x0: number, x1: number, z0: number, z1: number, y: number, step = 3, h = 1.2) {
  for (let x = x0 + step / 2; x < x1; x += step) {
    g.box(x, y - h, (z0 + z1) / 2, 0.14, 0.14, z1 - z0, C.STEEL_D); g.box(x, y - 0.16, (z0 + z1) / 2, 0.14, 0.14, z1 - z0, C.STEEL_D);
    const n = Math.max(2, Math.round((z1 - z0) / 1.5));
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n; g.box(x, y - h + 0.14, z, 0.08, h - 0.3, 0.08, C.STEEL_D);
      if (i < n) beam(g, [x, y - h + 0.14, z], [x, y - 0.16, z0 + ((z1 - z0) * (i + 1)) / n], 0.07, C.STEEL_D);
    }
  }
}

/** Лестничный марш вдоль оси x: от (x0, y0) n ступеней по 0.5 м вверх в сторону dir (±1), ширина w по z (центр zc). */
export function stairs(g: G, x0: number, zc: number, y0: number, n: number, dir: 1 | -1, w = 0.9) {
  for (let i = 0; i < n; i++) {
    const x = x0 + dir * (i + 0.5);
    g.box(x, y0, zc, 1.0, 0.5 * (i + 1), w, C.CONC_D);                     // ступень на сплошном основании
    g.box(x, y0 + 0.5 * (i + 1), zc, 1.0, 0.04, w + 0.02, C.STEEL_L);    // проступь (рифлёный лист)
    g.box(x + dir * 0.45, y0 + 0.5 * (i + 1) - 0.05, zc, 0.06, 0.06, w + 0.02, C.HAZ);   // кромка
  }
  // поручни с обеих сторон: стойки и наклонный поручень
  for (const s of [-1, 1]) {
    const z = zc + s * (w / 2 + 0.03);
    for (let i = 0; i <= n; i += 2) g.box(x0 + dir * (i + 0.5), y0 + 0.5 * Math.min(n, i + 1), z, 0.04, 0.95, 0.04, C.HAZ);
    beam(g, [x0 + dir * 0.5, y0 + 1.45, z], [x0 + dir * (n + 0.5), y0 + 0.5 * n + 0.95, z], 0.045, C.HAZ);
  }
}

/** Лестничный марш вдоль оси z: от (z0, y0) n ступеней по 0.5 м вверх в сторону dir, ширина w по x (центр xc). */
export function stairsZ(g: G, xc: number, z0: number, y0: number, n: number, dir: 1 | -1, w = 0.9) {
  for (let i = 0; i < n; i++) {
    const z = z0 + dir * (i + 0.5);
    g.box(xc, y0, z, w, 0.5 * (i + 1), 1.0, C.CONC_D);
    g.box(xc, y0 + 0.5 * (i + 1), z, w + 0.02, 0.04, 1.0, C.STEEL_L);
    g.box(xc, y0 + 0.5 * (i + 1) - 0.05, z + dir * 0.45, w + 0.02, 0.06, 0.06, C.HAZ);
  }
  for (const s of [-1, 1]) {
    const x = xc + s * (w / 2 + 0.03);
    for (let i = 0; i <= n; i += 2) g.box(x, y0 + 0.5 * Math.min(n, i + 1), z0 + dir * (i + 0.5), 0.04, 0.95, 0.04, C.HAZ);
    beam(g, [x, y0 + 1.45, z0 + dir * 0.5], [x, y0 + 0.5 * n + 0.95, z0 + dir * (n + 0.5)], 0.045, C.HAZ);
  }
}

/** Градирня гиперболическая: бетонная оболочка из колец, наклонные стойки-опоры, бассейн. */
export function coolingTower(g: G, x: number, z: number, y0: number, H: number, rb: number, rth: number, rtop: number) {
  // чаша бассейна
  g.cyl(x, y0, z, rb + 0.5, 0.5, C.CONC_D, 28, 'y');
  g.cyl(x, y0 + 0.5, z, rb + 0.25, 0.04, 0x4f7f9a, 28, 'y');
  // наклонные стойки (колоннада воздухозабора) — опираются на бортик чаши
  const n = 20, ys = y0 + 0.5, hs = 2.2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, a2 = a + Math.PI / n;
    beam(g, [x + Math.cos(a) * (rb - 0.1), ys, z + Math.sin(a) * (rb - 0.1)], [x + Math.cos(a2) * (rb - 0.15), ys + hs, z + Math.sin(a2) * (rb - 0.15)], 0.16, C.CONC);
    beam(g, [x + Math.cos(a + (2 * Math.PI) / n) * (rb - 0.1), ys, z + Math.sin(a + (2 * Math.PI) / n) * (rb - 0.1)], [x + Math.cos(a2) * (rb - 0.15), ys + hs, z + Math.sin(a2) * (rb - 0.15)], 0.16, C.CONC);
  }
  // оболочка: кольца-усечённые конусы по гиперболе r(y) = rth * sqrt(1 + ((y - yt) / a)^2)
  const yt = H * 0.78, rr = (y: number) => { const k0 = Math.sqrt(Math.max(0, (rb / rth) ** 2 - 1)), a = yt / k0; return rth * Math.sqrt(1 + ((y - yt) / a) ** 2); };
  const top = H, rt = rtop, segs = 12;
  for (let i = 0; i < segs; i++) {
    const ya = hs + (top - hs) * (i / segs), yb = hs + (top - hs) * ((i + 1) / segs);
    const ra = i === 0 ? rb - 0.15 : rr(ya), rb2 = i === segs - 1 ? rt : rr(yb);
    g.cone(x, y0 + 0.5 + ya, z, ra, yb - ya, i % 4 === 3 ? C.CONC_D : C.CONC, 28, 0, rb2);
  }
  // кромка верха и красно-белые полосы
  g.cone(x, y0 + 0.5 + top - 0.6, z, rt + 0.04, 0.6, E.RED, 28, 0, rt + 0.04);
  g.cyl(x, y0 + 0.5 + top, z, rt + 0.12, 0.12, C.CONC_D, 28, 'y');
  // внутренний бассейн видно сквозь стойки: водосборные лотки
  for (let i = 0; i < 4; i++) g.box(x, y0 + 0.45, z, 0.25, 0.1, rb * 1.8, C.CONC_D, { rotY: (i * Math.PI) / 4 });
}

/** Дымовая труба: ствол на цоколе, красно-белые полосы, площадки обслуживания, светоограждение. */
export function chimney(g: G, x: number, z: number, y0: number, h: number, r0: number, r1: number) {
  g.cyl(x, y0, z, r0 + 0.5, 1.2, C.CONC_D, 20, 'y');
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const ya = y0 + 1.2 + ((h - 1.2) * i) / segs, yb = y0 + 1.2 + ((h - 1.2) * (i + 1)) / segs;
    const ra = r0 + (r1 - r0) * (i / segs), rb = r0 + (r1 - r0) * ((i + 1) / segs);
    g.cone(x, ya, z, ra, yb - ya, i >= segs - 3 ? (i % 2 ? E.WHITE : E.RED) : C.CONC, 20, 0, rb);
  }
  for (const k of [0.45, 0.8]) {
    const y = y0 + h * k, r = r0 + (r1 - r0) * k;
    g.cyl(x, y, z, r + 0.55, 0.08, C.STEEL_D, 20, 'y');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.box(x + Math.cos(a) * (r + 0.5), y + 0.08, z + Math.sin(a) * (r + 0.5), 0.04, 0.95, 0.04, C.HAZ); beam(g, [x + Math.cos(a) * r, y - 0.6, z + Math.sin(a) * r], [x + Math.cos(a) * (r + 0.5), y, z + Math.sin(a) * (r + 0.5)], 0.05, C.STEEL_D); }
  }
  g.cyl(x, y0 + h, z, r1 + 0.06, 0.25, C.STEEL_D, 20, 'y');
  g.cyl(x, y0 + h - 0.01, z, r1 - 0.12, 0.27, C.SOOT, 20, 'y');
}

/** Силовой трансформатор: бак, радиаторы, расширитель, вводы ВН/НН, каток-рельсы, маслоприёмник. */
export function transformer(g: G, x: number, z: number, y0: number, s = 1) {
  g.box(x, y0, z, 3.6 * s, 0.25, 3.0 * s, C.CONC_D);                       // маслоприёмник
  g.box(x, y0 + 0.25, z, 3.4 * s, 0.05, 2.8 * s, 0x6b6a62);                // гравий
  for (const dx of [-0.8, 0.8]) g.box(x + dx * s, y0 + 0.3, z, 0.12, 0.1, 2.4 * s, C.STEEL_D);   // рельсы
  g.box(x, y0 + 0.4, z, 2.0 * s, 2.2 * s, 1.4 * s, C.GREEN_D);             // бак
  g.box(x, y0 + 0.4 + 2.2 * s, z, 2.1 * s, 0.1, 1.5 * s, C.GREEN_D, { shade: 1.1 });
  for (const sz of [-1, 1]) for (let i = 0; i < 5; i++) g.box(x - 0.8 * s + i * 0.4 * s, y0 + 0.65, z + sz * (0.7 * s + 0.35), 0.06, 1.7 * s, 0.6, C.GREEN_D, { shade: 0.9 });   // радиаторы
  for (const sz of [-1, 1]) { g.box(x, y0 + 0.6, z + sz * (0.7 * s + 0.02), 1.9 * s, 0.08, 0.06, C.GREEN_D); g.box(x, y0 + 2.2 * s, z + sz * (0.7 * s + 0.02), 1.9 * s, 0.08, 0.06, C.GREEN_D); }
  g.cyl(x + 0.4 * s, y0 + 2.9 * s, z - 0.4 * s, 0.25 * s, 1.2 * s, C.GREEN_D, 10, 'x');   // расширитель
  for (const dx of [0, 0.75]) g.box(x + dx * s, y0 + 2.6 * s, z - 0.4 * s, 0.08, 0.3 * s, 0.08, C.STEEL_D);
  // вводы ВН: фарфор (ребристые изоляторы)
  for (let i = 0; i < 3; i++) { const bx = x - 0.6 * s + i * 0.6 * s; for (let k = 0; k < 6; k++) g.cyl(bx, y0 + 2.7 * s + k * 0.22 * s, z + 0.3 * s, (k % 2 ? 0.1 : 0.15) * s, 0.2 * s, 0x8a4e2e, 10, 'y'); g.cyl(bx, y0 + 4.05 * s, z + 0.3 * s, 0.05, 0.25, C.CHROME, 6, 'y'); }
  // вводы НН — короткие
  for (let i = 0; i < 3; i++) g.cyl(x - 0.5 * s + i * 0.5 * s, y0 + 2.7 * s, z - 0.1 * s, 0.1 * s, 0.35 * s, 0x8a4e2e, 10, 'y');
  bolts(g, x - 0.9 * s, y0 + 2.62 * s, z + 0.75 * s, x + 0.9 * s, y0 + 2.62 * s, z + 0.75 * s, 8, 'z');
}

/** Портал ЛЭП (ячейка ОРУ): две решётчатые стойки и траверса с гирляндами изоляторов. */
export function gantry(g: G, x: number, z: number, y0: number, span: number, h: number, alongX = true) {
  for (const s of [-1, 1]) {
    const px = x + (alongX ? s * span / 2 : 0), pz = z + (alongX ? 0 : s * span / 2);
    g.box(px, y0, pz, 0.7, 0.3, 0.7, C.CONC_D);
    for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.box(px + ox, y0 + 0.3, pz + oz, 0.07, h, 0.07, C.STEEL_L);
    for (let y = y0 + 0.8; y < y0 + h; y += 0.9) { beam(g, [px - 0.2, y, pz - 0.2], [px + 0.2, y + 0.9, pz - 0.2], 0.04, C.STEEL_L); beam(g, [px - 0.2, y, pz + 0.2], [px + 0.2, y + 0.9, pz + 0.2], 0.04, C.STEEL_L); beam(g, [px - 0.2, y, pz - 0.2], [px - 0.2, y + 0.9, pz + 0.2], 0.04, C.STEEL_L); beam(g, [px + 0.2, y, pz - 0.2], [px + 0.2, y + 0.9, pz + 0.2], 0.04, C.STEEL_L); }
  }
  const L = span + 0.6;
  if (alongX) { g.box(x, y0 + 0.3 + h, z - 0.2, L, 0.35, 0.08, C.STEEL_L); g.box(x, y0 + 0.3 + h, z + 0.2, L, 0.35, 0.08, C.STEEL_L); }
  else { g.box(x - 0.2, y0 + 0.3 + h, z, 0.08, 0.35, L, C.STEEL_L); g.box(x + 0.2, y0 + 0.3 + h, z, 0.08, 0.35, L, C.STEEL_L); }
  for (let i = -1; i <= 1; i++) {
    const ix = x + (alongX ? i * span * 0.3 : 0), iz = z + (alongX ? 0 : i * span * 0.3);
    for (let k = 0; k < 6; k++) g.cyl(ix, y0 + 0.3 + h - 0.15 - k * 0.13, iz, k % 2 ? 0.06 : 0.1, 0.1, 0x8a4e2e, 8, 'y');
  }
}

/** Насосный агрегат: насос (улитка) и электромотор на общей раме вдоль оси x. */
export function pumpSet(g: G, x: number, z: number, y0: number, s = 1, col: number = E.BLUEG) {
  g.box(x, y0, z, 2.0 * s, 0.25, 0.8 * s, C.CONC_D);
  g.box(x, y0 + 0.25, z, 1.9 * s, 0.1, 0.7 * s, C.STEEL_D);
  g.cyl(x - 0.55 * s, y0 + 0.35 + 0.35 * s, z, 0.35 * s, 0.4 * s, col, 14, 'x');      // корпус насоса
  g.cyl(x - 0.55 * s, y0 + 0.35 + 0.35 * s, z + 0.3 * s, 0.14 * s, 0.6 * s, col, 10, 'z');   // напорный патрубок вбок
  g.cyl(x - 0.55 * s, y0 + 0.35 + 0.7 * s, z, 0.12 * s, 0.5 * s, col, 10, 'y');       // всас вверх
  g.cyl(x - 0.1 * s, y0 + 0.35 + 0.35 * s, z, 0.1 * s, 0.3 * s, C.STEEL, 8, 'x');     // муфта (кожух)
  motor(g, x + 0.45 * s, y0 + 0.35 + 0.3 * s, z, 0.28 * s, 0.75 * s, 'x', C.GREEN_D);
}

// ───────────────────────── пульт ─────────────────────────

/** Пульт оператора: стол-консоль с наклонной панелью, вдоль оси x, лицом к +z (оператор стоит со стороны +z). */
export function desk(g: G, x: number, z: number, y0: number, w: number) {
  g.box(x, y0, z, w, 0.78, 0.7, E.DESK);                                     // тумба
  g.box(x, y0 + 0.78, z - 0.05, w + 0.04, 0.05, 0.85, E.DESK_L);            // столешница
  g.box(x, y0 + 0.83, z - 0.32, w, 0.42, 0.06, E.DESK, { rotX: -0.45 });      // наклонная панель
  g.box(x, y0, z + 0.36, w - 0.1, 0.1, 0.04, C.DARK);                        // цоколь-ниша для ног
  hazard(g, x, y0 + 0.81, z + 0.37, w - 0.2, true, 0.02);
}
/** Основание рычага на наклонной панели (прорезь и шкала положений). */
export function leverBase(g: G, x: number, y: number, z: number, n = 2) {
  // литая плита с хромированной рамкой, прорезь кулисы, щёки шарнира, винты по углам
  g.box(x, y, z, 0.15, 0.024, 0.27, C.DARK);
  g.box(x, y + 0.024, z, 0.132, 0.005, 0.25, C.STEEL_L);
  g.box(x, y + 0.029, z, 0.118, 0.003, 0.236, 0x24272b);
  g.box(x, y + 0.03, z, 0.026, 0.004, 0.2, 0x060606);                                  // прорезь
  for (const s of [-1, 1]) { g.box(x + s * 0.03, y + 0.03, z, 0.016, 0.034, 0.05, C.STEEL_D); g.cyl(x + s * 0.03, y + 0.055, z, 0.012, 0.02, C.STEEL_L, 8, 'x'); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(x + sx * 0.058, y + 0.029, z + sz * 0.112, 0.007, 0.004, C.CHROME, 6, 'y');
  // шкала положений: зелёная метка «ВКЛ» к оператору (+z), белая — «ОТКЛ»
  for (let i = 0; i < n; i++) { const zz = z - 0.09 + (0.18 * i) / Math.max(1, n - 1); g.box(x + 0.048, y + 0.032, zz, 0.026, 0.004, 0.02, i === n - 1 ? C.OK : C.WHITE); g.box(x - 0.048, y + 0.032, zz, 0.026, 0.004, 0.02, i === n - 1 ? C.OK : C.WHITE); }
}
/** Шкала стрелочного прибора на вертикальной панели лицом к +z (стрелка — отдельно). */
export function dial(g: G, x: number, y: number, z: number, r = 0.16, red = 0.8) {
  g.cyl(x, y, z, r + 0.02, 0.05, C.DARK, 22, 'z');
  g.cyl(x, y, z + 0.012, r + 0.03, 0.026, C.CHROME, 22, 'z');                   // хромированный ободок
  g.cyl(x, y, z + 0.022, r + 0.006, 0.01, C.DARK, 22, 'z');
  g.cyl(x, y, z + 0.03, r, 0.01, E.INS, 22, 'z');
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; g.cyl(x + Math.cos(a) * (r + 0.018), y + Math.sin(a) * (r + 0.018), z + 0.03, 0.006, 0.006, C.STEEL_D, 6, 'z'); }
  g.box(x, y - r * 0.55, z + 0.036, r * 0.5, r * 0.14, 0.003, C.DARK);             // табличка единиц
  for (let i = 0; i <= 10; i++) { const a = -2.2 + (4.4 * i) / 10; g.box(x + Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82 - 0.012, z + 0.04, 0.012, 0.024, 0.005, i / 10 >= red ? C.RED : C.DARK, { rotZ: -a }); }
}

// ───────────────────────── подвижные детали (отдельная геометрия) ─────────────────────────

/** Ручка рычага: качается вокруг оси x в точке крепления; вверх — по +y. */
export const leverGeo = (knob: number = C.RED) => mk((g) => {
  g.cyl(0, 0, 0, 0.022, 0.044, C.STEEL_D, 10, 'x');                                // ступица на оси шарнира
  g.box(0, -0.012, 0, 0.026, 0.05, 0.026, C.STEEL, { taper: 0.75 });               // кулак
  g.cyl(0, 0.03, 0, 0.011, 0.23, C.CHROME, 8, 'y');                                // хромированный шток
  g.cyl(0, 0.22, 0, 0.016, 0.035, C.STEEL_L, 8, 'y');                              // втулка-фиксатор
  g.cyl(0, 0.255, 0, 0.012, 0.03, C.CHROME, 8, 'y');
  g.blob(0, 0.31, 0, 0.044, knob, 2, 0.015, 1.05, 0.12);                           // бакелитовая шаровая ручка
});
/** Кнопка-грибок: ход по z (утапливается). */
export const buttonGeo = (col: number) => mk((g) => {
  const lt = (((Math.min(255, ((col >> 16) & 255) * 1.35 + 30) | 0) << 16) | ((Math.min(255, ((col >> 8) & 255) * 1.35 + 30) | 0) << 8) | (Math.min(255, (col & 255) * 1.35 + 30) | 0));
  g.cyl(0, 0, 0.012, 0.074, 0.024, C.CHROME, 18, 'z');                              // хромированный ободок
  g.cyl(0, 0, 0.026, 0.063, 0.006, C.DARK, 18, 'z');
  g.cyl(0, 0, 0.042, 0.056, 0.03, col, 18, 'z');                                    // колпачок
  g.cyl(0, 0, 0.06, 0.044, 0.008, col, 18, 'z');                                    // скруглённый верх
  g.cyl(0, 0.012, 0.064, 0.02, 0.003, lt, 12, 'z');                                 // блик
});
/** Стрелка прибора: вращается вокруг z, ноль — вертикально вверх. */
export const needleGeo = (r = 0.15, col: number = C.RED) => mk((g) => {
  g.box(0, 0, 0.045, 0.014, r * 0.88, 0.005, col, { taper: 0.25 });                // остриё
  g.box(0, -0.045, 0.045, 0.024, 0.045, 0.005, col);                                 // противовес
  g.cyl(0, 0, 0.047, 0.018, 0.012, C.DARK, 10, 'z'); g.cyl(0, 0, 0.053, 0.008, 0.004, C.CHROME, 8, 'z');
});
/** Лампа-индикатор (светящаяся). */
export const lampGeo = (col: number, r = 0.035) => mk((g) => { g.cyl(0, 0, 0.008, r, 0.018, col, 16, 'z'); g.cyl(0, 0, 0.02, r * 0.82, 0.008, col, 16, 'z'); g.cyl(0, 0, 0.026, r * 0.55, 0.005, col, 12, 'z'); });
/** Штурвал задвижки: вращается вокруг z. */
export const wheelGeo = (r = 0.22, col: number = C.RED) => mk((g) => {
  g.cyl(0, 0, 0, r, 0.04, col, 16, 'z');
  for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.03, r * 2, 0.03, col, { rotZ: (i * Math.PI) / 3, cy: true });
  g.cyl(0, 0, 0, 0.05, 0.1, C.STEEL_D, 8, 'z');
});

/** Подшипник/корпус с полумуфтами (для валов, которые видно крутящимися). */
export function shaftCoupling(g: G, r = 0.22, len = 0.5) {
  g.cyl(0, 0, 0, r * 0.45, len, C.CHROME, 12, 'x');
  for (const s of [-1, 1]) g.cyl(s * len * 0.32, 0, 0, r, 0.08, C.STEEL, 14, 'x');
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.box(0, Math.cos(a) * r * 0.8 - 0.02, Math.sin(a) * r * 0.8, len * 0.7, 0.04, 0.04, C.STEEL_L); }
}

export { railing, hazard, beam, bolts };
