// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Стройка» (0.20): стены цеха, окна, двери, перила, настилы и кровля.
// Ставятся протяжкой: стены — линией (как конвейер), перекрытия и кровля — прямоугольником.
// Стена цеха тонкая (полоса посередине клетки) и высотой ровно до нижней кромки перекрытия этажом выше.
import type { BDef } from '../../buildings';
import type { ResearchDef } from '../../research';
import type { ExtPack, WikiTopic } from '../types';
import { C } from '../../redo/kit';
import { mk, type G } from '../energy/kit';

const H = 2.7;        // до нижней кромки плиты следующего этажа (FLOOR_H 3 − плита 0.2 − балка 0.1)
const T = 0.22;       // толщина стены цеха

/** Обвязка стены: нижний цоколь и верхний ригель — у всех стен цеха, чтобы соседние стыковались ровно. */
function frame(g: G, t: number, col: number, h = H) {
  g.box(0, 0, 0, 1, 0.12, t + 0.04, C.CONC_D);
  g.box(0, h - 0.08, 0, 1, 0.08, t + 0.02, col);
}
/** Стойка каркаса на стыке (по краю клетки, половинка — соседняя стена добавит вторую). */
function post(g: G, x: number, t: number, col: number, h = H) { g.box(x, 0.12, 0, 0.08, h - 0.2, t + 0.03, col); }

const wallPlank: () => THREE_Geo = mk((g) => {
  frame(g, T, C.TIMBER);
  for (const s of [-1, 1]) post(g, s * 0.46, T, C.TIMBER);
  for (let i = 0; i < 8; i++) g.box(0, 0.12 + i * 0.31, 0, 0.92, 0.29, T * 0.7, i % 2 ? C.PLANK : C.WOOD, { shade: 0.95 + (i % 3) * 0.03 });
  g.box(0, 1.3, T * 0.36, 0.92, 0.09, 0.02, C.TIMBER); // распорка
});
type THREE_Geo = ReturnType<ReturnType<typeof mk>>;

const brickCourses = (g: G, y0: number, y1: number, t: number) => {
  const n = Math.round((y1 - y0) / 0.16);
  for (let r = 0; r < n; r++) {
    const y = y0 + r * ((y1 - y0) / n), hh = (y1 - y0) / n - 0.018;
    const cuts = r % 2 ? [[-0.5, -0.25], [-0.25, 0.25], [0.25, 0.5]] : [[-0.5, 0], [0, 0.5]];
    cuts.forEach(([a, b], k) => g.box((a + b) / 2, y, 0, b - a - 0.016, hh, t, (r + k) % 3 === 0 ? C.BRICK_D : C.BRICK, { shade: 0.96 + ((r * 7 + k * 3) % 5) * 0.015 }));
  }
  g.box(0, y0, 0, 1, y1 - y0, t - 0.03, 0xb8afa2); // раствор в швах
};
const wallBrick = mk((g) => { frame(g, T, C.CONC_D); brickCourses(g, 0.12, H - 0.08, T); });

const wallPanel = mk((g) => {
  frame(g, T, C.STEEL_D);
  for (const s of [-1, 1]) post(g, s * 0.46, T, C.STEEL_D);
  g.box(0, 0.12, 0, 0.92, H - 0.2, T * 0.6, 0x9aa7b4);
  // профлист: рёбра трапеции с обеих сторон
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.box(-0.38 + i * 0.152, 0.14, s * T * 0.33, 0.05, H - 0.24, 0.035, 0x8794a2);
  for (const s of [-1, 1]) g.box(0, 0.9, s * T * 0.36, 0.92, 0.05, 0.02, 0x748190); // ригель-прогон
});

const glassBand = (g: G, y0: number, y1: number, frameCol: number) => {
  g.box(0, y0, 0, 0.92, y1 - y0, 0.03, C.GLASS);
  g.box(0, y0, 0, 0.92, 0.06, T * 0.8, frameCol); g.box(0, y1 - 0.06, 0, 0.92, 0.06, T * 0.8, frameCol);
  g.box(0, y0, 0, 0.05, y1 - y0, T * 0.6, frameCol);
  g.box(0, (y0 + y1) / 2, 0, 0.92, 0.04, T * 0.5, frameCol);
  g.box(0, y0 - 0.03, T * 0.45, 0.94, 0.04, 0.12, 0xc8c4bc); // отлив
};
const wallWindow = mk((g) => {
  frame(g, T, C.STEEL_D);
  for (const s of [-1, 1]) post(g, s * 0.46, T, C.STEEL_D);
  brickCourses(g, 0.12, 1.0, T);
  glassBand(g, 1.0, 2.25, 0x3a4450);
  g.box(0, 2.25, 0, 0.92, H - 0.08 - 2.25, T, 0x9aa7b4);
});

const wallGlass = mk((g) => {
  frame(g, 0.16, 0x2e353d);
  for (const s of [-1, 1]) g.box(s * 0.47, 0.12, 0, 0.06, H - 0.2, 0.16, 0x2e353d); // стойки витража
  for (const y of [0.9, 1.8]) g.box(0, y, 0, 0.92, 0.05, 0.14, 0x2e353d);   // ригели
  g.box(0, 0.12, 0, 0.9, H - 0.2, 0.025, 0x9fd8ee);
  for (const s of [-1, 1]) g.box(s * 0.47, 0.12, 0.09, 0.04, H - 0.2, 0.02, 0xb4bcc6); // прижимные планки
});

const wallConcrete = mk((g) => {
  frame(g, T, C.CONC_D);
  g.box(0, 0.12, 0, 0.995, H - 0.2, T, C.CONC);
  g.box(0, 1.35, 0, 1, 0.025, T + 0.01, C.CONC_D);                    // шов панелей
  for (const s of [-1, 1]) for (const z of [-1, 1]) g.box(s * 0.3, 0.7, z * T / 2, 0.06, 0.06, 0.012, 0x6a6862); // закладные
});

const door = mk((g) => {
  // дверной проём в стене цеха: коробка, полотно приоткрыто — герой проходит, существа нет
  frame(g, T, C.STEEL_D);
  for (const s of [-1, 1]) g.box(s * 0.44, 0.12, 0, 0.12, H - 0.2, T, 0x9aa7b4);
  g.box(0, 2.15, 0, 0.76, H - 0.08 - 2.15, T, 0x9aa7b4);
  g.box(0, 2.08, 0, 0.8, 0.07, T + 0.02, C.STEEL_D);                    // перемычка
  g.box(-0.36, 0.12, 0.25, 0.05, 1.95, 0.55, 0x4a6a8c, { rotY: 0.0 }); // полотно, распахнутое внутрь
  g.box(-0.34, 1.0, 0.45, 0.03, 0.03, 0.12, C.CHROME);                  // ручка
  g.box(0, 2.22, T * 0.55, 0.36, 0.12, 0.03, 0x2fa860);                 // табло «Выход»
  g.box(0, 2.22, T * 0.56, 0.3, 0.07, 0.03, 0xe8fff0);
});
const doorGlow = mk((g) => { g.box(0, 2.22, T * 0.58, 0.3, 0.07, 0.02, 0x7fff90); });

const halfWall = mk((g) => {
  g.box(0, 0, 0, 1, 0.12, T + 0.04, C.CONC_D);
  brickCourses(g, 0.12, 1.05, T);
  g.box(0, 1.05, 0, 1.02, 0.07, T + 0.08, C.CONC);                      // парапетная плита
});

const railingM = mk((g) => {
  for (const x of [-0.45, 0.05]) { g.box(x, 0, 0, 0.05, 1.1, 0.05, C.HAZ); g.box(x, 0, 0, 0.12, 0.02, 0.12, C.STEEL_D); }
  for (const y of [0.5, 1.05]) g.box(0, y, 0, 1, 0.045, 0.045, C.HAZ);
  g.box(0, 0.02, 0, 1, 0.12, 0.02, C.HAZ);                              // бортик
});

const column = mk((g) => {
  // двутавровая колонна с базой и оголовком — держит ригели стен
  g.box(0, 0, 0, 0.44, 0.06, 0.44, C.STEEL_D);
  for (const s of [-1, 1]) g.box(0, 0.06, s * 0.1, 0.28, H - 0.14, 0.035, 0x5d6a78);
  g.box(0, 0.06, 0, 0.03, H - 0.14, 0.2, 0x5d6a78);
  g.box(0, H - 0.08, 0, 0.4, 0.08, 0.4, C.STEEL_D);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.cyl(sx * 0.16, 0.06, sz * 0.16, 0.02, 0.04, C.STEEL_L, 6, 'y');
  g.box(0, 0.8, 0.12, 0.2, 0.1, 0.02, C.HAZ);
});

// ── настилы и кровля (вид «плиты»: верх на y=0, толщина вниз, как у обычного перекрытия) ──
const deck = (f: (g: G) => void) => mk((g) => { f(g); g.box(0, -0.3, 0, 0.96, 0.1, 0.96, C.IRON); });
const floorWood = deck((g) => { for (let i = 0; i < 5; i++) g.box(0, -0.12, -0.4 + i * 0.2, 1, 0.12, 0.19, i % 2 ? C.PLANK : C.WOOD); g.box(0, -0.2, 0, 1, 0.08, 0.98, C.TIMBER); });
const floorGrate = deck((g) => {
  g.box(0, -0.06, 0, 1, 0.06, 1, 0x50565e);
  for (let i = 0; i < 9; i++) g.box(-0.44 + i * 0.11, -0.005, 0, 0.025, 0.01, 1, 0x7d858f);
  for (const s of [-1, 1]) g.box(s * 0.49, -0.2, 0, 0.02, 0.2, 1, C.STEEL_D);
  g.box(0, -0.2, 0, 1, 0.14, 0.04, C.STEEL_D);
});
const floorConcrete = deck((g) => { g.box(0, -0.22, 0, 1, 0.22, 1, 0xa39f97); g.box(0, -0.005, 0, 0.98, 0.01, 0.98, 0x9a968f); g.box(0.49, -0.01, 0, 0.02, 0.012, 1, 0x7d7a74); });
const roofMetal = deck((g) => {
  g.box(0, -0.16, 0, 1, 0.1, 1, 0x6a737d);
  for (let i = 0; i < 5; i++) g.box(-0.4 + i * 0.2, -0.06, 0, 0.07, 0.06, 1, 0x7f8994);  // гофр
  g.box(0, -0.06, 0, 1, 0.01, 1, 0x5b636c);
});
const roofGlass = deck((g) => {
  g.box(0, -0.12, 0, 1, 0.12, 1, 0x3a4450);
  g.box(0, -0.04, 0, 0.9, 0.035, 0.9, 0x9fd8ee);
  g.box(0, -0.02, 0, 0.05, 0.05, 0.96, 0x3a4450); g.box(0, -0.02, 0, 0.96, 0.05, 0.05, 0x3a4450);
});

const W = (d: Omit<BDef, 'cat' | 'kind' | 'size'> & { kind?: BDef['kind'] }): BDef => ({ cat: 'struct', kind: 'wall', size: [1, 1], ...d } as BDef);
const F = (d: Omit<BDef, 'cat' | 'kind' | 'size' | 'height'>): BDef => ({ cat: 'struct', kind: 'floor', size: [1, 1], height: 0.2, ...d } as BDef);

export const BUILD_BLDS: BDef[] = [
  W({ id: 'bw_plank', name: 'Дощатая стена', desc: 'Стена цеха из досок на брусовом каркасе. Тонкая, высотой ровно под перекрытие — тяните мышью линией, как конвейер.', height: H, thin: T, price: 8, craft: [['plank', 3]], hp: 140, model: wallPlank }),
  W({ id: 'bw_brick', name: 'Кирпичная стена цеха', desc: 'Кирпичная кладка с перевязкой швов на бетонном цоколе. Высота — до перекрытия.', height: H, thin: T, price: 22, craft: [['brick', 6], ['mortar', 1]], hp: 600, model: wallBrick }),
  W({ id: 'bw_window', name: 'Стена с окном', desc: 'Кирпичный низ и ленточное остекление — в цехе светло.', height: H, thin: T, price: 30, craft: [['brick', 3], ['glass', 2], ['iron_rod', 1]], hp: 320, model: wallWindow }),
  W({ id: 'bw_door', name: 'Дверь цеха', desc: 'Проём с дверью: игрок и рабочие проходят, существа — нет.', height: H, thin: T, gate: true, price: 25, craft: [['iron_plate', 2], ['plank', 2]], hp: 400, model: door, glow: doorGlow }),
  W({ id: 'bw_half', name: 'Парапет', desc: 'Полустена 1 м: огородить край площадки или разделить участки цеха.', height: 1.12, thin: T, price: 10, craft: [['brick', 3]], hp: 300, model: halfWall }),
  W({ id: 'bw_rail', name: 'Ограждение', desc: 'Жёлтые перила по краю перекрытия — чтобы не упасть с этажа.', height: 1.1, thin: 0.08, price: 6, craft: [['iron_rod', 2]], hp: 120, model: railingM }),
  W({ id: 'bw_column', name: 'Колонна', desc: 'Стальная двутавровая колонна с базой и оголовком: углы и пролёты цеха.', height: H, thin: 0.32, price: 18, craft: [['iron_plate', 2], ['iron_rod', 1]], hp: 900, model: column }),
  W({ id: 'bw_panel', name: 'Сэндвич-панель', desc: 'Профлист с утеплителем на стальном каркасе — стены современного цеха.', height: H, thin: T, price: 40, craft: [['steel_plate', 1], ['bolts', 2]], hp: 700, model: wallPanel }),
  W({ id: 'bw_concrete', name: 'Стеновая ЖБ-панель', desc: 'Сборная железобетонная панель с закладными: прочно и быстро.', height: H, thin: T, price: 60, craft: [['concrete_block', 1], ['rebar', 1]], hp: 1600, model: wallConcrete }),
  W({ id: 'bw_glass', name: 'Витраж', desc: 'Стоечно-ригельный фасад из стеклопакетов.', height: H, thin: 0.16, price: 110, craft: [['insulated_glass', 1], ['steel_plate', 1]], hp: 380, model: wallGlass }),
  F({ id: 'floor_wood', name: 'Деревянный настил', desc: 'Доски на брусьях: дешёвое перекрытие ранней эпохи. Тяните мышью прямоугольником.', price: 8, craft: [['plank', 3], ['wood', 1]], model: floorWood }),
  F({ id: 'floor_grate', name: 'Решётчатый настил', desc: 'Стальная решётка: лёгкое перекрытие для площадок обслуживания.', price: 20, craft: [['iron_plate', 1], ['iron_rod', 2]], model: floorGrate }),
  F({ id: 'floor_conc', name: 'Монолитное перекрытие', desc: 'Железобетонная плита — для тяжёлых машин верхних этажей.', price: 50, craft: [['concrete', 2], ['rebar', 1]], model: floorConcrete }),
  F({ id: 'roof_metal', name: 'Кровля из профнастила', desc: 'Крыша цеха: та же плита-перекрытие, только лёгкая. Тяните прямоугольником на этаж выше стен.', price: 14, craft: [['iron_plate', 1]], roof: true, model: roofMetal }),
  F({ id: 'roof_glass', name: 'Световой фонарь', desc: 'Застеклённая кровля: дневной свет в глубине цеха.', price: 45, craft: [['glass', 2], ['iron_rod', 1]], roof: true, model: roofGlass }),
];

const R = (d: ResearchDef) => d;
export const BUILD_RESEARCH: ResearchDef[] = [
  R({ id: 'b_carpentry', name: 'Плотницкое дело', desc: 'Дощатые стены, двери, ограждения и деревянный настил: первый свой цех.', col: 0, row: 990, money: 150, sci: { basic: 4 }, req: [], buildings: ['bw_plank', 'bw_door', 'bw_rail', 'floor_wood'] }),
  R({ id: 'b_masonry', name: 'Каменная кладка', desc: 'Кирпичные стены цеха, парапеты и окна.', col: 1, row: 990, money: 400, sci: { basic: 10 }, req: ['b_carpentry', 'bricks'], buildings: ['bw_brick', 'bw_half', 'bw_window'] }),
  R({ id: 'b_steelframe', name: 'Стальной каркас', desc: 'Колонны, решётчатый настил и кровля из профнастила — как у настоящих заводов XIX века.', col: 2, row: 990, money: 900, sci: { basic: 20, mech: 6 }, req: ['b_masonry', 'floors'], buildings: ['bw_column', 'floor_grate', 'roof_metal'] }),
  R({ era: 'heavy', id: 'b_prefab', name: 'Сборный железобетон', desc: 'Стеновые ЖБ-панели и монолитные перекрытия.', col: 0, row: 990, money: 25000, sci: { heavy: 20 }, req: [], buildings: ['bw_concrete', 'floor_conc'] }),
  R({ era: 'modern', id: 'b_facade', name: 'Современные фасады', desc: 'Сэндвич-панели, витражи и световые фонари.', col: 0, row: 990, money: 60000, sci: { modern: 20 }, req: [], buildings: ['bw_panel', 'bw_glass', 'roof_glass'] }),
];

const WIKI: WikiTopic[] = [{
  id: 'b_walls', title: 'Стены и кровля цеха', ch: 'factory', x: 760, y: 1180, icon: ['bld', 'bw_brick'], lead: 'Свой цех: стены линией, перекрытия и кровля прямоугольником.',
  html: (h) => `<p>Стены цеха (${h.bldL('bw_plank')}, ${h.bldL('bw_brick')}, ${h.bldL('bw_window')}, ${h.bldL('bw_panel')}, ${h.bldL('bw_concrete')}, ${h.bldL('bw_glass')}) ставятся <b>протяжкой</b>: зажмите ЛКМ на первой клетке и тяните — получится ровная линия до 64 клеток, каждая стена сама развернётся вдоль линии. Стена тонкая: вдоль неё можно ходить и ставить машины в соседних клетках.</p>
  <p>Высота стены — ровно до нижней кромки перекрытия этажом выше. Чтобы закрыть цех сверху, выберите ${h.bldL('floor')}, ${h.bldL('floor_wood')}, ${h.bldL('floor_grate')} или кровлю ${h.bldL('roof_metal')} / ${h.bldL('roof_glass')}, переключите этаж клавишами PgUp/PgDn и протяните прямоугольник до 16×16 — все плиты лягут на одной высоте.</p>
  <p>${h.bldL('bw_door')} пропускает героя и рабочих, но не существ. ${h.bldL('bw_rail')} ставьте по краю перекрытий, ${h.bldL('bw_column')} — по углам пролётов.</p>`,
  links: [['b_walls', 'floors', 'этажи и опоры']],
}, {
  id: 'mods_howto', title: 'Моды', ch: 'basics', x: 380, y: 1260, icon: ['svg', 'cup'], lead: 'Официальные моды: свои предметы, машины и исследования.',
  html: () => `<p>Главное меню → <b>Моды</b> → «Установить из файла». Мод — файл <code>.json</code> (только данные: предметы, рецепты, постройки из деталей, исследования, статьи) или <code>.js</code> (ещё и модели кодом, вращающиеся детали, события во время игры). После установки нажмите «Перезапустить игру».</p>
  <p>Исследования модов — на вкладке «Моды» в окне исследований (N), статьи — в главе «Моды» справки. Если мод выдаёт ошибку, игра его отключает и показывает ошибку в меню; сломанный запуск лечится кнопкой «Запустить без модов».</p>
  <p>Свой мод: примеры и документация — в меню модов («Документация для авторов») и на сайте игры. Мод принадлежит автору, его можно публиковать бесплатно. JS-моды выполняют код — ставьте только от авторов, которым доверяете. В мультиплеере у всех должны быть одинаковые моды.</p>`,
}];

export const PACK: ExtPack = { buildings: BUILD_BLDS, research: BUILD_RESEARCH, wiki: WIKI };
