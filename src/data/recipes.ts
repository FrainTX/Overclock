// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Рецепты машин. Несколько путей к одному предмету — часть глубины (альтернативные рецепты).
import { PACKS } from './ext';
import { ITEMS } from './items';
export type Stack = [id: string, n: number];
export interface Recipe { id: string; machine: string; inputs: Stack[]; outputs: Stack[]; time: number; alt?: boolean; note?: string; by?: [id: string, chance: number]; fin?: [fluid: string, litres: number]; fout?: [fluid: string, litres: number] }

const R = (id: string, machine: string, inputs: Stack[], outputs: Stack[], time: number, extra: Partial<Recipe> = {}): Recipe =>
  ({ id, machine, inputs, outputs, time, ...extra });

export const RECIPES: Recipe[] = [
  // Каменная печь (топливо: дрова/уголь)
  R('smelt_iron', 'furnace', [['iron_ore', 1]], [['iron_ingot', 1]], 3.2, { by: ['slag', 0.25] }),
  R('smelt_copper', 'furnace', [['copper_ore', 1]], [['copper_ingot', 1]], 3.2, { by: ['slag', 0.25] }),
  R('smelt_tin', 'furnace', [['tin_ore', 1]], [['tin_ingot', 1]], 3.2, { by: ['slag', 0.25] }),
  R('bronze_alloy', 'furnace', [['copper_ore', 3], ['tin_ore', 1]], [['bronze_ingot', 3]], 9, { alt: true, note: 'Прямо из руды — экономит слитки, но медленно', by: ['slag', 0.6] }),
  R('bronze_ingots', 'furnace', [['copper_ingot', 3], ['tin_ingot', 1]], [['bronze_ingot', 4]], 5),
  R('stone_brick', 'furnace', [['stone', 2]], [['stone_brick', 1]], 2.5),
  R('fire_brick', 'furnace', [['clay', 1]], [['brick', 1]], 2),
  R('charcoal', 'furnace', [['wood', 2]], [['charcoal', 1]], 4, { note: 'Дрова → уголь, который горит вдвое дольше' }),
  // Лесопилка
  R('planks', 'sawmill', [['wood', 1]], [['plank', 2]], 1.6),
  R('planks_fine', 'sawmill', [['wood', 2], ['resin', 1]], [['plank', 5]], 3, { alt: true, note: 'Пропитка смолой — меньше отходов' }),
  // Паровой пресс
  R('press_iron', 'press', [['iron_ingot', 1]], [['iron_plate', 1]], 2),
  R('press_copper', 'press', [['copper_ingot', 1]], [['copper_plate', 1]], 2),
  R('press_bronze', 'press', [['bronze_ingot', 1]], [['bronze_plate', 1]], 2.4),
  R('press_brick', 'press', [['stone', 3]], [['stone_brick', 2]], 2.4, { alt: true, note: 'Холодная прессовка — без топлива' }),
  // Токарный станок
  R('lathe_rod', 'lathe', [['iron_ingot', 1]], [['iron_rod', 2]], 2),
  R('lathe_gear', 'lathe', [['bronze_ingot', 2]], [['gear', 1]], 3.5),
  R('lathe_iron_gear', 'lathe', [['iron_plate', 2]], [['iron_gear', 1]], 3, { alt: true, note: 'Без бронзы, но продаётся дешевле' }),
  R('lathe_pipe', 'lathe', [['copper_plate', 1]], [['copper_pipe', 1]], 2.5),
  // Сборочный стенд
  R('asm_frame', 'assembler', [['iron_plate', 3], ['iron_rod', 4]], [['frame', 1]], 7),
  R('asm_mechanism', 'assembler', [['gear', 3], ['bronze_plate', 2], ['iron_rod', 2]], [['mechanism', 1]], 10),
  R('asm_mechanism_iron', 'assembler', [['iron_gear', 4], ['iron_plate', 2], ['iron_rod', 2]], [['mechanism', 1]], 14, { alt: true, note: 'Без бронзы — медленнее' }),
  R('asm_boiler_unit', 'assembler', [['copper_pipe', 4], ['copper_plate', 3], ['brick', 4]], [['boiler_unit', 1]], 12),
  R('slag_brick', 'press', [['slag', 3]], [['stone_brick', 1]], 2.4, { note: 'Утилизация шлака' }),
  R('asm_mod_speed', 'assembler', [['copper_pipe', 2], ['gear', 1], ['bronze_plate', 1]], [['mod_speed', 1]], 9),
  R('asm_mod_eff', 'assembler', [['gear', 2], ['iron_plate', 2], ['copper_pipe', 1]], [['mod_eff', 1]], 9),
  R('asm_mod_prod', 'assembler', [['mechanism', 1], ['bronze_plate', 2]], [['mod_prod', 1]], 14),
  R('asm_mod_quality', 'assembler', [['mechanism', 1], ['gear', 2], ['copper_plate', 2]], [['mod_quality', 1]], 14),
  // Эпоха электричества
  R('lathe_wire', 'lathe', [['copper_ingot', 1]], [['copper_wire', 3]], 1.6),
  R('fire_insulator', 'furnace', [['clay', 2]], [['insulator', 1]], 3),
  R('asm_coil', 'assembler', [['copper_wire', 6], ['iron_rod', 1]], [['coil', 1]], 5),
  R('asm_motor', 'assembler', [['coil', 2], ['iron_plate', 2], ['gear', 1]], [['motor', 1]], 10),
  R('asm_motor_iron', 'assembler', [['coil', 3], ['iron_plate', 2], ['iron_gear', 2]], [['motor', 1]], 14, { alt: true, note: 'Без бронзы, но больше меди' }),
  R('asm_bulb', 'assembler', [['copper_wire', 1], ['insulator', 1]], [['bulb', 2]], 4),
  R('asm_cell', 'assembler', [['copper_plate', 1], ['tin_ingot', 1], ['salt', 2]], [['battery_cell', 1]], 8),
  R('asm_relay', 'assembler', [['coil', 1], ['iron_plate', 1], ['copper_wire', 2]], [['relay', 1]], 6),
  // Нефть и химия
  R('refine', 'refinery', [], [['tar', 1]], 6, { fin: ['crude', 100], fout: ['fuel', 60] }),
  R('refine_crack', 'refinery', [], [], 8, { fin: ['crude', 100], fout: ['fuel', 85], alt: true, note: 'Крекинг: больше топлива, без гудрона' }),
  R('refine_lube', 'refinery', [], [['tar', 1]], 7, { fin: ['crude', 100], fout: ['lube', 45], alt: true, note: 'Смазка вместо топлива' }),
  R('chem_plastic', 'chem', [['coal', 1]], [['plastic', 2]], 5, { fin: ['fuel', 20] }),
  R('chem_sulfur', 'chem', [['tar', 1]], [['sulfur', 2]], 4, { fin: ['water', 30] }),
  R('chem_acid', 'chem', [['sulfur', 1]], [], 4, { fin: ['water', 50], fout: ['acid', 40] }),
  R('chem_rubber', 'chem', [['resin', 2], ['sulfur', 1]], [['rubber', 2]], 5),
  R('chem_rubber_lube', 'chem', [['sulfur', 1]], [['rubber', 2]], 6, { fin: ['lube', 20], alt: true, note: 'Синтетическая резина без смолы' }),
  R('chem_circuit', 'chem', [['plastic', 1], ['copper_wire', 3]], [['circuit', 1]], 8, { fin: ['acid', 15] }),
  R('chem_filter', 'chem', [['charcoal', 2], ['fiber', 2]], [['filter', 2]], 4),
  R('asm_gas_mask', 'assembler', [['rubber', 2], ['filter', 1], ['iron_plate', 1]], [['gas_mask', 1]], 6),
  R('asm_mod_clean', 'assembler', [['filter', 4], ['circuit', 1], ['copper_pipe', 2]], [['mod_clean', 1]], 10),
  // Лаборатория (выход — очки науки)
  R('sci_basic', 'lab', [['iron_ingot', 1], ['stone_brick', 1]], [['sci_basic', 1]], 5),
  R('sci_mech', 'lab', [['gear', 1], ['iron_plate', 1]], [['sci_mech', 1]], 8),
  R('sci_mech_iron', 'lab', [['iron_gear', 2], ['iron_plate', 1]], [['sci_mech', 1]], 10, { alt: true }),
  R('sci_chem', 'lab', [['plastic', 1], ['sulfur', 1]], [['sci_chem', 1]], 10),
  R('sci_elec', 'lab', [['coil', 1], ['insulator', 1]], [['sci_elec', 1]], 10),
  // ═════ этап 4: оборона и ремонт ═════
  R('lathe_wrench', 'lathe', [['iron_rod', 2]], [['wrench', 1]], 3),
  R('lathe_parts', 'lathe', [['iron_rod', 1], ['iron_plate', 1]], [['spare_parts', 1]], 4),
  R('asm_parts', 'assembler', [['iron_gear', 1], ['iron_rod', 2], ['resin', 1]], [['spare_parts', 3]], 6, { alt: true, note: 'Три комплекта за раз — выгоднее, если есть шестерни' }),
  R('lathe_bullet', 'lathe', [['iron_rod', 1]], [['bullet', 8]], 2),
  R('lathe_musket', 'lathe', [['iron_rod', 3], ['copper_pipe', 1], ['plank', 2]], [['musket', 1]], 8),
  R('press_leather', 'press', [['chitin', 6], ['fiber', 4]], [['armor_leather', 1]], 5),
  R('press_cartridge', 'press', [['copper_plate', 1], ['bullet', 4], ['coal', 1]], [['cartridge', 4]], 2.4),
  R('asm_rifle', 'assembler', [['iron_rod', 4], ['iron_plate', 2], ['plank', 2], ['gear', 1]], [['rifle', 1]], 10),
  R('asm_armor_steel', 'assembler', [['iron_plate', 6], ['armor_leather', 1]], [['armor_steel', 1]], 8),
  R('asm_plasma', 'assembler', [['circuit', 4], ['motor', 1], ['copper_pipe', 4], ['plastic', 4]], [['plasma', 1]], 14),
  R('chem_plasma_cell', 'chem', [['battery_cell', 1], ['sulfur', 1]], [['plasma_cell', 2]], 5),
  R('asm_armor_composite', 'assembler', [['plastic', 6], ['rubber', 4], ['armor_steel', 1]], [['armor_composite', 1]], 12),
  R('chem_smog_core', 'chem', [['smog_core', 1]], [['sulfur', 2], ['coal', 2]], 4),
  // ═════ этап 5: транспорт ═════
  R('press_rail', 'press', [['iron_ingot', 2], ['plank', 1]], [['rail_part', 2]], 2.5),
  R('chem_fuel_can', 'chem', [['iron_plate', 1]], [['fuel_can', 2]], 3, { fin: ['fuel', 40] }),
  R('asm_jetpack', 'assembler', [['motor', 2], ['iron_plate', 4], ['copper_pipe', 4], ['circuit', 2]], [['jetpack', 1]], 14),
  // ═════ этап 6: современность ═════
  R('smelt_steel', 'furnace', [['iron_ingot', 2], ['coal', 1]], [['steel_ingot', 1]], 5),
  R('smelt_silicon', 'furnace', [['stone', 3], ['coal', 1]], [['silicon', 1]], 5),
  R('fab_processor', 'fab', [['silicon', 2], ['circuit', 1], ['copper_wire', 2]], [['processor', 1]], 8),
  R('fab_robot_arm', 'fab', [['motor', 1], ['processor', 1], ['steel_ingot', 2]], [['robot_arm', 1]], 12),
  R('fab_solar_cell', 'fab', [['silicon', 2], ['copper_wire', 1]], [['solar_cell', 1]], 5),
  R('fab_fuel_rod', 'fab', [['uranium_ore', 6], ['steel_ingot', 2]], [['fuel_rod', 1]], 15),
  R('fab_superconductor', 'fab', [['copper_wire', 4], ['silicon', 1], ['tin_ingot', 2]], [['superconductor', 1]], 10),
  // комбинаты
  R('coke', 'furnace', [['coal', 2]], [['coke', 1]], 5),
  R('bf_pig', 'blast_furnace', [['iron_ore', 8], ['coke', 3]], [['pig_iron', 7]], 9, { by: ['slag', 0.6] }),
  R('bf_steel', 'blast_furnace', [['pig_iron', 6], ['coke', 1]], [['steel_ingot', 6]], 8),
  R('bf_beam', 'blast_furnace', [['steel_ingot', 4], ['coke', 1]], [['steel_beam', 2]], 10),
  R('ap_bearing', 'assembly_plant', [['steel_ingot', 2], ['iron_plate', 2]], [['bearing', 2]], 8),
  R('ap_engine', 'assembly_plant', [['steel_beam', 2], ['bearing', 2], ['copper_wire', 8]], [['engine', 1]], 16),
  R('ap_chassis', 'assembly_plant', [['steel_beam', 4], ['iron_plate', 6]], [['chassis', 1]], 14),
  R('ap_tool', 'assembly_plant', [['engine', 1], ['chassis', 1], ['circuit', 2]], [['machine_tool', 1]], 22),
  R('cp_polymer', 'chem_plant', [['plastic', 4], ['coke', 1]], [['polymer', 4]], 9),
  R('cp_fert', 'chem_plant', [['sulfur', 2], ['coal', 2], ['stone', 4]], [['fertilizer', 6]], 8),
  R('cp_carbon', 'chem_plant', [['polymer', 2], ['coke', 3]], [['carbon_fiber', 1]], 14),
  R('sci_heavy', 'lab', [['machine_tool', 1], ['carbon_fiber', 2]], [['sci_heavy', 4]], 20),
  R('sci_modern', 'lab', [['processor', 1], ['steel_ingot', 1]], [['sci_modern', 1]], 12),
];

// дополнения (src/data/ext/*)
for (const p of PACKS) RECIPES.push(...(p.recipes ?? []));
for (const p of PACKS) p.afterRecipes?.(RECIPES, ITEMS);

export const recipesFor = (machine: string) => RECIPES.filter((r) => r.machine === machine);
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
