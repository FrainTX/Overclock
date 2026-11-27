// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Гидроаккумулирующая станция (ГАЭС): два обратимых агрегата по 500 кВт. Излишки сети качают воду из реки
// в верхний бассейн на холме, в нехватку вода стекает обратно через турбины. КПД цикла 75%.
// Запас = перепад высот × 90 МДж/м: на 20 м — 1.8 ГДж, это 1000 кВт полчаса.
//   «phes»      — станция 24×18 у самой воды (нижний бьеф): машинный зал на двух уровнях (галерея шаровых затворов
//                 внизу, пол двигатель-генераторов на 3 м), уравнительный резервуар, отводящие каналы, трансформаторы,
//                 операторская в пристройке.
//   «phes_res»  — верхний бассейн 12×12 на высоте (минимум на 8 м выше станции, до 70 клеток): дамба, водоприёмник.
// Между ними сам прокладывается напорный водовод по склону (на опорах).
// Пуск: главный затвор → режим (турбина/насос/авто) → направляющий аппарат → синхронизация.
//
// План станции: клетка (i, j) = x ∈ [i-12, i-11], z ∈ [j-9, j-8].
import type { BDef } from '../../buildings';
import type { PlantBld, PlantIO, PlantSpec, DynPart, Control, ConsoleSpec } from '../../plant';
import { approach, clamp } from '../../plant';
import { C, pad, ladder, catwalk, pipe, elbow, louver, plate, beacon, cabinet } from '../../redo/kit';
import { E, mk, wall, roof, trusses, stairsZ, transformer, gantry, railing, hazard, beam, bolts, type G } from './kit';
import { panelModel, panelParts, syncOff, type PanelSpec } from './panel';

const Y0 = 0.15, GF = Y0 + 3.0, TAU = Math.PI * 2;
const UNITS = [-5, 1], UZ = 2.0;
const KW = 1000, UNIT = 500, PER_M = 90000;   // кДж на метр перепада

const WALK = (() => {
  const rows: string[] = [];
  for (let j = 0; j < 18; j++) {
    let r = '';
    for (let i = 0; i < 24; i++) {
      const x = i - 12 + 0.5, z = j - 9 + 0.5;
      let ch = '#';
      if (i >= 3 && i <= 16 && j >= 4 && j <= 13) {
        if (j <= 7) { ch = '.'; if (j >= 5 && UNITS.some((u) => Math.abs(x - u) < 1.3)) ch = '#'; }   // галерея затворов
        else { ch = 'G'; if (UNITS.some((u) => Math.hypot(x - u, z - UZ) < 2.45 || (Math.abs(x - u - 2.9) < 0.6 && Math.abs(z - UZ + 1.6) < 0.5) || (Math.abs(x - u + 2.95) < 0.6 && Math.abs(z - UZ - 2.6) < 0.6))) ch = '#'; }   // пол генераторов, шкафы регуляторов, маслонапорные установки
        if (i === 16 && j >= 4 && j <= 8) ch = '12345'[j - 4];                                          // лестница
      } else if (i === 2 && (j === 5 || j === 6)) ch = '.';                                             // дверь в галерею
      else if (i <= 1 && (j === 5 || j === 6)) ch = '.';
      else if (i === 17 && j === 11) ch = 'G';                                                         // дверь в операторскую
      else if (i >= 18 && i <= 22 && j >= 9 && j <= 13) ch = j === 9 ? 'D' : 'G';                       // операторская
      r += ch;
    }
    rows.push(r);
  }
  return rows;
})();
const WALK_Y: Record<string, number> = { G: 3.0, D: 3.85, '1': 0.5, '2': 1.0, '3': 1.5, '4': 2.0, '5': 2.5 };

interface St { miv: number; mivK: number; mode: number; gate: number; rpm: number; brk: number; dir: number; sw: number; ph: number; sh: number; flow: number; _pb: string; _pt: number; alarm: string; trend: number[]; trT: number; clog: number; tr: number; rsv: number }
const st = (b: PlantBld): St => {
  const c = b.cfg;
  if (c.clog === undefined) Object.assign(c, { clog: 0, tr: 0, rsv: 0 });
  if (c.mivK === undefined) Object.assign(c, { miv: 0, mivK: 0, mode: 0, gate: 2, rpm: 0, brk: 0, dir: 0, sw: 0, ph: 0, sh: 0, flow: 0, _pb: '', _pt: 0, alarm: '', trend: [], trT: 0 });
  return c as St;
};
const MODES = ['СТОП', 'ТУРБИНА', 'НАСОС', 'АВТО'];
const gateK = (c: St) => c.gate / 4;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const lvlOf = (r: PlantBld | undefined) => (r ? clamp(r.cfg.lvl ?? 0, 0, 1) : 0);

function tick(b: PlantBld, dt: number, io: PlantIO) {
  const c = st(b), res = io.res, rb = res?.b;
  c._pt = Math.max(0, c._pt - dt);
  c.mivK = approach(c.mivK, c.miv ? 1 : 0, 0.1, dt);                       // шаровой затвор открывается 10 с
  const lvl = lvlOf(rb), head = res?.head ?? 0, cap = Math.min(head, 40) * PER_M * 2;   // два агрегата — общий бассейн
  // желаемое направление: 1 — турбина (отдаёт), −1 — насос (качает)
  let want = c.mode === 1 ? 1 : c.mode === 2 ? -1 : 0;
  if (c.mode === 3) { const surplus = io.supply - io.demand, floor = c.rsv ? 0.3 : 0.01; want = surplus > 60 && lvl < 0.99 ? -1 : io.demand > io.supply + 5 && lvl > floor ? 1 : c.dir || 1; }
  // смена направления: агрегат останавливается и разворачивается (8 с)
  if (want !== 0 && c.dir !== 0 && want !== c.dir && c.brk) { c.sw = 8; c.dir = want; }
  if (c.sw > 0) c.sw -= dt;
  if (want !== 0 && (!c.brk || c.dir === 0)) c.dir = want;                // стоящий агрегат сразу готов к нужному направлению
  const canRun = c.mivK > 0.95 && !!res && (c.dir < 0 ? io.wet : lvl > 0.005);
  // обороты: в турбине разгоняет вода, в насосе — пусковой преобразователь от сети
  const rT = c.mode !== 0 && canRun && c.sw <= 0 ? 500 : 0;
  c.rpm = c.brk && rT ? 500 : approach(c.rpm, rT, rT > c.rpm ? 30 : 40, dt);
  if (c.brk && (!rT || c.mivK < 0.9)) { c.brk = 0; if (c.mode !== 0) { c.alarm = c.mivK < 0.9 ? 'ЗАТВОР ЗАКРЫТ: АГРЕГАТ ОТКЛЮЧЁН' : !res ? 'НЕТ ВЕРХНЕГО БАССЕЙНА' : c.dir > 0 ? 'БАССЕЙН ПУСТ' : 'НЕТ ВОДЫ В НИЖНЕМ БЬЕФЕ'; io.fx('alarm', 8.5, GF + 1.4, 0.2); } }
  c.ph = (((c.ph + dt * ((c.rpm - 500) / 6 + 0.4)) % TAU) + TAU) % TAU;
  c.sh = (c.sh + dt * (c.rpm / 500) * 4 * (c.dir < 0 ? -1 : 1)) % TAU;
  // мощность: направляющий аппарат задаёт поток
  let out = 0, dem = 0, flow = 0;
  if (c.brk && c.sw <= 0 && rb && cap > 0) {
    const P = KW * gateK(c) * (1 - c.clog);
    if (c.dir > 0) {
      const lim = c.mode === 3 ? Math.min(P, Math.max(0, io.demand - io.supply)) : P;
      out = lvl > 0.002 ? lim : 0;
      const used = out * (io.want ? io.load : 0) * dt; rb.cfg.lvl = clamp(lvl - used / cap, 0, 1); flow = out / KW;
    } else {
      const lim = c.mode === 3 ? Math.min(P, Math.max(0, io.supply - io.demand)) : P;
      dem = lvl < 0.999 ? lim : 0;
      rb.cfg.lvl = clamp(lvl + (dem * 0.75 * dt) / cap, 0, 1); flow = -dem / KW;
    }
  }
  if (!c.brk && c.rpm > 30 && c.dir < 0) dem = 120;                          // пусковой преобразователь
  c.flow = approach(c.flow, flow, 0.5, dt);
  // сороудерживающие решётки: ветки и мусор забивают их, поток падает до −30%; сороочистная машина чистит
  c.clog = Math.min(0.3, c.clog + (dt * Math.abs(c.flow)) / 3000);
  if (c.tr) { c.clog = Math.max(0, c.clog - dt * 0.004); dem += 12; }
  b.out = out; b.dem = dem + (c.miv ? 15 : 0);
  b.working = c.rpm > 20;
  if (c.brk && !c.alarm.startsWith('НЕТ')) c.alarm = '';
  c.trT += dt; if (c.trT > 2) { c.trT = 0; c.trend.push(out - dem); if (c.trend.length > 90) c.trend.shift(); }
  const st2 = !res ? 'Нет верхнего бассейна: поставьте его на холме (на 8 м выше, до 70 клеток)' : c.brk ? (c.dir > 0 ? `Турбина: отдаёт ${Math.round(out)} кВт` : `Насос: качает ${Math.round(dem)} кВт`) : c.rpm > 20 ? `Разгон ${Math.round(c.rpm)}/500 об/мин · ${MODES[c.mode]}` : `Стоит · режим ${MODES[c.mode]} · затвор ${c.mivK > 0.95 ? 'открыт' : c.mivK > 0.05 ? 'движется' : 'закрыт'}`;
  b.status = `${st2}${res ? ` · бассейн ${pct(lvl)} (перепад ${Math.round(head)} м)` : ''}`;
}

function act(b: PlantBld, id: string, io: PlantIO): string | null {
  const c = st(b); c._pb = id; c._pt = 0.3;
  io.fx(id === 'estop' ? 'clunk' : 'click', 8.5, GF + 1.0, 0.4);
  switch (id) {
    case 'miv':
      if (!c.miv && !io.res) return 'Верхнего бассейна нет: затвор открывать некуда';
      c.miv ^= 1; return c.miv ? 'Шаровые затворы открываются (10 с): вода из водовода подаётся к спиральным камерам' : 'Шаровые затворы закрываются';
    case 'mode': c.mode = (c.mode + 1) % 4; if (c.mode === 0) c.brk = 0; return `Режим: ${MODES[c.mode]}${c.mode === 3 ? ' — сама качает излишки и отдаёт в нехватку' : c.mode === 2 ? ' — пусковой преобразователь разгонит агрегаты от сети' : ''}`;
    case 'gup': c.gate = Math.min(4, c.gate + 1); return `Направляющий аппарат ${pct(gateK(c))} — до ${Math.round(KW * gateK(c))} кВт`;
    case 'gdn': c.gate = Math.max(1, c.gate - 1); return `Направляющий аппарат ${pct(gateK(c))} — до ${Math.round(KW * gateK(c))} кВт`;
    case 'sync':
      if (c.brk) { c.brk = 0; return 'Агрегаты отключены от сети'; }
      if (c.rpm < 490) return c.mode === 0 ? 'Выберите режим переключателем' : c.mivK < 0.95 ? 'Откройте главный затвор' : `Агрегаты не набрали обороты: ${Math.round(c.rpm)} из 500`;
      if (syncOff(c.ph) < 0.35) { c.brk = 1; return c.dir > 0 ? 'Синхронизация! Турбины отдают энергию в сеть' : 'Синхронизация! Насосы качают воду в верхний бассейн'; }
      b.hp = Math.max(1, b.hp - 30); io.fx('spark', UNITS[0], GF + 1.0, UZ); io.fx('alarm', 8.5, GF + 1.4, 0.2);
      return 'Несинхронное включение: удар по валу! Жмите, когда стрелка синхроскопа вверху';
    case 'tr': c.tr ^= 1; return c.tr ? 'Сороочистная машина пущена: грабли снимают мусор с решёток водоприёмника (12 кВт)' : 'Сороочистная машина остановлена';
    case 'rsv': c.rsv ^= 1; return c.rsv ? 'Резерв 30%: в режиме АВТО бассейн не опустеет ниже трети — на случай аварии в сети' : 'Резерв снят: в АВТО бассейн отдаёт воду до дна';
    case 'estop': Object.assign(c, { miv: 0, mode: 0, brk: 0, alarm: '' }); return 'АВАРИЙНЫЙ ОСТАНОВ: затворы закрываются, агрегаты отключены';
  }
  return null;
}

function info(b: PlantBld): string[] {
  const c = st(b);
  return [`Режим: ${MODES[c.mode]} · затвор ${pct(c.mivK)} · направляющий аппарат ${pct(gateK(c))}`, `Агрегаты: ${Math.round(c.rpm)} об/мин · ${c.brk ? (c.dir > 0 ? 'турбина в сети' : 'насос в сети') : 'отключены'}`, `Отдаёт ${Math.round(b.out)} кВт · потребляет ${Math.round(b.dem ?? 0)} кВт`, `Решётки забиты на ${Math.round((c.clog / 0.3) * 100)}% (−${Math.round(c.clog * 100)}% потока)${c.tr ? ' · чистка идёт' : ''} · резерв ${c.rsv ? '30%' : 'нет'}`];
}

function mnemo(g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number, t: number) {
  const c = st(b), s = W / 256;
  g.fillStyle = '#0b1620'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a4a60'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
  g.font = `${11 * s}px monospace`; g.fillStyle = '#8fd0e8'; g.fillText(`ГАЭС · РЕЖИМ ${MODES[c.mode]}`, 10 * s, 16 * s);
  // верхний бассейн (уровень берём из подписи статуса — бассейн отдельная постройка)
  const m = /бассейн (\d+)%/.exec(b.status), lv = m ? +m[1] / 100 : 0;
  g.strokeStyle = '#56606c'; g.strokeRect(14 * s, 26 * s, 60 * s, 50 * s); g.fillStyle = '#2f6fa8'; g.fillRect(15 * s, (26 + 50 * (1 - lv)) * s, 58 * s, 50 * lv * s);
  g.fillStyle = '#e8f0f4'; g.fillText(`${Math.round(lv * 100)}%`, 30 * s, 56 * s); g.fillText('ВЕРХНИЙ', 16 * s, 90 * s);
  g.strokeStyle = c.flow ? '#5fa8ff' : '#3a4450'; g.lineWidth = 4 * s; g.setLineDash(c.flow ? [7 * s, 5 * s] : []); g.lineDashOffset = (c.flow > 0 ? -1 : 1) * t * 24 * s;
  g.beginPath(); g.moveTo(74 * s, 70 * s); g.lineTo(150 * s, 110 * s); g.stroke(); g.setLineDash([]);
  for (let k = 0; k < 2; k++) { const on = c.brk > 0; g.fillStyle = on ? '#1f5a3a' : '#2a3340'; g.fillRect((150 + k * 46) * s, 100 * s, 38 * s, 26 * s); g.strokeStyle = on ? '#7fff90' : '#56606c'; g.strokeRect((150 + k * 46) * s, 100 * s, 38 * s, 26 * s); g.fillStyle = '#e8f0f4'; g.fillText(`Г${k + 1}`, (162 + k * 46) * s, 117 * s); }
  g.fillStyle = '#ffd27a'; g.fillText(`${Math.round(c.rpm)} об/мин`, 150 * s, 90 * s); g.fillText(c.flow > 0.01 ? `→ сеть ${Math.round(b.out)} кВт` : c.flow < -0.01 ? `← сеть ${Math.round(b.dem ?? 0)} кВт` : '', 100 * s, 40 * s);
  if (c.alarm && Math.floor(t * 2) % 2) { g.fillStyle = '#ff5050'; g.fillRect(8 * s, 128 * s, 240 * s, 16 * s); g.fillStyle = '#fff'; g.fillText('⚠ ' + c.alarm, 12 * s, 140 * s); }
}

const PANEL: PanelSpec = {
  x0: 6.35, x1: 10.7, z: 0.55, fl: GF,
  levers: [
    { id: 'miv', label: 'Главные шаровые затворы', x: 6.8, on: (b) => !!st(b).miv, knob: C.RED, hint: (b) => (st(b).miv ? 'закрыть затворы' : 'открыть затворы (10 с)') },
    { id: 'tr', label: 'Сороочистная машина', x: 7.3, on: (b) => !!st(b).tr, hint: (b) => (st(b).tr ? 'остановить' : `чистить решётки (забиты на ${Math.round((st(b).clog / 0.3) * 100)}%)`) },
    { id: 'rsv', label: 'Резерв бассейна 30%', x: 7.8, on: (b) => !!st(b).rsv, knob: C.GREEN_D, hint: (b) => (st(b).rsv ? 'снять резерв' : 'в АВТО не опустошать ниже 30%') },
  ],
  buttons: [
    { id: 'mode', label: 'Переключатель режима', x: 8.85, col: C.HAZ, hint: (b) => `сейчас ${MODES[st(b).mode]} → ${MODES[(st(b).mode + 1) % 4]}`, lamp: [C.WARN, (b) => st(b).mode > 0] },
    { id: 'gdn', label: 'Направляющий аппарат −', x: 9.3, col: C.BLUE, hint: (b) => `${pct(gateK(st(b)))} → ${pct(Math.max(1, st(b).gate - 1) / 4)}` },
    { id: 'gup', label: 'Направляющий аппарат +', x: 9.7, col: C.BLUE, hint: (b) => `${pct(gateK(st(b)))} → ${pct(Math.min(4, st(b).gate + 1) / 4)}` },
    { id: 'sync', label: 'Синхронизация агрегатов', x: 10.1, col: C.GREEN_D, hint: (b) => (st(b).brk ? 'отключить от сети' : 'включить в сеть (стрелка синхроскопа вверху)'), lamp: [C.ALARM, (b) => !!st(b).brk] },
    { id: 'estop', label: 'АВАРИЙНЫЙ ОСТАНОВ', x: 10.45, col: C.RED, big: true, hint: () => 'закрыть затворы, отключить агрегаты' },
  ],
  dials: [{ x: 7.4, f: (b) => st(b).rpm / 600 }, { x: 7.95, f: (b) => Math.abs(st(b).flow), red: 0.95 }],
  sync: { x: 8.45, ang: (b) => st(b).ph, ok: (b) => !st(b).brk && st(b).rpm > 490 && syncOff(st(b).ph) < 0.35 },
  alarm: [10.45, (b, t) => !!st(b).alarm && Math.floor(t * 3) % 2 === 0],
  setpoint: [9.5, (b) => (st(b).gate - 1) / 3],
  monitors: [8.5],
  pressed: (b, id) => st(b)._pb === id && st(b)._pt > 0,
};

// ───────────── модель станции ─────────────
function hallModel(g: G) {
  const x0 = -9.5, x1 = 5.5, z0 = -5.5, z1 = 5.5, H = 14;
  // пол галереи затворов
  g.box((x0 + x1) / 2, Y0, -3.0, x1 - x0, 0.04, 4.9, E.FLOOR);
  // массив пола генераторов (бетон, под ним — спиральные камеры) с лицевой стенкой к галерее
  g.box((x0 + x1) / 2, Y0, 2.25, x1 - x0, GF - Y0, 6.5, C.CONC);
  for (let x = x0 + 1; x < x1; x += 2) g.box(x, Y0 + 0.3, -1.0, 0.06, GF - Y0 - 0.6, 0.04, C.CONC_D);
  g.box((x0 + x1) / 2, GF, 2.25, x1 - x0, 0.04, 6.5, E.TILE);
  for (let x = x0 + 1.5; x < x1; x += 1.5) g.box(x, GF + 0.04, 2.25, 0.02, 0.005, 6.5, C.CONC_D);
  railing(g, x0 + 0.2, -0.85, 4.0, -0.85, GF, C.HAZ);
  wall(g, 'x', z1, x0, x1, Y0, H, 1, { win: [[6.5, 2.4], [10.5, 2.2]] });
  wall(g, 'x', z0, x0, x1, Y0, H, -1, { win: [[8.2, 2.0]] });
  wall(g, 'z', x0, z0, z1, Y0, H, -1, { win: [[6.5, 2.4], [10.5, 2.2]], doors: [[-3.0, 2.0, 2.6]] });
  wall(g, 'z', x1, z0, z1, Y0, H, 1, { win: [[8.2, 2.0]], plinth: 0.6 });
  g.box(x1, GF, 2.5, 0.2, 2.3, 1.0, C.SOOT);                                            // проём двери в операторскую
  for (let x = x0; x <= x1 + 0.01; x += 3.75) for (const z of [z0, z1]) g.box(x, Y0, z, 0.35, H, 0.35, C.STEEL_D);
  roof(g, x0, x1, z0, z1, Y0 + H, { lantern: true });
  trusses(g, x0, x1, z0, z1, Y0 + H, 3.75, 1.3);
  for (const z of [z0 + 0.45, z1 - 0.45]) { g.box((x0 + x1) / 2, Y0 + 11.2, z, x1 - x0, 0.5, 0.35, C.STEEL_D); g.box((x0 + x1) / 2, Y0 + 11.7, z, x1 - x0, 0.08, 0.12, C.STEEL_L); }
  for (let x = -7.6; x < 5; x += 3.75) for (const z of [-3, 3]) { g.box(x, Y0 + 12.3, z, 0.9, 0.18, 0.4, C.STEEL_D); g.box(x, Y0 + 12.26, z, 0.8, 0.04, 0.32, C.LAMP); }
  stairsZ(g, 4.5, -5.0, Y0, 5, 1, 0.9);
  plate(g, -2, Y0 + 9.0, z1 + 0.09, 3.6, 0.7, E.BLUEG);
}

/** Агрегат: двигатель-генератор на полу, шаровой затвор и подвод воды в галерее. */
function unitModel(g: G, ux: number) {
  // статор: оребрённое кольцо, верхняя крестовина, крышка
  g.cyl(ux, GF, UZ, 2.25, 1.45, E.GEN, 24, 'y');
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; g.box(ux + Math.cos(a) * 2.27, GF + 0.15, UZ + Math.sin(a) * 2.27, 0.08, 1.15, 0.2, E.GEN, { rotY: -a, shade: 0.85 }); }
  g.cyl(ux, GF + 1.45, UZ, 2.0, 0.12, C.STEEL_D, 24, 'y');
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; beam(g, [ux + Math.cos(a) * 0.9, GF + 1.57, UZ + Math.sin(a) * 0.9], [ux + Math.cos(a) * 2.05, GF + 1.57, UZ + Math.sin(a) * 2.05], 0.22, E.GEN); }
  g.cyl(ux, GF + 1.57, UZ, 0.95, 0.35, C.STEEL, 18, 'y');
  // ограждение вокруг генератора (8 секций)
  for (let k = 0; k < 8; k++) { const a0 = (k / 8) * TAU, a1 = ((k + 1) / 8) * TAU, r = 2.6; if (k === 6) continue; railing(g, ux + Math.cos(a0) * r, UZ + Math.sin(a0) * r, ux + Math.cos(a1) * r, UZ + Math.sin(a1) * r, GF, C.HAZ); }
  // шкаф регулятора и маслонапорная установка рядом
  g.box(ux + 2.9, GF, UZ - 1.6, 0.9, 2.0, 0.6, C.CREAM); g.box(ux + 2.9, GF + 0.6, UZ - 1.29, 0.6, 0.6, 0.02, C.DARK);
  g.cyl(ux - 2.95, GF, UZ + 2.6, 0.45, 1.8, C.STEEL_L, 14, 'y'); g.cone(ux - 2.95, GF + 1.8, UZ + 2.6, 0.45, 0.3, C.STEEL_L, 14, 0, 0.1);
  // галерея: опуск из коллектора, шаровой затвор на опоре, патрубок в массив к спиральной камере
  const y = Y0 + 1.4;
  pipe(g, [ux, y, -3.6], [ux, Y0 + 3.6, -3.6], 0.55, E.BLUEG, false); elbow(g, ux, Y0 + 3.6, -3.6, 0.55, E.BLUEG); elbow(g, ux, y, -3.6, 0.55, E.BLUEG);
  pipe(g, [ux, y, -3.6], [ux, y, -3.25], 0.55, E.BLUEG, true);
  g.box(ux, Y0, -2.55, 1.6, y - Y0 - 0.6, 1.1, C.CONC_D);                                 // опора затвора
  g.blob(ux, y, -2.55, 0.9, E.BLUEG, 3, 0.02, 1, 0.06);                                    // корпус шарового затвора
  for (const z of [-3.25, -1.85]) { g.cyl(ux, y, z, 0.78, 0.12, C.STEEL_D, 16, 'z'); bolts(g, ux - 0.6, y + 0.6, z + 0.07, ux + 0.6, y + 0.6, z + 0.07, 5, 'z'); }
  for (const s of [-1, 1]) { g.cyl(ux + s * 0.95, y, -2.55, 0.18, 0.25, C.STEEL, 10, 'x'); g.box(ux + s * 1.15, Y0 + 0.05, -2.9, 0.2, 1.2, 0.2, C.STEEL_D); g.cyl(ux + s * 1.15, Y0 + 1.25, -2.9, 0.15, 0.9, E.YEL, 10, 'y'); }   // цапфы и гидроцилиндры
  pipe(g, [ux, y, -1.85], [ux, y, -1.0], 0.55, E.BLUEG, true);
  g.box(ux, y - 0.75, -1.02, 1.6, 1.5, 0.06, C.STEEL_D);                                   // закладная в стенке массива
  plate(g, ux, Y0 + 2.4, -1.03, 0.9, 0.3, C.WHITE);
}

function penstockModel(g: G) {
  // коллектор под потолком галереи и ввод напорного водовода через заднюю стену
  pipe(g, [UNITS[0], Y0 + 3.6, -3.6], [UNITS[1], Y0 + 3.6, -3.6], 0.6, E.BLUEG, true);
  elbow(g, -2, Y0 + 3.6, -3.6, 0.65, E.BLUEG);
  pipe(g, [-2, Y0 + 3.6, -8.95], [-2, Y0 + 3.6, -3.6], 0.65, E.BLUEG, true);
  for (const z of [-8.3, -7.0]) { g.box(-2, Y0, z, 1.4, Y0 + 3.6 - 0.65 - Y0, 0.6, C.CONC_D); }     // сёдла снаружи
  for (const x of [-7, -2, 4]) { g.box(x, Y0 + 3.6 + 0.62, -3.6, 0.12, Y0 + 14 - 3.6 - 1.5, 0.12, C.STEEL_D); }   // подвески к фермам
  // уравнительный резервуар (за залом) с отводом от водовода
  const sx = -7, sz = -7.5;
  g.box(sx, Y0, sz, 3.2, 0.5, 3.2, C.CONC_D);
  g.cyl(sx, Y0 + 0.5, sz, 1.35, 15, C.CONC, 20, 'y');
  for (let y = Y0 + 3; y < Y0 + 15; y += 3) g.cyl(sx, y, sz, 1.38, 0.12, C.CONC_D, 20, 'y');
  g.cone(sx, Y0 + 15.5, sz, 1.4, 0.8, C.STEEL_D, 20, 0, 0.4);
  catwalk(g, sx, Y0 + 15.5, sz, 3.2, 3.2);
  for (const [a, b2] of [[[sx - 1.55, sz - 1.55], [sx + 1.55, sz - 1.55]], [[sx + 1.55, sz - 1.55], [sx + 1.55, sz + 1.55]], [[sx + 1.55, sz + 1.55], [sx - 1.55, sz + 1.55]], [[sx - 1.55, sz + 1.55], [sx - 1.55, sz - 1.55]]] as const) railing(g, a[0], a[1], b2[0], b2[1], Y0 + 15.5, C.HAZ);
  for (const [ox, oz] of [[-1.35, -1.35], [1.35, -1.35], [1.35, 1.35], [-1.35, 1.35]]) g.box(sx + ox, Y0 + 0.5, sz + oz, 0.16, 15, 0.16, C.STEEL_D);
  ladder(g, sx + 1.5, sz, Y0 + 0.5, 15, Math.PI / 2);
  pipe(g, [sx + 1.3, Y0 + 3.6, sz], [-2, Y0 + 3.6, sz], 0.45, E.BLUEG, true);
}

function tailrace(g: G) {
  for (const ux of UNITS) {
    // отсасывающая труба уходит под стену в открытый канал к реке
    g.box(ux, Y0, 7.25, 3.4, 0.2, 3.5, C.CONC_D);
    for (const s of [-1, 1]) g.box(ux + s * 1.55, Y0, 7.25, 0.3, 1.3, 3.5, C.CONC);
    g.box(ux, Y0 + 0.2, 7.25, 2.8, 0.5, 3.5, 0x3d6f8e);                                      // вода в канале
    g.box(ux, Y0, 5.9, 3.4, 1.6, 0.4, C.CONC);                                                // оголовок отсасывающей трубы
    g.box(ux, Y0 + 0.2, 6.15, 2.6, 1.2, 0.1, 0x1c2a32);
    // ремонтный затвор с подъёмником над каналом
    for (const s of [-1, 1]) g.box(ux + s * 1.55, Y0 + 1.3, 7.6, 0.25, 2.4, 0.25, C.STEEL_D);
    g.box(ux, Y0 + 3.7, 7.6, 3.5, 0.35, 0.5, E.YEL);
    g.box(ux, Y0 + 4.05, 7.6, 0.8, 0.5, 0.6, E.YEL);
  }
  // мостик-проход между каналами и вдоль фасада
  catwalk(g, -2, Y0 + 1.32, 6.3, 3.0, 0.8);
  hazard(g, -2, Y0 + 1.33, 5.95, 2.8, true, 0.03);
}

function controlAnnex(g: G) {
  const xa = 6.0, xb = 11.5, za = -1.0, zb = 5.5;
  g.box((xa + xb) / 2, Y0, (za + zb) / 2, xb - xa, GF - Y0, zb - za, C.BRICK);
  for (let z = za + 1; z < zb - 0.5; z += 1.6) louver(g, xb + 0.01, Y0 + 1.0, z, 0.01, 0.01);
  g.box((xa + xb) / 2, GF, (za + zb) / 2, xb - xa, 0.04, zb - za, E.TILE);
  wall(g, 'z', xb, za, zb, GF, 3.0, 1, { win: [[0.9, 1.4]], plinth: 0.5 });
  wall(g, 'x', zb, xa, xb, GF, 3.0, 1, { win: [[0.9, 1.4]], plinth: 0.5 });
  wall(g, 'x', za, xa, xb, GF, 3.0, -1, { plinth: 0.5 });
  g.box((xa + xb) / 2, GF + 3.0, (za + zb) / 2, xb - xa + 0.2, 0.18, zb - za + 0.2, E.ROOF);
  for (let x = 7; x < 11; x += 1.5) g.box(x, GF + 2.95, 2.6, 0.9, 0.04, 0.3, C.LAMP);
  panelModel(g, PANEL);
  for (const x of [7.5, 9.6]) { g.cyl(x, GF, 1.7, 0.25, 0.05, C.DARK, 8, 'y'); g.cyl(x, GF + 0.05, 1.7, 0.04, 0.4, C.CHROME, 6, 'y'); g.box(x, GF + 0.45, 1.7, 0.48, 0.08, 0.45, E.DESK); g.box(x, GF + 0.5, 1.92, 0.46, 0.5, 0.06, E.DESK); }
  cabinet(g, 11.0, 4.6, 0.5, 1.9, 0.5, -Math.PI / 2, C.CREAM);
}

function yard(g: G) {
  for (const [z, ux] of [[-7.0, UNITS[0]], [-3.6, UNITS[1]]] as const) {
    transformer(g, 9.0, z, Y0, 0.85);
    // токопровод: от генератора уходит в пол (галерея шин), выходит из задней стены и идёт к трансформатору
    const zz = z === -7.0 ? -6.4 : -6.9, top = Y0 + 3.4;
    g.box(ux + 0.8, Y0 + 2.0, -5.75, 0.42, 0.42, 0.5, E.ALU);                                 // ввод из стены
    g.box(ux + 0.8, Y0 + 2.0, (-6.0 + zz) / 2, 0.42, 0.42, Math.abs(zz + 6.0) + 0.42, E.ALU);
    g.box((ux + 0.8 + 8.6) / 2, Y0 + 2.0, zz, 8.6 - ux - 0.8 + 0.42, 0.42, 0.42, E.ALU);
    g.box(8.6, Y0 + 2.0, zz, 0.42, top - Y0 - 2.0, 0.42, E.ALU);
    for (const x of [ux + 0.8, (ux + 8.6) / 2 + 0.4]) g.box(x, Y0, zz, 0.2, 2.0, 0.2, C.STEEL_D);
  }
  gantry(g, 11.4, -5.3, Y0, 4.0, 6.5, false);
}

function model(g: G) {
  pad(g, 23.9, 17.9, Y0, C.CONC_D);
  hallModel(g); for (const u of UNITS) unitModel(g, u); penstockModel(g); tailrace(g); controlAnnex(g); yard(g);
  // аварийный дизель-генератор у западной стены (рядом с дверью)
  g.box(-11, Y0, 2.0, 1.6, 1.6, 2.6, C.GREEN_D); louver(g, -11, Y0 + 0.5, 3.32, 1.2, 0.8); g.cyl(-11.4, Y0 + 1.6, 1.2, 0.12, 1.2, C.STEEL_D, 8, 'y');
}

const parts: DynPart[] = [];
const P = (p: DynPart) => { parts.push(p); return p; };
// возбудители на крышках генераторов крутятся с оборотами
for (const ux of UNITS) P({ geo: mk((g) => { g.cyl(0, 0, 0, 0.7, 0.7, C.STEEL_L, 16, 'y'); for (let k = 0; k < 6; k++) g.box(0, 0.05, 0, 1.5, 0.5, 0.08, C.STEEL_D, { rotY: (k * Math.PI) / 6 }); g.cyl(0, 0.7, 0, 0.35, 0.12, C.STEEL_D, 12, 'y'); }), at: [ux, GF + 1.92, UZ], axis: 'y', pose: (b) => st(b).sh + ux });
// рычаги-указатели шаровых затворов поворачиваются с открытием
for (const ux of UNITS) for (const s of [-1, 1]) P({ geo: mk((g) => { g.box(0, 0, 0, 0.12, 0.9, 0.18, E.YEL, { cy: false }); }), at: [ux + s * 1.1, Y0 + 1.4, -2.55], axis: 'x', pose: (b) => -0.2 - st(b).mivK * 1.3 });
// лампы «агрегат в сети» на шкафах регуляторов
for (const ux of UNITS) P({ geo: mk((g) => g.cyl(0, 0, 0, 0.05, 0.03, C.OK, 10, 'z')), at: [ux + 2.9, GF + 1.6, UZ - 1.3], glow: true, pose: (b) => [0, 0, !!st(b).brk] });
// бурление в отводящих каналах — блики воды двигаются, когда идёт поток
for (const ux of UNITS) P({ geo: mk((g) => { for (let k = 0; k < 5; k++) g.box(-0.9 + k * 0.45, 0, 0, 0.25, 0.02, 0.6, C.WHITE); }), at: [ux, Y0 + 0.72, 6.6], move: [0, 0, 2.2], pose: (b, t) => [0, (t * 0.6) % 1, Math.abs(st(b).flow) > 0.05] });
// мостовой кран
P({ geo: mk((g) => { g.box(0, 0, 0, 0.5, 0.6, 10.4, E.YEL); g.box(0.8, 0, 0, 0.5, 0.6, 10.4, E.YEL); for (const s of [-1, 1]) g.box(0.4, -0.1, s * 5.0, 1.5, 0.5, 0.5, E.YEL); hazard(g, 0.4, 0.62, 0, 10, false, 0.03); g.box(0.4, 0.6, -1.5, 1.3, 0.7, 1.2, E.YEL); g.cyl(0.4, 0.2, -1.5, 0.03, 2.4, C.STEEL_D, 4, 'y'); g.box(0.4, -2.2, -1.5, 0.3, 0.3, 0.2, C.STEEL_D); }), at: [-8.6, Y0 + 11.8, 0], move: [13.2, 0, 0], far: true, pose: (b, t) => [0, 0.5 - 0.5 * Math.cos(t * 0.04 + b.uid)] });
// огонь на уравнительном резервуаре
P({ geo: mk((g) => beacon(g, 0, 0, 0)), at: [-7, Y0 + 15.55, -9.0], glow: true, far: true, pose: (b, t) => [0, 0, Math.sin(t * 3) > 0] });
const pp = panelParts(PANEL);
const syncOkP = (b: PlantBld) => !st(b).brk && st(b).rpm > 490 && syncOff(st(b).ph) < 0.35;
const resLvl = (b: PlantBld) => { const m = /бассейн (\d+)%/.exec(b.status); return m ? +m[1] : 0; };
const CONSOLE: ConsoleSpec = {
  sections: [
    { title: 'Водовод и бассейн', items: [
      { t: 'bar', label: 'Верхний бассейн', unit: '%', max: 100, v: resLvl },
      { t: 'gauge', label: 'Расход воды', unit: '%', max: 100, v: (b) => Math.abs(st(b).flow) * 100, red: 0.95 },
      { t: 'bar', label: 'Засор решёток', unit: '%', max: 100, v: (b) => (st(b).clog / 0.3) * 100, red: 0.5 },
      { t: 'lever', id: 'miv', label: 'Шаровые затворы', on: (b) => !!st(b).miv, knob: 'red' },
      { t: 'lever', id: 'tr', label: 'Сороочистная машина', on: (b) => !!st(b).tr },
      { t: 'lever', id: 'rsv', label: 'Резерв 30%', on: (b) => !!st(b).rsv, knob: 'green', note: 'для АВТО' },
      { t: 'lamp', label: 'Затвор открыт', col: 'green', on: (b) => st(b).mivK > 0.95 },
    ] },
    { title: 'Агрегаты', items: [
      { t: 'gauge', label: 'Обороты', unit: 'об/мин', max: 600, v: (b) => st(b).rpm, red: 0.9 },
      { t: 'sync', label: 'Синхроскоп', ang: (b) => st(b).ph, ok: syncOkP, on: (b) => !!st(b).brk },
      { t: 'rotary', label: 'Режим', names: MODES, pos: (b) => st(b).mode, cycle: 'mode' },
      { t: 'rotary', label: 'Направляющий аппарат', names: ['25%', '50%', '75%', '100%'], pos: (b) => st(b).gate - 1, step: ['gdn', 'gup'] },
      { t: 'button', id: 'sync', label: 'Синхронизация', col: 'green', lamp: (b) => !!st(b).brk },
      { t: 'lamp', label: 'Турбина', col: 'red', on: (b) => !!st(b).brk && st(b).dir > 0 },
      { t: 'lamp', label: 'Насос', col: 'blue', on: (b) => !!st(b).brk && st(b).dir < 0 },
    ] },
    { title: 'Сеть', items: [
      { t: 'gauge', label: 'Отдача', unit: 'кВт', max: KW, v: (b) => b.out },
      { t: 'gauge', label: 'Потребление', unit: 'кВт', max: KW, v: (b) => b.dem ?? 0 },
      { t: 'digit', label: 'кВт', v: (b) => (b.out >= (b.dem ?? 0) ? '+' : '-') + String(Math.round(Math.abs(b.out - (b.dem ?? 0)))).padStart(4, ' ') },
      { t: 'estop', id: 'estop', label: 'Аварийный останов' },
    ] },
  ],
  alarms: (b) => { const c = st(b); return [
    ['НЕТ БАССЕЙНА', c.alarm.startsWith('НЕТ ВЕРХ') || /Нет верхнего/.test(b.status)], ['БАССЕЙН ПУСТ', c.alarm.startsWith('БАССЕЙН')], ['НЕТ ВОДЫ В БЬЕФЕ', c.alarm.startsWith('НЕТ ВОДЫ')],
    ['ЗАТВОР ЗАКРЫТ', c.alarm.startsWith('ЗАТВОР')], ['РЕШЁТКИ ЗАБИТЫ', c.clog > 0.15], ['РАЗВОРОТ АГРЕГАТА', c.sw > 0], ['ПОВРЕЖДЕНИЕ', b.hp < 1500],
  ]; },
  trends: [
    { label: 'Отдача − потребление', unit: 'кВт', max: KW, col: '#7fff90', v: (b) => b.out - (b.dem ?? 0) },
    { label: 'Бассейн', unit: '%', max: 100, col: '#5fa8ff', v: resLvl },
  ],
  steps: [
    ['Верхний бассейн связан', (b) => !/Нет верхнего/.test(b.status)], ['Затворы открыты', (b) => st(b).mivK > 0.95], ['Режим выбран', (b) => st(b).mode > 0],
    ['500 об/мин', (b) => st(b).rpm >= 490], ['Синхронизация', (b) => !!st(b).brk],
  ],
};
parts.push(...pp.parts);
const controls: Control[] = pp.controls;

const spec: PlantSpec = {
  console: CONSOLE,
  parts, controls,
  screens: [{ at: [8.5, GF + 2.35, 0.15], rotY: 0, w: 1.42, h: 0.82, draw: mnemo }],
  link: { at: [-2, Y0 + 3.6, -9.0], resAt: [0, Y0 + 0.6, 6.0] },
  tick, act, info,
};

export const PHES: BDef = {
  id: 'phes', name: 'ГАЭС (гидроаккумулирующая)', desc: 'Два обратимых агрегата по 500 кВт: излишки сети качают воду из реки в верхний бассейн, в нехватку вода стекает обратно через турбины (КПД цикла 75%). Запас — 90 МДж на метр перепада: верхний бассейн на 20 м выше даёт 1000 кВт на полчаса. Ставится вплотную к реке или озеру; верхний бассейн — отдельная постройка на холме (выше на 8+ м, до 70 клеток), напорный водовод прокладывается сам. Управление — в операторской: затворы → режим (турбина / насос / авто) → направляющий аппарат → синхронизация. В режиме «авто» сама качает и отдаёт.',
  cat: 'power', kind: 'gen', size: [24, 18], height: 16, price: 260000,
  craft: [['concrete', 260], ['steel_pipe', 70], ['steel_beam', 50], ['turbine_blade', 20], ['motor', 8], ['transformer', 3], ['circuit', 20], ['glass', 30]],
  kw: KW, hp: 2400, needWater: true, walk: WALK, walkY: WALK_Y, walkCeil: 12, ctl: spec,
  walkLights: [[-7.6, Y0 + 12, -3], [-3.9, Y0 + 12, 3], [-0.1, Y0 + 12, -3], [3.6, Y0 + 12, 3], [8.5, GF + 2.7, 2.6, 4]],
  model: mk(model),
};

// ───────────── верхний бассейн ─────────────
const resParts: DynPart[] = [
  // зеркало воды поднимается и опускается с уровнем
  { geo: mk((g) => { g.box(0, 0, 0, 9.4, 0.06, 9.4, 0x3f7fb0); for (let k = 0; k < 6; k++) g.box(-3 + k * 1.2, 0.06, -2 + (k % 3), 0.6, 0.005, 0.1, 0x9fd0ef); }), at: [0, Y0 + 0.25, -0.3], move: [0, 2.6, 0], pose: (b) => [0, clamp(b.cfg.lvl ?? 0, 0, 1), (b.cfg.lvl ?? 0) > 0.003] },
  // шток затвора водоприёмника
  { geo: mk((g) => { g.cyl(0, 0, 0, 0.06, 1.4, C.CHROME, 8, 'y'); g.box(0, 1.4, 0, 0.3, 0.1, 0.3, C.STEEL_D); }), at: [0, Y0 + 3.6, 4.9], move: [0, 0.6, 0], pose: (b) => [0, 1] },
  { geo: mk((g) => beacon(g, 0, 0, 0)), at: [1.2, Y0 + 5.05, 4.9], glow: true, far: true, pose: (b, t) => [0, 0, Math.sin(t * 3 + 1) > 0] },
];
function resModel(g: G) {
  pad(g, 11.9, 11.9, Y0, C.CONC_D);
  // дамба по периметру: трапеция (широкая внизу), бетонная облицовка внутреннего откоса
  for (const s of [-1, 1]) {
    g.box(0, Y0, s * 5.15, 11.9, 3.2, 1.6, 0x8f8a7a, { taperZ: 0.35 });
    g.box(s * 5.15, Y0, 0, 1.6, 3.2, 11.9, 0x8f8a7a, { taper: 0.35 });
  }
  g.box(0, Y0, -0.3, 8.9, 0.22, 8.9, C.CONC_D);                                                     // дно с облицовкой
  // гребень: дорога и ограждение
  for (const s of [-1, 1]) { g.box(0, Y0 + 3.2, s * 5.15, 11.9, 0.06, 0.6, C.CONC); g.box(s * 5.15, Y0 + 3.2, 0, 0.6, 0.06, 11.9, C.CONC); }
  railing(g, -5.6, -5.6, 5.6, -5.6, Y0 + 3.26, C.HAZ); railing(g, -5.6, -5.6, -5.6, 5.6, Y0 + 3.26, C.HAZ); railing(g, 5.6, -5.6, 5.6, 5.6, Y0 + 3.26, C.HAZ);
  railing(g, -5.6, 5.6, -1.4, 5.6, Y0 + 3.26, C.HAZ); railing(g, 1.4, 5.6, 5.6, 5.6, Y0 + 3.26, C.HAZ);
  // водоприёмник: башня на гребне со стороны водовода, сороудерживающая решётка внутрь, подъёмник затвора
  g.box(0, Y0, 4.9, 2.4, 3.6, 1.8, C.CONC);
  for (let k = 0; k < 9; k++) g.box(-1.0 + k * 0.25, Y0 + 0.3, 3.95, 0.05, 2.6, 0.08, C.STEEL_D);
  g.box(0, Y0 + 3.6, 4.9, 2.8, 1.4, 2.2, E.CLAD); g.box(0, Y0 + 5.0, 4.9, 3.0, 0.12, 2.4, E.ROOF);
  // выход водовода наружу (к станции)
  pipe(g, [0, Y0 + 0.6, 5.7], [0, Y0 + 0.6, 5.98], 0.6, E.BLUEG, true);
  // водомерная рейка и водосброс
  for (let k = 0; k < 6; k++) g.box(-3.6, Y0 + 0.2 + k * 0.5, -4.0, 0.12, 0.25, 0.03, k % 2 ? C.RED : C.WHITE);
  g.box(-3.6, Y0, -4.05, 0.08, 3.2, 0.08, C.STEEL_D);
  g.box(4.3, Y0 + 2.5, -3.0, 1.2, 0.7, 1.6, C.CONC_D); g.box(5.5, Y0 + 0.2, -3.0, 0.9, 2.3, 1.2, C.CONC_D, { taper: 1 });
}
const resSpec: PlantSpec = {
  parts: resParts, controls: [],
  tick: (b) => { b.out = 0; b.dem = 0; b.working = false; b.status = `Уровень ${pct(clamp(b.cfg.lvl ?? 0, 0, 1))} · станция ГАЭС ниже по склону подключается сама`; },
  act: () => null,
  info: (b) => [`Уровень воды ${pct(clamp(b.cfg.lvl ?? 0, 0, 1))}`],
};
export const PHES_RES: BDef = {
  id: 'phes_res', name: 'Верхний бассейн ГАЭС', desc: 'Наливной бассейн на холме для ГАЭС: дамба, облицованное дно, водоприёмник с затвором. Ставьте минимум на 8 м выше станции и не дальше 70 клеток — напорный водовод проложится по склону сам. Чем выше, тем больше запас.',
  cat: 'power', kind: 'gen', size: [12, 12], height: 5, price: 60000,
  craft: [['concrete', 160], ['steel_pipe', 20], ['steel_beam', 10], ['valve', 4]],
  kw: 0, hp: 3000, ctl: resSpec, model: mk(resModel),
};
