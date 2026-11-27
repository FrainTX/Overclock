// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Технологии» (0.20): семь новых вкладок исследований на реальных технологиях и вкладка «Финал».
// Каждая ветка идёт через все эпохи: первые ступени дешёвые и доступны с начала игры, последние — после выхода
// в космос. Ключевые исследования вкладки «Финал» открывают стадии ускорителя «Оверклок» (см. data/mega.ts),
// а ветки «Материалы», «Логистика», «Энергосистема», «Автоматизация», «Экология» и «Дальний космос» ведут к ним.
import type { ResearchDef, Sci, Bonus, Era } from '../../research';
import type { ExtPack, WikiTopic } from '../types';
import { MAT, GRID, LOGI, AUTO, ECO, SCI, DEEP, type Line, type FxKey } from './lines';

/** Вкладки пакета (в порядке показа после шести эпох). */
export const TECH_TABS: [Era, string][] = [
  ['mat', 'Материалы'], ['grid', 'Энергосистема'], ['logi', 'Логистика'], ['auto', 'Автоматизация и ИИ'],
  ['eco', 'Экология и жизнь'], ['sci', 'Фундаментальная наука'], ['deep', 'Дальний космос'], ['final', 'Финал: «Оверклок»'],
];

// цена ступени: t — доля пути внутри ступени (0..1)
const COST: ((t: number) => { money: number; sci: Partial<Record<Sci, number>> })[] = [
  (t) => ({ money: Math.round((120 + t * 380) / 10) * 10, sci: { basic: 3 + Math.round(t * 9) } }),
  (t) => ({ money: Math.round((700 + t * 1800) / 50) * 50, sci: { basic: 12 + Math.round(t * 18), mech: 4 + Math.round(t * 14) } }),
  (t) => ({ money: Math.round((2500 + t * 9000) / 100) * 100, sci: { elec: 8 + Math.round(t * 40), mech: 8 + Math.round(t * 16) } }),
  (t) => ({ money: Math.round((8000 + t * 20000) / 100) * 100, sci: { chem: 12 + Math.round(t * 45), elec: 15 + Math.round(t * 25) } }),
  (t) => ({ money: Math.round((35000 + t * 150000) / 1000) * 1000, sci: { heavy: 18 + Math.round(t * 110), chem: 40 + Math.round(t * 120) } }),
  (t) => ({ money: Math.round((60000 + t * 200000) / 1000) * 1000, sci: { modern: 28 + Math.round(t * 120), heavy: 20 + Math.round(t * 40) } }),
  (t) => ({ money: Math.round((350000 + t * 1500000) / 10000) * 10000, sci: { space: 70 + Math.round(t * 260), modern: 90 + Math.round(t * 180) } }),
  (t) => ({ money: Math.round((2000000 + t * 5000000) / 50000) * 50000, sci: { space: 380 + Math.round(t * 520), modern: 260 + Math.round(t * 260) } }),
];
/** «Ворота» ступени: исследование эпохи, без которого ступень закрыта. */
const GATE = ['', 'gears', 'electricity', 'chemistry', 'pl_coke', 'microchips', 'space_age', 'launch'];
/** Сила эффекта за шаг (растёт со ступенью: ×(1 + 0.2·ступень)). */
const FX: Record<FxKey, number> = {
  machineSpeed: 0.004, labSpeed: 0.008, priceMul: 0.0015, powerEff: 0.0015, fuelEff: 0.0015, cleanEff: 0.005,
  genBoost: 0.005, megaCut: 0.005, wearCut: 0.006, speed: 0.005, hunger: 0.006, wage: 0.004, tool: 0.03, slots: 1,
};
const FX_NAME: Record<FxKey, string> = {
  machineSpeed: 'Скорость машин', labSpeed: 'Скорость лабораторий', priceMul: 'Цена сбыта', powerEff: 'Расход тока', fuelEff: 'Расход топлива',
  cleanEff: 'Выбросы', genBoost: 'Выработка генераторов', megaCut: 'Материалы мегапроекта', wearCut: 'Износ машин', speed: 'Скорость инженера',
  hunger: 'Голод', wage: 'Зарплата рабочих', tool: 'Сила инструмента', slots: 'Слоты инвентаря',
};
const MINUS: FxKey[] = ['powerEff', 'fuelEff', 'cleanEff', 'megaCut', 'wearCut', 'hunger', 'wage'];
const pctTxt = (v: number) => (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%';

function build(pfx: string, era: Era, lines: Line[], seq = false): ResearchDef[] {
  const out: ResearchDef[] = [];
  let row0 = 0;
  for (const [key, , fx, steps] of lines) {
    // раскладка: колонка — ступень (или номер шага для «Дальнего космоса»), шаги одной ступени — друг под другом
    const used = new Map<number, number>();
    let rows = 1;
    steps.forEach(([tier, name, desc], i) => {
      const col = seq ? i : tier, k = used.get(col) ?? 0; used.set(col, k + 1); rows = Math.max(rows, k + 1);
      const sameTier = steps.filter((s) => s[0] === tier), t = sameTier.length > 1 ? sameTier.indexOf(steps[i]) / (sameTier.length - 1) : 0.5;
      const id = `${pfx}_${key}${i}`, prev = i > 0 ? `${pfx}_${key}${i - 1}` : null;
      const req: string[] = [];
      if (prev) req.push(prev);
      if (GATE[tier] && (i === 0 || steps[i - 1][0] !== tier)) req.push(GATE[tier]);
      const amt = fx === 'slots' ? 1 : +(FX[fx] * (1 + 0.2 * tier)).toFixed(4);
      const bonus: Bonus = { [fx]: amt } as Bonus;
      const eff = fx === 'slots' ? `${FX_NAME[fx]} +1.` : `${FX_NAME[fx]} ${MINUS.includes(fx) ? '−' : '+'}${pctTxt(amt)}.`;
      out.push({ era, id, name, desc: `${desc} ${eff}`, col, row: row0 + k, money: COST[tier](t).money, sci: COST[tier](t).sci, req, bonus });
    });
    row0 += rows;
  }
  return out;
}

const L = (pfx: string, lines: Line[], i: number, line: string) => { const n = lines.find((l) => l[0] === line)![3].length; return `${pfx}_${line}${Math.min(i, n - 1)}`; };
// ───────── вкладка «Финал»: пять ключей к стадиям ускорителя ─────────
const F = (id: string, name: string, desc: string, col: number, row: number, money: number, sci: Partial<Record<Sci, number>>, req: string[], bonus?: Bonus): ResearchDef => ({ era: 'final', id, name, desc, col, row, money, sci, req, bonus });
const FINAL: ResearchDef[] = [
  F('f_vision', 'Проект «Оверклок»: эскиз', 'Кольцо сверхпроводящих магнитов разгонит частицы почти до скорости света. Сначала — расчёты и площадка. Без пяти ключевых исследований этой вкладки стадии ускорителя не начнутся.', 0, 0, 150000, { modern: 60, heavy: 40 }, ['megaproject']),
  F('f_geo', 'Инженерные изыскания площадки', 'Сейсмика и бурение: кольцо должно стоять на скале, а не на плывуне.', 1, 0, 180000, { modern: 70, heavy: 60 }, ['f_vision', L('sci', SCI, 1, 'ge')]),
  F('f_vibro', 'Виброизоляция фундамента', 'Пучок толщиной в волос не простит дрожи от проезжающего поезда.', 1, 1, 180000, { modern: 70, heavy: 60 }, ['f_vision', L('mat', MAT, 5, 'bm')]),
  F('f_s1', 'КЛЮЧ 1 · Опорное кольцо', 'Открывает 1-ю стадию ускорителя «Фундамент». Бетонное кольцо с закладными для магнитов.', 2, 0, 300000, { modern: 120, heavy: 120 }, ['f_geo', 'f_vibro', L('mat', MAT, 11, 'st')], { megaCut: 0.02 }),
  F('f_survey', 'Прецизионная геодезия', 'Кольцо длиной в километры выставляют с точностью до долей миллиметра.', 3, 0, 600000, { modern: 160, space: 40 }, ['f_s1', L('sci', SCI, 2, 'me')]),
  F('f_vacuum', 'Вакуумная камера', 'Сварная труба, в которой давление ниже, чем на Луне.', 3, 1, 600000, { modern: 160, space: 40 }, ['f_s1', L('mat', MAT, 4, 'wd')]),
  F('f_s2', 'КЛЮЧ 2 · Кольцевой тоннель', 'Открывает 2-ю стадию «Каркас». Тоннель, рельсы монтажа и краны для магнитов.', 4, 0, 900000, { modern: 220, space: 80 }, ['f_survey', 'f_vacuum', L('logi', LOGI, 4, 'cr')], { megaCut: 0.02 }),
  F('f_cryo', 'Криогеника жидкого гелия', 'Магниты работают при −271 °C: нужен завод холода.', 5, 0, 1500000, { space: 160, modern: 200 }, ['f_s2', L('grid', GRID, 1, 'fu')]),
  F('f_dipole', 'Дипольные магниты', 'Обмотка из ниобий-титана держит пучок на кольце.', 5, 1, 1500000, { space: 160, modern: 200 }, ['f_s2', L('deep', DEEP, 1, 'pa')]),
  F('f_s3', 'КЛЮЧ 3 · Энергосистема кольца', 'Открывает 3-ю стадию «Энергосистема». Сверхпроводящие шины, накопители и подстанция.', 6, 0, 2500000, { space: 260, modern: 260 }, ['f_cryo', 'f_dipole', L('grid', GRID, 10, 'nt')], { megaCut: 0.02 }),
  F('f_timing', 'Система синхронизации', 'Все магниты кольца срабатывают с точностью до наносекунды.', 7, 0, 3200000, { space: 320, modern: 300 }, ['f_s3', L('auto', AUTO, 7, 'cl')]),
  F('f_trigger', 'Быстрые триггеры', 'Нейросеть за микросекунду решает, какое столкновение записать.', 7, 1, 3200000, { space: 320, modern: 300 }, ['f_s3', L('auto', AUTO, 3, 'ia')]),
  F('f_s4', 'КЛЮЧ 4 · Управление пучком', 'Открывает 4-ю стадию «Электроника». Процессоры и роботы наводят пучок.', 8, 0, 4500000, { space: 420, modern: 360 }, ['f_timing', 'f_trigger', L('auto', AUTO, 8, 'cp')], { megaCut: 0.02 }),
  F('f_source', 'Источник частиц', 'Ионный источник и линейный ускоритель-инжектор.', 0, 3, 6000000, { space: 520, modern: 400 }, ['f_s4', L('deep', DEEP, 3, 'pa')]),
  F('f_rf', 'Ускоряющие резонаторы', 'Сверхпроводящие резонаторы прибавляют пучку энергию на каждом обороте.', 0, 4, 6000000, { space: 520, modern: 400 }, ['f_s4', L('grid', GRID, 8, 'fu')]),
  F('f_clean', 'Чистый запуск', 'Ускоритель не должен отравить мир, который он изучает.', 0, 5, 4000000, { space: 300, modern: 300 }, ['f_s4', L('eco', ECO, 6, 'ar')]),
  F('f_s5', 'КЛЮЧ 5 · Запуск', 'Открывает 5-ю стадию «Ядро» и запуск «Оверклока». Финал игры.', 1, 3, 9000000, { space: 800, modern: 500, heavy: 300 }, ['f_source', 'f_rf', 'f_clean', L('deep', DEEP, 5, 'pa')], { megaCut: 0.02 }),
  // после финала: «Наследие» — вечные улучшения для свободной игры
  F('f_leg1', 'Наследие: открытая энергия', 'Физика Оверклока даёт новые способы получать ток.', 2, 3, 5000000, { space: 600 }, ['f_s5'], { genBoost: 0.1 }),
  F('f_leg2', 'Наследие: вечные машины', 'Материалы из ускорителя почти не изнашиваются.', 2, 4, 5000000, { space: 600 }, ['f_s5'], { wearCut: 0.1 }),
  F('f_leg3', 'Наследие: экономика изобилия', 'Слава «Оверклока» открывает любой рынок.', 2, 5, 5000000, { space: 600 }, ['f_s5'], { priceMul: 0.1 }),
  F('f_leg4', 'Наследие: звёзды ближе', 'Данные ускорителя ускоряют любую науку.', 3, 3, 8000000, { space: 900 }, ['f_leg1', 'f_leg2', 'f_leg3'], { labSpeed: 0.5 }),
  F('f_leg5', 'Наследие: новый разгон', 'Каждая машина работает на пределе возможного.', 3, 4, 8000000, { space: 900 }, ['f_leg1', 'f_leg2', 'f_leg3'], { machineSpeed: 0.1 }),
];
// промежуточные шаги финала: небольшой постоянный эффект
const FIN_FX: Record<string, Bonus> = {
  f_vision: { labSpeed: 0.05 }, f_geo: { wearCut: 0.01 }, f_vibro: { wearCut: 0.01 }, f_survey: { machineSpeed: 0.01 }, f_vacuum: { megaCut: 0.005 },
  f_cryo: { genBoost: 0.01 }, f_dipole: { megaCut: 0.005 }, f_timing: { machineSpeed: 0.01 }, f_trigger: { labSpeed: 0.05 }, f_source: { megaCut: 0.005 },
  f_rf: { genBoost: 0.01 }, f_clean: { cleanEff: 0.05 },
};
for (const r of FINAL) if (!r.bonus && FIN_FX[r.id]) r.bonus = FIN_FX[r.id];
/** Ключевое исследование для каждой стадии ускорителя (индекс — номер стадии). */
export const MEGA_KEYS = ['f_s1', 'f_s2', 'f_s3', 'f_s4', 'f_s5'];

export const TECH_RESEARCH: ResearchDef[] = [
  ...build('mat', 'mat', MAT), ...build('grid', 'grid', GRID), ...build('logi', 'logi', LOGI), ...build('auto', 'auto', AUTO),
  ...build('eco', 'eco', ECO), ...build('sci', 'sci', SCI), ...build('deep', 'deep', DEEP, true), ...FINAL,
];

const WIKI: WikiTopic[] = [{
  id: 'tech_tree', title: 'Ветки технологий и финал', ch: 'modern', x: 2260, y: 520, icon: ['svg', 'cup'], lead: 'Около тысячи исследований на реальных технологиях — и все ведут к «Оверклоку».',
  html: () => `<p>Кроме шести эпох, в окне исследований (N) есть вкладки-ветки: <b>Материалы</b>, <b>Энергосистема</b>, <b>Логистика</b>, <b>Автоматизация и ИИ</b>, <b>Экология и жизнь</b>, <b>Фундаментальная наука</b> и <b>Дальний космос</b>. Каждая ветка — линии настоящих технологий от паровой эпохи до космоса: тигельная сталь → кислородный конвертер → высокоэнтропийные сплавы; водяное колесо → турбина Каплана → орбитальная солнечная станция.</p>
  <p>Колонки — эпохи: первые шаги стоят копейки и доступны с самого начала, следующие открываются вместе с эпохой («ворота»: Зубчатые передачи, Электричество, Химия, Комбинаты, Микросхемы, Космическая эра, Первый старт). Каждый шаг даёт небольшой постоянный эффект — он написан в конце описания.</p>
  <p>Новые эффекты: <b>выработка генераторов</b> (до +60%), <b>износ машин</b> (до −60%) и <b>материалы мегапроекта</b> (до −45%). Экономия тока, топлива и выбросов теперь не может уйти в ноль: у неё есть предел.</p>
  <p><b>Финал.</b> На вкладке «Финал: „Оверклок“» пять ключевых исследований — по одному на каждую стадию ускорителя. Пока ключ не изучен, стадия не принимает материалы. Ключи требуют вершин веток: бетон и сталь для фундамента, краны для тоннеля, термояд и сверхпроводящие кабели для энергосистемы, ИИ и вычисления для управления пучком, ловушку антивещества и чистый воздух для запуска. После победы открывается «Наследие» — вечные улучшения для свободной игры.</p>`,
  links: [['tech_tree', 'research', 'окно исследований'], ['tech_tree', 'mega', 'стадии ускорителя']],
}];

export const PACK: ExtPack = { research: TECH_RESEARCH, wiki: WIKI };
