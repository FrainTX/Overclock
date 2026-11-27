// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Классы материалов построек: по цвету грани шейдер решает, как она выглядит —
// шероховатость, металличность, фактура (кладка, волокна, шлифовка), свечение.
// Известные цвета палитры размечены вручную, остальные — по оттенку/насыщенности/яркости.

export const M = {
  Paint: 0, // крашеный металл/панели
  Iron: 1, // голая сталь, чугун
  Brass: 2, // латунь, золото
  Copper: 3, // медь, медные трубы
  Stone: 4, // тёсаный камень
  Concrete: 5, // бетон
  Brick: 6, // кирпич
  Wood: 7, // дерево, доски
  Glass: 8, // стекло
  Dark: 9, // резина, воронёный металл, сажа
  Hot: 10, // огонь, раскалённое, неон, лампы — светится, когда машина работает
  Cloth: 11, // ткань, керамика, изоляция, эмаль
  Skin: 12, // кожа лица и рук (персонаж)
  Leather: 13, // выделанная кожа: ремни, сапоги, перчатки
  Hair: 14, // волосы, борода
  Fabric: 15, // ткань одежды: саржа, сукно
} as const;
export type M = number;

const KNOWN: Record<number, M> = {
  // металлы
  0x7d858f: M.Iron, 0x555b63: M.Iron, 0x9aa2ac: M.Iron, 0x3a3c42: M.Dark, 0x8e98a4: M.Iron, 0x8a929c: M.Iron, 0x8a8e96: M.Iron, 0x6d747e: M.Iron,
  0x7f8b96: M.Paint, 0x5c6670: M.Paint, 0xa9b4be: M.Paint, 0xd8dde4: M.Paint, 0x6a7480: M.Iron,
  0xc9973a: M.Brass, 0x9a7128: M.Brass, 0xd8b048: M.Brass,
  0xc97b45: M.Copper, 0xb86a3a: M.Copper,
  // камень, бетон, кирпич
  0x8d8a86: M.Stone, 0x6f6c69: M.Stone, 0x6f6c68: M.Stone, 0xa6a29c: M.Stone,
  0x9a968f: M.Concrete, 0x77746e: M.Concrete,
  0xa8553c: M.Brick, 0x8a4330: M.Brick,
  // дерево
  0x8a5c36: M.Wood, 0x6b4426: M.Wood, 0xb88a55: M.Wood, 0x5a3a22: M.Wood, 0x7a5232: M.Wood, 0xc9b88a: M.Wood,
  // стекло
  0x9fd8ee: M.Glass, 0x9fd8ec: M.Glass, 0x8fd0e8: M.Glass,
  // тёмное
  0x2c2a2e: M.Dark, 0x2a2c33: M.Dark, 0x2a2a30: M.Dark, 0x1b1a1a: M.Dark, 0x3a3634: M.Dark, 0x2e3a4a: M.Paint, 0x0e0c0b: M.Dark,
  // светящееся
  0xff8a2a: M.Hot, 0x5fd8ff: M.Hot, 0x78ff5a: M.Hot, 0xfff2b0: M.Hot, 0x7fff90: M.Hot, 0x7fd8a8: M.Glass,
  // ткань, керамика, эмаль
  0xe8e0cc: M.Cloth, 0xd8d0bc: M.Cloth, 0xe8e2d4: M.Cloth, 0xf0eadc: M.Cloth, 0xd8d4cc: M.Cloth, 0xe8eef4: M.Cloth, 0xf2efe6: M.Cloth,
  // краска
  0xb8402c: M.Paint, 0xd8b030: M.Paint, 0xe0b020: M.Paint, 0x3f6fae: M.Paint, 0x3f8f8a: M.Paint, 0x2f6f6b: M.Paint, 0x566f3c: M.Paint, 0x435830: M.Paint,
  0xb23a28: M.Paint, 0x8f2c1e: M.Paint, 0xd23a2a: M.Paint, 0x8a3a2a: M.Cloth, 0x7a4fc0: M.Paint, 0x3c2a5c: M.Paint, 0x3f7fbf: M.Glass,
};

const cache = new Map<number, M>();
/** Временное правило (сборка персонажа: свои цвета кожи, волос, костюма). */
let OVR: ((hex: number) => M | undefined) | null = null;
export function withMatOverride<T>(fn: (hex: number) => M | undefined, body: () => T): T {
  const prev = OVR; OVR = fn;
  try { return body(); } finally { OVR = prev; }
}
/** Класс материала по цвету грани. */
export function matClass(hex: number): M {
  if (OVR) { const o = OVR(hex); if (o !== undefined) return o; }
  return baseClass(hex);
}
/** Класс по палитре и оттенку (без временных правил). */
export function baseClass(hex: number): M {
  let m = cache.get(hex);
  if (m !== undefined) return m;
  m = KNOWN[hex] ?? guess(hex);
  cache.set(hex, m);
  return m;
}

function guess(hex: number): M {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, s = mx > 0 ? (mx - mn) / mx : 0;
  let h = 0;
  if (mx !== mn) {
    if (mx === r) h = ((g - b) / (mx - mn) + 6) % 6; else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4;
    h *= 60;
  }
  // ярко и насыщенно: огонь (оранжевый), неон (циан/зелёный) — светится
  if (v > 0.92 && s > 0.55 && ((h >= 10 && h <= 45) || (h >= 90 && h <= 200))) return M.Hot;
  if (v < 0.2) return M.Dark;
  if (s < 0.13) {
    if (v > 0.82) return M.Cloth;
    // холодный серый — металл, тёплый/нейтральный — камень
    return b > r + 0.02 ? M.Iron : v < 0.32 ? M.Dark : M.Stone;
  }
  if (h >= 15 && h <= 40 && s > 0.35) {
    if (v > 0.74 && s > 0.6) return h > 32 ? M.Brass : M.Copper;
    if (v < 0.72) return M.Wood;
  }
  if (h < 15 && s > 0.45 && v < 0.72 && v > 0.4) return M.Brick;
  if (h >= 170 && h <= 210 && s < 0.5 && v > 0.75) return M.Glass;
  return M.Paint;
}
