// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Панели: меню строительства и окно машины/склада/сбыта.
import { el } from './hud';
import { BUILDINGS, CATS, machineOf, type BDef, type BCat, maxHp } from '../data/buildings';
import { RESEARCH, RESEARCH_BY_ID, SCI_NAMES, ERAS, ERA_COUNT, type ResearchDef, type Sci, type Era } from '../data/research';
import { ROLES, HUT_CAP, HUT_STORE, type Role } from '../game/workers';
import { ITEMS, itemIcon } from '../data/items';
import { recipesFor, RECIPE, type Stack } from '../data/recipes';
import { thumb } from '../render/thumbs';
import { FLUIDS } from '../data/fluids';
import { MEGA_STAGES } from '../data/mega';
import { MISSIONS, MISSION_BY_ID } from '../data/space';
import { bonusText } from './wiki';
import { audio } from '../audio/audio';
import { sum, OUT_CAP, FUEL_CAP, CRATE_CAP, BUYABLE, BAT_CAP, HOT_KW, TOP_GAS, slotsOf, modFx, type Bld, type Factory, TURRET_AMMO, STORE_CAP, type Rule, type Term } from '../game/factory';
import type { Inventory } from '../game/inventory';

const ico = (id: string, n?: number, cls = '') =>
  `<span class="ico ${cls}" title="${ITEMS[id]?.name ?? id}"><img src="${itemIcon(id)}">${n !== undefined ? `<b>${n}</b>` : ''}</span>`;
const stacks = (s: Stack[]) => s.map(([id, n]) => ico(id, n)).join('');
const fl = (f?: [string, number]) => f ? `<span class="fl" style="--c:#${FLUIDS[f[0]].color.toString(16).padStart(6, '0')}">${FLUIDS[f[0]].name} ${f[1]} л</span>` : '';

/** Открыть статью справки (ставит игра): «bld:…», «res:…», «item:…». */
export const wikiLink = { open: (_id: string) => { /* задаёт Game */ } };
/** Маленькая кнопка «в справке» внутри карточки (не всплывает до карточки). */
function wikiBtn(id: string): HTMLElement { const b = el('span', 'wiki-q', '?'); b.title = 'Открыть в справке (H)'; b.onclick = (e) => { e.stopPropagation(); audio.click(); wikiLink.open(id); }; return b; }
export interface BuildCtx { money: () => number; have: (id: string) => number; onPick: (def: BDef) => void; onClose: () => void; locked: (def: BDef) => string | null }

export class BuildMenu {
  root = el('div', 'panel build-menu hidden');
  private cat: BCat = 'logistics';
  constructor(parent: HTMLElement, private ctx: BuildCtx) { parent.append(this.root); }
  get open() { return !this.root.classList.contains('hidden'); }
  show(v: boolean) { this.root.classList.toggle('hidden', !v); if (v) this.render(); }
  render() {
    const head = el('div', 'panel-head', `<h2>Строительство</h2><span>${this.ctx.money() >= 999_999_999 ? 'Песочница: все постройки бесплатны' : `$ ${this.ctx.money().toLocaleString('ru-RU')} · материалы берутся из инвентаря и ближних ящиков`}</span>`);
    const tabs = el('div', 'tabs');
    for (const [id, name] of CATS) {
      const t = el('button', 'tab' + (id === this.cat ? ' sel' : ''));
      t.textContent = name;
      t.onclick = () => { audio.click(); this.cat = id; this.render(); };
      tabs.append(t);
    }
    const grid = el('div', 'bgrid');
    for (const def of Object.values(BUILDINGS).filter((d) => d.cat === this.cat && !d.hidden)) {
      const canMat = def.craft.every(([id, n]) => this.ctx.have(id) >= n);
      const canBuy = this.ctx.money() >= def.price;
      const lock = this.ctx.locked(def);
      const card = el('button', 'bcard' + (lock ? ' locked' : canMat || canBuy ? '' : ' dim'));
      if (lock) {
        card.innerHTML = `<img class="thumb" src="${thumb(def)}"><div class="bc-body"><b>${def.name}</b><small>🔒 Исследование: ${lock}</small></div>`;
        card.title = def.desc; card.onclick = () => audio.deny();
        grid.append(card); continue;
      }
      card.innerHTML = `<img class="thumb" src="${thumb(def)}"><div class="bc-body"><b>${def.name}</b><small>${def.size[0]}×${def.size[1]}${def.steam ? ` · пар ${def.kind === 'boiler' ? '+' : '−'}${def.steam}/с` : def.power === 'fuel' ? ' · топливо' : ''}</small>
        <div class="bc-cost"><span class="money ${canBuy ? '' : 'no'}">$${def.price}</span><span class="or">или</span>${def.craft.map(([id, n]) => `<span class="${this.ctx.have(id) >= n ? '' : 'no'}">${ico(id, n)}</span>`).join('')}</div></div>`;
      card.title = def.desc;
      card.onmouseenter = () => audio.hover();
      card.onclick = () => { audio.click(); this.ctx.onPick(def); };
      card.append(wikiBtn('bld:' + def.id));
      grid.append(card);
    }
    const foot = el('p', 'panel-note', 'Крафт из своих материалов выгоднее покупки. Если материалов не хватает — постройка покупается за деньги (переключение: <b>T</b>). Снос: <b>X</b> — материалы возвращаются.');
    this.root.replaceChildren(head, tabs, grid, foot);
  }
}

export interface MachineCtx {
  inv: Inventory; factory: Factory;
  take: (b: Bld, buf: 'in' | 'out' | 'fuel', id: string) => void;
  put: (b: Bld, id: string) => void;
  sell: (id: string, all: boolean) => void;
  setRecipe: (b: Bld, rid: string) => void;
  recipeLock: (rid: string) => string | null;
  overclock: () => boolean;
  buy: (b: Bld, id: string) => void;
  hire: (b: Bld, role: string) => void;
  fire: (b: Bld, i: number) => void;
  workerStatus: (b: Bld) => string[];
  priceFor: (b: Bld, id: string) => number;
  modsOn: () => boolean;
  insertMod: (b: Bld, id: string) => void;
  removeMod: (b: Bld, i: number) => void;
  setFilter: (b: Bld, id: string | null) => void;
  setCfg: (b: Bld, patch: Record<string, unknown>) => void;
  unlink: (b: Bld) => void;
  drain: (b: Bld) => void;
  pollutionAt: (b: Bld) => number;
  /** экранный пульт станции */
  openConsole: (b: Bld) => void;
  townInfo: (b: Bld) => { name: string; demand: string[]; contract: { item: string; qty: number; got: number; reward: number; until: number }; day: number } | null;
  close: () => void;
  repair?: (b: Bld) => void;
}

export class MachinePanel {
  root = el('div', 'panel machine hidden');
  b: Bld | null = null;
  private sig = '';
  constructor(parent: HTMLElement, private ctx: MachineCtx) { parent.append(this.root); }
  get open() { return !!this.b; }
  show(b: Bld | null) { this.b = b; this.sig = ''; this.root.classList.toggle('hidden', !b); if (b) this.update(); }

  update() {
    const b = this.b;
    if (!b) return;
    const sig = JSON.stringify([b.boostK, Math.ceil(b.hp), b.fire > 0, Math.round(b.heat * 20), b.status, b.recipe, b.inBuf, b.outBuf, b.fuelBuf, b.outOn, b.oc, b.mods, b.filter, b.cfg, b.sigIn, b.sig, b.out, b.fnet ? [b.fnet.fluid, Math.round(b.fnet.amt)] : 0, Math.round(b.stored / 60), b.enet?.supply ? Math.round(b.enet.supply) : 0, b.enet ? Math.round(b.enet.demand) : 0, b.net?.supply, b.net?.demand, b.workers, b.def.kind === 'hut' ? this.ctx.workerStatus(b) : 0, b.town ? JSON.stringify(this.ctx.townInfo(b)?.contract) : 0, this.ctx.inv.slots, Math.ceil(b.fuel), def0(this.ctx.factory, b)]);
    const prog = this.root.querySelector('.m-prog-fill') as HTMLElement | null;
    if (prog) prog.style.width = Math.min(100, b.progress * 100) + '%';
    if (sig === this.sig) return;
    this.sig = sig;
    this.render(b);
  }

  private render(b: Bld) {
    const def = b.def, f = this.ctx.factory;
    const ok = b.working || b.status.startsWith('Ожидание');
    const head = el('div', 'panel-head', `<div class="m-title"><img class="thumb sm" src="${thumb(def)}"><div><h2>${def.name}</h2><span class="status ${ok ? 'ok' : b.status ? 'bad' : ''}">${b.status || (def.kind === 'belt' ? `Предметов на ленте: ${b.items.length}` : '—')}</span></div></div>`);
    const close = el('button', 'x', '✕'); close.onclick = () => this.ctx.close();
    const help = el('button', 'btn small wiki-h', '📖 Справка'); help.title = 'Статья об этой постройке'; help.onclick = () => { audio.click(); wikiLink.open('bld:' + def.id); };
    head.append(help, close);
    const body = el('div', 'm-body');
    const sec = (title: string, html = '') => { const s = el('div', 'm-sec', `<h3>${title}</h3>${html}`); body.append(s); return s; };
    if (b.plantMods !== undefined && !def.plant && b.boostK !== undefined) {
      const mods = Object.values(BUILDINGS).filter((d) => d.boostFor?.includes(def.id));
      if (mods.length) sec('Модули энергоблока', `<div class="plant-list">${mods.map((d) => { const ok = b.plantMods!.some((m) => m.def.id === d.id); return `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '·'} ${d.name} +${Math.round(((d.boost ?? 1) - 1) * 100)}%</span>`; }).join('')}</div><p class="panel-note" style="margin-top:8px">Необязательные модули: поставьте вплотную, чтобы поднять выработку. Сейчас: ×${b.boostK.toFixed(2)}</p>`);
    }
    const bufRow = (buf: Record<string, number>, kind: 'in' | 'out' | 'fuel', empty: string, cap?: number) => {
      const row = el('div', 'm-buf');
      const keys = Object.keys(buf);
      if (!keys.length) row.append(el('span', 'm-empty', empty));
      for (const id of keys) {
        const c = el('button', 'ico-btn', ico(id, buf[id]));
        c.title = `Забрать: ${ITEMS[id].name}`;
        c.onclick = () => { audio.click(); this.ctx.take(b, kind, id); };
        row.append(c);
      }
      if (cap) row.append(el('span', 'm-cap', `${sum(buf)}/${cap}`));
      return row;
    };
    const loadList = (title: string) => {
      const accept = new Map<string, number>();
      for (const s of this.ctx.inv.slots) if (s && f.machineRoom(b, s.id) > 0) accept.set(s.id, (accept.get(s.id) ?? 0) + s.n);
      const s = sec(title);
      const row = el('div', 'm-buf');
      if (!accept.size) row.append(el('span', 'm-empty', 'В инвентаре нет подходящих предметов'));
      for (const [id, n] of accept) {
        const c = el('button', 'ico-btn put', ico(id, n));
        c.title = `Положить: ${ITEMS[id].name}`;
        c.onclick = () => { audio.click(); this.ctx.put(b, id); };
        row.append(c);
      }
      s.append(row);
    };

    const modRow = () => {
      const n = slotsOf(def);
      if (!n || !this.ctx.modsOn()) return;
      const fx = modFx(b);
      const s = sec(`Модули · ${b.mods.length}/${n}`);
      const row = el('div', 'm-buf');
      for (let i = 0; i < n; i++) {
        const m = b.mods[i];
        const c = el('button', 'ico-btn modslot' + (m ? '' : ' empty'), m ? ico(m) : '<span class="plus">+</span>');
        c.title = m ? `${ITEMS[m].name} — нажмите, чтобы вынуть` : 'Пустой слот';
        if (m) c.onclick = () => this.ctx.removeMod(b, i);
        row.append(c);
      }
      const have = [...new Set(this.ctx.inv.slots.filter((x) => x && x.id.startsWith('mod_')).map((x) => x!.id))];
      if (b.mods.length < n) for (const id of have) { const c = el('button', 'ico-btn put', ico(id, this.ctx.inv.count(id))); c.title = `Вставить: ${ITEMS[id].name}`; c.onclick = () => this.ctx.insertMod(b, id); row.append(c); }
      s.append(row);
      if (b.mods.length) s.append(el('small', 'm-fx', `скорость ×${fx.speed.toFixed(2)} · расход ×${fx.steam.toFixed(2)}${fx.prod ? ` · бонус +${Math.round(fx.prod * 100)}%` : ''}${fx.quality ? ` · качество ${Math.round(fx.quality * 100)}%` : ''}`));
    };
    const ocRow = () => {
      if (!this.ctx.overclock()) return;
      const s = sec('Разгон');
      const row = el('div', 'oc-row');
      for (const v of [1, 1.25, 1.5]) {
        const c = el('button', 'tab' + (b.oc === v ? ' sel' : ''));
        c.textContent = `${Math.round(v * 100)}%`;
        c.onclick = () => { audio.click(); b.oc = v; this.update(); };
        row.append(c);
      }
      row.append(el('small', '', `скорость ×${b.oc} · расход пара/топлива ×${(b.oc ** 1.5).toFixed(2)}`));
      s.append(row);
    };
    if (def.kind === 'machine' || def.kind === 'lab') {
      const rs = recipesFor(machineOf(def));
      if (def.plant) {
        const have = b.plantMods ?? [];
        sec('Состав комплекса', `<div class="plant-list">${def.plant.map((id) => { const ok = have.some((m) => m.def.id === id); return `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'} ${BUILDINGS[id].name}</span>`; }).join('')}</div><p class="panel-note" style="margin-top:8px">${b.plantMiss ? 'Ядро не запустится, пока все модули не стоят вплотную к нему или друг к другу.' : 'Комплекс собран.'}</p>`);
      }
      const s = sec('Рецепт');
      const list = el('div', 'recipes');
      for (const r of rs) {
        const lock = this.ctx.recipeLock(r.id);
        const c = el('button', 'recipe' + (r.id === b.recipe ? ' sel' : '') + (lock ? ' locked' : ''));
        c.innerHTML = `<span class="r-io">${fl(r.fin)}${stacks(r.inputs)}<i>→</i>${stacks(r.outputs)}${fl(r.fout)}</span><span class="r-meta">${lock ? `🔒 ${lock}` : `${r.time} с${r.alt ? ' · <em>альт.</em>' : ''}`}</span>`;
        if (r.note) c.title = r.note;
        c.onclick = () => { if (lock) { audio.deny(); return; } audio.click(); this.ctx.setRecipe(b, r.id); };
        list.append(c);
      }
      s.append(list);
      body.append(el('div', 'm-prog', `<div class="m-prog-fill" style="width:${b.progress * 100}%"></div>`));
      const grid = el('div', 'm-grid');
      const a = el('div', 'm-sec', '<h3>Сырьё</h3>'); a.append(bufRow(b.inBuf, 'in', 'пусто'));
      const o = el('div', 'm-sec', '<h3>Готово — нажмите, чтобы забрать</h3>'); o.append(bufRow(b.outBuf, 'out', 'пусто', OUT_CAP));
      grid.append(a, o);
      if (def.power === 'fuel') { const fu = el('div', 'm-sec', `<h3>Топливо · ещё ${Math.ceil(b.fuel)} с</h3>`); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет топлива', FUEL_CAP)); grid.append(fu); }
      body.append(grid);
      if (b.recipe) {
        const r = RECIPE[b.recipe];
        body.append(el('p', 'panel-note', `Скорость: ${(60 / r.time).toFixed(1)} цикл/мин → ${r.outputs.map(([id, n]) => `${((60 / r.time) * n).toFixed(1)} ${ITEMS[id].name.toLowerCase()}/мин`).join(', ')}.${def.power === 'steam' ? ` Пар: ${def.steam}/с.` : ''}`));
      }
      if (this.ctx.factory.hasFluid(def)) {
        const i = this.ctx.factory.inNet(b), o = this.ctx.factory.outNet(b);
        const show = (n: typeof i) => n ? `${n.fluid && n.amt > 0.01 ? FLUIDS[n.fluid].name : 'пусто'} ${Math.round(n.amt)}/${n.cap} л` : 'не подключено';
        sec('Жидкости', `<div class="m-stats"><span>Вход (сзади) <b>${show(i)}</b></span><span>Выход (спереди сбоку) <b>${show(o)}</b></span></div>`);
      }
      ocRow();
      modRow();
      loadList('Загрузить из инвентаря');
    } else if (def.kind === 'drill') {
      // пакет «Мир»: чистота клеток задаёт скорость, на хардкоре — остаток залежи
      const env = this.ctx.factory.env, inf = env.deposits && b.ore ? env.deposits.info(b) : null, dl = env.depletion?.() ?? 0;
      const spd = (def.speed ?? 1) * b.oc * modFx(b).speed * env.machineSpeed(), rate = (60 * (inf ? inf.k : b.oreN) * spd) / 18;
      const left = inf && (dl > 0 || inf.left < 1) ? `<div class="m-stats"><span>Остаток залежи <b>${Math.floor(inf.left * 100)}%</b></span>${inf.live ? `<span>Клеток с рудой <b>${inf.live}/${inf.n}</b></span>${dl > 0 && rate > 0 ? `<span>Хватит примерно на <b>${(inf.rest / (rate * dl) / 60).toFixed(1)} ч</b> работы</span>` : ''}` : '<span><b>Залежь истощена</b> — снесите бур (X) и поставьте на свежую</span>'}</div><div class="m-prog"><div class="m-prog-fill" style="width:${inf.left * 100}%"></div></div>` : '';
      sec('Залежь', b.ore ? `<div class="m-buf">${ico(b.ore)}<span>${ITEMS[b.ore].name} · клеток залежи под буром: <b>${b.oreN}/4</b>${inf ? ` · чистота: <b>${inf.label}</b>` : ''} · до ${rate.toFixed(1)} шт/мин</span></div>${left}` : '<span class="m-empty">Под буром нет руды</span>');
      body.append(el('div', 'm-prog', `<div class="m-prog-fill" style="width:${b.progress * 100}%"></div>`));
      const o = sec('Добыто — нажмите, чтобы забрать'); o.append(bufRow(b.outBuf, 'out', 'пусто', OUT_CAP));
      ocRow();
      modRow();
      body.append(el('p', 'panel-note', `Пар: ${def.steam}/с. Подключите бур к котлу паропроводом. Добыча идёт на выход (жёлтая стрелка) — поставьте там конвейер.`));
    } else if (def.kind === 'boiler') {
      const n = b.net;
      sec('Паровая сеть', `<div class="m-stats"><span>Выработка <b>${n?.supply ?? 0}</b> пар/с</span><span>Спрос <b>${(n?.demand ?? 0).toFixed(1)}</b> пар/с</span><span>Машин в сети <b>${n ? n.members.filter((m) => m.def.power === 'steam').length : 0}</b></span></div>`);
      const fu = sec(`Топливо · ещё ${Math.ceil(b.fuel)} с при полной нагрузке`); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет топлива', FUEL_CAP));
      loadList('Загрузить топливо');
      body.append(el('p', 'panel-note', 'Котёл тратит топливо только когда машинам нужен пар. Подавайте уголь конвейером, чтобы не следить вручную.'));
    } else if (def.kind === 'sorter') {
      const s = sec('Фильтр: что пропускать вперёд');
      const grid = el('div', 'm-buf filter');
      const none = el('button', 'ico-btn' + (!b.filter ? ' sel' : ''), '<small>всё</small>'); none.onclick = () => this.ctx.setFilter(b, null); grid.append(none);
      for (const it of Object.values(ITEMS)) {
        if (it.tool || it.id.startsWith('sci_')) continue;
        const c = el('button', 'ico-btn' + (b.filter === it.id ? ' sel' : ''), ico(it.id));
        c.title = it.name; c.onclick = () => this.ctx.setFilter(b, it.id);
        grid.append(c);
      }
      s.append(grid);
      body.append(el('p', 'panel-note', 'Выбранный предмет идёт прямо, всё остальное — поочерёдно влево и вправо. Поставьте сортировщик за печью с фильтром на слиток — шлак уйдёт в сторону (например, в ящик или пресс).'));
    } else if (def.kind === 'hut') {
      const st = this.ctx.workerStatus(b);
      const s = sec(`Рабочие ${b.workers.length}/${HUT_CAP}`);
      const list = el('div', 'workers');
      b.workers.forEach((r, i) => {
        const row = el('div', 'wrow', `<b>${ROLES[r as Role].name}</b><span>${st[i] ?? ''}</span><small>$${ROLES[r as Role].wage}/мин</small>`);
        const f = el('button', 'x', '✕'); f.title = 'Уволить'; f.onclick = () => this.ctx.fire(b, i); row.append(f);
        list.append(row);
      });
      if (!b.workers.length) list.append(el('span', 'm-empty', 'Никого нет — наймите рабочих'));
      s.append(list);
      if (b.workers.length < HUT_CAP) {
        const h = sec('Нанять');
        const row = el('div', 'hire');
        for (const [id, r] of Object.entries(ROLES)) {
          const c = el('button', 'recipe', `<span><b>${r.name}</b><br><small>${r.desc}</small></span><span class="r-meta">$${r.hire} + $${r.wage}/мин</span>`);
          c.onclick = () => this.ctx.hire(b, id);
          row.append(c);
        }
        h.append(row);
      }
      const store = sec('Склад барака — нажмите, чтобы забрать'); store.append(bufRow(b.inBuf, 'in', 'пусто', HUT_STORE));
      if (b.workers.includes('repair')) loadList('Положить запчасти для ремонтника');
      const tg = el('label', 'toggle', `<input type="checkbox" ${b.outOn ? 'checked' : ''}><span>Выдавать добычу на конвейер</span>`);
      (tg.querySelector('input') as HTMLInputElement).onchange = (e) => { b.outOn = (e.target as HTMLInputElement).checked; audio.click(); };
      body.append(tg);
      body.append(el('p', 'panel-note', 'Зарплата списывается каждые 10 секунд. Если денег нет — рабочие бастуют. Материалы на складе барака доступны для стройки рядом, как из ящика.'));
    } else if (def.kind === 'turret') {
      const T = def.turret!;
      sec('Турель', `<div class="m-stats"><span>Дальность <b>${T.range} м</b></span><span>Урон <b>${T.dmg}</b>${T.chain ? ` ×${T.chain} цели` : ''}</span><span>Выстрел раз в <b>${T.cd} с</b></span><span>Питание <b>${def.power === 'steam' ? `пар ${def.steam}/с` : `${def.kw} кВт`}</b></span></div>`);
      if (T.ammo) {
        const a = sec(`Боеприпасы: ${ITEMS[T.ammo].name.toLowerCase()}`); a.append(bufRow(b.inBuf, 'in', 'пусто — турель не стреляет', TURRET_AMMO));
        loadList('Зарядить из инвентаря');
        body.append(el('p', 'panel-note', `Подавайте ${ITEMS[T.ammo].name.toLowerCase()} конвейером — турель сама берёт их с любой стороны. Без ${def.power === 'steam' ? 'пара' : 'тока'} не стреляет.`));
      } else body.append(el('p', 'panel-note', 'Молния перескакивает между существами рядом. Патроны не нужны — только много тока.'));
    } else if (def.kind === 'station' || def.kind === 'depot' || def.kind === 'droneport' || def.kind === 'pneumo') {
      const c = b.cfg, k = def.kind;
      const opts: [string, string][] = k === 'droneport' ? [['provide', 'Поставщик'], ['request', 'Заказчик']] : k === 'pneumo' ? [['send', 'Отправитель'], ['recv', 'Приёмник']] : [['unload', 'Разгрузка'], ['load', 'Погрузка']];
      const cur = c.mode ?? opts[0][0];
      const ms = sec('Режим'), mr = el('div', 'oc-row');
      for (const [v, label] of opts) { const t = el('button', 'tab' + (cur === v ? ' sel' : '')); t.textContent = label; t.onclick = () => this.ctx.setCfg(b, { mode: v }); mr.append(t); }
      ms.append(mr);
      if (k === 'pneumo') {
        const cs = sec(`Канал: ${c.ch ?? 1}`), cr = el('div', 'oc-row');
        for (let i = 1; i <= 9; i++) { const t = el('button', 'tab' + ((c.ch ?? 1) === i ? ' sel' : '')); t.textContent = String(i); t.onclick = () => this.ctx.setCfg(b, { ch: i }); cr.append(t); }
        cs.append(cr);
      } else {
        const need = k === 'droneport' && cur === 'request';
        const is = sec(need ? `Заказывать: ${c.item ? ITEMS[c.item].name : '— выберите —'}` : `Груз: ${c.item ? ITEMS[c.item].name : 'любой'}`);
        const grid = el('div', 'm-buf filter');
        if (!need) { const any = el('button', 'ico-btn' + (!c.item ? ' sel' : ''), '<small>любой</small>'); any.onclick = () => this.ctx.setCfg(b, { item: null }); grid.append(any); }
        for (const it of Object.values(ITEMS)) {
          if (it.tool || it.weapon || it.id.startsWith('sci_')) continue;
          const t = el('button', 'ico-btn' + (c.item === it.id ? ' sel' : ''), ico(it.id)); t.title = it.name; t.onclick = () => this.ctx.setCfg(b, { item: it.id }); grid.append(t);
        }
        is.append(grid);
      }
      const cap = STORE_CAP[k];
      const st = sec(k === 'pneumo' ? 'К отправке' : 'Склад — нажмите, чтобы забрать'); st.append(bufRow(b.inBuf, 'in', 'пусто', cap));
      if (k === 'pneumo') { const o = sec('Получено — выдаётся на конвейер спереди'); o.append(bufRow(b.outBuf, 'out', 'пусто', cap)); }
      loadList('Положить из инвентаря');
      if (k !== 'pneumo') {
        const tg = el('label', 'toggle', `<input type="checkbox" ${b.outOn ? 'checked' : ''}><span>Выдавать склад на конвейер (спереди)</span>`);
        (tg.querySelector('input') as HTMLInputElement).onchange = (e) => { b.outOn = (e.target as HTMLInputElement).checked; audio.click(); };
        body.append(tg);
      }
      body.append(el('p', 'panel-note', k === 'station' ? 'Поезд объезжает все станции своей сети по кругу. На станции «Погрузка» он забирает груз со склада, на «Разгрузке» — оставляет. Подавайте и забирайте грузы конвейерами.'
        : k === 'depot' ? 'Грузовики объезжают все автобазы в радиусе 500 м. «Погрузка» — грузовик забирает, «Разгрузка» — оставляет. Подъезд — спереди базы.'
        : k === 'droneport' ? 'Заказчик вызывает дронов: они берут выбранный предмет у поставщиков в радиусе 150 м (по 20 шт.) и приносят сюда. Поставщику подавайте предметы конвейером.'
        : 'Предметы, поданные на отправителя (конвейером или вручную), по подземной трубе мгновенно летят на приёмники того же канала в радиусе 300 м (по кругу).'));
    } else if (def.kind === 'wall') {
      body.append(el('p', 'panel-note', def.gate ? 'Ворота: вы и рабочие проходите свободно, существа — нет и начинают их ломать.' : 'Существа не могут пройти сквозь стену и начинают её грызть — это время для турелей. Повреждённую стену чините гаечным ключом.'));
    } else if (def.kind === 'crate') {
      const s = sec('Содержимое — нажмите, чтобы забрать'); s.append(bufRow(b.inBuf, 'in', 'пусто', b.def.cap ?? CRATE_CAP));
      const tg = el('label', 'toggle', `<input type="checkbox" ${b.outOn ? 'checked' : ''}><span>Выдавать содержимое на конвейер (выход — перед ящиком)</span>`);
      (tg.querySelector('input') as HTMLInputElement).onchange = (e) => { b.outOn = (e.target as HTMLInputElement).checked; audio.click(); };
      body.append(tg);
      loadList('Положить из инвентаря');
    } else if (def.kind === 'sell') {
      const ti = this.ctx.townInfo(b);
      if (ti) {
        (head.querySelector('h2') as HTMLElement).textContent = `${def.name} · ${ti.name}`;
        sec('Спрос города сегодня · цена ×1.6', `<div class="m-buf">${ti.demand.map((id) => `${ico(id)}<small>${ITEMS[id].name}</small>`).join('')}</div>`);
        const c = ti.contract, done = c.got >= c.qty;
        sec('Контракт', `<div class="contract"><div>${ico(c.item, c.qty)} <b>${ITEMS[c.item].name}</b> — доставить ${c.qty} шт. до конца дня ${c.until} · награда <b class="money">$${c.reward.toLocaleString('ru-RU')}</b></div><div class="t-track"><div class="t-fill" style="width:${(c.got / c.qty) * 100}%"></div></div><small>${done ? 'Выполнен! Новый контракт — завтра.' : `${c.got}/${c.qty} · продавайте этот товар здесь (с конвейера или из рук)`}</small></div>`);
      }
      const s = sec(b.town ? 'Продать из инвентаря · городская цена 100%' : `Продать из инвентаря · базовая местная цена ${Math.round(f.priceMul * 100)}%`);
      const row = el('div', 'm-buf');
      const have = new Map<string, number>();
      for (const sl of this.ctx.inv.slots) if (sl && ITEMS[sl.id].price > 0 && !ITEMS[sl.id].tool) have.set(sl.id, (have.get(sl.id) ?? 0) + sl.n);
      if (!have.size) row.append(el('span', 'm-empty', 'Нечего продать'));
      for (const [id, n] of have) {
        const sat = f.sat[id] ?? 0;
        const c = el('button', 'ico-btn put', `${ico(id, n)}<small>$${this.ctx.priceFor(b, id)}/шт</small>${sat > 25 ? `<small class="drop">−${Math.round((1 - 1 / (1 + sat / 250)) * 100)}%</small>` : ''}`);
        c.title = `Продать: ${ITEMS[id].name}`;
        c.onclick = () => { audio.click(); this.ctx.sell(id, false); };
        row.append(c);
      }
      s.append(row);
      if (have.size) { const all = el('button', 'btn primary small', 'Продать всё'); all.onclick = () => this.ctx.sell('', true); s.append(all); }
      const sat = Object.entries(f.sat).filter(([, v]) => v > 25).sort((a, b) => b[1] - a[1]).slice(0, 6);
      if (sat.length) sec('Рынок перенасыщен', `<div class="m-buf">${sat.map(([id, v]) => `${ico(id)}<small class="drop">−${Math.round((1 - 1 / (1 + v / 250)) * 100)}%</small>`).join('')}</div>`);
      const bs = sec('Закупка сырья · партия 10 шт · выдаётся на выход поста');
      const br = el('div', 'm-buf');
      for (const id of BUYABLE) {
        const c = el('button', 'ico-btn', `${ico(id, 10)}<small>$${f.buyPrice(id) * 10}</small>`);
        c.title = `Купить 10 × ${ITEMS[id].name}`;
        c.onclick = () => { audio.click(); this.ctx.buy(b, id); };
        br.append(c);
      }
      bs.append(br);
      const ob = sec('Купленное — нажмите, чтобы забрать'); ob.append(bufRow(b.outBuf, 'out', 'пусто', 200));
      body.append(el('p', 'panel-note', 'Всё, что приезжает по конвейеру, продаётся автоматически. Цена падает, если продавать много одного товара — она восстанавливается за несколько минут. Покупка сырья дорогая (×2.2): выгоднее добывать самому.'));
    } else if (def.kind === 'fpipe' || def.kind === 'tank') {
      const n = b.fnet;
      sec('Трубопроводная сеть', n ? `<div class="m-stats"><span>Жидкость <b>${n.fluid && n.amt > 0.01 ? FLUIDS[n.fluid].name : 'пусто'}</b></span><span>Заполнено <b>${Math.round(n.amt)} / ${n.cap}</b> л</span><span>Элементов <b>${n.members.length}</b></span></div>` : '');
      if (n) body.append(el('div', 'm-prog', `<div class="m-prog-fill" style="width:${(n.amt / Math.max(1, n.cap)) * 100}%;background:#${FLUIDS[n.fluid ?? 'water'].color.toString(16).padStart(6, '0')}"></div>`));
      const d = el('button', 'btn small danger', 'Слить всю сеть'); d.onclick = () => this.ctx.drain(b); body.append(d);
      if (def.fuelStation) {   // пакет «Автозаправка»
        const ok = !!n && n.fluid === 'fuel' && n.amt > 0.01, fills = ok ? Math.floor(n!.amt / 120) : 0;
        sec('Колонки', `<div class="m-stats"><span>Топливо <b>${ok ? 'есть' : n && n.amt > 0.01 ? `не то: ${FLUIDS[n.fluid!]?.name ?? n.fluid}` : 'нет'}</b></span><span>Подача <b>24 л/с</b></span><span>Полных баков гиперкара <b>${fills}</b></span></div>`);
        body.append(el('p', 'panel-note', ok ? 'Заезжайте под навес по любой полосе и остановитесь — бак «Титана», «Молнии» или «Оверклок GT» наполнится сам.' : n && n.amt > 0.01 ? 'В сети станции не топливо — заправка не работает. Слейте сеть и подведите трубу от НПЗ (дизель).' : 'Подведите к любому краю площадки трубу с топливом (дизель с НПЗ). Станция хранит 3000 л.'));
      } else body.append(el('p', 'panel-note', 'В одной сети может быть только одна жидкость. Если сеть «загрязнена» не той жидкостью — слейте её. Цистерна хранит 4000 л, труба — 50 л.'));
    } else if (def.kind === 'pump' && def.recover === 'gas') {
      const n = this.ctx.factory.outNet(b), src = this.ctx.factory.hotNear(b, TOP_GAS);
      sec('Газоочистка', `<div class="m-stats"><span>Источников <b>${src.filter((q) => q.working).length}/${src.length}</b></span><span>Газ <b>${src.filter((q) => q.working).reduce((a, q) => a + TOP_GAS[q.def.id], 0)} л/с</b></span><span>Сеть <b>${n ? `${Math.round(n.amt)}/${n.cap} л` : 'не подключена'}</b></span></div>`);
      body.append(el('p', 'panel-note', `${b.status}. Источники вплотную: доменная печь 8 л/с, коксовая батарея 5, конвертер 3, крекинг 2, смолокурня 1. Выход — труба спереди. Газ жжёт газопоршневая станция или ПГУ.`));
    } else if (def.kind === 'pump') {
      const n = this.ctx.factory.outNet(b);
      sec('Насос', `<div class="m-stats"><span>Качает <b>${FLUIDS[def.pump![0]].name}</b></span><span>Производительность <b>${def.pump![0] === 'crude' || def.pump![0] === 'gas' ? Math.round(def.pump![1] * (this.ctx.factory.env.deposits ? this.ctx.factory.env.deposits.power(b) / 4 : Math.min(1, b.oreN / 4))) : def.pump![1]} л/с</b></span>${def.pump![0] === 'crude' || def.pump![0] === 'gas' ? `<span>Клеток залежи <b>${b.oreN}/4</b></span>${this.ctx.factory.env.deposits ? `<span>Чистота <b>${this.ctx.factory.env.deposits.info(b).label}</b></span>` : ''}` : ''}<span>Сеть <b>${n ? `${Math.round(n.amt)}/${n.cap} л` : 'не подключена'}</b></span></div>`);
      body.append(el('p', 'panel-note', `Выход — труба перед насосом (жёлтая стрелка при постройке). Ток: ${def.kw} кВт.`));
    } else if (def.kind === 'scrubber') {
      sec('Очистка', `<div class="m-stats"><span>Загрязнение района <b>${Math.round(this.ctx.pollutionAt(b))}</b></span><span>Фильтр ещё <b>${Math.ceil(b.fuel)} с</b></span></div>`);
      const fu = sec('Фильтры'); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет фильтров', FUEL_CAP));
      loadList('Загрузить фильтры');
    } else if (def.ctl) {
      // большая станция (пакет «Энергетика»): только показания — управление рычагами на пульте внутри
      const n = b.enet, sp = def.ctl;
      sec('Станция', `<div class="m-stats"><span>Выдаёт <b>${Math.round(b.out)} кВт</b></span><span>Берёт <b>${Math.round(b.dem ?? 0)} кВт</b></span><span>Сеть <b>${n ? `${n.supply.toFixed(0)}/${n.demand.toFixed(0)}` : '—'}</b> кВт</span></div>`);
      for (const line of sp.info(b)) body.append(el('p', 'panel-note', line));
      if (sp.fuel) { const fu = sec('Топливо'); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет топлива', 80)); loadList('Загрузить топливо'); }
      if (sp.fluid) { const inn = this.ctx.factory.inNet(b); body.append(el('p', 'panel-note', `Труба сзади (${FLUIDS[sp.fluid[0]]?.name ?? sp.fluid[0]}, ${sp.fluid[1]} л/с): ${inn ? `${inn.fluid ? FLUIDS[inn.fluid].name : 'пусто'} ${Math.round(inn.amt)} л` : 'не подключена'}`)); }
      if (sp.console) { const cb = el('button', 'btn primary cs-open', '⛭ Пульт на весь экран'); cb.onclick = () => this.ctx.openConsole(b); body.append(cb); }
      if (sp.controls.length) body.append(el('p', 'panel-note', 'Управление — с пульта в операторской (зайдите внутрь, подойдите к рычагу и нажмите F) или с экранного пульта: кнопка выше или клавиша Q у пульта. Порядок пуска — в справке.'));
    } else if (def.coal) {
      const n = b.enet, pct = b.cfg.pct ?? 1;
      sec('Электростанция', `<div class="m-stats"><span>Выставлено <b>${Math.round(def.kw! * pct * (b.boostK ?? 1))} кВт</b></span><span>Сеть <b>${n ? `${n.supply.toFixed(0)}/${n.demand.toFixed(0)}` : '—'}</b> кВт</span><span>${def.fuelOnly ? `Ячейка <b>${Math.round(b.fuel * 100)}%</b>` : `Уголь в топке <b>${Math.ceil(b.fuel)}</b>`}</span></div>`);
      const ps = sec(`Мощность · ${Math.round(pct * 100)}%`);
      const row = el('div', 'tabs pwr-tabs');
      for (const v of [0.1, 0.25, 0.5, 0.75, 1]) { const t = el('button', 'tab' + (Math.abs(pct - v) < 0.01 ? ' sel' : '')); t.textContent = `${Math.round(v * 100)}% · ${Math.round(def.kw! * v)} кВт`; t.onclick = () => this.ctx.setCfg(b, { pct: v }); row.append(t); }
      const rng = el('input') as HTMLInputElement; rng.type = 'range'; rng.min = '5'; rng.max = '100'; rng.step = '5'; rng.value = String(Math.round(pct * 100)); rng.className = 'pwr-range';
      rng.onchange = () => this.ctx.setCfg(b, { pct: +rng.value / 100 });
      // def.fuelOnly — термоядерный реактор (пакет «Производство»): только ячейки
      ps.append(row, rng, el('p', 'panel-note', def.fuelOnly ? 'Чем ниже мощность, тем медленнее тратится ячейка. Реактор расходует топливо, только когда сети нужна энергия.' : 'Чем ниже мощность, тем меньше расход угля. Станция тратит уголь, только когда сети нужна энергия.'));
      const fu = sec(def.fuelOnly ? 'Термоядерные ячейки' : 'Уголь и топливо'); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет топлива', 80));
      loadList('Загрузить топливо');
      body.append(el('p', 'panel-note', def.fuelOnly ? 'Подавайте термоядерные ячейки конвейером в любую сторону реактора или загрузите вручную. Одна ячейка — 10 минут на полной мощности. Подключите к сети столбом ЛЭП.' : 'Подавайте уголь или кокс конвейером в любую стену здания. Внутрь можно зайти через ворота спереди. Подключите к сети столбом ЛЭП рядом со зданием.'));
    } else if (def.nuclear) {
      const n = b.enet;
      sec('Реактор', `<div class="m-stats"><span>Мощность <b>${def.kw} кВт</b></span><span>Сеть <b>${n ? `${n.supply.toFixed(0)}/${n.demand.toFixed(0)}` : '—'}</b> кВт</span><span>Стержень <b>${Math.ceil(b.fuel)} с</b></span></div>`);
      body.append(el('div', 'm-prog', `<div class="m-prog-fill dur${b.heat > 0.5 ? ' low' : ''}" style="width:${Math.round(b.heat * 100)}%"></div>`), el('p', 'panel-note', `Нагрев ${Math.round(b.heat * 100)}% — при 100% расплавление и взрыв!`));
      const fu = sec('Топливные стержни'); fu.append(bufRow(b.fuelBuf, 'fuel', 'нет стержней', 10));
      loadList('Загрузить стержни');
      const o = sec('Отходы — заберите или отведите конвейером спереди'); o.append(bufRow(b.outBuf, 'out', 'нет'));
      const inn = this.ctx.factory.inNet(b);
      body.append(el('p', 'panel-note', `Охлаждение: вода по трубе сзади, 20 л/с на полной мощности. Сейчас в трубе: ${inn ? `${inn.fluid ? FLUIDS[inn.fluid].name : 'пусто'} ${Math.round(inn.amt)} л` : 'труба не подключена!'}. Реактор не глушится полностью — даже без потребителей сжигает стержень на 25% и греется без воды.`));
    } else if (def.kind === 'mcc') {
      // космическая программа: выбранная миссия, погрузка, полёт, награды и список миссий
      const c = b.cfg, cur = MISSION_BY_ID[c.mission], ph = c.ph ?? 'load', res = (id: string) => f.env.researched?.(id) ?? true, done = (id: string) => !!f.env.spaceDone?.(id);
      const pad = f.padFor(b);
      sec('Центр управления полётами', `<div class="m-stats"><span>Стартовый стол <b class="${pad ? '' : 'no'}">${pad ? `${Math.round(Math.hypot(pad.cx - b.cx, pad.cz - b.cz))} м` : 'нет в 90 клетках'}</b></span><span>Полётов <b>${c.flights ?? 0}</b></span><span>Ток <b class="${(b.esat ?? b.enet?.sat ?? 0) < 0.5 ? 'no' : ''}">${Math.round((b.esat ?? b.enet?.sat ?? 0) * 100)}%</b></span>${f.env.spaceDone?.('solar') ? `<span>С орбиты <b>+${Math.round(b.out)} кВт</b></span>` : ''}</div>`);
      if (cur) {
        const s2 = sec(`Миссия «${cur.name}» · ${ph === 'load' ? 'погрузка' : ph === 'count' ? `обратный отсчёт ${Math.max(0, Math.ceil(c.t ?? 0))} с` : `в полёте, ещё ${Math.max(0, Math.ceil(c.t ?? 0))} с`}`);
        s2.append(el('p', 'panel-note', cur.desc));
        for (const [id, n] of Object.entries(cur.payload)) {
          const have = ph === 'load' ? (b.inBuf[id] ?? 0) : n, pct = Math.min(100, (have / n) * 100);
          s2.append(el('div', 'mega-row', `<img src="${itemIcon(id)}"><span>${ITEMS[id]?.name ?? id}</span><div class="m-prog"><div class="m-prog-fill${pct >= 100 ? ' dur' : ''}" style="width:${pct}%"></div></div><b>${have} / ${n}</b>`));
        }
        if (ph === 'flight') s2.append(el('div', 'm-prog mcc-flight', `<div class="m-prog-fill" style="width:${Math.round((1 - (c.t ?? 0) / cur.flight) * 100)}%"></div>`));
        s2.append(el('p', 'panel-note', `Награда: ${Object.entries(cur.reward).map(([id, n]) => `${ITEMS[id]?.name ?? id} ×${n}`).join(', ')}${cur.once ? ' + бонус навсегда: ' + bonusLine(cur.once) : ''}${cur.beam ? ` + ${cur.beam} кВт с орбиты` : ''}.`));
        if (ph === 'load') {
          loadList('Погрузить из инвентаря');
          const row = el('div', 'panel-foot');
          if (sum(b.inBuf)) { const u = el('button', 'btn small ghost', 'Выгрузить груз'); u.onclick = () => { audio.click(); this.ctx.setCfg(b, { unload: 1 }); }; row.append(u); }
          const x = el('button', 'btn small ghost', 'Отменить миссию'); x.onclick = () => { audio.click(); this.ctx.setCfg(b, { unload: 1, mission: null }); }; row.append(x);
          body.append(row);
        }
      }
      if (sum(b.outBuf)) { const so = sec('Привезено (выход ЦУП)'); so.append(bufRow(b.outBuf, 'out', 'пусто')); }
      const list = sec('Миссии');
      for (const m of MISSIONS) {
        const lock = !res(m.req), fin = !!(m.once || m.beam) && done(m.id), sel = c.mission === m.id;
        const card = el('div', 'mcc-card' + (lock ? ' lock' : '') + (fin ? ' fin' : '') + (sel ? ' sel' : ''), `<div><b>${lock ? '🔒 ' : fin ? '✓ ' : ''}${m.name}</b><small>${m.desc}</small><small class="pl">Груз: ${Object.entries(m.payload).map(([id, n]) => `<img src="${itemIcon(id)}">${n}`).join(' ')} · полёт ${Math.round(m.flight / 60 * 10) / 10} мин${m.once || m.beam ? ' · разовая' : ' · повторяемая'}</small>${lock ? `<small class="req">Нужно: ${RESEARCH_BY_ID[m.req]?.name ?? m.req}</small>` : ''}</div>`);
        if (!lock && !fin && !sel && ph === 'load') { const go = el('button', 'btn small', 'Выбрать'); go.onclick = () => { audio.click(); this.ctx.setCfg(b, { mission: m.id, ph: 'load', unload: sum(b.inBuf) ? 1 : 0 }); }; card.append(go); }
        list.append(card);
      }
    } else if (def.kind === 'mega') {
      const stage = b.cfg.stage ?? 0;
      const steps = el('div', 'mega-steps');
      MEGA_STAGES.forEach((st, i) => steps.append(el('div', 'mega-step' + (i < stage ? ' done' : i === stage ? ' cur' : ''), `<b>${i + 1}. ${st.name}</b><small>${st.desc}</small>`)));
      body.append(steps);
      if (stage < MEGA_STAGES.length) {
        const st = MEGA_STAGES[stage], s2 = sec(`Стадия ${stage + 1}/5 «${st.name}»: ${st.desc}`);
        if (!f.megaOpen(b)) s2.append(el('p', 'panel-note mega-lock', `🔒 Стадия закрыта. Изучите «${RESEARCH.find((r) => r.id === st.key)?.name ?? st.key}» на вкладке «Финал: „Оверклок“» в окне исследований (N) — без этого ускоритель не примет материалы.`));
        for (const id of Object.keys(st.need)) {
          const have = b.inBuf[id] ?? 0, need = have + f.megaNeed(b, id), pct = Math.min(100, (have / need) * 100);
          s2.append(el('div', 'mega-row', `<img src="${itemIcon(id)}"><span>${ITEMS[id].name}</span><div class="m-prog"><div class="m-prog-fill${pct >= 100 ? ' dur' : ''}" style="width:${pct}%"></div></div><b>${have.toLocaleString('ru-RU')} / ${need.toLocaleString('ru-RU')}</b>`));
        }
        loadList('Сдать из инвентаря');
        body.append(el('p', 'panel-note', 'Подводите конвейеры с любой стороны — ускоритель берёт только то, что нужно для текущей стадии. Нужен ток 200 кВт.'));
      } else body.append(el('p', 'panel-note', 'Ускоритель запущен. Поздравляем — вы прошли OVERCLOCK! Игра продолжается в свободном режиме.'));
    } else if (def.kind === 'module') {
      const core = b.core, cd = BUILDINGS[def.moduleOf!];
      body.append(el('p', 'panel-note', core ? `Подключён к постройке «${cd.name}». ${core.plantMiss ? `Комплексу ещё не хватает модуля «${BUILDINGS[core.plantMiss].name}».` : 'Комплекс собран — модуль работает вместе с ядром.'}` : `Модуль не подключён. Поставьте его вплотную (стороной) к постройке «${cd.name}» или к другому её модулю.`));
    } else if (def.kind === 'teleport') {
      body.append(el('p', 'panel-note', 'Встаньте на площадку телепорта и нажмите F — откроется список других телепортов. Нужен ток на обоих (по 50 кВт).'));
    } else if (def.kind === 'gen' || def.kind === 'wind' || def.kind === 'battery' || def.kind === 'pole' || (def.kind === 'lamp' && def.power === 'elec')) {
      const n = b.enet;
      sec('Электросеть', n ? `<div class="m-stats"><span>Мощность <b>${n.supply.toFixed(0)}</b> кВт</span><span>Потребление <b>${n.demand.toFixed(0)}</b> кВт</span><span>Обеспечение <b class="${n.sat < 1 ? 'no' : ''}">${Math.round(n.sat * 100)}%</b></span>${n.cap ? `<span>Аккумуляторы <b>${Math.round((n.stored / n.cap) * 100)}%</b></span>` : ''}<span>Построек в сети <b>${n.members.length}</b></span></div>` : '<span class="m-empty">Не подключено</span>');
      if (def.kind === 'battery') body.append(el('div', 'm-prog', `<div class="m-prog-fill bat" style="width:${(b.stored / BAT_CAP) * 100}%"></div>`), el('p', 'panel-note', `Заряд ${Math.round(b.stored)} / ${BAT_CAP} кДж. Скорость заряда и разряда — до 40 кВт.`));
      if (def.fuelFluid) { const n = this.ctx.factory.inNet(b); body.append(el('p', 'panel-note', `Топливо из трубы сзади: ${n ? `${n.fluid ? FLUIDS[n.fluid].name : 'пусто'} ${Math.round(n.amt)} л` : 'не подключено'}. Расход до ${def.fuelFluid[1]} л/с при полной нагрузке.`)); }
      else if (def.kind === 'gen') body.append(el('p', 'panel-note', `Генератор берёт пар (${def.steam}/с) из паровой сети, только когда электросети нужна энергия. Пар: ${Math.round((b.net?.sat ?? 0) * 100)}%.`));
      if (def.recover === 'heat') { const nb = this.ctx.factory.hotNear(b); body.append(el('p', 'panel-note', nb.length ? `Горячие соседи: ${nb.map((q) => `${q.def.name}${q.working ? ` (${HOT_KW[q.def.id]} кВт)` : ' — стоит'}`).join(', ')}. Сейчас даёт ${b.out.toFixed(0)} из ${def.kw} кВт.` : 'Рядом нет горячих машин. Ставьте вплотную к печи, доменной печи, турбине или котлу — ток идёт, пока сосед работает.')); }
      else if (def.kind === 'wind' && def.hydro) body.append(el('p', 'panel-note', `Ток зависит от воды под плотиной и вокруг неё (10 клеток — 100%), в дождь +20%. Сейчас: ${Math.round(this.ctx.factory.hydroK(b) * 100)}%.`));
      else if (def.kind === 'wind') body.append(el('p', 'panel-note', `Ветер меняется со временем. На высоте (выше 14 м) — +20%. Сейчас: ${Math.round(this.ctx.factory.wind(b) * 100)}%.`));
      if (def.kind === 'pole') body.append(el('p', 'panel-note', `Провод до других столбов — ${def.reach} клеток, питание построек вокруг — ${def.reach! > 10 ? 2 : 3} клетки.`));
    } else if (def.kind === 'logic') {
      const c = b.cfg;
      sec('Состояние', `<div class="m-stats"><span>Сигнал <b class="${b.sig ? 'on' : 'off'}">${b.sig ? 'ВКЛ' : 'ВЫКЛ'}</b></span>${def.logic === 'sensor' || def.logic === 'beltsensor' ? `<span>Сейчас <b>${b.out}</b> шт.</span>` : ''}${def.logic === 'counter' ? `<span>Счёт <b>${b.cnt}</b></span>` : ''}</div>`);
      const btns = (title: string, opts: [string, string][], key: string, def0: string) => {
        const s2 = sec(title), row = el('div', 'oc-row');
        for (const [v, label] of opts) { const t = el('button', 'tab' + ((c[key] ?? def0) === v ? ' sel' : '')); t.textContent = label; t.onclick = () => this.ctx.setCfg(b, { [key]: v }); row.append(t); }
        s2.append(row);
      };
      const num = (title: string, key: string, def0: number, steps: number[]) => {
        const s2 = sec(`${title}: ${c[key] ?? def0}`), row = el('div', 'oc-row');
        for (const d of steps) { const t = el('button', 'tab'); t.textContent = (d > 0 ? '+' : '') + d; t.onclick = () => this.ctx.setCfg(b, { [key]: Math.max(0, (c[key] ?? def0) + d) }); row.append(t); }
        s2.append(row);
      };
      const itemPick = () => {
        const s2 = sec(`Предмет: ${c.item ? ITEMS[c.item].name : 'любой'}`), grid = el('div', 'm-buf filter');
        const any = el('button', 'ico-btn' + (!c.item ? ' sel' : ''), '<small>любой</small>'); any.onclick = () => this.ctx.setCfg(b, { item: null }); grid.append(any);
        for (const it of Object.values(ITEMS)) { if (it.tool || it.id.startsWith('sci_')) continue; const t = el('button', 'ico-btn' + (c.item === it.id ? ' sel' : ''), ico(it.id)); t.title = it.name; t.onclick = () => this.ctx.setCfg(b, { item: it.id }); grid.append(t); }
        s2.append(grid);
      };
      const inputs = () => sec('Входы', `<div class="m-stats">${['A', 'B'].map((n, i) => { const s3 = this.ctx.factory.byUid.get(b.sigIn[i]); return `<span>${n}: <b class="${s3?.sig ? 'on' : 'off'}">${s3 ? s3.def.name + (s3.sig ? ' (ВКЛ)' : ' (ВЫКЛ)') : '—'}</b></span>`; }).join('')}</div>`);
      if (def.logic === 'lever') { const t = el('button', 'btn primary', b.sig ? 'Выключить' : 'Включить'); t.onclick = () => this.ctx.setCfg(b, { on: !c.on }); body.append(t); }
      if (def.logic === 'gate') { btns('Режим', [['and', 'И'], ['or', 'ИЛИ'], ['not', 'НЕ (A)'], ['xor', 'ИСКЛ. ИЛИ']], 'mode', 'and'); inputs(); }
      if (def.logic === 'sensor') { btns('Условие', [['<', 'меньше порога'], ['>', 'больше порога']], 'cmp', '<'); num('Порог', 'n', 50, [-50, -10, -1, 1, 10, 50]); itemPick(); }
      if (def.logic === 'beltsensor') itemPick();
      if (def.logic === 'timer') { num('Период, с', 'period', 10, [-10, -1, 1, 10]); num('Включён, с', 'on', 3, [-1, 1, 5]); }
      if (def.logic === 'counter') { num('Порог N', 'n', 10, [-10, -1, 1, 10]); inputs(); }
      if (def.logic === 'controller') {
        // контроллер v2 (пакет «Производство»): условия — сигнал / число входа / память / такт; действия — выход / память
        const names = ['A', 'B', 'C', 'D'], f = this.ctx.factory;
        const numOf = (s3: Bld | undefined) => s3 && (s3.def.logic === 'sensor' || s3.def.logic === 'beltsensor' || s3.def.logic === 'counter' || s3.def.logic === 'controller') ? ` = ${Math.round(s3.out)}` : '';
        sec('Входы', `<div class="m-stats">${names.map((n, i) => { const s3 = f.byUid.get(b.sigIn[i]); return `<span>${n}: <b class="${s3?.sig ? 'on' : 'off'}">${s3 ? s3.def.name + numOf(s3) : '—'}</b></span>`; }).join('')}</div>`);
        const mem = (Array.isArray(c.mem) ? c.mem : [false, false]) as boolean[];
        sec('Память', `<div class="m-stats"><span>M1 <b class="${mem[0] ? 'on' : 'off'}">${mem[0] ? 'ВКЛ' : 'ВЫКЛ'}</b></span><span>M2 <b class="${mem[1] ? 'on' : 'off'}">${mem[1] ? 'ВКЛ' : 'ВЫКЛ'}</b></span></div>`);
        const rules = JSON.parse(JSON.stringify(c.rules ?? [])) as Rule[];
        const save = () => this.ctx.setCfg(b, { rules: JSON.parse(JSON.stringify(rules)) });
        const prog = sec('Программа');
        prog.append(el('p', 'panel-note blk-help', 'Нажимайте на блоки, чтобы менять их. Выход задаёт первое сработавшее правило «ТО выход»; правила памяти срабатывают все, сверху вниз.'));
        const KINDS = ['in', 'num', 'mem', 'clock'] as const, KN = { in: 'сигнал', num: 'число', mem: 'память', clock: 'такт' };
        const ACTS = ['out', 'set', 'reset', 'toggle'] as const, AN = { out: 'выход', set: 'включить', reset: 'выключить', toggle: 'переключить' };
        const PER = [2, 5, 10, 30, 60, 120];
        if (!rules.length) prog.append(el('p', 'm-empty', 'Правил нет — выход всегда ВЫКЛ. Добавьте правило или загрузите пример ниже.'));
        rules.forEach((r, ri) => {
          const row = el('div', 'blk-row');
          const chip = (cls: string, text: string, fn: (() => void) | null, tip = '') => { const k = el('button', 'blk ' + cls) as HTMLButtonElement; k.textContent = text; if (tip) k.title = tip; if (fn) k.onclick = () => { fn(); save(); }; else k.tabIndex = -1; row.append(k); };
          chip('if', 'ЕСЛИ', null);
          r.terms.forEach((t: Term, ti) => {
            if (ti > 0) chip('op', r.op === 'or' ? 'ИЛИ' : 'И', () => { r.op = r.op === 'or' ? 'and' : 'or'; }, 'И — все условия сразу, ИЛИ — хотя бы одно');
            const k = t.k ?? 'in';
            chip('kind', KN[k], () => { t.k = KINDS[(KINDS.indexOf(k) + 1) % 4]; }, 'Тип условия: сигнал входа · число на входе (датчик, счётчик) · ячейка памяти · встроенный такт');
            if (k === 'in') { chip('in', names[t.in], () => { t.in = (t.in + 1) % 4; }, 'Вход'); chip(t.on ? 'on' : 'off', t.on ? 'ВКЛ' : 'ВЫКЛ', () => { t.on = !t.on; }); }
            else if (k === 'num') {
              const n = t.n ?? 10;
              chip('in', names[t.in], () => { t.in = (t.in + 1) % 4; }, 'Вход');
              chip('op', (t.cmp ?? '>') === '>' ? '>' : '<', () => { t.cmp = (t.cmp ?? '>') === '>' ? '<' : '>'; }, 'больше / меньше');
              chip('add', '−', () => { t.n = Math.max(0, n - (n > 100 ? 50 : n > 20 ? 10 : 1)); });
              chip('num', String(n), null);
              chip('add', '+', () => { t.n = n + (n >= 100 ? 50 : n >= 20 ? 10 : 1); });
            } else if (k === 'mem') { chip('mem', 'M' + ((t.m ?? 0) + 1), () => { t.m = ((t.m ?? 0) + 1) % 2; }, 'Ячейка памяти'); chip(t.on ? 'on' : 'off', t.on ? 'ВКЛ' : 'ВЫКЛ', () => { t.on = !t.on; }); }
            else { const per = t.per ?? 10; chip('in', `период ${per} с`, () => { t.per = PER[(PER.indexOf(per) + 1) % PER.length]; }, 'Период такта'); chip(t.on ? 'on' : 'off', t.on ? '1-я половина' : '2-я половина', () => { t.on = !t.on; }, 'В какую половину периода условие верно'); }
          });
          if (r.terms.length < 4) chip('add', '+ условие', () => { r.terms.push({ k: 'in', in: Math.min(3, r.terms.length), on: true }); }, 'Добавить условие (И/ИЛИ)');
          if (r.terms.length > 1) chip('add', '− условие', () => { r.terms.pop(); }, 'Убрать последнее условие');
          chip('then', 'ТО', null);
          const act = r.act ?? 'out';
          chip('act', AN[act], () => { r.act = ACTS[(ACTS.indexOf(act) + 1) % 4]; }, 'Действие: задать выход · включить / выключить / переключить ячейку памяти');
          if (act === 'out') chip(r.then ? 'on' : 'off', r.then ? 'ВКЛ' : 'ВЫКЛ', () => { r.then = !r.then; });
          else chip('mem', 'M' + ((r.m ?? 0) + 1), () => { r.m = ((r.m ?? 0) + 1) % 2; }, 'Ячейка памяти');
          const tail = el('span', 'blk-tail'); row.append(tail);
          if (ri > 0) { const up = el('button', 'blk add', '↑'); up.title = 'Поднять правило'; up.onclick = () => { [rules[ri - 1], rules[ri]] = [rules[ri], rules[ri - 1]]; save(); }; tail.append(up); }
          const del = el('button', 'blk del', '✕'); del.title = 'Удалить правило'; del.onclick = () => { rules.splice(ri, 1); save(); }; tail.append(del);
          prog.append(row);
        });
        const add = el('button', 'btn small', '+ Правило'); add.onclick = () => { rules.push({ terms: [{ k: 'in', in: 0, on: true }], op: 'and', then: true }); save(); }; prog.append(add);
        btns('Если ни одно правило выхода не сработало', [['off', 'выход ВЫКЛ'], ['hold', 'держать как было']], 'holdMode', 'off');
        // готовые примеры: подставляют программу и сбрасывают память
        const ex = sec('Примеры — нажмите, чтобы загрузить'), exRow = el('div', 'blk-examples');
        const sample = (name: string, note: string, rs: Rule[]) => { const k = el('button', 'btn small ghost', `<b>${name}</b><small>${note}</small>`); k.onclick = () => this.ctx.setCfg(b, { rules: rs, mem: [false, false], edge: {} }); exRow.append(k); };
        sample('Гистерезис', 'A < 20 → M1 ВКЛ · A > 80 → M1 ВЫКЛ · выход = M1', [{ terms: [{ k: 'num', in: 0, on: true, cmp: '<', n: 20 }], op: 'and', then: true, act: 'set', m: 0 }, { terms: [{ k: 'num', in: 0, on: true, cmp: '>', n: 80 }], op: 'and', then: true, act: 'reset', m: 0 }, { terms: [{ k: 'mem', in: 0, on: true, m: 0 }], op: 'and', then: true }]);
        sample('Триггер', 'каждое включение A переключает выход', [{ terms: [{ k: 'in', in: 0, on: true }], op: 'and', then: true, act: 'toggle', m: 0 }, { terms: [{ k: 'mem', in: 0, on: true, m: 0 }], op: 'and', then: true }]);
        sample('Мигалка', 'пока B ВКЛ: 5 с ВКЛ, 5 с ВЫКЛ', [{ terms: [{ k: 'in', in: 1, on: true }, { k: 'clock', in: 0, on: true, per: 10 }], op: 'and', then: true }]);
        ex.append(exRow);
      }
      body.append(el('p', 'panel-note', 'Связи проводятся инструментом «Сигнальный провод» (меню B → Логика). Зелёная линия — сигнал ВКЛ, красная — ВЫКЛ.'));
    } else if (def.kind === 'pipe') {
      const n = b.net;
      sec('Паровая сеть', `<div class="m-stats"><span>Выработка <b>${n?.supply ?? 0}</b> пар/с</span><span>Спрос <b>${(n?.demand ?? 0).toFixed(1)}</b> пар/с</span><span>Обеспечение <b>${Math.round((n?.sat ?? 0) * 100)}%</b></span></div>`);
    } else {
      body.append(el('p', 'panel-note', def.desc));
    }
    if (def.kind !== 'logic' && b.sigIn.length) {
      const src = this.ctx.factory.byUid.get(b.sigIn[0]);
      const s2 = sec('Управление сигналом', `<div class="m-stats"><span>Источник <b>${src?.def.name ?? '—'}</b></span><span>Сейчас <b class="${src?.sig ? 'on' : 'off'}">${src?.sig ? 'работает' : 'выключено'}</b></span></div>`);
      const u = el('button', 'btn small ghost', 'Отключить управление'); u.onclick = () => this.ctx.unlink(b); s2.append(u);
    }
    // приоритет питания (диспетчерская отключает второстепенных первыми)
    if (def.power === 'elec' && def.kind !== 'pole' && !def.ctl) {
      const cur = b.cfg.prio ?? 2, hasD = !!b.enet?.members.some((m) => m.def.id === 'dispatch');
      const ps = sec('Приоритет питания'), row = el('div', 'tabs');
      for (const [v, label] of [[1, 'Важно'], [2, 'Обычно'], [3, 'Второстепенно']] as const) { const t = el('button', 'tab' + (cur === v ? ' sel' : '')); t.textContent = label; t.onclick = () => this.ctx.setCfg(b, { prio: v }); row.append(t); }
      ps.append(row, el('p', 'panel-note', hasD ? (b.esat === 0 ? `Сейчас отключено диспетчерской: в сети нехватка тока.` : 'При нехватке тока диспетчерская отключит сначала второстепенных, потом обычных.') : 'Работает, только если в этой сети есть диспетчерская — без неё при нехватке все машины замедляются поровну.'));
    }
    // прочность, пожар, нагрев — для всех построек
    const mx = maxHp(def);
    if (mx > 0 && (b.hp < mx || b.fire > 0 || b.heat > 0.05)) {
      const need = f.partsNeeded(b), have = this.ctx.inv.count('spare_parts'), pct = Math.ceil((b.hp / mx) * 100);
      const ds = el('div', 'm-sec m-dur', `<h3>Прочность</h3><div class="m-prog"><div class="m-prog-fill dur${pct < 30 ? ' low' : ''}" style="width:${pct}%"></div></div><div class="m-stats"><span>Прочность <b>${pct}%</b></span>${b.fire > 0 ? '<span class="fire"><b>ГОРИТ</b></span>' : ''}${b.heat > 0.05 ? `<span>Нагрев от разгона <b>${Math.round(b.heat * 100)}%</b></span>` : ''}${need ? `<span>Запчастей нужно <b>${need}</b> · есть <b>${have}</b></span>` : ''}</div>`);
      if (this.ctx.repair && (need || b.fire > 0)) { const rb = el('button', 'tab rep', b.fire > 0 ? 'Потушить' : `Починить (${Math.min(need, have)} шт.)`); rb.onclick = () => this.ctx.repair!(b); ds.append(rb); }
      body.prepend(ds);
    }
    this.root.replaceChildren(head, body);
  }
}

function def0(f: Factory, b: Bld) { return b.def.kind === 'sell' ? Object.entries(f.sat).map(([k, v]) => k + Math.round(v / 10)).join() : ''; }

export interface ResearchCtx {
  state: (r: ResearchDef) => 'done' | 'open' | 'locked';
  afford: (r: ResearchDef) => boolean;
  /** цена с учётом сложности */
  cost: (r: ResearchDef) => { money: number; sci: Partial<Record<Sci, number>> };
  science: () => Record<Sci, number>; money: () => number;
  doResearch: (r: ResearchDef) => void;
  close: () => void;
}
/** Бонус одной строкой (для миссий ЦУП). */
const bonusLine = (b: Parameters<typeof bonusText>[0]) => bonusText(b).join(', ');
export class ResearchPanel {
  root = el('div', 'panel research hidden');
  private era: Era = 'steam';
  private q = '';
  private onlyOpen = false;
  constructor(parent: HTMLElement, private ctx: ResearchCtx) { parent.append(this.root); }
  get open() { return !this.root.classList.contains('hidden'); }
  show(v: boolean) { this.root.classList.toggle('hidden', !v); if (v) this.render(); }
  private sig = '';
  /** Что видно в окне: изученные, доступные и по карману (меняется от снимка хоста, работы лабораторий, денег). */
  private sigNow() {
    let d = 0, o = 0, c = 0;
    for (const r of RESEARCH) { const st = this.ctx.state(r); if (st === 'done') d++; else if (st === 'open') { o++; if (this.ctx.afford(r)) c++; } }
    return `${d}/${o}/${c}`;
  }
  private totals() {
    const sc = this.ctx.science(), done = RESEARCH.filter((r) => this.ctx.state(r) === 'done').length;
    return `$ ${this.ctx.money().toLocaleString('ru-RU')} · ${(Object.keys(SCI_NAMES) as Sci[]).filter((k) => k === 'basic' || sc[k] > 0).map((k) => `<b class="s-${k}">${SCI_NAMES[k]}: ${Math.floor(sc[k])}</b>`).join(' · ')} · изучено ${done}/${RESEARCH.length}`;
  }
  /** Перерисовать, если что-то поменялось без клика (общий мир, наука из лабораторий); деньги и наука в шапке — без перерисовки. */
  refresh() {
    if (!this.open) return;
    if (this.sigNow() !== this.sig) { this.render(); return; }
    const t = this.root.querySelector('.sci-tot'), h = this.totals(); if (t && t.innerHTML !== h) t.innerHTML = h;
  }
  private node(r: ResearchDef, grid = true) {
    const st = this.ctx.state(r), can = st === 'open' && this.ctx.afford(r);
    const c = el('button', `rnode ${st}${can ? ' can' : ''}${r.id.startsWith('f_s') ? ' key' : ''}`);
    if (grid) { c.style.gridColumn = String(r.col + 1); c.style.gridRow = String(r.row + 1); }
    const rc = this.ctx.cost(r);
    const cost = `<span class="money">$${rc.money.toLocaleString('ru-RU')}</span>` + Object.entries(rc.sci).map(([k, v]) => `<span class="s-${k}">${v} ${SCI_NAMES[k as Sci].toLowerCase()}</span>`).join('');
    const unlock = [...(r.buildings ?? []).map((b) => BUILDINGS[b]?.name), ...(r.recipes ?? []).length ? [`рецептов: ${r.recipes!.length}`] : []].filter(Boolean).join(', ');
    const req = st === 'locked' ? `<small class="req">Нужно: ${r.req.map((q) => RESEARCH_BY_ID[q]?.name).join(', ')}</small>` : '';
    const tab = !grid ? `<small class="rtab">${ERAS.find(([e]) => e === (r.era ?? 'steam'))?.[1] ?? ''}</small>` : '';
    c.innerHTML = `${tab}<b>${st === 'done' ? '✓ ' : st === 'locked' ? '🔒 ' : ''}${r.name}</b><small>${r.desc}</small>${unlock ? `<small class="unl">Открывает: ${unlock}</small>` : ''}${req}${st !== 'done' ? `<span class="rcost">${cost}</span>` : ''}`;
    c.onclick = () => { if (st === 'open') this.ctx.doResearch(r); else audio.deny(); };
    c.append(wikiBtn('res:' + r.id));
    return c;
  }
  render() {
    this.sig = this.sigNow();
    const top = this.root.scrollTop, inFocus = document.activeElement?.classList.contains('rsearch');
    const head = el('div', 'panel-head', `<h2>Исследования</h2><span class="sci-tot">${this.totals()}</span>`);
    const x = el('button', 'x', '✕'); x.onclick = () => this.ctx.close(); head.append(x);
    // вкладки: эпохи и ветки технологий — двумя рядами
    const tabRow = (label: string, list: [Era, string][]) => {
      const row = el('div', 'tabs rtabs', `<em>${label}</em>`);
      for (const [id, name] of list) {
        const n = RESEARCH.filter((r) => (r.era ?? 'steam') === id), d = n.filter((r) => this.ctx.state(r) === 'done').length, av = n.filter((r) => this.ctx.state(r) === 'open').length;
        if (id === 'mods' && !n.length) continue;
        const t = el('button', 'tab' + (id === this.era && !this.q ? ' sel' : '') + (id === 'final' ? ' fin' : ''));
        t.innerHTML = `${name} <i>${d}/${n.length}</i>${av ? `<u>${av}</u>` : ''}`;
        t.onclick = () => { audio.click(); this.era = id; this.q = ''; this.render(); };
        row.append(t);
      }
      return row;
    };
    const tools = el('div', 'rtools');
    const inp = el('input', 'rsearch') as HTMLInputElement; inp.type = 'search'; inp.placeholder = 'Поиск по всем исследованиям: «турбина», «сталь», «Луна»…'; inp.value = this.q;
    inp.oninput = () => { this.q = inp.value.trim(); this.render(); const n = this.root.querySelector<HTMLInputElement>('.rsearch'); n?.focus(); n?.setSelectionRange(n.value.length, n.value.length); };
    inp.onkeydown = (e) => e.stopPropagation();
    const only = el('button', 'tab' + (this.onlyOpen ? ' sel' : ''), 'Только доступные'); only.onclick = () => { audio.click(); this.onlyOpen = !this.onlyOpen; this.render(); };
    tools.append(inp, only);
    let body: HTMLElement;
    if (this.q) {
      const ql = this.q.toLowerCase();
      const hits = RESEARCH.filter((r) => (r.name + ' ' + r.desc).toLowerCase().includes(ql) && (!this.onlyOpen || this.ctx.state(r) === 'open')).slice(0, 120);
      body = el('div', 'rgrid rlist');
      if (!hits.length) body.append(el('p', 'panel-note', 'Ничего не нашлось'));
      for (const r of hits) body.append(this.node(r, false));
    } else {
      const list = RESEARCH.filter((r) => (r.era ?? 'steam') === this.era && (!this.onlyOpen || this.ctx.state(r) === 'open'));
      if (this.onlyOpen) { body = el('div', 'rgrid rlist'); for (const r of list) body.append(this.node(r, false)); if (!list.length) body.append(el('p', 'panel-note', 'На этой вкладке сейчас нечего изучать')); }
      else {
        const cols = Math.max(1, ...list.map((r) => r.col)) + 1;
        body = el('div', 'rgrid'); body.style.gridTemplateColumns = `repeat(${cols}, minmax(170px, 1fr))`;
        for (const r of [...list].sort((a, b) => a.row - b.row || a.col - b.col)) body.append(this.node(r));
      }
    }
    const isBranch = ERAS.findIndex(([e]) => e === this.era) >= ERA_COUNT;
    const note = el('p', 'panel-note', this.era === 'final' && !this.q ? 'Пять ключей этой вкладки открывают стадии ускорителя «Оверклок»: пока ключ не изучен, стадия не принимает материалы. Ключи требуют вершин всех веток.' : isBranch && !this.q ? 'Колонки ветки — эпохи: пар, пар (механика), электричество, химия, комбинаты, современность, орбита, дальний космос. Каждый шаг даёт постоянный эффект (в конце описания) и ведёт к ключам финала.' : 'Очки науки производит Лаборатория: «Основы» — слиток железа + каменный блок, «Механика» — шестерня + пластина, «Электротехника» — катушка + изолятор. Подведите к лабораториям конвейеры, чтобы наука шла сама.');
    this.root.replaceChildren(head, tabRow('Эпохи', ERAS.slice(0, ERA_COUNT)), tabRow('Ветки', ERAS.slice(ERA_COUNT)), tools, body, note);
    this.root.scrollTop = top; // покупка не сбрасывает прокрутку дерева
    if (inFocus) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
}
