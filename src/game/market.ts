// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Этап 5: живой рынок (тренды цен, события, ИИ-корпорации) и банк (кредиты, вклад).
// Всё детерминировано по seed и времени (ГПСЧ с сохраняемым состоянием) — заготовка под мультиплеер.
import { ITEMS } from '../data/items';

export interface MarketEvent { id: number; title: string; desc: string; items: string[]; mul: number; buyMul?: number; until: number; kind: 'boom' | 'crash' | 'shortage' | 'dump' }
export interface Corp { name: string; color: string; capital: number; growth: number; focus: string[]; mood: string }
export interface Loan { debt: number; rate: number; taken: number; overdue: number }

/** Товары, которыми торгуют корпорации и которые «гуляют» на рынке. */
const TRADED = ['wood', 'stone', 'coal', 'iron_ore', 'copper_ore', 'tin_ore', 'clay', 'plank', 'stone_brick', 'brick', 'charcoal', 'iron_ingot', 'copper_ingot', 'tin_ingot', 'bronze_ingot', 'iron_plate', 'copper_plate', 'bronze_plate', 'iron_rod', 'copper_pipe', 'gear', 'iron_gear', 'frame', 'mechanism', 'boiler_unit', 'copper_wire', 'coil', 'motor', 'bulb', 'plastic', 'rubber', 'circuit', 'sulfur', 'salt', 'resin', 'spare_parts', 'bullet', 'cartridge'];
const CORPS0: [string, string, string[]][] = [
  ['Ржавые братья', '#c8643a', ['iron_ingot', 'iron_plate', 'iron_rod', 'frame', 'coal']],
  ['Медь и сыновья', '#d9973a', ['copper_ingot', 'copper_plate', 'copper_pipe', 'copper_wire', 'coil', 'boiler_unit']],
  ['Имперская сталь', '#6a8ab0', ['gear', 'mechanism', 'motor', 'bronze_ingot', 'bronze_plate', 'circuit']],
];
export const BANK_RATE: Record<string, number> = { peaceful: 0.02, normal: 0.05, custom: 0.05, hard: 0.08, hardcore: 0.12 };

export class Market {
  trend: Record<string, number> = {};
  hist: Record<string, number[]> = {};
  events: MarketEvent[] = [];
  log: string[] = [];
  corps: Corp[] = CORPS0.map(([name, color, focus], i) => ({ name, color, capital: 20000 + i * 8000, growth: 0.012 + i * 0.004, focus, mood: 'Стабильно' }));
  loan: Loan | null = null;
  deposit = 0;
  private state: number;
  private t = 0; private evT = 240; private evId = 1; private payT = 0;

  constructor(seed: number, private difficulty: string) {
    this.state = seed ^ 0x5bd1e995;
    for (const id of TRADED) { this.trend[id] = 1; this.hist[id] = []; }
  }
  private rnd() {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  get rate() { return BANK_RATE[this.difficulty] ?? 0.05; }

  /** Множитель цены продажи товара (тренд × события). */
  mul(id: string): number {
    let m = this.trend[id] ?? 1;
    for (const e of this.events) if (e.items.includes(id)) m *= e.mul;
    return m;
  }
  /** Множитель цены покупки сырья (дефицит). */
  buyMul(id: string): number { let m = 1; for (const e of this.events) if (e.buyMul && e.items.includes(id)) m *= e.buyMul; return m; }

  /** Шаг рынка (dt — игровые секунды). sat — насыщение рынка (общий объект фабрики), day — длина суток. */
  tick(dt: number, sat: Record<string, number>, onEvent: (e: MarketEvent) => void) {
    this.t += dt;
    // тренды: случайное блуждание с возвратом к 1, раз в 30 с
    if (Math.floor(this.t / 30) !== Math.floor((this.t - dt) / 30)) {
      for (const id of TRADED) {
        const v = this.trend[id];
        this.trend[id] = Math.max(0.6, Math.min(1.6, v + (1 - v) * 0.08 + (this.rnd() - 0.5) * 0.09));
        const h = this.hist[id]; h.push(+(ITEMS[id].price * this.mul(id)).toFixed(2)); if (h.length > 48) h.shift();
      }
      // корпорации «производят» свои товары — насыщают рынок и растут
      for (const c of this.corps) {
        const boom = this.events.some((e) => e.kind === 'boom' && e.items.some((i) => c.focus.includes(i)));
        c.capital *= 1 + c.growth * (boom ? 2.5 : 1) * (0.6 + this.rnd() * 0.8) * 0.25;
        for (const id of c.focus) sat[id] = (sat[id] ?? 0) + 2 + this.rnd() * 3;
        c.mood = boom ? 'Растёт на буме' : this.rnd() < 0.2 ? 'Расширяет заводы' : 'Стабильно';
      }
    }
    // события
    this.events = this.events.filter((e) => e.until > this.t);
    this.evT -= dt;
    if (this.evT <= 0) { this.evT = 360 + this.rnd() * 360; const e = this.makeEvent(sat); this.events.push(e); this.log.unshift(`${e.title}: ${e.desc}`); this.log.length = Math.min(this.log.length, 12); onEvent(e); }
  }
  private makeEvent(sat: Record<string, number>): MarketEvent {
    const pick = () => TRADED[Math.floor(this.rnd() * TRADED.length)];
    const r = this.rnd(), id = pick(), name = ITEMS[id].name.toLowerCase(), dur = 240 + this.rnd() * 300;
    const base = { id: this.evId++, until: this.t + dur };
    if (r < 0.3) return { ...base, kind: 'boom', items: [id], mul: 1.7, title: 'Бум спроса', desc: `${name} нарасхват: цена ×1.7` };
    if (r < 0.55) return { ...base, kind: 'crash', items: [id], mul: 0.55, title: 'Обвал цен', desc: `рынок завален: ${name} дешевле вдвое` };
    if (r < 0.78) {
      const raw = ['coal', 'iron_ore', 'copper_ore', 'tin_ore', 'wood', 'stone', 'clay'][Math.floor(this.rnd() * 7)];
      return { ...base, kind: 'shortage', items: [raw], mul: 1.4, buyMul: 1.8, title: 'Дефицит сырья', desc: `не хватает: ${ITEMS[raw].name.toLowerCase()} — продажа ×1.4, покупка ×1.8` };
    }
    const c = this.corps[Math.floor(this.rnd() * this.corps.length)], cid = c.focus[Math.floor(this.rnd() * c.focus.length)];
    sat[cid] = (sat[cid] ?? 0) + 150;
    return { ...base, kind: 'dump', items: [cid], mul: 0.7, title: 'Демпинг', desc: `«${c.name}» сбивает цену: ${ITEMS[cid].name.toLowerCase()} ×0.7` };
  }

  // ───────── банк ─────────
  /** Кредитный лимит: половина стоимости завода + деньги, минимум $2000. */
  limit(worth: number) { return Math.max(2000, Math.round(worth * 0.5)); }
  borrow(amount: number) {
    if (!this.loan) this.loan = { debt: 0, rate: this.rate, taken: this.t, overdue: 0 };
    this.loan.debt += amount;
  }
  /** Проценты и ежесуточный обязательный платёж (10% долга). Возвращает изменение денег. */
  bankTick(dt: number, daySec: number, money: number, note: (s: string, warn?: boolean) => void): number {
    let delta = 0;
    if (this.deposit > 0) { const inc = this.deposit * (this.rate * 0.25) * dt / daySec; this.deposit += inc; }
    if (!this.loan) return 0;
    this.loan.debt *= 1 + this.loan.rate * dt / daySec;
    this.payT += dt;
    if (this.payT >= daySec / 4) { // платёж каждые 6 игровых часов
      this.payT = 0;
      const due = Math.min(this.loan.debt, Math.max(50, this.loan.debt * 0.025));
      if (money >= due) { delta -= due; this.loan.debt -= due; this.loan.overdue = 0; note(`Платёж по кредиту: −$${Math.round(due).toLocaleString('ru-RU')}`); }
      else { this.loan.overdue++; this.loan.debt *= 1.05; note(`Просрочка по кредиту! Долг вырос на 5% (${this.loan.overdue})`, true); }
      if (this.loan.debt < 1) this.loan = null;
    }
    return delta;
  }
  repay(amount: number) { if (!this.loan) return 0; const a = Math.min(amount, this.loan.debt); this.loan.debt -= a; if (this.loan.debt < 1) this.loan = null; return a; }

  save() { return { trend: this.trend, hist: this.hist, events: this.events, log: this.log, corps: this.corps, loan: this.loan, deposit: this.deposit, state: this.state, t: this.t, evT: this.evT, evId: this.evId, payT: this.payT }; }
  load(d: ReturnType<Market['save']> | undefined) {
    if (!d) return;
    Object.assign(this.trend, d.trend); Object.assign(this.hist, d.hist);
    this.events = d.events ?? []; this.log = d.log ?? []; if (d.corps?.length) this.corps = d.corps;
    this.loan = d.loan ?? null; this.deposit = d.deposit ?? 0; this.state = d.state ?? this.state; this.t = d.t ?? 0; this.evT = d.evT ?? 240; this.evId = d.evId ?? 1; this.payT = d.payT ?? 0;
  }
}
export const TRADED_ITEMS = TRADED;
