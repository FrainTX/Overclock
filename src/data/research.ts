// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Дерево исследований эпохи пара. Открывает постройки, рецепты и бонусы.
export type Sci = 'basic' | 'mech' | 'elec' | 'chem' | 'modern' | 'heavy' | 'space';
export const SCI_NAMES: Record<Sci, string> = { basic: 'Основы', mech: 'Механика', elec: 'Электротехника', chem: 'Химия', modern: 'Высокие технологии', heavy: 'Инженерия', space: 'Космос' };
/** Шесть эпох игры. */
export type BaseEra = 'steam' | 'elec' | 'chem' | 'heavy' | 'modern' | 'space';
export type Era = BaseEra | 'mat' | 'grid' | 'logi' | 'auto' | 'eco' | 'sci' | 'deep' | 'final' | 'mods';
export const ERAS: [Era, string][] = [['steam', 'Эпоха пара'], ['elec', 'Электричество'], ['chem', 'Нефть и химия'], ['heavy', 'Комбинаты'], ['modern', 'Современность'], ['space', 'Орбита'],
  // ветки технологий (пакет «Технологии», 0.20)
  ['mat', 'Материалы'], ['grid', 'Энергосистема'], ['logi', 'Логистика'], ['auto', 'Автоматизация и ИИ'], ['eco', 'Экология и жизнь'], ['sci', 'Фундаментальная наука'], ['deep', 'Дальний космос'], ['final', 'Финал: «Оверклок»'], ['mods', 'Моды']];
/** Первые шесть вкладок — эпохи, дальше — ветки технологий. */
export const ERA_COUNT = 6;

export interface Bonus { machineSpeed?: number; cleanEff?: number; powerEff?: number; modules?: boolean; slots?: number; speed?: number; priceMul?: number; labSpeed?: number; fuelEff?: number; overclock?: boolean; tool?: number; /** доля скидки на зарплату рабочих */ wage?: number; /** голод медленнее на долю */ hunger?: number;
  /** генераторы дают больше (доля, до +60%) */ genBoost?: number; /** стадии мегапроекта дешевле (доля, до −45%) */ megaCut?: number; /** износ машин меньше (доля, до −60%) */ wearCut?: number }
export interface ResearchDef {
  id: string; name: string; desc: string;
  col: number; row: number;              // позиция в дереве
  era?: Era;                             // по умолчанию — пар
  money: number; sci: Partial<Record<Sci, number>>;
  req: string[];
  buildings?: string[]; recipes?: string[]; bonus?: Bonus;
}

import { PACKS } from './ext';
const R = (d: ResearchDef) => d;
export const RESEARCH: ResearchDef[] = [
  // колонка 0 — старт
  R({ id: 'steam_power', name: 'Паровая энергия', desc: 'Котёл и паропроводы — сердце эпохи пара.', col: 0, row: 0, money: 250, sci: { basic: 8 }, req: [], buildings: ['boiler', 'pipe'] }),
  R({ id: 'logistics1', name: 'Логистика I', desc: 'Разделитель потоков и сортировщик (отводит шлак и лишние предметы).', col: 0, row: 1, money: 120, sci: { basic: 4 }, req: [], buildings: ['splitter', 'sorter'] }),
  R({ id: 'charcoal', name: 'Углежжение', desc: 'Пережигайте дрова в уголь, который горит вдвое дольше.', col: 0, row: 2, money: 80, sci: { basic: 3 }, req: [], recipes: ['charcoal'] }),
  R({ id: 'backpack1', name: 'Кожаный рюкзак', desc: '+9 слотов инвентаря.', col: 0, row: 3, money: 300, sci: { basic: 6 }, req: [], bonus: { slots: 9 } }),
  R({ id: 'trade1', name: 'Торговые связи', desc: 'Местная цена сбыта 80% → 90%.', col: 0, row: 4, money: 400, sci: { basic: 10 }, req: [], bonus: { priceMul: 0.1 } }),
  R({ id: 'floors', name: 'Строительные конструкции', desc: 'Перекрытия на опорах и лестницы — стройте завод в несколько этажей.', col: 0, row: 5, money: 300, sci: { basic: 8 }, req: [], buildings: ['floor', 'stairs'] }),
  R({ id: 'workers', name: 'Наёмный труд', desc: 'Барак рабочих: лесорубы, шахтёры и операторы машин.', col: 0, row: 6, money: 350, sci: { basic: 6 }, req: [], buildings: ['hut'] }),
  // колонка 1
  R({ id: 'woodwork', name: 'Деревообработка', desc: 'Паровая лесопилка: брёвна → доски.', col: 1, row: 0, money: 200, sci: { basic: 10 }, req: ['steam_power'], buildings: ['sawmill'], recipes: ['planks'] }),
  R({ id: 'mining1', name: 'Паровое бурение', desc: 'Паровой бур — автоматическая добыча с залежей.', col: 1, row: 1, money: 500, sci: { basic: 15 }, req: ['steam_power'], buildings: ['drill'] }),
  R({ id: 'metalwork', name: 'Металлообработка', desc: 'Паровой пресс: слитки → пластины.', col: 1, row: 2, money: 450, sci: { basic: 15 }, req: ['steam_power'], buildings: ['press'], recipes: ['press_iron', 'press_copper', 'slag_brick'] }),
  R({ id: 'bricks', name: 'Обжиг глины', desc: 'Кирпич из глины — для котлов высокого давления.', col: 1, row: 3, money: 150, sci: { basic: 6 }, req: ['charcoal'], recipes: ['fire_brick'] }),
  R({ id: 'exo1', name: 'Паровой экзоскелет', desc: 'Скорость бега и ходьбы +15%.', col: 1, row: 4, money: 700, sci: { basic: 15 }, req: ['backpack1'], bonus: { speed: 0.15 } }),
  R({ id: 'lifts', name: 'Конвейерные подъёмники', desc: 'Лифты для предметов между этажами (вверх и вниз).', col: 1, row: 5, money: 600, sci: { basic: 15 }, req: ['floors', 'logistics1'], buildings: ['lift_up', 'lift_down'] }),
  // колонка 2
  R({ id: 'machining', name: 'Токарное дело', desc: 'Токарный станок: прутья, трубы, шестерни.', col: 2, row: 0, money: 600, sci: { basic: 20 }, req: ['metalwork'], buildings: ['lathe'], recipes: ['lathe_rod', 'lathe_pipe'] }),
  R({ id: 'bronze', name: 'Бронза', desc: 'Сплав меди и олова. Бронзовые слитки и пластины.', col: 2, row: 1, money: 350, sci: { basic: 12 }, req: ['metalwork'], recipes: ['bronze_ingots', 'press_bronze'] }),
  R({ id: 'alt_bricks', name: 'Холодная прессовка', desc: 'Альтернатива: пресс делает каменные блоки без топлива.', col: 2, row: 2, money: 250, sci: { basic: 10 }, req: ['metalwork'], recipes: ['press_brick'] }),
  R({ id: 'alt_planks', name: 'Пропитка смолой', desc: 'Альтернатива: 2 бревна + смола → 5 досок.', col: 2, row: 3, money: 200, sci: { basic: 8 }, req: ['woodwork'], recipes: ['planks_fine'] }),
  R({ id: 'lab2', name: 'Научный метод', desc: 'Лаборатории работают вдвое быстрее.', col: 2, row: 4, money: 800, sci: { basic: 25 }, req: ['trade1'], bonus: { labSpeed: 1 } }),
  // колонка 3
  R({ id: 'gears', name: 'Зубчатые передачи', desc: 'Бронзовые шестерни на токарном станке. Открывает науку «Механика».', col: 3, row: 0, money: 700, sci: { basic: 25 }, req: ['machining', 'bronze'], recipes: ['lathe_gear', 'sci_mech'] }),
  R({ id: 'alt_iron_gear', name: 'Железные шестерни', desc: 'Альтернатива без бронзы: шестерня из пластин.', col: 3, row: 1, money: 400, sci: { basic: 15 }, req: ['machining'], recipes: ['lathe_iron_gear', 'sci_mech_iron'] }),
  R({ id: 'alt_bronze', name: 'Прямой сплав', desc: 'Альтернатива: бронза прямо из руды в печи.', col: 3, row: 2, money: 500, sci: { basic: 20 }, req: ['bronze'], recipes: ['bronze_alloy'] }),
  R({ id: 'tools2', name: 'Стальной инструмент', desc: 'Топор и кирка вдвое сильнее.', col: 3, row: 3, money: 600, sci: { basic: 20 }, req: ['metalwork'], bonus: { tool: 3 } }),
  R({ id: 'trade2', name: 'Оптовые контракты', desc: 'Местная цена сбыта 90% → 100%.', col: 3, row: 4, money: 1500, sci: { basic: 30 }, req: ['trade1', 'lab2'], bonus: { priceMul: 0.1 } }),
  // колонка 4
  R({ id: 'assembly', name: 'Сборочное производство', desc: 'Сборочный стенд: рамы и механизмы — дорогие товары.', col: 4, row: 0, money: 2000, sci: { basic: 30, mech: 10 }, req: ['gears'], buildings: ['assembler'], recipes: ['asm_frame', 'asm_mechanism'] }),
  R({ id: 'economizer', name: 'Экономайзер', desc: 'Котлы и печи тратят на 25% меньше топлива.', col: 4, row: 1, money: 1200, sci: { basic: 20, mech: 8 }, req: ['gears'], bonus: { fuelEff: 0.25 } }),
  R({ id: 'overclock', name: 'Разгон', desc: 'Машины можно разогнать до 150%: быстрее, но пара и топлива уходит непропорционально больше.', col: 4, row: 2, money: 1800, sci: { basic: 25, mech: 12 }, req: ['gears'], bonus: { overclock: true } }),
  R({ id: 'backpack2', name: 'Экспедиционный рюкзак', desc: 'Ещё +9 слотов.', col: 4, row: 3, money: 1200, sci: { basic: 20, mech: 5 }, req: ['exo1', 'gears'], bonus: { slots: 9 } }),
  R({ id: 'exo2', name: 'Усиленный экзоскелет', desc: 'Скорость передвижения ещё +15%.', col: 4, row: 4, money: 2200, sci: { basic: 25, mech: 15 }, req: ['exo1', 'gears'], bonus: { speed: 0.15 } }),
  R({ id: 'modules', name: 'Модули машин', desc: 'Слоты модулей в машинах. Форсунка (скорость) и регулятор Уатта (экономия).', col: 4, row: 5, money: 2500, sci: { basic: 30, mech: 20 }, req: ['assembly'], recipes: ['asm_mod_speed', 'asm_mod_eff'], bonus: { modules: true } }),
  R({ id: 'modules2', name: 'Точная механика', desc: 'Модули продуктивности и качества: лишние изделия и «отличные» товары.', col: 5, row: 5, money: 5000, sci: { basic: 40, mech: 40 }, req: ['modules'], recipes: ['asm_mod_prod', 'asm_mod_quality'] }),
  // колонка 5 — тиры Mk II
  R({ id: 'belt2', name: 'Скоростная лента', desc: 'Конвейер Mk II: 2.6 клетки/с.', col: 5, row: 0, money: 1500, sci: { basic: 20, mech: 15 }, req: ['assembly'], buildings: ['belt2'] }),
  R({ id: 'boiler2', name: 'Котёл высокого давления', desc: 'Котёл Mk II: 16 пар/с из кирпича и котловых узлов.', col: 5, row: 1, money: 3000, sci: { basic: 30, mech: 25 }, req: ['assembly', 'bricks'], buildings: ['boiler2'], recipes: ['asm_boiler_unit'] }),
  R({ id: 'drill2', name: 'Ударное бурение', desc: 'Бур Mk II: вдвое быстрее.', col: 5, row: 2, money: 3500, sci: { basic: 30, mech: 30 }, req: ['assembly', 'mining1'], buildings: ['drill2'] }),
  R({ id: 'furnace2', name: 'Кирпичная печь', desc: 'Печь Mk II: на 70% быстрее.', col: 5, row: 3, money: 2500, sci: { basic: 30, mech: 20 }, req: ['assembly', 'bricks'], buildings: ['furnace2'] }),
  R({ id: 'alt_mech', name: 'Механизм без бронзы', desc: 'Альтернатива: механизм из железных шестерней.', col: 5, row: 4, money: 2000, sci: { mech: 25 }, req: ['assembly', 'alt_iron_gear'], recipes: ['asm_mechanism_iron'] }),
  // ═════ ЭЛЕКТРИЧЕСТВО ═════
  R({ era: 'elec', id: 'electricity', name: 'Электричество', desc: 'Паровой генератор, столбы ЛЭП, медный провод и изоляторы. Открывает науку «Электротехника».', col: 0, row: 0, money: 3000, sci: { basic: 40, mech: 20 }, req: ['gears', 'bricks'], buildings: ['steam_gen', 'pole'], recipes: ['lathe_wire', 'fire_insulator'] }),
  R({ era: 'elec', id: 'coils', name: 'Электромагнетизм', desc: 'Катушки и наука «Электротехника» (катушка + изолятор).', col: 0, row: 1, money: 1500, sci: { basic: 30, mech: 15 }, req: ['electricity', 'assembly'], recipes: ['asm_coil', 'sci_elec'] }),
  R({ era: 'elec', id: 'e_light', name: 'Электрический свет', desc: 'Лампы накаливания и электрофонари.', col: 0, row: 2, money: 1200, sci: { basic: 20, elec: 5 }, req: ['coils'], buildings: ['elamp'], recipes: ['asm_bulb'] }),
  R({ era: 'elec', id: 'wind', name: 'Энергия ветра', desc: 'Ветряк: энергия без топлива.', col: 0, row: 3, money: 2500, sci: { mech: 20, elec: 10 }, req: ['coils'], buildings: ['windmill'] }),
  R({ era: 'elec', id: 'logic1', name: 'Релейная логика', desc: 'Реле, рычаг, логический вентиль и сигнальный провод: включайте и выключайте машины сигналами.', col: 0, row: 4, money: 2000, sci: { basic: 20, elec: 10 }, req: ['coils'], buildings: ['lever', 'gate', 'link'], recipes: ['asm_relay'] }),
  R({ era: 'elec', id: 'motors', name: 'Электромотор', desc: 'Мотор — основа машин Mk III.', col: 1, row: 0, money: 3500, sci: { mech: 30, elec: 20 }, req: ['coils'], recipes: ['asm_motor'] }),
  R({ era: 'elec', id: 'alt_motor', name: 'Мотор без бронзы', desc: 'Альтернатива: мотор на железных шестернях.', col: 1, row: 1, money: 2000, sci: { mech: 20, elec: 15 }, req: ['motors', 'alt_iron_gear'], recipes: ['asm_motor_iron'] }),
  R({ era: 'elec', id: 'battery', name: 'Аккумуляторы', desc: 'Гальванические элементы (медь, олово, соль) и аккумулятор на 6000 кДж.', col: 1, row: 2, money: 4000, sci: { mech: 20, elec: 30 }, req: ['coils'], buildings: ['battery'], recipes: ['asm_cell'] }),
  R({ era: 'elec', id: 'sensors', name: 'Датчики', desc: 'Датчик склада и датчик ленты: автоматика по количеству и потоку.', col: 1, row: 3, money: 2500, sci: { elec: 20 }, req: ['logic1'], buildings: ['sensor', 'beltsensor'] }),
  R({ era: 'elec', id: 'timers', name: 'Таймеры и счётчики', desc: 'Периодические сигналы и подсчёт партий.', col: 1, row: 4, money: 2500, sci: { elec: 25 }, req: ['logic1'], buildings: ['timer', 'counter'] }),
  R({ era: 'elec', id: 'arc', name: 'Дуговая плавка', desc: 'Дуговая печь Mk III: в 2.5 раза быстрее и без топлива.', col: 2, row: 0, money: 6000, sci: { mech: 30, elec: 40 }, req: ['motors'], buildings: ['arc_furnace'] }),
  R({ era: 'elec', id: 'e_machining', name: 'Электрификация станков', desc: 'Электропресс и электростанок Mk III.', col: 2, row: 1, money: 7000, sci: { mech: 40, elec: 40 }, req: ['motors'], buildings: ['e_press', 'e_lathe'] }),
  R({ era: 'elec', id: 'e_drill', name: 'Электробурение', desc: 'Электробур Mk III — втрое быстрее парового.', col: 2, row: 2, money: 8000, sci: { mech: 40, elec: 50 }, req: ['motors', 'drill2'], buildings: ['e_drill'] }),
  R({ era: 'elec', id: 'hv', name: 'Высокое напряжение', desc: 'Мачты на 22 клетки — тяните сеть к дальним залежам.', col: 2, row: 3, money: 5000, sci: { elec: 40 }, req: ['electricity', 'battery'], buildings: ['pole_hv'] }),
  R({ era: 'elec', id: 'belt3', name: 'Электрический конвейер', desc: 'Конвейер Mk III: 4 клетки/с.', col: 2, row: 4, money: 6000, sci: { mech: 30, elec: 40 }, req: ['motors', 'belt2'], buildings: ['belt3'] }),
  R({ era: 'elec', id: 'e_assembly', name: 'Конвейерная сборка', desc: 'Электросборщик Mk III — вдвое быстрее.', col: 3, row: 0, money: 12000, sci: { mech: 60, elec: 70 }, req: ['e_machining'], buildings: ['e_assembler'] }),
  R({ era: 'elec', id: 'controller', name: 'Программируемая логика', desc: 'Контроллер с программой из визуальных блоков и 4 входами.', col: 4, row: 0, money: 8000, sci: { elec: 60 }, req: ['sensors', 'timers'], buildings: ['controller'] }),
  R({ era: 'elec', id: 'transformers', name: 'Трансформаторы', desc: 'Все электромашины потребляют на 20% меньше.', col: 3, row: 1, money: 9000, sci: { elec: 80 }, req: ['hv'], bonus: { powerEff: 0.2 } }),
  R({ era: 'elec', id: 'backpack3', name: 'Электрический экзоскелет', desc: 'Скорость +20% и +9 слотов инвентаря.', col: 3, row: 2, money: 8000, sci: { mech: 40, elec: 40 }, req: ['motors', 'exo2'], bonus: { speed: 0.2, slots: 9 } }),
  R({ era: 'elec', id: 'trade3', name: 'Телеграф', desc: 'Быстрые сделки: местная цена сбыта +10%.', col: 3, row: 3, money: 7000, sci: { elec: 50 }, req: ['coils', 'trade2'], bonus: { priceMul: 0.1 } }),
  R({ era: 'elec', id: 'lab3', name: 'Электролаборатория', desc: 'Лаборатории ещё вдвое быстрее.', col: 3, row: 4, money: 10000, sci: { mech: 50, elec: 60 }, req: ['lab2', 'coils'], bonus: { labSpeed: 1 } }),
  // ═════ НЕФТЬ И ХИМИЯ ═════
  R({ era: 'chem', id: 'ecology', name: 'Экология', desc: 'Угольные фильтры и противогаз: защита от токсичного воздуха.', col: 0, row: 0, money: 1500, sci: { basic: 20, mech: 10 }, req: ['steam_power', 'charcoal'], recipes: ['chem_filter', 'asm_gas_mask'] }),
  R({ era: 'chem', id: 'fluids', name: 'Трубопроводы', desc: 'Трубы, цистерны и водяной насос.', col: 0, row: 1, money: 4000, sci: { mech: 30, elec: 20 }, req: ['motors'], buildings: ['fpipe', 'tank', 'water_pump'] }),
  R({ era: 'chem', id: 'oil', name: 'Нефтедобыча', desc: 'Нефтевышка на нефтяных залежах пустынь и солончаков.', col: 0, row: 2, money: 6000, sci: { mech: 30, elec: 40 }, req: ['fluids'], buildings: ['oil_rig'] }),
  R({ era: 'chem', id: 'refining', name: 'Нефтепереработка', desc: 'НПЗ: нефть → топливо + гудрон.', col: 0, row: 3, money: 9000, sci: { mech: 40, elec: 50 }, req: ['oil'], buildings: ['refinery'], recipes: ['refine'] }),
  R({ era: 'chem', id: 'chemistry', name: 'Химия', desc: 'Химический завод, пластик и сера. Наука «Химия» (пластик + сера). Химзавод также делает фильтры.', col: 1, row: 0, money: 10000, sci: { elec: 60 }, req: ['refining'], buildings: ['chem'], recipes: ['chem_plastic', 'chem_sulfur', 'chem_filter', 'sci_chem'] }),
  R({ era: 'chem', id: 'diesel', name: 'Дизельная энергетика', desc: 'Дизельный генератор: 120 кВт на топливе.', col: 1, row: 1, money: 8000, sci: { elec: 40, chem: 10 }, req: ['refining', 'chemistry'], buildings: ['diesel_gen'] }),
  R({ era: 'chem', id: 'acid', name: 'Серная кислота', desc: 'Кислота из серы и воды.', col: 1, row: 2, money: 7000, sci: { chem: 25 }, req: ['chemistry'], recipes: ['chem_acid'] }),
  R({ era: 'chem', id: 'rubber', name: 'Вулканизация', desc: 'Резина из смолы и серы.', col: 1, row: 3, money: 6000, sci: { chem: 20 }, req: ['chemistry'], recipes: ['chem_rubber'] }),
  R({ era: 'chem', id: 'circuits', name: 'Печатные платы', desc: 'Травление меди на пластике кислотой. Дорогой товар и основа следующей эпохи.', col: 2, row: 0, money: 15000, sci: { elec: 60, chem: 50 }, req: ['acid'], recipes: ['chem_circuit'] }),
  R({ era: 'chem', id: 'scrubbers', name: 'Очистка воздуха', desc: 'Очиститель воздуха вытягивает загрязнение района.', col: 2, row: 1, money: 9000, sci: { elec: 40, chem: 30 }, req: ['ecology', 'chemistry'], buildings: ['scrubber'] }),
  R({ era: 'chem', id: 'cat_filter', name: 'Каталитический фильтр', desc: 'Модуль, снижающий выбросы машины на 60%.', col: 2, row: 2, money: 12000, sci: { chem: 60 }, req: ['circuits', 'modules', 'scrubbers'], recipes: ['asm_mod_clean'] }),
  R({ era: 'chem', id: 'cracking', name: 'Крекинг', desc: 'Альтернатива: больше топлива из нефти без гудрона.', col: 2, row: 3, money: 9000, sci: { chem: 40 }, req: ['refining', 'chemistry'], recipes: ['refine_crack'] }),
  R({ era: 'chem', id: 'lubricants', name: 'Смазочные масла', desc: 'Альтернатива НПЗ — смазка; синтетическая резина на смазке.', col: 3, row: 0, money: 11000, sci: { chem: 50 }, req: ['rubber', 'cracking'], recipes: ['refine_lube', 'chem_rubber_lube'] }),
  R({ era: 'chem', id: 'green', name: 'Зелёные технологии', desc: 'Все машины загрязняют на 30% меньше.', col: 3, row: 1, money: 20000, sci: { chem: 80, elec: 40 }, req: ['cat_filter'], bonus: { cleanEff: 0.3 } }),
  R({ era: 'chem', id: 'lab4', name: 'Химическая лаборатория', desc: 'Лаборатории ещё в 1.5 раза быстрее.', col: 3, row: 2, money: 15000, sci: { chem: 60 }, req: ['chemistry', 'lab3'], bonus: { labSpeed: 1 } }),
  // ═════ оборона и ремонт (этап 4) ═════
  R({ id: 'defense1', name: 'Оборона', desc: 'Частокол и ворота — защитите завод от существ. Кожаная куртка из хитина (пресс).', col: 0, row: 7, money: 200, sci: { basic: 6 }, req: [], buildings: ['wall_wood', 'wall_gate'], recipes: ['press_leather'] }),
  R({ id: 'repair', name: 'Ремонтное дело', desc: 'Запчасти и гаечные ключи на токарном станке. В бараке можно нанять ремонтника.', col: 1, row: 7, money: 400, sci: { basic: 10 }, req: ['machining'], recipes: ['lathe_parts', 'lathe_wrench', 'asm_parts'] }),
  R({ id: 'firearms', name: 'Огнестрельное оружие', desc: 'Пули, паровой мушкет и паровая турель (стреляет пулями, подаваемыми конвейером).', col: 2, row: 7, money: 900, sci: { basic: 25 }, req: ['machining', 'defense1'], buildings: ['turret_steam'], recipes: ['lathe_bullet', 'lathe_musket'] }),
  R({ id: 'stone_walls', name: 'Каменные укрепления', desc: 'Каменная стена: втрое прочнее частокола.', col: 3, row: 7, money: 300, sci: { basic: 10 }, req: ['defense1'], buildings: ['wall_stone'] }),
  R({ era: 'elec', id: 'rifles', name: 'Нарезное оружие', desc: 'Патроны, винтовка и пулемётная турель с электроприводом.', col: 4, row: 1, money: 2500, sci: { elec: 20 }, req: ['motors'], buildings: ['turret_elec'], recipes: ['press_cartridge', 'asm_rifle'] }),
  R({ era: 'elec', id: 'steel_armor', name: 'Стальная защита', desc: 'Стальная стена и стальной нагрудник (−40% урона).', col: 4, row: 2, money: 1500, sci: { elec: 10 }, req: ['electricity'], buildings: ['wall_steel'], recipes: ['asm_armor_steel'] }),
  R({ era: 'elec', id: 'tesla', name: 'Катушка Теслы', desc: 'Молния бьёт до трёх существ сразу. Без патронов, но ест много тока.', col: 4, row: 3, money: 4000, sci: { elec: 40 }, req: ['coils', 'rifles'], buildings: ['tesla'] }),
  R({ era: 'chem', id: 'plasma', name: 'Плазменное оружие', desc: 'Плазменный резак и ячейки к нему.', col: 4, row: 0, money: 9000, sci: { chem: 40 }, req: ['circuits'], recipes: ['asm_plasma', 'chem_plasma_cell'] }),
  R({ era: 'chem', id: 'composite', name: 'Композитная броня', desc: 'Пластик, резина и сталь: −60% урона.', col: 4, row: 1, money: 5000, sci: { chem: 25 }, req: ['rubber'], recipes: ['asm_armor_composite'] }),
  R({ era: 'chem', id: 'smog_chem', name: 'Переработка смоговых ядер', desc: 'Химзавод извлекает из смоговых ядер серу и уголь.', col: 4, row: 2, money: 1500, sci: { chem: 8 }, req: ['chemistry'], recipes: ['chem_smog_core'] }),
  // ═════ транспорт, погода (этап 5) ═════
  R({ id: 'steamcar', name: 'Паромобиль', desc: 'Самоходная повозка на угле: вдвое быстрее бега. F — сесть/выйти.', col: 0, row: 8, money: 800, sci: { basic: 15 }, req: ['steam_power'], buildings: ['steamcar'] }),
  R({ id: 'railways', name: 'Железная дорога', desc: 'Рельсы (пресс), станции и паровоз с двумя вагонами: возит грузы между станциями сам.', col: 1, row: 8, money: 2500, sci: { basic: 30, mech: 10 }, req: ['metalwork', 'steamcar'], buildings: ['rail', 'station', 'locomotive'], recipes: ['press_rail'] }),
  R({ era: 'elec', id: 'lightning_rod', name: 'Громоотвод', desc: 'Защищает постройки в радиусе 14 клеток от ударов молнии в грозу.', col: 5, row: 0, money: 600, sci: { elec: 6 }, req: ['electricity'], buildings: ['lightning_rod'] }),
  R({ era: 'elec', id: 'pneumo', name: 'Пневмопочта', desc: 'Мгновенная пересылка предметов по подземным трубам между станциями одного канала (до 300 м).', col: 5, row: 1, money: 3000, sci: { elec: 25 }, req: ['motors'], buildings: ['pneumo'] }),
  R({ era: 'chem', id: 'canning', name: 'Розлив топлива', desc: 'Химзавод разливает топливо из трубы в канистры — горючее для джипа, грузовиков и ранца.', col: 5, row: 0, money: 1500, sci: { chem: 8 }, req: ['refining'], recipes: ['chem_fuel_can'] }),
  R({ era: 'chem', id: 'jeep', name: 'Джип', desc: 'Быстрый внедорожник на канистрах топлива.', col: 5, row: 1, money: 4000, sci: { chem: 20 }, req: ['canning'], buildings: ['jeep'] }),
  R({ era: 'chem', id: 'trucks', name: 'Грузовики', desc: 'Автобазы и грузовики: возят грузы между базами напрямик, по бездорожью.', col: 5, row: 2, money: 6000, sci: { chem: 30 }, req: ['jeep'], buildings: ['truck_depot', 'truck'] }),
  R({ era: 'chem', id: 'drones', name: 'Дроны-доставщики', desc: 'Дронопорт: дроны сами переносят предметы от портов-поставщиков к портам-заказчикам (до 150 м).', col: 5, row: 3, money: 9000, sci: { chem: 40 }, req: ['circuits'], buildings: ['drone_port'] }),
  R({ era: 'chem', id: 'jetpack', name: 'Реактивный ранец', desc: 'Летайте над заводом! Ранец собирается на сборщике и работает на канистрах.', col: 5, row: 4, money: 8000, sci: { chem: 35 }, req: ['canning', 'motors'], recipes: ['asm_jetpack'] }),
  // ═════ СОВРЕМЕННОСТЬ (этап 6) ═════
  // ── комбинаты: большие заводы из ядра и модулей ──
  R({ era: 'heavy', id: 'pl_coke', name: 'Коксование', desc: 'Кокс из угля в любой печи: топливо вдвое лучше угля и сырьё для домны.', col: 0, row: 0, money: 12000, sci: { elec: 60, chem: 30 }, req: ['circuits'], recipes: ['coke'] }),
  R({ era: 'heavy', id: 'pl_blast', name: 'Доменное производство', desc: 'Металлургический комбинат: доменная печь и три её модуля. Чугун партиями.', col: 1, row: 0, money: 40000, sci: { elec: 120, chem: 80 }, req: ['pl_coke', 'steelmaking'], buildings: ['blast_furnace', 'bf_blower', 'bf_coke', 'bf_cast'], recipes: ['bf_pig'] }),
  R({ era: 'heavy', id: 'pl_steel', name: 'Конвертерная сталь', desc: 'Домна переделывает чугун в сталь — в разы дешевле, чем в печах.', col: 2, row: 0, money: 30000, sci: { chem: 120 }, req: ['pl_blast'], recipes: ['bf_steel'] }),
  R({ era: 'heavy', id: 'pl_rolling', name: 'Балочный прокат', desc: 'Стальные балки — каркас всех следующих заводов.', col: 3, row: 0, money: 45000, sci: { chem: 150, mech: 200 }, req: ['pl_steel'], recipes: ['bf_beam'] }),
  R({ era: 'heavy', id: 'pl_bearings', name: 'Подшипниковый завод', desc: 'Машиностроительный завод: сборочный цех с кузницей, сваркой и покраской. Первое изделие — подшипники.', col: 4, row: 0, money: 80000, sci: { chem: 200, mech: 300 }, req: ['pl_rolling'], buildings: ['assembly_plant', 'ap_forge', 'ap_weld', 'ap_paint'], recipes: ['ap_bearing'] }),
  R({ era: 'heavy', id: 'pl_engines', name: 'Двигателестроение', desc: 'Двигатели на главном конвейере.', col: 5, row: 0, money: 90000, sci: { chem: 250, elec: 300 }, req: ['pl_bearings'], recipes: ['ap_engine'] }),
  R({ era: 'heavy', id: 'pl_chassis', name: 'Сварные рамы', desc: 'Шасси для станков и техники.', col: 5, row: 1, money: 90000, sci: { chem: 250, mech: 300 }, req: ['pl_bearings'], recipes: ['ap_chassis'] }),
  R({ era: 'heavy', id: 'pl_tools', name: 'Станкостроение', desc: 'Станки — самый дорогой товар машиностроения и половина науки «Инженерия».', col: 6, row: 0, money: 150000, sci: { chem: 400, elec: 400 }, req: ['pl_engines', 'pl_chassis'], recipes: ['ap_tool'] }),
  R({ era: 'heavy', id: 'pl_chem', name: 'Большая химия', desc: 'Химический комбинат: реакторная колонна с теплообменником, ректификатором и насосной. Полимер.', col: 1, row: 2, money: 100000, sci: { chem: 350 }, req: ['pl_rolling'], buildings: ['chem_plant', 'cp_heat', 'cp_rect', 'cp_pump'], recipes: ['cp_polymer'] }),
  R({ era: 'heavy', id: 'pl_fert', name: 'Удобрения', desc: 'Дешёвый массовый товар, который охотно берут города.', col: 2, row: 2, money: 60000, sci: { chem: 300 }, req: ['pl_chem'], recipes: ['cp_fert'] }),
  R({ era: 'heavy', id: 'pl_carbon', name: 'Углекомпозиты', desc: 'Материал прочнее стали. Вторая половина науки «Инженерия».', col: 3, row: 2, money: 140000, sci: { chem: 500 }, req: ['pl_chem'], recipes: ['cp_carbon'] }),
  R({ era: 'heavy', id: 'pl_science', name: 'Инженерная школа', desc: 'Наука «Инженерия»: станок + углекомпозит в лаборатории.', col: 7, row: 1, money: 200000, sci: { chem: 500, elec: 500 }, req: ['pl_tools', 'pl_carbon'], recipes: ['sci_heavy'] }),
  R({ era: 'heavy', id: 'pl_lean', name: 'Бережливое производство', desc: 'Все машины работают на 15% быстрее.', col: 8, row: 0, money: 250000, sci: { heavy: 40 }, req: ['pl_science'], bonus: { machineSpeed: 0.15 } }),
  R({ era: 'heavy', id: 'pl_brand', name: 'Знак качества', desc: 'Сбытовые пункты платят на 10% больше.', col: 8, row: 1, money: 250000, sci: { heavy: 60 }, req: ['pl_science'], bonus: { priceMul: 0.1 } }),
  R({ era: 'heavy', id: 'pl_modules', name: 'Унификация узлов', desc: '+1 слот модулей во всех машинах.', col: 8, row: 2, money: 300000, sci: { heavy: 80 }, req: ['pl_science'], bonus: { slots: 1 } }),
  R({ era: 'elec', id: 'coal_plant', name: 'Угольная электростанция', desc: 'Большая станция на 400 кВт: котельная, машинный зал с турбиной и пульт, где выставляется мощность. Внутрь можно зайти.', col: 6, row: 1, money: 15000, sci: { mech: 60, elec: 60 }, req: ['transformers'], buildings: ['coal_plant'] }),
  R({ era: 'heavy', id: 'pw_econ', name: 'Экономайзер энергоблока', desc: 'Модуль котла: +35% пара на том же топливе.', col: 0, row: 4, money: 6000, sci: { basic: 60, mech: 40 }, req: ['pl_coke'], buildings: ['pw_econ'] }),
  R({ era: 'heavy', id: 'pw_cond', name: 'Конденсатор турбины', desc: 'Модуль парового генератора: +35% электричества.', col: 1, row: 4, money: 12000, sci: { mech: 60, elec: 50 }, req: ['pw_econ'], buildings: ['pw_cond'] }),
  R({ era: 'heavy', id: 'pw_gear', name: 'Редуктор ветряка', desc: 'Модуль ветряка: +30% выработки.', col: 2, row: 4, money: 9000, sci: { mech: 40, elec: 40 }, req: ['pw_cond'], buildings: ['pw_gear'] }),
  R({ era: 'heavy', id: 'pw_turbo', name: 'Турбонаддув', desc: 'Модуль дизельного генератора: +40% мощности.', col: 3, row: 4, money: 18000, sci: { elec: 60, chem: 50 }, req: ['pw_cond'], buildings: ['pw_turbo'] }),
  R({ era: 'heavy', id: 'pw_tracker', name: 'Солнечный трекер', desc: 'Модуль солнечной панели: +30% выработки.', col: 4, row: 4, money: 30000, sci: { elec: 80, modern: 20 }, req: ['pw_turbo'], buildings: ['pw_tracker'] }),
  R({ era: 'heavy', id: 'pw_tower', name: 'Градирня', desc: 'Модуль атомного реактора: +25% мощности.', col: 5, row: 4, money: 60000, sci: { modern: 50, heavy: 10 }, req: ['pw_tracker'], buildings: ['pw_tower'] }),
  R({ era: 'heavy', id: 'pl_giant', name: 'Индустриальный гигант', desc: 'Ещё +20% к скорости всех машин и +10% к цене. Вершина заводской науки.', col: 9, row: 1, money: 600000, sci: { heavy: 200 }, req: ['pl_lean', 'pl_brand', 'pl_modules'], bonus: { machineSpeed: 0.2, priceMul: 0.1 } }),
  R({ era: 'modern', id: 'steelmaking', name: 'Сталеварение', desc: 'Сталь из железа и угля и кремний из камня — в любой печи. Начало современной эпохи.', col: 0, row: 0, money: 15000, sci: { chem: 60 }, req: ['circuits'], recipes: ['smelt_steel', 'smelt_silicon'] }),
  R({ era: 'modern', id: 'microchips', name: 'Микроэлектроника', desc: 'Фабрика микросхем и процессоры. Наука «Высокие технологии» (процессор + сталь в лаборатории).', col: 0, row: 1, money: 25000, sci: { chem: 80 }, req: ['steelmaking'], buildings: ['fab'], recipes: ['fab_processor', 'sci_modern'] }),
  R({ era: 'modern', id: 'solar', name: 'Солнечная энергия', desc: 'Солнечные панели: до 60 кВт днём, в облачность меньше, ночью ноль.', col: 0, row: 2, money: 20000, sci: { modern: 10 }, req: ['microchips'], buildings: ['solar'], recipes: ['fab_solar_cell'] }),
  R({ era: 'modern', id: 'robotics', name: 'Робототехника', desc: 'Манипуляторы. Все машины работают на 25% быстрее (роботизация линий).', col: 1, row: 0, money: 40000, sci: { modern: 25 }, req: ['microchips'], recipes: ['fab_robot_arm'], bonus: { machineSpeed: 0.25 } }),
  R({ era: 'modern', id: 'nuclear', name: 'Атомная энергетика', desc: 'Топливные стержни из урановой руды (зелёные залежи в горах — добывается буром) и атомный реактор: 800 кВт. Нужна вода для охлаждения!', col: 1, row: 1, money: 60000, sci: { modern: 40 }, req: ['microchips'], buildings: ['reactor'], recipes: ['fab_fuel_rod'] }),
  R({ era: 'modern', id: 'superconductors', name: 'Сверхпроводники', desc: 'Сверхпроводящий кабель — для телепортов и ядра мегапроекта.', col: 1, row: 2, money: 50000, sci: { modern: 40 }, req: ['microchips'], recipes: ['fab_superconductor'] }),
  R({ era: 'modern', id: 'ai_trade', name: 'Алгоритмическая торговля', desc: 'Местная цена сбыта +10%.', col: 2, row: 0, money: 50000, sci: { modern: 30 }, req: ['robotics'], bonus: { priceMul: 0.1 } }),
  R({ era: 'modern', id: 'automation2', name: 'Полная автоматизация', desc: 'Все машины ещё на 25% быстрее.', col: 2, row: 1, money: 120000, sci: { modern: 80 }, req: ['robotics', 'nuclear'], bonus: { machineSpeed: 0.25 } }),
  R({ era: 'modern', id: 'teleport', name: 'Телепортация', desc: 'Телепорт: встаньте на площадку, нажмите F и выберите другой телепорт. 50 кВт.', col: 2, row: 2, money: 100000, sci: { modern: 60 }, req: ['superconductors'], buildings: ['teleporter'] }),
  R({ era: 'modern', id: 'megaproject', name: 'Проект «Оверклок»', desc: 'ФИНАЛ. Сверхпроводящий ускоритель-разгонщик «Оверклок»: пять стадий строительства, на каждую — огромные партии товаров по конвейерам.', col: 3, row: 1, money: 250000, sci: { modern: 150 }, req: ['automation2', 'teleport'], buildings: ['megaproject'] }),
];
// дополнения (src/data/ext/*): у каждого пакета свои строки (world 100+, prod 200+, content 300+, core 400+);
// здесь они сжимаются — ряды пакетов идут сразу под рядами основной таблицы своей эпохи, по порядку.
{
  const base: Record<string, number> = {};
  for (const r of RESEARCH) { const e = r.era ?? 'steam'; base[e] = Math.max(base[e] ?? -1, r.row); }
  const ext = PACKS.flatMap((p) => p.research ?? []);
  const byEra = new Map<string, number[]>();
  for (const r of ext) { const e = r.era ?? 'steam'; const a = byEra.get(e) ?? []; if (!a.includes(r.row)) a.push(r.row); byEra.set(e, a); }
  for (const r of ext) { const e = r.era ?? 'steam'; const rows = byEra.get(e)!.sort((a, b) => a - b); RESEARCH.push({ ...r, row: (base[e] ?? -1) + 1 + rows.indexOf(r.row) }); }
}
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));

/** Что открыто с самого начала. */
export const START_BUILDINGS = ['belt', 'crate', 'furnace', 'sell', 'lab', 'lamp', 'level'];
export const START_RECIPES = ['smelt_iron', 'smelt_copper', 'smelt_tin', 'stone_brick', 'sci_basic'];
