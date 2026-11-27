// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Парогазовая установка (ПГУ): газовая турбина 500 кВт + котёл-утилизатор + паровая турбина 700 кВт = 1200 кВт
// на том же газе, что одна газовая турбина: горячий выхлоп ГТ (600 °C) кипятит воду в котле-утилизаторе.
// Конденсатор воздушный (градирня не нужна): вентиляторы на эстакаде. Станция 30×20 клеток: общий машинный зал
// (ГТ спереди, ПТ сзади, между ними операторская на антресоли), котёл-утилизатор с дымовой трубой и байпасной
// трубой, воздушный конденсатор, газорегуляторный пункт, два трансформатора.
// Пуск: газ → пуск ГТ (стартёр, розжиг на 600 об/мин) → синхронизация ГТ → шибер котла → давление → стопорный
// клапан ПТ (при включённых вентиляторах конденсатора) → синхронизация ПТ → набор нагрузки.
//
// План: клетка (i, j) = x ∈ [i-15, i-14], z ∈ [j-10, j-9]; зал — i 4..13, j 1..18.
import type { BDef } from '../../buildings';
import type { PlantBld, PlantIO, PlantSpec, DynPart, Control, ConsoleSpec } from '../../plant';
import { approach, clamp } from '../../plant';
import { C, pad, ladder, catwalk, pipe, elbow, motor, louver, column, plate, beacon } from '../../redo/kit';
import { E, mk, frame, wall, roof, trusses, stairs, chimney, transformer, gantry, shaftCoupling, railing, hazard, beam, bolts, type G } from './kit';
import { panelModel, panelParts, syncOff, type PanelSpec } from './panel';

const Y0 = 0.15, FL = Y0 + 4.0, TAU = Math.PI * 2;
const GA = Y0 + 1.2 + 1.1;      // ось ГТ
const SA = Y0 + 1.8 + 1.1;      // ось ПТ
const GZ = 5.5, SZ = -5.5;      // оси агрегатов по z

const WALK = (() => {
  const rows: string[] = [];
  for (let j = 0; j < 20; j++) {
    let r = '';
    for (let i = 0; i < 30; i++) {
      let ch = '#';
      if (j >= 1 && j <= 18 && i >= 4 && i <= 13) {
        ch = '.';
        if (j >= 3 && j <= 5 && i >= 5 && i <= 12) ch = '#';                         // стол паровой турбины
        if (j >= 14 && j <= 16 && i >= 5) ch = '#';                                   // стол газовой турбины (у западной стены — проход)
        if (j === 1 && i >= 4 && i <= 7) ch = '#';                                    // конденсатные насосы
        if (j === 6 && i === 9) ch = '#';                                             // стопорный клапан ПТ
        if (j >= 9 && j <= 11 && i <= 12) ch = j === 9 ? 'D' : 'A';                   // операторская
        if (j === 12 && i <= 12) ch = i === 4 ? '#' : 'A7654321'[i - 5];              // лестница
      } else if (j === 19 && i >= 7 && i <= 9) ch = '.';                              // ворота
      r += ch;
    }
    rows.push(r);
  }
  return rows;
})();
const WALK_Y: Record<string, number> = { A: 4.0, D: 4.85, '7': 3.5, '6': 3.0, '5': 2.5, '4': 2.0, '3': 1.5, '2': 1.0, '1': 0.5 };

interface St { gv: number; crank: number; flame: number; g_rpm: number; g_brk: number; hd: number; ex: number; hp: number; sv: number; s_rpm: number; s_brk: number; acc: number; vac: number; set: number; ph: number; sh1: number; sh2: number; fanA: number; dmp: number; smT: number; alarm: string; _pb: string; _pt: number; trend: number[]; trT: number; duct: number; agc: number; agT: number; foul: number; wash: number }
const st = (b: PlantBld): St => {
  const c = b.cfg;
  if (c.duct === undefined) Object.assign(c, { duct: 0, agc: 0, agT: 0, foul: 0, wash: 0 });
  if (c.g_rpm === undefined) Object.assign(c, { gv: 0, crank: 0, flame: 0, g_rpm: 0, g_brk: 0, hd: 0, ex: 0, hp: 0, sv: 0, s_rpm: 0, s_brk: 0, acc: 0, vac: 0, set: 2, ph: 0, sh1: 0, sh2: 0, fanA: 0, dmp: 0, smT: 0, alarm: '', _pb: '', _pt: 0, trend: [], trT: 0 });
  return c as St;
};
const GT = 500, STK = 700, KW = GT + STK, AUX = 30, GAS = 12;
const setK = (c: St) => c.set / 4;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const stCap = (c: St) => clamp((c.hp - 0.4) / 0.5, 0, 1) * c.vac;
/** дожиг: горелки в котле-утилизаторе — паровая турбина +25%, газа на 30% больше */
const ductOn = (c: St) => !!c.duct && c.dmp > 0.8 && c.flame > 0;
/** загрязнение компрессора ГТ пылью из воздуха: до −12% мощности ГТ */
const gtK = (c: St) => 1 - c.foul;

function tick(b: PlantBld, dt: number, io: PlantIO) {
  const c = st(b);
  c._pt = Math.max(0, c._pt - dt);
  // топливо: природный газ (12 л/с на полной), если газа нет — дизельное топливо (5 л/с)
  const fr = c.flame ? (c.g_brk ? 0.3 + 0.7 * setK(c) * (0.35 + 0.65 * io.load) : 0.25) : 0;
  let fuelOk = true;
  if (fr > 0 || (c.crank && c.g_rpm > 550)) {
    const need = Math.max(fr, 0.2) * GAS * dt * io.fuelMul * (ductOn(c) ? 1.3 : 1);
    const got = io.pull('gas', need);
    fuelOk = got >= need * 0.9 || io.pull('fuel', need * (5 / 12)) >= need * (5 / 12) * 0.9;
  }
  // пуск ГТ: стартёр крутит до 600 об/мин, розжиг, дальше турбина разгоняется сама
  if (c.crank && !c.flame) {
    c.g_rpm = approach(c.g_rpm, 3000, 90, dt);
    if (c.g_rpm > 600) { if (c.gv && fuelOk) { c.flame = 1; io.fx('click', -4.5, GA, GZ); } else { c.crank = 0; c.alarm = 'РОЗЖИГ НЕ УДАЛСЯ: НЕТ ГАЗА'; io.fx('alarm', -6, 5, -0.4); } }
  }
  if (c.flame && (!c.gv || !fuelOk)) { c.flame = 0; c.crank = 0; c.g_brk = 0; c.alarm = 'ПОГАСАНИЕ ФАКЕЛА ГТ'; io.fx('alarm', -6, 5, -0.4); }
  if (c.flame) { c.g_rpm = c.g_brk ? 3000 : approach(c.g_rpm, 3000, 160, dt); if (c.g_rpm >= 2950) c.crank = 0; }
  else if (!c.crank) c.g_rpm = approach(c.g_rpm, 0, 70, dt);
  c.ex = approach(c.ex, c.flame ? 0.45 + 0.55 * (c.g_brk ? setK(c) : 0.2) : 0, 0.08, dt);
  // котёл-утилизатор: шибер открыт — выхлоп идёт через котёл, закрыт — в байпасную трубу
  c.dmp = approach(c.dmp, c.hd ? 1 : 0, 0.25, dt);
  c.hp = approach(c.hp, c.ex * c.dmp, 0.012, dt);
  c.vac = approach(c.vac, c.acc ? 1 : 0, 0.12, dt);
  // компрессор ГТ: пыль оседает на лопатках, промывка (на остановленной или работающей ГТ) возвращает мощность
  if (c.flame) c.foul = Math.min(0.12, c.foul + dt / 6000);
  if (c.wash > 0) { c.wash -= dt; c.foul = Math.max(0, c.foul - dt * 0.006); }
  // АРЧМ: уставка следует за нехваткой мощности в сети
  if (c.agc && (c.g_brk || c.s_brk)) { c.agT += dt; if (c.agT > 4) { c.agT = 0; const need = Math.max(0, io.demand - io.supply) + AUX, tgt = clamp(Math.ceil((need / KW) * 4 + 0.1), 1, 4); if (tgt !== c.set) c.set += Math.sign(tgt - c.set); } }
  c.fanA = (c.fanA + dt * c.vac * 6) % TAU;
  // паровая турбина
  const sT = c.sv && c.hp > 0.4 ? 3000 : 0;
  c.s_rpm = c.s_brk ? 3000 : approach(c.s_rpm, sT, sT > c.s_rpm ? 100 : 60, dt);
  if (c.s_rpm > 200 && c.vac < 0.5) { Object.assign(c, { sv: 0, s_brk: 0, alarm: 'СОРВАН ВАКУУМ: ВКЛЮЧИТЕ ВЕНТИЛЯТОРЫ' }); io.fx('alarm', -6, 5, -0.4); }
  if (c.s_brk && c.hp < 0.35) { c.s_brk = 0; c.sv = 0; c.alarm = 'МАЛО ПАРА: ПТ ОТКЛЮЧЕНА'; }
  // синхроскоп показывает тот агрегат, который готов к включению
  const rpm = !c.g_brk && c.g_rpm > 2800 ? c.g_rpm : !c.s_brk && c.s_rpm > 2800 ? c.s_rpm : 3000;
  c.ph = (((c.ph + dt * ((rpm - 3000) / 35 + 0.4)) % TAU) + TAU) % TAU;
  c.sh1 = (c.sh1 + dt * (c.g_rpm / 3000) * 9) % TAU; c.sh2 = (c.sh2 + dt * (c.s_rpm / 3000) * 9) % TAU;
  // дым байпасной трубы, когда шибер закрыт
  if (c.flame && c.dmp < 0.5) { c.smT -= dt; if (c.smT <= 0) { c.smT = 0.35; io.fx('smoke', 1.0, Y0 + 13.5, 2.2); } }
  const gOut = c.g_brk ? GT * setK(c) * gtK(c) : 0, sOut = c.s_brk ? STK * stCap(c) * Math.max(0.25, setK(c)) * (ductOn(c) ? 1.25 : 1) : 0;
  b.out = c.g_brk || c.s_brk ? Math.max(0, gOut + sOut - AUX) : 0;
  b.dem = !(c.g_brk || c.s_brk) ? (c.crank ? 150 : c.gv || c.acc ? AUX : 0) : 0;
  b.working = c.flame > 0 || c.g_rpm > 60 || c.s_rpm > 60;
  if (c.alarm && c.g_brk && (c.s_brk || !c.sv)) c.alarm = '';
  c.trT += dt; if (c.trT > 2) { c.trT = 0; c.trend.push(b.out * (io.want ? io.load : 0)); if (c.trend.length > 90) c.trend.shift(); }
  b.status = c.g_brk ? `ГТ в сети${c.s_brk ? ' + ПТ в сети' : c.hp > 0.05 ? ` · котёл ${Math.round(c.hp * 130)} бар` : ''} · ${Math.round(b.out * io.load)}/${Math.round(b.out)} кВт` : c.flame ? `ГТ ${Math.round(c.g_rpm)} об/мин · ${c.g_rpm >= 2950 ? 'готова к синхронизации' : 'разгон'}` : c.crank ? `Пуск ГТ стартёром: ${Math.round(c.g_rpm)} об/мин` : 'Остановлена · пуск с пульта в операторской';
}

function act(b: PlantBld, id: string, io: PlantIO): string | null {
  const c = st(b); c._pb = id; c._pt = 0.3;
  io.fx(id === 'estop' ? 'clunk' : 'click', -6, 5, -0.4);
  switch (id) {
    case 'gas': c.gv ^= 1; return c.gv ? 'Отсечной клапан газа открыт: газ подан к камерам сгорания' : c.flame ? 'Газ перекрыт — факел погаснет' : 'Газ перекрыт';
    case 'crank':
      if (c.flame) return 'Газовая турбина уже работает';
      if (!c.gv) return 'Сначала откройте газ: без топлива розжига не будет';
      c.crank = 1; c.alarm = ''; return 'Пуск: стартёр раскручивает ротор, розжиг на 600 об/мин';
    case 'hrsg': c.hd ^= 1; return c.hd ? 'Шибер открыт: выхлоп ГТ идёт через котёл-утилизатор' : 'Шибер закрыт: выхлоп уходит в байпасную трубу';
    case 'st':
      if (!c.sv && c.hp < 0.4) return `Мало пара в котле-утилизаторе: ${Math.round(c.hp * 130)} бар, нужно 52`;
      if (!c.sv && c.vac < 0.6) return 'Нет вакуума в конденсаторе: включите вентиляторы воздушного конденсатора';
      c.sv ^= 1; return c.sv ? 'Стопорный клапан ПТ открыт: паровая турбина разгоняется' : 'Стопорный клапан ПТ закрыт';
    case 'acc': c.acc ^= 1; return c.acc ? 'Вентиляторы воздушного конденсатора пущены' : c.s_rpm > 200 ? 'Вентиляторы остановлены при работающей ПТ — вакуум сорвётся!' : 'Вентиляторы остановлены';
    case 'sync': {
      const gReady = !c.g_brk && c.flame && c.g_rpm >= 2950, sReady = !c.s_brk && c.sv && c.s_rpm >= 2950;
      if (!gReady && !sReady) { if (c.g_brk && c.s_brk) { c.g_brk = 0; c.s_brk = 0; return 'Оба генератора отключены от сети'; } return c.g_brk ? 'Паровая турбина не готова: разгоните её до 3000 об/мин' : 'Газовая турбина не готова: запустите и дождитесь 3000 об/мин'; }
      if (syncOff(c.ph) < 0.3) { if (gReady) c.g_brk = 1; else c.s_brk = 1; return gReady ? 'Синхронизация! Генератор ГТ в сети' : 'Синхронизация! Генератор ПТ в сети — ПГУ работает полным циклом'; }
      b.hp = Math.max(1, b.hp - 30); io.fx('spark', -9, GA, GZ); io.fx('alarm', -6, 5, -0.4);
      return 'Несинхронное включение: удар по валу! Жмите, когда стрелка синхроскопа вверху';
    }
    case 'up': c.set = Math.min(4, c.set + 1); return `Уставка ${pct(setK(c))} — ГТ ${Math.round(GT * setK(c))} кВт + ПТ по пару`;
    case 'dn': c.set = Math.max(1, c.set - 1); return `Уставка ${pct(setK(c))} — ГТ ${Math.round(GT * setK(c))} кВт + ПТ по пару`;
    case 'duct':
      if (!c.duct && !c.hd) return 'Дожиг работает только при открытом шибере: выхлоп должен идти через котёл';
      c.duct ^= 1; return c.duct ? 'Горелки дожига зажжены: пара больше, паровая турбина +25% (газа на 30% больше)' : 'Дожиг погашен';
    case 'agc': c.agc ^= 1; c.agT = 0; return c.agc ? 'АРЧМ включена: уставка сама следит за нехваткой мощности в сети' : 'АРЧМ отключена';
    case 'wash':
      if (c.wash > 0) return `Промывка идёт: ещё ${Math.ceil(c.wash)} с`;
      c.wash = 20; return `Промывка компрессора ГТ (20 с): моющий раствор смывает пыль с лопаток. Потеря мощности сейчас ${Math.round(c.foul * 100)}%`;
    case 'estop': Object.assign(c, { duct: 0, gv: 0, crank: 0, flame: 0, g_brk: 0, sv: 0, s_brk: 0, alarm: '' }); return 'АВАРИЙНЫЙ ОСТАНОВ: газ отсечён, клапаны закрыты, генераторы отключены';
  }
  return null;
}

function info(b: PlantBld): string[] {
  const c = st(b);
  return [
    `Газовая турбина: ${Math.round(c.g_rpm)} об/мин · ${c.flame ? 'факел горит' : 'не горит'} · ${c.g_brk ? 'в сети' : 'отключена'}`,
    `Котёл-утилизатор: шибер ${c.hd ? 'открыт' : 'закрыт'} · ${Math.round(c.hp * 130)} бар · выхлоп ${Math.round(c.ex * 620)} °C`,
    `Паровая турбина: ${Math.round(c.s_rpm)} об/мин · ${c.s_brk ? 'в сети' : 'отключена'} · вакуум ${pct(c.vac)}`,
    `Уставка ${pct(setK(c))} · выдаёт ${Math.round(b.out)} кВт · дожиг ${ductOn(c) ? 'горит' : 'нет'} · АРЧМ ${c.agc ? 'вкл' : 'выкл'}`,
    `Загрязнение компрессора: −${Math.round(c.foul * 100)}% мощности ГТ${c.wash > 0 ? ' · идёт промывка' : c.foul > 0.06 ? ' — пора промыть' : ''}`,
  ];
}

function mnemo(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number, t: number) {
  const c = st(b), s = W / 256;
  g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a4a60'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('ПГУ-1200 · МНЕМОСХЕМА', 10 * s, 16 * s);
  const box = (x: number, y: number, w: number, h: number, on: boolean, label: string) => { g.fillStyle = on ? '#1f5a3a' : '#2a3340'; g.fillRect(x * s, y * s, w * s, h * s); g.strokeStyle = on ? '#7fff90' : '#56606c'; g.strokeRect(x * s, y * s, w * s, h * s); g.fillStyle = '#e8f0f4'; g.fillText(label, (x + 3) * s, (y + h / 2 + 4) * s); };
  const flow = (x0: number, y0: number, x1: number, y1: number, on: boolean, col: string) => { g.strokeStyle = on ? col : '#3a4450'; g.lineWidth = 3 * s; g.setLineDash(on ? [6 * s, 5 * s] : []); g.lineDashOffset = -t * 20 * s; g.beginPath(); g.moveTo(x0 * s, y0 * s); g.lineTo(x1 * s, y1 * s); g.stroke(); g.setLineDash([]); };
  box(10, 28, 56, 26, c.flame > 0, 'ГТ'); box(10, 96, 56, 26, c.s_rpm > 60, 'ПТ'); box(100, 28, 56, 60, c.hp > 0.05, 'КУ'); box(186, 96, 60, 26, c.vac > 0.5, 'ВКУ');
  box(186, 28, 60, 26, c.g_brk + c.s_brk > 0, 'СЕТЬ');
  flow(66, 41, 100, 41, c.flame > 0 && c.dmp > 0.5, '#ff8a3a'); flow(128, 88, 66, 105, c.sv > 0, '#ff8a3a'); flow(66, 115, 186, 109, c.s_rpm > 60, '#5fd8ff'); flow(66, 34, 186, 34, c.g_brk > 0, '#ffd27a');
  g.fillStyle = '#ffd27a'; g.font = `${10 * s}px monospace`;
  g.fillText(`${Math.round(c.g_rpm)} об/мин`, 12 * s, 66 * s); g.fillText(`${Math.round(c.ex * 620)} °C`, 102 * s, 100 * s); g.fillText(`${Math.round(c.hp * 130)} бар`, 102 * s, 112 * s); g.fillText(`${Math.round(b.out)} кВт`, 190 * s, 68 * s);
  if (c.alarm && Math.floor(t * 2) % 2) { g.fillStyle = '#ff5050'; g.fillRect(8 * s, 128 * s, 240 * s, 16 * s); g.fillStyle = '#fff'; g.fillText('⚠ ' + c.alarm, 12 * s, 140 * s); }
}
function trend(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number) {
  const c = st(b), s = W / 256;
  g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1e3444'; g.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const y = 24 * s + ((H - 34 * s) * k) / 4; g.beginPath(); g.moveTo(10 * s, y); g.lineTo(W - 8 * s, y); g.stroke(); }
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText('МОЩНОСТЬ ПГУ, кВт · 3 мин', 10 * s, 16 * s);
  g.strokeStyle = '#7fff90'; g.lineWidth = 2.5 * s; g.beginPath();
  c.trend.forEach((v, i) => { const x = 10 * s + ((W - 18 * s) * i) / 89, y = H - 10 * s - ((H - 34 * s) * v) / KW; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  g.fillStyle = '#ffd27a'; g.textAlign = 'right'; g.fillText(`${Math.round(b.out)} / ${KW}`, W - 10 * s, 30 * s); g.textAlign = 'left';
}

// ───────────── модель ─────────────
const PANEL: PanelSpec = {
  x0: -10.9, x1: -2.15, z: -0.45, fl: FL,
  levers: [
    { id: 'gas', label: 'Отсечной клапан газа', x: -10.4, on: (b) => !!st(b).gv, knob: C.HAZ },
    { id: 'hrsg', label: 'Шибер котла-утилизатора', x: -9.8, on: (b) => !!st(b).hd },
    { id: 'acc', label: 'Вентиляторы воздушного конденсатора', x: -9.2, on: (b) => !!st(b).acc },
    { id: 'st', label: 'Стопорный клапан паровой турбины', x: -8.6, on: (b) => !!st(b).sv, knob: C.RED },
    { id: 'duct', label: 'Дожиг в котле-утилизаторе', x: -8.0, on: (b) => !!st(b).duct, knob: C.HAZ },
    { id: 'agc', label: 'АРЧМ (автомат мощности)', x: -7.4, on: (b) => !!st(b).agc, knob: C.GREEN_D },
  ],
  buttons: [
    { id: 'wash', label: 'Промывка компрессора ГТ', x: -5.35, col: C.WHITE, hint: (b) => (st(b).wash > 0 ? `идёт, ещё ${Math.ceil(st(b).wash)} с` : `смыть пыль с лопаток (−${Math.round(st(b).foul * 100)}%)`), lamp: [C.WARN, (b) => st(b).wash > 0] },
    { id: 'crank', label: 'Пуск газовой турбины', x: -4.85, col: C.OK, hint: (b) => (st(b).flame ? 'турбина уже работает' : 'стартёр → розжиг на 600 об/мин'), lamp: [C.WARN, (b) => !!st(b).flame] },
    { id: 'sync', label: 'Синхронизация генератора', x: -4.35, col: C.GREEN_D, hint: () => 'включить в сеть ГТ или ПТ (стрелка синхроскопа вверху)', lamp: [C.ALARM, (b) => !!(st(b).g_brk || st(b).s_brk)] },
    { id: 'dn', label: 'Мощность −', x: -3.85, col: C.BLUE, hint: (b) => `уставка ${pct(setK(st(b)))} → ${pct(Math.max(1, st(b).set - 1) / 4)}` },
    { id: 'up', label: 'Мощность +', x: -3.4, col: C.BLUE, hint: (b) => `уставка ${pct(setK(st(b)))} → ${pct(Math.min(4, st(b).set + 1) / 4)}` },
    { id: 'estop', label: 'АВАРИЙНЫЙ ОСТАНОВ', x: -2.75, col: C.RED, big: true, hint: () => 'остановить всё немедленно' },
  ],
  dials: [
    { x: -10.1, f: (b) => st(b).g_rpm / 3600 }, { x: -9.35, f: (b) => st(b).ex, red: 0.9 }, { x: -8.6, f: (b) => st(b).hp, red: 0.92 },
    { x: -7.85, f: (b) => st(b).s_rpm / 3600 }, { x: -7.1, f: (b) => b.out / KW, red: 0.95 },
  ],
  sync: { x: -6.3, ang: (b) => st(b).ph, ok: (b) => { const c = st(b); return ((!c.g_brk && c.g_rpm > 2950) || (!c.s_brk && c.s_rpm > 2950)) && syncOff(c.ph) < 0.3; } },
  alarm: [-2.75, (b, t) => !!st(b).alarm && Math.floor(t * 3) % 2 === 0],
  setpoint: [-3.62, (b) => (st(b).set - 1) / 3],
  monitors: [-9.0, -5.3],
  pressed: (b, id) => st(b)._pb === id && st(b)._pt > 0,
};

/** Машинный зал: ГТ спереди, ПТ сзади, операторская посередине на антресоли. */
function hall(g: G) {
  const x0 = -11.5, x1 = -0.5, z0 = -9.5, z1 = 9.5, H = 10;
  g.box((x0 + x1) / 2, Y0, 0, x1 - x0, 0.04, z1 - z0, E.FLOOR);
  for (let z = -9; z <= 9; z += 1.5) g.box((x0 + x1) / 2, Y0 + 0.04, z, x1 - x0, 0.005, 0.02, C.CONC_D);
  wall(g, 'x', z1, x0, x1, Y0, H, 1, { win: [[5.4, 2.2]], doors: [[-6.5, 3.0, 4.2]] });
  wall(g, 'x', z0, x0, x1, Y0, H, -1, { win: [[5.4, 2.2]] });
  wall(g, 'z', x0, z0, z1, Y0, H, -1, { win: [[5.4, 2.2]] });
  wall(g, 'z', x1, z0, z1, Y0, H, 1, { win: [[6.6, 1.6]] });
  for (let z = z0; z <= z1 + 0.01; z += 3.8) for (const x of [x0, x1]) g.box(x, Y0, z, 0.35, H, 0.35, C.STEEL_D);
  roof(g, x0, x1, z0, z1, Y0 + H);
  for (let z = z0 + 1.9; z < z1; z += 3.8) { g.box((x0 + x1) / 2, Y0 + H - 1.2, z, x1 - x0, 0.14, 0.14, C.STEEL_D); g.box((x0 + x1) / 2, Y0 + H - 0.16, z, x1 - x0, 0.14, 0.14, C.STEEL_D); for (let k = 0; k <= 5; k++) { const x = x0 + ((x1 - x0) * k) / 5; g.box(x, Y0 + H - 1.06, z, 0.08, 0.9, 0.08, C.STEEL_D); if (k < 5) beam(g, [x, Y0 + H - 1.06, z], [x0 + ((x1 - x0) * (k + 1)) / 5, Y0 + H - 0.16, z], 0.07, C.STEEL_D); } }
  // подкрановые пути вдоль z
  for (const x of [x0 + 0.45, x1 - 0.45]) { g.box(x, Y0 + 7.6, 0, 0.35, 0.5, z1 - z0, C.STEEL_D); g.box(x, Y0 + 8.1, 0, 0.12, 0.08, z1 - z0, C.STEEL_L); }
  for (let z = -8; z <= 8; z += 4) for (const x of [-9.5, -2.5]) { g.box(x, Y0 + 8.6, z, 0.9, 0.16, 0.4, C.STEEL_D); g.box(x, Y0 + 8.56, z, 0.8, 0.04, 0.32, C.LAMP); }
  hazard(g, -6.5, Y0 + 0.01, z1 - 0.2, 3, true, 0.03);
  g.box(-6.5, Y0 + 4.25, z1 + 0.3, 3.3, 0.5, 0.5, C.STEEL_D);
  plate(g, -6, Y0 + 8.4, z1 + 0.09, 3.0, 0.6, E.BLUEG);
}

/** Газотурбинная установка: генератор, компрессор, камеры сгорания, турбина, диффузор в котёл; КВОУ на крыше. */
function gasTurbine(g: G) {
  const top = Y0 + 1.2;
  g.box(-5.4, Y0, GZ, 9.6, 1.2, 3.0, C.CONC);
  // генератор ГТ (на западном конце; между ним и стеной — проход)
  g.box(-9.1, top, GZ, 1.8, GA - top - 0.6, 2.0, E.GEN); g.cyl(-9.1, GA, GZ, 1.05, 1.8, E.GEN, 18, 'x');
  for (const x of [-10.0, -8.2]) g.cyl(x, GA, GZ, 0.85, 0.15, C.STEEL_D, 16, 'x');
  louver(g, -9.1, GA + 0.6, GZ + 1.06, 1.0, 0.4);
  hazard(g, -10.5, Y0 + 0.01, GZ, 2.9, false, 0.03);
  // компрессор: сужающийся корпус с фланцами ступеней
  for (let k = 0; k < 6; k++) { const x = -7.45 + k * 0.5, r = 0.95 - k * 0.04; g.cyl(x, GA, GZ, r, 0.5, E.ALU, 18, 'x'); g.cyl(x - 0.25, GA, GZ, r + 0.04, 0.05, C.STEEL_D, 18, 'x'); }
  g.cyl(-7.85, GA, GZ, 1.15, 0.3, E.ALU, 18, 'x');                                         // входной коллектор
  // камеры сгорания по кругу (8 штук, наклонные трубы)
  g.cyl(-4.5, GA, GZ, 1.05, 1.0, C.STEEL, 18, 'x');
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, y = GA + Math.cos(a) * 1.15, z = GZ + Math.sin(a) * 1.15; g.cyl(-4.5, y, z, 0.17, 1.2, C.STEEL_L, 10, 'x'); g.box(-4.95, y - 0.04, z, 0.1, 0.08, 0.08, C.BRASS); }
  // турбина и выхлопной диффузор (расширяется к стене)
  g.cyl(-3.3, GA, GZ, 1.0, 1.4, C.STEEL, 18, 'x');
  for (let k = 0; k < 4; k++) { const x = -2.5 + k * 0.5, r = 1.05 + k * 0.15; g.cyl(x + 0.25, GA, GZ, r, 0.5, C.STEEL_L, 18, 'x'); g.cyl(x, GA, GZ, r + 0.03, 0.04, C.STEEL_D, 18, 'x'); }
  // опоры ГТ
  for (const x of [-7.2, -4.5, -2.8]) g.box(x, top, GZ, 0.4, GA - top - 0.8, 1.6, C.STEEL_D);
  // газовый коллектор к камерам: вдоль стены над проходом и вниз к кольцу
  pipe(g, [-11.4, Y0 + 3.2, 3.6], [-4.5, Y0 + 3.2, 3.6], 0.08, C.HAZ, true);
  elbow(g, -4.5, Y0 + 3.2, 3.6, 0.08, C.HAZ); pipe(g, [-4.5, GA + 1.2, 3.6], [-4.5, Y0 + 3.2, 3.6], 0.08, C.HAZ, false); pipe(g, [-4.5, GA + 1.2, 3.6], [-4.5, GA + 1.2, GZ - 0.3], 0.08, C.HAZ, false);
  // воздухозаборный короб от КВОУ на крыше к входному коллектору
  g.box(-7.85, GA + 0.95, GZ, 0.7, Y0 + 10 - GA - 0.95, 1.9, E.CLAD_D);
  // КВОУ (комплексное воздухоочистительное устройство) на крыше
  g.box(-7.85, Y0 + 10.25, GZ, 4.2, 3.2, 4.2, E.CLAD);
  for (let y = Y0 + 10.6; y < Y0 + 13.2; y += 0.7) for (const s of [-1, 1]) g.box(-7.85, y, GZ + s * 2.15, 3.9, 0.45, 0.25, E.CLAD_L, { rotX: s * 0.5 });   // козырьки-жалюзи
  g.box(-7.85, Y0 + 13.45, GZ, 4.4, 0.12, 4.4, E.ROOF);
  ladder(g, -10.05, GZ - 1.7, Y0 + 10.25, 3.2, Math.PI);
  // переходный короб из зала в котёл (за стеной)
  for (let k = 0; k < 3; k++) { const x = -0.2 + k * 0.6, h = 3.0 + k * 1.5, w = 3.0 + k * 1.0; g.box(x, GA - h / 2, GZ + 0.5, 0.62, h, w, C.STEEL_L); }
}

/** Паровая турбина с генератором, конденсат и выхлоп в воздушный конденсатор. */
function steamTurbine(g: G) {
  const top = Y0 + 1.8;
  g.box(-6.0, Y0, SZ, 8.2, 1.8, 3.0, C.CONC);
  for (let x = -9.6; x <= -2.4; x += 1.8) g.box(x, Y0 + 0.2, SZ - 1.52, 0.5, 1.2, 0.04, C.SOOT);
  g.box(-8.75, top, SZ, 2.5, SA - top - 0.6, 2.0, E.GEN); g.cyl(-8.75, SA, SZ, 1.05, 2.5, E.GEN, 18, 'x');
  for (const x of [-10.0, -7.5]) g.cyl(x, SA, SZ, 0.85, 0.15, C.STEEL_D, 16, 'x');
  g.box(-5.9, top, SZ, 2.0, SA - top - 0.5, 1.6, C.STEEL_D); g.cyl(-5.9, SA, SZ, 0.9, 2.0, E.TURB, 16, 'x');
  g.box(-5.9, SA - 0.04, SZ, 2.06, 0.08, 1.92, C.STEEL_D);
  bolts(g, -6.8, SA + 0.04, SZ + 0.95, -5.0, SA + 0.04, SZ + 0.95, 8, 'y');
  g.box(-3.3, top, SZ, 2.4, SA - top, 2.8, E.TURB_D); g.cyl(-3.3, SA, SZ, 1.35, 2.4, E.TURB, 16, 'x');
  g.box(-3.3, SA - 0.05, SZ, 2.5, 0.1, 2.9, C.STEEL_D);
  // выхлоп ПТ вверх и через восточную стену к воздушному конденсатору
  pipe(g, [-3.3, SA + 1.2, SZ], [-3.3, Y0 + 7.0, SZ], 0.75, C.STEEL_L, true);
  elbow(g, -3.3, Y0 + 7.0, SZ, 0.75, C.STEEL_L);
  pipe(g, [-3.3, Y0 + 7.0, SZ], [1.9, Y0 + 7.0, SZ], 0.75, C.STEEL_L, true);
  // свежий пар из котла-утилизатора: из западного торца котла, вдоль зала снаружи, через стену к стопорному клапану ПТ
  pipe(g, [0.3, Y0 + 6.0, 4.4], [0.95, Y0 + 6.0, 4.4], 0.18, C.INS, true);
  pipe(g, [0.3, Y0 + 6.0, -3.0], [0.3, Y0 + 6.0, 4.4], 0.18, C.INS, true); elbow(g, 0.3, Y0 + 6.0, 4.4, 0.18, C.INS); elbow(g, 0.3, Y0 + 6.0, -3.0, 0.18, C.INS);
  for (const z of [-1.5, 1.5]) g.box(0.3, Y0, z, 0.2, 5.85, 0.2, C.STEEL_D);
  pipe(g, [-5.9, Y0 + 6.0, -3.0], [0.3, Y0 + 6.0, -3.0], 0.18, C.INS, true);
  elbow(g, -5.9, Y0 + 6.0, -3.0, 0.18, C.INS); pipe(g, [-5.9, SA + 0.9, -3.0], [-5.9, Y0 + 6.0, -3.0], 0.18, C.INS, false);
  g.cyl(-5.9, SA + 0.3, -3.6, 0.28, 0.9, C.STEEL, 12, 'y'); g.box(-5.9, SA + 1.2, -3.6, 0.45, 0.45, 0.45, E.YEL);
  pipe(g, [-5.9, SA + 0.5, -3.6], [-5.9, SA + 0.5, SZ + 0.9], 0.14, C.STEEL, true);
  // конденсатные насосы у задней стены
  for (const x of [-9.5, -7.8]) { g.box(x, Y0, -8.6, 1.0, 0.25, 0.7, C.CONC_D); g.cyl(x - 0.2, Y0 + 0.25, -8.6, 0.25, 0.7, E.BLUEG, 12, 'y'); motor(g, x - 0.2, Y0 + 1.25, -8.6, 0.22, 0.45, 'z', C.GREEN_D); }
}

/** Операторская на антресоли между турбинами: стекло к ПТ (сзади) и к ГТ (спереди), лестница. */
function controlRoom(g: G) {
  const xa = -11.0, xb = -2.0, z0 = -1.0, z1 = 2.0;
  g.box((xa + xb) / 2, Y0, (z0 + z1) / 2, xb - xa, FL - Y0 - 0.2, z1 - z0, C.BRICK);
  for (let x = xa + 0.8; x < xb - 0.5; x += 1.6) { louver(g, x, Y0 + 2.2, z0 - 0.01, 0.7, 0.5); }
  g.box((xa + xb) / 2, FL - 0.2, (z0 + z1) / 2, xb - xa + 0.2, 0.2, z1 - z0 + 0.1, C.CONC);
  g.box((xa + xb) / 2, FL, (z0 + z1) / 2 + 0.4, xb - xa - 0.2, 0.02, z1 - z0 - 0.9, E.TILE);
  // остекление с обеих сторон
  // к паровой турбине: стекло над подоконником
  g.box((xa + xb) / 2, FL, z0 + 0.05, xb - xa, 0.85, 0.1, E.CLAD_D); g.box((xa + xb) / 2, FL + 0.85, z0 + 0.05, xb - xa, 1.35, 0.04, C.GLASS);
  for (let x = xa; x <= xb + 0.01; x += 1.5) g.box(x, FL + 0.85, z0 + 0.05, 0.08, 2.0, 0.1, C.STEEL_D);
  // к газовой турбине: дверь над верхом лестницы (x −10…−9), по бокам подоконник и стекло
  const zf = z1 - 0.05;
  for (const [a, b2] of [[xa, -10.0], [-9.0, xb]] as const) { g.box((a + b2) / 2, FL, zf, b2 - a, 0.95, 0.1, E.CLAD_D); g.box((a + b2) / 2, FL + 0.95, zf, b2 - a, 1.25, 0.04, C.GLASS); }
  for (let x = -9.0; x <= xb + 0.01; x += 1.4) g.box(x, FL + 0.95, zf, 0.08, 2.0, 0.1, C.STEEL_D);
  g.box(-10.0, FL, zf, 0.1, 2.9, 0.14, C.STEEL_D); g.box(-9.0, FL, zf, 0.1, 2.9, 0.14, C.STEEL_D); g.box(-9.5, FL + 2.2, zf, 1.0, 0.7, 0.1, E.CLAD);
  for (const z of [z0 + 0.05, zf]) g.box((xa + xb) / 2, FL + 2.8, z, xb - xa, 0.1, 0.14, C.STEEL_D);
  g.box(xb, FL, (z0 + z1) / 2, 0.14, 2.9, z1 - z0, E.CLAD);                      // восточная стена
  g.box((xa + xb) / 2, FL + 2.9, (z0 + z1) / 2, xb - xa, 0.12, z1 - z0, E.CLAD_L);
  for (let x = -10; x < -2.5; x += 1.8) g.box(x, FL + 2.86, 0.9, 0.9, 0.04, 0.3, C.LAMP);
  panelModel(g, PANEL);
  for (const x of [-9.3, -5.6]) { g.cyl(x, FL, 0.6, 0.25, 0.05, C.DARK, 8, 'y'); g.cyl(x, FL + 0.05, 0.6, 0.04, 0.4, C.CHROME, 6, 'y'); g.box(x, FL + 0.45, 0.6, 0.48, 0.08, 0.45, E.DESK); g.box(x, FL + 0.5, 0.82, 0.46, 0.5, 0.06, E.DESK); }
  stairs(g, -2.0, 2.5, Y0, 8, -1, 0.95);
}

/** Котёл-утилизатор (горизонтальный, три давления), барабаны, байпасная труба, главная дымовая труба. */
function hrsg(g: G) {
  const x0 = 0.6, x1 = 11.4, z0 = 2.8, z1 = 8.8, H = 14;
  frame(g, x0, x1, z0, z1, Y0, Y0 + H, 4, 2, 4, C.STEEL_D, 0.3);
  g.box((x0 + x1) / 2, Y0 + 0.6, (z0 + z1) / 2, x1 - x0 - 0.2, H - 0.6, z1 - z0 - 0.2, E.CLAD_L);
  for (let x = x0 + 0.5; x < x1; x += 0.7) for (const z of [z0 + 0.09, z1 - 0.09]) g.box(x, Y0 + 0.6, z, 0.08, H - 0.6, 0.06, E.CLAD, { shade: 0.88 });
  for (const y of [Y0 + 4, Y0 + 8, Y0 + 12]) for (const z of [z0 + 0.08, z1 - 0.08]) g.box((x0 + x1) / 2, y, z, x1 - x0 - 0.2, 0.25, 0.08, C.STEEL_D);
  // секции: подписи пакетов (пароперегреватель, испаритель, экономайзер) — люки
  for (const [x, label] of [[2.4, 'ПП'], [6.0, 'И'], [9.6, 'Э']] as const) { label; g.box(x, Y0 + 2.0, z1 + 0.02, 0.8, 1.0, 0.06, C.STEEL_D); g.box(x, Y0 + 2.1, z1 + 0.06, 0.6, 0.8, 0.02, C.STEEL); }
  // барабаны высокого и низкого давления на крыше
  g.box((x0 + x1) / 2, Y0 + H, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, E.ROOF);
  for (const [z, r, L] of [[4.4, 0.65, 6.5], [7.2, 0.5, 5.0]] as const) {
    for (const x of [3.6, 8.2]) g.box(x, Y0 + H + 0.2, z, 0.3, 0.55, r * 1.6, C.STEEL_D);
    g.cyl(5.9, Y0 + H + 0.75 + r, z, r, L, C.STEEL, 16, 'x');
    for (const x of [4.0, 5.2, 6.6, 7.8]) pipe(g, [x, Y0 + H + 0.2, z], [x, Y0 + H + 0.75 + r * 0.3, z], 0.08, C.STEEL_D, false);
    // предохранительные клапаны с глушителями
    for (const x of [4.5, 7.3]) { pipe(g, [x, Y0 + H + 0.75 + r * 1.8, z], [x, Y0 + H + 3.4, z], 0.06, C.STEEL, false); g.cyl(x, Y0 + H + 3.4, z, 0.14, 0.6, C.STEEL_D, 10, 'y'); }
  }
  catwalk(g, (x0 + x1) / 2, Y0 + H + 0.21, 5.8, x1 - x0 - 0.4, 0.8); railing(g, x0 + 0.2, z1 - 0.1, x1 - 0.2, z1 - 0.1, Y0 + H + 0.2, C.HAZ); railing(g, x0 + 0.2, z0 + 0.1, x1 - 0.2, z0 + 0.1, Y0 + H + 0.2, C.HAZ);
  // лестничная башня у восточного торца
  for (let y = Y0 + 3.5; y < Y0 + H; y += 3.5) { catwalk(g, x1 + 0.5, y, 3.6, 0.9, 1.4); railing(g, x1 + 0.95, 2.9, x1 + 0.95, 4.3, y, C.HAZ); for (const z of [3.0, 4.2]) beam(g, [x1, y - 0.7, z], [x1 + 0.9, y - 0.05, z], 0.06, C.STEEL_D); }
  ladder(g, x1 + 0.45, 4.1, Y0, H, 0);
  // выход в дымовую трубу
  g.box(x1 + 0.35, Y0 + 8.5, 6.3, 0.9, 4.5, 2.4, E.CLAD_L);
  chimney(g, 13.3, 6.3, Y0, 30, 1.15, 0.85);
  // байпасная труба с шибером на входе (у западного торца, со стороны ворот)
  g.box(1.1, Y0 + 1.0, 1.95, 1.4, 4.0, 1.5, C.STEEL_L);                      // шиберный короб
  g.box(1.1, Y0 + 0.0, 1.95, 1.0, 1.0, 1.0, C.STEEL_D);
  g.cyl(1.1, Y0 + 5.0, 1.95, 0.6, 8.6, C.STEEL_L, 14, 'y'); g.cyl(1.1, Y0 + 13.6, 1.95, 0.64, 0.2, C.STEEL_D, 14, 'y');
  for (let y = Y0 + 7; y < Y0 + 13; y += 2) g.cyl(1.1, y, 1.95, 0.63, 0.06, C.STEEL_D, 14, 'y');
  g.box(1.1, Y0 + 2.6, 2.75, 0.5, 0.5, 0.25, E.YEL);                         // привод шибера
  g.box(0.9, Y0 + 1.0, 3.1, 0.8, 3.6, 0.9, C.STEEL_L);                        // отвод от переходного короба к шиберу
}

/** Воздушный конденсатор: эстакада, вентиляторная палуба, А-образные теплообменники, ветровые стенки. */
function acc(g: G) {
  const x0 = 2.8, x1 = 14.4, z0 = -9.4, z1 = -1.6, Hd = Y0 + 8.0;
  for (const x of [x0, (x0 * 2 + x1) / 3, (x0 + x1 * 2) / 3, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) { g.box(x, Y0, z, 0.6, 0.3, 0.6, C.CONC_D); g.box(x, Y0 + 0.3, z, 0.32, Hd - Y0 - 0.3, 0.32, C.STEEL_D); }
  for (const z of [z0, z1]) for (let k = 0; k < 3; k++) { const xa = x0 + ((x1 - x0) * k) / 3, xb = x0 + ((x1 - x0) * (k + 1)) / 3; beam(g, [xa, Y0 + 0.3, z], [xb, Hd - 0.4, z], 0.12, C.STEEL_D); }
  // палуба с кольцами вентиляторов
  g.box((x0 + x1) / 2, Hd - 0.4, (z0 + z1) / 2, x1 - x0 + 0.4, 0.4, z1 - z0 + 0.4, C.STEEL_D);
  for (const fx of [4.75, 8.6, 12.45]) for (const fz of [-7.5, -3.5]) { g.cyl(fx, Hd - 0.42, fz, 1.6, 0.6, C.STEEL, 20, 'y'); g.cyl(fx, Hd - 1.2, fz, 0.3, 0.8, C.GREEN_D, 10, 'y'); }  // обечайка и мотор-редуктор под ней
  // А-рамы: две наклонные панели труб к верхнему коллектору на каждой линии
  for (const zr of [-7.5, -3.5]) {
    for (const s of [-1, 1]) { const a: [number, number, number] = [x0 + 0.2, Hd, zr + s * 1.8], b: [number, number, number] = [x0 + 0.2, Hd + 3.6, zr + s * 0.25]; for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.8) beam(g, [x, a[1], a[2]], [x, b[1], b[2]], 0.12, 0x6f8a9a); void b; }
    pipe(g, [1.9, Hd + 3.8, zr], [x1 - 0.1, Hd + 3.8, zr], 0.4, C.STEEL_L, true);
  }
  // ветровые стенки по периметру
  for (const [ax, c, a0, a1] of [['x', z0, x0, x1], ['x', z1, x0, x1], ['z', x0, z0, z1], ['z', x1, z0, z1]] as const) ax === 'x' ? g.box((a0 + a1) / 2, Hd, c, a1 - a0, 4.4, 0.08, E.CLAD) : g.box(c, Hd, (a0 + a1) / 2, 0.08, 4.4, a1 - a0, E.CLAD);
  for (let x = x0 + 0.6; x < x1; x += 0.6) for (const z of [z0 - 0.05, z1 + 0.05]) g.box(x, Hd, z, 0.05, 4.4, 0.04, E.CLAD_D);
  // распределительный коллектор: вход выхлопа ПТ (x 1.9, z −5.5) → на обе линии
  pipe(g, [1.9, Y0 + 7.0, -5.5], [1.9, Hd + 3.8, -5.5], 0.75, C.STEEL_L, true);
  elbow(g, 1.9, Hd + 3.8, -5.5, 0.75, C.STEEL_L);
  pipe(g, [1.9, Hd + 3.8, -7.5], [1.9, Hd + 3.8, -3.5], 0.55, C.STEEL_L, true);
  // бак конденсата под эстакадой с насосом
  g.cyl(5.5, Y0 + 0.4, -5.5, 0.8, 3.0, C.STEEL_L, 14, 'x'); for (const x of [4.6, 6.4]) g.box(x, Y0, -5.5, 0.3, 0.45, 1.2, C.STEEL_D);
  ladder(g, x1 + 0.3, -5.5, Y0, Hd + 4.4 - Y0, Math.PI / 2);
}

/** Западная полоса: газорегуляторный пункт, два трансформатора с токопроводами. */
function westStrip(g: G) {
  // ГРП: штуцер ввода газа у задней кромки, фильтры, регулятор, на ограждённой площадке
  pipe(g, [-14.5, Y0 + 0.6, -9.95], [-14.5, Y0 + 0.6, -8.5], 0.1, C.HAZ, true);
  for (const z of [-8.0, -6.8]) { g.box(-14.0, Y0, z, 0.9, 0.2, 0.9, C.CONC_D); g.cyl(-14.0, Y0 + 0.2, z, 0.32, 1.6, C.HAZ, 12, 'y'); g.cone(-14.0, Y0 + 1.8, z, 0.32, 0.2, C.HAZ, 12, 0, 0.1); }
  pipe(g, [-14.5, Y0 + 0.6, -8.5], [-14.5, Y0 + 0.6, -6.0], 0.1, C.HAZ, false);
  pipe(g, [-14.5, Y0 + 0.6, -6.0], [-12.6, Y0 + 0.6, -6.0], 0.1, C.HAZ, true);
  g.box(-13.1, Y0, -6.0, 0.6, 0.9, 0.5, C.STEEL_D); g.cyl(-13.1, Y0 + 0.95, -6.0, 0.18, 0.3, C.RED, 10, 'y');
  // газопровод вдоль зала на эстакаде к вводу у ГТ
  pipe(g, [-12.6, Y0 + 3.2, -6.0], [-12.6, Y0 + 3.2, 3.6], 0.08, C.HAZ, true); pipe(g, [-12.6, Y0 + 0.6, -6.0], [-12.6, Y0 + 3.2, -6.0], 0.08, C.HAZ, false);
  pipe(g, [-12.6, Y0 + 3.2, 3.6], [-11.5, Y0 + 3.2, 3.6], 0.08, C.HAZ, true);
  for (const z of [-5.2, -1.0, 2.5]) g.box(-12.6, Y0, z, 0.12, 3.1, 0.12, C.STEEL_D);
  for (const [z, s] of [[-3.6, 0.8], [6.3, 0.8]] as const) {
    transformer(g, -13.4, z, Y0, s);
    g.box(-12.1, Y0 + 2.0, z, 1.2, 0.45, 0.45, E.ALU); g.box(-12.4, Y0, z - 0.8, 0.2, 2.0, 0.2, C.STEEL_D);
  }
  gantry(g, -13.4, 9.0, Y0, 2.6, 6.0, true);
  for (const [a, b] of [[[-14.9, -9.8], [-12.2, -9.8]], [[-14.9, -9.8], [-14.9, -5.2]]] as const) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.2); for (let i = 0; i <= n; i++) g.box(a[0] + ((b[0] - a[0]) * i) / n, Y0, a[1] + ((b[1] - a[1]) * i) / n, 0.05, 1.5, 0.05, C.STEEL_D); }
}

function model(g: G) {
  pad(g, 29.9, 19.9, Y0, C.CONC_D);
  for (let x = -14; x < 15; x += 3) g.box(x, Y0, 0, 0.03, 0.004, 19.8, C.CONC);
  hall(g); gasTurbine(g); steamTurbine(g); controlRoom(g); hrsg(g); acc(g); westStrip(g);
}

const parts: DynPart[] = [];
const P = (p: DynPart) => { parts.push(p); return p; };
// валы: ГТ (между генератором и компрессором), ПТ (между генератором и ЦВД)
P({ geo: mk((g) => shaftCoupling(g, 0.38, 0.3)), at: [-8.1, GA, GZ], axis: 'x', pose: (b) => st(b).sh1 });
P({ geo: mk((g) => shaftCoupling(g, 0.38, 0.4)), at: [-7.2, SA, SZ], axis: 'x', pose: (b) => st(b).sh2 });
P({ geo: mk((g) => shaftCoupling(g, 0.38, 0.4)), at: [-4.75, SA, SZ], axis: 'x', pose: (b) => st(b).sh2 + 1 });
// пламя в смотровых окнах камер сгорания
for (let k = 0; k < 8; k += 2) { const a = (k / 8) * TAU; P({ geo: mk((g) => g.cyl(0, 0, 0, 0.07, 0.03, C.FIRE, 8, 'x')), at: [-5.1, GA + Math.cos(a) * 1.15, GZ + Math.sin(a) * 1.15], glow: true, pose: (b, t) => [0, 0, !!st(b).flame && Math.sin(t * 17 + k) > -0.6] }); }
// вентиляторы воздушного конденсатора (видно издалека)
for (const fx of [4.75, 8.6, 12.45]) for (const fz of [-7.5, -3.5]) P({ geo: mk((g) => { g.cyl(0, -0.05, 0, 0.3, 0.2, C.STEEL_D, 10, 'y'); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.box(Math.cos(a) * 0.75, 0.02, Math.sin(a) * 0.75, 1.2, 0.04, 0.26, C.STEEL_L, { rotY: -a, cy: true }); } }), at: [fx, Y0 + 7.9, fz], axis: 'y', far: true, pose: (b) => st(b).fanA + fx });
// шибер байпаса: лопатка поворачивается
P({ geo: mk((g) => g.box(0, 0, 0, 1.2, 0.04, 1.3, C.STEEL_D, { cy: true })), at: [1.1, Y0 + 4.2, 1.95], axis: 'x', pose: (b) => (1 - st(b).dmp) * 1.4 });
// мостовой кран вдоль зала
P({ geo: mk((g) => {
  g.box(0, 0, 0, 10.4, 0.6, 0.45, E.YEL); g.box(0, 0, 0.8, 10.4, 0.6, 0.45, E.YEL);
  for (const s of [-1, 1]) { g.box(s * 5.0, -0.1, 0.4, 0.5, 0.5, 1.5, E.YEL); g.box(s * 5.0, -0.2, 0.4, 0.3, 0.12, 1.3, C.DARK); }
  hazard(g, 0, 0.62, 0.4, 10, true, 0.03);
  g.box(-1.5, 0.6, 0.4, 1.2, 0.7, 1.3, E.YEL); g.cyl(-1.5, 0.2, 0.4, 0.03, 2.0, C.STEEL_D, 4, 'y'); g.box(-1.5, -1.9, 0.4, 0.3, 0.3, 0.2, C.STEEL_D);
}), at: [-6.0, Y0 + 8.2, -8.6], move: [0, 0, 5.8], far: true, pose: (b, t) => [0, 0.5 - 0.5 * Math.cos(t * 0.04 + b.uid)] });
// огни на дымовой трубе
for (const a of [0, Math.PI]) P({ geo: mk((g) => beacon(g, 0, 0, 0)), at: [13.3 + Math.cos(a) * 0.85, Y0 + 30.25, 6.3 + Math.sin(a) * 0.85], glow: true, far: true, pose: (b, t) => [0, 0, Math.sin(t * 3 + a) > 0] });
// шток стопорного клапана ПТ
P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.04, 0.5, C.CHROME, 8, 'y'); g.box(0, 0.5, 0, 0.18, 0.06, 0.18, C.STEEL_D); }), at: [-5.9, SA + 1.65, -3.6], move: [0, 0.3, 0], pose: (b) => [0, st(b).sv ? 1 : 0] });
const pp = panelParts(PANEL);
parts.push(...pp.parts);
const controls: Control[] = pp.controls;

const syncOkC = (b: PlantBld) => { const c = st(b); return ((!c.g_brk && c.g_rpm > 2950) || (!c.s_brk && c.s_rpm > 2950)) && syncOff(c.ph) < 0.3; };
const CONSOLE: ConsoleSpec = {
  sections: [
    { title: 'Газовая турбина', items: [
      { t: 'gauge', label: 'Обороты ГТ', unit: 'об/мин', max: 3600, v: (b) => st(b).g_rpm, red: 0.92 },
      { t: 'gauge', label: 'Выхлоп ГТ', unit: '°C', max: 700, v: (b) => st(b).ex * 620, red: 0.9 },
      { t: 'bar', label: 'Загрязнение компрессора', unit: '%', max: 12, v: (b) => st(b).foul * 100, red: 0.5 },
      { t: 'lever', id: 'gas', label: 'Отсечной клапан газа', on: (b) => !!st(b).gv, knob: 'yellow' },
      { t: 'button', id: 'crank', label: 'Пуск ГТ', col: 'green', lamp: (b) => !!st(b).flame },
      { t: 'button', id: 'wash', label: 'Промывка компрессора', col: 'white', lamp: (b) => st(b).wash > 0 },
      { t: 'lamp', label: 'Факел горит', col: 'orange', on: (b) => !!st(b).flame },
    ] },
    { title: 'Котёл-утилизатор и ПТ', items: [
      { t: 'gauge', label: 'Давление в КУ', unit: 'бар', max: 140, v: (b) => st(b).hp * 130, red: 0.92 },
      { t: 'gauge', label: 'Обороты ПТ', unit: 'об/мин', max: 3600, v: (b) => st(b).s_rpm, red: 0.92 },
      { t: 'bar', label: 'Вакуум', unit: '%', max: 100, v: (b) => st(b).vac * 100 },
      { t: 'lever', id: 'hrsg', label: 'Шибер КУ', on: (b) => !!st(b).hd },
      { t: 'lever', id: 'duct', label: 'Дожиг', on: (b) => !!st(b).duct, knob: 'orange', note: 'ПТ +25%, газа +30%' },
      { t: 'lever', id: 'acc', label: 'Вентиляторы ВКУ', on: (b) => !!st(b).acc },
      { t: 'lever', id: 'st', label: 'Стопорный клапан ПТ', on: (b) => !!st(b).sv, knob: 'red' },
    ] },
    { title: 'Сеть', items: [
      { t: 'gauge', label: 'Выдача в сеть', unit: 'кВт', max: KW, v: (b) => b.out, red: 0.97 },
      { t: 'sync', label: 'Синхроскоп', ang: (b) => st(b).ph, ok: syncOkC, on: (b) => !!(st(b).g_brk && st(b).s_brk) },
      { t: 'digit', label: 'кВт', v: (b) => String(Math.round(b.out)).padStart(4, ' ') },
      { t: 'lamp', label: 'ГТ в сети', col: 'red', on: (b) => !!st(b).g_brk },
      { t: 'lamp', label: 'ПТ в сети', col: 'red', on: (b) => !!st(b).s_brk },
      { t: 'button', id: 'sync', label: 'Синхронизация', col: 'green', lamp: (b) => syncOkC(b) },
      { t: 'rotary', label: 'Уставка мощности', names: ['25%', '50%', '75%', '100%'], pos: (b) => st(b).set - 1, step: ['dn', 'up'] },
      { t: 'lever', id: 'agc', label: 'АРЧМ — автомат', on: (b) => !!st(b).agc, knob: 'green' },
      { t: 'estop', id: 'estop', label: 'Аварийный останов' },
    ] },
  ],
  alarms: (b) => { const c = st(b); return [
    ['ПОГАСАНИЕ ФАКЕЛА', c.alarm.startsWith('ПОГАС')], ['РОЗЖИГ НЕ УДАЛСЯ', c.alarm.startsWith('РОЗЖИГ')], ['СОРВАН ВАКУУМ', c.alarm.startsWith('СОРВАН')],
    ['МАЛО ПАРА ПТ', c.alarm.startsWith('МАЛО')], ['БАЙПАС: ДЫМ', !!c.flame && c.dmp < 0.5], ['ГРЯЗНЫЙ КОМПРЕССОР', c.foul > 0.06],
    ['ПТ БЕЗ ВАКУУМА', c.s_rpm > 100 && c.vac < 0.7], ['ПОВРЕЖДЕНИЕ', b.hp < 1700],
  ]; },
  trends: [
    { label: 'Мощность', unit: 'кВт', max: KW, col: '#7fff90', v: (b) => b.out },
    { label: 'Выхлоп', unit: '°C', max: 620, col: '#ff6a5a', v: (b) => st(b).ex * 620 },
    { label: 'Давление КУ', unit: 'бар', max: 130, col: '#ffb23e', v: (b) => st(b).hp * 130 },
  ],
  steps: [
    ['Газ открыт', (b) => !!st(b).gv], ['Пуск ГТ', (b) => !!st(b).flame], ['ГТ 3000 об/мин', (b) => st(b).g_rpm >= 2950], ['ГТ в сети', (b) => !!st(b).g_brk],
    ['Шибер КУ открыт', (b) => !!st(b).hd], ['Вентиляторы ВКУ', (b) => !!st(b).acc], ['Пар 52 бар', (b) => st(b).hp >= 0.4], ['Клапан ПТ', (b) => !!st(b).sv], ['ПТ в сети', (b) => !!st(b).s_brk],
  ],
};
const spec: PlantSpec = {
  console: CONSOLE,
  parts, controls, fluid: ['gas', GAS],
  screens: [
    { at: [-9.0, FL + 2.35, -0.85], rotY: 0, w: 1.42, h: 0.82, draw: mnemo },
    { at: [-5.3, FL + 2.35, -0.85], rotY: 0, w: 1.42, h: 0.82, draw: (g, b, W, H) => trend(g, b, W, H) },
  ],
  tick, act, info,
};

export const CCGT: BDef = {
  id: 'ccgt', name: 'Парогазовая установка (ПГУ)', desc: 'Газовая турбина 500 кВт + котёл-утилизатор + паровая турбина 700 кВт = 1200 кВт на газе одной газовой турбины: горячий выхлоп (600 °C) кипятит воду и крутит вторую турбину бесплатно. Конденсатор воздушный — вода не нужна. Внутрь заходят через ворота; управление — с пульта в операторской между турбинами: газ → пуск ГТ → синхронизация → шибер котла → вентиляторы → клапан ПТ → синхронизация ПТ. Топливо — природный газ трубой сзади (12 л/с на полной), подходит и дизельное (5 л/с).',
  cat: 'power', kind: 'gen', size: [30, 20], height: 14, price: 300000,
  craft: [['steel_beam', 80], ['concrete', 180], ['steel_pipe', 60], ['turbine_blade', 30], ['compressor', 2], ['motor', 12], ['transformer', 4], ['circuit', 24], ['glass', 40]],
  kw: KW, smog: 0.9, hp: 2200, outI: 1, walk: WALK, walkY: WALK_Y, walkCeil: 9.2, ctl: spec,
  walkLights: [[-9.5, Y0 + 8.4, -8], [-2.5, Y0 + 8.4, -4], [-9.5, Y0 + 8.4, 4], [-2.5, Y0 + 8.4, 8], [-6, FL + 2.7, 0.9, 4], [-1.5, Y0 + 3.4, 0.5, 6]],
  smoke: [[13.3, Y0 + 30.4, 6.3]],
  model: mk(model),
};
