// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Контент»: постройки цепочек, энергетика, оборона, стены, склады, космос и их тиры.
// Модели — low-poly через GeoBuilder и набор деталей kit.ts (за основу взяты модели backup-0.10.2).
import { GeoBuilder } from '../../../render/geo';
import type { BDef } from '../../buildings';
import { C, base, cabinet, hopper, chimney, gauge, windows, pipeX, stripe, mul, tint, MK2, MK3, build } from './kit';

export const BUILDINGS_C: BDef[] = [];
const def = (d: BDef) => { BUILDINGS_C.push(d); return d; };
/** Тир: копия с другим цветом, скоростью и ценой. */
const tier = (b: BDef, k: [number, number, number], extra: Partial<BDef>) => def({ ...b, machine: b.machine ?? b.id, model: tint(b.model, k), spin: b.spin ? { ...b.spin, geo: tint(b.spin.geo, k), speed: b.spin.speed * 1.4 } : undefined, ...extra } as BDef);

// ═════ дробилка ═════
const crusher = def({
  id: 'crusher', name: 'Дробилка', desc: 'Дробит камень в щебень и песок, а руду — в обогащённую крошку: из 2 руды выходит 3 крошки (+50% металла). Пар 2/с.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.6, price: 700, craft: [['iron_plate', 6], ['gear', 3], ['stone_brick', 6]], power: 'steam', steam: 2, outI: 1, smog: 0.15,
  model: build((g) => {
    base(g, 2, 2);
    g.box(0, 0.28, 0, 1.5, 0.9, 1.3, C.IRON_D);                       // станина
    g.box(0, 1.18, 0, 1.6, 0.12, 1.4, C.IRON);
    hopper(g, 0, 1.3, -0.1, 0.75, 0.9, C.IRON);                       // приёмный бункер
    g.box(0, 0.4, 0.75, 0.9, 0.35, 0.4, C.IRON, { taperZ: 0.6 });     // лоток выхода
    for (const s of [-1, 1]) g.cyl(s * 0.86, 0.75, 0, 0.42, 0.12, C.IRON_D, 12, 'x');   // маховики-корпуса
    gauge(g, 0.55, 0.95, 0.66);
    pipeX(g, -0.9, -0.3, 0.5, -0.6, 0.07, C.COPPER);
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.38, 0.08, C.IRON, 12, 'x'); for (let i = 0; i < 4; i++) g.box(0, 0, 0, 0.06, 0.7, 0.06, C.IRON_L, { rotX: (i * Math.PI) / 4 }); }), at: [0.95, 0.75, 0], axis: 'x', speed: 6 },
  smoke: [[-0.6, 1.4, -0.6]],
});
tier(crusher, MK3, { id: 'crusher2', name: 'Электродробилка', desc: 'Дробилка Mk III: в 2.4 раза быстрее, 3 слота модулей. 40 кВт.', power: 'elec', steam: undefined, kw: 40, speed: 2.4, slots: 3, price: 5200, craft: [['motor', 2], ['frame', 2], ['iron_plate', 8]], smoke: undefined });

// ═════ каменоломня ═════
const quarry = def({
  id: 'quarry', name: 'Каменоломня', desc: 'Пилит камень прямо из земли — где угодно, без залежей. Можно переключить на щебень с песком или на глину. Пар 2/с.',
  cat: 'mining', kind: 'machine', size: [3, 3], height: 3, price: 900, craft: [['iron_plate', 8], ['gear', 4], ['wood_beam', 10]], power: 'steam', steam: 2, outI: 1,
  model: build((g) => {
    base(g, 3, 3, C.STONE_D, 0x7a6a58);
    g.box(0, 0.12, 0, 2.2, 0.2, 2.2, 0x5a4a3a);                        // выемка
    for (let i = 0; i < 6; i++) g.box(-0.9 + (i % 3) * 0.9, 0.3, -0.5 + Math.floor(i / 3) * 0.9, 0.7, 0.3 + (i % 2) * 0.2, 0.6, i % 2 ? C.STONE : C.STONE_L);   // блоки
    for (const x of [-1.25, 1.25]) g.box(x, 0.28, 0, 0.16, 2.4, 0.16, C.WOOD_D);   // портал
    g.box(0, 2.6, 0, 2.7, 0.18, 0.2, C.WOOD_D);
    g.box(0, 1.9, 0, 0.5, 0.5, 0.5, C.IRON_D);                          // каретка пилы
    g.box(0, 0.6, 1.25, 1.2, 0.3, 0.4, C.IRON);                         // лоток
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.55, 0.05, C.IRON_L, 16, 'z'); for (let i = 0; i < 8; i++) g.box(0, 0, 0, 0.05, 1.16, 0.06, C.IRON, { rotZ: (i * Math.PI) / 8 }); }), at: [0, 1.25, 0.32], axis: 'z', speed: 9 },
});
tier(quarry, MK3, { id: 'quarry2', name: 'Электрокаменоломня', desc: 'Каменоломня Mk III: в 2.5 раза быстрее. 45 кВт.', power: 'elec', steam: undefined, kw: 45, speed: 2.5, slots: 3, price: 6500, craft: [['motor', 2], ['frame', 2], ['wire_rope', 4]] });

// ═════ бетономешалка ═════
def({
  id: 'mixer', name: 'Бетономешалка', desc: 'Мешает бетон из цемента, песка и щебня, раствор, пенопласт и клейстер. Вода — трубой сзади. 25 кВт.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.6, price: 3200, craft: [['motor', 1], ['iron_plate', 8], ['gear', 2]], power: 'elec', kw: 25, outI: 1, fluidIO: true,
  model: build((g) => {
    base(g, 2, 2, C.CONC_D, C.CONC);
    for (const x of [-0.7, 0.7]) g.box(x, 0.28, 0, 0.14, 1.1, 0.14, C.IRON_D);
    g.box(0, 1.3, 0, 1.6, 0.1, 0.2, C.IRON_D);
    for (const [x, z] of [[-0.8, -0.8], [-0.3, -0.8], [-0.8, -0.3]]) g.box(x, 0.28, z, 0.06, 1.0, 0.06, C.IRON_D);   // опоры бункера
    hopper(g, -0.55, 1.25, -0.55, 0.35, 0.6, C.YEL);
    g.box(0.5, 0.28, 0.55, 0.5, 0.6, 0.5, C.E_DARK);                    // мотор
    gauge(g, 0.5, 0.65, 0.81, 0.07);
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.55, 1.1, C.ORANGE, 12, 'x'); g.cyl(0.6, 0, 0, 0.35, 0.2, C.ORANGE, 12, 'x'); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 1.12, 0.05, 1.14, mul(C.ORANGE, 0.75), { rotX: (i * Math.PI) / 3 }); }), at: [0, 1.0, 0], axis: 'x', speed: 2.5 },
});

// ═════ поле и теплица ═════
const crops = (g: GeoBuilder, w: number, d: number, col: number) => {
  for (let j = 0; j < 4; j++) {
    const z = -d / 2 + 0.45 + j * ((d - 0.9) / 3);
    g.box(0, 0.22, z, w - 0.5, 0.12, 0.3, C.SOIL);
    for (let i = 0; i < 6; i++) { const x = -w / 2 + 0.45 + i * ((w - 0.9) / 5); g.box(x, 0.34, z, 0.22, 0.3 + ((i + j) % 3) * 0.08, 0.22, (i + j) % 2 ? col : mul(col, 0.8)); }
  }
};
const farm = def({
  id: 'farm', name: 'Поле', desc: 'Растит пшеницу, картофель, капусту, свёклу, подсолнечник, хлопок, лён или лес — без сырья и энергии, раз в 30 секунд. Компост, пестицид и удобрение повышают урожай.',
  cat: 'production', kind: 'machine', size: [3, 3], height: 0.8, price: 300, craft: [['plank', 10], ['fiber', 10]], outI: 1,
  model: build((g) => {
    g.box(0, 0, 0, 2.96, 0.22, 2.96, C.SOIL);
    crops(g, 3, 3, 0xc8b050);
    for (const [x, z] of [[-1.42, -1.42], [1.42, -1.42], [-1.42, 1.42], [1.42, 1.42]]) g.box(x, 0, z, 0.1, 0.6, 0.1, C.WOOD);
    for (const s of [-1, 1]) { g.box(0, 0.45, s * 1.42, 2.9, 0.05, 0.04, C.WOOD_D); g.box(s * 1.42, 0.45, 0, 0.04, 0.05, 2.9, C.WOOD_D); }
  }),
});
tier(farm, [1, 1, 1], {
  id: 'greenhouse', name: 'Теплица', desc: 'Поле под стеклом: урожай в 2.2 раза быстрее, круглый год. 15 кВт на свет и подогрев.', power: 'elec', kw: 15, speed: 2.2, slots: 2, price: 4200, craft: [['glass_pane', 12], ['iron_plate', 6], ['bulb', 6]], height: 2.6,
  model: build((g) => {
    g.box(0, 0, 0, 2.96, 0.22, 2.96, C.CONC_D);
    crops(g, 3, 3, 0x6ab04a);
    for (const x of [-1.4, 0, 1.4]) for (const z of [-1.4, 1.4]) g.box(x, 0.22, z, 0.08, 1.8, 0.08, C.WHITE);
    for (const s of [-1, 1]) g.box(0, 1.95, s * 0.75, 2.9, 0.04, 1.6, C.GLASS, { rotX: s * 0.45 });
    g.box(0, 2.3, 0, 2.9, 0.08, 0.1, C.WHITE);
    for (const s of [-1, 1]) g.box(s * 1.45, 0.22, 0, 0.03, 1.75, 2.8, C.GLASS);
    g.box(0, 0.22, 1.46, 2.8, 1.75, 0.03, C.GLASS);
    // рамы остекления
    for (let i = -2; i <= 2; i++) { g.box(i * 0.7, 0.22, 1.48, 0.04, 1.75, 0.03, C.WHITE); for (const s of [-1, 1]) g.box(s * 1.47, 0.22, i * 0.7, 0.03, 1.75, 0.04, C.WHITE); for (const s of [-1, 1]) g.box(i * 0.7, 1.95, s * 0.75, 0.04, 0.06, 1.62, C.WHITE, { rotX: s * 0.45 }); }
    for (const s of [-1, 1]) g.box(0, 1.0, s * 1.48, 2.9, 0.04, 0.03, C.WHITE);
  }),
});

// ═════ мельница ═════
const mill = def({
  id: 'mill', name: 'Мельница', desc: 'Мелет пшеницу в муку (и солому), свёклу в сахар, ягоды в краситель; мешает раствор, компост и порох. Пар 1/с.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 4.2, price: 600, craft: [['wood_beam', 8], ['stone_brick', 8], ['gear', 2]], power: 'steam', steam: 1, outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    g.box(0, 0.28, 0, 1.5, 2.2, 1.5, C.STONE_L, { taper: 0.82 });
    g.cone(0, 2.48, 0, 0.95, 1.2, C.WOOD_D, 4, Math.PI / 4);
    g.box(0, 0.28, 0.76, 0.5, 0.8, 0.04, C.WOOD_D);                     // дверь
    windows(g, -0.3, 0.3, 1.5, 0.66, 1, 0.3);
    g.box(0.55, 0.28, 0.55, 0.4, 0.4, 0.4, C.PLANK);                   // мешки
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.12, 0.2, C.WOOD_D, 8, 'z'); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; g.box(Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0, 0.32, 1.4, 0.03, C.CLOTH, { rotZ: -a }); } }), at: [0, 2.8, 0.78], axis: 'z', speed: 1.4 },
});
tier(mill, MK2, { id: 'mill2', name: 'Электромельница', desc: 'Мельница Mk III на моторе: в 2.5 раза быстрее. 20 кВт.', power: 'elec', steam: undefined, kw: 20, speed: 2.5, slots: 3, price: 3800, craft: [['motor', 1], ['frame', 1], ['iron_plate', 6]] });

// ═════ кухня ═════
const kitchen = def({
  id: 'kitchen', name: 'Кухня', desc: 'Печёт хлеб, пироги и пирожные, варит щи и варенье, закатывает консервы, собирает пайки. Топится дровами, углём или брикетами.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.6, price: 450, craft: [['stone_brick', 10], ['iron_plate', 4], ['plank', 6]], power: 'fuel', outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    g.box(0, 0.28, -0.2, 1.7, 1.0, 1.2, C.BRICK);                      // печь
    g.box(0, 1.28, -0.2, 1.8, 0.1, 1.3, C.IRON_D);                     // плита
    g.box(-0.35, 0.45, 0.41, 0.5, 0.45, 0.04, C.DARK);                 // топка
    g.box(0.45, 0.5, 0.41, 0.5, 0.35, 0.04, C.IRON);                   // духовка
    g.cyl(-0.4, 1.38, -0.3, 0.25, 0.35, C.COPPER, 10);                 // кастрюля
    g.cyl(0.35, 1.38, -0.4, 0.18, 0.2, C.IRON_L, 10);
    chimney(g, 0.6, 1.38, -0.6, 0.16, 1.1);
    g.box(0, 0.28, 0.75, 1.6, 0.75, 0.4, C.PLANK);                     // стол
  }),
  glow: build((g) => { g.box(-0.35, 0.5, 0.44, 0.38, 0.28, 0.02, 0xff8a2a); }),
  smoke: [[0.6, 2.6, -0.6]],
});
tier(kitchen, MK3, { id: 'kitchen2', name: 'Электрокухня', desc: 'Кухня Mk III на электроплитах: в 2.5 раза быстрее, без топлива. 25 кВт.', power: 'elec', kw: 25, speed: 2.5, slots: 3, price: 3500, craft: [['coil', 4], ['sheet_metal', 6], ['glass', 2]], smoke: undefined });

// ═════ ткацкий станок ═════
const loom = def({
  id: 'loom', name: 'Ткацкий станок', desc: 'Прядёт нить, ткёт ткань и брезент, вьёт верёвку, шьёт мешки, одежду, сапоги и парашюты. Пар 1/с.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.2, price: 520, craft: [['plank', 12], ['gear', 3], ['iron_rod', 4]], power: 'steam', steam: 1, outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) g.box(x, 0.28, z, 0.12, 1.5, 0.12, C.WOOD);
    for (const z of [-0.6, 0.6]) g.box(0, 1.7, z, 1.62, 0.1, 0.12, C.WOOD_D);
    g.cyl(0, 0.9, 0.55, 0.14, 1.4, C.WOOD_D, 8, 'x');                  // навой с тканью
    g.cyl(0, 0.9, 0.55, 0.2, 1.2, C.CLOTH, 10, 'x');
    for (let i = 0; i < 14; i++) g.box(-0.6 + i * 0.093, 1.0, 0, 0.015, 0.02, 1.1, 0xe8dcc0);   // нити основы
    g.box(0, 1.25, -0.1, 1.5, 0.3, 0.06, C.WOOD_D);                    // батан
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.3, 0.06, C.IRON_D, 10, 'x'); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.04, 0.55, 0.05, C.IRON, { rotX: (i * Math.PI) / 3 }); }), at: [0.88, 0.7, -0.3], axis: 'x', speed: 5 },
});
tier(loom, MK3, { id: 'loom2', name: 'Механический ткацкий станок', desc: 'Ткацкий станок Mk III на моторе: в 2.4 раза быстрее. 20 кВт.', power: 'elec', steam: undefined, kw: 20, speed: 2.4, slots: 3, price: 3600, craft: [['motor', 1], ['frame', 1], ['gear', 2]] });

// ═════ литейная ═════
const foundry = def({
  id: 'foundry', name: 'Литейная', desc: 'Отливает в песчаных формах чугунные станины, шестерни, рамы, трубы, пули и лопатки турбин — альтернативные пути к деталям. Топится углём или коксом.',
  cat: 'production', kind: 'machine', size: [3, 3], height: 3.4, price: 2400, craft: [['refractory_brick', 12], ['iron_plate', 8], ['gear', 2]], power: 'fuel', outI: 1, smog: 0.6, speed: 1,
  model: build((g) => {
    base(g, 3, 3);
    g.box(-0.6, 0.28, -0.4, 1.4, 1.8, 1.6, C.BRICK);                   // вагранка
    g.cyl(-0.6, 2.08, -0.4, 0.5, 0.3, C.BRICK_D, 10);
    chimney(g, -0.6, 2.38, -0.4, 0.3, 1.0);
    g.box(-0.6, 0.6, 0.41, 0.4, 0.3, 0.04, C.DARK);                    // лётка
    g.box(0.1, 0.8, 0.55, 0.6, 0.06, 0.12, C.IRON_D, { rotX: -0.3 });  // жёлоб
    for (let i = 0; i < 3; i++) g.box(0.4 + i * 0.35, 0.28, 0.8, 0.28, 0.2, 0.5, 0x3a3634);   // опоки
    g.box(0.9, 0.28, -0.6, 0.9, 1.2, 1.2, C.IRON_D);                   // формовочный стол
    gauge(g, 0.9, 1.1, 0.01);
  }),
  glow: build((g) => { g.box(-0.6, 0.62, 0.44, 0.32, 0.24, 0.02, 0xff8a2a); for (let i = 0; i < 3; i++) g.box(0.4 + i * 0.35, 0.49, 0.8, 0.18, 0.02, 0.36, 0xff6a1a); }),
  smoke: [[-0.6, 3.4, -0.4]],
});
tier(foundry, MK3, { id: 'foundry2', name: 'Электролитейная', desc: 'Литейная Mk III с индукционным тиглем: в 2.3 раза быстрее, без топлива. 90 кВт.', power: 'elec', kw: 90, speed: 2.3, slots: 3, smog: 0.2, price: 9000, craft: [['transformer', 2], ['frame', 3], ['refractory_brick', 16]] });

// ═════ кабельный завод ═════
def({
  id: 'cable_mill', name: 'Кабельный завод', desc: 'Тянет медный и железный провод, покрывает его изоляцией, свивает кабель и тросы, льёт припой. 30 кВт.',
  cat: 'production', kind: 'machine', size: [3, 2], height: 2.2, price: 4200, craft: [['motor', 2], ['frame', 1], ['iron_plate', 8]], power: 'elec', kw: 30, outI: 1,
  model: build((g) => {
    base(g, 3, 2);
    cabinet(g, -1.0, 0.28, -0.1, 0.8, 1.4, 1.2, C.E_BLUE);
    g.box(0.3, 0.28, 0, 1.6, 0.6, 0.8, C.IRON_D);
    for (const x of [0.0, 0.5, 1.0]) g.cyl(x, 0.95, 0, 0.22, 0.5, C.IRON, 10, 'z');   // ролики
    g.cyl(0.5, 1.2, 0, 0.03, 2.0, C.COPPER, 6, 'x');                   // провод
    gauge(g, -1.0, 1.4, 0.51);
  }),
  spin: { geo: build((g) => { g.cyl(0, 0, 0, 0.45, 0.4, C.WOOD, 12, 'z'); g.cyl(0, 0, 0, 0.32, 0.42, 0x2a2a2e, 12, 'z'); }), at: [1.2, 1.0, -0.55], axis: 'z', speed: 3 },
});

// ═════ линия электроники ═════
const pcb = def({
  id: 'pcb_line', name: 'Линия электроники', desc: 'Радиолампы, резисторы, конденсаторы, радиоприёмники; позже — диоды, транзисторы, датчики, дисплеи, блоки управления и компьютеры. 50 кВт.',
  cat: 'production', kind: 'machine', size: [3, 2], height: 2.0, price: 9000, craft: [['relay', 4], ['motor', 2], ['frame', 2], ['glass_pane', 6]], power: 'elec', kw: 50, outI: 1, slots: 3,
  model: build((g) => {
    base(g, 3, 2, C.HT_D, C.HT);
    g.box(0, 0.28, 0, 2.6, 0.7, 1.2, C.HT);                             // корпус-конвейер
    g.box(0, 0.98, 0, 2.6, 0.04, 0.5, 0x2a2a2e);                        // лента
    for (const x of [-0.8, 0.0, 0.8]) { g.box(x, 0.98, -0.35, 0.5, 0.7, 0.3, C.HT_D); g.box(x, 1.5, 0, 0.2, 0.1, 0.5, C.HT_D); g.box(x, 1.32, 0.2, 0.06, 0.18, 0.06, C.IRON); }   // головки
    windows(g, -1.2, 1.2, 0.55, 0.61, 4, 0.2, C.NEON);
    for (let i = 0; i < 5; i++) g.box(-1 + i * 0.5, 1.0, 0, 0.2, 0.03, 0.2, 0x2a6a3a);   // платы на ленте
  }),
  glow: build((g) => { windows(g, -1.2, 1.2, 0.55, 0.62, 4, 0.2, C.NEON); }),
});
tier(pcb, [1.1, 1.0, 0.75], { id: 'pcb_line2', name: 'Автоматическая линия электроники', desc: 'Линия электроники Mk II на роботах: в 2.5 раза быстрее, 4 слота модулей. 150 кВт.', kw: 150, speed: 2.5, slots: 4, price: 42000, craft: [['control_unit', 1], ['servo', 2], ['processor', 4], ['steel_plate', 8]] });

// ═════ электролизёр ═════
def({
  id: 'electrolyzer', name: 'Электролизёр', desc: 'Ток разлагает воду, рассол, глинозём и тетрахлорид: водород и кислород, щёлочь и хлор, алюминий, титан, чистая медь. Вода — трубой сзади. 80 кВт.',
  cat: 'fluids', kind: 'machine', size: [3, 2], height: 2.6, price: 12000, craft: [['transformer', 2], ['copper_plate', 10], ['insulator', 6], ['refractory_brick', 8]], power: 'elec', kw: 80, outI: 1, smog: 0.2, fluidIO: true,
  model: build((g) => {
    base(g, 3, 2);
    for (let i = 0; i < 3; i++) { const x = -0.9 + i * 0.9; g.box(x, 0.28, 0, 0.7, 1.1, 1.3, C.TEAL); g.box(x, 1.38, 0, 0.74, 0.08, 1.34, C.IRON_D); for (const z of [-0.35, 0.35]) g.box(x + 0.1, 1.46, z, 0.08, 0.4, 0.08, C.COPPER); }   // ванны с электродами
    g.cyl(0, 1.9, 0, 0.06, 2.6, C.COPPER, 6, 'x');                     // шина
    g.cyl(1.2, 0.28, -0.6, 0.2, 2.0, 0xd8dde4, 10);                    // газовые баллоны
    g.cyl(1.2, 0.28, 0.6, 0.2, 2.0, 0xb8d070, 10);
    for (const x of [-1.25, -0.95]) g.cyl(x, 1.4, -0.8, 0.05, 0.4, 0xe8e2d4, 6);   // изоляторы
  }),
  glow: build((g) => { for (let i = 0; i < 3; i++) g.box(-0.9 + i * 0.9, 1.39, 0, 0.5, 0.02, 1.0, 0x7fe8ff); }),
});

// ═════ упаковщик ═════
const packer = def({
  id: 'packer', name: 'Упаковщик', desc: 'Складывает 10 штук в картонный ящик (нужен картон) и распаковывает обратно — рецепт выбирается по тому, что пришло. Ящик занимает на ленте одно место, а продаётся как 10 штук и ещё на 5% дороже. 10 кВт.',
  cat: 'logistics', kind: 'machine', size: [2, 2], height: 2.0, price: 1800, craft: [['motor', 1], ['plywood', 6], ['iron_plate', 4]], power: 'elec', kw: 10, outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    g.box(0, 0.28, 0, 1.7, 0.6, 1.0, C.IRON_D);                         // стол с лентой
    g.box(0, 0.88, 0, 1.7, 0.04, 0.7, 0x2a2a2e);
    for (const x of [-0.8, 0.8]) g.box(x, 0.88, -0.45, 0.1, 0.9, 0.1, C.YEL);
    g.box(0, 1.75, -0.45, 1.7, 0.12, 0.12, C.YEL);
    g.box(0.2, 1.3, -0.2, 0.4, 0.4, 0.4, C.E_DARK);                    // головка
    for (const [x, h] of [[-0.55, 0.3], [0.5, 0.3]]) g.box(x, 0.92, 0.05, 0.4, h, 0.4, C.PLANK);   // ящики
    for (let i = 0; i < 3; i++) g.box(-0.6 + i * 0.3, 0.28, 0.72, 0.28, 0.28, 0.28, C.PLANK);
  }),
});
tier(packer, MK3, { id: 'packer2', name: 'Автоупаковщик', desc: 'Упаковщик Mk III: в 3 раза быстрее. 25 кВт.', kw: 25, speed: 3, slots: 2, price: 7000, craft: [['motor', 2], ['servo', 1], ['steel_plate', 4]] });

// ═════ переработчик ═════
def({
  id: 'recycler', name: 'Переработчик', desc: 'Разбирает изделия обратно на детали — возвращает половину того, из чего они сделаны. Полезно для лишнего и устаревшего. 30 кВт.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.6, price: 6000, craft: [['motor', 2], ['iron_plate', 10], ['gear', 4], ['spring', 8]], power: 'elec', kw: 30, outI: 1,
  model: build((g) => {
    base(g, 2, 2);
    cabinet(g, 0, 0.28, -0.1, 1.6, 1.4, 1.4, C.GREEN_D);
    hopper(g, 0, 1.7, -0.1, 0.55, 0.6, C.IRON);
    g.box(0, 0.4, 0.68, 0.9, 0.35, 0.3, C.IRON, { taperZ: 0.6 });
    for (let i = 0; i < 3; i++) g.box(-0.3 + i * 0.3, 1.0, 0.61, 0.2, 0.2, 0.02, i === 1 ? C.YEL : C.WHITE);   // значок «три стрелки»
  }),
});

// ═════ космос ═════
def({
  id: 'rocket_factory', name: 'Ракетный цех', desc: 'Сборочный цех космической эпохи: теплозащита, баки, двигатели, ракеты-носители и модули станции. 300 кВт.',
  cat: 'production', kind: 'machine', size: [5, 5], height: 7, price: 180000, craft: [['steel_beam', 30], ['robot_arm', 6], ['control_unit', 4], ['wire_rope', 10]], power: 'elec', kw: 300, outI: 2, slots: 4, hp: 900,
  model: build((g) => {
    base(g, 5, 5, C.CONC_D, C.CONC);
    stripe(g, 5, 5);
    for (const x of [-2.2, 2.2]) for (const z of [-2.2, 0, 2.2]) g.box(x, 0.28, z, 0.3, 6.2, 0.3, C.HT_D);   // каркас
    for (const z of [-2.2, 0, 2.2]) g.box(0, 6.4, z, 4.7, 0.3, 0.3, C.HT_D);
    g.box(0, 6.7, 0, 4.9, 0.12, 4.9, 0xb8c0ca);                          // крыша
    g.box(0, 0.28, -2.35, 4.4, 6.1, 0.1, 0xb8c0ca);                      // задняя стена
    g.box(-2.35, 0.28, -0.6, 0.1, 6.1, 3.4, 0xb8c0ca);                  // одна боковая стена: ракету видно
    // ракета на стапеле
    g.cyl(0, 0.5, -0.3, 0.6, 4.2, C.WHITE, 14);
    g.cone(0, 4.7, -0.3, 0.6, 1.2, C.WHITE, 14);
    g.box(0, 3.0, 0.31, 0.5, 0.6, 0.02, 0xb8402c);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; g.box(Math.cos(a) * 0.6, 0.5, -0.3 + Math.sin(a) * 0.6, 0.06, 0.9, 0.5, C.RED, { rotY: -a }); }
    g.box(-1.4, 0.28, -0.3, 0.3, 5.2, 0.3, C.YEL); for (let i = 1; i < 5; i++) g.box(-1.0, i * 1.1, -0.3, 0.6, 0.08, 0.2, C.YEL);   // башня обслуживания
    g.box(1.5, 0.28, 1.2, 1.2, 1.2, 1.4, C.E_DARK); g.box(1.5, 0.9, 1.91, 0.8, 0.4, 0.02, C.NEON);    // пульт
  }),
  glow: build((g) => { g.box(1.5, 0.9, 1.92, 0.8, 0.4, 0.02, C.NEON); }),
});
def({
  id: 'launch_pad', name: 'Стартовый стол', desc: 'Запускает ракеты: спутник, межпланетный зонд или модуль станции → орбитальные данные (дорого продаются, в лаборатории — наука «Космос»). Ракету, полезный груз и топливо подавайте конвейером. 60 кВт.',
  cat: 'production', kind: 'machine', size: [6, 6], height: 9, price: 120000, craft: [['reinforced_concrete', 40], ['steel_beam', 20], ['steel_pipe', 20], ['wire_rope', 10], ['control_unit', 2]], power: 'elec', kw: 60, outI: 2, hp: 1200,
  model: build((g) => {
    g.box(0, 0, 0, 5.96, 0.5, 5.96, C.CONC_D);
    g.box(0, 0.5, 0, 5.4, 0.1, 5.4, C.CONC);
    stripe(g, 6, 6, 0.6);
    g.box(0, 0.0, 0, 1.6, 0.62, 1.6, 0x1a1816);                          // газоотвод
    g.box(-2.0, 0.6, -2.0, 0.6, 8.0, 0.6, C.RED); for (let i = 1; i < 8; i++) g.box(-1.5, 0.6 + i, -2.0, 1.4, 0.08, 0.25, C.RED);   // башня
    g.box(-1.0, 6.0, -1.0, 1.6, 0.12, 0.2, C.RED, { rotY: Math.PI / 4 });   // ферма к ракете
    for (const [x, z] of [[2.3, 2.3], [2.3, -2.3], [-2.3, 2.3]]) g.cyl(x, 0.6, z, 0.12, 4.2, C.IRON, 8);   // громоотводы
    g.cyl(2.2, 0.6, 0, 0.6, 2.0, 0xd8dde4, 12); g.cyl(2.2, 0.6, 1.3, 0.6, 2.0, 0xd8dde4, 12);   // баки топлива
    g.cyl(0, 0.62, 0, 0.75, 0.3, C.IRON_D, 14);                         // опорное кольцо
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; g.box(Math.cos(a) * 0.7, 0.6, Math.sin(a) * 0.7, 0.22, 0.9, 0.22, C.IRON, { rotY: -a }); g.box(Math.cos(a) * 0.62, 1.45, Math.sin(a) * 0.62, 0.12, 0.12, 0.3, C.YEL, { rotY: -a }); }   // удерживающие опоры
    g.box(-1.3, 0.6, -1.3, 0.25, 0.25, 1.6, C.IRON_D, { rotY: Math.PI / 4 });   // кабель-мачта
    for (const s of [-1, 1]) g.box(s * 1.0, 0.0, 0, 0.12, 0.65, 1.6, C.CONC);   // стенки газоотвода
  }),
  smoke: [[0, 0.6, 0], [0.6, 0.6, 0.4], [-0.6, 0.6, -0.4]],
});
def({
  id: 'space_lab', name: 'Исследовательский центр', desc: 'Большая лаборатория: в 3 раза быстрее обычной, 4 слота модулей. 120 кВт.',
  cat: 'production', kind: 'lab', machine: 'lab', size: [3, 3], height: 3.4, price: 60000, craft: [['computer', 2], ['steel_beam', 10], ['glass_pane', 16], ['control_unit', 2]], power: 'elec', kw: 120, speed: 3, slots: 4, outI: 1,
  model: build((g) => {
    base(g, 3, 3, C.HT_D, C.HT);
    g.box(0, 0.28, 0, 2.7, 2.2, 2.7, C.HT);
    g.cyl(0, 2.48, 0, 1.0, 0.3, C.HT_D, 16);
    g.cone(0, 2.78, 0, 1.0, 0.6, 0xd8dde4, 16, 0, 0.3);                 // купол обсерватории
    windows(g, -1.2, 1.2, 1.2, 1.36, 4, 0.6);
    g.box(1.0, 3.0, 0, 0.6, 0.1, 0.1, C.IRON, { rotZ: -0.5 });           // телескоп
    g.cyl(1.3, 2.4, -1.0, 0.04, 1.6, C.IRON, 6);
    g.box(1.3, 3.9, -1.0, 0.5, 0.04, 0.5, C.WHITE, { rotX: 0.6 });       // антенна
  }),
  glow: build((g) => { windows(g, -1.2, 1.2, 1.2, 1.37, 4, 0.6, 0x9fe8ff); }),
});

// ═════ энергетика ═════
def({
  id: 'gas_turbine', name: 'Газовая турбина', desc: 'Сжигает топливо из трубопровода (5 л/с, вход сзади) и даёт 500 кВт: на литр топлива вдвое больше тока, чем у дизеля.',
  cat: 'power', kind: 'gen', size: [3, 2], height: 2.6, price: 26000, craft: [['steel_pipe', 6], ['turbine_blade', 12], ['compressor', 1], ['transformer', 2]], kw: 500, fuelFluid: ['fuel', 5], smog: 0.6, outI: 1,
  model: build((g) => {
    base(g, 3, 2, C.CONC_D, C.CONC);
    g.cyl(-0.2, 1.0, 0, 0.6, 2.0, C.IRON_L, 14, 'x');                   // корпус турбины
    g.cyl(-1.25, 1.0, 0, 0.7, 0.2, C.IRON, 14, 'x');                    // воздухозаборник
    g.cyl(0.95, 1.0, 0, 0.45, 0.4, C.IRON_D, 12, 'x');                  // выхлоп
    g.box(1.1, 0.28, 0, 0.6, 0.55, 1.4, C.E_BLUE);                      // генератор
    for (const x of [-0.8, 0.4]) g.box(x, 0.28, 0, 0.2, 0.42, 1.0, C.IRON_D);   // опоры
    chimney(g, 0.95, 1.4, -0.6, 0.22, 1.0, C.IRON_D);
  }),
  smoke: [[0.95, 2.5, -0.6]],
});
def({
  id: 'wind2', name: 'Ветрогенератор', desc: 'Современная ветряная турбина: до 90 кВт в зависимости от ветра. На высоте ветер сильнее.',
  cat: 'power', kind: 'wind', size: [2, 2], height: 12, price: 9000, craft: [['wind_blade', 3], ['gearbox', 1], ['steel_pipe', 4], ['cable', 2]], kw: 90,
  model: build((g) => {
    base(g, 2, 2, C.CONC_D, C.CONC);
    g.cyl(0, 0.28, 0, 0.35, 10, C.WHITE, 10, 'y', 0);                   // башня
    g.cyl(0, 10.2, 0.1, 0.4, 1.4, C.WHITE, 10, 'z');                    // гондола
  }),
  spin: { geo: build((g) => { g.cone(0, 0, 0, 0.28, 0.5, C.WHITE, 10, 0); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3; g.box(Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0, 0.35, 4.2, 0.06, C.WHITE, { rotZ: -a, taper: 0.45 }); } }), at: [0, 10.2, 0.9], axis: 'z', speed: 1.6 },
});
def({
  id: 'solar2', name: 'Солнечная ферма', desc: 'Поле поворотных панелей: до 220 кВт днём; облака снижают выработку, ночью — ноль.',
  cat: 'power', kind: 'wind', solar: true, size: [4, 4], height: 1.8, price: 24000, craft: [['solar_cell', 30], ['steel_plate', 8], ['servo', 2], ['cable', 2]], kw: 220,
  model: build((g) => {
    g.box(0, 0, 0, 3.96, 0.15, 3.96, C.CONC_D);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x = -1 + i * 2, z = -1 + j * 2;
      g.box(x, 0.15, z, 0.12, 0.9, 0.12, C.IRON);
      g.box(x, 1.0, z, 1.8, 0.06, 1.7, 0x203a7a, { rotX: -0.4 });
      for (let k = 0; k < 3; k++) g.box(x, 1.04, z - 0.6 + k * 0.6, 1.76, 0.01, 0.02, 0xc0c8d8, { rotX: -0.4 });
    }
  }),
});

// ═════ оборона ═════
def({
  id: 'laser_turret', name: 'Лазерная турель', desc: 'Луч бьёт одну цель на 30 м: высокий урон, без патронов. 60 кВт.',
  cat: 'defense', kind: 'turret', size: [1, 1], height: 2.2, price: 14000, craft: [['laser', 2], ['servo', 2], ['control_unit', 1], ['steel_plate', 4]], power: 'elec', kw: 60, hp: 700,
  turret: { range: 30, dmg: 60, cd: 0.8, chain: 1, beam: 0xff3a2a },
  model: build((g) => { g.box(0, 0, 0, 0.9, 0.3, 0.9, C.HT_D); g.cyl(0, 0.3, 0, 0.28, 1.0, C.HT, 10); }),
  spin: { geo: build((g) => { g.box(0, -0.2, 0, 0.6, 0.4, 0.6, C.HT); g.cyl(0, 0, 0.5, 0.08, 0.7, C.IRON_D, 8, 'z'); g.box(0, 0, 0.86, 0.12, 0.12, 0.04, 0xff3a2a); }), at: [0, 1.5, 0], axis: 'y', speed: 0 },
});
def({
  id: 'rocket_turret', name: 'Ракетная турель', desc: 'Пускает ракетные снаряды на 36 м: огромный урон. Снаряды — конвейером или вручную. 20 кВт.',
  cat: 'defense', kind: 'turret', size: [2, 2], height: 2.4, price: 18000, craft: [['steel_plate', 8], ['servo', 2], ['sensor_unit', 2], ['steel_pipe', 4]], power: 'elec', kw: 20, hp: 900,
  turret: { ammo: 'rocket_ammo', range: 36, dmg: 140, cd: 2.4 },
  model: build((g) => { base(g, 2, 2, C.CONC_D, C.CONC); g.cyl(0, 0.28, 0, 0.5, 1.0, C.GREEN_D, 10); }),
  spin: { geo: build((g) => { g.box(0, -0.25, 0, 1.0, 0.5, 0.8, C.GREEN_D); for (const x of [-0.25, 0.25]) for (const y of [0, 0.25]) g.cyl(x, y - 0.1, 0.3, 0.1, 1.0, C.GREEN, 8, 'z'); }), at: [0, 1.6, 0], axis: 'y', speed: 0 },
});

// ═════ стены из новых материалов ═════
const wallM = (col: number, top: number, h: number) => build((g) => { g.box(0, 0, 0, 1, h, 1, col); g.box(0, h, 0, 1.02, 0.08, 1.02, top); for (let i = 0; i < 3; i++) g.box(0, 0.4 + i * (h / 3.2), 0.505, 1, 0.03, 0.01, mul(col, 0.8)); });
def({ id: 'wall_concrete', name: 'Бетонная стена', desc: 'Стена из бетонных блоков: прочнее каменной вдвое.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.6, price: 120, craft: [['concrete_block', 2], ['mortar', 1]], hp: 950, model: wallM(C.CONC, C.CONC_D, 2.6) });
def({ id: 'wall_ferro', name: 'Железобетонная стена', desc: 'Самая прочная стена: железобетон.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.8, price: 260, craft: [['reinforced_concrete', 2]], hp: 2200, model: wallM(0x8a8882, C.IRON_D, 2.8) });
def({ id: 'gate_steel', name: 'Стальные ворота', desc: 'Прочные ворота: игрок и рабочие проходят, существа — нет.', cat: 'defense', kind: 'wall', gate: true, size: [1, 1], height: 2.6, price: 300, craft: [['iron_plate', 4], ['spring', 2], ['bolts', 4]], hp: 1400,
  model: build((g) => { for (const s of [-1, 1]) g.box(s * 0.44, 0, 0, 0.12, 2.6, 0.3, C.IRON_D); g.box(0, 2.5, 0, 1, 0.12, 0.3, C.IRON_D); for (let i = 0; i < 5; i++) g.box(-0.3 + i * 0.15, 0.1, 0, 0.06, 2.2, 0.06, C.IRON); }) });
def({ id: 'wall_glass', name: 'Стеклянная стена', desc: 'Витрина в стальной раме: видно, что внутри, но существа не пройдут.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.6, price: 90, craft: [['insulated_glass', 1], ['steel_plate', 1]], hp: 380,
  model: build((g) => { g.box(0, 0, 0, 1, 0.3, 0.3, C.IRON_D); g.box(0, 0.3, 0, 0.98, 2.2, 0.06, C.GLASS); g.box(0, 2.5, 0, 1, 0.1, 0.3, C.IRON_D); for (const s of [-1, 1]) g.box(s * 0.47, 0.3, 0, 0.06, 2.2, 0.2, C.IRON_D); }) });

// ═════ насосы большей мощности ═════
def({
  id: 'water_pump2', name: 'Большой водяной насос', desc: 'Ставится у воды. Качает 180 л/с в трубопровод перед собой. 30 кВт.',
  cat: 'fluids', kind: 'pump', size: [3, 3], height: 2.4, price: 6000, craft: [['motor', 2], ['steel_pipe', 4], ['compressor', 1]], power: 'elec', kw: 30, pump: ['water', 180], outI: 1,
  model: build((g) => { base(g, 3, 3, C.CONC_D, C.CONC); g.cyl(-0.5, 0.28, -0.5, 0.8, 1.2, 0x3f6fae, 12); g.cyl(-0.5, 1.48, -0.5, 0.85, 0.1, C.IRON_D, 12); cabinet(g, 0.8, 0.28, 0.3, 1.0, 1.0, 1.4, C.E_BLUE); g.cyl(0.5, 0.7, 1.2, 0.2, 0.8, C.IRON, 10, 'z'); }),
});
def({
  id: 'oil_rig2', name: 'Глубинная нефтевышка', desc: 'Ставится на нефтяную залежь: до 60 л/с нефти. 80 кВт.',
  cat: 'fluids', kind: 'pump', size: [3, 3], height: 7, price: 22000, craft: [['steel_beam', 6], ['drill_bit', 4], ['steel_pipe', 8], ['wire_rope', 4], ['control_unit', 1]], power: 'elec', kw: 80, pump: ['crude', 60], outI: 1, smog: 0.6,
  model: build((g) => {
    base(g, 3, 3, C.CONC_D, C.CONC);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x * 0.9, 0.28, z * 0.9, 0.14, 6.4, 0.14, C.RED, { rotX: -z * 0.12, rotZ: x * 0.12 });   // вышка
    for (let i = 1; i < 6; i++) { const k = 0.9 - i * 0.11; g.box(0, 0.28 + i * 1.1, k, k * 2, 0.08, 0.08, C.RED); g.box(0, 0.28 + i * 1.1, -k, k * 2, 0.08, 0.08, C.RED); }
    g.cyl(0, 0.28, 0, 0.2, 1.2, C.IRON_D, 8); g.cyl(1.1, 0.28, 0.9, 0.4, 1.2, 0x2a2a30, 10);   // устье и бак
  }),
});

// ═════ склады и освещение ═════
def({
  id: 'warehouse', name: 'Склад', desc: 'Большой склад на 3000 предметов (ящик — 800). Как ящик: материалы из него идут на стройку, может выдавать на конвейер.',
  cat: 'logistics', kind: 'crate', cap: 3000, size: [3, 3], height: 3.6, price: 2400, craft: [['wood_beam', 12], ['plank', 20], ['roof_tile', 16], ['mortar', 10], ['nails', 10]], outI: 1,
  model: build((g) => {
    base(g, 3, 3);
    g.box(0, 0.28, 0, 2.8, 2.4, 2.8, C.BRICK);
    g.box(0, 2.68, 0, 3.0, 0.1, 3.0, C.IRON_D);
    for (const s of [-1, 1]) g.box(0, 2.78, s * 0.75, 3.0, 0.06, 1.6, 0x6a6058, { rotX: s * 0.45 });
    g.box(0, 0.28, 1.41, 1.4, 1.6, 0.04, C.WOOD_D);                     // ворота
    for (let i = 0; i < 4; i++) g.box(-0.52 + i * 0.35, 0.3, 1.43, 0.03, 1.55, 0.02, C.WOOD);
    windows(g, -1.2, 1.2, 2.1, 1.41, 3, 0.25);
  }),
});
def({
  id: 'silo', name: 'Силос', desc: 'Высокая цистерна для сыпучего: 1500 предметов на площади 2×2.',
  cat: 'logistics', kind: 'crate', cap: 1500, size: [2, 2], height: 6, price: 1600, craft: [['sheet_metal', 12], ['iron_rod', 8], ['bolts', 8]], outI: 1,
  model: build((g) => {
    base(g, 2, 2, C.CONC_D, C.CONC);
    g.cyl(0, 0.28, 0, 0.88, 4.6, 0xc8ccd2, 14);
    for (let i = 1; i < 5; i++) g.cyl(0, 0.28 + i * 0.95, 0, 0.9, 0.06, C.IRON_D, 14);
    g.cone(0, 4.88, 0, 0.9, 0.7, 0xb8bcc2, 14);
    g.box(0.9, 0.28, 0, 0.06, 5.0, 0.4, C.IRON_D);                     // лестница
    for (let i = 0; i < 12; i++) g.box(0.94, 0.5 + i * 0.4, 0, 0.04, 0.03, 0.34, C.IRON);
  }),
});
def({
  id: 'street_light', name: 'Уличный фонарь', desc: 'Высокий фонарь на 2 кВт: светит ярче электрофонаря и с высоты — на целую улицу.',
  cat: 'power', kind: 'lamp', size: [1, 1], height: 5, price: 120, craft: [['iron_rod', 4], ['bulb', 2], ['insulated_wire', 2], ['concrete', 1]], power: 'elec', kw: 2,
  model: build((g) => { g.box(0, 0, 0, 0.4, 0.2, 0.4, C.CONC_D); g.cyl(0, 0.2, 0, 0.07, 4.4, C.IRON_D, 8); g.box(0.35, 4.55, 0, 0.8, 0.08, 0.1, C.IRON_D); g.box(0.7, 4.38, 0, 0.36, 0.18, 0.26, C.IRON_D); }),
  glow: build((g) => { g.box(0.7, 4.34, 0, 0.3, 0.05, 0.22, 0xfff2c0); }),
});
def({
  id: 'floodlight', name: 'Прожектор', desc: 'Мачта с четырьмя прожекторами на 5 кВт: освещает целый цех.',
  cat: 'power', kind: 'lamp', size: [1, 1], height: 7, price: 400, craft: [['steel_beam', 1], ['led', 8], ['cable', 1]], power: 'elec', kw: 5,
  model: build((g) => { g.box(0, 0, 0, 0.6, 0.25, 0.6, C.CONC_D); g.box(0, 0.25, 0, 0.18, 6.2, 0.18, C.IRON_D); g.box(0, 6.4, 0, 0.9, 0.1, 0.9, C.IRON_D); for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) g.box(x, 6.5, z, 0.3, 0.3, 0.3, C.IRON); }),
  glow: build((g) => { for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) g.box(x, 6.52, z + (z > 0 ? 0.16 : -0.16), 0.24, 0.24, 0.02, 0xfff8e0); }),
});
