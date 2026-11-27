// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Производство»: машины Mk IV («Автоматизированные линии») и Mk V («Квантовое производство»).
// Строятся в afterBuildings от моделей Mk III: перекраска + свои детали (шкаф управления с экраном, маяк — Mk IV;
// светящиеся кольца-катушки и кристалл — Mk V). Для постройки нужны детали качества ★ (Mk IV) и ★★ (Mk V).
import * as THREE from 'three';
import { GeoBuilder } from '../../../render/geo';
import type { BDef } from '../../buildings';
import type { ResearchDef } from '../../research';

type K = [number, number, number];
const MK2: K = [0.86, 0.98, 1.16], MK3: K = [0.78, 0.9, 1.3];
export const MK4: K = [1.28, 1.06, 0.58];   // латунь-золото
export const MK5: K = [1.05, 0.78, 1.35];   // фиолет

/** Перекраска геометрии (цвет вершин × k). */
function tint(base: () => THREE.BufferGeometry, k: K) {
  return () => {
    const g = base(), c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.min(1, c.getX(i) * k[0]), Math.min(1, c.getY(i) * k[1]), Math.min(1, c.getZ(i) * k[2]));
    return g;
  };
}
/** Склейка неиндексированных геометрий GeoBuilder (position/color/uv/normal). */
function merge(...gs: (THREE.BufferGeometry | undefined)[]): THREE.BufferGeometry {
  const list = gs.filter((g): g is THREE.BufferGeometry => !!g);
  const out = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['color', 3], ['uv', 2], ['normal', 3], ['surf', 4], ['mtl', 1]] as [string, number][]) {
    const arr: number[] = [];
    for (const g of list) { const a = g.getAttribute(name); if (a) arr.push(...(a.array as Float32Array)); else arr.push(...new Array(g.getAttribute('position').count * n).fill(0)); }
    out.setAttribute(name, new THREE.Float32BufferAttribute(arr, n));
  }
  out.computeBoundingSphere();
  return out;
}

const DARK = 0x2a2c33, STEEL = 0x8e98a4, GOLD = 0xd8b048, HAZ = 0xe0b020, VIO = 0x7a4fc0, VIO_D = 0x3c2a5c, WHITE = 0xe8eef4;
/** Детали тира поверх модели: (w, d, h) — размер площадки и высота модели. */
function extras(tier: 4 | 5, w: number, d: number, h: number) {
  const g = new GeoBuilder(), x0 = -w / 2, z0 = -d / 2;
  if (tier === 4) {
    // шкаф ЧПУ в заднем левом углу: корпус, латунная окантовка, экран; полосатая плита у входа; маяк на стойке справа
    g.box(x0 + 0.24, 0, z0 + 0.22, 0.36, 1.1, 0.3, DARK);
    g.box(x0 + 0.24, 1.1, z0 + 0.22, 0.4, 0.05, 0.34, GOLD);
    g.box(x0 + 0.24, 0.55, z0 + 0.38, 0.26, 0.02, 0.02, GOLD);
    for (let i = 0; i < 4; i++) g.box(x0 + 0.14 + i * 0.22, 0, d / 2 - 0.08, 0.11, 0.03, 0.12, i % 2 ? DARK : HAZ);
    g.box(w / 2 - 0.16, 0, z0 + 0.16, 0.06, h + 0.25, 0.06, STEEL);
    g.box(w / 2 - 0.16, h + 0.25, z0 + 0.16, 0.14, 0.06, 0.14, GOLD);
  } else {
    // Mk V: тёмная база с кольцами-катушками на углах, мачта с кристаллом
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = sx * (w / 2 - 0.18), z = sz * (d / 2 - 0.18);
      g.cyl(x, 0, z, 0.12, 0.7, VIO_D, 8, 'y');
      for (let i = 0; i < 3; i++) g.cyl(x, 0.12 + i * 0.2, z, 0.17, 0.06, STEEL, 10, 'y');
    }
    g.box(x0 + 0.24, 0, z0 + 0.22, 0.36, 1.2, 0.3, VIO_D);
    g.box(x0 + 0.24, 1.2, z0 + 0.22, 0.4, 0.05, 0.34, WHITE);
    g.box(w / 2 - 0.16, 0, z0 + 0.16, 0.05, h + 0.35, 0.05, WHITE);
  }
  return g.build();
}
/** Свечение деталей тира (видно, пока машина работает). */
function extrasGlow(tier: 4 | 5, w: number, d: number, h: number) {
  const g = new GeoBuilder(), x0 = -w / 2, z0 = -d / 2;
  if (tier === 4) {
    g.box(x0 + 0.24, 0.62, z0 + 0.375, 0.24, 0.3, 0.02, 0x7fe8a8);              // экран
    g.box(w / 2 - 0.16, h + 0.31, z0 + 0.16, 0.1, 0.1, 0.1, 0x7fff90);          // маяк
  } else {
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = sx * (w / 2 - 0.18), z = sz * (d / 2 - 0.18);
      for (let i = 0; i < 3; i++) g.cyl(x, 0.18 + i * 0.2, z, 0.135, 0.03, 0xc890ff, 10, 'y');
    }
    g.box(x0 + 0.24, 0.66, z0 + 0.375, 0.24, 0.34, 0.02, 0xd8a8ff);              // экран
    g.cone(w / 2 - 0.16, h + 0.35, z0 + 0.16, 0.14, 0.32, 0xe0b8ff, 6, 0, 0);   // кристалл
  }
  return g.build();
}

function mkTier(BUILDINGS: Record<string, BDef>, def: (d: BDef) => void, id: string, from: string, tier: 4 | 5, slots: number, extra: Partial<BDef>) {
  const b = BUILDINGS[from];
  if (!b) return;
  const k = tier === 4 ? MK4 : MK5, belt = b.kind === 'belt';
  const [w, d] = b.size, h = b.height;
  const model = belt ? tint(b.model, k) : () => merge(tint(b.model, k)(), extras(tier, w, d, h));
  const glow = belt ? b.glow : () => merge(b.glow ? tint(b.glow, k)() : undefined, extrasGlow(tier, w, d, h));
  def({
    ...b, id, machine: b.machine ?? from, power: belt ? b.power : 'elec', steam: undefined, smoke: undefined,
    model, glow, spin: b.spin ? { ...b.spin, geo: tint(b.spin.geo, k), speed: b.spin.speed * (tier === 4 ? 1.4 : 1.8) } : undefined,
    anims: b.anims?.map((a) => ({ ...a, geo: tint(a.geo, k), speed: a.speed * (tier === 4 ? 1.4 : 1.8), moveSpeed: (a.moveSpeed ?? 2) * (tier === 4 ? 1.4 : 1.8) })),
    slots: belt ? undefined : slots, tintK: belt ? k : undefined, height: belt ? b.height : h + 0.4,
    smog: b.smog !== undefined ? b.smog * (tier === 4 ? 0.6 : 0.3) : undefined,
    ...extra,
  });
}

export function addTiers(BUILDINGS: Record<string, BDef>, def: (d: BDef) => void) {
  const T = (id: string, from: string, tier: 4 | 5, slots: number, extra: Partial<BDef>) => mkTier(BUILDINGS, def, id, from, tier, slots, extra);
  // Mk IV: ★-детали
  T('ind_furnace', 'arc_furnace', 4, 4, { name: 'Индукционная печь', desc: 'Печь Mk IV: в 4 раза быстрее каменной, 4 слота модулей. 120 кВт. Для постройки нужны детали отличного качества ★.', kw: 120, speed: 4, price: 26000, craft: [['mechanism_q', 2], ['motor_q', 2], ['steel_beam', 4], ['processor', 2]] });
  T('hyd_press', 'e_press', 4, 4, { name: 'Гидропресс', desc: 'Пресс Mk IV: в 3.6 раза быстрее парового, 4 слота модулей. 90 кВт.', kw: 90, speed: 3.6, price: 24000, craft: [['mechanism_q', 2], ['motor_q', 2], ['steel_beam', 4], ['processor', 1]] });
  T('cnc_lathe', 'e_lathe', 4, 4, { name: 'Станок с ЧПУ', desc: 'Токарный станок Mk IV: в 3.6 раза быстрее, 4 слота модулей. 90 кВт.', kw: 90, speed: 3.6, price: 24000, craft: [['mechanism_q', 2], ['motor_q', 1], ['processor', 2], ['steel_ingot', 10]] });
  T('robo_assembler', 'e_assembler', 4, 4, { name: 'Роботизированная линия', desc: 'Сборщик Mk IV: в 3.4 раза быстрее стенда, 4 слота модулей. 160 кВт.', kw: 160, speed: 3.4, price: 32000, craft: [['robot_arm_q', 2], ['mechanism_q', 2], ['processor', 4], ['steel_beam', 4]] });
  T('deep_drill', 'e_drill', 4, 4, { name: 'Глубинный бур', desc: 'Бур Mk IV: в 5 раз быстрее парового, 4 слота модулей. 140 кВт.', kw: 140, speed: 5, price: 28000, craft: [['mechanism_q', 3], ['motor_q', 2], ['steel_beam', 6], ['bearing_q', 4]] });
  T('belt4', 'belt3', 4, 0, { name: 'Конвейер Mk IV', desc: 'Скоростная лента: 6 клеток/с. Рама — с отличными шестернями ★.', belt: 6, price: 300, craft: [['steel_ingot', 1], ['gear_q', 1], ['plastic', 1]] });
  // Mk V: ★★-детали и сверхпроводники
  T('plasma_furnace', 'arc_furnace', 5, 5, { name: 'Плазменная печь', desc: 'Печь Mk V: в 6.5 раза быстрее каменной, 5 слотов модулей. 320 кВт. Нужны детали идеального качества ★★.', kw: 320, speed: 6.5, price: 90000, craft: [['robot_arm_p', 1], ['processor_p', 2], ['superconductor', 6], ['steel_beam', 6]] });
  T('mag_press', 'e_press', 5, 5, { name: 'Магнитный пресс', desc: 'Пресс Mk V: в 5.8 раза быстрее парового, 5 слотов модулей. 260 кВт.', kw: 260, speed: 5.8, price: 85000, craft: [['robot_arm_p', 1], ['processor_p', 1], ['superconductor', 8], ['steel_beam', 6]] });
  T('laser_lathe', 'e_lathe', 5, 5, { name: 'Лазерный токарный станок', desc: 'Токарный станок Mk V: в 5.8 раза быстрее, 5 слотов модулей. 260 кВт.', kw: 260, speed: 5.8, price: 85000, craft: [['robot_arm_p', 1], ['processor_p', 2], ['superconductor', 6], ['steel_ingot', 16]] });
  T('nano_assembler', 'e_assembler', 5, 5, { name: 'Наносборщик', desc: 'Сборщик Mk V: в 5.5 раза быстрее стенда, 5 слотов модулей. 420 кВт.', kw: 420, speed: 5.5, price: 120000, craft: [['robot_arm_p', 2], ['processor_p', 4], ['superconductor', 10], ['carbon_fiber_q', 4]] });
  T('laser_drill', 'e_drill', 5, 5, { name: 'Лазерный бур', desc: 'Бур Mk V: в 8 раз быстрее парового, 5 слотов модулей. 380 кВт.', kw: 380, speed: 8, price: 95000, craft: [['robot_arm_p', 1], ['processor_p', 2], ['superconductor', 8], ['bearing_p', 4]] });
  T('belt5', 'belt3', 5, 0, { name: 'Конвейер Mk V', desc: 'Магнитная лента: 9 клеток/с.', belt: 9, price: 800, craft: [['steel_ingot', 1], ['bearing_q', 1], ['superconductor', 1]] });
  // ленты Mk II и Mk III тоже получают свой цвет рамы — тир видно издалека
  if (BUILDINGS.belt2) BUILDINGS.belt2.tintK ??= MK2;
  if (BUILDINGS.belt3) BUILDINGS.belt3.tintK ??= MK3;
}

export const TIER_RESEARCH: ResearchDef[] = [
  { era: 'modern', id: 'mk4_lines', name: 'Автоматизированные линии', desc: 'Машины Mk IV: индукционная печь, гидропресс, станок с ЧПУ, роботизированная линия, глубинный бур и конвейер Mk IV. 4 слота модулей. Для постройки нужны детали отличного качества ★ — ставьте модули качества и подавайте качественное сырьё.', col: 3, row: 200, money: 60000, sci: { modern: 60, heavy: 20 }, req: ['robotics', 'automation2'], buildings: ['ind_furnace', 'hyd_press', 'cnc_lathe', 'robo_assembler', 'deep_drill', 'belt4'] },
  { era: 'modern', id: 'mk5_quantum', name: 'Квантовое производство', desc: 'Машины Mk V: плазменная печь, магнитный пресс, лазерный станок, наносборщик, лазерный бур и магнитный конвейер. 5 слотов модулей. Нужны детали идеального качества ★★ и сверхпроводники.', col: 4, row: 200, money: 200000, sci: { modern: 160, heavy: 60 }, req: ['mk4_lines', 'superconductors'], buildings: ['plasma_furnace', 'mag_press', 'laser_lathe', 'nano_assembler', 'laser_drill', 'belt5'] },
];
