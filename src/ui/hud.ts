// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Игровой интерфейс (HTML-оверлей): HUD, хотбар, инвентарь, подсказки, пауза.
import { ITEMS, itemIcon } from '../data/items';
import { HOTBAR, type Inventory } from '../game/inventory';
import { audio } from '../audio/audio';
import { settings, keyName } from '../core/settings';

import { el } from '@n1ks/engine'; // N1ks Engine: построитель элементов
export { el };

export class Hud {
  root = el('div', 'hud');
  private money = el('div', 'hud-chip money');
  private clock = el('div', 'hud-chip clock');
  private place = el('div', 'hud-chip place');
  private debug = el('pre', 'hud-debug');
  private bars = el('div', 'hud-bars');
  private hp = this.bar('hp', 'Здоровье'); private food = this.bar('food', 'Сытость'); private tox = this.bar('tox', 'Токсичн.');
  private hotbar = el('div', 'hotbar');
  private target = el('div', 'hud-target');
  private toasts = el('div', 'toasts');
  private hint = el('div', 'hud-hint');
  private buildHint = el('div', 'build-hint hidden');
  readonly rightCol = el('div', 'hud-right');
  private quest = el('div', 'quest hidden');
  private invPanel = el('div', 'panel inv-panel hidden');
  private tooltip = el('div', 'tooltip hidden');
  private held: number | null = null;
  selected = 0;
  invOpen = false;
  onSelect: (i: number) => void = () => {};
  /** Баки машин игрока (пакет «Автозаправка»): показываются в инвентаре. */
  tanks: () => { name: string; fuel: number; tank: number; dist: number; drive: boolean }[] = () => [];

  constructor(parent: HTMLElement, private inv: Inventory) {
    const top = el('div', 'hud-top');
    top.append(this.money, this.clock, this.place);
    this.root.append(top, this.debug, this.bars, this.hotbar, el('div', 'crosshair'), this.target, this.toasts, this.hint, this.buildHint, this.rightCol, this.invPanel, this.tooltip);
    this.rightCol.append(this.quest);
    parent.append(this.root);
    this.refreshKeys();
    inv.onChange = () => this.refresh();
    this.refresh();
  }

  private bar(cls: string, label: string) {
    const w = el('div', 'bar ' + cls, `<span class="bar-label">${label}</span><div class="bar-track"><div class="bar-fill"></div></div><span class="bar-val"></span>`);
    this.bars.append(w);
    return { fill: w.querySelector('.bar-fill') as HTMLElement, val: w.querySelector('.bar-val') as HTMLElement, root: w };
  }

  private armorEl: HTMLElement | null = null;
  /** Броня: маленькая плашка рядом со здоровьем. */
  setArmor(a: number) {
    if (!this.armorEl) { this.armorEl = el('span', 'armor-badge'); this.hp.root.append(this.armorEl); }
    this.armorEl.style.display = a > 0 ? '' : 'none';
    this.armorEl.textContent = `броня ${Math.round(a * 100)}%`;
    this.armorEl.title = `Броня: поглощает ${Math.round(a * 100)}% урона`;
  }
  setTox(v: number, visible: boolean) {
    this.tox.root.style.display = visible ? '' : 'none';
    this.tox.fill.style.width = v + '%'; this.tox.val.textContent = String(Math.ceil(v));
    this.tox.root.classList.toggle('warn', v > 60);
  }
  setStats(hp: number, hunger: number, hungerOn: boolean) {
    this.hp.fill.style.width = hp + '%'; this.hp.val.textContent = String(Math.ceil(hp));
    this.food.root.style.display = hungerOn ? '' : 'none';
    this.food.fill.style.width = hunger + '%'; this.food.val.textContent = String(Math.ceil(hunger));
    this.food.root.classList.toggle('warn', hunger < 20);
  }
  setTop(money: number, day: number, t: number, biome: string) {
    this.money.textContent = money === Infinity ? '$ ∞' : '$ ' + Math.round(money).toLocaleString('ru-RU');
    const mins = Math.floor(t * 24 * 60), hh = Math.floor(mins / 60), mm = Math.floor((mins % 60) / 10) * 10;
    this.clock.textContent = `День ${day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    this.place.textContent = biome;
  }
  setDebug(text: string | null) { this.debug.textContent = text ?? ''; this.debug.style.display = text ? '' : 'none'; }
  private targetSig = '';
  /** Подпись цели следует за курсором (чуть правее и ниже указателя). */
  /** Масштаб интерфейса (CSS zoom на корне HUD): координаты экрана переводим в координаты внутри HUD. */
  private get zoom() { return parseFloat(this.root.style.getPropertyValue('zoom')) || 1; }
  moveTarget(x0: number, y0: number) {
    const z = this.zoom, x = x0 / z, y = y0 / z, W = window.innerWidth / z, H = window.innerHeight / z;
    const w = this.target.offsetWidth || 170, h = this.target.offsetHeight || 60;
    const left = Math.min(W - w - 8, x + 18), top = Math.min(H - h - 8, y + 22);
    this.target.style.left = Math.max(8, left) + 'px'; this.target.style.top = Math.max(8, top) + 'px';
  }
  setTarget(name: string | null, frac: number | null = 1, note = '', good = false) {
    if (!name) { this.target.classList.remove('show'); this.targetSig = ''; return; }
    this.target.classList.add('show');
    const sig = name + frac + note;
    if (sig === this.targetSig) return;
    this.targetSig = sig;
    this.target.innerHTML = `<div class="t-name">${name}</div>${frac !== null ? `<div class="t-track"><div class="t-fill" style="width:${frac * 100}%"></div></div>` : ''}${note ? `<div class="t-note${good ? ' good' : ''}">${note}</div>` : ''}`;
  }
  private questSig = '';
  onQuestClose: () => void = () => {};
  setQuest(title: string | null, text = '', val = 0, goal = 1, hint = '', idx = 0, total = 1) {
    this.quest.classList.toggle('hidden', !title);
    if (!title) return;
    const sig = [title, val, goal, idx].join('|');
    if (sig === this.questSig) return;
    this.questSig = sig;
    const v = Math.min(val, goal);
    this.quest.innerHTML = `<div class="q-head"><span>Задание ${idx + 1}/${total}</span><button class="x" title="Скрыть обучение">✕</button></div><b>${title}</b><p>${text}</p><div class="t-track"><div class="t-fill" style="width:${(v / goal) * 100}%"></div></div><div class="q-foot"><small>${hint}</small><span>${Math.floor(v).toLocaleString('ru-RU')}/${goal.toLocaleString('ru-RU')}</span></div>`;
    (this.quest.querySelector('.x') as HTMLElement).onclick = () => this.onQuestClose();
  }
  /** Постоянная строка подсказок над хотбаром: клавиши берутся из настроек (с учётом переназначения). */
  refreshKeys() {
    const k = (id: string) => keyName(settings.keys[id]);
    const items: [string, string][] = [
      ['Shift / 2×W', 'бег'], ['ЛКМ', 'добыть'], ...(settings.firstPerson ? [['Мышь', 'обзор'], ['ПКМ', 'съесть / отмена']] as [string, string][] : [['ПКМ зажать', 'камера'], ['ПКМ клик', 'съесть / отмена'], ['Колёсико', 'зум']] as [string, string][]), ['1–9', 'слот'], [k('view'), settings.firstPerson ? 'вид сбоку' : 'от первого лица'],
      [k('inventory'), 'инвентарь'], [k('build'), 'стройка'], [k('interact'), 'открыть'],
      [k('rotate'), 'повернуть'], [k('remove'), 'снос'], [k('research'), 'наука'],
      [k('map'), 'карта'], [k('market'), 'рынок'], [k('achievements'), 'достижения'], [k('wiki'), 'справка'], ['Esc', 'пауза'],
    ];
    this.hint.innerHTML = items.map(([key, what]) => `<span><kbd>${key}</kbd>${what}</span>`).join('');
  }
  private buildSig = '';
  setBuildHint(html: string | null) {
    this.buildHint.classList.toggle('hidden', !html);
    if (html && html !== this.buildSig) { this.buildSig = html; this.buildHint.innerHTML = html; }
  }
  /** Скрыть прицел/подсказки, когда открыт любой интерфейс. */
  setUiOpen(open: boolean) { this.root.classList.toggle('ui-open', open); }
  toast(text: string, icon?: string, kind = '') {
    const t = el('div', 'toast ' + kind, (icon ? `<img src="${icon}">` : '') + `<span>${text}</span>`);
    this.toasts.prepend(t);
    while (this.toasts.children.length > 6) this.toasts.lastChild!.remove();
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  }

  private slotEl(i: number): HTMLElement {
    const s = this.inv.slots[i];
    const d = el('div', 'slot' + (i === this.selected && i < HOTBAR ? ' sel' : '') + (this.held === i ? ' held' : ''));
    if (i < HOTBAR) d.append(el('span', 'slot-key', String(i + 1)));
    if (s) {
      const img = el('img'); img.src = itemIcon(s.id); img.draggable = false;
      d.append(img);
      if (s.n > 1) d.append(el('span', 'slot-n', String(s.n)));
      d.onmouseenter = () => {
        const def = ITEMS[s.id];
        const extra = [def.tool ? `сила ${def.tool.power}` : '', def.food ? `сытость +${def.food}` : '', def.fuel ? `топливо ${def.fuel} с` : '', `цена $${def.price}`].filter(Boolean).join(' · ');
        this.tooltip.innerHTML = `<b>${def.name}</b><p>${def.desc}</p><small>${s.n} шт. · ${extra}</small>`;
        const r = d.getBoundingClientRect(), z = this.zoom;
        this.tooltip.style.left = Math.min(window.innerWidth / z - 260, r.left / z) + 'px';
        this.tooltip.style.top = r.top / z - 8 + 'px';
        this.tooltip.classList.remove('hidden');
      };
      d.onmouseleave = () => this.tooltip.classList.add('hidden');
    }
    d.onclick = () => {
      if (!this.invOpen) { this.onSelect(i); return; }
      audio.click();
      if (this.held === null) { if (this.inv.slots[i]) { this.held = i; this.refresh(); } }
      else { const h = this.held; this.held = null; this.inv.swap(h, i); this.refresh(); }
    };
    return d;
  }

  refresh() {
    // гирлянда новогоднего оформления (видна только с html.theme-ny): провод, лампочки и два слоя мерцания
    this.hotbar.replaceChildren(...Array.from({ length: HOTBAR }, (_, i) => this.slotEl(i)), el('div', 'ny-garland', '<i></i><i></i>'));
    if (this.invOpen) {
      const grid = el('div', 'inv-grid');
      for (let i = HOTBAR; i < this.inv.slots.length; i++) grid.append(this.slotEl(i));
      const head = el('div', 'panel-head', `<h2>Инвентарь</h2><span>слоты ${this.inv.slots.filter(Boolean).length}/${this.inv.slots.length}</span>`);
      const note = el('p', 'panel-note', 'Нажмите на предмет, затем на другой слот, чтобы переместить. Большие объёмы удобнее возить конвейерами и хранить в ящиках — рюкзаки (исследования) добавляют слоты.');
      const tk = this.tanks();
      const tanks = el('div', 'inv-tanks');
      if (tk.length) {
        tanks.append(el('h3', '', 'Баки машин <small>— топливо в машинах, носить канистры не нужно</small>'));
        for (const t of tk) {
          const k = t.tank > 0 ? t.fuel / t.tank : 0;
          tanks.append(el('div', 'inv-tank' + (k < 0.15 ? ' low' : ''), `<b>${t.name}</b><span class="tk-bar"><i style="width:${Math.round(k * 100)}%"></i></span><span class="tk-val">${Math.floor(t.fuel)}/${t.tank} л</span><small>${t.drive ? 'вы за рулём' : t.dist < 10 ? 'рядом' : `${Math.round(t.dist)} м`}</small>`));
        }
      }
      this.invPanel.replaceChildren(head, grid, ...(tk.length ? [tanks] : []), note);
    }
    this.tooltip.classList.add('hidden');
  }
  select(i: number) { this.selected = i; this.refresh(); }
  toggleInv(open: boolean) {
    this.invOpen = open; this.held = null;
    this.invPanel.classList.toggle('hidden', !open);
    this.root.classList.toggle('ui-open', open);
    this.refresh();
  }
  dispose() { this.root.remove(); }
}
