// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сверхкритический угольный энергоблок (СКД): 1500 кВт, КПД 45%. Огромная станция 32×24 клетки, в которую
// заходят через ворота машинного зала. Управление — только с пульта в операторской (антресоль, 4 м):
// рычаги насосов, растопки, питателей угля и стопорного клапана; кнопки синхронизации, мощности и аварийного
// останова; стрелочные приборы и мнемосхемы. Пуск как на настоящем блоке: вода → растопка мазутом → уголь →
// давление → разгон турбины до 3000 об/мин → синхронизация по синхроскопу → набор нагрузки.
//
// План (i — по x слева направо, j — по z от задней стены к воротам; клетка (i, j) = x ∈ [i-16, i-15], z ∈ [j-12, j-11]):
//   задняя часть: топливоподача и дутьевые вентиляторы (запад), котельная башня, электрофильтр, градирня (восток)
//   середина: бункерная этажерка с мельницами (коридор вдоль мельниц), дымососы, дымовая труба
//   передняя часть: машинный зал с турбоагрегатом, операторская на антресоли, трансформатор и портал ЛЭП
import type { BDef } from '../../buildings';
import type { PlantBld, PlantIO, PlantSpec, DynPart, Control, V3, ConsoleSpec } from '../../plant';
import { approach, clamp } from '../../plant';
import { C, pad, ladder, catwalk, pipe, elbow, handwheel, motor, louver, column, plate, beacon } from '../../redo/kit';
import { E, mk, frame, wall, roof, trusses, stairs, coolingTower, chimney, transformer, gantry, pumpSet, dial, leverBase,
  leverGeo, buttonGeo, needleGeo, lampGeo, shaftCoupling, railing, hazard, beam, bolts, type G } from './kit';

const Y0 = 0.15;               // верх плиты
const FL = Y0 + 4.0;           // пол операторской
const SH = Y0 + 2.4 + 1.25;    // ось валопровода (стол турбины 2.4 м + 1.25)
const TAU = Math.PI * 2;

// ───────────── проходимость: см. схему в начале файла ─────────────
const WALK = (() => {
  const rows: string[] = [];
  for (let j = 0; j < 24; j++) {
    let r = '';
    for (let i = 0; i < 32; i++) {
      let ch = '#';
      if (j === 13 && i >= 6 && i <= 23) ch = '.';                                  // коридор вдоль мельниц
      else if (j === 14 && (i === 9 || i === 20)) ch = '.';                          // двери из зала в этажерку
      else if (j >= 15 && j <= 22 && i >= 6 && i <= 23) {
        ch = '.';
        if (j >= 16 && j <= 18 && i >= 7 && i <= 22) ch = '#';                       // стол турбоагрегата
        if (j === 15 && [11, 12, 13, 15, 16, 17, 22, 23].includes(i)) ch = '#';       // питательные насосы, циркводоводы
        if (j === 16 && i === 23) ch = '#';
        if (j >= 20 && i <= 12) ch = j === 20 ? (i <= 11 ? 'D' : '#') : i <= 11 ? 'A' : j === 22 ? 'A' : '#';   // операторская
        if (j === 22 && i >= 13 && i <= 20) ch = 'A7654321'[i - 13];                // лестница на антресоль
      } else if (j === 23 && i >= 21 && i <= 23) ch = '.';                           // ворота
      r += ch;
    }
    rows.push(r);
  }
  return rows;
})();
const WALK_Y: Record<string, number> = { A: 4.0, D: 4.85, '7': 3.5, '6': 3.0, '5': 2.5, '4': 2.0, '3': 1.5, '2': 1.0, '1': 0.5 };

// ───────────── состояние и логика ─────────────
interface St { sh: number; _pb: string; _pt: number; fw: number; ign: number; feed: number; msv: number; brk: number; set: number; T: number; P: number; rpm: number; ph: number; dry: number; water: number; trend: number[]; trT: number; alarm: string; hph: number; agc: number; agT: number; foul: number; sb: number }
const st = (b: PlantBld): St => {
  const c = b.cfg;
  if (c.hph === undefined) Object.assign(c, { hph: 0, agc: 0, agT: 0, foul: 0, sb: 0 });
  if (c.T === undefined) Object.assign(c, { sh: 0, _pb: '', _pt: 0, fw: 0, ign: 0, feed: 0, msv: 0, brk: 0, set: 2, T: 0, P: 0, rpm: 0, ph: 0, dry: 0, water: 1, trend: [], trT: 0, alarm: '' });
  return c as St;
};
const KW = 1500, BURN = 6.0, AUX = 60;
const setK = (c: St) => c.set / 4;
const pct = (v: number) => `${Math.round(v * 100)}%`;
/** Давление (доля от 25 МПа), температура (доля от 600 °C) → подписи. */
const mpa = (P: number) => (P * 25).toFixed(1) + ' МПа';
const degC = (T: number) => Math.round(20 + T * 560) + ' °C';
/** доступная мощность: давление, вода градирни, занос поверхностей нагрева золой, сажеобдувка */
const capOf = (c: St) => clamp((c.P - 0.35) / 0.6, 0, 1) * c.water * (1 - c.foul) * (c.sb > 0 ? 0.94 : 1);
/** ПВД в работе: питательная вода греется отборным паром — угля на 9% меньше */
const hphOn = (c: St) => !!c.hph && !!c.brk && c.P > 0.5;

function tick(b: PlantBld, dt: number, io: PlantIO) {
  const c = st(b);
  // вода на подпитку градирни (труба сзади): без неё — половина мощности (конденсатор хуже охлаждается)
  if (c.feed || c.ign) { const need = 10 * dt, got = io.pull('water', need); c.water = approach(c.water, got >= need * 0.9 ? 1 : 0.5, 0.2, dt); }
  const fuelOk = b.fuel > 0 || io.takeFuel();
  const mazut = c.ign && c.fw && fuelOk, coal = c.feed && c.fw && fuelOk && c.T > 0.25;
  const tT = coal ? 0.35 + 0.65 * setK(c) : mazut ? 0.35 : 0;
  c.T = approach(c.T, tT, tT > c.T ? 0.022 : 0.03, dt);
  // расход топлива — по жару топки и нагрузке сети
  if (c.T > 0.02 && fuelOk) { b.fuel -= dt * BURN * c.T * io.fuelMul * (c.brk ? 0.35 + 0.65 * io.load : 0.35) * (hphOn(c) ? 0.91 : 1); while (b.fuel <= 0 && io.takeFuel()) { /* питатель подаёт уголь */ } if (b.fuel < 0) b.fuel = 0; }
  // без питательной воды при огне — пережог экранных труб
  if (!c.fw && c.T > 0.15) { c.dry += dt; c.alarm = 'НЕТ ПИТАТЕЛЬНОЙ ВОДЫ'; if (c.dry > 7) { trip(c, 'Пережог экранных труб: топка горела без питательной воды. Блок остановлен, котёл повреждён'); b.hp = Math.max(1, b.hp * 0.8); io.fx('alarm', -5, 10, -6); } }
  else c.dry = Math.max(0, c.dry - dt);
  c.P = approach(c.P, c.fw ? c.T : 0, 0.035, dt);
  // зола и шлак оседают на трубах котла при сжигании угля: до −18% мощности, пока не сделать сажеобдувку
  if (coal) c.foul = Math.min(0.18, c.foul + dt / 5000);
  if (c.sb > 0) { c.sb -= dt; c.foul = Math.max(0, c.foul - dt * 0.012); if (Math.random() < dt * 3) io.fx('steam', -2 + Math.random() * 8, Y0 + 6 + Math.random() * 8, -3.2); }
  // АРЧМ: автомат сам подбирает уставку под нехватку в сети (шаг раз в 4 с)
  if (c.agc && c.brk) {
    c.agT += dt;
    if (c.agT > 4) { c.agT = 0; const need = Math.max(0, io.demand - io.supply) + AUX, tgt = clamp(Math.ceil((need / KW) * 4 + 0.1), 1, 4); if (tgt !== c.set) c.set += Math.sign(tgt - c.set); }
  }
  // турбина: стопорный клапан открыт и пара достаточно — разгон до 3000 об/мин
  const rT = c.msv && c.P > 0.45 ? 3000 : 0;
  c.rpm = c.brk ? 3000 : approach(c.rpm, rT, rT > c.rpm ? 120 : 70, dt);
  if (c.brk && (c.P < 0.4 || !c.msv)) { c.brk = 0; c.alarm = 'ЗАЩИТА: ГЕНЕРАТОР ОТКЛЮЧЁН'; io.fx('alarm', -7, 5, 8.6); }
  // синхроскоп: стрелка вращается со скольжением частоты; ловим момент, когда она вверху
  c.sh = (c.sh + dt * (c.rpm / 3000) * 9) % TAU; c._pt = Math.max(0, c._pt - dt);
  c.ph = (((c.ph + dt * ((c.rpm - 3000) / 35 + 0.4)) % TAU) + TAU) % TAU;
  const cap = capOf(c);
  b.out = c.brk ? Math.max(0, KW * Math.min(setK(c), cap) - AUX) : 0;
  b.dem = !c.brk && (c.fw || c.T > 0.02) ? AUX : 0;
  b.working = c.T > 0.05 || c.rpm > 60;
  if (c.alarm && c.dry === 0 && c.brk) c.alarm = '';
  c.trT += dt; if (c.trT > 2) { c.trT = 0; c.trend.push(b.out * (io.want ? io.load : 0)); if (c.trend.length > 90) c.trend.shift(); }
  b.status = c.brk ? `В сети · ${Math.round(b.out * io.load)}/${Math.round(b.out)} кВт · уставка ${pct(setK(c))}` : c.rpm > 60 ? `Турбина ${Math.round(c.rpm)} об/мин · ${c.rpm >= 2950 ? 'готов к синхронизации' : 'разгон'}` : c.T > 0.05 ? `Котёл ${degC(c.T)}, ${mpa(c.P)} · растопка` : 'Остановлен · пуск с пульта в операторской';
}
function trip(c: St, why: string) { Object.assign(c, { ign: 0, feed: 0, msv: 0, brk: 0, alarm: why.toUpperCase().slice(0, 40), dry: 0 }); c.T = Math.min(c.T, 0.3); }

function act(b: PlantBld, id: string, io: PlantIO): string | null {
  const c = st(b);
  io.fx(id === 'estop' || id === 'sync' ? 'clunk' : 'click', -7, 5, 8.6);
  switch (id) {
    case 'fw': c.fw ^= 1; return c.fw ? 'Питательные насосы пущены: вода идёт через котёл' : c.T > 0.15 ? 'Питательные насосы остановлены при горящей топке — опасно! Погасите огонь' : 'Питательные насосы остановлены';
    case 'ign':
      if (!c.ign && !c.fw) return 'Сначала включите питательные насосы — без воды трубы котла прогорят';
      if (!c.ign && b.fuel <= 0 && !io.takeFuel()) return 'Нет угля в бункере: подайте уголь конвейером в приёмный бункер';
      c.ign ^= 1; return c.ign ? 'Растопочные мазутные горелки зажжены: котёл прогревается' : 'Растопка погашена';
    case 'feed':
      if (!c.feed && c.T < 0.25) return `Уголь не загорится в холодной топке: дождитесь прогрева растопкой (сейчас ${degC(c.T)}, нужно 160 °C)`;
      c.feed ^= 1; return c.feed ? 'Питатели угля пущены: мельницы мелют, пылеугольные горелки горят' : 'Питатели угля остановлены';
    case 'msv':
      if (!c.msv && c.P < 0.45) return `Давление пара мало: ${mpa(c.P)}, для пуска турбины нужно 11 МПа`;
      c.msv ^= 1; return c.msv ? 'Стопорные клапаны открыты: турбина разгоняется' : 'Стопорные клапаны закрыты';
    case 'sync':
      if (c.brk) { c.brk = 0; return 'Генератор отключён от сети'; }
      if (c.rpm < 2950) return `Турбина не набрала обороты: ${Math.round(c.rpm)} из 3000 об/мин`;
      if (Math.abs(((c.ph + Math.PI) % TAU) - Math.PI) < 0.3) { c.brk = 1; c.alarm = ''; return 'Синхронизация! Генератор включён в сеть'; }
      b.hp = Math.max(1, b.hp - 40); io.fx('spark', 4, SH, 5.5); io.fx('alarm', -7, 5, 8.6);
      return 'Несинхронное включение: удар по валу генератора! Жмите, когда стрелка синхроскопа вверху и горит зелёная лампа';
    case 'up': c.set = Math.min(4, c.set + 1); return `Уставка мощности ${pct(setK(c))} — ${Math.round(KW * setK(c))} кВт`;
    case 'dn': c.set = Math.max(1, c.set - 1); return `Уставка мощности ${pct(setK(c))} — ${Math.round(KW * setK(c))} кВт`;
    case 'hph':
      if (!c.hph && !c.fw) return 'ПВД без питательной воды не включают: сначала питательные насосы';
      c.hph ^= 1; return c.hph ? `ПВД включены: питательная вода греется паром отборов до 280 °C — угля на 9% меньше${c.brk ? '' : ' (после набора нагрузки)'}` : 'ПВД отключены по воде: котёл берёт холодную воду, расход угля вырос';
    case 'agc': c.agc ^= 1; c.agT = 0; return c.agc ? 'АРЧМ включена: уставка сама следит за нехваткой мощности в сети' : 'АРЧМ отключена: уставка — вручную кнопками';
    case 'soot':
      if (c.T < 0.3) return 'Сажеобдувку делают на горящем котле: паром сдувают золу с труб';
      if (c.sb > 0) return `Сажеобдувка уже идёт: ещё ${Math.ceil(c.sb)} с`;
      c.sb = 20; return `Сажеобдувка пущена (20 с): обдувочные аппараты сдувают золу паром. Занос сейчас ${Math.round(c.foul * 100 / 0.18)}% от предельного`;
    case 'estop': trip(c, 'Аварийный останов'); c.fw = 1; c.alarm = ''; return 'АВАРИЙНЫЙ ОСТАНОВ: топливо отсечено, стопорные клапаны закрыты, генератор отключён. Питательные насосы оставлены — котёл остывает';
  }
  return null;
}

function info(b: PlantBld): string[] {
  const c = st(b);
  return [
    `Котёл: ${degC(c.T)}, ${mpa(c.P)}${c.water < 0.9 ? ' · мало воды для градирни' : ''}`,
    `Турбина: ${Math.round(c.rpm)} об/мин · генератор ${c.brk ? 'в сети' : 'отключён'}`,
    `Уставка ${pct(setK(c))} · выдаёт ${Math.round(b.out)} кВт`,
    `Занос котла золой ${Math.round(c.foul * 100 / 0.18)}%${c.sb > 0 ? ' · идёт сажеобдувка' : c.foul > 0.09 ? ' — пора сделать сажеобдувку' : ''} · ПВД ${c.hph ? 'в работе' : 'отключены'} · АРЧМ ${c.agc ? 'вкл' : 'выкл'}`,
    `Насосы ${c.fw ? 'вкл' : 'выкл'} · растопка ${c.ign ? 'вкл' : 'выкл'} · уголь ${c.feed ? 'вкл' : 'выкл'} · клапан ${c.msv ? 'открыт' : 'закрыт'}`,
  ];
}

// ───────────── экраны операторской ─────────────
function mnemo(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number, t: number) {
  const c = st(b);
  g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#2a4a60'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
  const s = W / 256;
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('ЭНЕРГОБЛОК СКД · МНЕМОСХЕМА', 10 * s, 16 * s);
  const box = (x: number, y: number, w: number, h: number, on: boolean, label: string) => { g.fillStyle = on ? '#1f5a3a' : '#2a3340'; g.fillRect(x * s, y * s, w * s, h * s); g.strokeStyle = on ? '#7fff90' : '#56606c'; g.strokeRect(x * s, y * s, w * s, h * s); g.fillStyle = '#e8f0f4'; g.fillText(label, (x + 3) * s, (y + h / 2 + 4) * s); };
  const flow = (x0: number, y0: number, x1: number, y1: number, on: boolean, col: string) => { g.strokeStyle = on ? col : '#3a4450'; g.lineWidth = 3 * s; g.setLineDash(on ? [6 * s, 5 * s] : []); g.lineDashOffset = -t * 20 * s; g.beginPath(); g.moveTo(x0 * s, y0 * s); g.lineTo(x1 * s, y1 * s); g.stroke(); g.setLineDash([]); };
  box(12, 30, 52, 70, c.T > 0.05, 'КОТЁЛ'); box(96, 40, 60, 30, c.rpm > 60, 'ТУРБИНА'); box(180, 40, 60, 30, c.brk > 0, 'ГЕНЕР.');
  box(96, 92, 60, 22, c.fw > 0, 'ПИТ.НАСОС'); box(12, 108, 52, 14, c.feed > 0, 'МЕЛЬНИЦЫ');
  flow(64, 50, 96, 55, c.msv > 0 && c.P > 0.4, '#ff8a3a'); flow(156, 55, 180, 55, c.rpm > 60, '#5fd8ff'); flow(96, 103, 64, 90, c.fw > 0, '#5fa8ff'); flow(38, 108, 38, 100, c.feed > 0, '#c0a070');
  g.fillStyle = '#ffd27a'; g.font = `${10 * s}px monospace`;
  g.fillText(`T ${degC(c.T)}`, 14 * s, 44 * s); g.fillText(`P ${mpa(c.P)}`, 14 * s, 58 * s);
  g.fillText(`${Math.round(c.rpm)} об/мин`, 98 * s, 84 * s); g.fillText(`${Math.round(b.out)} кВт`, 182 * s, 84 * s);
  if (c.alarm && Math.floor(t * 2) % 2) { g.fillStyle = '#ff5050'; g.fillRect(8 * s, 126 * s, 240 * s, 16 * s); g.fillStyle = '#fff'; g.fillText('⚠ ' + c.alarm, 12 * s, 138 * s); }
}
function trend(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number) {
  const c = st(b);
  g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H);
  const s = W / 256;
  g.strokeStyle = '#1e3444'; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const y = 24 * s + ((H - 34 * s) * k) / 4; g.beginPath(); g.moveTo(10 * s, y); g.lineTo(W - 8 * s, y); g.stroke(); }
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('МОЩНОСТЬ, кВт · 3 мин', 10 * s, 16 * s);
  g.strokeStyle = '#7fff90'; g.lineWidth = 2.5 * s; g.beginPath();
  c.trend.forEach((v, i) => { const x = 10 * s + ((W - 18 * s) * i) / 89, y = H - 10 * s - ((H - 34 * s) * v) / KW; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  g.fillStyle = '#ffd27a'; g.textAlign = 'right'; g.fillText(`${Math.round(b.out)} / ${KW}`, W - 10 * s, 16 * s); g.textAlign = 'left';
}

// ───────────── модель ─────────────
/** Машинный зал: стены, ворота, окна, фермы, подкрановые пути, фонарь. */
function turbineHall(g: G) {
  const x0 = -10.5, x1 = 8.5, z0 = 2.5, z1 = 11.5, H = 12;
  g.box(-1, Y0, 7, 19, 0.04, 9, E.FLOOR);                                                 // пол зала (плитка)
  for (let x = -10; x <= 8; x += 1.5) g.box(x, Y0 + 0.04, 7, 0.02, 0.005, 9, C.CONC_D);
  wall(g, 'x', z1, x0, x1, Y0, H, 1, { win: [[5.2, 2.2], [8.6, 2.0]], doors: [[6.5, 3.0, 4.2]] });
  wall(g, 'z', x0, z0, z1, Y0, H, -1, { win: [[5.2, 2.2], [8.6, 2.0]] });
  wall(g, 'z', x1, z0, z1, Y0, H, 1, { win: [[8.6, 2.0]] });
  wall(g, 'x', z0, x0, x1, Y0, H, -1, { doors: [[-6.5, 1.0, 2.2], [4.5, 1.0, 2.2]], plinth: 0.6 });
  // каркас: колонны по периметру зала (видны изнутри и снаружи)
  for (let x = x0; x <= x1 + 0.01; x += 3.8) for (const z of [z0, z1]) g.box(x, Y0, z, 0.35, H, 0.35, C.STEEL_D);
  roof(g, x0, x1, z0, z1, Y0 + H, { lantern: true });
  trusses(g, x0, x1, z0, z1, Y0 + H, 3.8, 1.3);
  // подкрановые балки на консолях колонн
  for (const z of [z0 + 0.45, z1 - 0.45]) { g.box((x0 + x1) / 2, Y0 + 9.6, z, x1 - x0, 0.5, 0.35, C.STEEL_D); g.box((x0 + x1) / 2, Y0 + 10.1, z, x1 - x0, 0.08, 0.12, C.STEEL_L); for (let x = x0; x <= x1 + 0.01; x += 3.8) g.box(x, Y0 + 9.2, z, 0.3, 0.4, 0.6, C.STEEL_D); }
  // светильники под фермами
  for (let x = -8.6; x < 8; x += 3.8) for (const z of [4.6, 9.4]) { g.box(x, Y0 + 10.4, z, 0.06, 0.6, 0.06, C.STEEL_D); g.box(x, Y0 + 10.2, z, 0.9, 0.18, 0.4, C.STEEL_D); g.box(x, Y0 + 10.16, z, 0.8, 0.04, 0.32, C.LAMP); }
  // ворота: сворачиваемое полотно поднято (видна кассета), отбойники
  g.box(6.5, Y0 + 4.25, z1 + 0.3, 3.3, 0.5, 0.5, C.STEEL_D);
  for (const x of [4.9, 8.1]) { g.box(x, Y0, z1 + 0.35, 0.25, 0.9, 0.25, C.HAZ); }
  hazard(g, 6.5, Y0 + 0.01, z1 - 0.2, 3, true, 0.03);
}

/** Стол турбоагрегата и сам агрегат: ЦВД, ЦСД, два ЦНД, генератор, возбудитель, клапаны, ресиверы. */
function turbineSet(g: G) {
  const zc = 5.5, top = Y0 + 2.4;
  // бетонный стол на колоннах (рамный фундамент): плита и стойки, между стойками — тень проёмов
  g.box(-1, Y0, zc, 16.2, 0.5, 3.1, C.CONC_D);
  for (let x = -8.6; x <= 6.6; x += 2.2) for (const z of [zc - 1.25, zc + 1.25]) g.box(x, Y0 + 0.5, z, 0.6, 1.4, 0.6, C.CONC);
  g.box(-1, Y0 + 1.9, zc, 16.2, 0.5, 3.1, C.CONC);
  g.box(-1, Y0 + 0.5, zc, 15.4, 1.4, 2.0, C.SOOT);                                   // тёмная ниша (конденсатор под ЦНД)
  railing(g, -9.0, zc - 1.5, -7.4, zc - 1.5, top, C.HAZ); railing(g, 2.3, zc + 1.5, 7.0, zc + 1.5, top, C.HAZ);
  ladder(g, -9.3, zc, Y0, 2.4, Math.PI / 2);
  // ЦВД: бочка с горизонтальным разъёмом
  const barrel = (xa: number, xb: number, r: number, col: number) => {
    const xm = (xa + xb) / 2, L = xb - xa;
    g.box(xm, top, zc, L * 0.9, SH - top - r * 0.6, r * 1.5, C.STEEL_D);                // опорные лапы
    g.cyl(xm, SH, zc, r, L, col, 16, 'x');
    g.box(xm, SH - 0.04, zc, L + 0.06, 0.08, r * 2 + 0.12, C.STEEL_D);                  // фланец разъёма
    bolts(g, xa + 0.1, SH + 0.04, zc + r + 0.05, xb - 0.1, SH + 0.04, zc + r + 0.05, Math.max(3, Math.round(L / 0.25)), 'y');
    bolts(g, xa + 0.1, SH + 0.04, zc - r - 0.05, xb - 0.1, SH + 0.04, zc - r - 0.05, Math.max(3, Math.round(L / 0.25)), 'y');
    for (const x of [xa, xb]) g.cyl(x, SH, zc, r * 0.55, 0.3, C.STEEL, 12, 'x');          // концевые уплотнения
  };
  barrel(-8.8, -7.2, 0.8, E.TURB);
  barrel(-6.8, -4.8, 1.0, E.TURB);
  // ЦНД: коробчатый выхлопной патрубок с полукруглым кожухом сверху
  for (const [xa, xb] of [[-4.3, -1.5], [-1.0, 1.8]] as const) {
    const xm = (xa + xb) / 2, L = xb - xa;
    g.box(xm, top, zc, L, SH - top, 3.05, E.TURB_D);
    g.cyl(xm, SH, zc, 1.5, L, E.TURB, 16, 'x');
    g.box(xm, SH - 0.05, zc, L + 0.1, 0.1, 3.15, C.STEEL_D);
    for (const s of [-1, 1]) g.box(xm, top + 0.2, zc + s * 1.54, L - 0.3, 0.9, 0.06, E.TURB_D, { shade: 0.85 });
    g.cyl(xm, SH + 1.4, zc, 0.5, 0.5, E.TURB_D, 12, 'y');                                // патрубок ресивера
  }
  // ресиверы ЦСД → ЦНД (две трубы над агрегатом)
  for (const s of [-0.35, 0.35]) {
    pipe(g, [-5.8, SH + 1.0, zc + s], [-5.8, SH + 2.6, zc + s], 0.3, E.TURB, true);
    elbow(g, -5.8, SH + 2.6, zc + s, 0.3, E.TURB);
    pipe(g, [-5.8, SH + 2.6, zc + s], [0.4, SH + 2.6, zc + s], 0.3, E.TURB, true);
    elbow(g, 0.4, SH + 2.6, zc + s, 0.3, E.TURB);
    pipe(g, [0.4, SH + 1.9, zc + s], [0.4, SH + 2.6, zc + s], 0.3, E.TURB, false);
    pipe(g, [-2.9, SH + 1.9, zc + s], [-2.9, SH + 2.6, zc + s], 0.3, E.TURB, false);
  }
  // генератор: статор на лапах, торцевые щиты, газоохладители сверху
  g.box(4.1, top, zc, 3.4, SH - top - 0.7, 2.2, E.GEN);
  g.cyl(4.1, SH, zc, 1.25, 3.6, E.GEN, 18, 'x');
  for (const x of [2.3, 5.9]) g.cyl(x, SH, zc, 1.0, 0.2, C.STEEL_D, 16, 'x');
  for (const x of [3.2, 5.0]) { g.box(x, SH + 1.1, zc, 0.9, 0.6, 1.6, E.GEN, { shade: 0.9 }); louver(g, x, SH + 1.15, zc + 0.81, 0.8, 0.45); }
  plate(g, 4.1, SH - 0.3, zc + 1.27, 1.2, 0.3, C.WHITE);
  // возбудитель
  g.box(6.7, top, zc, 0.9, SH - top - 0.4, 1.2, C.STEEL_D); g.cyl(6.7, SH, zc, 0.55, 0.8, E.GEN, 14, 'x');
  // токопроводы от генератора вниз под стол и наружу к трансформатору (пофазные короба)
  for (let k = -1; k <= 1; k++) { g.box(4.1 + k * 0.5, Y0 + 0.5, zc + 1.35, 0.36, top - Y0 - 0.5, 0.36, E.ALU); }
  // стопорные клапаны ЦВД по обе стороны (корпус, привод — шток отдельно)
  for (const s of [-1, 1]) {
    const z = zc + s * 1.15;
    g.cyl(-8.0, top, z, 0.3, 0.9, C.STEEL, 14, 'y'); g.cyl(-8.0, top + 0.9, z, 0.38, 0.12, C.STEEL_D, 14, 'y');
    g.box(-8.0, top + 1.02, z, 0.5, 0.5, 0.5, E.YEL);                                     // сервомотор
    pipe(g, [-8.0, SH - 0.2, z], [-8.0, SH - 0.2, zc + s * 0.75], 0.16, C.STEEL, true);
  }
  // свежий пар из котла: от стены этажерки над полом к клапанам
  for (const s of [-1, 1]) {
    const z = zc + s * 1.15;
    pipe(g, [-8.0, Y0 + 7.0, 2.6], [-8.0, Y0 + 7.0, z], 0.22, C.INS, true);
    elbow(g, -8.0, Y0 + 7.0, z, 0.22, C.INS);
    pipe(g, [-8.0, top + 1.55, z], [-8.0, Y0 + 7.0, z], 0.22, C.INS, false);
  }
  // опора паропровода у стены этажерки (консоль)
  g.box(-8.0, Y0 + 6.55, 2.75, 0.5, 0.18, 0.5, C.STEEL_D); beam(g, [-8.0, Y0 + 5.4, 2.55], [-8.0, Y0 + 6.55, 3.0], 0.08, C.STEEL_D);
  // маслобак — в нише под столом турбины, маслопровод поднимается к подшипникам ЦВД
  g.box(-7.6, Y0 + 0.5, 5.5, 1.4, 1.0, 1.4, C.STEEL_D); pipe(g, [-8.6, Y0 + 1.0, 5.5], [-8.6, top - 0.02, 5.5], 0.05, C.BRASS, false);
  // питательные насосы с электромоторами вдоль задней стены
  pumpSet(g, -3.2, 3.3, Y0, 1.0); pumpSet(g, 0.6, 3.3, Y0, 1.0);
  pipe(g, [-3.75, Y0 + 1.4, 3.3], [-3.75, Y0 + 3.2, 3.3], 0.12, E.BLUEG, false); pipe(g, [0.05, Y0 + 1.4, 3.3], [0.05, Y0 + 3.2, 3.3], 0.12, E.BLUEG, false);
  pipe(g, [-3.75, Y0 + 3.2, 3.3], [-3.75, Y0 + 3.2, 2.6], 0.12, E.BLUEG, true); pipe(g, [0.05, Y0 + 3.2, 3.3], [0.05, Y0 + 3.2, 2.6], 0.12, E.BLUEG, true);
  // циркводоводы от градирни входят в зал у восточной стены и уходят под стол (к конденсатору)
  for (const z of [3.6, 4.4]) { pipe(g, [6.0, Y0 + 0.55, z], [8.4, Y0 + 0.55, z], 0.38, E.BLUEG, true); g.box(6.0, Y0, z, 0.5, 0.18, 0.8, C.CONC_D); }
}

/** Операторская на антресоли: нижний ярус (РУ), стеклянная стена к турбине, пульт, приборы. */
function controlRoom(g: G) {
  const xa = -10.5, xb = -3.5, z0 = 8.0, z1 = 11.5;
  // нижний ярус: распредустройство 6 кВ (кирпич, жалюзи, дверь), перекрытие
  g.box((xa + xb) / 2, Y0, (z0 + z1) / 2, xb - xa, FL - Y0 - 0.2, z1 - z0, C.BRICK);
  for (let x = xa + 0.8; x < xb - 0.5; x += 1.6) louver(g, x, Y0 + 2.2, z0 - 0.01, 0.7, 0.5);
  g.box(-4.6, Y0, z0 - 0.02, 0.9, 2.1, 0.06, C.STEEL_D); plate(g, -4.6, Y0 + 2.3, z0 - 0.05, 0.6, 0.18, C.HAZ);
  g.box((xa + xb) / 2, FL - 0.2, (z0 + z1) / 2, xb - xa + 0.2, 0.2, z1 - z0 + 0.1, C.CONC);
  g.box((xa + xb) / 2 + 0.3, FL, (z0 + 1 + z1) / 2, xb - xa - 0.7, 0.02, z1 - z0 - 1.05, E.TILE);   // линолеум
  // стеклянная стена к залу (на высоте пульта и выше), стойки
  g.box((xa + xb) / 2, FL, z0 + 0.05, xb - xa, 0.85, 0.1, E.CLAD_D);
  g.box((xa + xb) / 2, FL + 1.55, z0 + 0.05, xb - xa, 1.25, 0.04, C.GLASS);
  for (let x = xa; x <= xb + 0.01; x += 1.4) g.box(x, FL + 0.85, z0 + 0.05, 0.08, 2.0, 0.1, C.STEEL_D);
  g.box((xa + xb) / 2, FL + 2.8, z0 + 0.05, xb - xa, 0.1, 0.14, C.STEEL_D);
  // восточная стена с дверью к лестнице (проём над клеткой i = 12, j = 22)
  g.box(xb, FL, 9.0, 0.14, 2.9, 2.0, E.CLAD);
  g.box(xb, FL + 2.2, 10.5, 0.14, 0.7, 1.0, E.CLAD); g.box(xb, FL, 10.0, 0.16, 2.2, 0.08, C.STEEL_D); g.box(xb, FL, 11.0, 0.16, 2.2, 0.08, C.STEEL_D);
  g.box(xb, FL, 11.25, 0.14, 2.9, 0.5, E.CLAD);
  // потолок с лампами
  g.box((xa + xb) / 2, FL + 2.9, (z0 + z1) / 2, xb - xa, 0.12, z1 - z0, E.CLAD_L);
  for (let x = -9.5; x < -4; x += 1.6) g.box(x, FL + 2.86, 10.0, 0.9, 0.04, 0.3, C.LAMP);
  // пульт (тумба, столешница), вертикальная приборная доска
  const dx0 = -9.95, dx1 = -4.1, dw = dx1 - dx0, dm = (dx0 + dx1) / 2;
  g.box(dm, FL, 8.55, dw, 0.78, 0.7, E.DESK); g.box(dm, FL + 0.78, 8.55, dw + 0.06, 0.05, 0.84, E.DESK_L);
  g.box(dm, FL + 0.83, 8.17, dw, 0.66, 0.08, E.DESK);
  hazard(g, dm, FL + 0.8, 8.98, dw - 0.2, true, 0.02);
  // приборы: давление, температура, обороты, мощность, синхроскоп (стрелки — подвижные части)
  for (const [x, red] of [[-9.3, 0.85], [-8.55, 0.9], [-7.8, 0.92], [-7.05, 0.95]] as const) dial(g, x, FL + 1.17, 8.21, 0.16, red);
  // синхроскоп: зелёный сектор вверху
  g.cyl(-6.25, FL + 1.17, 8.21, 0.19, 0.05, C.DARK, 18, 'z'); g.cyl(-6.25, FL + 1.17, 8.24, 0.17, 0.01, 0x1a1a1a, 18, 'z');
  g.box(-6.25, FL + 1.27, 8.255, 0.06, 0.07, 0.005, C.OK);
  // подписи под приборами
  for (const x of [-9.3, -8.55, -7.8, -7.05, -6.25]) plate(g, x, FL + 0.9, 8.215, 0.36, 0.06, C.WHITE);
  // рычаги на столешнице
  for (const x of [-9.4, -8.8, -8.2, -7.6, -7.0, -6.4]) leverBase(g, x, FL + 0.83, 8.62, 2);
  // хромированные ободки сигнальных ламп на щите
  for (const [x, y, r] of [[-9.4, 1.43, 0.035], [-8.8, 1.43, 0.035], [-8.2, 1.43, 0.035], [-7.6, 1.43, 0.035], [-7.0, 1.43, 0.035], [-6.4, 1.43, 0.035], [-6.25, 1.43, 0.04], [-5.5, 1.38, 0.05], [-4.25, 1.4, 0.06]] as const) {
    g.cyl(x, FL + y, 8.216, r + 0.014, 0.012, C.CHROME, 16, 'z'); g.cyl(x, FL + y, 8.22, r + 0.004, 0.006, C.DARK, 16, 'z');
  }
  // кнопочная панель справа
  g.box(-5.05, FL + 0.95, 8.21, 1.9, 0.4, 0.02, C.STEEL_D);
  for (const x of [-5.85, -5.5, -5.0, -4.6]) g.cyl(x, FL + 1.12, 8.21, 0.08, 0.03, C.DARK, 12, 'z');
  // экранный пульт: клавиатура и табличка (Q — все приборы на весь экран)
  g.box(-5.1, FL + 0.83, 8.66, 0.62, 0.025, 0.22, C.DARK); for (let i = 0; i < 4; i++) g.box(-5.1, FL + 0.856, 8.58 + i * 0.045, 0.56, 0.008, 0.03, 0x4a4f56);
  plate(g, -5.1, FL + 0.84, 8.82, 0.5, 0.05, C.WHITE);
  g.cyl(-4.25, FL + 1.12, 8.21, 0.11, 0.03, C.HAZ, 14, 'z');     // жёлтая подложка аварийной кнопки
  // мониторы на кронштейнах над доской (не закрывают обзор: ниже стекла видно агрегат)
  for (const x of [-8.6, -5.6]) { g.box(x, FL + 1.49, 8.2, 0.06, 0.45, 0.06, C.STEEL_D); g.box(x, FL + 1.9, 8.18, 1.5, 0.9, 0.06, C.DARK); }
  // стулья
  for (const x of [-8.6, -6.2]) { g.cyl(x, FL, 9.4, 0.25, 0.05, C.DARK, 8, 'y'); g.cyl(x, FL + 0.05, 9.4, 0.04, 0.4, C.CHROME, 6, 'y'); g.box(x, FL + 0.45, 9.4, 0.48, 0.08, 0.45, E.DESK); g.box(x, FL + 0.5, 9.62, 0.46, 0.5, 0.06, E.DESK); }
  // шкафы связи у западной стены
  for (const z of [9.6, 10.4]) g.box(-10.2, FL, z, 0.4, 2.0, 0.7, C.CREAM);
  // перила антресоли и лестница
  stairs(g, 5.0, 10.5, Y0, 8, -1, 0.95);
  g.box(-3.5, Y0, 10.5, 1.0, FL - Y0, 1.0, C.CONC_D); g.box(-3.5, FL, 10.5, 1.0, 0.04, 1.0, C.STEEL_L);   // площадка у двери
  railing(g, -4.0, 10.0, -2.0, 10.0, FL, C.HAZ);
}

/** Бункерная этажерка: мельницы (коридор вдоль них), бункеры сырого угля, деаэратор на верхнем ярусе. */
function bunkerBay(g: G) {
  const x0 = -10.5, x1 = 8.5, z0 = -1, z1 = 2.5, H = 18;
  g.box(-1, Y0, 1.5, 18.8, 0.04, 1.0, E.FLOOR);
  wall(g, 'z', x0, z0, z1, Y0, H, -1, { win: [[13, 2]] });
  wall(g, 'z', x1, z0, z1, Y0, H, 1, { win: [[13, 2]] });
  wall(g, 'x', z1, x0, x1, Y0 + 12, H - 12, 1, { win: [[2.5, 1.8]], plinth: 0.01 });     // над кровлей зала
  frame(g, x0, x1, z0, z1, Y0, Y0 + H, 5, 1, 4, C.STEEL_D, 0.28);
  g.box(-4.75, Y0, -1.0, 11.5, 26, 0.16, 0x5a5048);                                      // фронт котла (обмуровка)
  wall(g, 'x', -1.0, 1.0, 8.5, Y0, H, -1, { win: [[13, 2]] });                             // задняя стена этажерки за котлом
  roof(g, x0, x1, z0 - 0.15, z1, Y0 + H);
  // мельницы под бункерами
  for (const x of [-8.5, -5.0, -1.5, 2.0, 5.5]) {
    g.box(x, Y0, 0.0, 1.9, 0.5, 1.8, C.CONC_D);
    g.cyl(x, Y0 + 0.5, 0.0, 0.85, 1.6, E.BLUEG, 16, 'y');           // корпус валковой мельницы
    g.cone(x, Y0 + 2.1, 0.0, 0.85, 0.9, E.BLUEG, 16, 0, 0.45);      // сепаратор
    g.box(x + 1.15, Y0, 0.0, 0.8, 0.42, 0.7, C.CONC_D); motor(g, x + 1.15, Y0 + 0.42 + 0.34, 0.0, 0.28, 0.6, 'x', C.GREEN_D);   // привод сбоку
    // пылепроводы к горелкам на стене котла (z = -1)
    for (const s of [-1, 1]) { pipe(g, [x + s * 0.3, Y0 + 3.0, 0.0], [x + s * 0.3, Y0 + 5.5, 0.0], 0.13, C.STEEL, false); elbow(g, x + s * 0.3, Y0 + 5.5, 0.0, 0.13, C.STEEL); pipe(g, [x + s * 0.3, Y0 + 5.5, 0.0], [x + s * 0.3, Y0 + 5.5, -0.85], 0.13, C.STEEL, true); }
    // питатель и течка из бункера
    g.box(x, Y0 + 8.0, 0.0, 1.2, 0.6, 1.0, C.STEEL_D); pipe(g, [x, Y0 + 3.0, 0.0], [x, Y0 + 8.0, 0.0], 0.2, C.STEEL_D, true);
    // бункер сырого угля (видно в окна верхнего яруса)
    g.cone(x, Y0 + 8.6, 0.0, 0.5, 2.0, C.STEEL_D, 4, Math.PI / 4, 1.5);
    g.box(x, Y0 + 10.6, 0.0, 2.1, 3.0, 2.1, C.STEEL_D);
  }
  // горелки на фронте котла: амбразуры с «глазками» (огонь — подвижные части)
  for (const x of [-8.5, -5.0, -1.5, 2.0, 5.5]) for (const s of [-1, 1]) { g.cyl(x + s * 0.3, Y0 + 5.5, -0.9, 0.24, 0.2, C.STEEL_D, 12, 'z'); }
  // площадка обслуживания горелок
  catwalk(g, -1, Y0 + 4.6, -0.3, 18.6, 1.0); for (const x of [-10, -6.75, -3.25, 0.25, 3.75, 7.5]) column(g, x, -0.3, Y0, 4.55, C.STEEL_D);
  railing(g, -10.2, 0.2, 8.2, 0.2, Y0 + 4.6, C.HAZ);
  // деаэратор: горизонтальный бак наверху этажерки с колонкой
  g.cyl(-1, Y0 + 15.2, 0.75, 1.0, 12, C.STEEL_L, 16, 'x'); g.cyl(2, Y0 + 16.2, 0.75, 0.45, 1.4, C.STEEL_L, 12, 'y');
  // плакат ТБ в коридоре
  plate(g, -1, Y0 + 2.2, 2.38, 1.4, 0.8, C.CREAM);
}

/** Котельная башня (Т-образная компоновка, прямоточный котёл), газоходы. */
function boilerHouse(g: G) {
  const x0 = -10.5, x1 = 1.0, z0 = -11.5, z1 = -1, H = 26;
  frame(g, x0, x1, z0, z1, Y0, Y0 + H, 4, 4, 7, C.STEEL_D, 0.34);
  // обшивка: глухая внизу, ленты окон выше, верхний пояс открыт (видно каркас и котёл)
  for (const [ax, c, a0, a1, side] of [['x', z0, x0, x1, -1], ['z', x0, z0, z1, -1], ['z', x1, z0, z1, 1]] as const) wall(g, ax, c, a0, a1, Y0, H - 3, side, { col: E.CLAD_L, win: [[7, 1.4], [13, 1.4], [19, 1.4]] });
  roof(g, x0, x1, z0, z1, Y0 + H);
  g.box((x0 + x1) / 2, Y0 + H - 3, (z0 + z1) / 2, x1 - x0 - 0.6, 3, z1 - z0 - 0.6, C.STEEL_D);   // верх котла (видно между колоннами)
  // надстройка-«шатёр» над котлом
  g.box((x0 + x1) / 2, Y0 + H + 0.25, (z0 + z1) / 2, 6, 2.2, 5, E.CLAD); roof(g, (x0 + x1) / 2 - 3, (x0 + x1) / 2 + 3, (z0 + z1) / 2 - 2.5, (z0 + z1) / 2 + 2.5, Y0 + H + 2.45);
  // наружная лестница-стремянка с площадками на восточном фасаде
  for (let y = Y0 + 4; y < Y0 + H; y += 4) { catwalk(g, x1 + 0.55, y, -3.0, 1.0, 1.6); railing(g, x1 + 1.05, -3.8, x1 + 1.05, -2.2, y, C.HAZ); for (const z of [-3.7, -2.3]) beam(g, [x1, y - 0.8, z], [x1 + 1.0, y - 0.05, z], 0.06, C.STEEL_D); }
  ladder(g, x1 + 0.55, -2.4, Y0, H, 0);
  // газоход котёл → электрофильтр: выход из стены котла, вертикальный спуск между котлом и ЭФ
  g.box(x1 + 0.55, Y0 + 9.0, -7.75, 1.1, 12, 1.6, C.STEEL_L);
  g.box(x1 + 0.3, Y0 + 20.5, -7.75, 0.6, 1.4, 1.8, C.STEEL_L);
  for (let y = Y0 + 10; y < Y0 + 21; y += 1.5) g.box(x1 + 0.55, y, -7.75, 1.16, 0.06, 1.66, C.STEEL_D);
}

/** Электрофильтр на опорах с бункерами золы, дымососы, газоход к трубе. */
function gasPath(g: G) {
  const x0 = 2.1, x1 = 8.3, z0 = -11.2, z1 = -4.6;
  for (const x of [x0 + 0.2, (x0 + x1) / 2, x1 - 0.2]) for (const z of [z0 + 0.2, z1 - 0.2]) g.box(x, Y0, z, 0.3, 4.6, 0.3, C.STEEL_D);
  for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const x = x0 + 1.55 + i * 3.1, z = z0 + 1.65 + k * 3.3; g.cone(x, Y0 + 2.4, z, 0.25, 2.2, C.STEEL, 4, Math.PI / 4, 1.5); g.cyl(x, Y0 + 1.6, z, 0.18, 0.8, C.STEEL_D, 8, 'y'); }
  g.box((x0 + x1) / 2, Y0 + 4.6, (z0 + z1) / 2, x1 - x0, 6.8, z1 - z0, C.STEEL_L);
  for (let x = x0 + 0.5; x < x1; x += 0.8) g.box(x, Y0 + 4.6, z1 + 0.01, 0.06, 6.8, 0.04, C.STEEL, { shade: 0.85 });
  g.box((x0 + x1) / 2, Y0 + 11.4, (z0 + z1) / 2, x1 - x0 + 0.2, 0.3, z1 - z0 + 0.2, C.STEEL_D);
  for (let i = 0; i < 6; i++) g.box(x0 + 0.8 + i * 0.95, Y0 + 11.7, (z0 + z1) / 2, 0.5, 0.6, 3.5, C.CREAM);      // изоляторные коробки
  ladder(g, x1 + 0.25, -8, Y0, 11.4, Math.PI / 2);
  railing(g, x0, z1 + 0.1, x1, z1 + 0.1, Y0 + 11.7, C.HAZ);
  // входной конфузор: из вертикального газохода котла
  g.box(x0 - 0.25, Y0 + 7.0, -7.75, 0.6, 2.6, 2.2, C.STEEL_L);
  // выход к дымососам
  g.box(5.2, Y0 + 6.0, -3.85, 4.2, 1.6, 1.7, C.STEEL_L);                                  // сборный короб выхода к обоим дымососам
  for (const x of [3.6, 6.8]) {
    g.box(x, Y0 + 2.5, -3.0, 1.0, 4.4, 0.9, C.STEEL_L);                                   // опуск к дымососу
    g.box(x, Y0, -2.6, 1.8, 0.3, 2.2, C.CONC_D);
    g.cyl(x, Y0 + 1.5, -2.6, 1.2, 0.9, C.STEEL, 18, 'x');                                 // улитка дымососа
    g.box(x + 1.2, Y0, -2.6, 1.0, 1.0, 0.8, C.CONC_D); motor(g, x + 1.2, Y0 + 1.0 + 0.42, -2.6, 0.36, 0.8, 'x', C.GREEN_D);
  }
  // общий газоход к трубе
  g.box(7.7, Y0 + 2.0, -1.8, 9.0, 1.4, 1.2, C.STEEL_L);
  for (let x = 9.0; x <= 11.2; x += 1.1) g.box(x, Y0, -1.8, 0.25, 2.0, 0.25, C.STEEL_D);
}

/** Топливоподача: приёмный бункер, элеваторная башня, галерея конвейера на эстакаде в бункерную этажерку. */
function coalHandling(g: G) {
  // приёмный бункер с решёткой (угольные конвейеры подходят спереди)
  g.box(-14, Y0, 11.3, 3.6, 0.6, 1.2, C.CONC_D); g.cone(-14, Y0 + 0.6, 11.3, 0.4, 0.9, C.STEEL_D, 4, Math.PI / 4, 1.6);
  for (let i = 0; i < 7; i++) g.box(-15.5 + i * 0.5, Y0 + 1.5, 11.3, 0.05, 0.05, 1.9, C.STEEL_L);
  g.box(-14, Y0 + 1.45, 11.3, 3.4, 0.05, 2.0, C.SOOT);
  // элеваторная башня
  g.box(-14, Y0, 8.6, 3.6, 19.5, 3.6, E.CLAD_D);
  for (let y = Y0 + 3; y < Y0 + 18; y += 4) { g.box(-14, y, 10.41, 2.4, 1.2, 0.04, C.GLASS); g.box(-14, y - 0.06, 10.42, 2.5, 0.06, 0.06, C.STEEL_D); }
  roof(g, -15.8, -12.2, 6.8, 10.4, Y0 + 19.5);
  ladder(g, -12.1, 9.5, Y0, 19.5, -Math.PI / 2);
  // галерея: от башни вдоль −z до угла этажерки, затем вдоль +x в этажерку
  const gal = (xa: number, za: number, xb: number, zb: number) => {
    const y = Y0 + 15.3, alongZ = Math.abs(zb - za) > Math.abs(xb - xa), L = alongZ ? Math.abs(zb - za) : Math.abs(xb - xa), mx = (xa + xb) / 2, mz = (za + zb) / 2;
    const B = (w: number, h: number, yy: number, col: number) => alongZ ? g.box(mx, yy, mz, w, h, L, col) : g.box(mx, yy, mz, L, h, w, col);
    B(1.9, 0.3, y, C.STEEL_D); B(1.8, 2.0, y + 0.3, E.CLAD); B(2.0, 0.15, y + 2.3, E.ROOF);
    for (let t = 0.8; t < L - 0.5; t += 1.6) { const px = alongZ ? mx : Math.min(xa, xb) + t, pz = alongZ ? Math.min(za, zb) + t : mz; for (const s of [-1, 1]) alongZ ? g.box(px + s * 0.91, y + 1.0, pz, 0.03, 0.6, 1.0, C.GLASS) : g.box(px, y + 1.0, pz + s * 0.91, 1.0, 0.6, 0.03, C.GLASS); }
  };
  gal(-14, 6.8, -14, 0.2); gal(-14.9, 0.75, -10.5, 0.75);
  g.box(-14, Y0 + 15.3, 0.75, 2.2, 2.6, 2.2, E.CLAD_D);                                   // узел пересыпки
  // эстакада: опоры галереи
  for (const z of [3.5, 0.75]) { g.box(-14, Y0, z, 0.9, 0.3, 0.9, C.CONC_D); for (const s of [-1, 1]) g.box(-14 + s * 0.35, Y0 + 0.3, z, 0.18, 15, 0.18, C.STEEL_D); for (let y = Y0 + 2; y < Y0 + 14; y += 3) { beam(g, [-14.35, y, z], [-13.65, y + 3, z], 0.07, C.STEEL_D); beam(g, [-13.65, y, z], [-14.35, y + 3, z], 0.07, C.STEEL_D); } }
}

/** Дутьевые вентиляторы, золовой силос. */
function westYard(g: G) {
  for (const z of [-9.6, -6.9]) {
    g.box(-14.2, Y0, z, 2.6, 0.3, 1.8, C.CONC_D);
    g.cyl(-13.8, Y0 + 1.25, z, 1.0, 0.8, C.STEEL, 18, 'x');                               // улитка ВДВ
    g.box(-13.8, Y0 + 2.2, z, 0.8, 0.8, 0.9, C.STEEL);                                     // напорный патрубок вверх
    g.box(-11.95, Y0 + 2.6, z, 3.1, 0.8, 0.9, C.STEEL);                                    // короб воздуха в котёл
    g.box(-15.2, Y0 + 0.3, z, 0.8, 0.55, 0.7, C.CONC_D); motor(g, -15.2, Y0 + 0.85 + 0.38, z, 0.32, 0.8, 'x', C.GREEN_D);
    louver(g, -13.8, Y0 + 0.7, z - 1.02, 0.8, 1.1); louver(g, -13.8, Y0 + 0.7, z + 1.02, 0.8, 1.1);
  }
  // силос золы на опорах
  const x = -14, z = -3.2;
  for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) g.box(x + ox, Y0, z + oz, 0.25, 3.4, 0.25, C.STEEL_D);
  g.cone(x, Y0 + 2.4, z, 0.3, 1.2, C.STEEL_L, 14, 0, 1.25);
  g.cyl(x, Y0 + 3.6, z, 1.25, 5.0, C.STEEL_L, 16, 'y'); g.cone(x, Y0 + 8.6, z, 1.25, 0.5, C.STEEL_D, 16, 0, 0.3);
  ladder(g, x + 1.3, z, Y0, 8.6, Math.PI / 2);
  pipe(g, [x + 0.4, Y0 + 8.4, z], [x + 0.4, Y0 + 10.0, z], 0.1, C.STEEL_D, false); elbow(g, x + 0.4, Y0 + 10.0, z, 0.1, C.STEEL_D); pipe(g, [x + 0.4, Y0 + 10.0, z], [-10.6, Y0 + 10.0, z], 0.1, C.STEEL_D, true);
}

/** Восточная часть: градирня, труба, трансформатор, ОРУ, циркводоводы. */
function eastYard(g: G) {
  coolingTower(g, 12.5, -7.3, Y0, 19, 3.0, 2.05, 2.25);
  chimney(g, 13.6, -1.0, Y0, 44, 1.45, 0.95);
  // циркводоводы: из бассейна градирни к залу (на опорах)
  for (const z of [3.6, 4.4]) {
    const x = z === 3.6 ? 10.0 : 10.8;
    pipe(g, [x, Y0 + 0.55, -5.0], [x, Y0 + 0.55, z], 0.38, E.BLUEG, true);
    elbow(g, x, Y0 + 0.55, z, 0.38, E.BLUEG);
    pipe(g, [8.6, Y0 + 0.55, z], [x, Y0 + 0.55, z], 0.38, E.BLUEG, false);
    for (let t = -3; t < z; t += 2) g.box(x, Y0, t, 0.9, 0.18, 0.4, C.CONC_D);
  }
  // подпитка градирни: штуцер у задней кромки (труба с водой подключается сзади)
  pipe(g, [12.5, Y0 + 0.5, -11.95], [12.5, Y0 + 0.5, -10.5], 0.14, E.BLUEG, true);
  // трансформатор блока и ячейка ОРУ
  transformer(g, 12.8, 7.2, Y0, 1.05);
  // токопровод генераторного напряжения из зала в трансформатор
  g.box(10.4, Y0 + 2.6, 7.2, 3.8, 0.55, 0.55, C.STEEL_L);
  for (const x of [9.2, 10.6]) g.box(x, Y0, 7.2, 0.25, 2.6, 0.25, C.STEEL_D);
  gantry(g, 12.8, 10.8, Y0, 4.2, 7.5, true);
  // ограждение ОРУ
  for (const [a, b] of [[[11.4, 2.6], [15.8, 2.6]], [[15.8, 2.6], [15.8, 11.8]], [[11.4, 11.8], [15.8, 11.8]]] as const) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.5);
    for (let i = 0; i <= n; i++) g.box(a[0] + ((b[0] - a[0]) * i) / n, Y0, a[1] + ((b[1] - a[1]) * i) / n, 0.06, 1.8, 0.06, C.STEEL_D);
    g.box((a[0] + b[0]) / 2, Y0 + 0.1, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) + 0.03, 1.6, Math.abs(b[1] - a[1]) + 0.03, 0x9aa4ac, { shade: 0.7 });
  }
}

function model(g: G) {
  pad(g, 31.9, 23.9, Y0, C.CONC_D);
  for (let x = -15; x < 16; x += 3) g.box(x, Y0, 0, 0.03, 0.004, 23.8, C.CONC);
  turbineHall(g); turbineSet(g); controlRoom(g); bunkerBay(g); boilerHouse(g); gasPath(g); coalHandling(g); westYard(g); eastYard(g);
  // таблички-номера и знак на фасаде
  plate(g, -1, Y0 + 10.6, 11.62, 3.2, 0.7, E.BLUEG);
}

// ───────────── подвижные части и органы управления ─────────────
const parts: DynPart[] = [];
const controls: Control[] = [];
const P = (p: DynPart) => { parts.push(p); return p; };
const on = (b: PlantBld, k: keyof St) => !!st(b)[k];

// валопровод: полумуфты между цилиндрами крутятся с оборотами турбины
for (const x of [-7.0, -4.55, -1.25, 2.05, 6.15]) P({ geo: mk((g) => shaftCoupling(g, 0.42, 0.45)), at: [x, SH, 5.5], axis: 'x', pose: (b) => st(b).sh + x });
// мостовой кран: ездит вдоль зала (мост — по x, тележка с крюком)
const craneGeo = mk((g) => {
  g.box(0, 0, 0, 0.5, 0.7, 9.0, E.YEL); g.box(0.9, 0, 0, 0.5, 0.7, 9.0, E.YEL);
  for (const s of [-1, 1]) { g.box(0.45, -0.1, s * 4.3, 1.6, 0.5, 0.5, E.YEL); g.box(0.45, -0.2, s * 4.3, 1.4, 0.12, 0.3, C.DARK); }
  hazard(g, 0.45, 0.72, 0, 8.6, false, 0.03);
  g.box(0.45, 0.7, -1.2, 1.4, 0.8, 1.2, E.YEL); g.box(0.45, 1.5, -1.2, 1.2, 0.1, 1.0, C.STEEL_D);      // тележка с лебёдкой
  g.cyl(0.45, 0.25, -1.2, 0.03, 2.5, C.STEEL_D, 4, 'y'); g.box(0.45, -2.3, -1.2, 0.35, 0.35, 0.2, C.STEEL_D);
  g.box(0.45, -2.6, -1.2, 0.08, 0.3, 0.08, E.YEL);
  g.box(0.45, 0.0, 4.0, 0.9, 1.3, 0.8, C.CREAM);                                                     // кабина крановщика
});
P({ geo: craneGeo, at: [-9.6, Y0 + 10.2, 7.0], move: [16.5, 0, 0], far: true, pose: (b, t) => [0, 0.5 - 0.5 * Math.cos(t * 0.035 + b.uid)] });
// огонь в глазках горелок (виден из коридора) — когда топка горит
for (const x of [-8.5, -5.0, -1.5, 2.0, 5.5]) for (const s of [-1, 1]) P({ geo: mk((g) => g.cyl(0, 0, 0, 0.13, 0.04, C.FIRE, 10, 'z')), at: [x + s * 0.3, Y0 + 5.5, -0.78], glow: true, pose: (b, t) => [0, 0, st(b).T > 0.2 && (Math.sin(t * 13 + x * 3 + s) > -0.7)] });
// дутьевые вентиляторы и дымососы: муфты крутятся при работе котла
for (const z of [-9.6, -6.9]) P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.2, 0.3, C.STEEL, 10, 'x'); g.box(0, -0.2, 0, 0.32, 0.4, 0.04, C.HAZ, { cy: false }); }), at: [-14.6, Y0 + 1.25, z], axis: 'x', pose: (b, t) => (on(b, 'fw') || st(b).T > 0.05 ? (t * 12) % TAU : 0) });
for (const x of [3.6, 6.8]) P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.2, 0.3, C.STEEL, 10, 'x'); g.box(0, -0.2, 0, 0.32, 0.4, 0.04, C.HAZ); }), at: [x + 0.6, Y0 + 1.42, -2.6], axis: 'x', pose: (b, t) => (st(b).T > 0.05 ? (t * 12) % TAU : 0) });
// сепараторы мельниц крутятся, когда идёт уголь
for (const x of [-8.5, -5.0, -1.5, 2.0, 5.5]) P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.4, 0.25, C.STEEL_L, 12, 'y'); for (let i = 0; i < 4; i++) g.box(0, 0.25, 0, 0.8, 0.12, 0.05, C.STEEL_D, { rotY: (i * Math.PI) / 4 }); }), at: [x, Y0 + 3.0, 0.0], axis: 'y', pose: (b, t) => (on(b, 'feed') ? (t * 3) % TAU : 0) });
// штоки стопорных клапанов: поднимаются при открытии
for (const s of [-1, 1]) P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.05, 0.6, C.CHROME, 8, 'y'); g.box(0, 0.6, 0, 0.2, 0.08, 0.2, C.STEEL_D); }), at: [-8.0, Y0 + 2.4 + 1.52, 5.5 + s * 1.15], move: [0, 0.35, 0], pose: (b) => [0, on(b, 'msv') ? 1 : 0] });
// заградительные огни на трубе и градирне (мигают и днём)
for (const [x, y, z, r] of [[13.6, Y0 + 44.25, -1.0, 0.95], [12.5, Y0 + 19.62, -7.3, 2.3]]) for (const a of [0, Math.PI]) P({ geo: mk((g) => beacon(g, 0, 0, 0)), at: [x + Math.cos(a) * r, y, z + Math.sin(a) * r], glow: true, far: true, pose: (b, t) => [0, 0, Math.sin(t * 3 + a) > 0] });

// органы управления: рычаги (на столешнице), лампы над ними, кнопки, стрелки приборов
const LEV: [string, string, string, number][] = [
  ['fw', 'Питательные насосы', 'fw', -9.4], ['ign', 'Растопка (мазутные горелки)', 'ign', -8.8], ['feed', 'Питатели угля', 'feed', -8.2], ['msv', 'Стопорные клапаны турбины', 'msv', -7.6],
  ['hph', 'ПВД (подогрев питательной воды)', 'hph', -7.0], ['agc', 'АРЧМ (автомат мощности)', 'agc', -6.4],
];
for (const [id, label, key, x] of LEV) {
  P({ geo: leverGeo(id === 'msv' ? C.RED : id === 'agc' ? C.GREEN_D : C.DARK), at: [x, FL + 0.86, 8.62], axis: 'x', pose: (b) => (on(b, key as keyof St) ? 0.55 : -0.55) });
  P({ geo: lampGeo(C.OK), at: [x, FL + 1.43, 8.215], glow: true, pose: (b) => [0, 0, on(b, key as keyof St)] });
  controls.push({ id, at: [x, FL + 1.05, 8.62], label, hint: (b) => (on(b, key as keyof St) ? 'выключить' : 'включить') });
}
const BTN: [string, string, number, number, number, (b: PlantBld) => string][] = [
  ['sync', 'Синхронизация генератора', -5.5, C.GREEN_D, 0.1, (b) => (on(b, 'brk') ? 'отключить генератор от сети' : 'включить в сеть (когда стрелка синхроскопа вверху)')],
  ['dn', 'Мощность −', -5.0, C.BLUE, 0.1, (b) => `уставка ${pct(setK(st(b)))} → ${pct(Math.max(1, st(b).set - 1) / 4)}`],
  ['up', 'Мощность +', -4.6, C.BLUE, 0.1, (b) => `уставка ${pct(setK(st(b)))} → ${pct(Math.min(4, st(b).set + 1) / 4)}`],
  ['estop', 'АВАРИЙНЫЙ ОСТАНОВ', -4.25, C.RED, 0.13, () => 'остановить блок немедленно'],
  ['soot', 'Сажеобдувка котла', -5.85, C.HAZ, 0.1, (b) => (st(b).sb > 0 ? `идёт, ещё ${Math.ceil(st(b).sb)} с` : `сдуть золу с труб (занос ${Math.round(st(b).foul * 100 / 0.18)}%)`)],
];
for (const [id, label, x, col, , hint] of BTN) {
  P({ geo: buttonGeo(col), at: [x, FL + 1.12, 8.22], move: [0, 0, -0.03], pose: (b) => [0, st(b)._pb === id && st(b)._pt > 0 ? 1 : 0] });
  controls.push({ id, at: [x, FL + 1.05, 8.4], label, hint });
}
// стрелки: давление, температура, обороты, мощность; синхроскоп
const needle = (x: number, f: (b: PlantBld) => number) => P({ geo: needleGeo(0.15), at: [x, FL + 1.17, 8.215], axis: 'z', pose: (b) => 2.2 - 4.4 * clamp(f(b), 0, 1) });
needle(-9.3, (b) => st(b).P); needle(-8.55, (b) => st(b).T); needle(-7.8, (b) => st(b).rpm / 3600); needle(-7.05, (b) => b.out / KW);
P({ geo: needleGeo(0.17, C.WHITE), at: [-6.25, FL + 1.17, 8.245], axis: 'z', pose: (b) => (on(b, 'brk') ? 0 : -st(b).ph) });
P({ geo: lampGeo(C.OK, 0.04), at: [-6.25, FL + 1.43, 8.215], glow: true, pose: (b) => [0, 0, !on(b, 'brk') && st(b).rpm > 2950 && Math.abs(((st(b).ph + Math.PI) % TAU) - Math.PI) < 0.3] });
// лампы «генератор в сети» и «авария»
P({ geo: lampGeo(C.ALARM, 0.05), at: [-5.5, FL + 1.38, 8.215], glow: true, pose: (b) => [0, 0, on(b, 'brk')] });
P({ geo: lampGeo(C.ALARM, 0.06), at: [-4.25, FL + 1.4, 8.215], glow: true, pose: (b, t) => [0, 0, !!st(b).alarm && Math.floor(t * 3) % 2 === 0] });
// уставка мощности: стрелка-указатель над кнопками
P({ geo: needleGeo(0.12, C.HAZ), at: [-4.8, FL + 1.32, 8.215], axis: 'z', pose: (b) => 1.2 - 2.4 * ((st(b).set - 1) / 3) });

// ───────────── экранный пульт (Q): всё сразу, как на щите блока ─────────────
const syncOk = (b: PlantBld) => !on(b, 'brk') && st(b).rpm > 2950 && Math.abs(((st(b).ph + Math.PI) % TAU) - Math.PI) < 0.3;
const CONSOLE: ConsoleSpec = {
  sections: [
    { title: 'Котёл', items: [
      { t: 'gauge', label: 'Давление пара', unit: 'МПа', max: 30, v: (b) => st(b).P * 25, red: 0.85, dec: 1 },
      { t: 'gauge', label: 'Температура пара', unit: '°C', max: 650, v: (b) => 20 + st(b).T * 560, red: 0.9 },
      { t: 'bar', label: 'Занос золой', unit: '%', max: 100, v: (b) => (st(b).foul * 100) / 0.18, red: 0.5 },
      { t: 'bar', label: 'Вода градирни', unit: '%', max: 100, v: (b) => st(b).water * 100 },
      { t: 'lever', id: 'fw', label: 'Питательные насосы', on: (b) => on(b, 'fw') },
      { t: 'lever', id: 'ign', label: 'Растопка мазутом', on: (b) => on(b, 'ign'), knob: 'orange' },
      { t: 'lever', id: 'feed', label: 'Питатели угля', on: (b) => on(b, 'feed') },
      { t: 'lever', id: 'hph', label: 'ПВД', on: (b) => on(b, 'hph'), note: '−9% угля под нагрузкой' },
      { t: 'button', id: 'soot', label: 'Сажеобдувка', col: 'yellow', lamp: (b) => st(b).sb > 0 },
    ] },
    { title: 'Турбина и генератор', items: [
      { t: 'gauge', label: 'Обороты турбины', unit: 'об/мин', max: 3600, v: (b) => st(b).rpm, red: 0.92 },
      { t: 'sync', label: 'Синхроскоп', ang: (b) => st(b).ph, ok: syncOk, on: (b) => on(b, 'brk') },
      { t: 'lever', id: 'msv', label: 'Стопорные клапаны', on: (b) => on(b, 'msv'), knob: 'red' },
      { t: 'button', id: 'sync', label: 'Синхронизация', col: 'green', lamp: (b) => on(b, 'brk') },
      { t: 'lamp', label: 'Готов к включению', col: 'green', on: (b) => syncOk(b) },
      { t: 'lamp', label: 'Генератор в сети', col: 'red', on: (b) => on(b, 'brk') },
    ] },
    { title: 'Мощность', items: [
      { t: 'gauge', label: 'Выдача в сеть', unit: 'кВт', max: KW, v: (b) => b.out, red: 0.97 },
      { t: 'digit', label: 'кВт', v: (b) => String(Math.round(b.out)).padStart(4, ' ') },
      { t: 'rotary', label: 'Уставка мощности', names: ['25%', '50%', '75%', '100%'], pos: (b) => st(b).set - 1, step: ['dn', 'up'] },
      { t: 'lever', id: 'agc', label: 'АРЧМ — автомат', on: (b) => on(b, 'agc'), knob: 'green', note: 'уставка следит за сетью' },
      { t: 'estop', id: 'estop', label: 'Аварийный останов' },
    ] },
  ],
  alarms: (b) => { const c = st(b); return [
    ['НЕТ ПИТ. ВОДЫ', !c.fw && c.T > 0.15], ['НЕТ УГЛЯ', (c.feed || c.ign) > 0 && b.fuel <= 0 && !Object.values(b.fuelBuf).some((v) => v > 0)],
    ['МАЛО ВОДЫ ГРАДИРНИ', c.water < 0.9 && (c.feed || c.ign) > 0], ['ЗАНОС КОТЛА', c.foul > 0.09],
    ['ЗАЩИТА ГЕНЕРАТОРА', c.alarm.startsWith('ЗАЩИТА')], ['ПЕРЕГРЕВ ТРУБ', c.dry > 2], ['АВАРИЯ БЛОКА', !!c.alarm && !c.alarm.startsWith('ЗАЩИТА') && !c.alarm.startsWith('НЕТ')], ['ПОВРЕЖДЕНИЕ', b.hp < 2000],
  ]; },
  trends: [
    { label: 'Мощность', unit: 'кВт', max: KW, col: '#7fff90', v: (b) => b.out },
    { label: 'Давление', unit: 'МПа', max: 25, col: '#ffb23e', v: (b) => st(b).P * 25 },
    { label: 'Температура', unit: '°C', max: 600, col: '#ff6a5a', v: (b) => 20 + st(b).T * 560 },
  ],
  steps: [
    ['Питательные насосы', (b) => on(b, 'fw')], ['Растопка мазутом', (b) => on(b, 'ign')], ['Прогрев до 160 °C', (b) => st(b).T >= 0.25],
    ['Питатели угля', (b) => on(b, 'feed')], ['Давление 11 МПа', (b) => st(b).P >= 0.45], ['Стопорные клапаны', (b) => on(b, 'msv')],
    ['3000 об/мин', (b) => st(b).rpm >= 2950], ['Синхронизация', (b) => on(b, 'brk')], ['ПВД и АРЧМ', (b) => on(b, 'hph') && on(b, 'agc')],
  ],
};

const spec: PlantSpec = {
  console: CONSOLE,
  parts, controls, fuel: ['coal', 'coke', 'charcoal'], fluid: ['water', 10],
  vapor: [[12.5, Y0 + 19.8, -7.3], [11.8, Y0 + 19.8, -6.8], [13.2, Y0 + 19.8, -7.8]],
  screens: [
    { at: [-8.6, FL + 2.35, 8.22], rotY: 0, w: 1.42, h: 0.82, draw: mnemo },
    { at: [-5.6, FL + 2.35, 8.22], rotY: 0, w: 1.42, h: 0.82, draw: (g, b, W, H) => trend(g, b, W, H) },
  ],
  tick, act: (b, id, io) => { const c = st(b); c._pb = id; c._pt = 0.3; return act(b, id, io); }, info,
};

export const SCPP: BDef = {
  id: 'scpp', name: 'Энергоблок СКД', desc: 'Сверхкритический угольный энергоблок: прямоточный котёл (25 МПа, 560 °C), турбина 3000 об/мин и градирня — 1500 кВт при КПД 45% (угля на кВт·ч на треть меньше, чем у старой ТЭС). Огромная станция, внутрь заходят через ворота машинного зала. Управление — с пульта в операторской на антресоли: питательные насосы → растопка → уголь → стопорный клапан → синхронизация. Уголь — конвейером, вода для градирни — трубой сзади (10 л/с, без неё половина мощности).',
  cat: 'power', kind: 'gen', size: [32, 24], height: 26, price: 380000,
  craft: [['steel_beam', 120], ['concrete', 300], ['steel_pipe', 80], ['turbine_blade', 24], ['motor', 16], ['transformer', 4], ['circuit', 30], ['glass', 60]],
  kw: KW, smog: 3.0, hp: 2600, outI: 28, walk: WALK, walkY: WALK_Y, walkCeil: 11, ctl: spec,
  walkLights: [[-8.6, Y0 + 10, 4.6], [-4.8, Y0 + 10, 9.4], [-1.0, Y0 + 10, 4.6], [2.8, Y0 + 10, 9.4], [6.6, Y0 + 10, 4.6], [-7, FL + 2.7, 10.4, 4], [-6, Y0 + 4.2, 1.6, 6], [3, Y0 + 4.2, 1.6, 6]],
  smoke: [[13.6, Y0 + 44.5, -1.0]],
  model: mk(model),
};
