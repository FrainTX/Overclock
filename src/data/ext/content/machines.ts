// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Контент»: новые машины, которых не было в backup-0.10.2 (столярка, стекло, бумага, типография,
// обогащение, прокат, брожение, фармацевтика, лазерный станок, центрифуга, чистая комната) и стены из своих материалов.
import type { BDef } from '../../buildings';
import { C, base, cabinet, chimney, gauge, windows, pipeX, stripe, build } from './kit';

export const MACHINES_C: BDef[] = [];
const def = (d: BDef) => { MACHINES_C.push(d); return d; };
function flywheelX(r: number) { return build((g) => { g.cyl(0, 0, 0, r, 0.08, C.IRON_D, 12, 'x'); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.06, r * 1.9, 0.06, C.IRON, { rotX: (i * Math.PI) / 3 }); g.cyl(0, 0, 0, 0.07, 0.14, C.BRASS, 6, 'x'); }); }

// ── столярная мастерская ──
def({
  id: 'carpentry', name: 'Столярная мастерская', desc: 'Мебель, бочки, колёса, телеги и фанера. Опилки сыплются на выход — отводите их сортировщиком. Пар 1.5/с.',
  cat: 'production', kind: 'machine', size: [3, 2], height: 2.4, price: 650, craft: [['wood_beam', 10], ['plank', 10], ['gear', 2], ['iron_plate', 4]], power: 'steam', steam: 1.5, outI: 1,
  model: build((g) => {
    base(g, 3, 2, C.WOOD_D, C.PLANK);
    g.box(-0.3, 0.28, 0.1, 2.0, 0.7, 0.9, C.WOOD_D);                     // верстак
    g.box(-0.3, 0.98, 0.1, 2.2, 0.1, 1.0, C.PLANK);
    g.box(-1.0, 1.08, 0.1, 0.5, 0.12, 0.3, C.IRON);                      // тиски
    g.box(0.1, 1.08, 0.25, 0.9, 0.06, 0.4, C.PLANK);                     // заготовка
    for (let i = 0; i < 5; i++) g.box(-1.25 + i * 0.2, 0.28, -0.75, 0.1, 1.6, 0.06, C.PLANK);   // доски у стены
    g.box(-0.85, 0.28, -0.75, 0.95, 0.1, 0.3, C.WOOD_D);
    g.box(1.1, 0.28, -0.4, 0.6, 0.9, 0.8, C.IRON_D);                     // станина пилы
    g.box(1.1, 1.18, -0.4, 0.7, 0.06, 0.9, C.IRON);
    g.cyl(1.1, 0.28, 0.65, 0.18, 0.5, C.WOOD, 8);                        // бочка
    g.cyl(1.1, 0.4, 0.65, 0.19, 0.04, C.IRON_D, 8); g.cyl(1.1, 0.66, 0.65, 0.19, 0.04, C.IRON_D, 8);
    g.box(0.5, 0.28, 0.75, 0.3, 0.45, 0.3, C.PLANK); g.box(0.5, 0.73, 0.75, 0.3, 0.05, 0.3, C.WOOD_D);   // стул
    g.cyl(-1.3, 0.28, 0.75, 0.16, 1.3, C.COPPER, 8);                      // паровой цилиндр
    g.cyl(-1.3, 1.58, 0.75, 0.2, 0.06, C.BRASS, 8);
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.38, 0.03, C.IRON_L, 16, 'x'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.box(0, Math.sin(a) * 0.4 - 0.03, Math.cos(a) * 0.4 - 0.03, 0.035, 0.06, 0.06, 0xe6ecf2); } }), at: [1.1, 1.24, -0.4], axis: 'x', speed: 14 },
});

// ── стекольная мастерская ──
def({
  id: 'glassworks', name: 'Стекольная мастерская', desc: 'Выдувает оконное стекло, трубки, бутылки, линзы и зеркала; позже — стеклопакеты, стеклопластик и оптоволокно. Топится углём или брикетами.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.8, price: 700, craft: [['refractory_brick', 10], ['brick', 10], ['iron_plate', 4]], power: 'fuel', outI: 1, smog: 0.3,
  model: build((g) => {
    base(g, 2, 2);
    g.cyl(-0.15, 0.28, -0.15, 0.72, 1.1, C.BRICK, 10);                  // печь-улей
    g.cone(-0.15, 1.38, -0.15, 0.72, 0.55, C.BRICK_D, 10, 0, 0.28);
    chimney(g, -0.15, 1.93, -0.15, 0.2, 0.8);
    for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; g.box(-0.15 + Math.sin(a) * 0.7, 0.6, -0.15 + Math.cos(a) * 0.7, 0.24, 0.24, 0.06, C.DARK, { rotY: a }); }   // окна печи
    g.box(0.62, 0.28, 0.55, 0.5, 0.6, 0.5, C.WOOD_D);                    // столик
    for (let i = 0; i < 3; i++) g.cyl(0.5 + i * 0.12, 0.88, 0.5, 0.05, 0.18 + i * 0.04, C.GLASS, 6);   // бутылки
    g.cyl(0.78, 0.88, 0.7, 0.012, 0.6, C.IRON_D, 4, 'z');                 // трубка стеклодува
  }),
  glow: build((g) => { for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; g.box(-0.15 + Math.sin(a) * 0.72, 0.62, -0.15 + Math.cos(a) * 0.72, 0.18, 0.18, 0.04, 0xff9a3a, { rotY: a }); } }),
  smoke: [[-0.15, 2.8, -0.15]],
});

// ── бумажная фабрика ──
def({
  id: 'paper_mill', name: 'Бумажная фабрика', desc: 'Мелет дерево, опилки и солому в целлюлозу, катает из неё бумагу и картон. Пар 2/с.',
  cat: 'production', kind: 'machine', size: [3, 2], height: 2.4, price: 900, craft: [['iron_plate', 10], ['gear', 4], ['wood_beam', 6]], power: 'steam', steam: 2, outI: 1,
  model: build((g) => {
    base(g, 3, 2);
    g.cyl(-1.0, 0.28, -0.2, 0.5, 0.9, C.WOOD, 10);                        // чан с массой
    g.cyl(-1.0, 1.18, -0.2, 0.52, 0.05, C.IRON_D, 10);
    g.cyl(-1.0, 1.15, -0.2, 0.44, 0.04, 0xece4cc, 10);
    for (const x of [0.0, 0.45, 0.9, 1.3]) { g.box(x, 0.28, 0, 0.1, 0.7, 1.4, C.IRON_D); }   // станины валов
    g.box(0.65, 0.95, 0, 1.6, 0.03, 1.1, 0xf4f0e4);                       // полотно бумаги
    for (const x of [0.0, 0.45, 0.9, 1.3]) g.cyl(x, 0.95, 0, 0.14, 1.2, C.IRON_L, 10, 'z');   // валы
    g.box(1.3, 0.28, 0.55, 0.35, 0.3, 0.35, 0xf0ece0);                    // стопка бумаги
    gauge(g, -1.0, 0.8, 0.31);
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.3, 0.1, C.IRON_D, 10, 'z'); for (let i = 0; i < 4; i++) g.box(0, 0, 0, 0.05, 0.56, 0.06, C.IRON, { rotZ: (i * Math.PI) / 4 }); }), at: [-0.4, 0.95, -0.72], axis: 'z', speed: 4 },
});

// ── типография ──
def({
  id: 'printing', name: 'Типография', desc: 'Варит чернила, печатает книги и чертежи — лаборатория учится по ним вместо слитков и шестерён. Пар 1/с.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.3, price: 1100, craft: [['cast_iron_part', 2], ['gear', 3], ['plank', 10]], power: 'steam', steam: 1, outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    g.box(0, 0.28, -0.1, 1.5, 0.7, 1.0, C.IRON_D);                        // станина
    g.box(0, 0.98, -0.1, 1.3, 0.12, 0.8, C.IRON);                         // талер
    for (const s of [-1, 1]) g.box(s * 0.6, 0.98, -0.45, 0.12, 1.0, 0.12, C.IRON_D);   // рама
    g.box(0, 1.9, -0.45, 1.32, 0.14, 0.18, C.IRON_D);
    g.box(0, 1.4, -0.1, 0.9, 0.12, 0.6, C.BRASS_D);                       // пресс-плита
    g.box(0, 1.52, -0.1, 0.08, 0.38, 0.08, C.IRON_L);
    g.box(0.55, 0.28, 0.65, 0.5, 0.5, 0.4, C.WOOD_D);                     // стол с листами
    g.box(0.55, 0.78, 0.65, 0.4, 0.08, 0.3, 0xf4f0e4);
    g.box(-0.55, 0.28, 0.65, 0.35, 0.35, 0.35, C.DARK);                   // бочонок чернил
  }),
  spin: { geo: flywheelX(0.42), at: [-0.85, 1.1, 0.1], axis: 'x', speed: 5 },
});

// ── обогатительная фабрика ──
def({
  id: 'separator', name: 'Обогатительная фабрика', desc: 'Флотация: дроблёная руда с водой → концентрат (из 2 руды — 4 слитка). Из песка отделяет ильменит — руду титана. Вода — трубой сзади. 35 кВт.',
  cat: 'production', kind: 'machine', size: [3, 3], height: 3.2, price: 6500, craft: [['motor', 2], ['transformer', 1], ['copper_pipe', 8], ['concrete_block', 6]], power: 'elec', kw: 35, outI: 1, fluidIO: true,
  model: build((g) => {
    base(g, 3, 3, C.CONC_D, C.CONC);
    for (let i = 0; i < 3; i++) { const x = -0.95 + i * 0.95; g.box(x, 0.28, 0.4, 0.8, 0.8, 1.6, C.TEAL); g.box(x, 1.08, 0.4, 0.84, 0.06, 1.64, C.IRON_D); g.box(x, 1.1, 0.4, 0.7, 0.02, 1.4, 0x9ab06a); }   // флотомашины с пеной
    for (let i = 0; i < 3; i++) { const x = -0.95 + i * 0.95; g.box(x, 1.1, -0.1, 0.1, 0.6, 0.1, C.IRON); }   // валы мешалок
    g.cone(0.9, 1.0, -1.0, 0.25, 1.4, C.IRON, 8, 0, 0.6);                 // гидроциклон
    for (const [x, z] of [[0.6, -1.25], [1.2, -1.25], [0.9, -0.75]]) g.box(x, 0.28, z, 0.08, 0.8, 0.08, C.IRON_D);
    pipeX(g, -1.4, 0.7, 1.6, -0.9, 0.08, C.COPPER);
    cabinet(g, -1.0, 0.28, -1.0, 0.8, 1.2, 0.6, C.E_BLUE);
  }),
  spin: { geo: build((g) => { for (let i = 0; i < 3; i++) g.box(-0.95 + i * 0.95, 0, 0, 0.6, 0.06, 0.12, C.IRON_L); }), at: [0, 1.65, -0.1], axis: 'y', speed: 3 },
});

// ── прокатный стан ──
def({
  id: 'rolling_mill', name: 'Прокатный стан', desc: 'Катает слитки в листы вчетверо быстрее пресса, тянет арматуру, рельсы, трубы и двутавр. 45 кВт.',
  cat: 'production', kind: 'machine', size: [4, 2], height: 2.4, price: 8000, craft: [['motor', 3], ['transformer', 1], ['cast_iron_part', 6], ['gear', 6]], power: 'elec', kw: 45, outI: 2,
  model: build((g) => {
    base(g, 4, 2);
    g.box(0, 0.28, 0, 3.8, 0.35, 0.9, C.IRON_D);                          // рольганг
    for (let i = 0; i < 10; i++) g.cyl(-1.75 + i * 0.39, 0.7, 0, 0.08, 0.8, C.IRON_L, 6, 'z');
    for (const x of [-0.5, 0.6]) {                                         // клети
      for (const s of [-1, 1]) g.box(x, 0.28, s * 0.62, 0.5, 1.7, 0.2, C.E_BLUE);
      g.box(x, 1.98, 0, 0.6, 0.2, 1.44, C.E_DARK);
      g.cyl(x, 0.92, 0, 0.18, 1.1, C.IRON, 10, 'z');
    }
    cabinet(g, 1.5, 0.28, -0.55, 0.8, 1.2, 0.5, C.E_DARK);
    g.box(-1.6, 0.63, 0, 0.5, 0.06, 0.4, 0xd86a2a);                       // раскалённая заготовка
  }),
  glow: build((g) => { g.box(-1.6, 0.66, 0, 0.5, 0.05, 0.4, 0xff8a3a); }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.2, 1.1, C.IRON_L, 10, 'z'); g.box(0, 0, 0, 0.06, 0.42, 1.1, C.IRON); }), at: [0.6, 1.35, 0], axis: 'z', speed: 6 },
});

// ── бродильный цех ──
def({
  id: 'fermenter', name: 'Бродильный цех', desc: 'Сбраживает картофель, свёклу и пшеницу в спирт, ставит квас и компост. Вода — трубой сзади. 15 кВт.',
  cat: 'fluids', kind: 'machine', size: [3, 2], height: 3.0, price: 5200, craft: [['copper_plate', 12], ['copper_pipe', 6], ['barrel', 4], ['motor', 1]], power: 'elec', kw: 15, outI: 1, fluidIO: true,
  model: build((g) => {
    base(g, 3, 2);
    for (const x of [-0.95, 0.0]) { g.cyl(x, 0.28, -0.1, 0.42, 1.5, C.COPPER, 12); g.cone(x, 1.78, -0.1, 0.42, 0.35, C.COPPER, 12, 0, 0.12); for (const y of [0.5, 1.1]) g.cyl(x, y, -0.1, 0.44, 0.06, C.BRASS, 12); }   // чаны
    g.cyl(1.0, 0.28, -0.2, 0.3, 1.0, C.COPPER, 10);                        // перегонный куб
    g.cyl(1.0, 1.28, -0.2, 0.08, 1.1, C.COPPER, 6);                        // колонна
    g.cyl(0.5, 2.3, -0.2, 0.05, 1.0, C.COPPER, 6, 'x');                    // змеевик
    pipeX(g, -0.95, 0.0, 2.2, -0.1, 0.05, C.COPPER);
    g.box(1.0, 0.28, 0.6, 0.6, 0.4, 0.3, C.WOOD_D);                        // ящик бутылей
    for (let i = 0; i < 3; i++) g.cyl(0.82 + i * 0.18, 0.68, 0.6, 0.06, 0.22, 0xd8eef4, 6);
    gauge(g, -0.95, 1.3, 0.33);
  }),
});

// ── фармацевтический цех ──
def({
  id: 'pharma', name: 'Фармацевтический цех', desc: 'Лекарства, бинты, аптечки, духи и вакцины. Аптечку можно носить с собой: ПКМ — вылечиться. 20 кВт.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.4, price: 6000, craft: [['glass_pane', 8], ['glass_tube', 10], ['sheet_metal', 8], ['motor', 1]], power: 'elec', kw: 20, outI: 1, slots: 3,
  model: build((g) => {
    base(g, 2, 2, C.HT_D, C.HT);
    g.box(0, 0.28, -0.35, 1.8, 0.85, 0.9, C.WHITE);                        // лабораторный стол
    g.box(0, 1.13, -0.35, 1.84, 0.06, 0.94, C.HT_D);
    for (let i = 0; i < 5; i++) g.cyl(-0.7 + i * 0.35, 1.19, -0.5, 0.07, 0.25 + (i % 2) * 0.1, [0x9fe8c0, 0xf0f0f0, 0xe07a7a, 0x9fd8ee, 0xf0e070][i], 6);   // колбы
    g.box(0, 1.19, 0.25, 0.6, 0.35, 0.3, C.HT);                            // таблеточный пресс
    g.box(0, 0.28, -0.85, 1.9, 1.9, 0.12, C.WHITE);                        // стена
    for (let i = 0; i < 2; i++) g.box(0, 1.5 + i * 0.35, -0.75, 1.6, 0.04, 0.2, C.HT_D);
    g.box(0.45, 1.5, -0.78, 0.5, 0.4, 0.02, C.RED); g.box(0.45, 1.6, -0.76, 0.08, 0.22, 0.01, C.WHITE); g.box(0.45, 1.67, -0.76, 0.22, 0.08, 0.01, C.WHITE);   // красный крест
    g.box(-0.6, 0.28, 0.6, 0.6, 0.9, 0.5, C.HT);                           // шкаф
  }),
  glow: build((g) => { for (let i = 0; i < 5; i++) g.cyl(-0.7 + i * 0.35, 1.3, -0.5, 0.05, 0.08, [0x9fe8c0, 0xffffff, 0xff9a9a, 0x9fd8ee, 0xfff090][i], 6); }),
});

// ── лазерный станок ──
def({
  id: 'laser_cutter', name: 'Лазерный станок', desc: 'Режет и шлифует лучом: гироскопы, подшипники, лопатки турбин, турбонасосы, линзы, коронки. 90 кВт.',
  cat: 'production', kind: 'machine', size: [3, 2], height: 2.2, price: 30000, craft: [['laser', 2], ['servo', 3], ['control_unit', 1], ['steel_plate', 10]], power: 'elec', kw: 90, outI: 1, slots: 3,
  model: build((g) => {
    base(g, 3, 2, C.HT_D, C.HT);
    g.box(0, 0.28, 0, 2.7, 0.75, 1.6, C.HT);                               // корпус
    g.box(0, 1.03, 0, 2.5, 0.04, 1.4, C.DARK);                             // рабочий стол
    for (let i = 0; i < 8; i++) g.box(-1.1 + i * 0.31, 1.07, 0, 0.03, 0.03, 1.3, C.IRON_L);   // ламели
    for (const s of [-1, 1]) g.box(0, 1.07, s * 0.72, 2.6, 0.12, 0.1, C.YEL);   // направляющие
    g.box(-1.2, 1.07, -0.55, 0.3, 0.6, 0.3, C.E_DARK); g.box(-1.2, 1.4, -0.39, 0.22, 0.16, 0.02, C.NEON);   // пульт
  }),
  glow: build((g) => { g.box(-1.2, 1.4, -0.38, 0.22, 0.16, 0.02, C.NEON); g.box(0.3, 1.08, 0, 0.04, 0.02, 0.04, 0xff3a2a); }),
  spin: { geo: build((g) => { g.box(0, 0.12, 0, 0.12, 0.12, 1.5, C.YEL); g.box(0, -0.15, 0.1, 0.18, 0.3, 0.18, C.E_DARK); g.cyl(0, -0.25, 0.1, 0.03, 0.1, 0xff3a2a, 6); }), at: [0.3, 1.35, 0], axis: 'y', speed: 0.6 },
});

// ── центрифуга ──
def({
  id: 'centrifuge', name: 'Газовая центрифуга', desc: 'Обогащает уран (стержней из той же руды — вдвое больше), перерабатывает ядерные отходы в радиоизотопы, отделяет ильменит от песка. 120 кВт.',
  cat: 'production', kind: 'machine', size: [3, 3], height: 3.4, price: 45000, craft: [['steel_pipe', 12], ['bearing', 12], ['control_unit', 2], ['reinforced_concrete', 8]], power: 'elec', kw: 120, outI: 1, smog: 0.1,
  model: build((g) => {
    base(g, 3, 3, C.CONC_D, C.CONC);
    stripe(g, 3, 3);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if (i === 2 && j === 2) continue; const x = -0.95 + i * 0.95, z = -0.95 + j * 0.95; g.cyl(x, 0.28, z, 0.22, 2.4, 0xd8dde4, 10); g.cyl(x, 2.68, z, 0.24, 0.08, C.HT_D, 10); }   // каскад центрифуг
    pipeX(g, -1.2, 1.2, 2.9, -0.95, 0.05, C.IRON); pipeX(g, -1.2, 1.2, 2.9, 0, 0.05, C.IRON);
    cabinet(g, 0.95, 0.28, 0.95, 0.7, 1.4, 0.6, C.E_DARK);
    g.box(0.95, 1.2, 1.26, 0.5, 0.3, 0.02, 0x7fff7a);                      // экран
  }),
  glow: build((g) => { g.box(0.95, 1.2, 1.27, 0.5, 0.3, 0.02, 0x7fff7a); }),
});

// ── чистая комната ──
def({
  id: 'cleanroom', name: 'Чистая комната', desc: 'Стерильный цех бортовой электроники: наведение, солнечные батареи, антенны, телескопы, РИТЭГи, жизнеобеспечение, спутники, зонды и скафандры. 200 кВт.',
  cat: 'production', kind: 'machine', size: [4, 4], height: 3.6, price: 150000, craft: [['robot_arm', 4], ['control_unit', 4], ['insulated_glass', 20], ['filter', 20], ['steel_beam', 10]], power: 'elec', kw: 200, outI: 1, slots: 4, hp: 700,
  model: build((g) => {
    base(g, 4, 4, C.HT_D, C.HT);
    g.box(0, 0.28, 0, 3.7, 2.8, 3.7, C.WHITE);                             // корпус
    g.box(0, 3.08, 0, 3.8, 0.12, 3.8, C.HT_D);
    windows(g, -1.5, 1.5, 0.9, 1.86, 4, 1.4, 0x9fd8ee);                    // витражи
    for (let i = 0; i < 4; i++) g.box(-1.35 + i * 0.9, 3.2, -0.8, 0.6, 0.3, 0.6, C.HT);   // вентиляционные фильтры
    for (let i = 0; i < 4; i++) g.box(-1.35 + i * 0.9, 3.5, -0.8, 0.5, 0.02, 0.5, C.IRON_D);
    g.box(1.6, 0.28, 1.86, 0.5, 2.0, 0.04, C.HT_D);                        // шлюз
    g.box(1.6, 1.0, 1.89, 0.3, 0.3, 0.02, C.YEL);
  }),
  glow: build((g) => { windows(g, -1.5, 1.5, 0.9, 1.87, 4, 1.4, 0xd8f4ff); }),
});

// ── стены из своих материалов ──
def({ id: 'wall_brick', name: 'Кирпичная стена', desc: 'Кирпич на растворе: прочнее каменной.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.4, price: 60, craft: [['brick', 6], ['mortar', 2]], hp: 650,
  model: build((g) => { for (let r = 0; r < 8; r++) for (let i = 0; i < 3; i++) { const o = r % 2 ? 0.17 : 0; const x = -0.33 + i * 0.34 + o; if (x > 0.4) continue; g.box(x, r * 0.3, 0, 0.32, 0.28, 0.5, (r + i) % 3 ? C.BRICK : C.BRICK_D); } g.box(0, 2.4, 0, 1.02, 0.08, 0.56, C.STONE); }) });
def({ id: 'wall_sandbag', name: 'Бруствер', desc: 'Мешки с песком: дёшево и быстро, держит удар лучше частокола.', cat: 'defense', kind: 'wall', size: [1, 1], height: 1.3, price: 25, craft: [['sack', 3], ['sand', 6]], hp: 320,
  model: build((g) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) { const o = r % 2 ? 0.25 : 0; const x = -0.25 + i * 0.5 + o; if (x > 0.3) continue; g.box(x, r * 0.3, 0, 0.48, 0.3, 0.6, r % 2 ? 0xc8b48a : 0xb8a47a, { taper: 0.85 }); } }) });
