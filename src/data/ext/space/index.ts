// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Космос» (0.20): Центр управления полётами и космическая программа (миссии — data/space.ts).
import type { BDef } from '../../buildings';
import type { ItemDef } from '../../items';
import type { Recipe } from '../../recipes';
import type { ResearchDef } from '../../research';
import type { ExtPack, WikiTopic } from '../types';
import { C, pad, plate, beacon, louver, ladder, railing } from '../../redo/kit';
import { E, mk, wall, roof, type G } from '../energy/kit';
import { MISSIONS } from '../../space';

const Y0 = 0.14;
/** ЦУП 6×5: операторский зал с панорамным окном, мачта связи, большая антенна на решётчатой опоре. */
const model = mk((g: G) => {
  pad(g, 5.96, 4.96, Y0, C.CONC_D);
  const x0 = -2.9, x1 = 0.9, z0 = -2.3, z1 = 2.3, H = 4.0;
  g.box((x0 + x1) / 2, Y0, 0, x1 - x0, 0.03, z1 - z0, E.TILE);
  wall(g, 'x', z1, x0, x1, Y0, H, 1, { col: E.CLAD_L, win: [[1.3, 1.9]], doors: [[-0.4, 1.0, 2.2]], plinth: 0.6 });
  wall(g, 'x', z0, x0, x1, Y0, H, -1, { col: E.CLAD_L, plinth: 0.6 });
  wall(g, 'z', x0, z0, z1, Y0, H, -1, { col: E.CLAD_L, win: [[1.3, 1.9]], plinth: 0.6 });
  wall(g, 'z', x1, z0, z1, Y0, H, 1, { col: E.CLAD_L, plinth: 0.6 });
  roof(g, x0, x1, z0, z1, Y0 + H);
  // внутри: ряды пультов и видеостена (видно в окна)
  g.box(-1.0, Y0 + 0.9, z0 + 0.25, 3.2, 1.5, 0.08, C.DARK);
  for (const [x, w] of [[-2.0, 1.0], [-1.0, 1.0], [0.0, 1.0]] as const) { g.box(x, Y0 + 1.05, z0 + 0.22, w - 0.08, 0.6, 0.02, 0x1d4a66); }
  for (const z of [-0.6, 0.6]) { g.box(-1.0, Y0, z, 3.0, 0.75, 0.6, E.DESK); g.box(-1.0, Y0 + 0.75, z, 3.06, 0.05, 0.7, E.DESK_L); for (let i = 0; i < 4; i++) g.box(-2.2 + i * 0.8, Y0 + 0.8, z - 0.15, 0.5, 0.32, 0.04, C.DARK); }
  // вывеска над входом
  plate(g, -1.0, Y0 + 3.35, z1 + 0.11, 2.6, 0.38, E.BLUEG);
  g.box(-1.0, Y0 + 3.45, z1 + 0.13, 2.2, 0.08, 0.01, C.WHITE);
  // крыльцо и козырёк
  g.box(-0.4, Y0, z1 + 0.35, 1.6, 0.12, 0.7, C.CONC);
  g.box(-0.4, Y0 + 2.45, z1 + 0.4, 1.7, 0.08, 0.85, C.STEEL_D);
  // кондиционеры и мачта связи на крыше
  for (const x of [-2.2, -1.2]) { g.box(x, Y0 + H + 0.25, -1.4, 0.8, 0.5, 0.6, C.CREAM); louver(g, x, Y0 + H + 0.3, -1.09, 0.6, 0.4); }
  g.cyl(-2.4, Y0 + H + 0.25, 1.4, 0.06, 3.2, C.STEEL_L, 8, 'y');
  for (let i = 1; i <= 3; i++) g.box(-2.4, Y0 + H + 0.25 + i * 0.9, 1.4, 0.5, 0.04, 0.04, C.STEEL_L);
  g.cyl(-2.4, Y0 + H + 2.2, 1.4, 0.18, 0.05, C.WHITE, 12, 'x');
  railing(g, x0 + 0.2, z1 - 0.1, x1 - 0.2, z1 - 0.1, Y0 + H + 0.25, C.HAZ);
  ladder(g, x1 + 0.12, -1.6, Y0, H + 0.25, Math.PI / 2);
  // опора большой антенны: решётчатая башня 4.6 м на своей плите (тарелка выше крыши)
  const ax = 2.05, az = 0.0, TH = 4.6;
  g.box(ax, Y0, az, 1.7, 0.25, 1.7, C.CONC);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) beamLeg(g, ax + sx * 0.62, Y0 + 0.25, az + sz * 0.62, ax + sx * 0.22, Y0 + TH, az + sz * 0.22);
  for (let k = 1; k <= 4; k++) {
    const y = Y0 + 0.25 + k * ((TH - 0.25) / 4.6), w = 1.24 - (k / 4.6) * 0.8;
    for (const s2 of [-1, 1]) { g.box(ax, y, az + s2 * w / 2, w, 0.05, 0.05, C.STEEL_D); g.box(ax + s2 * w / 2, y, az, 0.05, 0.05, w, C.STEEL_D); }
  }
  g.box(ax, Y0 + TH, az, 0.6, 0.08, 0.6, C.STEEL_D);
  g.cyl(ax, Y0 + TH + 0.08, az, 0.3, 0.2, C.STEEL, 12, 'y');   // опорно-поворотное устройство
  ladder(g, ax + 0.4, az + 0.4, Y0 + 0.25, TH - 0.2, Math.PI / 4);
  // кабель-канал от антенны к зданию
  g.box((x1 + ax - 0.8) / 2, Y0 + 0.02, 0.9, ax - 0.8 - x1, 0.12, 0.2, C.DARK);
  // ректенна: маленькое поле приёма энергии с орбиты (стойки с решётками)
  for (let i = 0; i < 3; i++) { g.box(2.4, Y0, -1.9 + i * 0.5, 0.05, 0.5, 0.05, C.STEEL_D); g.box(2.4, Y0 + 0.5, -1.9 + i * 0.5, 0.9, 0.02, 0.4, C.STEEL_L, { rotZ: 0.5 }); }
});
/** Наклонная стойка решётчатой опоры. */
function beamLeg(g: G, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const n = 8;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.box(x0 + (x1 - x0) * t, y0 + (y1 - y0) * (i / n), z0 + (z1 - z0) * t, 0.09, (y1 - y0) / n + 0.01, 0.09, C.STEEL_D); }
}
/** Тарелка антенны: смотрит вверх под углом 40° и поворачивается по азимуту (видно, как она «ищет» спутник). */
const dish = mk((g: G) => {
  g.box(0, 0, 0, 0.36, 0.5, 0.36, C.STEEL_D);                        // поворотная колонна
  g.cyl(0, 0.45, 0, 0.1, 0.9, C.STEEL, 10, 'x');                       // ось угла места
  const k = 0.84;                                                      // наклон чаши: подъём y на каждый метр вперёд
  for (let i = 0; i < 7; i++) {                                        // чаша из колец (раскрыта к +z и вверх)
    const r = 0.2 + i * 0.2, z = 0.12 + i * i * 0.018;
    g.cyl(0, 0.45 + z * k + r * 0.0, z - 0.1, r, 0.05, i === 6 ? C.STEEL_L : C.WHITE, 24, 'z');
  }
  g.box(0, 0.45, -0.25, 0.5, 0.5, 0.25, C.STEEL_D);                    // противовес
  // облучатель на трёх штангах
  for (const [ox, oy] of [[0, 1.1], [-0.95, -0.55], [0.95, -0.55]] as const) g.box(ox * 0.5, 0.45 + 0.6 + oy * 0.5, 0.6, 0.03, 0.03, 0.9, C.STEEL_D, { rotX: -0.55 + oy * 0.2 });
  g.cyl(0, 1.35, 1.1, 0.08, 0.25, C.DARK, 8, 'z');
});

export const MCC: BDef = {
  id: 'mcc', name: 'Центр управления полётами', desc: 'ЦУП ведёт космическую программу: выберите миссию, подайте груз (ракеты, спутники, зонды, топливо) конвейером или вручную — и ЦУП сам запустит ракету со стартового стола рядом (до 90 клеток). Награды — в выход ЦУП, разовые бонусы — навсегда. 40 кВт.',
  cat: 'production', kind: 'mcc', size: [6, 5], height: 7.2, price: 260000, power: 'elec', kw: 40, outI: 1, hp: 900,
  craft: [['computer', 6], ['antenna', 4], ['steel_beam', 12], ['insulated_glass', 10], ['control_unit', 4]],
  model, spin: { geo: dish, at: [2.05, Y0 + 4.95, 0], axis: 'y', speed: 0.12 },
};

const REGOLITH: ItemDef = { id: 'lunar_regolith', name: 'Лунный реголит', desc: 'Серая пыль Луны: из неё плавят стекло, добывают кислород и гелий-3.', weight: 1, stack: 100, price: 140, icon: { kind: 'pile', c: [150, 150, 146], c2: [90, 90, 88] } };
const RCP: Recipe[] = [
  { id: 'launch_regolith', machine: 'launch_pad', inputs: [['rocket', 1], ['space_probe', 1], ['rocket_fuel', 12]], outputs: [['lunar_regolith', 40]], time: 60, note: 'Луноход-пробоотборник возвращает капсулу с реголитом' },
  { id: 'kiln_regolith_glass', machine: 'furnace', inputs: [['lunar_regolith', 3]], outputs: [['glass', 2]], time: 6, alt: true, note: 'Лунное стекло: реголит плавится без добавок' },
  { id: 'chem_regolith_o2', machine: 'chem', inputs: [['lunar_regolith', 2]], outputs: [['oxygen_tank', 3]], time: 8, alt: true, note: 'Кислород из оксидов реголита (электролиз расплава)' },
];
const RES: ResearchDef[] = [
  { era: 'space', id: 'mcc', name: 'Центр управления полётами', desc: 'Космическая программа: спутники, Луна, астероиды, Марс и орбитальная электростанция. Миссии открываются исследованиями вкладки «Дальний космос».', col: 5, row: 995, money: 900000, sci: { space: 120, modern: 150 }, req: ['launch'], buildings: ['mcc'], recipes: ['launch_regolith', 'kiln_regolith_glass', 'chem_regolith_o2'] },
];
const WIKI: WikiTopic[] = [{
  id: 'space_program', title: 'Космическая программа', ch: 'modern', x: 2420, y: 700, icon: ['bld', 'mcc'], lead: 'ЦУП, миссии и награды: от спутника связи до межзвёздного зонда.',
  html: (h) => `<p>${h.bldL('mcc')} (исследование «Центр управления полётами» после «Первого старта») ведёт миссии. Поставьте его не дальше 90 клеток от ${h.bldL('launch_pad')}, подключите ток, выберите миссию в его окне (F) и подавайте груз: ракеты, спутники, зонды, модули и ${h.itemL('rocket_fuel')}. Когда груз собран, ЦУП объявит обратный отсчёт и ракета стартует с ближайшего стола. После полёта награда появляется в выходе ЦУП.</p>
  <table class="wt">${MISSIONS.map((m) => `<tr><td><b>${m.name}</b><br><small>${m.desc}</small></td><td>${Object.entries(m.payload).map(([id, n]) => h.itemL(id, n)).join(' ')}</td><td>${Object.entries(m.reward).map(([id, n]) => h.itemL(id, n)).join(' ')}${m.once ? ' <small>+ бонус навсегда</small>' : ''}${m.beam ? ` <small>+${m.beam} кВт</small>` : ''}</td></tr>`).join('')}</table>
  <p>Разовые миссии дают постоянный бонус всему миру. «Снабжение лунной базы», «Танкер гелия-3» и «Захват астероида» можно повторять: ${h.itemL('he3')} идёт в термоядерные ячейки, ${h.itemL('asteroid_ore')} и ${h.itemL('platinum')} — в сверхпроводники для ядра ускорителя.</p>`,
  links: [['space_program', 'tech_tree', 'ветка «Дальний космос»']],
}];

export const PACK: ExtPack = { buildings: [MCC], items: [REGOLITH], recipes: RCP, research: RES, wiki: WIKI };
