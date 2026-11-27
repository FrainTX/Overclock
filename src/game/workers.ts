// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Рабочие-NPC: лесорубы и шахтёры добывают вокруг барака, операторы ускоряют машины.
import * as THREE from 'three';
import { Character, type Look } from '../render/character';
import { NODES } from '../data/nodes';
import type { ChunkManager, WorldNode } from '../world/chunks';
import type { Factory, Bld } from './factory';
import { audio } from '../audio/audio';
import { maxHp } from '../data/buildings';
import { Nav, type P } from './pathfind';

export type Role = 'lumber' | 'miner' | 'operator' | 'repair' | 'carrier';
export const ROLES: Record<Role, { name: string; desc: string; wage: number; hire: number }> = {
  lumber: { name: 'Лесоруб', desc: 'Рубит деревья и кусты вокруг барака и приносит древесину.', wage: 4, hire: 60 },
  miner: { name: 'Шахтёр', desc: 'Разбивает валуны и выходы руды: камень, уголь, руды.', wage: 5, hire: 80 },
  operator: { name: 'Оператор', desc: 'Стоит у ближайшей машины (до 12 клеток) и ускоряет её на 25%.', wage: 6, hire: 100 },
  carrier: { name: 'Грузчик', desc: 'Забирает готовое у машин и со склада барака (24 клетки) и несёт туда, где это сырьё ждут; лишнее — в ящики. До 20 штук за ходку.', wage: 5, hire: 90 },
  repair: { name: 'Ремонтник', desc: 'Тушит пожары и чинит постройки вокруг барака (24 клетки), беря запчасти из барака — подавайте их конвейером или вручную.', wage: 7, hire: 140 },
};
export const HUT_CAP = 4, HUT_STORE = 300, WORK_RADIUS = 24;

const SUITS = [0x8a5a2a, 0x5a6a3a, 0x6a4a3a, 0x4a5a6a, 0x7a3a2a, 0x5a5a5a];
interface Worker {
  hut: Bld; role: Role; i: number; ch: Character; pos: THREE.Vector3; facing: number;
  state: 'idle' | 'go' | 'work' | 'back'; node: WorldNode | null; mach: Bld | null; carry: Record<string, number>;
  /** грузчик: куда несёт и что */
  dst: Bld | null; item: string | null;
  t: number; hitT: number;
  /** путь в обход, ключ цели, когда пересчитать, сколько стоит упёршись; недоступные цели; «цель недостижима» */
  path?: P[]; goal?: string; repath?: number; clr?: boolean; clrT?: number; stuckT?: number; avoid: Map<object, number>; lost?: boolean;
}

export class Workers {
  private list: Worker[] = [];
  private wageT = 0;
  unpaid = false;
  constructor(private scene: THREE.Scene, private mat: THREE.Material, private chunks: ChunkManager, private factory: Factory) {}

  /** Синхронизировать рабочих с бараками (после найма/увольнения/загрузки). */
  sync() {
    const want = new Map<string, { hut: Bld; role: Role; i: number }>();
    for (const b of this.factory.list) if (b.def.kind === 'hut') b.workers.forEach((r, i) => want.set(b.uid + ':' + i + ':' + r, { hut: b, role: r as Role, i }));
    this.list = this.list.filter((w) => {
      const k = w.hut.uid + ':' + w.i + ':' + w.role;
      if (want.has(k) && this.factory.list.includes(w.hut)) { want.delete(k); return true; }
      this.scene.remove(w.ch.root); w.ch.dispose();
      if (w.mach) w.mach.boost = 1;
      return false;
    });
    for (const { hut, role, i } of want.values()) {
      const look: Look = { skin: [0xf2c9a0, 0xc98e66, 0x9a6a46][(hut.uid + i) % 3], hair: [0x2a1a12, 0x8a5a2a, 0x4a3222][i % 3], suit: SUITS[(hut.uid * 3 + i) % SUITS.length], accent: role === 'operator' ? 0x2e86c1 : role === 'miner' ? 0xe67e22 : 0x27ae60, helmet: role !== 'lumber', goggles: role === 'operator', backpack: role === 'carrier' };
      const ch = new Character(this.mat, look);
      ch.setTool(role === 'lumber' ? 'axe' : role === 'miner' ? 'pick' : role === 'repair' ? 'wrench' : null);
      const pos = new THREE.Vector3(hut.cx + (i - 1.5) * 0.7, hut.y, hut.cz + hut.d / 2 + 0.8);
      ch.root.position.copy(pos);
      this.scene.add(ch.root);
      this.list.push({ hut, role, i, ch, pos, facing: 0, state: 'idle', node: null, mach: null, dst: null, item: null, carry: {}, avoid: new Map(), t: Math.random() * 2, hitT: 0 });
    }
  }

  /** Зарплата в минуту для всех рабочих. */
  wagePerMin() { return this.list.reduce((s, w) => s + ROLES[w.role].wage, 0); }

  update(dt: number, player: THREE.Vector3, pay: (amount: number) => boolean) {
    // зарплата раз в 10 секунд
    this.wageT += dt;
    if (this.wageT >= 10) { this.wageT -= 10; const sumW = this.wagePerMin() / 6; this.unpaid = sumW > 0 && !pay(sumW); }
    for (const w of this.list) {
      w.hut.status = this.unpaid ? 'Бастуют — нет денег на зарплату' : 'Рабочие на смене';
      w.hut.working = !this.unpaid;
      const far = w.hut.cx - player.x > 140 || player.x - w.hut.cx > 140 || Math.abs(w.hut.cz - player.z) > 140;
      w.ch.root.visible = !far;
      if (this.unpaid) { this.animate(w, dt, 0, false); if (w.mach) { w.mach.boost = 1; w.mach = null; } continue; }
      if (far) { this.abstract(w, dt); continue; }
      this.step(w, dt);
    }
  }

  /** Вдали от игрока чанки не загружены — считаем выработку условно. */
  private abstract(w: Worker, dt: number) {
    if (w.role === 'operator' || w.role === 'repair') return;
    w.t += dt;
    if (w.t > 9) { w.t = 0; this.deposit(w.hut, w.role === 'lumber' ? { wood: 4 } : { stone: 2, coal: 1 }); }
  }

  private deposit(hut: Bld, items: Record<string, number>) {
    for (const k in items) {
      const room = HUT_STORE - Object.values(hut.inBuf).reduce((a, b) => a + b, 0);
      const n = Math.min(room, items[k]);
      if (n > 0) hut.inBuf[k] = (hut.inBuf[k] ?? 0) + n;
    }
  }

  private findNode(w: Worker): WorldNode | null {
    let best: WorldNode | null = null, bd = WORK_RADIUS * 2;
    const taken = new Set(this.list.map((o) => o.node));
    const ok = (n: WorldNode) => { const t = NODES[n.type].tool; return w.role === 'lumber' ? t === 'axe' || n.type === 'bush' : t === 'pick'; };
    this.chunks.forNear(w.hut.cx, w.hut.cz, (c) => {
      for (const n of c.nodes) {
        if (!n.alive || NODES[n.type].hp <= 0 || taken.has(n) || !ok(n) || this.avoided(w, n)) continue;
        if (Math.hypot(n.x - w.hut.cx, n.z - w.hut.cz) > WORK_RADIUS) continue;
        const d = Math.hypot(n.x - w.pos.x, n.z - w.pos.z); // ближайшее к рабочему, а не к бараку
        if (d < bd) { bd = d; best = n; }
      }
    });
    return best;
  }
  private findMachine(w: Worker): Bld | null {
    let best: Bld | null = null, bd = 12;
    const taken = new Set(this.list.map((o) => o.mach));
    for (const b of this.factory.list) {
      if (!(b.def.kind === 'machine' || b.def.kind === 'drill' || b.def.kind === 'lab') || taken.has(b) || b.lvl !== w.hut.lvl || this.avoided(w, b)) continue;
      // работающая машина важнее простаивающей: оператор ускоряет только работу
      const d = Math.hypot(b.cx - w.hut.cx, b.cz - w.hut.cz) + (b.working || b.recipe ? 0 : 6);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** Идти к точке. true — пришли. */
  /** Идти к точке в обход построек, деревьев и воды. true — пришли. Нет пути — цель запоминается как недоступная. */
  private walk(w: Worker, x: number, z: number, dt: number, stop = 1.1, target?: Bld | WorldNode | null): boolean {
    const d = Math.hypot(x - w.pos.x, z - w.pos.z);
    if (d <= stop + 0.02) { w.path = undefined; w.stuckT = 0; this.animate(w, dt, 0, false); return true; }
    const tb = target && 'def' in target ? target : null;
    let tx = x, tz = z;
    if (w.hut.lvl === 0) {
      const key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
      w.repath = (w.repath ?? 0) - dt;
      // прямая видимость — 5 раз в секунду, не каждый кадр
      w.clrT = (w.clrT ?? 0) - dt;
      if (w.clrT <= 0 || w.goal !== key) { w.clrT = 0.2 + Math.random() * 0.1; w.clr = this.nav.clear(w.pos, { x, z }, 0.25, tb); }
      if (w.clr) w.path = undefined;
      else {
        if ((!w.path || w.goal !== key || w.repath <= 0) && this.nav.canRoute()) {
          w.goal = key; w.repath = 3;
          w.path = this.nav.route(w.pos, { x, z }, stop, tb) ?? undefined;
          if (!w.path) { if (target) w.avoid.set(target, performance.now() + 20000); w.lost = true; this.animate(w, dt, 0, false); return false; }
        }
        else if (w.goal !== key) w.path = undefined; // новая цель, а поиск пути в этом кадре занят — подождать
        if (!w.path) { this.animate(w, dt, 0, false); return false; }
        const wp = w.path[0];
        if (wp) { tx = wp.x; tz = wp.z; if (Math.hypot(tx - w.pos.x, tz - w.pos.z) < 0.3) w.path.shift(); }
      }
    }
    const dx = tx - w.pos.x, dz = tz - w.pos.z, dd = Math.hypot(dx, dz) || 1;
    const sp = Math.min(Math.max(0, (tx === x && tz === z ? dd - stop : dd)), 3.4 * dt);
    const nx = w.pos.x + (dx / dd) * sp, nz = w.pos.z + (dz / dd) * sp;
    const wall = w.hut.lvl === 0 ? this.nav.wall(nx, nz) : null;
    if (wall && wall !== tb && wall !== w.hut) { // упёрся — пересчитать путь; долго не может пройти — сдаться
      w.path = undefined; w.repath = 0; w.stuckT = (w.stuckT ?? 0) + dt;
      if (w.stuckT > 4) { if (target) w.avoid.set(target, performance.now() + 20000); w.lost = true; w.stuckT = 0; }
      this.animate(w, dt, 0, false); return false;
    }
    w.stuckT = 0;
    w.pos.x = nx; w.pos.z = nz;
    w.pos.y = Math.max(this.chunks.heightAt(w.pos.x, w.pos.z), this.factory.floorAt(w.pos.x, w.pos.z, w.pos.y + 0.6), -1.25);
    w.facing = Math.atan2(dx, dz);
    this.animate(w, dt, 3.4, false);
    return false;
  }
  private _nav: Nav | null = null;
  private get nav() { return (this._nav ??= new Nav(this.chunks, this.factory)); }
  /** Цель временно недоступна (не дойти) — пропускаем её при выборе работы. */
  private avoided(w: Worker, t: object | null) { const u = t && w.avoid.get(t); if (!u) return false; if (u < performance.now()) { w.avoid.delete(t!); return false; } return true; }
  private animate(w: Worker, dt: number, speed: number, _work: boolean) {
    w.ch.root.position.copy(w.pos);
    w.ch.root.rotation.y = w.facing;
    w.ch.update(dt, speed, false, false);
  }

  private step(w: Worker, dt: number) {
    const door = { x: w.hut.cx + Math.sin(w.hut.rot * Math.PI / 2) * (w.hut.d / 2 + 0.8), z: w.hut.cz + Math.cos(w.hut.rot * Math.PI / 2) * (w.hut.d / 2 + 0.8) };
    if (w.lost) { // до цели не дойти — бросить её и выбрать другую (она запомнена как недоступная)
      w.lost = false; if (w.mach && w.role === 'operator') w.mach.boost = 1;
      w.node = null; w.mach = null; w.dst = null; w.path = undefined;
      if (w.role !== 'carrier' || !Object.keys(w.carry).length) w.item = null;
      w.state = Object.keys(w.carry).length && w.role !== 'carrier' ? 'back' : 'idle'; w.t = 0.5;
    }
    if (w.role === 'repair') { this.repairStep(w, dt, door); return; }
    if (w.role === 'carrier') { this.carryStep(w, dt, door); return; }
    if (w.role === 'operator') {
      if (!w.mach || !this.factory.list.includes(w.mach)) { if (w.mach) w.mach.boost = 1; w.mach = this.findMachine(w); }
      if (!w.mach) { this.walk(w, door.x + (w.i - 1.5), door.z, dt); return; }
      const m = w.mach, th = m.rot * Math.PI / 2;
      const sx = m.cx - Math.cos(th) * (m.w / 2 + 0.5), sz = m.cz + Math.sin(th) * (m.w / 2 + 0.5);
      if (this.walk(w, sx, sz, dt, 0.3, m)) { m.boost = 1.25; w.facing = Math.atan2(m.cx - w.pos.x, m.cz - w.pos.z); if (m.working && Math.random() < dt * 0.6) w.ch.hit(); }
      else m.boost = 1;
      return;
    }
    switch (w.state) {
      case 'idle':
        w.t -= dt;
        this.animate(w, dt, 0, false);
        if (w.t <= 0) { w.node = this.findNode(w); w.state = w.node ? 'go' : 'idle'; w.t = 3; }
        break;
      case 'go': {
        const n = w.node;
        if (!n || !n.alive) { w.state = 'idle'; w.node = null; break; }
        if (this.walk(w, n.x, n.z, dt, Math.max(0.8, NODES[n.type].radius * n.scale + 0.6), n)) { w.state = 'work'; w.hitT = 0.4; }
        break;
      }
      case 'work': {
        const n = w.node;
        if (!n || !n.alive) { w.state = Object.keys(w.carry).length ? 'back' : 'idle'; break; }
        w.facing = Math.atan2(n.x - w.pos.x, n.z - w.pos.z);
        this.animate(w, dt, 0, true);
        w.hitT -= dt;
        if (w.hitT <= 0) {
          w.hitT = 0.9; w.ch.hit();
          n.hp -= 2.5;
          if (Math.hypot(n.x - this.lastPlayer.x, n.z - this.lastPlayer.z) < 20) { if (NODES[n.type].tool === 'pick') audio.play('mine', 0.4, n); else audio.play('chop', 0.4, n); }
          if (n.hp <= 0) {
            this.chunks.removeNode(n);
            for (const [id, a, b] of NODES[n.type].drops) { const k = a + Math.floor(Math.random() * (b - a + 1)); if (k > 0) w.carry[id] = (w.carry[id] ?? 0) + k; }
            // не бегать в барак после каждого куста: пока руки не заняты — следующий объект рядом
            const load = Object.values(w.carry).reduce((a, b) => a + b, 0);
            w.node = load < 12 ? this.findNode(w) : null; w.state = w.node ? 'go' : 'back';
          }
        }
        break;
      }
      case 'back':
        if (this.walk(w, door.x, door.z, dt)) { this.deposit(w.hut, w.carry); w.carry = {}; w.state = 'idle'; w.t = 1; }
        break;
    }
  }

  /** Ремонтник: ищет горящие и повреждённые постройки вокруг барака. */
  private repairStep(w: Worker, dt: number, door: { x: number; z: number }) {
    const m = w.mach;
    const bad = (b: Bld) => b.fire > 0 || (maxHp(b.def) > 0 && b.hp < maxHp(b.def) * 0.75);
    if (!m || !this.factory.list.includes(m) || !bad(m) || w.t <= -20) {
      w.mach = null; w.t -= dt;
      if (w.t > 0) { this.walk(w, door.x + (w.i - 1.5), door.z, dt); return; }
      w.t = 1.5;
      let best: Bld | null = null, bd = WORK_RADIUS;
      const taken = new Set(this.list.filter((o) => o !== w).map((o) => o.mach));
      for (const b of this.factory.list) {
        if (!bad(b) || taken.has(b) || b.town || this.avoided(w, b)) continue;
        if (b.fire <= 0 && !(w.hut.inBuf.spare_parts > 0)) continue;
        const d = Math.hypot(b.cx - w.hut.cx, b.cz - w.hut.cz) - (b.fire > 0 ? 100 : 0); // пожары — в первую очередь
        if (d < bd) { bd = d; best = b; }
      }
      w.mach = best;
      if (!best) { this.walk(w, door.x + (w.i - 1.5), door.z, dt); return; }
    }
    const b = w.mach!;
    if (this.walk(w, b.cx, b.cz, dt, Math.max(b.w, b.d) / 2 + 0.6, b)) {
      w.facing = Math.atan2(b.cx - w.pos.x, b.cz - w.pos.z);
      w.hitT -= dt;
      if (w.hitT <= 0) {
        w.hitT = 1.1; w.ch.hit();
        if (b.fire > 0) { this.factory.extinguish(b); if (this.near(b)) audio.play('splash', 0.5, { x: b.cx, z: b.cz }); }
        else if ((w.hut.inBuf.spare_parts ?? 0) > 0) {
          w.hut.inBuf.spare_parts--; if (w.hut.inBuf.spare_parts <= 0) delete w.hut.inBuf.spare_parts;
          this.factory.repair(b, maxHp(b.def) * 0.25);
          if (this.near(b)) audio.play('repair', 0.5, { x: b.cx, z: b.cz });
        } else w.mach = null;
      }
    }
  }
  // ───────── грузчик ─────────
  private inRange(w: Worker, b: Bld) { return b.lvl === w.hut.lvl && !b.town && Math.hypot(b.cx - w.hut.cx, b.cz - w.hut.cz) <= WORK_RADIUS; }
  /** Куда отнести предмет: машина, которой он нужен как сырьё, иначе ящик. */
  private destFor(w: Worker, id: string, from: Bld | null): Bld | null {
    let best: Bld | null = null, bd = 1e9;
    const busy = new Set(this.list.filter((o) => o !== w && o.item === id).map((o) => o.dst));
    for (const b of this.factory.list) {
      if (b === from || !this.inRange(w, b) || this.avoided(w, b)) continue;
      const k = b.def.kind;
      if (k !== 'machine' && k !== 'lab' && k !== 'crate' && k !== 'mega' && k !== 'turret' && !b.def.coal && !(k === 'hut' && id === 'spare_parts')) continue;
      if (k === 'machine' || k === 'lab') { if (!b.recipe) continue; }
      const room = this.factory.machineRoom(b, id);
      if (room <= 0) continue;
      const d = Math.hypot(b.cx - (from?.cx ?? w.pos.x), b.cz - (from?.cz ?? w.pos.z)) + (k === 'crate' ? 60 : 0) + (busy.has(b) ? 25 : 0);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  /** Найти работу: источник (выход машины/бура или склад барака) и получатель. */
  private findHaul(w: Worker): boolean {
    let best: { src: Bld; dst: Bld; id: string; d: number } | null = null;
    const taken = new Set(this.list.filter((o) => o !== w).map((o) => o.mach));
    for (const b of this.factory.list) {
      if (!this.inRange(w, b) || taken.has(b) || this.avoided(w, b)) continue;
      const buf = b.def.kind === 'hut' ? b.inBuf : (b.def.kind === 'machine' || b.def.kind === 'drill' || b.def.kind === 'lab') ? b.outBuf : null;
      if (!buf) continue;
      for (const id in buf) {
        if ((buf[id] ?? 0) <= 0 || (b.def.kind === 'hut' && id === 'spare_parts')) continue;
        const dst = this.destFor(w, id, b);
        if (!dst || (dst.def.kind === 'crate' && b.def.kind === 'hut')) continue;   // склад барака в ящики не таскаем
        const d = Math.hypot(b.cx - w.pos.x, b.cz - w.pos.z) + Math.hypot(dst.cx - b.cx, dst.cz - b.cz) + (dst.def.kind === 'crate' ? 40 : 0);
        if (!best || d < best.d) best = { src: b, dst, id, d };
      }
    }
    if (!best) return false;
    w.mach = best.src; w.dst = best.dst; w.item = best.id; w.state = 'go';
    return true;
  }
  private carryStep(w: Worker, dt: number, door: { x: number; z: number }) {
    const gone = (b: Bld | null) => !b || !this.factory.list.includes(b);
    switch (w.state) {
      case 'idle': {
        w.t -= dt;
        if (Object.keys(w.carry).length) {             // остался груз — найти, куда деть
          const id = Object.keys(w.carry)[0];
          w.item = id; w.dst = this.destFor(w, id, null);
          if (w.dst) { w.state = 'back'; break; }
          this.walk(w, w.hut.cx, w.hut.cz, dt, this.edge(w.hut), w.hut) && (this.deposit(w.hut, w.carry), w.carry = {});
          break;
        }
        if (w.t > 0) { this.walk(w, door.x + (w.i - 1.5), door.z, dt); break; }
        w.t = 1.2;
        if (!this.findHaul(w)) this.walk(w, door.x + (w.i - 1.5), door.z, dt);
        break;
      }
      case 'go': {
        const s = w.mach;
        if (gone(s) || !w.item) { w.state = 'idle'; w.mach = null; break; }
        if (this.walk(w, s!.cx, s!.cz, dt, this.edge(s!), s!)) {
          const buf = s!.def.kind === 'hut' ? s!.inBuf : s!.outBuf;
          const room = w.dst && !gone(w.dst) ? this.factory.machineRoom(w.dst, w.item) : 20;
          const n = Math.min(20, buf[w.item] ?? 0, Math.max(1, room));
          if (n > 0) { buf[w.item] -= n; if (buf[w.item] <= 0) delete buf[w.item]; w.carry[w.item] = (w.carry[w.item] ?? 0) + n; w.ch.act(); }
          w.mach = null; w.state = n > 0 ? 'back' : 'idle'; w.t = 0.3;
        }
        break;
      }
      case 'back': {
        const d = w.dst;
        if (gone(d) || !w.item) { w.dst = null; w.state = 'idle'; break; }
        if (this.walk(w, d!.cx, d!.cz, dt, this.edge(d!), d!)) {
          const id = w.item!;
          let n = w.carry[id] ?? 0, k = 0;
          while (n-- > 0 && this.factory.insert(d!, id, d!.rot)) k++;
          if (k) { w.carry[id] -= k; if (w.carry[id] <= 0) delete w.carry[id]; w.ch.act(); if (this.near(d!)) audio.pickup(); }
          w.dst = null; w.item = null; w.state = 'idle'; w.t = 0.4;
        }
        break;
      }
      default: w.state = 'idle';
    }
  }
  /** Дистанция «у края» постройки (рабочие ходят напрямую, без обхода). */
  private edge(b: Bld) { return Math.max(b.w, b.d) / 2 + 0.35; }
  private near(b: Bld) { return Math.hypot(b.cx - this.lastPlayer.x, b.cz - this.lastPlayer.z) < 30; }
  private lastPlayer = new THREE.Vector3();
  setPlayer(p: THREE.Vector3) { this.lastPlayer.copy(p); }

  status(hut: Bld): string[] {
    return this.list.filter((w) => w.hut === hut).sort((a, b) => a.i - b.i).map((w) =>
      this.unpaid ? 'Бастует: нет денег на зарплату' :
      w.role === 'operator' ? (w.mach ? `Ускоряет: ${w.mach.def.name}` : 'Нет машин рядом') :
      w.role === 'carrier' ? (w.state === 'go' && w.mach ? `Идёт за грузом: ${w.mach.def.name}` : w.state === 'back' && w.dst ? `Несёт ${Object.values(w.carry).map((v) => v + ' шт.').join(', ')} → ${w.dst.def.name}` : 'Ждёт груз') :
      w.role === 'repair' ? (w.mach ? `${w.mach.fire > 0 ? 'Тушит' : 'Чинит'}: ${w.mach.def.name}` : (w.hut.inBuf.spare_parts ?? 0) > 0 ? 'Всё исправно — ждёт' : 'Нет запчастей в бараке') :
      w.state === 'idle' ? (w.node ? 'Отдыхает' : 'Ищет работу…') : w.state === 'go' ? `Идёт к: ${w.node ? NODES[w.node.type].name.toLowerCase() : '…'}` : w.state === 'work' ? 'Работает' : 'Несёт добычу в барак');
  }

  dispose() { for (const w of this.list) { this.scene.remove(w.ch.root); w.ch.dispose(); if (w.mach) w.mach.boost = 1; } this.list = []; }
}
