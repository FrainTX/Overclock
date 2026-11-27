// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Производство»: энергетика — ГЭС у берега и термоядерный реактор на ячейках (дейтерий из воды на химзаводе).
// Генератор на нефтепродуктах уже есть в игре — дизельный генератор (diesel_gen, 120 кВт, топливо по трубе).
import { GeoBuilder } from '../../../render/geo';
import type { BDef } from '../../buildings';
import type { ItemDef } from '../../items';
import type { Recipe } from '../../recipes';
import type { ResearchDef } from '../../research';

const CONC = 0x9a968f, CONC_D = 0x77746e, IRON = 0x7d858f, IRON_D = 0x555b63, COPPER = 0xc97b45;
const HT = 0xd8dde4, HT_D = 0x6a7480, NEON = 0x5fd8ff, DARK = 0x2c2a2e, YEL = 0xd8b030, WATER = 0x3f7fbf, GLASS = 0x9fd8ee;

export const ENERGY_ITEMS: ItemDef[] = [
  { id: 'deuterium', name: 'Дейтерий', desc: 'Тяжёлый водород: химзавод выделяет его из воды с помощью серы. Сырьё для термоядерных ячеек.', weight: 0.5, stack: 50, price: 40, shape: [0.16, 0.26, 0.16], icon: { kind: 'cell', c: [120, 200, 255], c2: [230, 245, 255] } },
  { id: 'fusion_cell', name: 'Термоядерная ячейка', desc: 'Дейтерий в сверхпроводящей ловушке. Топливо термоядерного реактора: 10 минут на полной мощности. В печах и котлах не горит.', weight: 1, stack: 20, price: 1100, shape: [0.2, 0.3, 0.2], icon: { kind: 'cell', c: [180, 100, 240], c2: [240, 210, 255] } },
];

export const ENERGY_RECIPES: Recipe[] = [
  { id: 'chem_deuterium', machine: 'chem', inputs: [['sulfur', 1]], outputs: [['deuterium', 1]], time: 8, fin: ['water', 200], note: 'Сероводородный обмен: тяжёлая вода → дейтерий' },
  { id: 'fab_fusion_cell', machine: 'fab', inputs: [['deuterium', 4], ['superconductor', 1], ['steel_ingot', 2]], outputs: [['fusion_cell', 1]], time: 20 },
];

export const ENERGY_BUILDINGS: BDef[] = [
  {
    id: 'hydro', name: 'Гидроэлектростанция', desc: 'Плотина с турбиной: ставится у реки или озера, краем на берег. Чем больше воды под ней и вокруг, тем больше ток — до 120 кВт днём и ночью, в дождь +20%. Топливо не нужно.',
    cat: 'power', kind: 'wind', hydro: true, size: [3, 3], height: 3.4, price: 12000, craft: [['steel_ingot', 10], ['motor', 2], ['coil', 6], ['stone_brick', 30]], kw: 120, hp: 260,
    model: () => {
      const g = new GeoBuilder();
      g.box(0, -0.9, 0, 2.96, 1.2, 2.96, CONC_D);                              // фундамент в воде
      g.box(0, 0.3, -0.3, 2.9, 1.6, 2.2, CONC);                                // тело плотины
      for (const x of [-1.2, 1.2]) g.box(x, 0.3, 0.9, 0.5, 1.2, 1.1, CONC_D);  // быки
      g.box(0, 0.3, 1.0, 1.9, 0.5, 0.9, CONC_D, { taperZ: 0.5 });              // водослив
      for (let i = -1; i <= 1; i++) g.box(i * 0.6, 0.3, 1.35, 0.4, 0.3, 0.45, WATER);   // струи
      g.box(0, 1.9, -0.5, 2.4, 1.1, 1.6, HT);                                  // машинный зал
      g.box(0, 3.0, -0.5, 2.6, 0.15, 1.8, HT_D);
      for (let i = -1; i <= 1; i++) g.box(i * 0.75, 2.2, 0.31, 0.4, 0.5, 0.04, GLASS);  // окна
      g.box(-1.0, 2.0, -1.35, 0.5, 0.9, 0.3, IRON_D);                          // трансформатор
      for (const x of [-1.15, -0.85]) g.cyl(x, 2.9, -1.35, 0.06, 0.35, 0xe8e2d4, 6);
      g.box(1.2, 1.9, -1.4, 0.06, 1.5, 0.06, IRON); g.box(1.2, 3.35, -1.4, 0.5, 0.06, 0.06, IRON);
      g.box(0, 1.9, 0.35, 2.9, 0.08, 0.5, IRON_D);                             // мостик
      for (const x of [-1.4, -0.5, 0.5, 1.4]) g.box(x, 1.98, 0.58, 0.04, 0.35, 0.04, YEL);
      return g.build();
    },
    glow: () => { const g = new GeoBuilder(); for (let i = -1; i <= 1; i++) g.box(i * 0.75, 2.25, 0.32, 0.32, 0.38, 0.02, 0xfff2c0); return g.build(); },
    spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.36, 1.6, IRON_D, 10, 'x'); for (let i = 0; i < 6; i++) g.box(0, 0, 0, 1.5, 0.45, 0.08, IRON, { rotX: (i * Math.PI) / 3 }); return g.build(); }, at: [0, 0.75, 1.5], axis: 'x', speed: 3 },
  },
  {
    id: 'fusion', name: 'Термоядерный реактор', desc: 'Токамак: до 3000 кВт. Топливо — термоядерные ячейки (10 минут на полной мощности каждая), конвейером в любую стену или вручную. Уголь и стержни не берёт. Мощность задаётся в пульте. Не взрывается и почти не дымит.',
    cat: 'power', kind: 'gen', coal: 1 / 600, fuelOnly: 'fusion_cell', size: [5, 5], height: 5, price: 250000, craft: [['superconductor', 40], ['steel_beam', 20], ['processor', 20], ['robot_arm', 4], ['carbon_fiber', 10]], kw: 3000, hp: 600, smog: 0.05,
    model: () => {
      const g = new GeoBuilder();
      g.box(0, 0, 0, 4.96, 0.35, 4.96, CONC_D);
      g.box(0, 0.35, 0, 4.6, 0.12, 4.6, YEL, { shade: 0.9 });
      g.box(0, 0.47, 0, 4.4, 0.1, 4.4, CONC);
      const R = 1.55;   // тор из сегментов, катушки поля поверх
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.box(Math.cos(a) * R, 0.57, Math.sin(a) * R, 0.75, 1.25, 0.78, i % 2 ? HT : 0xc8ced6, { rotY: -a }); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; g.box(Math.cos(a) * R, 0.5, Math.sin(a) * R, 0.95, 1.55, 0.3, COPPER, { rotY: -a }); }
      g.cyl(0, 0.57, 0, 0.55, 2.2, HT_D, 12);                                     // центральный соленоид
      g.cyl(0, 2.77, 0, 0.7, 0.12, IRON_D, 12);
      for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) g.box(x, 0.57, z, 0.35, 3.6, 0.35, IRON_D);
      for (const s of [-2, 2]) { g.box(0, 4.17, s, 4.35, 0.22, 0.3, IRON); g.box(s, 4.17, 0, 0.3, 0.22, 4.35, IRON); }   // обвязка по колоннам
      g.box(0.4, 3.95, 0, 0.3, 0.22, 4.0, YEL); g.box(0.4, 3.3, 0, 0.12, 0.65, 0.12, DARK);    // мостовой кран с крюком
      g.box(0, 0.57, 2.1, 1.4, 1.2, 0.6, DARK); g.box(0, 1.0, 2.41, 1.0, 0.5, 0.02, NEON);      // пульт спереди
      g.cyl(-1.9, 0.57, 1.9, 0.35, 1.4, HT_D, 10); g.cyl(-1.9, 0.57, -1.9, 0.35, 1.4, HT_D, 10); // баки
      return g.build();
    },
    glow: () => { const g = new GeoBuilder(); const R = 1.55; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.box(Math.cos(a) * R, 1.84, Math.sin(a) * R, 0.5, 0.06, 0.4, 0xd080ff, { rotY: -a }); } g.cyl(0, 2.9, 0, 0.32, 0.1, 0xd080ff, 12); return g.build(); },
  },
];

export const ENERGY_RESEARCH: ResearchDef[] = [
  { era: 'elec', id: 'hydro_power', name: 'Гидроэнергетика', desc: 'Гидроэлектростанция у реки или озера: до 120 кВт круглые сутки, в дождь +20%. Топливо не нужно.', col: 4, row: 200, money: 9000, sci: { elec: 45 }, req: ['transformers'], buildings: ['hydro'] },
  { era: 'modern', id: 'fusion', name: 'Термоядерный синтез', desc: 'Токамак на 3000 кВт. Дейтерий — на химзаводе из воды и серы, термоядерные ячейки — на фабрике микросхем. Не взрывается.', col: 2, row: 200, money: 150000, sci: { modern: 120, heavy: 30 }, req: ['nuclear', 'superconductors'], buildings: ['fusion'], recipes: ['chem_deuterium', 'fab_fusion_cell'] },
];
