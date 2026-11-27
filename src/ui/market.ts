// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Окно «Рынок и банк» (K): цены с графиками, события, корпорации-конкуренты, кредиты и вклад.
import { el } from './hud';
import { ITEMS, itemIcon } from '../data/items';
import type { Market } from '../game/market';
import { TRADED_ITEMS } from '../game/market';
import { audio } from '../audio/audio';

export interface MarketCtx {
  market: Market;
  price: (id: string) => number;
  money: () => number;
  worth: () => number;
  borrow: (n: number) => void;
  repay: (n: number) => void;
  deposit: (n: number) => void;
  withdraw: (n: number) => void;
  close: () => void;
}
const fmt = (n: number) => '$' + Math.round(n).toLocaleString('ru-RU');

export class MarketPanel {
  root = el('div', 'panel market hidden');
  private tab: 'prices' | 'events' | 'corps' | 'bank' = 'prices';
  private sig = '';
  constructor(parent: HTMLElement, private ctx: MarketCtx) { parent.append(this.root); }
  get open() { return !this.root.classList.contains('hidden'); }
  show(v: boolean) { this.root.classList.toggle('hidden', !v); this.sig = ''; if (v) this.render(); }
  update() { if (!this.open) return; const m = this.ctx.market; const sig = JSON.stringify([this.tab, Math.round(this.ctx.money()), m.events.length, m.log[0], m.loan && Math.round(m.loan.debt), Math.round(m.deposit), m.hist.iron_ingot?.length, m.hist.iron_ingot?.at(-1)]); if (sig !== this.sig) this.render(); }

  private render() {
    const m = this.ctx.market;
    this.sig = JSON.stringify([this.tab, Math.round(this.ctx.money()), m.events.length, m.log[0], m.loan && Math.round(m.loan.debt), Math.round(m.deposit), m.hist.iron_ingot?.length, m.hist.iron_ingot?.at(-1)]);
    const head = el('div', 'panel-head', `<h2>Рынок и банк</h2><span>${fmt(this.ctx.money())} · состояние ${fmt(this.ctx.worth())}</span>`);
    const x = el('button', 'x', '✕'); x.onclick = () => this.ctx.close(); head.append(x);
    const tabs = el('div', 'tabs');
    for (const [id, name] of [['prices', 'Цены'], ['events', `События${m.events.length ? ` · ${m.events.length}` : ''}`], ['corps', 'Корпорации'], ['bank', 'Банк']] as const) {
      const t = el('button', 'tab' + (this.tab === id ? ' sel' : '')); t.textContent = name; t.onclick = () => { this.tab = id; audio.click(); this.render(); }; tabs.append(t);
    }
    const body = el('div', 'mk-body');
    if (this.tab === 'prices') body.append(this.prices());
    else if (this.tab === 'events') body.append(this.events());
    else if (this.tab === 'corps') body.append(this.corps());
    else body.append(this.bank());
    this.root.replaceChildren(head, tabs, body);
  }

  private prices() {
    const m = this.ctx.market, wrap = el('div', 'mk-prices');
    const rows = TRADED_ITEMS.map((id) => ({ id, p: this.ctx.price(id), mul: m.mul(id) })).sort((a, b) => b.mul - a.mul);
    for (const r of rows) {
      const it = ITEMS[r.id], pct = Math.round((r.mul - 1) * 100), ev = m.events.find((e) => e.items.includes(r.id));
      const row = el('div', 'mk-row' + (ev ? ' ev' : ''), `<img src="${itemIcon(r.id)}"><span class="mk-name">${it.name}${ev ? `<small>${ev.title}</small>` : ''}</span><span class="mk-price">${fmt(r.p)}</span><span class="mk-trend ${pct > 2 ? 'up' : pct < -2 ? 'down' : ''}">${pct > 0 ? '▲' : pct < 0 ? '▼' : '•'} ${Math.abs(pct)}%</span>`);
      row.append(spark(m.hist[r.id] ?? [], pct >= 0 ? '#5fcf7a' : '#ef5a4a'));
      wrap.append(row);
    }
    const note = el('p', 'panel-note', 'Цена сбыта = базовая × тренд рынка × события ÷ насыщение (чем больше вы и корпорации продаёте одного товара, тем он дешевле). Тренды меняются каждые 30 секунд; выгодно продавать то, что растёт, и придерживать подешевевшее на складе.');
    const box = el('div'); box.append(wrap, note); return box;
  }
  private events() {
    const m = this.ctx.market, box = el('div', 'mk-events');
    if (!m.events.length) box.append(el('p', 'm-empty', 'Сейчас рынок спокоен. События случаются каждые 6–12 минут.'));
    for (const e of m.events) box.append(el('div', 'mk-ev ' + e.kind, `<b>${e.title}</b><span>${e.desc}</span><img src="${itemIcon(e.items[0])}">`));
    box.append(el('h3', '', 'Хроника'));
    if (!m.log.length) box.append(el('p', 'm-empty', 'Пока ничего не произошло.'));
    for (const l of m.log) box.append(el('div', 'mk-log', l));
    return box;
  }
  private corps() {
    const m = this.ctx.market, box = el('div', 'mk-corps');
    const all = [...m.corps.map((c) => ({ name: c.name, color: c.color, cap: c.capital, mood: c.mood, focus: c.focus, me: false })), { name: 'Ваш завод', color: '#ffb23e', cap: this.ctx.worth(), mood: '', focus: [] as string[], me: true }].sort((a, b) => b.cap - a.cap);
    const max = Math.max(...all.map((a) => a.cap));
    all.forEach((c, i) => {
      const r = el('div', 'mk-corp' + (c.me ? ' me' : ''), `<span class="mk-place">${i + 1}</span><div class="mk-cinfo"><b style="color:${c.color}">${c.name}</b><small>${c.me ? 'деньги + стоимость построек + вклад − долг' : `${c.mood} · производит: ${c.focus.slice(0, 4).map((f) => ITEMS[f].name.toLowerCase()).join(', ')}`}</small><div class="mk-bar"><i style="width:${(c.cap / max) * 100}%;background:${c.color}"></i></div></div><span class="mk-cap">${fmt(c.cap)}</span>`);
      box.append(r);
    });
    box.append(el('p', 'panel-note', 'Корпорации-конкуренты растут и сбывают свои товары — это сбивает цены на них (насыщение). Иногда они устраивают демпинг. Обгоните их всех по состоянию!'));
    return box;
  }
  private bank() {
    const m = this.ctx.market, box = el('div', 'mk-bank');
    const lim = m.limit(this.ctx.worth()), debt = m.loan?.debt ?? 0, free = Math.max(0, lim - debt);
    box.append(el('div', 'm-stats', `<span>Ставка <b>${Math.round(m.rate * 100)}%</b> в сутки</span><span>Долг <b>${fmt(debt)}</b></span><span>Кредитный лимит <b>${fmt(lim)}</b></span>${m.loan?.overdue ? `<span class="bad">Просрочек <b>${m.loan.overdue}</b></span>` : ''}`));
    const take = el('div', 'oc-row');
    for (const n of [1000, 5000, 20000, 100000, 500000]) { const b = el('button', 'tab' + (n > free ? ' off' : '')); b.textContent = `Взять ${fmt(n)}`; b.onclick = () => { if (n > free) { audio.deny(); return; } this.ctx.borrow(n); this.render(); }; take.append(b); }
    const pay = el('div', 'oc-row');
    for (const [label, k] of [['Погасить 25%', 0.25], ['Погасить 50%', 0.5], ['Погасить всё', 1]] as [string, number][]) { const b = el('button', 'tab' + (!debt ? ' off' : '')); b.textContent = label; b.onclick = () => { if (!debt) return; this.ctx.repay(debt * k); this.render(); }; pay.append(b); }
    box.append(el('h3', '', 'Кредит'), take, pay, el('p', 'panel-note', 'Проценты начисляются непрерывно. Каждые 6 игровых часов банк сам списывает платёж 2.5% долга (минимум $50); если денег не хватает — просрочка и штраф +5% к долгу. Лимит — половина стоимости вашего завода (но не меньше $2000).'));
    box.append(el('h3', '', `Вклад · ${fmt(m.deposit)} · доход ${Math.round(m.rate * 25)}% в сутки`));
    const dep = el('div', 'oc-row');
    for (const n of [1000, 10000, 100000]) { const b = el('button', 'tab'); b.textContent = `Положить ${fmt(n)}`; b.onclick = () => { this.ctx.deposit(n); this.render(); }; dep.append(b); }
    const wd = el('button', 'tab' + (!m.deposit ? ' off' : '')); wd.textContent = 'Снять всё'; wd.onclick = () => { this.ctx.withdraw(m.deposit); this.render(); }; dep.append(wd);
    box.append(dep);
    return box;
  }
}

function spark(h: number[], color: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 96; c.height = 26; c.className = 'mk-spark';
  const g = c.getContext('2d')!;
  if (h.length < 2) return c;
  const lo = Math.min(...h), hi = Math.max(...h), r = hi - lo || 1;
  g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath();
  h.forEach((v, i) => { const x = (i / (h.length - 1)) * 94 + 1, y = 24 - ((v - lo) / r) * 22; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.stroke();
  return c;
}
