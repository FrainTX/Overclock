// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Модели предметов на конвейере. У каждого вида — две геометрии: основная (красится основным цветом предмета)
// и акцент (вторым цветом). Геометрия белая с затенением граней — цвет задаёт instanceColor.
import * as THREE from 'three';
import { markShared } from '@n1ks/engine';
import { GeoBuilder } from './geo';

const W = 0xffffff;
export type ItemKind = string;
const cache = new Map<string, { main: THREE.BufferGeometry; acc: THREE.BufferGeometry }>();
/** Виды значков → общая модель. */
const ALIAS: Record<string, string> = { axe: 'tool', pick: 'tool', wrench: 'tool', gun: 'tool', ammo: 'box', armor: 'box', coil: 'wire', fiber: 'pile', claw: 'pile' };

function draw(kind: string, m: GeoBuilder, a: GeoBuilder) {
  switch (kind) {
    case 'chunk':                                                       // куски руды/камня: три глыбы и вкрапления
      m.box(-0.04, 0, 0.02, 0.2, 0.15, 0.18, W, { rotY: 0.4, taper: 0.8 });
      m.box(0.1, 0, -0.07, 0.14, 0.11, 0.13, W, { rotY: -0.5, taper: 0.75, shade: 0.9 });
      m.box(0.04, 0, 0.11, 0.12, 0.09, 0.1, W, { rotY: 0.9, taper: 0.7, shade: 1.08 });
      a.box(-0.07, 0.1, 0.04, 0.06, 0.06, 0.06, W, { rotY: 0.6 }); a.box(0.12, 0.07, -0.05, 0.05, 0.05, 0.05, W); a.box(0.0, 0.11, -0.04, 0.045, 0.05, 0.045, W, { rotY: 0.3 }); a.box(0.05, 0.065, 0.14, 0.04, 0.04, 0.04, W);
      break;
    case 'log':                                                         // бревно: кора и светлые торцы с кольцами
      m.cyl(0, 0.1, 0, 0.1, 0.42, W, 8, 'x'); m.box(0.05, 0.17, 0.02, 0.05, 0.04, 0.05, W, { shade: 0.8 });
      a.cyl(0.212, 0.1, 0, 0.085, 0.006, W, 8, 'x'); a.cyl(-0.212, 0.1, 0, 0.085, 0.006, W, 8, 'x');
      break;
    case 'plank':                                                       // стопка досок
      m.box(0, 0, 0, 0.42, 0.045, 0.2, W); m.box(0.01, 0.05, 0.01, 0.42, 0.045, 0.2, W, { shade: 1.08, rotY: 0.05 }); m.box(-0.01, 0.1, -0.01, 0.42, 0.045, 0.2, W, { shade: 0.94, rotY: -0.04 });
      a.box(0, 0.146, 0.06, 0.4, 0.004, 0.012, W, { shade: 0.7 }); a.box(0, 0.146, -0.05, 0.4, 0.004, 0.012, W, { shade: 0.7 });
      break;
    case 'ingot':                                                       // слиток-трапеция с клеймом, второй сверху
      m.box(0, 0, 0, 0.3, 0.085, 0.16, W, { taper: 0.82 }); m.box(0.02, 0.085, 0.0, 0.3, 0.085, 0.16, W, { taper: 0.82, rotY: 0.5, shade: 1.06 });
      a.box(0.02, 0.171, 0, 0.1, 0.004, 0.05, W, { rotY: 0.5, shade: 1.25 });
      break;
    case 'plate':                                                       // стопка листов с заклёпками
      m.box(0, 0, 0, 0.32, 0.03, 0.3, W); m.box(0.01, 0.035, -0.01, 0.32, 0.03, 0.3, W, { shade: 1.07, rotY: 0.07 }); m.box(-0.01, 0.07, 0.01, 0.32, 0.03, 0.3, W, { shade: 0.95, rotY: -0.05 });
      for (const [x, z] of [[-0.12, -0.11], [0.12, -0.11], [-0.12, 0.12], [0.12, 0.12]]) a.box(x, 0.1, z, 0.03, 0.012, 0.03, W);
      break;
    case 'rod':                                                         // связка прутков
      for (const [y, z] of [[0.035, -0.045], [0.035, 0.045], [0.1, 0]]) m.cyl(0, y, z, 0.035, 0.42, W, 6, 'x');
      a.box(-0.1, 0, 0, 0.03, 0.14, 0.17, W, { shade: 0.6 }); a.box(0.1, 0, 0, 0.03, 0.14, 0.17, W, { shade: 0.6 });
      break;
    case 'gear': {                                                      // шестерня: диск, зубья, ступица
      m.cyl(0, 0.02, 0, 0.13, 0.06, W, 12, 'y');
      for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; m.box(Math.cos(an) * 0.145, 0.02, Math.sin(an) * 0.145, 0.06, 0.06, 0.05, W, { rotY: -an, shade: 0.92 }); }
      a.cyl(0, 0.075, 0, 0.055, 0.03, W, 8, 'y'); a.cyl(0, 0.0, 0, 0.055, 0.02, W, 8, 'y');
      break;
    }
    case 'brick':                                                       // кирпичи со швом
      m.box(-0.08, 0, 0, 0.15, 0.075, 0.28, W); m.box(0.08, 0, 0, 0.15, 0.075, 0.28, W, { shade: 0.93 }); m.box(0, 0.08, 0, 0.28, 0.075, 0.15, W, { shade: 1.06 });
      a.box(0, 0.074, 0, 0.3, 0.008, 0.28, W, { shade: 0.85 });
      break;
    case 'pipe':                                                        // труба с фланцами
      m.cyl(0, 0.09, 0, 0.075, 0.4, W, 8, 'x');
      a.cyl(-0.18, 0.09, 0, 0.1, 0.035, W, 8, 'x'); a.cyl(0.18, 0.09, 0, 0.1, 0.035, W, 8, 'x'); a.cyl(0.2, 0.09, 0, 0.05, 0.01, W, 8, 'x');
      break;
    case 'frame':                                                       // каркас из балок
      for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) m.box(x, 0, z, 0.04, 0.26, 0.04, W);
      for (const y of [0, 0.22]) { for (const z of [-0.13, 0.13]) m.box(0, y, z, 0.3, 0.04, 0.04, W, { shade: 0.93 }); for (const x of [-0.13, 0.13]) m.box(x, y, 0, 0.04, 0.04, 0.3, W, { shade: 1.05 }); }
      a.box(0, 0.11, 0.13, 0.36, 0.03, 0.02, W, { rotZ: 0.6 }); a.box(0, 0.11, -0.13, 0.36, 0.03, 0.02, W, { rotZ: -0.6 });
      break;
    case 'mech': {                                                      // механизм: корпус, шестерня, патрубок
      m.box(0, 0, 0, 0.26, 0.16, 0.22, W); m.box(0, 0.16, 0, 0.2, 0.03, 0.16, W, { shade: 0.85 });
      a.cyl(0.04, 0.19, 0, 0.08, 0.035, W, 8, 'y');
      for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; a.box(0.04 + Math.cos(an) * 0.09, 0.19, Math.sin(an) * 0.09, 0.04, 0.035, 0.035, W, { rotY: -an }); }
      a.cyl(-0.15, 0.08, 0, 0.04, 0.08, W, 6, 'x'); a.box(0.0, 0.05, 0.112, 0.12, 0.07, 0.01, W, { shade: 0.7 });
      break;
    }
    case 'wire':                                                        // катушка: намотка и щёки
      m.cyl(0, 0.03, 0, 0.11, 0.14, W, 10, 'y'); m.cyl(0, 0.06, 0, 0.115, 0.02, W, 10, 'y'); m.cyl(0, 0.11, 0, 0.115, 0.02, W, 10, 'y');
      a.cyl(0, 0, 0, 0.14, 0.03, W, 10, 'y'); a.cyl(0, 0.17, 0, 0.14, 0.03, W, 10, 'y'); a.cyl(0, 0.2, 0, 0.04, 0.02, W, 6, 'y');
      break;
    case 'bulb':                                                        // лампа: колба на цоколе
      m.cone(0, 0.08, 0, 0.05, 0.08, W, 8, 0, 0.11); m.cyl(0, 0.16, 0, 0.11, 0.06, W, 8, 'y'); m.cone(0, 0.22, 0, 0.11, 0.07, W, 8, 0, 0.04);
      a.cyl(0, 0, 0, 0.06, 0.08, W, 8, 'y'); a.cyl(0, 0.02, 0, 0.068, 0.015, W, 8, 'y'); a.cyl(0, 0.05, 0, 0.068, 0.015, W, 8, 'y');
      break;
    case 'cell':                                                        // элемент: цилиндр с контактами
      m.cyl(0, 0.02, 0, 0.09, 0.22, W, 10, 'y');
      a.cyl(0, 0, 0, 0.095, 0.03, W, 10, 'y'); a.cyl(0, 0.22, 0, 0.095, 0.03, W, 10, 'y'); a.cyl(0, 0.25, 0, 0.035, 0.03, W, 6, 'y'); a.box(0, 0.1, 0.09, 0.08, 0.07, 0.01, W);
      break;
    case 'drop':                                                        // бочонок с обручами
      m.cyl(0, 0, 0, 0.1, 0.07, W, 10, 'y'); m.cyl(0, 0.07, 0, 0.115, 0.12, W, 10, 'y'); m.cyl(0, 0.19, 0, 0.1, 0.07, W, 10, 'y');
      a.cyl(0, 0.06, 0, 0.12, 0.02, W, 10, 'y'); a.cyl(0, 0.18, 0, 0.12, 0.02, W, 10, 'y'); a.cyl(0.04, 0.26, 0, 0.025, 0.02, W, 6, 'y');
      break;
    case 'pile':                                                        // кучка
      m.cone(0, 0, 0, 0.17, 0.14, W, 8); m.cone(0.09, 0, 0.06, 0.09, 0.08, W, 6, 0.4); m.cone(-0.08, 0, -0.07, 0.08, 0.07, W, 6, 0.9);
      a.box(0.03, 0.09, 0.03, 0.03, 0.03, 0.03, W); a.box(-0.05, 0.06, 0.05, 0.03, 0.03, 0.03, W); a.box(0.07, 0.05, -0.05, 0.025, 0.025, 0.025, W);
      break;
    case 'berries':                                                     // гроздь ягод с листом
      for (const [x, y, z, r] of [[-0.05, 0, 0.02, 0.085], [0.06, 0, -0.03, 0.08], [0.01, 0.06, 0.05, 0.075], [0, 0.07, -0.04, 0.07]]) m.box(x, y, z, r, r, r, W, { rotY: x * 9, taper: 0.8 });
      a.box(0.02, 0.14, 0, 0.12, 0.015, 0.06, W, { rotY: 0.5 }); a.box(0, 0.12, 0, 0.015, 0.05, 0.015, W, { shade: 0.6 });
      break;
    case 'tool':                                                        // инструмент: рукоять и металлическая часть
      a.box(0, 0.02, 0, 0.4, 0.035, 0.04, W, { shade: 0.7 });
      m.box(0.16, 0, 0, 0.07, 0.075, 0.2, W); m.box(0.16, 0.02, 0.12, 0.05, 0.035, 0.06, W, { shade: 1.2 });
      break;
    case 'core': {                                                      // кристалл-ядро
      m.cone(0, 0.11, 0, 0.12, 0.14, W, 6); m.cone(0, 0.11, 0, 0.12, -0.1, W, 6);
      a.cyl(0, 0.095, 0, 0.135, 0.03, W, 6, 'y');
      break;
    }
    default:                                                            // ящик с окантовкой
      m.box(0, 0, 0, 0.28, 0.22, 0.28, W); m.box(0, 0.06, 0.141, 0.2, 0.1, 0.004, W, { shade: 0.8 });
      for (const y of [0, 0.19]) a.box(0, y, 0, 0.3, 0.035, 0.3, W);
      for (const x of [-0.135, 0.135]) for (const z of [-0.135, 0.135]) a.box(x, 0, z, 0.035, 0.22, 0.035, W);
  }
}
export const itemModelKind = (iconKind: string) => ALIAS[iconKind] ?? iconKind;
export const ITEM_MODEL_KINDS = ['chunk', 'log', 'plank', 'ingot', 'plate', 'rod', 'gear', 'brick', 'pipe', 'frame', 'mech', 'wire', 'bulb', 'cell', 'drop', 'pile', 'berries', 'tool', 'core', 'box'];
export function itemGeo(kind: string) {
  let hit = cache.get(kind);
  if (!hit) { const m = new GeoBuilder(), a = new GeoBuilder(); draw(kind, m, a); hit = { main: markShared(m.build()), acc: markShared(a.build()) }; cache.set(kind, hit); }
  return hit;
}
