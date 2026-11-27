// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Автозаправка» (0.21): автозаправка на трубопроводе с топливом и три машины с собственным баком —
// внедорожник «Титан», спорткар «Молния», гиперкар «Оверклок GT». Канистры в инвентаре им не нужны:
// заехал под навес — бак наполняется из сети (Transport.refuel), Shift — нитро.
import type { BDef } from '../../buildings';
import type { ResearchDef } from '../../research';
import type { ExtPack, WikiTopic } from '../types';
import { C, pad, hazard, handwheel } from '../../redo/kit';
import { mk, type G } from '../energy/kit';
import { superBody } from './cars';

const Y0 = 0.14, ASPH = 0x3a3634, CANOPY = 0xd8dde4, BRAND = 0xb8402c, SCREEN = 0x1d4a66;
/** Станция 6×6: две полосы по краям, островок с колонками посередине (x −1…1, z −2…3), навес на двух колоннах. */
const model = mk((g: G) => {
  pad(g, 5.96, 5.96, Y0, ASPH);
  // разметка: сплошные края, стрелки въезда, стоп-линии у колонок
  for (const s of [-1, 1]) {
    g.box(s * 2.86, Y0 + 0.02, 0, 0.08, 0.01, 5.8, C.WHITE);
    for (const z of [-2.2, 1.6]) { g.box(s * 2, Y0 + 0.02, z, 0.08, 0.01, 0.7, C.WHITE); g.box(s * 2 - 0.16, Y0 + 0.02, z + 0.3, 0.08, 0.01, 0.34, C.WHITE, { rotY: 0.7 }); g.box(s * 2 + 0.16, Y0 + 0.02, z + 0.3, 0.08, 0.01, 0.34, C.WHITE, { rotY: -0.7 }); }
    g.box(s * 2, Y0 + 0.02, 0.3, 1.6, 0.01, 0.12, C.YEL);
    // люки подземных резервуаров в полосах
    for (const z of [-1.2, 2.3]) { g.cyl(s * 2, Y0 + 0.02, z, 0.32, 0.02, C.STEEL_D, 14, 'y'); g.cyl(s * 2, Y0 + 0.035, z, 0.24, 0.01, C.STEEL, 14, 'y'); }
  }
  // островок: бордюр с жёлто-чёрными торцами
  g.box(0, Y0, 0.5, 1.8, 0.24, 4.9, C.CONC); g.box(0, Y0 + 0.24, 0.5, 1.7, 0.02, 4.8, C.CONC_D);
  hazard(g, 0, Y0 + 0.12, -1.96, 1.8, true, 0.12); hazard(g, 0, Y0 + 0.12, 2.96, 1.8, true, 0.12);
  const top = Y0 + 0.26;
  // две колонки, обе стороны — к полосам
  for (const z of [-0.4, 1.5]) {
    g.box(0, top, z, 0.92, 0.14, 0.62, C.STEEL_D);
    g.box(0, top + 0.14, z, 0.8, 1.5, 0.5, CANOPY);
    g.box(0, top + 1.64, z, 0.86, 0.34, 0.56, BRAND);
    g.box(0, top + 1.98, z, 0.8, 0.04, 0.5, C.STEEL_D);
    g.box(0, top + 1.7, z + 0.285, 0.7, 0.04, 0.01, C.NEON); g.box(0, top + 1.7, z - 0.285, 0.7, 0.04, 0.01, C.NEON);
    for (const s of [-1, 1]) {
      g.box(s * 0.405, top + 1.05, z, 0.01, 0.4, 0.4, SCREEN);                       // экран: литры и цена
      for (let i = 0; i < 3; i++) g.box(s * 0.41, top + 1.12 + i * 0.1, z, 0.006, 0.04, 0.3 - i * 0.06, C.NEON);
      g.box(s * 0.405, top + 0.7, z + 0.1, 0.01, 0.18, 0.14, C.DARK);                // картридер и кнопки
      for (let i = 0; i < 3; i++) g.box(s * 0.41, top + 0.74 + i * 0.045, z + 0.06, 0.006, 0.025, 0.025, C.STEEL_L);
      // пистолеты в держателях и шланги петлёй
      for (const [dz, col] of [[-0.16, C.YEL], [0.2, C.DARK]] as const) {
        g.box(s * 0.44, top + 0.45, z + dz, 0.08, 0.26, 0.1, C.STEEL_D);
        g.box(s * 0.5, top + 0.52, z + dz, 0.08, 0.2, 0.08, col, { rotZ: s * 0.25 });
        g.tube([s * 0.5, top + 0.55, z + dz], [s * 0.62, top + 0.2, z + dz], 0.025, C.RUBBER, 6);
        g.tube([s * 0.62, top + 0.2, z + dz], [s * 0.52, top - 0.05, z + dz * 0.6], 0.025, C.RUBBER, 6);
        g.tube([s * 0.52, top - 0.05, z + dz * 0.6], [s * 0.38, top + 1.55, z + dz * 0.5], 0.025, C.RUBBER, 6);
      }
    }
  }
  // огнетушитель, урна, стойка с водой для стёкол
  g.cyl(0.6, top, -1.6, 0.09, 0.5, C.RED, 10, 'y'); g.box(0.6, top + 0.5, -1.6, 0.05, 0.08, 0.12, C.DARK);
  g.cyl(-0.6, top, -1.6, 0.16, 0.6, C.STEEL_D, 10, 'y'); g.cyl(-0.6, top + 0.6, -1.6, 0.17, 0.03, C.DARK, 10, 'y');
  g.box(-0.6, top, 2.65, 0.3, 0.9, 0.2, C.BLUE);
  // приёмный узел трубопровода и дыхательные клапаны резервуаров (конец островка)
  g.box(0.5, top, -1.85, 0.4, 0.5, 0.18, C.STEEL); handwheel(g, 0.5, top + 0.62, -1.85, 0.11, C.RED, 'z');
  for (const x of [-0.25, -0.05]) { g.cyl(x, top, -1.85, 0.04, 3.6, C.STEEL_L, 8, 'y'); g.cone(x, top + 3.6, -1.85, 0.08, 0.1, C.STEEL_D, 8); }
  g.box(0.5, Y0 + 0.02, -2.5, 0.12, 0.05, 1.0, C.STEEL_D);                         // труба от края площадки к узлу
  // колонны навеса
  for (const z of [-1.4, 2.4]) {
    g.box(0, top, z, 0.46, 0.5, 0.46, C.CONC);
    g.box(0, top + 0.5, z, 0.4, 3.6, 0.4, CANOPY);
    g.box(0, top + 0.5, z, 0.42, 0.2, 0.42, BRAND);
    g.box(0, top + 3.0, z, 0.43, 0.08, 0.43, C.NEON);
  }
  // навес: плита, фриз в фирменных цветах, светильники снизу, неоновая кромка
  const cy = 4.32, cz = 0.4;
  g.box(0, cy, cz, 6.1, 0.12, 5.9, C.STEEL_D);
  g.box(0, cy + 0.12, cz, 6.2, 0.5, 6.0, CANOPY);
  for (const s of [-1, 1]) {
    g.box(0, cy + 0.3, cz + s * 3.005, 6.22, 0.16, 0.02, BRAND); g.box(s * 3.105, cy + 0.3, cz, 0.02, 0.16, 6.02, BRAND);
    g.box(0, cy + 0.13, cz + s * 3.005, 6.22, 0.03, 0.02, C.NEON); g.box(s * 3.105, cy + 0.13, cz, 0.02, 0.03, 6.02, C.NEON);
  }
  for (const x of [-2, 2]) for (const z of [-1.6, 0.4, 2.4]) g.box(x, cy - 0.02, z, 1.0, 0.03, 0.7, C.LAMP);
  // вывеска-молния на фризе спереди и сзади + табло цен
  for (const s of [-1, 1]) {
    const z = cz + s * 3.02;
    g.box(-1.6, cy + 0.14, z, 1.0, 0.46, 0.03, BRAND);
    g.box(-1.72, cy + 0.2, z + s * 0.02, 0.08, 0.24, 0.01, C.WHITE, { rotZ: -0.5 }); g.box(-1.52, cy + 0.3, z + s * 0.02, 0.08, 0.24, 0.01, C.WHITE, { rotZ: -0.5 });
    g.box(-1.62, cy + 0.33, z + s * 0.02, 0.24, 0.05, 0.01, C.WHITE);
    g.box(1.4, cy + 0.16, z, 1.6, 0.4, 0.03, C.DARK);
    for (let i = 0; i < 3; i++) g.box(1.4, cy + 0.22 + i * 0.11, z + s * 0.02, 1.4, 0.05, 0.01, i === 1 ? C.WARN : C.NEON);
  }
  // кровля: парапет и вентиляторы
  g.box(0, cy + 0.62, cz, 5.9, 0.04, 5.7, C.STEEL_L);
  for (const x of [-1.6, 1.6]) { g.cyl(x, cy + 0.66, cz, 0.3, 0.2, C.STEEL_D, 12, 'y'); g.cyl(x, cy + 0.86, cz, 0.32, 0.03, C.STEEL, 12, 'y'); }
});

const WALK = ['......', '..##..', '..##..', '..##..', '..##..', '..##..'];
const STATION: BDef = {
  id: 'fuel_station', name: 'Автозаправка',
  desc: 'Подключите трубу с топливом (дизель с НПЗ) к любому краю площадки — станция хранит 3000 л. Заедьте под навес на машине с баком («Титан», «Молния», «Оверклок GT») и остановитесь: бак наполняется сам, 24 л/с. Канистры не нужны.',
  cat: 'transport', kind: 'tank', size: [6, 6], height: 4.95, price: 18000, tankCap: 3000, hp: 600,
  craft: [['steel_ingot', 20], ['iron_plate', 30], ['glass', 12], ['circuit', 6], ['plastic', 10]],
  walk: WALK, driveIn: true, fuelStation: true, model,
};
const car = (id: 'car_suv' | 'car_sport' | 'car_hyper', kind: 'suv' | 'sport' | 'hyper', name: string, desc: string, size: [number, number], height: number, price: number, craft: BDef['craft']): BDef =>
  ({ id, name, desc, cat: 'transport', kind: 'vehicle', vehicle: id, size, height, price, craft, model: () => superBody(kind) });
const CARS: BDef[] = [
  car('car_suv', 'suv', 'Внедорожник «Титан»', 'Полноприводный внедорожник с баком на 140 л: ~120 км/ч, нитро до 150 км/ч (Shift). Берёт крутые склоны и броды глубже джипа. С завода в баке 25 л — хватит доехать до автозаправки; из инвентаря ничего не берёт.', [2, 5], 2.6, 24000,
    [['engine', 2], ['chassis', 2], ['rubber', 16], ['steel_ingot', 14], ['glass', 8]]),
  car('car_sport', 'sport', 'Спорткар «Молния»', 'Открытый родстер с баком на 90 л: ~165 км/ч, нитро до 215 км/ч (Shift). Низкий и цепкий; на бездорожье лучше «Титан». Заправка — на автозаправке.', [2, 5], 1.3, 60000,
    [['engine', 3], ['carbon_fiber', 12], ['rubber', 12], ['processor', 2], ['glass', 6]]),
  car('car_hyper', 'hyper', 'Гиперкар «Оверклок GT»', 'Вершина автопрома: бак на 120 л, ~225 км/ч, нитро до 310 км/ч (Shift). Карбон, неоновая подсветка, антикрыло на «лебединых шеях». Заправка — на автозаправке.', [2, 5], 1.4, 180000,
    [['engine', 4], ['carbon_fiber', 24], ['superconductor', 4], ['processor', 6], ['battery_cell', 8]]),
];

const RES: ResearchDef[] = [
  { era: 'chem', id: 'fuel_station', name: 'Автозаправка', desc: 'Станция на трубопроводе с топливом: машины с баком заправляются под навесом, без канистр.', col: 5, row: 400, money: 15000, sci: { chem: 40 }, req: ['jeep', 'refining'], buildings: ['fuel_station'] },
  { era: 'chem', id: 'car_suv', name: 'Внедорожник «Титан»', desc: 'Бак 140 л, ~120 км/ч, нитро, крутые склоны и глубокие броды.', col: 6, row: 400, money: 22000, sci: { chem: 60 }, req: ['fuel_station', 'trucks'], buildings: ['car_suv'] },
  { era: 'heavy', id: 'car_sport', name: 'Спорткар «Молния»', desc: 'Родстер: бак 90 л, ~165 км/ч, нитро до 215 км/ч.', col: 6, row: 400, money: 70000, sci: { chem: 60, heavy: 40 }, req: ['car_suv', 'pl_engines'], buildings: ['car_sport'] },
  { era: 'modern', id: 'car_hyper', name: 'Гиперкар «Оверклок GT»', desc: 'Карбон и сверхпроводники: ~225 км/ч, нитро до 310 км/ч.', col: 3, row: 400, money: 250000, sci: { modern: 120, heavy: 80 }, req: ['car_sport', 'superconductors'], buildings: ['car_hyper'] },
];

const WIKI: WikiTopic[] = [{
  id: 'fuel_station', title: 'Автозаправка и машины с баком', ch: 'move', x: 2300, y: 230, icon: ['bld', 'fuel_station'],
  lead: 'Труба с топливом → автозаправка → полный бак. Канистры больше не нужны.',
  html: (h) => `<p>${h.bldL('fuel_station')} — площадка 6×6 с навесом и двумя колонками. Подведите к любому её краю ${h.bldL('fpipe')} с топливом (его даёт ${h.bldL('refinery')} из нефти) — станция становится частью сети и хранит 3000 л. Полосы слева и справа от островка проезжие: заедьте под навес, остановитесь — бак наполняется сам, 24 литра в секунду. <b>Первая заправка:</b> новая машина приходит с завода с 25 л в баке — этого хватит доехать до станции. А можно поставить машину сразу на полосу под навесом (в режиме стройки) — тогда она заправится, не сдвинувшись с места. На подсказке за рулём видно, сколько льётся и почему не льётся (пустая сеть, в трубе не топливо, машина ещё катится).</p>
  <table class="wt"><tr><th>Машина</th><th>Бак</th><th>Скорость</th><th>Нитро</th><th>Особенность</th></tr>
  <tr><td>${h.bldL('car_suv')}</td><td>140 л</td><td>~120 км/ч</td><td>150 км/ч</td><td>склоны до 3.4 м, броды до 1.7 м</td></tr>
  <tr><td>${h.bldL('car_sport')}</td><td>90 л</td><td>~165 км/ч</td><td>215 км/ч</td><td>низкий, цепкий родстер</td></tr>
  <tr><td>${h.bldL('car_hyper')}</td><td>120 л</td><td>~225 км/ч</td><td>310 км/ч</td><td>карбон, неон, антикрыло</td></tr></table>
  <p><b>Нитро</b> — Shift при нажатом газе: скорость и разгон выше, расход втрое. Баки всех ваших машин видно в инвентаре (вкладка «Баки машин») и на подсказке за рулём. Старые ${h.bldL('jeep')} и ${h.bldL('steamcar')} по-прежнему едят канистры и уголь из инвентаря.</p>`,
  links: [['transport', 'fuel_station', 'машины с баком']],
}];

export const PACK: ExtPack = { buildings: [STATION, ...CARS], research: RES, wiki: WIKI };
