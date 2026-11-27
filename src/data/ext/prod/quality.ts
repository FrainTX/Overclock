// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Производство»: качество изделий. У ключевых деталей есть «отличное ★» (_q, ×1.8) и «идеальное ★★» (_p, ×3.2).
// Варианты создаются в afterItems только для предметов, которые реально есть (так подхватываются и детали других пакетов).
// Старые id (gear_q, frame_q, mechanism_q, boiler_unit_q из 0.9) остаются рабочими — их описание просто обновляется.
import type { ItemDef } from '../../items';

/** Детали с вариантами качества. Последние — детали, которые может добавить пакет «Контент» (если их нет — пропускаются). */
export const QUALITY_BASES = [
  'gear', 'frame', 'mechanism', 'boiler_unit', 'motor', 'coil', 'circuit', 'processor', 'bearing', 'engine', 'chassis',
  'steel_beam', 'robot_arm', 'machine_tool', 'carbon_fiber', 'superconductor',
  'steel_gear', 'servo', 'control_unit', 'microchip', 'sensor_unit', 'display', 'alloy_frame', 'titanium_plate',
];
/** Множитель цены по уровню качества. */
export const QMUL = [1, 1.8, 3.2] as const;
/** Суффикс id по уровню качества. */
export const QSUF = ['', '_q', '_p'] as const;
/** Вклад одной детали в шанс качества изделия (★ и ★★), считается по доле от всего сырья цикла. */
export const QIN = [0, 0.2, 0.4] as const;

type RGB = [number, number, number];
const glow = (c: RGB, q: 1 | 2): RGB => (q === 1
  ? [Math.min(255, c[0] + 40), Math.min(255, c[1] + 30), Math.max(0, c[2] - 10)]
  : [Math.min(255, c[0] + 50), Math.min(255, c[1] + 10), Math.min(255, c[2] + 60)]);

export function addQuality(ITEMS: Record<string, ItemDef>) {
  for (const b of QUALITY_BASES) {
    const d = ITEMS[b];
    if (!d || d.qual) continue;
    for (const q of [1, 2] as const) {
      const id = b + QSUF[q];
      ITEMS[id] = {
        ...d, id, qual: q, base: b,
        name: `${d.name} ${q === 1 ? '★' : '★★'}`,
        desc: `${q === 1 ? 'Отличное' : 'Идеальное'} качество: продаётся в ${QMUL[q]} раза дороже. В машине идёт вместо обычной детали и повышает шанс, что изделие тоже выйдет качественным. ${q === 1 ? 'Детали ★ нужны для машин Mk IV.' : 'Детали ★★ нужны для машин Mk V.'}`,
        price: Math.round(d.price * QMUL[q]),
        icon: { ...d.icon, c: glow(d.icon.c, q), c2: d.icon.c2 ? glow(d.icon.c2, q) : undefined },
      };
    }
  }
  const mq = ITEMS.mod_quality;
  if (mq) mq.desc = 'Модуль качества: +12% к шансу качественного изделия — «отличного ★» (×1.8 цены), изредка «идеального ★★» (×3.2). Складывается с качеством сырья.';
}
