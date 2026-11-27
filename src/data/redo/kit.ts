// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Набор деталей для моделей построек: фундаменты, крепёж, перила, лестницы, трубопроводы, арматура,
// моторы, редукторы, шкафы, площадки. Всё строится GeoBuilder'ом; цвета — из палитры ниже (их понимает
// классификатор материалов render/matclass.ts: сталь, латунь, медь, кирпич, бетон, дерево, стекло…).
import { GeoBuilder } from '../../render/geo';

export const C = {
  STEEL: 0x7d858f, STEEL_D: 0x555b63, STEEL_L: 0x9aa2ac, IRON: 0x3a3c42, CHROME: 0xb4bcc6,
  BRASS: 0xc9973a, BRASS_D: 0x9a7128, COPPER: 0xc97b45, COPPER_D: 0xb86a3a,
  STONE: 0x8d8a86, STONE_D: 0x6f6c69, STONE_L: 0xa6a29c, CONC: 0x9a968f, CONC_D: 0x77746e,
  BRICK: 0xa8553c, BRICK_D: 0x8a4330,
  WOOD: 0x8a5c36, WOOD_D: 0x6b4426, PLANK: 0xb88a55, TIMBER: 0x5a3a22,
  DARK: 0x2c2a2e, RUBBER: 0x1b1a1a, SOOT: 0x2a2a30,
  GLASS: 0x8fd0e8, INS: 0xe8e2d4, WHITE: 0xe8eef4, CREAM: 0xe2ddd0,
  RED: 0xb8402c, HAZ: 0xe0b020, YEL: 0xd8b030,
  GREEN: 0x4f6b58, GREEN_D: 0x3a5244, OLIVE_D_SAFE: 0x435830, BLUE: 0x3f6fae, BLUE_D: 0x2e3a4a, TEAL: 0x3f8f8a, OLIVE: 0x566f3c,
  ORANGE_SAFE: 0xd8781e, FIRE: 0xff8a2a, NEON: 0x5fd8ff, LAMP: 0xfff2b0, OK: 0x7fff90, WARN: 0xffd060, ALARM: 0xff5050,
} as const;

type G = GeoBuilder;

/** Бетонный фундамент с фаской и анкерами. */
export function pad(g: G, w: number, d: number, h = 0.16, col: number = C.CONC) {
  g.box(0, 0, 0, w, h, d, col);
  g.box(0, h, 0, w - 0.06, 0.02, d - 0.06, C.CONC_D);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(sx * (w / 2 - 0.1), h, sz * (d / 2 - 0.1), 0.025, 0.04, C.STEEL_L, 6, 'y');
}
/** Ряд болтов по линии (ось z — из стены наружу). */
export function bolts(g: G, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number, axis: 'x' | 'y' | 'z' = 'z') {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; g.cyl(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, 0.022, 0.025, C.STEEL_L, 6, axis); }
}
/** Кольцо заклёпок на фланце (ось y). */
export function ringBolts(g: G, x: number, y: number, z: number, r: number, n = 8) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.035, 0.03, 0.035, C.STEEL_L); }
}
/** Жёлто-чёрная полоса. */
export function hazard(g: G, x: number, y: number, z: number, len: number, alongX = true, t = 0.03) {
  const n = Math.max(2, Math.round(len / 0.16));
  for (let i = 0; i < n; i++) { const o = -len / 2 + (i + 0.5) * (len / n); if (alongX) g.box(x + o, y, z, len / n, t, t, i % 2 ? C.HAZ : C.DARK); else g.box(x, y, z + o, t, t, len / n, i % 2 ? C.HAZ : C.DARK); }
}
/** Перила: стойки и два поручня по отрезку (x0,z0)→(x1,z1) на высоте y. */
export function railing(g: G, x0: number, z0: number, x1: number, z1: number, y: number, col: number = C.HAZ) {
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.max(2, Math.round(len / 0.6) + 1);
  for (let i = 0; i < n; i++) { const t = i / (n - 1); g.box(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, 0.035, 0.55, 0.035, col); }
  for (const h of [0.27, 0.53]) g.box((x0 + x1) / 2, y + h, (z0 + z1) / 2, len, 0.03, 0.03, col, { rotY: -a });
}
/** Вертикальная лестница (стремянка) у стены: низ y0, высота h; rotY — куда смотрит. */
export function ladder(g: G, x: number, z: number, y0: number, h: number, rotY = 0) {
  const dx = Math.cos(rotY) * 0.18, dz = -Math.sin(rotY) * 0.18;
  g.box(x - dx, y0, z - dz, 0.035, h, 0.035, C.STEEL_D); g.box(x + dx, y0, z + dz, 0.035, h, 0.035, C.STEEL_D);
  for (let y = 0.25; y < h; y += 0.28) g.box(x, y0 + y, z, 0.4, 0.025, 0.025, C.STEEL_L, { rotY });
}
/** Площадка-решётка с бортиком на высоте y. */
export function catwalk(g: G, x: number, y: number, z: number, w: number, d: number) {
  g.box(x, y - 0.05, z, w, 0.05, d, C.STEEL_D);
  for (let i = 0; i < Math.round(w / 0.12); i++) g.box(x - w / 2 + 0.06 + i * 0.12, y, z, 0.025, 0.012, d - 0.02, C.STEEL_L);
}
/** Прямой отрезок трубы между двумя точками по одной оси, с фланцами на концах. */
export function pipe(g: G, a: [number, number, number], b: [number, number, number], r = 0.07, col: number = C.COPPER, flange = true) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(d[0], d[1], d[2]);
  const axis: 'x' | 'y' | 'z' = Math.abs(d[0]) > Math.abs(d[1]) && Math.abs(d[0]) > Math.abs(d[2]) ? 'x' : Math.abs(d[1]) > Math.abs(d[2]) ? 'y' : 'z';
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
  if (axis === 'y') g.cyl(mx, Math.min(a[1], b[1]), mz, r, len, col, 8, 'y'); else g.cyl(mx, my, mz, r, len, col, 8, axis);
  if (!flange) return;
  for (const p of [a, b]) {
    if (axis === 'y') g.cyl(p[0], p[1] - 0.02, p[2], r * 1.45, 0.04, C.BRASS, 8, 'y');
    else g.cyl(p[0], p[1], p[2], r * 1.45, 0.04, C.BRASS, 8, axis);
  }
}
/** Колено трубы: шар-муфта. */
export function elbow(g: G, x: number, y: number, z: number, r = 0.07, col: number = C.COPPER) { g.blob(x, y, z, r * 1.35, col, 3, 0.04, 1, 0.08); }
/** Штурвал вентиля (ось z — от стены). */
export function handwheel(g: G, x: number, y: number, z: number, r = 0.12, col: number = C.RED, axis: 'x' | 'z' = 'z') {
  g.cyl(x, y, z, r, 0.025, col, 10, axis);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; if (axis === 'z') g.box(x, y - r, z, 0.02, r * 2, 0.02, col, { rotZ: a }); else g.box(x, y - r, z, 0.02, r * 2, 0.02, col, { rotX: a }); }
  g.cyl(x, y, z, 0.03, 0.08, C.STEEL_D, 6, axis);
}
/** Манометр на стене (ось z). */
export function gauge(g: G, x: number, y: number, z: number, r = 0.1) {
  g.cyl(x, y, z, r, 0.05, C.BRASS, 12, 'z'); g.cyl(x, y, z + 0.02, r * 0.8, 0.03, C.INS, 12, 'z');
  g.box(x + r * 0.2, y - 0.01, z + 0.04, r * 0.55, 0.015, 0.01, C.RED, { rotZ: 0.6 });
}
/** Электромотор: оребрённый корпус, лапы, клеммная коробка, вал по оси. */
export function motor(g: G, x: number, y: number, z: number, r = 0.16, len = 0.42, axis: 'x' | 'z' = 'x', col: number = C.BLUE_D) {
  g.cyl(x, y, z, r, len, col, 12, axis);
  for (let i = 0; i < 5; i++) { const t = -len / 2 + 0.06 + i * ((len - 0.12) / 4); if (axis === 'x') g.cyl(x + t, y, z, r * 1.08, 0.025, col, 12, 'x'); else g.cyl(x, y, z + t, r * 1.08, 0.025, col, 12, 'z'); }
  g.box(x, y - r - 0.06, z, axis === 'x' ? len * 0.8 : r * 1.8, 0.06, axis === 'x' ? r * 1.8 : len * 0.8, C.STEEL_D);
  g.box(x, y + r - 0.02, z, 0.12, 0.1, 0.12, col, { shade: 1.1 });
  if (axis === 'x') g.cyl(x + len / 2 + 0.05, y, z, 0.035, 0.12, C.CHROME, 6, 'x'); else g.cyl(x, y, z + len / 2 + 0.05, 0.035, 0.12, C.CHROME, 6, 'z');
}
/** Редуктор: коробка с рёбрами и крышкой на болтах. */
export function gearbox(g: G, x: number, y: number, z: number, w = 0.36, h = 0.3, d = 0.3, col: number = C.STEEL_D) {
  g.box(x, y, z, w, h, d, col); g.box(x, y + h, z, w + 0.04, 0.04, d + 0.04, C.STEEL);
  for (const s of [-1, 1]) g.box(x + s * (w / 2 + 0.01), y + 0.03, z, 0.02, h - 0.06, d * 0.7, col, { shade: 0.85 });
  bolts(g, x - w / 2 + 0.04, y + h + 0.04, z + d / 2, x + w / 2 - 0.04, y + h + 0.04, z + d / 2, 4, 'y');
}
/** Шкаф управления (индикаторы — отдельно, в свечении). rotY — куда смотрит дверца. */
export function cabinet(g: G, x: number, z: number, w = 0.42, h = 1.1, d = 0.28, rotY = 0, col: number = C.CREAM) {
  g.box(x, 0, z, w + 0.02, 0.06, d + 0.02, C.DARK, { rotY });
  g.box(x, 0.06, z, w, h, d, col, { rotY });
  g.box(x, h + 0.06, z, w + 0.04, 0.04, d + 0.04, C.GREEN_D, { rotY });
  const fx = Math.sin(rotY) * (d / 2 + 0.005), fz = Math.cos(rotY) * (d / 2 + 0.005);
  g.box(x + fx, 0.12, z + fz, w * 0.88, h * 0.85, 0.01, col, { rotY, shade: 0.92 });
  g.box(x + fx * 1.05 + Math.cos(rotY) * w * 0.33, 0.5, z + fz * 1.05 - Math.sin(rotY) * w * 0.33, 0.03, 0.12, 0.03, C.STEEL_D, { rotY });
}
/** Вентиляционная решётка (жалюзи) на плоскости z = const. */
export function louver(g: G, x: number, y: number, z: number, w: number, h: number, col: number = C.STEEL_D) {
  g.box(x, y, z, w + 0.04, h + 0.04, 0.02, C.STEEL);
  for (let i = 0; i < Math.round(h / 0.06); i++) g.box(x, y + 0.03 + i * 0.06, z + 0.01, w, 0.025, 0.03, col, { rotX: 0.5 });
}
/** Двутавровая балка вдоль оси (от a до b по x или z) на высоте y. */
export function ibeam(g: G, x0: number, z0: number, x1: number, z1: number, y: number, col: number = C.STEEL_D, h = 0.16) {
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  g.box(x, y, z, len, 0.03, 0.12, col, { rotY: -a }); g.box(x, y + h - 0.03, z, len, 0.03, 0.12, col, { rotY: -a }); g.box(x, y, z, len, h, 0.03, col, { rotY: -a, shade: 0.9 });
}
/** Балка-брус от точки a до точки b (любое направление), сечение t×t: раскосы, подкосы, тяги. */
export function beam(g: G, a: [number, number, number], b: [number, number, number], t: number, col: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
  if (L < 1e-4) return;
  const th = Math.acos(Math.max(-1, Math.min(1, dy / L))), ph = Math.atan2(dz, dx);
  g.box(a[0], a[1], a[2], t, L, t, col, { rotZ: -th, rotY: -ph });
}
/** Плоская полоса шириной w и толщиной t от точки a до точки b (лента транспортёра, настил, жёлоб): ширина — горизонтальна. */
export function strip(g: G, a: [number, number, number], b: [number, number, number], w: number, t: number, col: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], dh = Math.hypot(dx, dz), L = Math.hypot(dh, dy);
  if (L < 1e-4) return;
  g.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - t / 2, (a[2] + b[2]) / 2, w, t, L, col, { rotX: -Math.atan2(dy, dh), rotY: Math.atan2(dx, dz) });
}
/** Конвейер от a к b: лента, борта, ролики. */
export function conveyor(g: G, a: [number, number, number], b: [number, number, number], w = 0.3) {
  strip(g, a, b, w, 0.05, C.RUBBER);
  const dx = b[0] - a[0], dz = b[2] - a[2], dh = Math.hypot(dx, dz) || 1, nx = -dz / dh * (w / 2 + 0.02), nz = dx / dh * (w / 2 + 0.02);
  for (const s of [-1, 1]) strip(g, [a[0] + nx * s, a[1] + 0.03, a[2] + nz * s], [b[0] + nx * s, b[1] + 0.03, b[2] + nz * s], 0.03, 0.1, C.STEEL_D);
}
/** Решётчатая ферма-башня: 4 пояса от (±s0) внизу до (±s1) вверху, распорки и крестовые раскосы на гранях. */
export function lattice(g: G, y0: number, y1: number, s0: number, s1: number, levels: number, col: number, t = 0.06, brace: number = C.STEEL_D) {
  const S = (y: number) => s0 + (s1 - s0) * ((y - y0) / (y1 - y0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(g, [sx * s0, y0, sz * s0], [sx * s1, y1, sz * s1], t * 1.5, col);
  for (let k = 0; k <= levels; k++) {
    const y = y0 + ((y1 - y0) * k) / levels, s = S(y);
    for (const sz of [-1, 1]) beam(g, [-s, y, sz * s], [s, y, sz * s], t, col);
    for (const sx of [-1, 1]) beam(g, [sx * s, y, -s], [sx * s, y, s], t, col);
    if (k === levels) break;
    const yn = y0 + ((y1 - y0) * (k + 1)) / levels, sn = S(yn);
    for (const sz of [-1, 1]) { beam(g, [-s, y, sz * s], [sn, yn, sz * sn], t * 0.7, brace); beam(g, [s, y, sz * s], [-sn, yn, sz * sn], t * 0.7, brace); }
    for (const sx of [-1, 1]) { beam(g, [sx * s, y, -s], [sx * sn, yn, sn], t * 0.7, brace); beam(g, [sx * s, y, s], [sx * sn, yn, -sn], t * 0.7, brace); }
  }
}
/** Вертикальная колонна-двутавр. */
export function column(g: G, x: number, z: number, y: number, h: number, col: number = C.STEEL_D) {
  g.box(x, y, z, 0.14, h, 0.03, col); g.box(x, y, z, 0.03, h, 0.14, col, { shade: 0.9 }); g.box(x, y, z, 0.2, 0.03, 0.2, C.STEEL);
}
/** Лоток выхода продукции (как раньше — сюда кладёт изделия видимое производство). */
export function chute(g: G, x: number, z: number) {
  g.box(x, 0.2, z, 0.52, 0.04, 0.36, C.STEEL_D);
  g.box(x, 0.24, z - 0.17, 0.52, 0.06, 0.02, C.STEEL);
  for (const s of [-1, 1]) g.box(x + s * 0.25, 0.2, z, 0.03, 0.14, 0.36, C.STEEL, { taper: 0.9 });
  g.box(x, 0.06, z, 0.4, 0.14, 0.04, C.STEEL_D);
}
/** Дымовая труба из кирпича/металла с оголовком и обручами. */
export function stack(g: G, x: number, z: number, y: number, h: number, r = 0.18, col: number = C.BRICK, metal = false) {
  if (metal) { g.cyl(x, y, z, r, h, col, 10, 'y'); for (let i = 1; i < h / 0.5; i++) g.cyl(x, y + i * 0.5, z, r * 1.08, 0.04, C.STEEL_D, 10, 'y'); g.cyl(x, y + h, z, r * 1.3, 0.08, C.STEEL_D, 10, 'y'); g.cyl(x, y + h + 0.08, z, r * 0.9, 0.05, C.SOOT, 10, 'y'); }
  else { g.box(x, y, z, r * 2.2, h, r * 2.2, col, { taper: 0.88 }); for (let i = 1; i < h / 0.6; i++) g.box(x, y + i * 0.6, z, r * 2.25 * (1 - 0.12 * i * 0.6 / h), 0.05, r * 2.25 * (1 - 0.12 * i * 0.6 / h), C.STEEL_D); g.box(x, y + h, z, r * 2.3, 0.1, r * 2.3, C.BRICK_D); g.box(x, y + h + 0.1, z, r * 1.6, 0.03, r * 1.6, C.SOOT); }
}
/** Сигнальный фонарь-маяк на крыше (стекло — в свечении). */
export function beacon(g: G, x: number, y: number, z: number) { g.cyl(x, y, z, 0.07, 0.04, C.DARK, 8, 'y'); g.cyl(x, y + 0.04, z, 0.06, 0.1, 0xff7a3a, 8, 'y'); }
/** Табличка (рамка + поле). */
export function plate(g: G, x: number, y: number, z: number, w: number, h: number, col: number = C.CREAM) { g.box(x, y, z, w + 0.03, h + 0.03, 0.015, C.STEEL_D); g.box(x, y + 0.015, z + 0.008, w, h, 0.01, col); }

export { GeoBuilder };
