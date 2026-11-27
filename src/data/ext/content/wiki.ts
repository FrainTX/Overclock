// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Контент»: темы энциклопедии (карта знаний: x 3000–3600, y 0–1250) — по каждой новой цепочке и эпохе «Орбита».
import type { WikiTopic } from '../types';

export const CHAPTERS_C = [
  { id: 'industry', name: 'Промышленность', color: '#e0a86a', note: 'Цепочки товаров и материалов' },
  { id: 'orbit', name: 'Орбита', color: '#7ac8ff', note: 'Шестая эпоха: ракеты и спутники' },
];

export const WIKI_C: WikiTopic[] = [
  {
    id: 'c_build', title: 'Стройматериалы', ch: 'industry', x: 3000, y: 60, icon: ['bld', 'crusher'],
    lead: 'Дробилка превращает камень в щебень и песок, а песок — в стекло, бетон и литейные формы.',
    html: ({ itemL, bldL }) => `<p>${bldL('crusher')} дробит ${itemL('stone')} в ${itemL('gravel')} и ${itemL('sand')}, а руду — в дроблёную: из 2 кусков руды выходит 3 горсти, и каждая плавится в целый слиток (<b>+50% металла</b>). ${bldL('quarry')} режет камень где угодно — без залежей.</p>
<p><b>Печь:</b> песок → ${itemL('glass')}, камень → ${itemL('lime')}, известь с глиной → ${itemL('cement')}, глина → ${itemL('roof_tile')}, ${itemL('crockery')} и ${itemL('refractory_brick')}. ${bldL('glassworks')} делает ${itemL('glass_pane')}, ${itemL('glass_tube')}, ${itemL('bottle')}, ${itemL('lens')} и ${itemL('mirror')}.</p>
<p><b>Бетон:</b> ${bldL('mixer')} (вода — трубой сзади) мешает ${itemL('concrete')} и с ${itemL('rebar')} — ${itemL('reinforced_concrete')}. Из них — ${bldL('wall_concrete')}, ${bldL('wall_ferro')}, ${bldL('warehouse')} и стартовые столы. ${itemL('mortar')} с мельницы скрепляет ${bldL('wall_brick')}.</p>`,
    links: [['build', 'c_build', 'камень и глина'], ['c_build', 'c_metal', 'песок для литейных форм'], ['c_build', 'c_goods', 'окна, посуда, дома']],
  },
  {
    id: 'c_food', title: 'Поля, мельница и кухня', ch: 'industry', x: 3000, y: 260, icon: ['bld', 'farm'],
    lead: 'Поле растит само, мельница мелет, кухня печёт: еда сытнее ягод и хорошо продаётся в городах.',
    html: ({ itemL, bldL }) => `<p>${bldL('farm')} без сырья и энергии раз в 30 с даёт ${itemL('wheat')}, ${itemL('potato')}, ${itemL('cabbage')}, ${itemL('sugar_beet')}, ${itemL('sunflower')}, ${itemL('cotton')}, лён, ягоды или лес. С ${itemL('compost')}, ${itemL('pesticide')} или ${itemL('fertilizer')} урожай больше. ${bldL('greenhouse')} — в 2.2 раза быстрее.</p>
<p>${bldL('mill')}: ${itemL('flour')} (и ${itemL('straw')}), ${itemL('sugar')}, ${itemL('dye')}; пресс отжимает ${itemL('seed_oil')}. ${bldL('kitchen')}: ${itemL('bread')} (+35), ${itemL('cabbage_soup')} (+40), ${itemL('pie')} (+45), ${itemL('canned_food')} (+60), ${itemL('ration')} (+100 сытости).</p>
<p>Съесть — ПКМ с едой в руке. Исследование «Сытный рацион» замедляет голод.</p>`,
    links: [['survival', 'c_food', 'сытость'], ['c_food', 'c_chem', 'спирт из картофеля'], ['c_food', 'towns', 'хлеб и консервы']],
  },
  {
    id: 'c_cloth', title: 'Ткани, дерево и бумага', ch: 'industry', x: 3290, y: 160, icon: ['bld', 'loom'],
    lead: 'Нить, ткань и брезент; брус, фанера и мебель; бумага, книги и чертежи — наука без слитков.',
    html: ({ itemL, bldL }) => `<p>${bldL('loom')}: ${itemL('thread')} из волокна или хлопка, ${itemL('cloth')}, ${itemL('rope')}, ${itemL('canvas')}, ${itemL('sack')}, ${itemL('work_clothes')}; позже — ${itemL('nylon')} и ${itemL('parachute')}.</p>
<p>Лесопилка пилит ${itemL('wood_beam')}; ${bldL('carpentry')} делает ${itemL('plywood')}, ${itemL('barrel')}, ${itemL('wheel')}, мебель и ${itemL('cart')}. ${itemL('sawdust')} сыплется на выход — в брикеты, уголь, целлюлозу или компост.</p>
<p>${bldL('paper_mill')}: ${itemL('pulp')} → ${itemL('paper')} и ${itemL('cardboard')} (картон нужен упаковщику). ${bldL('printing')} печатает ${itemL('book')} и ${itemL('blueprint')}: лаборатория даёт за книгу 3 очка «Основ», за чертежи — «Механику».</p>`,
    links: [['c_food', 'c_cloth', 'хлопок и солома'], ['c_cloth', 'research', 'книги и чертежи — наука'], ['c_cloth', 'c_pack', 'картон для ящиков']],
  },
  {
    id: 'c_metal', title: 'Литьё, обогащение и прокат', ch: 'industry', x: 3290, y: 360, icon: ['bld', 'foundry'],
    lead: 'Три ступени руды: дроблёная (+50%), концентрат (×2). Литейная и прокатный стан — обходные пути к деталям.',
    html: ({ itemL, bldL }) => `<p><b>Выход металла с 2 руды:</b> печь — 2 слитка; через ${bldL('crusher')} — 3; через ${bldL('separator')} (флотация с водой) — 4 слитка. Там же из песка отделяется ${itemL('ilmenite')} — руда титана.</p>
<p>${bldL('foundry')} отливает в песчаных формах ${itemL('cast_iron_part')}, шестерни, рамы, трубы, ${itemL('piston')}, ${itemL('valve')}, пули и ${itemL('turbine_blade')}. ${bldL('rolling_mill')} катает листы вчетверо быстрее пресса, тянет ${itemL('rebar')}, рельсы, ${itemL('steel_pipe')} и двутавр.</p>
<p>Крепёж: ${itemL('nails')}, ${itemL('bolts')}, ${itemL('spring')}, ${itemL('chain')}, ${itemL('sheet_metal')}. Машинные узлы комбинатов: ${itemL('gearbox')}, ${itemL('compressor')}, ${itemL('hydraulic_cylinder')}, ${itemL('crankshaft')}.</p>`,
    links: [['c_build', 'c_metal', 'формовочный песок'], ['c_metal', 'plants', 'узлы для цехов'], ['alt', 'c_metal', 'альтернативные пути к деталям']],
  },
  {
    id: 'c_elec', title: 'Кабели и электроника', ch: 'industry', x: 3290, y: 560, icon: ['bld', 'pcb_line'],
    lead: 'От радиолампы до компьютера: провод, изоляция, резисторы, транзисторы, микросхемы и дисплеи.',
    html: ({ itemL, bldL }) => `<p>${bldL('cable_mill')} тянет провод (4 с одного слитка), ${itemL('iron_wire')}, ${itemL('insulated_wire')}, ${itemL('cable')}, ${itemL('wire_rope')} и ${itemL('solder')}. ${itemL('transformer')} нужен крупным электромашинам.</p>
<p>${bldL('pcb_line')}: эпоха электричества — ${itemL('vacuum_tube')}, ${itemL('resistor')}, ${itemL('capacitor')}, ${itemL('speaker')}, ${itemL('radio_set')}. Современность — ${itemL('diode')}, ${itemL('transistor')}, ${itemL('led')}, ${itemL('sensor_unit')}, ${itemL('display')}, ${itemL('control_unit')}, ${itemL('battery_pack')}, ${itemL('computer')}. Фабрика микросхем режет ${itemL('wafer')} на ${itemL('microchip')} и ${itemL('memory_chip')}.</p>
<p>${bldL('laser_cutter')} на ${itemL('laser')}: ${itemL('gyroscope')}, подшипники, линзы, лопатки.</p>`,
    links: [['electricity', 'c_elec', 'медь и ток'], ['c_elec', 'modern', 'процессоры и микросхемы'], ['c_elec', 'c_orbit', 'компьютеры и наведение']],
  },
  {
    id: 'c_chem', title: 'Сода, электролиз и брожение', ch: 'industry', x: 3580, y: 260, icon: ['bld', 'electrolyzer'],
    lead: 'Соль, известь и ток: сода, щёлочь, хлор, водород и кислород; алюминий из глины; спирт из картофеля.',
    html: ({ itemL, bldL }) => `<p>Химзавод: ${itemL('soda')}, ${itemL('lye')}, ${itemL('soap')}, ${itemL('paint')}, ${itemL('glue')}, ${itemL('saltpeter')}, ${itemL('dynamite')}, ${itemL('pvc')}, ${itemL('nylon')}, ${itemL('epoxy')}, ${itemL('carbon_black')}.</p>
<p>${bldL('electrolyzer')} (вода — трубой сзади): вода → ${itemL('hydrogen_cell')} + ${itemL('oxygen_tank')}; рассол → щёлочь + ${itemL('chlorine')}; ${itemL('alumina')} + ${itemL('graphite')} → ${itemL('aluminium_ingot')}; тетрахлорид → титан.</p>
<p>${bldL('fermenter')} сбраживает картофель, свёклу или пшеницу в ${itemL('ethanol')} — это лекарства, биопластик, канистры и даже ракетное топливо. ${bldL('pharma')}: ${itemL('medicine')} (+40 здоровья, ПКМ), ${itemL('bandage')}, ${itemL('first_aid')} (+100), ${itemL('vaccine')}.</p>`,
    links: [['oil', 'c_chem', 'гудрон, пластик, кислота'], ['fluids', 'c_chem', 'вода по трубам'], ['c_chem', 'c_orbit', 'ракетное топливо']],
  },
  {
    id: 'c_goods', title: 'Товары для городов', ch: 'industry', x: 3580, y: 460, icon: ['item', 'samovar'],
    lead: 'Города платят за готовые вещи больше, чем за полуфабрикаты: от стула и самовара до трактора и сборного дома.',
    html: ({ itemL }) => `<p><b>Пар:</b> ${itemL('chair')}, ${itemL('table')}, ${itemL('bed')}, ${itemL('wardrobe')}, ${itemL('cart')}, ${itemL('samovar')}, ${itemL('stove')}, ${itemL('pocket_watch')}, ${itemL('sewing_machine')}, ${itemL('gramophone')}, ${itemL('typewriter')}, ${itemL('steam_engine')}.</p>
<p><b>Электричество и химия:</b> ${itemL('radio_set')}, ${itemL('telephone')}, ${itemL('desk_lamp')}, ${itemL('neon_sign')}, ${itemL('bicycle')}, ${itemL('perfume')}, ${itemL('porcelain')}.</p>
<p><b>Комбинаты и современность:</b> ${itemL('fridge')}, ${itemL('washing_machine')}, ${itemL('tv')}, ${itemL('motorcycle')}, ${itemL('tractor')}, ${itemL('car')}, ${itemL('excavator')}, ${itemL('prefab_house')}, ${itemL('smartphone')}, ${itemL('mri')}.</p>
<p>Цены выверены так, что каждая ступень дороже своих деталей на 10–60%: выгоднее довести вещь до конца, а разнообразие товаров спасает от насыщения рынка.</p>`,
    links: [['c_goods', 'towns', 'спрос городов'], ['c_goods', 'market', 'разные товары — меньше насыщение']],
  },
  {
    id: 'c_pack', title: 'Упаковка и переработка', ch: 'industry', x: 3580, y: 660, icon: ['bld', 'packer'],
    lead: 'Десять штук в картонный ящик — и лента везёт вдесятеро больше. Переработчик разбирает изделие на половину деталей.',
    html: ({ itemL, bldL }) => `<p>${bldL('packer')}: 10 штук + ${itemL('cardboard')} → ящик (55 товаров: сыпучее, слитки, листы, крепёж, еда, ткани). Ящик занимает на ленте и в слоте одно место. Продаётся как 10 штук основы и на 5% дороже; насыщение рынка считается по основе. Ящик пришёл в упаковщик — распакуется обратно (картон пропадает). Рецепт выбирается по первому пришедшему товару; картон один рецепт не выбирает.</p>
<p>${bldL('recycler')} возвращает половину деталей дорогих изделий — для лишнего и устаревшего. Это не заработок: детали дешевле изделия.</p>`,
    links: [['belts', 'c_pack', 'вдесятеро плотнее'], ['c_pack', 'transport', 'поезд везёт ящики']],
  },
  {
    id: 'c_lines', title: 'Линии улучшений', ch: 'industry', x: 3000, y: 560, icon: ['svg', 'gauge'],
    lead: 'В каждой эпохе — недорогие ступени постоянных бонусов: скорость машин, цены, наука, топливо, карманы.',
    html: () => `<p>Внизу каждой вкладки исследований — линии улучшений: «Механизация» (+3% скорость машин), «Деловые связи» (+2% цены), «Научная школа» (+20% скорость лабораторий), «Экономия топлива» (−4%), «Карманы и подсумки» (+3 слота), «Выносливость» (+4% бег), «Энергосбережение» (−4% тока), «Чистое производство» (−5% смога), «Трудовой договор» (−10% зарплат рабочих), «Сытный рацион» (голод на 10% медленнее). Каждая ступень требует предыдущую и вход в свою эпоху.</p>`,
    links: [['research', 'c_lines', 'ступени по эпохам']],
  },
  {
    id: 'c_orbit', title: 'Эпоха «Орбита»', ch: 'orbit', x: 3290, y: 860, icon: ['bld', 'launch_pad'],
    lead: 'Шестая эпоха: титан, ракетный цех, чистая комната и стартовый стол. Наука «Космос» — из орбитальных данных.',
    html: ({ itemL, bldL }) => `<p><b>Титан:</b> ${itemL('ilmenite')} (обогатительная фабрика) + ${itemL('chlorine')} + кокс → ${itemL('ticl4')}; ${bldL('electrolyzer')} → ${itemL('titanium_sponge')} (хлор возвращается); печь → ${itemL('titanium_ingot')}; пресс или стан → ${itemL('titanium_plate')}.</p>
<p><b>Ракета:</b> ${bldL('rocket_factory')} — ${itemL('heat_shield')}, ${itemL('fuel_tank')}, ${itemL('rocket_engine')} (с ${itemL('turbopump')} с лазерного станка), ${itemL('rocket')}. ${bldL('cleanroom')} — ${itemL('guidance')}, ${itemL('solar_array')}, ${itemL('antenna')}, ${itemL('satellite')}, ${itemL('rtg')} (на изотопах из ядерных отходов), ${itemL('telescope')}, ${itemL('space_probe')}, ${itemL('life_support')}.</p>
<p><b>Старт:</b> ${bldL('launch_pad')} принимает ракету, груз и ${itemL('rocket_fuel')}. Спутник → 8 ${itemL('orbital_data')}; зонд → данные и ${itemL('planet_samples')}; ${itemL('orbital_module')} → 10 данных. Данные дорого продаются, а лаборатория делает из них очки «Космос» для последних исследований: спутниковая связь (+10% цены), орбитальная лаборатория (+100% науки), космические материалы (+20% скорость машин).</p>`,
    links: [['modern', 'c_orbit', 'после компьютеров и автоматизации'], ['nuclear', 'c_orbit', 'отходы → РИТЭГ'], ['c_orbit', 'mega', 'бонусы ускоряют финал']],
  },
  {
    id: 'c_power', title: 'Новая энергетика и склады', ch: 'industry', x: 3000, y: 760, icon: ['bld', 'gas_turbine'],
    lead: 'Газовая турбина на 500 кВт, ветрогенератор и солнечная ферма; склады на тысячи предметов; уличный свет.',
    html: ({ bldL }) => `<p>${bldL('gas_turbine')} жжёт топливо из трубы: 500 кВт при 5 л/с — с литра на две трети больше тока, чем у дизеля. ${bldL('wind2')} даёт до 90 кВт по ветру, ${bldL('solar2')} — до 220 кВт днём.</p>
<p>${bldL('warehouse')} хранит 3000 предметов, ${bldL('silo')} — 1500 (ящик — 800); материалы из них идут на стройку. ${bldL('street_light')} светит с высоты на всю улицу.</p>
<p>Оборона: ${bldL('wall_sandbag')}, ${bldL('wall_brick')}, ${bldL('wall_concrete')}, ${bldL('wall_ferro')}, ${bldL('gate_steel')}, ${bldL('laser_turret')} (без патронов) и ${bldL('rocket_turret')}.</p>`,
    links: [['electricity', 'c_power', 'ещё больше киловатт'], ['defense', 'c_power', 'стены и турели']],
  },
];
