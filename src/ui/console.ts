// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Экранный пульт станции на весь экран (клавиша Q у пульта, кнопка в окне станции, удалённо из диспетчерской).
// Строится из ConsoleSpec станции: приборы (стрелочные, синхроскоп, шкалы, табло, лампы) — на вертикальном щите,
// органы управления (рычаги, кнопки, ключи-переключатели, аварийный грибок под крышкой) — на наклонном столе.
// Сверху — видеостена: мониторы станции (те же холсты, что в операторской) и самописцы. Справа — табло
// сигнализации с квитированием, порядок пуска и журнал событий. Каждое нажатие идёт через тот же act,
// что и рычаг в постройке (в общем мире — через ведущего).
import type { Bld, Factory } from '../game/factory';
import type { ConsoleItem, ConsoleSpec, ConsoleCol, PlantBld } from '../data/plant';
import { el } from './hud';
import { audio } from '../audio/audio';

export interface ConsoleCtx {
  factory: Factory;
  /** нажать орган управления (как F у рычага); вернуть сообщение станции */
  act: (b: Bld, id: string) => string | null;
  /** закрыть окно (вернуть управление игре) */
  close: () => void;
}

const COLS: Record<ConsoleCol, [string, string]> = {
  green: ['#3fd06a', '#0f5a27'], blue: ['#4aa2ff', '#123e72'], red: ['#ff4a3a', '#6a120c'], yellow: ['#ffd23a', '#7a5a08'],
  white: ['#f4f4ee', '#7a7a74'], black: ['#4a4f56', '#141618'], orange: ['#ff9a2a', '#7a3a06'],
};
const SVG = 'http://www.w3.org/2000/svg';
const svg = (w: number, h: number, inner: string) => `<svg viewBox="0 0 ${w} ${h}" xmlns="${SVG}">${inner}</svg>`;
const fmt = (v: number, dec = 0) => (Math.abs(v) >= 10000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(dec));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Стрелочный прибор: хромированный ободок, кремовая шкала, красный сектор, стрелка с противовесом, блик стекла. */
function gaugeSvg(max: number, red: number, unit: string, uid: string) {
  const A0 = -135, A1 = 135, cx = 100, cy = 100, R = 78;
  const pt = (a: number, r: number) => { const t = ((a - 90) * Math.PI) / 180; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; };
  let ticks = '';
  for (let i = 0; i <= 50; i++) {
    const a = A0 + ((A1 - A0) * i) / 50, major = i % 10 === 0, mid = i % 5 === 0;
    const [x0, y0] = pt(a, R - (major ? 14 : mid ? 10 : 6)), [x1, y1] = pt(a, R);
    ticks += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${i / 50 >= red ? '#b3261e' : '#22201c'}" stroke-width="${major ? 2.6 : mid ? 1.8 : 1}"/>`;
    if (major) { const [tx, ty] = pt(a, R - 26); ticks += `<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#22201c">${fmt((max * i) / 50)}</text>`; }
  }
  const [rx0, ry0] = pt(A0 + (A1 - A0) * red, R - 3), [rx1, ry1] = pt(A1, R - 3);
  const arc = red < 1 ? `<path d="M${rx0} ${ry0} A ${R - 3} ${R - 3} 0 ${(A1 - A0) * (1 - red) > 180 ? 1 : 0} 1 ${rx1} ${ry1}" stroke="#d8342a" stroke-width="7" fill="none" opacity="0.85"/>` : '';
  return svg(200, 200, `
    <defs>
      <radialGradient id="face${uid}" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fbf7ea"/><stop offset="1" stop-color="#d9d2bd"/></radialGradient>
      <linearGradient id="bez${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f4f6"/><stop offset="0.45" stop-color="#8b939c"/><stop offset="0.55" stop-color="#5a6169"/><stop offset="1" stop-color="#d4d9de"/></linearGradient>
      <linearGradient id="gl${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <circle cx="100" cy="100" r="97" fill="#1a1b1e"/>
    <circle cx="100" cy="100" r="94" fill="url(#bez${uid})"/>
    <circle cx="100" cy="100" r="86" fill="#2a2b2e"/>
    <circle cx="100" cy="100" r="84" fill="url(#face${uid})"/>
    ${arc}${ticks}
    <text x="100" y="142" text-anchor="middle" font-size="12" font-weight="700" fill="#3a3630" letter-spacing="1">${esc(unit)}</text>
    <g class="ndl"><line x1="100" y1="118" x2="100" y2="30" stroke="#c4261c" stroke-width="3.2" stroke-linecap="round"/><circle cx="100" cy="124" r="6" fill="#c4261c"/></g>
    <circle cx="100" cy="100" r="9" fill="#2a2b2e"/><circle cx="100" cy="100" r="4" fill="#9aa2ac"/>
    <ellipse cx="88" cy="58" rx="62" ry="38" fill="url(#gl${uid})"/>
    ${[45, 135, 225, 315].map((a) => { const [x, y] = [100 + Math.cos((a * Math.PI) / 180) * 90, 100 + Math.sin((a * Math.PI) / 180) * 90]; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="#4a4f56"/><line x1="${x - 1.6}" y1="${y}" x2="${x + 1.6}" y2="${y}" stroke="#22252a" stroke-width="0.8"/>`; }).join('')}`);
}
/** Синхроскоп: чёрная шкала, зелёный сектор вверху, белая стрелка, надписи «МЕДЛ.» / «БЫСТР.». */
function syncSvg(uid: string) {
  let ticks = '';
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ticks += `<line x1="${100 + Math.sin(a) * 66}" y1="${100 - Math.cos(a) * 66}" x2="${100 + Math.sin(a) * 76}" y2="${100 - Math.cos(a) * 76}" stroke="#d8dde2" stroke-width="${i % 6 === 0 ? 2.4 : 1}"/>`; }
  return svg(200, 200, `
    <defs><linearGradient id="sb${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef0f2"/><stop offset="0.5" stop-color="#6b737c"/><stop offset="1" stop-color="#cfd4d9"/></linearGradient>
    <linearGradient id="sg${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <circle cx="100" cy="100" r="96" fill="url(#sb${uid})"/><circle cx="100" cy="100" r="86" fill="#101214"/>
    <path d="M${100 + Math.sin(-0.3) * 80} ${100 - Math.cos(-0.3) * 80} A 80 80 0 0 1 ${100 + Math.sin(0.3) * 80} ${100 - Math.cos(0.3) * 80} L 100 100 Z" fill="#1f7a3a" opacity="0.85"/>
    ${ticks}
    <text x="40" y="150" font-size="12" fill="#c9ced3" font-weight="700">МЕДЛ.</text><text x="118" y="150" font-size="12" fill="#c9ced3" font-weight="700">БЫСТР.</text>
    <text x="100" y="126" text-anchor="middle" font-size="10" fill="#8a9098">СИНХРОСКОП</text>
    <g class="ndl"><line x1="100" y1="112" x2="100" y2="26" stroke="#f4f6f8" stroke-width="4" stroke-linecap="round"/><polygon points="100,18 94,32 106,32" fill="#f4f6f8"/></g>
    <circle cx="100" cy="100" r="8" fill="#3a3f45"/><ellipse cx="86" cy="60" rx="58" ry="34" fill="url(#sg${uid})"/>`);
}
/** Поворотный переключатель (ключ режима): рифлёная ручка с указателем. */
function rotarySvg(uid: string) {
  let ribs = '';
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ribs += `<line x1="${60 + Math.cos(a) * 30}" y1="${60 + Math.sin(a) * 30}" x2="${60 + Math.cos(a) * 36}" y2="${60 + Math.sin(a) * 36}" stroke="#0c0d0e" stroke-width="2.4"/>`; }
  return svg(120, 120, `
    <defs><radialGradient id="rk${uid}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#5a6068"/><stop offset="0.6" stop-color="#202326"/><stop offset="1" stop-color="#0c0d0e"/></radialGradient>
    <linearGradient id="rs${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8ecef"/><stop offset="0.5" stop-color="#7a828b"/><stop offset="1" stop-color="#c9ced3"/></linearGradient></defs>
    <circle cx="60" cy="60" r="44" fill="url(#rs${uid})"/><circle cx="60" cy="60" r="40" fill="#1a1c1f"/>
    <g class="knob"><circle cx="60" cy="60" r="36" fill="url(#rk${uid})"/>${ribs}<rect x="56" y="18" width="8" height="44" rx="3" fill="#2a2d31"/><rect x="58.2" y="20" width="3.6" height="22" rx="1.8" fill="#f4f6f8"/></g>`);
}

interface Live { upd: (b: Bld, t: number) => void }

export class PlantConsole {
  root: HTMLElement | null = null;
  private b: Bld | null = null;
  private raf = 0;
  private lastT = 0; private scrT = 0; private trT = 0;
  private lives: Live[] = [];
  private screens: { cv: HTMLCanvasElement; draw: NonNullable<NonNullable<Bld['def']['ctl']>['screens']>[number]['draw'] }[] = [];
  private trendCv: HTMLCanvasElement | null = null;
  private hist = new Map<number, number[][]>();      // uid → серии самописцев
  private ack = new Set<string>();                    // квитированные сигналы
  private prevOn = new Set<string>();
  private log: HTMLElement | null = null;
  private logs = new Map<number, [string, string, string][]>();  // uid → [время, текст, класс]
  private statusEl: HTMLElement | null = null;
  private stepsEl: HTMLElement | null = null;
  private annEl: HTMLElement | null = null;
  private remoteEl: HTMLElement | null = null;
  private onKey = (e: KeyboardEvent) => { if (e.code === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); e.stopPropagation(); this.ctx.close(); } };

  constructor(private parent: HTMLElement, private ctx: ConsoleCtx) {}
  get open() { return !!this.root; }
  get bld() { return this.b; }

  show(b: Bld) {
    this.hide();
    const sp = b.def.ctl?.console; if (!sp) return;
    this.b = b; this.ack.clear(); this.prevOn.clear();
    this.build(b, sp);
    window.addEventListener('keydown', this.onKey, true);
    this.lastT = performance.now();
    const loop = (now: number) => { this.raf = requestAnimationFrame(loop); this.frame(now); };
    this.raf = requestAnimationFrame(loop);
    audio.open();
  }
  hide() {
    if (!this.root) return;
    cancelAnimationFrame(this.raf); window.removeEventListener('keydown', this.onKey, true);
    this.root.remove(); this.root = null; this.b = null; this.lives = []; this.screens = []; this.trendCv = null;
  }

  private note(msg: string, cls = '') {
    if (!this.b) return;
    const d = new Date(), tm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const arr = this.logs.get(this.b.uid) ?? []; arr.unshift([tm, msg, cls]); if (arr.length > 40) arr.pop(); this.logs.set(this.b.uid, arr);
    this.renderLog();
  }
  private renderLog() {
    if (!this.log || !this.b) return;
    this.log.innerHTML = (this.logs.get(this.b.uid) ?? []).map(([t, m, c]) => `<div class="cs-ev ${c}"><time>${t}</time>${esc(m)}</div>`).join('') || '<div class="cs-ev dim">Событий пока нет</div>';
  }
  private press(id: string, label: string) {
    const b = this.b; if (!b) return;
    const msg = this.ctx.act(b, id);
    this.note(msg ? `${label}: ${msg}` : label, msg && /АВАР|удар|опасно|не |Нет|нет |Сначала|мало|Мало/.test(msg) ? 'warn' : '');
  }

  private build(b: Bld, sp: ConsoleSpec) {
    const root = el('div', 'console-ui');
    const ctl = b.def.ctl!;
    // шапка
    const head = el('div', 'cs-head');
    head.innerHTML = `<div class="cs-plate"><b>${esc(b.def.name)}</b><span>щит управления · блок №${b.uid % 100}</span></div>`;
    this.statusEl = el('div', 'cs-status'); head.append(this.statusEl);
    const x = el('button', 'cs-close', '<span>Esc / Q</span> Закрыть'); x.onclick = () => this.ctx.close(); head.append(x);
    root.append(head);
    // видеостена: мониторы станции и самописцы
    const wall = el('div', 'cs-wall');
    for (const s of ctl.screens ?? []) {
      const mon = el('div', 'cs-mon'); const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * (s.h / s.w)); mon.append(cv); wall.append(mon);
      this.screens.push({ cv, draw: s.draw });
    }
    if (sp.trends?.length) {
      const mon = el('div', 'cs-mon cs-trend'); const cv = document.createElement('canvas'); cv.width = 720; cv.height = 300; mon.append(cv); wall.append(mon); this.trendCv = cv;
      if (!this.hist.has(b.uid)) this.hist.set(b.uid, sp.trends.map(() => []));
    }
    root.append(wall);
    // середина: щит (секции) и правая колонка
    const mid = el('div', 'cs-mid');
    const board = el('div', 'cs-board');
    sp.sections.forEach((sec, si) => {
      const p = el('div', 'cs-sec');
      p.innerHTML = `<div class="cs-sec-t">${esc(sec.title)}</div>`;
      const inst = el('div', 'cs-inst'), desk = el('div', 'cs-desk');
      sec.items.forEach((it, ii) => { const node = this.item(it, `${si}_${ii}`); (['lever', 'button', 'estop', 'rotary'].includes(it.t) ? desk : inst).append(node); });
      if (inst.childElementCount) p.append(inst);
      if (desk.childElementCount) p.append(desk);
      for (const s of ['tl', 'tr', 'bl', 'br']) p.append(el('i', 'cs-screw ' + s));
      board.append(p);
    });
    mid.append(board);
    const side = el('div', 'cs-side');
    if (sp.alarms) {
      const ann = el('div', 'cs-ann-wrap');
      ann.innerHTML = '<div class="cs-side-t">Табло сигнализации</div>';
      this.annEl = el('div', 'cs-ann'); ann.append(this.annEl);
      const row = el('div', 'cs-ann-btns');
      const ackB = el('button', 'cs-mini', 'Квитировать'); ackB.onclick = () => { for (const [n, on] of sp.alarms!(b as unknown as PlantBld)) if (on) this.ack.add(n); audio.click(); this.note('Сигнализация квитирована'); };
      row.append(ackB); ann.append(row); side.append(ann);
    }
    if (sp.steps) { const w = el('div', 'cs-steps-wrap', '<div class="cs-side-t">Порядок пуска</div>'); this.stepsEl = el('ol', 'cs-steps'); w.append(this.stepsEl); side.append(w); }
    if (sp.remote) { const w = el('div', 'cs-remote-wrap', '<div class="cs-side-t">Станции этой сети</div>'); this.remoteEl = el('div', 'cs-remote'); w.append(this.remoteEl); side.append(w); }
    const lw = el('div', 'cs-log-wrap', '<div class="cs-side-t">Журнал событий</div>'); this.log = el('div', 'cs-log'); lw.append(this.log); side.append(lw);
    mid.append(side);
    root.append(mid);
    this.root = root; this.parent.append(root);
    this.renderLog();
    this.frame(performance.now(), true);
  }

  /** Один прибор или орган управления. */
  private item(it: ConsoleItem, uid: string): HTMLElement {
    const P = () => this.b as unknown as PlantBld;
    switch (it.t) {
      case 'gauge': {
        const n = el('div', 'cs-gauge', gaugeSvg(it.max, it.red ?? 1, it.unit, uid) + `<div class="cs-lcd"><span class="ghost">88888</span><span class="v"></span></div><label>${esc(it.label)}</label>`);
        const ndl = n.querySelector('.ndl') as SVGGElement, v = n.querySelector('.cs-lcd .v')!;
        let cur = 0;
        this.lives.push({ upd: () => { const val = it.v(P()); const k = Math.max(-0.02, Math.min(1.03, val / it.max)); cur += (k - cur) * 0.25; ndl.setAttribute('transform', `rotate(${(-135 + 270 * cur).toFixed(2)} 100 100)`); v.textContent = val.toFixed(it.dec ?? 0); } });
        return n;
      }
      case 'sync': {
        const n = el('div', 'cs-gauge cs-sync', syncSvg(uid) + `<div class="cs-lamps"><i class="cs-lamp green"></i><span>синхронно</span></div><label>${esc(it.label)}</label>`);
        const ndl = n.querySelector('.ndl') as SVGGElement, lamp = n.querySelector('.cs-lamp')!;
        this.lives.push({ upd: () => { const b = P(); const a = it.on(b) ? 0 : it.ang(b); ndl.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(1)} 100 100)`); lamp.classList.toggle('on', it.ok(b)); } });
        return n;
      }
      case 'bar': {
        const segs = Array.from({ length: 20 }, (_, i) => `<i class="${i / 20 >= (it.red ?? 0.85) ? 'r' : i / 20 >= (it.red ?? 0.85) - 0.2 ? 'y' : 'g'}"></i>`).join('');
        const n = el('div', 'cs-bar', `<div class="segs">${segs}</div><div class="val"></div><label>${esc(it.label)}</label>`);
        const ss = [...n.querySelectorAll('.segs i')], v = n.querySelector('.val')!;
        this.lives.push({ upd: () => { const val = it.v(P()), k = Math.max(0, Math.min(1, val / it.max)); ss.forEach((s, i) => s.classList.toggle('on', i < Math.round(k * 20))); v.textContent = `${Math.round(val)} ${it.unit}`; } });
        return n;
      }
      case 'digit': {
        const n = el('div', 'cs-digit', `<div class="cs-vfd"><span class="ghost">88888</span><span class="v"></span></div><label>${esc(it.label)}</label>`);
        const v = n.querySelector('.v')!;
        this.lives.push({ upd: () => { v.textContent = it.v(P()); } });
        return n;
      }
      case 'lamp': {
        const n = el('div', 'cs-lampbox', `<i class="cs-lamp big ${it.col}"></i><label>${esc(it.label)}</label>`);
        const l = n.querySelector('.cs-lamp')!;
        this.lives.push({ upd: (_b, t) => { l.classList.toggle('on', it.on(P(), t)); } });
        return n;
      }
      case 'lever': {
        const [c0, c1] = COLS[it.knob ?? 'black'];
        const n = el('button', 'cs-lever', `<div class="cs-lamp-row"><i class="cs-lamp green"></i><i class="cs-lamp red"></i></div>
          <div class="cs-gate"><span class="mk on">ВКЛ</span><span class="mk off">ОТКЛ</span><i class="slot"></i>
          <div class="arm"><i class="rod"></i><i class="knob" style="--k0:${c0};--k1:${c1}"></i></div><i class="hub"></i></div>
          <label>${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ''}</label>`);
        const [lg, lr] = [...n.querySelectorAll('.cs-lamp')];
        n.onclick = () => { this.press(it.id, it.label); };
        this.lives.push({ upd: () => { const on = it.on(P()); n.classList.toggle('on', on); lg.classList.toggle('on', on); lr.classList.toggle('on', !on); } });
        return n;
      }
      case 'button': {
        const [c0, c1] = COLS[it.col];
        const n = el('button', 'cs-btn', `<i class="cs-lamp ${it.col === 'red' ? 'red' : 'yellow'} tiny"></i><span class="bz"><span class="cap" style="--c0:${c0};--c1:${c1}"></span></span><label>${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ''}</label>`);
        const cap = n.querySelector('.cap')!, lamp = n.querySelector('.cs-lamp')!;
        n.onclick = () => { this.press(it.id, it.label); n.classList.add('down'); setTimeout(() => n.classList.remove('down'), 160); };
        this.lives.push({ upd: (_b, t) => { const lit = !!it.lamp?.(P(), t); cap.classList.toggle('lit', lit); lamp.classList.toggle('on', lit); } });
        return n;
      }
      case 'estop': {
        const n = el('div', 'cs-estop', `<div class="ring">${svg(160, 160, `<defs><path id="arc${uid}" d="M 22 80 A 58 58 0 0 1 138 80"/></defs><circle cx="80" cy="80" r="76" fill="#f2c218" stroke="#7a5a08" stroke-width="3"/><text font-size="13" font-weight="800" fill="#1a1406" letter-spacing="1"><textPath href="#arc${uid}" startOffset="50%" text-anchor="middle">АВАРИЙНЫЙ ОСТАНОВ</textPath></text>`)}
          <button class="mush"></button><button class="cover" title=""><span>поднять крышку</span></button></div><label>${esc(it.label)}</label>`);
        const cover = n.querySelector('.cover') as HTMLButtonElement, mush = n.querySelector('.mush') as HTMLButtonElement;
        cover.onclick = () => { n.classList.toggle('open'); audio.click(); };
        mush.onclick = () => { if (!n.classList.contains('open')) return; this.press(it.id, it.label); n.classList.add('hit'); setTimeout(() => { n.classList.remove('hit', 'open'); }, 700); };
        return n;
      }
      case 'rotary': {
        const N = it.names.length, span = N <= 2 ? 90 : N === 3 ? 120 : 150, ang = (i: number) => -span / 2 + (span * i) / Math.max(1, N - 1);
        const labels = it.names.map((nm, i) => { const a = (ang(i) * Math.PI) / 180; return `<button class="pos" data-i="${i}" style="left:${50 + Math.sin(a) * 47}%;top:${50 - Math.cos(a) * 47}%">${esc(nm)}</button>`; }).join('');
        const n = el('div', 'cs-rot', `<div class="dial">${rotarySvg(uid)}${labels}</div><label>${esc(it.label)}</label>`);
        const knob = n.querySelector('.knob') as SVGGElement;
        n.querySelectorAll<HTMLButtonElement>('.pos').forEach((btn) => {
          btn.onclick = () => {
            const to = +btn.dataset.i!, from = it.pos(P());
            if (to === from) return;
            const seq: string[] = [];
            if (it.step) { for (let k = 0; k < Math.abs(to - from); k++) seq.push(to > from ? it.step[1] : it.step[0]); }
            else if (it.cycle) { for (let k = 0; k < ((to - from + N) % N); k++) seq.push(it.cycle); }
            seq.forEach((id, k) => setTimeout(() => { if (this.b) { const msg = this.ctx.act(this.b, id); if (k === seq.length - 1) this.note(`${it.label}: ${msg ?? it.names[to]}`); } }, k * 90));
            audio.toggle();
          };
        });
        let cur = ang(it.pos(P()));
        this.lives.push({ upd: () => { const i = it.pos(P()); cur += (ang(i) - cur) * 0.45; knob.setAttribute('transform', `rotate(${cur.toFixed(1)} 60 60)`); n.querySelectorAll('.pos').forEach((p, k) => p.classList.toggle('sel', k === i)); } });
        return n;
      }
    }
  }

  private frame(now: number, force = false) {
    const b = this.b; if (!b || !this.root) return;
    const dt = Math.min(0.2, (now - this.lastT) / 1000); this.lastT = now;
    const t = now / 1000, sp = b.def.ctl!.console!;
    // снесли станцию или вышли из мира — закрываем
    if (!this.ctx.factory.byUid.has(b.uid)) { this.ctx.close(); return; }
    for (const l of this.lives) l.upd(b, t);
    if (this.statusEl) this.statusEl.textContent = b.status;
    // мониторы — 4 раза в секунду (как в операторской, но крупнее)
    this.scrT -= dt;
    if (force || this.scrT <= 0) {
      this.scrT = 0.25;
      for (const s of this.screens) { const g = s.cv.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); s.draw(g, b as unknown as PlantBld, s.cv.width, s.cv.height, t); }
      this.annunciator(b, sp, t);
      if (this.stepsEl && sp.steps) { let first = true; this.stepsEl.innerHTML = sp.steps.map(([l, f]) => { const d = f(b as unknown as PlantBld), cls = d ? 'done' : first ? 'next' : ''; if (!d) first = false; return `<li class="${cls}">${esc(l)}</li>`; }).join(''); }
      if (this.remoteEl) this.remote(b);
    } else this.annunciator(b, sp, t, true);
    // самописцы: точка раз в секунду, 5 минут
    this.trT -= dt;
    if (sp.trends && (force || this.trT <= 0)) {
      this.trT = 1;
      const h = this.hist.get(b.uid)!;
      sp.trends.forEach((tr, i) => { h[i].push(tr.v(b as unknown as PlantBld)); if (h[i].length > 300) h[i].shift(); });
      this.drawTrend(sp, h);
    }
  }

  private annunciator(b: Bld, sp: ConsoleSpec, t: number, blinkOnly = false) {
    if (!this.annEl || !sp.alarms) return;
    const al = sp.alarms(b as unknown as PlantBld);
    if (!blinkOnly || this.annEl.childElementCount !== al.length) {
      if (this.annEl.childElementCount !== al.length) this.annEl.innerHTML = al.map(([n]) => `<div class="cs-tile"><span>${esc(n)}</span></div>`).join('');
      let fresh = false;
      al.forEach(([n, on]) => { if (on && !this.prevOn.has(n)) { fresh = true; this.ack.delete(n); this.note('Сигнал: ' + n, 'warn'); } if (!on) this.ack.delete(n); });
      this.prevOn = new Set(al.filter((a) => a[1]).map((a) => a[0]));
      if (fresh) audio.buzzer();
    }
    const blink = Math.floor(t * 2.5) % 2 === 0;
    [...this.annEl.children].forEach((tile, i) => { const [n, on] = al[i]; tile.className = 'cs-tile' + (on ? (this.ack.has(n) ? ' lit' : blink ? ' lit flash' : ' flash') : ''); });
  }

  private drawTrend(sp: ConsoleSpec, h: number[][]) {
    const cv = this.trendCv; if (!cv) return;
    // холст — по размеру монитора (без чёрных полей), чёткий на любом экране
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (r.width > 10 && (Math.abs(cv.width - r.width * dpr) > 2 || Math.abs(cv.height - r.height * dpr) > 2)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const g = cv.getContext('2d')!, W = cv.width, H = cv.height, k = Math.max(0.6, H / 300);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#071017'; g.fillRect(0, 0, W, H);
    const neg = h.some((s) => s.some((v) => v < 0));
    const top = 34 * k, bot = H - 18 * k, mid = neg ? (top + bot) / 2 : bot;
    g.strokeStyle = '#123040'; g.lineWidth = 1;
    for (let k = 0; k <= 6; k++) { const y = top + ((bot - top) * k) / 6; g.beginPath(); g.moveTo(10, y); g.lineTo(W - 10, y); g.stroke(); }
    for (let k = 0; k <= 10; k++) { const x = 10 + ((W - 20) * k) / 10; g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); }
    g.font = `600 ${Math.round(15 * k)}px monospace`; let lx = 12 * k;
    sp.trends!.forEach((tr, i) => {
      const s = h[i], sc = (v: number) => mid - (v / tr.max) * (neg ? (bot - top) / 2 : bot - top);
      g.strokeStyle = tr.col; g.lineWidth = 2.4 * k; g.beginPath();
      s.forEach((v, k) => { const x = 10 + ((W - 20) * (k + 300 - s.length)) / 299, y = Math.max(top, Math.min(bot, sc(v))); if (k) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
      const last = s[s.length - 1] ?? 0, txt = `▬ ${tr.label} ${fmt(last, Math.abs(last) < 100 ? 1 : 0)} ${tr.unit}`;
      g.fillStyle = tr.col; g.fillText(txt, lx, 22 * k); lx += g.measureText(txt).width + 22 * k;
    });
    if (neg) { g.strokeStyle = '#3a5a6a'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(10, mid); g.lineTo(W - 10, mid); g.stroke(); g.setLineDash([]); }
    g.fillStyle = '#4f7a8c'; g.font = `${Math.round(13 * k)}px monospace`; g.textAlign = 'right'; g.fillText('5 мин', W - 10, H - 4 * k); g.textAlign = 'left';
  }

  private remote(b: Bld) {
    const list = this.ctx.factory.list.filter((o) => o !== b && o.def.ctl?.console && o.enet && o.enet === b.enet);
    const sig = list.map((o) => o.uid + ':' + Math.round(o.out)).join();
    if (this.remoteEl!.dataset.sig === sig) return;
    this.remoteEl!.dataset.sig = sig;
    this.remoteEl!.replaceChildren(...(list.length ? list.map((o) => {
      const c = el('div', 'cs-rcard', `<div><b>${esc(o.def.name)}</b><span>${esc(o.status.slice(0, 70))}</span></div>`);
      const go = el('button', 'cs-mini', 'Пульт →'); go.onclick = () => { audio.click(); this.show(o); };
      c.append(go); return c;
    }) : [el('div', 'cs-ev dim', 'В этой сети нет станций с пультом')]));
  }
}
