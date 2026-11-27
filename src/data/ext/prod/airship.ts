// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Производство»: дирижабль — личный транспорт (src/game/transport.ts, Transport.fly).
import type * as THREE from 'three';
import { GeoBuilder } from '../../../render/geo';
import type { BDef } from '../../buildings';
import type { ResearchDef } from '../../research';

const CLOTH = 0xe8e0cc, CLOTH_D = 0xd8d0bc, BAND = 0xc9b88a, RED = 0xb8402c, WOOD = 0x8a5c36, HULL = 0xa8553c, DARK = 0x2c2a2e, IRON_D = 0x555b63, BRASS = 0xc9973a, GLASS = 0x9fd8ee;

/** Модель дирижабля: оболочка, стабилизаторы, стропы, гондола. Точка (0,0,0) — низ гондолы, нос — +z. withProp — винт в модели (в мире он крутится отдельно). */
export function airshipModel(withProp = true): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const Y = 4.1;
  // оболочка: цилиндр со ступенчатыми носом и кормой
  g.cyl(0, Y, 0, 1.55, 4.4, CLOTH, 14, 'z');
  for (const s of [1, -1]) { g.cyl(0, Y, s * 2.55, 1.32, 0.7, CLOTH, 14, 'z'); g.cyl(0, Y, s * 3.1, 0.95, 0.4, CLOTH_D, 12, 'z'); g.cyl(0, Y, s * 3.4, 0.5, 0.22, CLOTH_D, 10, 'z'); }
  for (let i = 0; i < 4; i++) g.cyl(0, Y, -1.65 + i * 1.1, 1.58, 0.07, BAND, 14, 'z');   // пояса
  g.cyl(0, Y, 3.52, 0.2, 0.1, BRASS, 8, 'z');                                             // носовой конус-причал
  // стабилизаторы (крестом на корме)
  g.box(0, Y + 0.9, -3.15, 0.08, 1.3, 1.1, RED); g.box(0, Y - 2.2, -3.15, 0.08, 1.3, 1.0, RED);
  g.box(0, Y - 0.05, -3.15, 3.2, 0.08, 1.0, RED);
  // стропы и киль
  for (const [x, z] of [[-0.55, 0.9], [0.55, 0.9], [-0.55, -0.9], [0.55, -0.9]]) g.box(x, 1.0, z, 0.04, 1.75, 0.04, DARK, { rotZ: x * 0.25 });
  g.box(0, 2.45, 0, 0.12, 0.08, 3.6, WOOD);
  // гондола
  g.box(0, 0, 0, 1.3, 0.25, 2.6, WOOD);
  g.box(0, 0.25, 0, 1.3, 0.7, 2.6, HULL);
  g.box(0, 0.95, 0, 1.36, 0.1, 2.66, WOOD);
  for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) g.box(s * 0.66, 0.55, i * 0.75, 0.04, 0.3, 0.45, GLASS);
  g.box(0, 0.25, -1.4, 0.5, 0.5, 0.3, IRON_D);   // мотор
  g.cyl(0, 0.55, 1.3, 0.04, 0.25, BRASS, 6, 'z'); // штурвал-нос
  if (withProp) for (let i = 0; i < 3; i++) g.box(0, 0.5, -1.62, 0.1, 0.5, 0.04, WOOD, { rotZ: (i * Math.PI * 2) / 3 });
  return g.build();
}
/** Винт (крутится вокруг оси z). */
export function airshipProp(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.1, 0.5, 0.04, WOOD, { rotZ: (i * Math.PI * 2) / 3 });   // лопасти от ступицы
  g.cyl(0, 0, -0.05, 0.08, 0.12, IRON_D, 8, 'z');
  return g.build();
}

export const AIRSHIP: BDef = {
  id: 'airship', name: 'Дирижабль', desc: 'Летает над лесом, горами и водой: до 18 м/с и до 60 м над землёй. W/S — газ, A/D — руль, Пробел — вверх, Shift — вниз. Топливо — канистры (1 канистра ≈ 3 минуты хода). Без топлива медленно снижается. Выйти можно только у земли.',
  cat: 'transport', kind: 'vehicle', vehicle: 'airship', size: [3, 5], height: 6, price: 22000, craft: [['motor', 2], ['rubber', 20], ['plastic', 16], ['steel_ingot', 8], ['plank', 10]],
  model: () => airshipModel(),
};

export const AIRSHIP_RESEARCH: ResearchDef = { era: 'chem', id: 'airship', name: 'Воздухоплавание', desc: 'Дирижабль: полёт над лесом, горами и водой. Пробел — вверх, Shift — вниз.', col: 5, row: 200, money: 9000, sci: { chem: 40 }, req: ['jetpack'], buildings: ['airship'] };
