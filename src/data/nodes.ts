// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Природные объекты мира (деревья, камни, выходы руды): параметры и low-poly модели.
import type * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import type { NodeType } from '../world/gen';

export type ToolKind = 'axe' | 'pick' | null;
export interface NodeDef {
  name: string;
  hp: number;          // 0 = нельзя добыть (декор)
  tool: ToolKind;      // нужный инструмент (руками — медленно)
  drops: [item: string, min: number, max: number][];
  radius: number;      // радиус столкновения (0 = проходимый)
  height: number;      // высота для прицеливания
  scale: [number, number];
  shadow: boolean;
  particle: number;    // цвет частиц при ударе
  build: () => THREE.BufferGeometry;
}

const BARK = 0x5e4430, BARK_D = 0x4a3524;

/** Корни-выступы у основания ствола. */
function roots(g: GeoBuilder, r: number, col: number, n = 5) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.4; g.box(Math.cos(a) * r * 0.9, 0, Math.sin(a) * r * 0.9, r * 0.7, r * 1.1, r * 1.5, col, { rotY: -a, rotX: 0.5, taper: 0.4 }); }
}
function oak(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cone(0, 0, 0, 0.32, 2.7, BARK, 9, 0.2, 0.2);                            // ствол сужается
  roots(g, 0.3, BARK_D);
  g.box(0.12, 1.9, 0, 0.16, 1.3, 0.16, BARK, { rotZ: -0.85, taper: 0.55 });   // сучья
  g.box(-0.1, 2.1, 0.05, 0.15, 1.2, 0.15, BARK, { rotZ: 0.75, rotY: 0.6, taper: 0.55 });
  g.box(0, 2.2, -0.1, 0.14, 1.1, 0.14, BARK_D, { rotX: 0.8, taper: 0.55 });
  const L = [0x3a6b28, 0x467a2f, 0x325f24, 0x52873a, 0x2d5520];
  const C: [number, number, number, number][] = [[0, 3.35, 0, 1.45], [1.0, 3.05, 0.35, 1.0], [-0.95, 3.15, -0.4, 1.05], [0.3, 3.95, -0.5, 0.95], [-0.35, 3.85, 0.6, 0.9], [0.75, 3.6, 0.85, 0.78], [-0.85, 2.75, 0.7, 0.72], [0.2, 2.75, -0.95, 0.75]];
  C.forEach(([x, y, z, r], i) => g.blob(x, y, z, r, L[i % L.length], 11 + i, 0.24, 0.85, 0.22));
  return g.build();
}
function pine(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cone(0, 0, 0, 0.26, 5.2, BARK_D, 8, 0.3, 0.06);
  roots(g, 0.24, BARK_D, 4);
  const L = [0x1f4a2a, 0x255432, 0x2b5d37, 0x31673d, 0x386f43];
  const T: [number, number, number][] = [[1.0, 1.9, 1.7], [1.75, 1.6, 1.5], [2.45, 1.35, 1.35], [3.1, 1.1, 1.2], [3.7, 0.85, 1.05], [4.25, 0.6, 0.95]];
  T.forEach(([y, r, h], i) => { g.cone(0, y, 0, r, h, L[i % L.length], 9, i * 0.7); g.cone(0, y - 0.12, 0, r * 0.96, 0.25, L[(i + 2) % L.length], 9, i * 0.7 + 0.35, r * 0.7); });
  g.cone(0, 4.8, 0, 0.32, 0.9, L[4], 7, 0.1);
  return g.build();
}
function birch(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const W = 0xe2ded2, D = 0x2e2a26;
  g.cone(0, 0, 0, 0.2, 3.6, W, 8, 0.1, 0.1);
  for (const [y, a] of [[0.5, 0.3], [1.1, 2.2], [1.6, 4.1], [2.2, 1.0], [2.8, 3.3], [3.2, 5.2]]) g.box(Math.cos(a) * 0.15, y, Math.sin(a) * 0.15, 0.14, 0.07, 0.08, D, { rotY: -a });  // чечевички
  g.box(0.08, 2.5, 0, 0.09, 1.0, 0.09, W, { rotZ: -0.7, taper: 0.5 }); g.box(-0.08, 2.8, 0.05, 0.08, 0.9, 0.08, W, { rotZ: 0.65, rotY: 0.5, taper: 0.5 });
  const L = [0x6e9c38, 0x7fae45, 0x5f8f30, 0x8ab84e];
  const C: [number, number, number, number][] = [[0, 3.7, 0, 0.95], [0.55, 3.35, 0.25, 0.7], [-0.5, 3.45, -0.3, 0.72], [0.15, 4.3, -0.2, 0.7], [-0.25, 3.0, 0.45, 0.6], [0.35, 2.95, -0.45, 0.55]];
  C.forEach(([x, y, z, r], i) => g.blob(x, y, z, r, L[i % L.length], 31 + i, 0.26, 1.15, 0.22));
  return g.build();
}
function bush(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const L = [0x3a6b28, 0x467a2f, 0x325f24];
  [[0, 0.38, 0, 0.55], [0.35, 0.32, 0.2, 0.42], [-0.32, 0.34, -0.18, 0.44], [0.05, 0.52, -0.3, 0.38]].forEach(([x, y, z, r], i) => g.blob(x, y, z, r, L[i % 3], 51 + i, 0.28, 0.8, 0.22, true));
  for (const [x, y, z] of [[0.3, 0.7, 0.4], [-0.35, 0.62, 0.3], [0.1, 0.86, -0.1], [0.55, 0.52, -0.1], [-0.2, 0.76, -0.4], [0.5, 0.72, 0.25], [-0.5, 0.45, 0.05]])
    g.blob(x, y, z, 0.07, 0xc8283a, 7, 0.1, 1, 0.1);
  return g.build();
}
function cactus(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const C = 0x4f9a52, C2 = 0x5cab5c;
  g.box(0, 0, 0, 0.5, 2.4, 0.5, C, { taper: 0.85 });
  g.box(0.5, 0.9, 0, 0.6, 0.3, 0.3, C2); g.box(0.68, 0.9, 0, 0.3, 1.1, 0.3, C2, { taper: 0.85 });
  g.box(-0.5, 1.3, 0, 0.6, 0.28, 0.28, C2); g.box(-0.68, 1.3, 0, 0.28, 0.8, 0.28, C2, { taper: 0.85 });
  g.box(0, 2.4, 0, 0.16, 0.12, 0.16, 0xe86a9a);
  return g.build();
}
function deadbush(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const C = 0x8a6a42;
  g.box(0, 0, 0, 0.1, 0.8, 0.1, C, { rotZ: 0.5 }); g.box(0, 0, 0, 0.1, 0.9, 0.1, C, { rotZ: -0.4, rotY: 0.8 });
  g.box(0, 0, 0, 0.08, 0.7, 0.08, C, { rotX: 0.6, rotY: 1.9 }); g.box(0, 0, 0, 0.08, 0.6, 0.08, C, { rotX: -0.6, rotY: 0.4 });
  return g.build();
}
function rockGeo(base: number, dark: number, chunks?: number, chunk2?: number): THREE.BufferGeometry {
  const g = new GeoBuilder();
  // глыба из неровных комков, низ уходит в землю
  g.blob(0, 0.32, 0, 0.82, base, 3, 0.3, 0.72, 0.16, true);
  g.blob(0.55, 0.22, 0.3, 0.5, dark, 5, 0.32, 0.8, 0.16, true);
  g.blob(-0.45, 0.4, -0.25, 0.55, base, 8, 0.3, 1.05, 0.16, true);
  g.blob(-0.1, 0.12, 0.62, 0.32, dark, 9, 0.3, 0.7, 0.14, true);
  if (chunks !== undefined) {
    // выходы руды: самородки и кристаллы, вросшие в камень
    const c2 = chunk2 ?? chunks;
    const pts: [number, number, number, number][] = [
      [0.3, 0.8, 0.1, 0.2], [-0.5, 1.0, -0.3, 0.17], [0.75, 0.48, 0.45, 0.16], [-0.15, 0.4, 0.72, 0.14],
      [0.05, 0.84, -0.3, 0.15], [-0.75, 0.5, 0.05, 0.15], [0.62, 0.38, -0.2, 0.14], [-0.25, 0.88, 0.25, 0.13],
      [0.4, 0.62, 0.45, 0.12], [-0.6, 0.72, -0.5, 0.12],
    ];
    pts.forEach(([x, y, z, s], i) => {
      if (i % 2) g.blob(x, y - s * 0.3, z, s, i % 3 === 2 ? c2 : chunks, 70 + i, 0.35, 0.9, 0.3);
      else g.box(x, y - s * 0.6, z, s * 0.7, s * 1.6, s * 0.7, i % 3 === 2 ? c2 : chunks, { rotY: i * 0.7, rotZ: 0.35 * (i % 4 ? 1 : -1), taper: 0.35 });
    });
  }
  return g.build();
}
function saltCrystal(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const W = 0xf4f1ec, P = 0xe8d6dc;
  g.cone(0, 0, 0, 0.3, 1.3, W, 5, 0.2);
  g.box(0.3, 0, 0.1, 0.3, 0.8, 0.3, P, { taper: 0.2, rotZ: -0.4 });
  g.box(-0.25, 0, -0.1, 0.26, 0.7, 0.26, W, { taper: 0.2, rotZ: 0.5, rotY: 0.7 });
  g.box(0, 0, 0.3, 0.22, 0.5, 0.22, P, { taper: 0.2, rotX: 0.5 });
  return g.build();
}
function flower(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (const [x, z, h, c] of [[0, 0, 0.42, 0xf4f0e6], [0.25, 0.15, 0.32, 0xf4f0e6], [-0.2, -0.2, 0.36, 0xe8d24a], [0.1, -0.28, 0.28, 0xb878d8]] as [number, number, number, number][]) {
    g.box(x, 0, z, 0.025, h, 0.025, 0x3f7a2f, { rotZ: 0.08 });
    g.blob(x, h, z, 0.07, c, Math.round(h * 100), 0.25, 0.45, 0.12);       // венчик
    g.blob(x, h + 0.02, z, 0.03, 0xf0c030, 3, 0.1, 0.8, 0.1);              // серединка
    g.box(x + 0.04, h * 0.4, z, 0.08, 0.015, 0.04, 0x4f8a3a, { rotZ: -0.5 }); // листик
  }
  return g.build();
}
function grassTuft(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const C = [0x6fb24e, 0x5fa044, 0x7cc058];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, r = 0.12 + (i % 3) * 0.08;
    g.box(Math.cos(a) * r, 0, Math.sin(a) * r, 0.07, 0.28 + (i % 3) * 0.1, 0.07, C[i % 3], { rotZ: Math.cos(a) * 0.35, rotX: Math.sin(a) * 0.35, taper: 0.3 });
  }
  return g.build();
}

const ROCK = 0x8a8a90, ROCK_D = 0x6e6e76;

export const NODES: Record<NodeType, NodeDef> = {
  oak: { name: 'Дуб', hp: 14, tool: 'axe', drops: [['wood', 4, 6]], radius: 0.38, height: 2.2, scale: [0.9, 1.35], shadow: true, particle: 0x8a5c36, build: oak },
  pine: { name: 'Сосна', hp: 12, tool: 'axe', drops: [['wood', 3, 5], ['resin', 0, 1]], radius: 0.32, height: 2.4, scale: [0.9, 1.45], shadow: true, particle: 0x6b4a2f, build: pine },
  birch: { name: 'Берёза', hp: 10, tool: 'axe', drops: [['wood', 2, 4]], radius: 0.26, height: 2.2, scale: [0.9, 1.3], shadow: true, particle: 0xe6e2d6, build: birch },
  bush: { name: 'Ягодный куст', hp: 3, tool: null, drops: [['berries', 2, 4], ['fiber', 0, 1]], radius: 0, height: 0.6, scale: [0.8, 1.2], shadow: true, particle: 0x3f8f3a, build: bush },
  cactus: { name: 'Кактус', hp: 6, tool: 'axe', drops: [['fiber', 2, 3]], radius: 0.3, height: 1.4, scale: [0.8, 1.3], shadow: true, particle: 0x4f9a52, build: cactus },
  deadbush: { name: 'Сухой куст', hp: 2, tool: null, drops: [['fiber', 1, 2]], radius: 0, height: 0.5, scale: [0.8, 1.3], shadow: false, particle: 0x8a6a42, build: deadbush },
  rock: { name: 'Валун', hp: 12, tool: 'pick', drops: [['stone', 3, 5]], radius: 0.8, height: 0.8, scale: [0.7, 1.4], shadow: true, particle: ROCK, build: () => rockGeo(ROCK, ROCK_D) },
  ore_coal: { name: 'Выход угля', hp: 14, tool: 'pick', drops: [['coal', 3, 5], ['stone', 0, 1]], radius: 0.8, height: 0.8, scale: [0.8, 1.2], shadow: true, particle: 0x26262b, build: () => rockGeo(0x5c5a5e, 0x48464a, 0x1c1c20, 0x2e2e34) },
  ore_iron: { name: 'Выход железной руды', hp: 16, tool: 'pick', drops: [['iron_ore', 3, 5], ['stone', 0, 1]], radius: 0.8, height: 0.8, scale: [0.8, 1.2], shadow: true, particle: 0xc46e46, build: () => rockGeo(0x8a7468, 0x705c52, 0xc8744a, 0xa85a3a) },
  ore_copper: { name: 'Выход медной руды', hp: 16, tool: 'pick', drops: [['copper_ore', 3, 5], ['stone', 0, 1]], radius: 0.8, height: 0.8, scale: [0.8, 1.2], shadow: true, particle: 0xe2843c, build: () => rockGeo(0x7e7c72, 0x66645c, 0xe2843c, 0x46aa8c) },
  ore_tin: { name: 'Выход оловянной руды', hp: 16, tool: 'pick', drops: [['tin_ore', 3, 5], ['stone', 0, 1]], radius: 0.8, height: 0.8, scale: [0.8, 1.2], shadow: true, particle: 0xd6dee6, build: () => rockGeo(0x808288, 0x686a70, 0xd6dee6, 0xb4bcc6) },
  salt_crystal: { name: 'Кристалл соли', hp: 8, tool: 'pick', drops: [['salt', 2, 4]], radius: 0.4, height: 0.7, scale: [0.8, 1.6], shadow: true, particle: 0xf4f1ec, build: saltCrystal },
  flower: { name: 'Цветы', hp: 0, tool: null, drops: [], radius: 0, height: 0.3, scale: [0.8, 1.3], shadow: false, particle: 0xffffff, build: flower },
  grass: { name: 'Трава', hp: 0, tool: null, drops: [], radius: 0, height: 0.3, scale: [0.8, 1.5], shadow: false, particle: 0x6fb24e, build: grassTuft },
};
