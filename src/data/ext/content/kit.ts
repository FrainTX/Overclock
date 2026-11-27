// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Набор деталей для моделей построек: основание, корпус с панелями, бункер, труба, манометр, вал, окна.
// Все размеры — в метрах, (0,0,0) — центр основания постройки на земле.
import * as THREE from 'three';
import { GeoBuilder } from '../../../render/geo';

export const C = {
  STONE: 0x8d8a86, STONE_D: 0x6f6c69, STONE_L: 0xa6a29c, BRICK: 0xa8553c, BRICK_D: 0x8a4330,
  COPPER: 0xc97b45, BRASS: 0xc9973a, BRASS_D: 0x9a7128, IRON: 0x7d858f, IRON_D: 0x555b63, IRON_L: 0x9aa2ac,
  WOOD: 0x8a5c36, WOOD_D: 0x6b4426, PLANK: 0xb88a55, DARK: 0x2c2a2e, RED: 0xb8402c, CLOTH: 0xe8e0cc,
  E_BLUE: 0x3f6fae, E_DARK: 0x2e3a4a, GLASS: 0x9fd8ee, YEL: 0xd8b030, GREEN: 0x4f8a3a, GREEN_D: 0x3a6a2a,
  SOIL: 0x5a3e26, CONC: 0x9a968f, CONC_D: 0x77746e, HT: 0xd8dde4, HT_D: 0x6a7480, NEON: 0x5fd8ff, WHITE: 0xf2efe6,
  TEAL: 0x3f8f8a, ORANGE: 0xd86a2a, PURPLE: 0x7a4ab0,
};

/** Основание: плита с бортиком. */
export function base(g: GeoBuilder, w: number, d: number, col = C.STONE_D, top = C.STONE) {
  g.box(0, 0, 0, w - 0.04, 0.22, d - 0.04, col);
  g.box(0, 0.22, 0, w - 0.2, 0.06, d - 0.2, top);
}
/** Корпус-шкаф с рёбрами и панелью. */
export function cabinet(g: GeoBuilder, x: number, y: number, z: number, w: number, h: number, d: number, col: number, trim = C.IRON_D) {
  g.box(x, y, z, w, h, d, col);
  g.box(x, y + h, z, w + 0.06, 0.06, d + 0.06, trim);
  for (const s of [-1, 1]) g.box(x + s * (w / 2 - 0.03), y, z + d / 2 + 0.005, 0.05, h, 0.03, trim);
  g.box(x, y + h * 0.55, z + d / 2 + 0.01, w * 0.5, h * 0.3, 0.02, mul(col, 0.78));
}
/** Бункер-воронка сверху. */
export function hopper(g: GeoBuilder, x: number, y: number, z: number, r: number, h: number, col = C.IRON) {
  g.cone(x, y, z, r * 0.35, h, col, 4, Math.PI / 4, r);   // расширяется кверху
  g.box(x, y + h, z, r * 1.45, 0.08, r * 1.45, mul(col, 0.8));
}
/** Труба-дымоход. */
export function chimney(g: GeoBuilder, x: number, y: number, z: number, r: number, h: number, col = C.BRICK) {
  g.cyl(x, y, z, r, h, col, 8);
  g.cyl(x, y + h, z, r * 1.2, 0.14, mul(col, 0.7), 8);
}
/** Круглый манометр на стене (лицом к +z). */
export function gauge(g: GeoBuilder, x: number, y: number, z: number, r = 0.1) {
  g.cyl(x, y, z, r, 0.04, C.BRASS, 10, 'z');
  g.cyl(x, y, z + 0.022, r * 0.8, 0.01, 0xf0eadc, 10, 'z');
  g.box(x, y - 0.01, z + 0.03, 0.012, r * 0.75, 0.01, C.RED, { rotZ: 0.6 });
}
/** Ряд окон на фасаде +z. */
export function windows(g: GeoBuilder, x0: number, x1: number, y: number, z: number, n: number, h = 0.3, col = C.GLASS) {
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0); g.box(x, y, z, (x1 - x0) / n * 0.6, h, 0.03, col); }
}
/** Горизонтальная труба вдоль x на высоте y. */
export function pipeX(g: GeoBuilder, x0: number, x1: number, y: number, z: number, r = 0.08, col = C.COPPER) {
  g.cyl((x0 + x1) / 2, y, z, r, Math.abs(x1 - x0), col, 8, 'x');
}
/** Предупредительная полоса по периметру. */
export function stripe(g: GeoBuilder, w: number, d: number, y = 0.28) {
  for (const s of [-1, 1]) { g.box(0, y, s * (d / 2 - 0.14), w - 0.3, 0.02, 0.08, C.YEL); g.box(s * (w / 2 - 0.14), y, 0, 0.08, 0.02, d - 0.3, C.YEL); }
}
export function mul(c: number, k: number) { return (Math.min(255, Math.round(((c >> 16) & 255) * k)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * k)) << 8) | Math.min(255, Math.round((c & 255) * k)); }
/** Перекрасить готовую модель (тиры): множители по каналам. */
export function tint(base0: () => THREE.BufferGeometry, k: [number, number, number]) {
  return () => { const g = base0(), c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.min(1, c.getX(i) * k[0]), Math.min(1, c.getY(i) * k[1]), Math.min(1, c.getZ(i) * k[2])); return g; };
}
export const MK2: [number, number, number] = [0.86, 0.98, 1.16];
export const MK3: [number, number, number] = [0.78, 0.9, 1.3];
export function build(fn: (g: GeoBuilder) => void) { return () => { const g = new GeoBuilder(); fn(g); return g.build(); }; }
