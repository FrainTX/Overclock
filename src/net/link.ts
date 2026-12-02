// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Мультиплеер внутри игры: синхронизация мира с хостом, аватары других игроков, чат.
// Хост — первый вошедший; он ведёт экономику (деньги, продажи, исследования) и раз в пару секунд
// рассылает снимок завода. Остальные считают мир у себя для плавности, а строительство, разборку,
// вырубку и правку машин отправляют всем сразу. Инвентарь у каждого свой.
import * as THREE from 'three';
import { sharedCharMat } from '../render/bldmat';
import { Character, DEFAULT_LOOK, normLook, type Look } from '../render/character';
import { RESEARCH_BY_ID } from '../data/research';
import { Factory, type Bld } from '../game/factory';
import { VEHICLES } from '../game/transport';
import { el } from '../ui/hud';
import { audio } from '../audio/audio';
import { MpSession, type Hello } from './mp';
import { settings } from '../core/settings';
import { Schedule, angleDelta } from '@n1ks/engine';

type Row = [string, number, number, number, Record<string, any>];
/** car: [номер машины, x, z, курс, высота] — высоту (5-й элемент) читают только новые клиенты (дирижабль, пакет «Производство»). */
interface Pose { x: number; y: number; z: number; f: number; sp: number; air?: 1; sw?: 1; tool?: string | null; sit?: 1; car?: [number, number, number, number, number?] }
interface Avatar { id: string; name: string; ch: Character; tag: HTMLElement; to: Pose | null; cur: THREE.Vector3; f: number; tool: string | null }

const _v = new THREE.Vector3();
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export class MpLink {
  host: boolean;
  me: { id: string; name: string };
  private applying = 0;
  private sim = 0;
  private seq = 0;
  private pending: { s: number; d: number }[] = [];
  private mBase: number;
  /** Свои недавние правки: снимок хоста их не откатывает, пока не дойдут. */
  private recent = new Map<string, number>();
  private avatars = new Map<string, Avatar>();
  private names = new Map<string, string>();
  private hostId: string;
  /** N1ks Engine: периодические отправки (поза, существа, окно машины, снимки хоста, личные данные). */
  private sched = new Schedule();
  private tSave = 0; private nS = 0;
  private playT = 0;
  private tool: string | null = null;
  private chatBox = el('div', 'mp-chat');
  private chatLog = el('div', 'mp-log');
  private chatIn = el('input', 'mp-in') as HTMLInputElement;
  private list = el('div', 'mp-list');
  private off: (() => void)[] = [];
  private worldId: string;
  private lostEl: HTMLElement | null = null;
  private hadCre = false;

  constructor(private g: any, private s: MpSession, hello: Hello) {
    this.worldId = hello.world.id;
    this.host = hello.host; this.me = hello.you; this.hostId = hello.hostId ?? hello.you.id;
    this.mBase = g.money;
    this.initSchedule();
    this.names.set(this.me.id, this.me.name);
    this.hook();
    for (const p of hello.players) { this.addAvatar(p.id, p.name, p.look as Look); if (p.pos) this.pose(p.id, p.pos as Pose); }
    // чат и список игроков
    this.chatIn.maxLength = 200; this.chatIn.placeholder = 'Сообщение… (Enter — отправить, Esc — закрыть)';
    this.chatBox.append(this.chatLog, this.chatIn);
    g.ui.append(this.chatBox, this.list);
    const kd = (e: KeyboardEvent) => {
      const typing = document.activeElement === this.chatIn;
      if (typing) {
        e.stopImmediatePropagation();
        if (e.code === 'Enter' || e.code === 'NumpadEnter') { const t = this.chatIn.value.trim(); if (t) this.s.send({ t: 'chat', text: t }); this.closeChat(); e.preventDefault(); }
        else if (e.code === 'Escape') { this.closeChat(); e.preventDefault(); }
        return;
      }
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !g.paused && !g.uiOpen && !e.repeat) {
        e.stopImmediatePropagation(); e.preventDefault();
        g.keys?.clear?.();
        this.chatBox.classList.add('typing'); this.chatIn.focus();
      }
    };
    window.addEventListener('keydown', kd, true);
    const vis = () => this.s.send({ t: 'vis', v: !document.hidden });
    document.addEventListener('visibilitychange', vis);
    this.off.push(() => document.removeEventListener('visibilitychange', vis));
    if (document.hidden) vis();
    this.off.push(() => window.removeEventListener('keydown', kd, true));
    this.wire(s);
    g.creatures.onGhostHit = (owner: string, id: number, dmg: number, fx: number, fz: number) => this.op({ t: 'chit', to: owner, id, dmg, fx, fz });
    this.say(null, `Вы в общем мире «${esc(hello.world.name)}». Код для друзей: <b>${esc(hello.world.id)}</b> · Enter — чат`);
    if (this.host) this.say(null, 'Вы ведёте мир: пока вы здесь, в нём работают машины и идут продажи.');
    this.renderList();
  }
  private wire(s: MpSession) {
    s.onClose = (why) => { if (s.kickWhy) { this.g.hud.toast(why, undefined, 'warn'); this.onLost(why); } else void this.reconnect(why); };
    s.listen((m) => this.recv(m));
  }
  /** Обрыв связи: игра продолжается, пробуем вернуться в комнату (до 6 попыток). */
  private reconnecting = false;
  private async reconnect(why: string) {
    if (this.reconnecting) return;
    this.reconnecting = true;
    const g = this.g;
    this.lostEl?.remove();
    const lost = el('div', 'mp-lost', `<b>${esc(why)}</b><span>Переподключение…</span>`); g.ui.append(lost); this.lostEl = lost;
    const waits = [1000, 2000, 4000, 6000, 8000, 10000];
    for (let i = 0; i < waits.length; i++) {
      lost.querySelector('span')!.textContent = `Переподключение: попытка ${i + 1} из ${waits.length}…`;
      await new Promise((r) => setTimeout(r, waits[i]));
      if (!this.g.mp) return; // игрок уже вышел
      try {
        const { s, hello } = await MpSession.open(this.worldId, settings.look);
        this.s = s;
        this.host = hello.host; this.hostId = hello.hostId ?? hello.you.id; this.me = hello.you;
        for (const id of [...this.avatars.keys()]) this.dropAvatar(id);
        for (const p of hello.players) { this.addAvatar(p.id, p.name, p.look as Look); if (p.pos) this.pose(p.id, p.pos as Pose); }
        this.pending = []; this.mBase = g.money;
        g.weather.follow = !this.host;
        this.wire(s);
        this.sendMe();
        if (this.host) this.saveNow();
        this.lostEl?.remove(); this.lostEl = null; this.reconnecting = false;
        this.say(null, 'Связь восстановлена.');
        this.renderList();
        return;
      } catch { /* следующая попытка */ }
    }
    this.lostEl?.remove(); this.lostEl = null; this.reconnecting = false;
    this.onLost(why);
  }
  /** Что делать, если связь оборвалась (задаётся из main.ts). */
  onLost: (why: string) => void = () => {};

  private closeChat() { this.chatIn.value = ''; this.chatIn.blur(); this.chatBox.classList.remove('typing'); }
  private say(name: string | null, html: string) {
    const line = el('div', 'mp-line' + (name ? '' : ' sys'), name ? `<b>${esc(name)}:</b> ${esc(html)}` : html);
    this.chatLog.append(line);
    while (this.chatLog.children.length > 40) this.chatLog.firstChild!.remove();
    setTimeout(() => line.classList.add('old'), 12000);
  }
  private renderList() {
    const ids = [this.me.id, ...this.avatars.keys()];
    this.list.innerHTML = `<b>В мире: ${ids.length}</b>` + ids.map((id) => `<span class="${id === this.hostId ? 'h' : ''}">${esc(this.names.get(id) ?? '?')}${id === this.me.id ? ' (вы)' : ''}</span>`).join('');
    this.list.title = 'Значок ★ — игрок, который сейчас ведёт мир';
  }

  // ───────── перехват действий игры ─────────
  private hook() {
    const g = this.g, f = g.factory, ch = g.chunks;
    const place = f.place.bind(f), remove = f.remove.bind(f), tick = f.tick.bind(f);
    f.place = (...a: any[]) => {
      const b: Bld | null = place(...a);
      if (b && !this.applying && !this.sim && !b.town) { this.mark(b); this.op({ t: 'bld', r: f.rowOf(b) }); }
      return b;
    };
    f.remove = (b: Bld) => {
      const r = remove(b);
      if (!this.applying && !this.sim && !b.town) { this.mark(b); this.op({ t: 'rm', id: b.def.id, x: b.x, z: b.z, l: b.lvl }); }
      return r;
    };
    f.tick = (dt: number) => { this.sim++; try { tick(dt); } finally { this.sim--; } };
    // рычаги и кнопки на пульте станции (пакет «Энергетика») — состояние станции уходит остальным
    const pact = f.plantAct.bind(f);
    f.plantAct = (b: Bld, id: string) => { const r = pact(b, id); if (!this.applying) this.sendRow(b); return r; };
    for (const k of ['creatures', 'transport', 'workers'] as const) {
      const o = g[k], up = o.update.bind(o);
      o.update = (...a: any[]) => { this.sim++; try { return up(...a); } finally { this.sim--; } };
    }
    const rmNode = ch.removeNode.bind(ch), setH = ch.setHeights.bind(ch);
    ch.removeNode = (nd: { key: string }) => { rmNode(nd); if (!this.applying) this.op({ t: 'node', k: nd.key }); };
    ch.setHeights = (pts: [number, number, number][]) => { setH(pts); if (!this.applying) this.op({ t: 'ter', p: pts }); };
    // любая правка из окна машины (рецепт, предметы, модули, рабочие…) уходит остальным
    const ctx = g.panel.ctx as Record<string, unknown>;
    for (const [k, fn] of Object.entries(ctx)) {
      if (typeof fn !== 'function' || k === 'close') continue;
      ctx[k] = (...a: any[]) => { const r = (fn as (...x: any[]) => unknown)(...a); const b = a[0] as Bld; if (b && typeof b === 'object' && 'uid' in b && !b.town) this.sendRow(b); return r; };
    }
    const setTool = g.char.setTool.bind(g.char);
    g.char.setTool = (k: string | null) => { this.tool = k; setTool(k); };
  }
  private key(b: { def: { id: string }; x: number; z: number; lvl: number; rot: number }) { return Factory.rowKey(b.def.id, b.x, b.z, b.lvl) + '|' + b.rot; }
  private cellKey(x: number, z: number, l: number) { return `${x}|${z}|${l}`; }
  private mark(b: Bld) { const t = performance.now(); this.recent.set(this.key(b), t); this.recent.set(this.cellKey(b.x, b.z, b.lvl), t); }
  private sendRow(b: Bld) { if (this.g.factory.list.includes(b)) { this.mark(b); this.op({ t: 'bld', r: this.g.factory.rowOf(b) }); } }
  op(op: Record<string, unknown>) { this.s.send({ t: 'op', op }); }
  private apply<T>(fn: () => T): T { this.applying++; try { return fn(); } finally { this.applying--; } }

  // ───────── входящие ─────────
  private recv(m: any) {
    const g = this.g;
    switch (m.t) {
      case 'pos': this.pose(m.id, m.p); break;
      case 'join':
        this.addAvatar(m.id, m.name, m.look); this.say(null, `<b>${esc(m.name)}</b> зашёл в мир`); audio.play('ui_confirm', 0.4); this.renderList();
        break;
      case 'leave': g.creatures.dropGhosts(m.id); this.dropAvatar(m.id); this.say(null, `<b>${esc(m.name)}</b> вышел`); this.renderList(); break;
      case 'look': { const a = this.avatars.get(m.id); if (a) a.ch.build(normLook(m.look ?? DEFAULT_LOOK)); break; }
      case 'chat': this.say(m.name, m.text); if (m.id !== this.me.id) audio.click(); break;
      case 'unhost':
        this.host = false; this.mBase = g.money; this.pending = [];
        this.say(null, 'Вкладка свёрнута — мир теперь ведёт другой игрок.');
        break;
      case 'host':
        g.weather.follow = false; // теперь погоду ведём мы
        this.host = true; this.hostId = this.me.id; this.pending = []; this.mBase = g.money; this.ack = { ...this.lastAck };
        this.say(null, 'Теперь мир ведёте вы: машины и продажи считаются у вас.'); this.renderList();
        this.saveNow();
        break;
      case 'hostis': this.hostId = m.id; this.say(null, `Мир теперь ведёт <b>${esc(m.name)}</b>`); this.renderList(); break;
      case 'need': if (this.host) this.saveNow(); break;
      case 'op': this.onOp(m.from, m.op); break;
      case 'sync': if (!this.host) this.onSync(m.k, m.d); break;
    }
  }
  private onOp(from: string, op: any) {
    const g = this.g, f = g.factory;
    switch (op.t) {
      case 'bld': {
        const fresh = !f.list.some((b: Bld) => !b.town && b.def.id === op.r[0] && b.x === op.r[1] && b.z === op.r[2] && b.lvl === (op.r[4]?.l ?? 0));
        const changed = this.apply(() => f.applyRow(op.r as Row));
        if (changed) g.workers.sync();
        if (fresh && this.host) g.stats.built[op.r[0]] = (g.stats.built[op.r[0]] ?? 0) + 1;
        break;
      }
      case 'rm': {
        const b = f.list.find((o: Bld) => !o.town && o.def.id === op.id && o.x === op.x && o.z === op.z && o.lvl === op.l);
        if (b) { this.apply(() => f.remove(b)); if (b.def.kind === 'hut' || b.workers.length) g.workers.sync(); }
        break;
      }
      case 'node': this.apply(() => {
        const [x, z] = String(op.k).split(',').map(Number);
        const n = g.chunks.nodeAt(x, z);
        if (n && n.key === op.k) g.chunks.removeNode(n); else g.chunks.removed.add(op.k);
      }); break;
      case 'ter': this.apply(() => g.chunks.setHeights(op.p)); break;
      case 'chal': if (this.host) { const why = g.acceptChallenge(String(op.id)); if (!why) this.say(null, `<b>${esc(this.names.get(from) ?? 'Игрок')}</b> принял испытание`); } break;
      case 'chalDrop': if (this.host) g.dropChallenge(String(op.id)); break;
      case 'cre': if (Array.isArray(op.l)) g.creatures.applyGhosts(from, op.l); break;
      case 'chit': if (op.to === this.me.id) g.creatures.hitById(+op.id, +op.dmg || 0, +op.fx || 0, +op.fz || 0); break;
      // пакет «Мир»: тайник обыскан, найден чертёж, хост уронил метеорит
      case 'loot': g.sites.markLooted(String(op.k), +op.i); break;
      case 'bp': if (typeof op.id === 'string' && !g.found.has(op.id)) { g.found.add(op.id); g.applyResearch(); } break;
      case 'meteor': if (from !== this.me.id) g.meteorFx(+op.x, +op.z); break;
      // дальше — только у хоста: общая экономика
      case 'money': if (this.host) { g.money += +op.d || 0; this.ack[from] = Math.max(this.ack[from] ?? 0, op.s); } break;
      case 'res': if (this.host) { const r = RESEARCH_BY_ID[op.id]; if (r) { g.doResearch(r); this.say(null, `<b>${esc(this.names.get(from) ?? 'Игрок')}</b> изучил «${esc(r.name)}»`); } } break;
      case 'bank': if (this.host) { const fn = g.marketPanel?.ctx?.[op.op]; if (typeof fn === 'function') fn(+op.n || 0); } break;
      case 'veh': if (this.host) g.transport.spawn(op.k, op.x, op.z, op.r); break;
    }
  }
  private ack: Record<string, number> = {};
  private lastAck: Record<string, number> = {};

  private onSync(k: string, d: any) {
    const g = this.g;
    if (k === 's') {
      this.lastAck = d.ack ?? {};
      this.flushMoney(); // свои траты этого кадра — до того, как снимок хоста перепишет деньги
      const mine = d.ack?.[this.me.id] ?? 0;
      this.pending = this.pending.filter((p) => p.s > mine);
      g.money = d.money + this.pending.reduce((a, p) => a + p.d, 0); this.mBase = g.money;
      const rs = d.research as string[];
      if (rs.length !== g.research.size || rs.some((r) => !g.research.has(r))) { g.research.clear(); for (const r of rs) g.research.add(r); g.applyResearch(); }
      Object.assign(g.science, d.science);
      g.factory.sat = d.sat;
      if (Math.abs(d.time - g.time) > 0.003 || d.day !== g.day) { g.time = d.time; g.day = d.day; }
      g.questI = d.quest; g.flags = d.flags; g.contracts = d.contracts;
      g.weather.follow = true;
      if (Array.isArray(d.chal)) { // итоги испытаний: медаль и сообщение у каждого
        for (const s of d.chal) { const old = g.chal.find((o: { id: string; t: number }) => o.id === s.id && o.t === s.t); if (s.status !== 'active' && (!old || old.status !== s.status)) g.noteChallenge(s); }
        g.chal = d.chal;
      }
      if (d.wx && d.wx.type !== g.weather.type) g.weather.set(d.wx.type, d.wx.left);
      if (d.stats) g.stats = d.stats;
      if (d.m5) g.market.load(d.m5);
      // пакет «Мир»: найденные чертежи (общие) и остаток залежей (истощение считает хост)
      if (d.found) { let ch = false; for (const r of d.found as string[]) if (!g.found.has(r)) { g.found.add(r); ch = true; } if (ch) g.applyResearch(); }
      if (d.dep) g.deposits.load(d.dep);
    } else if (k === 'f') {
      const now = performance.now(), open: Bld | null = g.panel.b;
      for (const [kk, t] of this.recent) if (now - t > 4000) this.recent.delete(kk);
      const keep = (key: string, b?: Bld) => {
        if (b && b === open) return true;
        if (this.recent.has(key)) return true;
        const [, x, z, l] = key.split('|');
        return this.recent.has(this.cellKey(+x, +z, +l));
      };
      const changed = this.apply(() => g.factory.applyRows(d as Row[], keep));
      if (changed) g.workers.sync();
      if (open && !g.factory.list.includes(open)) g.closeUi?.();
    } else if (k === 't') {
      const tr = g.transport, drive = tr.driving;
      const sig = (x: any) => JSON.stringify([(x.cars ?? []).map((c: any) => c.type), (x.trains ?? []).length]);
      if (sig(tr.save()) !== sig(d)) {
        if (drive) return; // пересоберём, когда игрок выйдет из машины
        this.apply(() => { tr.reset(); tr.load(d); });
      } else {
        d.cars.forEach((c: any, i: number) => { const car = tr.cars[i]; if (car && car !== drive && !this.drivenBy(i)) { car.x = c.x; car.z = c.z; car.yaw = c.yaw; car.cargo = c.cargo; car.fuel = c.fuel; } });
      }
    }
  }
  private drivenBy(i: number) { for (const a of this.avatars.values()) if (a.to?.car?.[0] === i) return true; return false; }

  // ───────── аватары ─────────
  private addAvatar(id: string, name: string, look: Look | null) {
    this.names.set(id, name);
    if (this.avatars.has(id)) return;
    const ch = new Character(sharedCharMat(), normLook(look ?? DEFAULT_LOOK));
    ch.root.visible = false;
    this.g.scene.add(ch.root);
    const tag = el('div', 'mp-tag'); tag.textContent = name;
    this.g.ui.append(tag);
    this.avatars.set(id, { id, name, ch, tag, to: null, cur: new THREE.Vector3(), f: 0, tool: null });
  }
  private dropAvatar(id: string) {
    const a = this.avatars.get(id); if (!a) return;
    this.g.scene.remove(a.ch.root); a.ch.dispose(); a.tag.remove(); this.avatars.delete(id);
  }
  private pose(id: string, p: Pose) {
    const a = this.avatars.get(id); if (!a || !p) return;
    if (!a.to) { a.cur.set(p.x, p.y, p.z); a.f = p.f; a.ch.root.visible = true; }
    a.to = p;
    if ((p.tool ?? null) !== a.tool) { a.tool = p.tool ?? null; a.ch.setTool(a.tool); }
    // машина другого игрока: плавно ведём её к позе в update (followCar), здесь только помечаем «занята»
    if (p.car) { const car = this.g.transport.cars[p.car[0]]; if (car && car !== this.g.transport.driving) car.remoteT = performance.now() + 1500; }
  }

  // ───────── каждый кадр ─────────
  private flushMoney() {
    const g = this.g;
    if (this.host || g.money === this.mBase) return;
    const d = g.money - this.mBase; this.mBase = g.money;
    this.pending.push({ s: ++this.seq, d }); this.op({ t: 'money', s: this.seq, d });
  }
  /** Что и как часто отправлять. Реальное время, а не кадры: пауза кадров не сбивает частоту. */
  private initSchedule() {
    const g = this.g, S = this.sched;
    S.every(0.1, () => {
      const tr = g.transport, car = tr.driving;
      const p: Pose = { x: +g.pos.x.toFixed(2), y: +g.pos.y.toFixed(2), z: +g.pos.z.toFixed(2), f: +g.facing.toFixed(2), sp: +Math.hypot(g.vel.x, g.vel.z).toFixed(2), tool: this.tool };
      if (!g.grounded && !g.swim) p.air = 1;
      if (g.swim) p.sw = 1;
      if (car) { p.sit = 1; p.car = [tr.cars.indexOf(car), +car.x.toFixed(2), +car.z.toFixed(2), +car.yaw.toFixed(3), +car.y.toFixed(2)]; }
      this.s.send({ t: 'pos', p });
    });
    // свои существа — остальным игрокам (5 раз в секунду)
    S.every(0.2, () => { const l = g.creatures.snapshot(); if (l.length || this.hadCre) { this.op({ t: 'cre', l }); this.hadCre = l.length > 0; } });
    // окно машины открыто — эта постройка «наша», шлём её состояние
    S.every(0.35, () => { const b = g.panel.b as Bld | null; if (b && !b.town && !this.host) this.sendRow(b); });
    const host = () => this.host;
    S.every(1, () => {
      this.nS++;
      this.s.send({ t: 'sync', k: 's', d: {
        money: g.money, ack: this.ack, research: [...g.research], science: g.science, sat: g.factory.sat, time: g.time, day: g.day,
        quest: g.questI, flags: g.flags, contracts: g.contracts, wx: g.weather.save(), chal: g.chal, stats: this.nS % 3 === 0 ? g.stats : undefined, m5: this.nS % 10 === 0 ? g.market.save() : undefined,
        found: [...g.found], dep: this.nS % 5 === 0 ? g.deposits.save() : undefined, // пакет «Мир»
      } });
    }, { on: host });
    S.every(2, () => this.s.send({ t: 'sync', k: 'f', d: g.factory.serialize() }), { on: host });
    S.every(3, () => this.s.send({ t: 'sync', k: 't', d: g.transport.save() }), { on: host });
    S.every(10, () => this.sendMe(), { on: () => !this.host });
  }
  private lastT = performance.now();
  update(dt: number) {
    const g = this.g, now = performance.now(), rt = Math.min(5, (now - this.lastT) / 1000); this.lastT = now;
    // деньги: всё, что игрок потратил или заработал сам, отправляем хосту
    this.flushMoney();
    this.playT += rt;
    this.sched.update(rt);
    if (this.host) { this.tSave -= rt; if (this.tSave <= 0) this.saveNow(); }
    // другие игроки
    const cam = g.camera as THREE.PerspectiveCamera, W = g.renderer.domElement.clientWidth, H = g.renderer.domElement.clientHeight;
    for (const a of this.avatars.values()) {
      const p = a.to; if (!p) continue;
      const k = Math.min(1, dt * 10);
      _v.set(p.x, p.y, p.z);
      if (a.cur.distanceTo(_v) > 12) a.cur.copy(_v); else a.cur.lerp(_v, k);
      a.f += angleDelta(a.f, p.f) * k;
      if (p.car) this.followCar(p.car, dt);
      a.ch.sit = !!p.sit;
      a.ch.root.position.copy(a.cur); a.ch.root.rotation.set(0, a.f, 0);
      a.ch.update(dt, p.sp, !!p.air, !!p.sw, 0);
      _v.copy(a.cur); _v.y += 2.35; _v.project(cam);
      const d = cam.position.distanceTo(a.cur), vis = _v.z < 1 && d < 140;
      a.tag.style.display = vis ? '' : 'none';
      if (vis) a.tag.style.transform = `translate(${((_v.x + 1) / 2) * W}px, ${((1 - _v.y) / 2) * H}px) translate(-50%, -100%) scale(${Math.max(0.6, Math.min(1, 30 / d))})`;
    }
  }
  /** Машина, которой правит другой игрок: плавно к его позе (раньше модель машины стояла на месте), у дирижабля — и по высоте. */
  private followCar(pc: NonNullable<Pose['car']>, dt: number) {
    const tr = this.g.transport, car = tr.cars[pc[0]];
    if (!car || car === tr.driving) return;
    const k = Math.min(1, dt * 8), x0 = car.x, z0 = car.z;
    if (Math.hypot(car.x - pc[1], car.z - pc[2]) > 12) { car.x = pc[1]; car.z = pc[2]; } else { car.x += (pc[1] - car.x) * k; car.z += (pc[2] - car.z) * k; }
    car.yaw += angleDelta(car.yaw, pc[3]) * k;
    if (pc[4] !== undefined && VEHICLES[car.type]?.fly) car.y += (pc[4] - car.y) * k;
    if (dt > 0) car.speed = ((car.x - x0) * Math.sin(car.yaw) + (car.z - z0) * Math.cos(car.yaw)) / dt;
    car.on = true; car.remoteT = performance.now() + 1500;
    tr.placeCar(car, dt);
  }
  private personal() { const g = this.g; return { player: { x: g.pos.x, y: g.pos.y, z: g.pos.z, yaw: g.yaw }, inv: g.inv.slots.map((s: any) => (s ? { ...s } : null)), hp: g.hp, hunger: g.hunger }; }
  private sendMe() { this.s.send({ t: 'me', d: this.personal() }); }
  private saveNow() {
    this.tSave = 20;
    this.s.send({ t: 'save', state: this.g.snapshot(), mine: this.personal(), dt: Math.round(this.playT) }); this.playT = 0;
  }
  /** Сохранение по запросу игры (пауза, выход, закрытие вкладки). */
  save() { if (this.host) this.saveNow(); else this.sendMe(); }
  dispose() {
    for (const f of this.off) f();
    for (const id of [...this.avatars.keys()]) this.dropAvatar(id);
    this.chatBox.remove(); this.list.remove();
    this.s.onClose = () => {};
    this.s.close();
  }
}
