// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Контент»: упаковка (10 шт. + картон ↔ ящик) и переработка (изделие → половина деталей).
// Генерируются в хуках afterItems/afterRecipes; рецепты открываются исследованиями «Упаковка» и «Переработка».
// Ограничено: 55 товаров упаковываются, 18 изделий разбираются — не больше четверти новых рецептов пакета.
import type { ItemDef } from '../../items';
import type { Recipe, Stack } from '../../recipes';
import { RES_PACKAGING, RES_RECYCLING } from './research';

export const PACK_N = 10;
/** Надбавка за ящик при продаже (Factory.saleUnit / sell): ящик = 10 штук × 1.05. */
export const PACK_BONUS = 1.05;
/** Что можно упаковать: сыпучее, слитки, листы, крепёж, еда, ткани — то, что возят тысячами. */
export const PACKABLE = ['sand', 'gravel', 'crushed_iron', 'crushed_copper', 'crushed_tin', 'iron_conc', 'copper_conc', 'tin_conc', 'lime', 'cement', 'concrete', 'glass',
  'stone_brick', 'brick', 'roof_tile', 'plank', 'wood_beam', 'coal', 'coke', 'charcoal', 'iron_ingot', 'copper_ingot', 'tin_ingot', 'bronze_ingot', 'steel_ingot', 'aluminium_ingot',
  'iron_plate', 'copper_plate', 'bronze_plate', 'steel_plate', 'iron_rod', 'copper_wire', 'insulated_wire', 'gear', 'iron_gear', 'nails', 'bolts', 'spring', 'sheet_metal',
  'wheat', 'potato', 'flour', 'sugar', 'bread', 'canned_food', 'thread', 'cloth', 'paper', 'salt', 'sulfur', 'plastic', 'rubber', 'soda', 'cartridge', 'bullet'];
/** Что разбирает переработчик (по основному рецепту изделия). */
export const RECYCLABLE = ['wardrobe', 'samovar', 'stove', 'sewing_machine', 'gramophone', 'typewriter', 'bicycle', 'radio_set', 'fridge', 'washing_machine', 'tv',
  'motorcycle', 'tractor', 'car', 'computer', 'steam_engine', 'gearbox', 'compressor'];

export function packItems(ITEMS: Record<string, ItemDef>) {
  for (const b of PACKABLE) {
    const d = ITEMS[b];
    if (!d) continue;
    const id = 'pack_' + b;
    ITEMS[id] = {
      id, name: `Ящик: ${d.name.toLowerCase()}`, desc: `${PACK_N} шт. «${d.name}» в картонном ящике. На ленте — одно место вместо десяти; продаётся как ${PACK_N} штук и на 5% дороже. Упаковщик распакует обратно.`,
      weight: d.weight * PACK_N, stack: 20, price: Math.round(d.price * PACK_N * PACK_BONUS), pack: [b, PACK_N], icon: { kind: 'box', c: [176, 136, 86], c2: d.icon.c },
    };
  }
}

export function packRecipes(RECIPES: Recipe[], ITEMS: Record<string, ItemDef>) {
  const R = (id: string, machine: string, inputs: Stack[], outputs: Stack[], time: number, note?: string): Recipe => ({ id, machine, inputs, outputs, time, ...(note ? { note } : {}) });
  for (const b of PACKABLE) {
    if (!ITEMS['pack_' + b]) continue;
    RECIPES.push(R('pack_' + b, 'packer', [[b, PACK_N], ['cardboard', 1]], [['pack_' + b, 1]], 2));
    RECIPES.push(R('unpack_' + b, 'packer', [['pack_' + b, 1]], [[b, PACK_N]], 1.5));
    RES_PACKAGING.recipes!.push('pack_' + b, 'unpack_' + b);
  }
  for (const out of RECYCLABLE) {
    const r = RECIPES.find((x) => !x.alt && x.outputs.length === 1 && x.outputs[0][0] === out);
    if (!r) continue;
    const n = r.outputs[0][1];
    const back = r.inputs.map(([id, k]) => [id, Math.floor((k / n) * 0.5)] as Stack).filter(([, k]) => k > 0);
    if (!back.length) continue;
    RECIPES.push(R('recycle_' + out, 'recycler', [[out, 1]], back, Math.max(2, Math.round((r.time / n) * 0.5)), 'Разборка: половина деталей'));
    RES_RECYCLING.recipes!.push('recycle_' + out);
  }
}
