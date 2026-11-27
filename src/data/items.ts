// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Таблица предметов + процедурные пиксельные иконки 16x16.
import { makeCanvas } from '../render/textures';
import { FLUIDS } from './fluids';
import { mulberry32 } from '../core/util';
import type { ToolKind } from './nodes';
import { PACKS } from './ext';

type RGB = [number, number, number];
export interface ItemDef {
  id: string; name: string; desc: string;
  weight: number;   // не используется в игре (веса нет); оставлено для совместимости данных
  stack: number;    // максимум в слоте
  price: number;    // базовая цена продажи
  tool?: { kind: Exclude<ToolKind, null>; power: number };
  food?: number;    // восстановление сытости
  heal?: number;    // восстановление здоровья (ПКМ — использовать: лекарства, аптечки)
  pack?: [base: string, n: number]; // ящик упаковки: n штук base (продаётся как n штук с надбавкой)
  icon: { kind: 'chunk' | 'log' | 'axe' | 'pick' | 'berries' | 'fiber' | 'drop' | 'pile' | 'ingot' | 'plate' | 'rod' | 'gear' | 'brick' | 'plank' | 'pipe' | 'frame' | 'mech' | 'wire' | 'coil' | 'bulb' | 'cell' | 'wrench' | 'gun' | 'ammo' | 'armor' | 'claw' | 'core' | 'box'; c: RGB; c2?: RGB };
  /** Оружие: урон, дальность (м), перезарядка (с), патрон (нет — ближний бой). */
  weapon?: { dmg: number; range: number; cd: number; ammo?: string; melee?: boolean };
  /** Броня: доля поглощаемого урона (лучшая из инвентаря). */
  armor?: number;
  fuel?: number;    // секунды горения в топке
  shape?: [number, number, number]; // размер на конвейере (м)
  /** Качество (пакет «Производство»): 1 — отличное ★, 2 — идеальное ★★; base — обычный предмет. */
  qual?: 1 | 2; base?: string;
}

const I = (d: ItemDef) => d;
export const ITEMS: Record<string, ItemDef> = Object.fromEntries([
  I({ id: 'wood', name: 'Древесина', desc: 'Брёвна. Топливо для котлов и основа ранних построек.', weight: 2, stack: 50, price: 2, fuel: 8, shape: [0.42, 0.16, 0.16], icon: { kind: 'log', c: [150, 104, 62] } }),
  I({ id: 'stone', name: 'Камень', desc: 'Строительный материал: фундаменты, печи.', weight: 2, stack: 50, price: 1, icon: { kind: 'chunk', c: [138, 138, 144] } }),
  I({ id: 'coal', name: 'Уголь', desc: 'Главное топливо эпохи пара. Горит 20 с.', weight: 2, stack: 50, price: 4, fuel: 20, icon: { kind: 'chunk', c: [44, 44, 50], c2: [84, 84, 92] } }),
  I({ id: 'iron_ore', name: 'Железная руда', desc: 'Плавится в железные слитки.', weight: 4, stack: 50, price: 5, icon: { kind: 'chunk', c: [138, 116, 104], c2: [200, 116, 74] } }),
  I({ id: 'copper_ore', name: 'Медная руда', desc: 'Плавится в медные слитки. Трубы, котлы, позже — провода.', weight: 4, stack: 50, price: 6, icon: { kind: 'chunk', c: [126, 124, 114], c2: [226, 132, 60] } }),
  I({ id: 'tin_ore', name: 'Оловянная руда', desc: 'С медью даёт бронзу — основу паровых механизмов.', weight: 4, stack: 50, price: 7, icon: { kind: 'chunk', c: [128, 130, 136], c2: [214, 222, 230] } }),
  I({ id: 'salt', name: 'Соль', desc: 'Сырьё для химии и консервации еды.', weight: 1, stack: 100, price: 3, icon: { kind: 'pile', c: [240, 238, 232] } }),
  I({ id: 'resin', name: 'Смола', desc: 'Сосновая смола. Уплотнители и ранняя резина.', weight: 0.5, stack: 100, price: 6, fuel: 4, icon: { kind: 'drop', c: [224, 150, 40] } }),
  I({ id: 'fiber', name: 'Волокно', desc: 'Растительное волокно: верёвки, ремни, ткань.', weight: 0.2, stack: 100, price: 1, icon: { kind: 'fiber', c: [150, 180, 96] } }),
  I({ id: 'berries', name: 'Ягоды', desc: 'Утоляют голод. ПКМ — съесть.', weight: 0.1, stack: 50, price: 1, food: 8, icon: { kind: 'berries', c: [210, 58, 74] } }),
  I({ id: 'clay', name: 'Глина', desc: 'Добывается буром на глиняных залежах. Обжигается в кирпич.', weight: 2, stack: 50, price: 2, icon: { kind: 'chunk', c: [186, 120, 88] } }),
  I({ id: 'charcoal', name: 'Древесный уголь', desc: 'Пережжённая древесина. Горит 16 с — вдвое дольше дров.', weight: 1, stack: 50, price: 6, fuel: 16, icon: { kind: 'chunk', c: [40, 34, 32], c2: [90, 70, 60] } }),
  I({ id: 'plank', name: 'Доски', desc: 'Распиленная древесина. Ящики, конвейеры, каркасы.', weight: 1, stack: 100, price: 3, fuel: 4, shape: [0.42, 0.06, 0.18], icon: { kind: 'plank', c: [196, 150, 92] } }),
  I({ id: 'stone_brick', name: 'Каменный блок', desc: 'Тёсаный камень для печей и фундаментов.', weight: 3, stack: 50, price: 4, shape: [0.3, 0.2, 0.2], icon: { kind: 'brick', c: [150, 150, 156] } }),
  I({ id: 'brick', name: 'Кирпич', desc: 'Обожжённая глина. Жаропрочные стены котлов и печей.', weight: 2, stack: 50, price: 6, shape: [0.3, 0.12, 0.16], icon: { kind: 'brick', c: [178, 84, 58] } }),
  I({ id: 'iron_ingot', name: 'Железный слиток', desc: 'Основной металл эпохи пара.', weight: 2, stack: 50, price: 14, shape: [0.32, 0.12, 0.18], icon: { kind: 'ingot', c: [170, 176, 186] } }),
  I({ id: 'copper_ingot', name: 'Медный слиток', desc: 'Трубы, котлы, позже — провода.', weight: 2, stack: 50, price: 16, shape: [0.32, 0.12, 0.18], icon: { kind: 'ingot', c: [222, 128, 70] } }),
  I({ id: 'tin_ingot', name: 'Оловянный слиток', desc: 'Сплавляется с медью в бронзу.', weight: 2, stack: 50, price: 17, shape: [0.32, 0.12, 0.18], icon: { kind: 'ingot', c: [214, 220, 228] } }),
  I({ id: 'bronze_ingot', name: 'Бронзовый слиток', desc: 'Сплав меди и олова: прочный и не ржавеет. Шестерни и механизмы.', weight: 2, stack: 50, price: 26, shape: [0.32, 0.12, 0.18], icon: { kind: 'ingot', c: [204, 150, 62] } }),
  I({ id: 'iron_plate', name: 'Железная пластина', desc: 'Листовой металл: корпуса, рамы.', weight: 2, stack: 50, price: 20, shape: [0.32, 0.04, 0.32], icon: { kind: 'plate', c: [170, 176, 186] } }),
  I({ id: 'copper_plate', name: 'Медная пластина', desc: 'Для труб и котлов.', weight: 2, stack: 50, price: 22, shape: [0.32, 0.04, 0.32], icon: { kind: 'plate', c: [222, 128, 70] } }),
  I({ id: 'bronze_plate', name: 'Бронзовая пластина', desc: 'Прочные детали механизмов.', weight: 2, stack: 50, price: 34, shape: [0.32, 0.04, 0.32], icon: { kind: 'plate', c: [204, 150, 62] } }),
  I({ id: 'iron_rod', name: 'Железный прут', desc: 'Оси, валы, крепёж.', weight: 1, stack: 100, price: 9, shape: [0.42, 0.06, 0.06], icon: { kind: 'rod', c: [170, 176, 186] } }),
  I({ id: 'copper_pipe', name: 'Медная труба', desc: 'Паропроводы и котловые узлы.', weight: 1.5, stack: 50, price: 30, shape: [0.42, 0.1, 0.1], icon: { kind: 'pipe', c: [222, 128, 70] } }),
  I({ id: 'gear', name: 'Шестерня', desc: 'Сердце любого механизма. Бронзовая — дороже, но точнее.', weight: 1, stack: 50, price: 48, shape: [0.26, 0.08, 0.26], icon: { kind: 'gear', c: [204, 150, 62] } }),
  I({ id: 'iron_gear', name: 'Железная шестерня', desc: 'Дешёвая альтернатива бронзовой: делается из пластины.', weight: 1, stack: 50, price: 36, shape: [0.26, 0.08, 0.26], icon: { kind: 'gear', c: [170, 176, 186] } }),
  I({ id: 'frame', name: 'Стальная рама', desc: 'Каркас машин. Ценный товар.', weight: 6, stack: 20, price: 95, shape: [0.36, 0.3, 0.36], icon: { kind: 'frame', c: [150, 156, 166] } }),
  I({ id: 'mechanism', name: 'Паровой механизм', desc: 'Сложный узел из шестерней и бронзы. Основа машин второго поколения.', weight: 4, stack: 20, price: 240, shape: [0.32, 0.26, 0.32], icon: { kind: 'mech', c: [204, 150, 62], c2: [150, 156, 166] } }),
  I({ id: 'boiler_unit', name: 'Котловой узел', desc: 'Медный котёл с трубками. Продаётся дорого.', weight: 8, stack: 10, price: 320, shape: [0.36, 0.36, 0.36], icon: { kind: 'mech', c: [222, 128, 70], c2: [204, 150, 62] } }),
  I({ id: 'slag', name: 'Шлак', desc: 'Побочный продукт плавки руды. Занимает выход печи — отводите его сортировщиком. Пресс делает из шлака каменные блоки.', weight: 2, stack: 50, price: 1, shape: [0.24, 0.16, 0.22], icon: { kind: 'chunk', c: [92, 84, 96], c2: [150, 120, 70] } }),
  I({ id: 'mod_speed', name: 'Модуль: форсунка', desc: 'Модуль скорости: машина +25% быстрее, пара/топлива +40%.', weight: 1, stack: 20, price: 180, icon: { kind: 'mech', c: [220, 90, 60], c2: [150, 156, 166] } }),
  I({ id: 'mod_eff', name: 'Модуль: регулятор Уатта', desc: 'Модуль эффективности: −30% пара/топлива.', weight: 1, stack: 20, price: 160, icon: { kind: 'mech', c: [90, 190, 110], c2: [150, 156, 166] } }),
  I({ id: 'mod_prod', name: 'Модуль: точный механизм', desc: 'Модуль продуктивности: +10% шанс лишнего продукта, скорость −10%.', weight: 1, stack: 20, price: 420, icon: { kind: 'mech', c: [200, 120, 220], c2: [150, 156, 166] } }),
  I({ id: 'mod_quality', name: 'Модуль: калибр мастера', desc: 'Модуль качества: +12% шанс сделать изделие «отличного» качества (дороже в 1.8 раза).', weight: 1, stack: 20, price: 380, icon: { kind: 'mech', c: [90, 150, 230], c2: [204, 150, 62] } }),
  I({ id: 'gear_q', name: 'Шестерня (отличная)', desc: 'Изделие высшего качества. Продаётся в 1.8 раза дороже. Пока только на продажу.', weight: 1, stack: 50, price: 86, shape: [0.26, 0.08, 0.26], icon: { kind: 'gear', c: [255, 214, 90] } }),
  I({ id: 'frame_q', name: 'Стальная рама (отличная)', desc: 'Изделие высшего качества. Продаётся в 1.8 раза дороже.', weight: 6, stack: 20, price: 171, shape: [0.36, 0.3, 0.36], icon: { kind: 'frame', c: [200, 214, 236] } }),
  I({ id: 'mechanism_q', name: 'Паровой механизм (отличный)', desc: 'Изделие высшего качества. Продаётся в 1.8 раза дороже.', weight: 4, stack: 20, price: 432, shape: [0.32, 0.26, 0.32], icon: { kind: 'mech', c: [255, 214, 90], c2: [200, 214, 236] } }),
  I({ id: 'boiler_unit_q', name: 'Котловой узел (отличный)', desc: 'Изделие высшего качества. Продаётся в 1.8 раза дороже.', weight: 8, stack: 10, price: 576, shape: [0.36, 0.36, 0.36], icon: { kind: 'mech', c: [255, 150, 90], c2: [255, 214, 90] } }),
  I({ id: 'copper_wire', name: 'Медный провод', desc: 'Основа электричества: обмотки, линии, лампы.', weight: 0.5, stack: 100, price: 12, shape: [0.24, 0.12, 0.24], icon: { kind: 'wire', c: [222, 128, 70] } }),
  I({ id: 'insulator', name: 'Фарфоровый изолятор', desc: 'Обожжённая глина. Нужна для катушек и линий.', weight: 0.5, stack: 100, price: 10, shape: [0.14, 0.22, 0.14], icon: { kind: 'bulb', c: [236, 232, 222], c2: [120, 160, 200] } }),
  I({ id: 'coil', name: 'Катушка', desc: 'Медная обмотка на железном сердечнике. Сердце моторов и реле.', weight: 1, stack: 50, price: 70, shape: [0.22, 0.22, 0.22], icon: { kind: 'coil', c: [222, 128, 70], c2: [150, 156, 166] } }),
  I({ id: 'motor', name: 'Электромотор', desc: 'Приводит в движение машины Mk III.', weight: 4, stack: 20, price: 260, shape: [0.3, 0.26, 0.36], icon: { kind: 'mech', c: [70, 110, 170], c2: [222, 128, 70] } }),
  I({ id: 'bulb', name: 'Лампа накаливания', desc: 'Для электрических фонарей. Продаётся в городах.', weight: 0.2, stack: 50, price: 40, shape: [0.14, 0.2, 0.14], icon: { kind: 'bulb', c: [255, 236, 150], c2: [150, 156, 166] } }),
  I({ id: 'battery_cell', name: 'Гальванический элемент', desc: 'Медь, олово и соль. Из них собираются аккумуляторы.', weight: 2, stack: 50, price: 90, shape: [0.2, 0.26, 0.2], icon: { kind: 'cell', c: [90, 110, 130], c2: [214, 220, 228] } }),
  I({ id: 'relay', name: 'Реле', desc: 'Электромеханический переключатель — основа логических устройств.', weight: 0.5, stack: 50, price: 110, shape: [0.2, 0.16, 0.2], icon: { kind: 'coil', c: [204, 150, 62], c2: [60, 60, 70] } }),
  I({ id: 'sci_elec', name: 'Очко науки «Электротехника»', desc: 'Производится лабораторией из катушки и изолятора.', weight: 0, stack: 999, price: 0, icon: { kind: 'bulb', c: [255, 214, 90], c2: [90, 150, 230] } }),
  I({ id: 'tar', name: 'Гудрон', desc: 'Тяжёлый остаток перегонки нефти. Из него химзавод получает серу.', weight: 2, stack: 50, price: 8, fuel: 24, shape: [0.24, 0.2, 0.24], icon: { kind: 'chunk', c: [30, 26, 28], c2: [70, 60, 80] } }),
  I({ id: 'sulfur', name: 'Сера', desc: 'Для кислоты и вулканизации резины.', weight: 1, stack: 100, price: 14, shape: [0.22, 0.16, 0.22], icon: { kind: 'pile', c: [230, 210, 70] } }),
  I({ id: 'plastic', name: 'Пластик', desc: 'Лёгкий и прочный материал современной эпохи.', weight: 0.5, stack: 100, price: 30, shape: [0.3, 0.06, 0.3], icon: { kind: 'plate', c: [230, 236, 240] } }),
  I({ id: 'rubber', name: 'Резина', desc: 'Смола + сера. Шланги, уплотнители, шины.', weight: 1, stack: 100, price: 32, shape: [0.3, 0.12, 0.2], icon: { kind: 'brick', c: [50, 50, 56] } }),
  I({ id: 'circuit', name: 'Печатная плата', desc: 'Пластик, медь и травление кислотой. Основа электроники.', weight: 0.3, stack: 100, price: 140, shape: [0.3, 0.04, 0.24], icon: { kind: 'plate', c: [60, 150, 80], c2: [222, 180, 70] } }),
  I({ id: 'filter', name: 'Угольный фильтр', desc: 'Для противогаза и очистителей воздуха.', weight: 0.3, stack: 50, price: 25, shape: [0.2, 0.12, 0.2], icon: { kind: 'cell', c: [60, 60, 66], c2: [200, 200, 190] } }),
  I({ id: 'gas_mask', name: 'Противогаз', desc: 'Носите в инвентаре: защищает от токсичного воздуха, расходуя фильтры (1 в минуту в грязном воздухе).', weight: 1, stack: 1, price: 120, icon: { kind: 'mech', c: [70, 80, 70], c2: [40, 40, 44] } }),
  I({ id: 'mod_clean', name: 'Модуль: каталитический фильтр', desc: 'Модуль: −60% загрязнения от машины, скорость −5%.', weight: 1, stack: 20, price: 220, icon: { kind: 'mech', c: [120, 200, 220], c2: [60, 60, 66] } }),
  I({ id: 'sci_chem', name: 'Очко науки «Химия»', desc: 'Производится лабораторией из пластика и серы.', weight: 0, stack: 999, price: 0, icon: { kind: 'drop', c: [200, 220, 90] } }),
  I({ id: 'sci_basic', name: 'Очко науки «Основы»', desc: 'Производится лабораторией и сразу идёт в исследования.', weight: 0, stack: 999, price: 0, icon: { kind: 'drop', c: [88, 168, 240] } }),
  I({ id: 'sci_mech', name: 'Очко науки «Механика»', desc: 'Производится лабораторией из шестерней и пластин.', weight: 0, stack: 999, price: 0, icon: { kind: 'gear', c: [120, 200, 120] } }),
  I({ id: 'axe_rusty', name: 'Ржавый топор', desc: 'Рубит деревья. Лучше, чем руками.', weight: 2, stack: 1, price: 5, tool: { kind: 'axe', power: 3 }, icon: { kind: 'axe', c: [150, 104, 80] } }),
  I({ id: 'pick_rusty', name: 'Ржавая кирка', desc: 'Дробит камень и руду.', weight: 2.5, stack: 1, price: 5, tool: { kind: 'pick', power: 3 }, icon: { kind: 'pick', c: [150, 104, 80] } }),
  // ═════ этап 4: оборона, оружие, ремонт ═════
  I({ id: 'wrench', name: 'Гаечный ключ', desc: 'Чинит постройки (ЛКМ по повреждённой машине, тратит запчасти) и тушит пожары. В крайнем случае — оружие ближнего боя.', weight: 1, stack: 1, price: 10, weapon: { dmg: 9, range: 2.6, cd: 0.55, melee: true }, icon: { kind: 'wrench', c: [170, 176, 186] } }),
  I({ id: 'spare_parts', name: 'Запчасти', desc: 'Болты, прокладки и пружины. Ремонт: 1 комплект восстанавливает 25% прочности постройки.', weight: 1, stack: 50, price: 30, shape: [0.3, 0.16, 0.24], icon: { kind: 'box', c: [150, 120, 80], c2: [190, 196, 204] } }),
  I({ id: 'musket', name: 'Паровой мушкет', desc: 'Стреляет пулями сжатым паром. Мощно, но медленно перезаряжается.', weight: 4, stack: 1, price: 180, weapon: { dmg: 34, range: 26, cd: 1.35, ammo: 'bullet' }, icon: { kind: 'gun', c: [138, 92, 54], c2: [200, 160, 80] } }),
  I({ id: 'bullet', name: 'Пули', desc: 'Железные пули для мушкета и паровой турели.', weight: 0.1, stack: 100, price: 2, shape: [0.16, 0.1, 0.16], icon: { kind: 'ammo', c: [150, 150, 160] } }),
  I({ id: 'rifle', name: 'Винтовка', desc: 'Магазинная винтовка: быстрая, точная, дальнобойная. Стреляет патронами.', weight: 4, stack: 1, price: 600, weapon: { dmg: 46, range: 40, cd: 0.6, ammo: 'cartridge' }, icon: { kind: 'gun', c: [70, 74, 82], c2: [120, 84, 50] } }),
  I({ id: 'cartridge', name: 'Патроны', desc: 'Латунная гильза с пулей и порохом. Для винтовки и электротурели.', weight: 0.1, stack: 100, price: 5, shape: [0.16, 0.1, 0.16], icon: { kind: 'ammo', c: [214, 170, 70] } }),
  I({ id: 'plasma', name: 'Плазменный резак', desc: 'Сгусток плазмы прожигает всё. Питается плазменными ячейками.', weight: 5, stack: 1, price: 2400, weapon: { dmg: 80, range: 34, cd: 0.4, ammo: 'plasma_cell' }, icon: { kind: 'gun', c: [60, 70, 90], c2: [110, 220, 255] } }),
  I({ id: 'plasma_cell', name: 'Плазменная ячейка', desc: 'Заряд для плазменного резака.', weight: 0.3, stack: 50, price: 22, shape: [0.16, 0.2, 0.16], icon: { kind: 'cell', c: [70, 80, 100], c2: [120, 230, 255] } }),
  I({ id: 'armor_leather', name: 'Кожаная куртка', desc: 'Носите в инвентаре: поглощает 20% урона. Из хитина и волокна.', weight: 3, stack: 1, price: 90, armor: 0.2, icon: { kind: 'armor', c: [130, 90, 56] } }),
  I({ id: 'armor_steel', name: 'Стальной нагрудник', desc: 'Носите в инвентаре: поглощает 40% урона.', weight: 8, stack: 1, price: 420, armor: 0.4, icon: { kind: 'armor', c: [160, 166, 176] } }),
  I({ id: 'armor_composite', name: 'Композитная броня', desc: 'Пластик, резина и сталь: поглощает 60% урона.', weight: 6, stack: 1, price: 1600, armor: 0.6, icon: { kind: 'armor', c: [70, 90, 80], c2: [214, 170, 70] } }),
  I({ id: 'chitin', name: 'Хитин', desc: 'Панцирь ржавого жука. Лёгкий и прочный — для кожаной брони. Ценится в городах.', weight: 0.5, stack: 50, price: 12, icon: { kind: 'claw', c: [150, 90, 50] } }),
  I({ id: 'fang', name: 'Клык', desc: 'Клык пепельного волка. Продаётся коллекционерам.', weight: 0.3, stack: 50, price: 18, icon: { kind: 'claw', c: [230, 222, 200] } }),
  I({ id: 'smog_core', name: 'Смоговое ядро', desc: 'Сгусток сажи из сердца смоговика. Химзавод извлекает из него серу и уголь.', weight: 0.5, stack: 50, price: 45, icon: { kind: 'core', c: [70, 64, 70], c2: [200, 120, 60] } }),
  // ═════ этап 5: транспорт ═════
  I({ id: 'fuel_can', name: 'Канистра топлива', desc: 'Жидкое топливо в канистре: заправка джипа (90 с езды) и реактивного ранца (60 с полёта). Химзавод разливает из трубы с топливом.', weight: 2, stack: 20, price: 40, fuel: 30, shape: [0.24, 0.3, 0.16], icon: { kind: 'cell', c: [190, 50, 40], c2: [230, 200, 80] } }),
  I({ id: 'jetpack', name: 'Реактивный ранец', desc: 'Носите в инвентаре: в прыжке зажмите Пробел — ранец поднимет вас в воздух. Расходует канистры топлива.', weight: 6, stack: 1, price: 1800, icon: { kind: 'armor', c: [140, 60, 50], c2: [200, 200, 210] } }),
  I({ id: 'rail_part', name: 'Рельсы', desc: 'Стальной рельс со шпалами — для железной дороги.', weight: 3, stack: 50, price: 18, shape: [0.42, 0.08, 0.16], icon: { kind: 'rod', c: [120, 120, 128] } }),
  // ═════ этап 6: современность ═════
  I({ id: 'steel_ingot', name: 'Стальной слиток', desc: 'Железо, науглероженное в печи. Прочнее и дороже железа.', weight: 2, stack: 50, price: 40, shape: [0.32, 0.12, 0.18], icon: { kind: 'ingot', c: [120, 130, 146] } }),
  I({ id: 'silicon', name: 'Кремний', desc: 'Очищенный кремний из камня — основа микросхем и солнечных элементов.', weight: 1, stack: 50, price: 30, shape: [0.24, 0.16, 0.2], icon: { kind: 'chunk', c: [90, 96, 120], c2: [160, 170, 210] } }),
  I({ id: 'coke', name: 'Кокс', desc: 'Прокалённый уголь: горит вдвое дольше и нужен доменной печи.', weight: 2, stack: 50, price: 12, fuel: 45, icon: { kind: 'chunk', c: [58, 56, 60], c2: [150, 150, 158] } }),
  I({ id: 'pig_iron', name: 'Чугун', desc: 'Выплавляется в домне из руды и кокса. Сырьё для дешёвой стали.', weight: 3, stack: 50, price: 30, icon: { kind: 'ingot', c: [84, 86, 94], c2: [140, 144, 152] } }),
  I({ id: 'steel_beam', name: 'Стальная балка', desc: 'Прокат из домны. Каркас всех больших заводов.', weight: 4, stack: 50, price: 150, icon: { kind: 'rod', c: [128, 138, 150], c2: [70, 76, 84] } }),
  I({ id: 'bearing', name: 'Подшипник', desc: 'Без него не крутится ни один вал.', weight: 1, stack: 50, price: 190, icon: { kind: 'gear', c: [190, 196, 204], c2: [90, 96, 106] } }),
  I({ id: 'engine', name: 'Двигатель', desc: 'Собран на главном конвейере из балок, подшипников и обмоток.', weight: 6, stack: 20, price: 1500, icon: { kind: 'mech', c: [70, 100, 140], c2: [200, 160, 70] } }),
  I({ id: 'chassis', name: 'Шасси', desc: 'Сварная рама — основа станков и техники.', weight: 8, stack: 20, price: 1300, icon: { kind: 'frame', c: [200, 168, 40], c2: [70, 76, 84] } }),
  I({ id: 'machine_tool', name: 'Станок', desc: 'Вершина машиностроения: станок, который делает станки. Нужен для науки «Инженерия».', weight: 10, stack: 10, price: 5200, icon: { kind: 'mech', c: [60, 140, 132], c2: [224, 176, 32] } }),
  I({ id: 'polymer', name: 'Полимер', desc: 'Прочный пластик нового поколения из реакторной колонны.', weight: 1, stack: 50, price: 110, icon: { kind: 'plate', c: [70, 180, 170], c2: [220, 240, 236] } }),
  I({ id: 'fertilizer', name: 'Удобрение', desc: 'Города платят за него щедро: урожай нужен всем.', weight: 1, stack: 50, price: 42, icon: { kind: 'pile', c: [200, 190, 150], c2: [120, 170, 90] } }),
  I({ id: 'carbon_fiber', name: 'Углекомпозит', desc: 'Лёгкий и прочнее стали. Нужен для науки «Инженерия».', weight: 1, stack: 50, price: 520, icon: { kind: 'plate', c: [40, 44, 52], c2: [70, 180, 170] } }),
  I({ id: 'sci_heavy', name: 'Очко науки «Инженерия»', desc: 'Производится лабораторией из станка и углекомпозита.', weight: 0, stack: 999, price: 0, icon: { kind: 'drop', c: [224, 176, 32] } }),
  I({ id: 'processor', name: 'Процессор', desc: 'Кремниевый кристалл на плате. Мозг современных машин.', weight: 0.3, stack: 50, price: 320, shape: [0.2, 0.06, 0.2], icon: { kind: 'plate', c: [40, 110, 70], c2: [214, 170, 70] } }),
  I({ id: 'robot_arm', name: 'Манипулятор', desc: 'Роботизированная рука: мотор, процессор и сталь.', weight: 5, stack: 20, price: 900, icon: { kind: 'mech', c: [214, 170, 70], c2: [70, 80, 96] } }),
  I({ id: 'solar_cell', name: 'Солнечный элемент', desc: 'Кремниевая пластина, превращающая свет в ток.', weight: 1, stack: 50, price: 140, shape: [0.3, 0.04, 0.3], icon: { kind: 'plate', c: [40, 60, 130] } }),
  I({ id: 'uranium_ore', name: 'Урановая руда', desc: 'Слабо светится. Добывается буром на зелёных залежах в горах.', weight: 4, stack: 50, price: 25, icon: { kind: 'chunk', c: [96, 104, 92], c2: [120, 255, 90] } }),
  I({ id: 'fuel_rod', name: 'Топливный стержень', desc: 'Урановое топливо для атомного реактора: 5 минут на полной мощности.', weight: 3, stack: 20, price: 600, shape: [0.12, 0.42, 0.12], icon: { kind: 'cell', c: [80, 90, 80], c2: [120, 255, 90] } }),
  I({ id: 'nuclear_waste', name: 'Ядерные отходы', desc: 'Отработанный стержень. Продать нельзя — храните в ящиках подальше от людей.', weight: 3, stack: 20, price: 0, shape: [0.2, 0.3, 0.2], icon: { kind: 'cell', c: [214, 180, 40], c2: [40, 40, 40] } }),
  I({ id: 'superconductor', name: 'Сверхпроводник', desc: 'Кабель без сопротивления. Нужен телепортам и ядру мегапроекта.', weight: 1, stack: 50, price: 450, shape: [0.3, 0.1, 0.3], icon: { kind: 'wire', c: [120, 200, 255] } }),
  ...PACKS.flatMap((p) => p.items ?? []),
  I({ id: 'sci_modern', name: 'Очко науки «Высокие технологии»', desc: 'Производится лабораторией из процессора и стального слитка.', weight: 0, stack: 999, price: 0, icon: { kind: 'bulb', c: [120, 220, 255], c2: [60, 70, 90] } }),
].map((d) => [d.id, d]));
for (const p of PACKS) p.afterItems?.(ITEMS);
/** Обычный предмет для качественного варианта (★/★★) или сам id (пакет «Производство»). */
export const baseOf = (id: string) => ITEMS[id]?.base ?? id;

const cache = new Map<string, string>();
const hexRgb = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const WOOD: RGB = [122, 84, 50];

/** Иконка предмета как data-URL (16x16, показывать с image-rendering: pixelated). */
export function itemIcon(id: string): string {
  const hit = cache.get(id);
  if (hit) return hit;
  // неизвестный id (жидкость в статистике, предмет удалённого мода) — капля цвета жидкости, а не падение окна
  const def = ITEMS[id] ?? { icon: { kind: 'drop', c: hexRgb(FLUIDS[id]?.color ?? 0x8a8a8a) } } as unknown as ItemDef;
  const [cv, ctx] = makeCanvas(16, 16);
  const rnd = mulberry32(id.length * 977 + id.charCodeAt(0) * 31 + id.charCodeAt(id.length - 1));
  const P = (x: number, y: number, c: RGB, k = 1) => {
    ctx.fillStyle = `rgb(${Math.min(255, c[0] * k) | 0},${Math.min(255, c[1] * k) | 0},${Math.min(255, c[2] * k) | 0})`;
    ctx.fillRect(x, y, 1, 1);
  };
  const { kind, c } = def.icon, c2 = def.icon.c2 ?? c;
  const blob = (cx: number, cy: number, rx: number, ry: number, col: RGB, spots: RGB | null) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (rnd() - 0.5) * 0.25;
      if (d > 1) continue;
      const light = 1.18 - ((x - cx + rx) / (rx * 2)) * 0.2 - ((y - cy + ry) / (ry * 2)) * 0.45;
      P(x, y, d > 0.72 ? col : col, d > 0.72 ? 0.6 : light);
    }
    if (spots) for (let i = 0; i < 7; i++) {
      const x = Math.round(cx + (rnd() - 0.5) * rx * 1.3), y = Math.round(cy + (rnd() - 0.5) * ry * 1.3);
      P(x, y, spots, 1.1); P(x + 1, y, spots, 0.9);
    }
  };
  switch (kind) {
    case 'chunk': blob(7.5, 8.5, 6, 5, c, def.icon.c2 ? c2 : null); break;
    case 'pile': blob(7.5, 10.5, 6.5, 3.6, c, null); blob(7.5, 7.5, 3.6, 3, c, null); break;
    case 'log':
      for (let y = 5; y < 12; y++) for (let x = 2; x < 14; x++) P(x, y, c, y === 5 ? 1.2 : y === 11 ? 0.65 : y % 3 === 0 ? 0.85 : 1);
      for (let y = 5; y < 12; y++) { P(12, y, [214, 178, 122], 1); P(13, y, [214, 178, 122], 0.9); }
      P(12, 8, [150, 110, 70]); P(13, 8, [150, 110, 70]); P(12, 6, [176, 140, 92]); P(13, 10, [176, 140, 92]);
      for (let y = 5; y < 12; y++) P(1, y, c, 0.6);
      break;
    case 'axe': case 'pick':
      for (let i = 0; i < 11; i++) { P(3 + i, 13 - i, WOOD, 1); P(4 + i, 13 - i, WOOD, 0.72); }
      if (kind === 'axe') {
        for (let y = 1; y < 8; y++) for (let x = 8; x < 14; x++) if (x - 8 + (7 - y) > 2 && Math.abs(x - 11) + Math.abs(y - 4) < 5) P(x, y, c, y < 3 ? 1.25 : x > 12 ? 1.3 : 1);
      } else {
        for (let i = 0; i < 10; i++) { const x = 5 + i, y = Math.round(1 + (i * i) / 22 + (i < 5 ? (5 - i) * 0.5 : 0)); P(x, y, c, 1.2); P(x, y + 1, c, 0.85); }
        P(4, 4, c, 0.8); P(14, 6, c, 0.8); P(14, 7, c, 0.7);
      }
      break;
    case 'berries':
      for (const [x, y] of [[5, 9], [9, 8], [7, 11], [11, 11]]) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) P(x + dx, y + dy, c, dx + dy < 0 ? 1.15 : dx + dy > 0 ? 0.7 : 1);
        P(x - 1, y - 1, [255, 200, 200]);
      }
      for (let i = 0; i < 5; i++) P(6 + i, 6 - Math.round(i / 2), [70, 140, 60]);
      P(10, 3, [90, 170, 76]); P(11, 3, [90, 170, 76]); P(11, 2, [90, 170, 76]);
      break;
    case 'fiber':
      for (let s = 0; s < 4; s++) for (let i = 0; i < 11; i++) P(3 + s * 3 + Math.round(Math.sin(i * 0.7 + s) * 1.2), 3 + i, c, 0.8 + (s % 2) * 0.3);
      for (let x = 3; x < 14; x++) { P(x, 8, WOOD, 1.1); P(x, 9, WOOD, 0.75); }
      break;
    case 'ingot':
      for (let y = 6; y < 12; y++) for (let x = 2 + (y - 6) * 0 ; x < 14; x++) { const inset = y < 8 ? 2 - (y - 6) : 0; if (x < 2 + inset || x > 13 - inset) continue; P(x, y, c, y < 8 ? 1.3 : y === 11 ? 0.6 : x > 11 ? 0.8 : 1); }
      P(4, 7, [255, 255, 255], 1); P(5, 7, [255, 255, 255], 0.9);
      break;
    case 'plate':
      for (let y = 4; y < 13; y++) for (let x = 2; x < 14; x++) { const sk = Math.floor((12 - y) / 3); if (x < 2 + sk || x > 13 - (2 - sk)) continue; P(x, y, c, y === 4 ? 1.35 : y === 12 ? 0.6 : 1 + (x - y) % 5 * 0.02); }
      P(4, 6, [80, 80, 80]); P(11, 11, [80, 80, 80]); P(4, 11, [80, 80, 80]); P(11, 6, [80, 80, 80]);
      break;
    case 'rod':
      for (const o of [0, 4]) for (let i = 0; i < 11; i++) { P(2 + i + o / 2, 12 - i + o - 2, c, 1.25); P(3 + i + o / 2, 12 - i + o - 2, c, 0.75); }
      break;
    case 'pipe':
      for (let y = 6; y < 11; y++) for (let x = 2; x < 14; x++) P(x, y, c, y === 6 ? 1.35 : y === 10 ? 0.6 : 1);
      for (let y = 5; y < 12; y++) { P(2, y, c, 0.7); P(13, y, c, 0.7); P(3, y, c, 1.1); }
      P(13, 8, [40, 30, 20]); P(13, 7, [40, 30, 20]);
      break;
    case 'gear':
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dx = x - 7.5, dy = y - 7.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        const tooth = Math.cos(a * 8) > 0.3 ? 7.4 : 5.8;
        if (r < tooth && r > 2.2) P(x, y, c, r > 5.6 ? 0.85 : 1.15 - (dx + dy) * 0.02);
      }
      break;
    case 'brick':
      for (let y = 5; y < 12; y++) for (let x = 2; x < 14; x++) P(x, y, c, y === 5 ? 1.3 : y === 11 ? 0.6 : x === 13 ? 0.75 : 1);
      for (let x = 2; x < 14; x++) P(x, 8, c, 0.7);
      P(7, 6, c, 0.7); P(7, 7, c, 0.7); P(5, 9, c, 0.7); P(10, 10, c, 0.7);
      break;
    case 'plank':
      for (let s2 = 0; s2 < 2; s2++) for (let y = 4 + s2 * 5; y < 8 + s2 * 5; y++) for (let x = 1 + s2; x < 15 - s2; x++) P(x, y, c, y === 4 + s2 * 5 ? 1.2 : y === 7 + s2 * 5 ? 0.65 : (x * 7 + y) % 9 === 0 ? 0.8 : 1);
      break;
    case 'frame':
      for (let i = 2; i < 14; i++) { P(i, 2, c, 1.3); P(i, 13, c, 0.7); P(2, i, c, 1.1); P(13, i, c, 0.8); P(i, i, c, 1); P(i + 1 > 13 ? 13 : i + 1, i, c, 0.7); }
      for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) P(x, y, [90, 90, 96]);
      break;
    case 'mech':
      for (let y = 4; y < 14; y++) for (let x = 2; x < 14; x++) P(x, y, c2, y === 4 ? 1.3 : y === 13 ? 0.6 : 1);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const dx = x - 8, dy = y - 7, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        if (r < (Math.cos(a * 6) > 0.2 ? 5.2 : 4.2) && r > 1.5) P(x, y, c, 1.15 - dy * 0.04);
      }
      P(8, 7, [40, 30, 20]);
      break;
    case 'wire':
      for (let r = 6; r >= 2; r -= 2) for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; P(Math.round(7.5 + Math.cos(t) * r), Math.round(8 + Math.sin(t) * r * 0.8), c, 0.8 + (Math.sin(t) > 0 ? 0.35 : 0)); }
      break;
    case 'coil':
      for (let y = 3; y < 13; y++) for (let x = 4; x < 12; x++) P(x, y, (y % 2) ? c : c2, x < 6 ? 1.25 : x > 10 ? 0.7 : 1);
      for (let x = 3; x < 13; x++) { P(x, 2, c2, 1.2); P(x, 13, c2, 0.7); }
      break;
    case 'bulb':
      for (let y = 1; y < 11; y++) for (let x = 3; x < 13; x++) { const d = Math.hypot(x - 7.5, y - 6) ; if (d < 4.8) P(x, y, c, d < 2 ? 1.25 : 1 - d * 0.04); }
      for (let y = 11; y < 15; y++) for (let x = 6; x < 10; x++) P(x, y, c2, y % 2 ? 0.8 : 1.15);
      P(6, 4, [255, 255, 255]);
      break;
    case 'cell':
      for (let y = 3; y < 15; y++) for (let x = 4; x < 12; x++) P(x, y, c, x < 6 ? 1.3 : x > 10 ? 0.7 : 1);
      for (let x = 6; x < 10; x++) { P(x, 2, c2, 1.2); P(x, 1, c2, 1); }
      for (let x = 4; x < 12; x++) { P(x, 6, c2, 0.9); P(x, 11, c2, 0.9); }
      break;
    case 'wrench':
      for (let i = 0; i < 9; i++) { P(3 + i, 12 - i, c, 1.15); P(4 + i, 12 - i, c, 0.75); }
      for (const [x, y] of [[11, 2], [12, 2], [13, 3], [13, 4], [10, 2], [13, 5], [12, 6], [9, 3]]) P(x, y, c, 1.2);
      P(11, 4, [30, 30, 34]); P(12, 4, [30, 30, 34]); P(11, 3, [30, 30, 34]);
      for (const [x, y] of [[2, 12], [2, 13], [3, 14], [4, 14], [1, 13], [4, 13]]) P(x, y, c, 0.95);
      P(3, 13, [30, 30, 34]);
      break;
    case 'gun':
      for (let i = 0; i < 12; i++) { P(2 + i, 9 - Math.floor(i / 4), c, 1.2); P(2 + i, 10 - Math.floor(i / 4), c, 0.8); }
      for (let y = 9; y < 14; y++) for (let x = 2; x < 6; x++) if (x - 2 < 14 - y) P(x, y, c2, x === 2 ? 0.7 : 1);
      P(7, 11, c, 0.7); P(8, 11, c, 0.7); P(8, 12, c, 0.6);
      P(13, 6, c2, 1.4); P(14, 6, c2, 1.2);
      break;
    case 'ammo':
      for (const [ox, oy] of [[3, 5], [7, 3], [11, 6]]) {
        for (let y = 0; y < 7; y++) for (let x = 0; x < 3; x++) P(ox + x, oy + y + 2, c, x === 0 ? 1.25 : x === 2 ? 0.7 : 1);
        P(ox + 1, oy + 1, c, 1.1); P(ox, oy + 2, c, 1.2); P(ox + 2, oy + 2, c, 0.8);
        for (let x = 0; x < 3; x++) P(ox + x, oy + 9, c, 0.55);
      }
      break;
    case 'armor':
      for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
        const neck = y < 5 && x > 5 && x < 10, arm = y > 7 && (x < 4 || x > 11);
        if (neck || arm) continue;
        P(x, y, def.icon.c2 && (x === 7 || x === 8) ? c2 : c, x < 5 ? 1.2 : x > 10 ? 0.75 : y === 13 ? 0.6 : 1);
      }
      for (let x = 4; x < 12; x++) P(x, 9, c, 0.65);
      break;
    case 'claw':
      for (let i = 0; i < 10; i++) { const w = Math.max(1, 3 - Math.floor(i / 3)); for (let k = 0; k < w; k++) P(4 + Math.round(i * 0.6) + k, 13 - i, c, k === 0 ? 1.2 : 0.8); }
      for (let i = 0; i < 7; i++) P(10 + Math.round(i * 0.3), 13 - i, c, 0.9);
      break;
    case 'core':
      blob(7.5, 8, 5.5, 5.5, c, null);
      for (let i = 0; i < 9; i++) { const a = i * 0.7; P(Math.round(7.5 + Math.cos(a) * (1 + i * 0.35)), Math.round(8 + Math.sin(a) * (1 + i * 0.35)), c2, 1.3); }
      break;
    case 'box':
      for (let y = 5; y < 14; y++) for (let x = 2; x < 14; x++) P(x, y, c, y === 5 ? 1.3 : y === 13 ? 0.6 : x === 2 ? 1.1 : x === 13 ? 0.75 : 1);
      for (let x = 2; x < 14; x++) P(x, 8, c, 0.7);
      for (const [x, y] of [[5, 3], [6, 3], [5, 4], [9, 2], [10, 3], [11, 4], [8, 4]]) P(x, y, c2, 1.15);
      break;
    case 'drop':
      for (let y = 2; y < 14; y++) { const w = y < 8 ? (y - 2) * 0.55 : 3.4 - Math.max(0, y - 11) * 1.1; for (let x = Math.round(7.5 - w); x <= Math.round(7.5 + w); x++) P(x, y, c, x < 7 ? 1.2 : y > 11 ? 0.7 : 1); }
      P(6, 8, [255, 236, 170]); P(6, 9, [255, 236, 170]);
      break;
  }
  // качество (пакет «Производство»): звёздочки в правом верхнем углу — ★ золотая, ★★ две (золотая и розовая)
  if (def.qual) {
    const star = (x: number, y: number, col: RGB) => { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) P(x + dx, y + dy, dx || dy ? col : [255, 255, 235]); };
    star(14, 1, [255, 200, 40]);
    if (def.qual === 2) star(11, 1, [255, 120, 220]);
  }
  const url = cv.toDataURL();
  cache.set(id, url);
  return url;
}
