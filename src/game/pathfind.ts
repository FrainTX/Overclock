// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Поиск пути по клеткам мира (A*, 8 направлений, без срезания углов) и проверка прямой видимости.
// Общий для существ и рабочих: обходят постройки, деревья и камни, воду и крутые обрывы.
import { WATER_LEVEL } from '../world/gen';
import { NODES } from '../data/nodes';
import type { ChunkManager } from '../world/chunks';
import type { Factory, Bld } from './factory';

export interface P { x: number; z: number }

/** Низкие постройки, через которые можно перешагнуть (и видеть поверх). */
const LOW = new Set(['belt', 'splitter', 'sorter', 'link', 'level', 'floor', 'pipe', 'fpipe', 'rail', 'lamp', 'pole']);

/** Общий бюджет поиска пути на кадр (существа + рабочие), в раскрытых клетках: остальные подождут следующего кадра. */
let budT = 0, budN = 0;
const BUDGET = 2500;

export class Nav {
  /** Можно ли сейчас начать поиск пути (за кадр на всех — не больше BUDGET раскрытых клеток). */
  canRoute(): boolean { const t = performance.now(); if (t - budT > 12) { budT = t; budN = 0; } return budN < BUDGET; }
  constructor(private chunks: ChunkManager, private factory: Factory) {}

  /** Постройка, загораживающая клетку (или null). Проходы внутри цехов — свободны. */
  wall(x: number, z: number): Bld | null {
    const cx = Math.floor(x), cz = Math.floor(z);
    const b = this.factory.at(cx, cz, 0);
    if (!b || b.hp <= 0 || LOW.has(b.def.kind)) return null;
    if (b.def.walk && this.factory.walkable(b, cx, cz)) return null;
    return b;
  }
  /** Ствол дерева, валун, кактус в точке (с запасом r на тело). */
  solid(x: number, z: number, r = 0): boolean {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const n = this.chunks.nodeAt(x + dx, z + dz);
      if (!n) continue;
      const nr = NODES[n.type].radius * n.scale;
      if (nr > 0 && Math.hypot(n.x - x, n.z - z) < nr + r) return true;
    }
    return false;
  }
  free(x: number, z: number, ignore?: Bld | null): boolean {
    const h = this.chunks.heightAt(x + 0.5, z + 0.5);
    if (h < WATER_LEVEL - 0.1) return false;
    const w = this.wall(x, z);
    if (w && w !== ignore) return false;
    const n = this.chunks.nodeAt(x + 0.5, z + 0.5);
    if (n && NODES[n.type].radius > 0) return false;
    return true;
  }
  /** Перешагнуть с клетки на соседнюю (не круче ~1.3 м). */
  private step(ax: number, az: number, bx: number, bz: number): boolean {
    return Math.abs(this.chunks.heightAt(bx + 0.5, bz + 0.5) - this.chunks.heightAt(ax + 0.5, az + 0.5)) < 1.3;
  }

  /** Видно ли точку b из точки a (на уровне глаз): мешают стены/машины и рельеф. */
  sight(a: P & { y: number }, b: P & { y: number }, eye = 0.9): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    const n = Math.ceil(d / 0.4);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = a.x + dx * t, z = a.z + dz * t, y = a.y + (b.y - a.y) * t + eye;
      const w = this.wall(x, z);
      if (w && w.y + Math.max(1, w.def.height) > y) return false;
      if (this.chunks.heightAt(x, z) > y) return false;
      // деревья (крона) и валуны тоже заслоняют
      const nd = this.chunks.nodeAt(x, z);
      if (nd && NODES[nd.type].radius > 0 && Math.hypot(nd.x - x, nd.z - z) < NODES[nd.type].radius * nd.scale * 2.2 && y < nd.y + NODES[nd.type].height * nd.scale) return false;
    }
    return true;
  }
  /** Свободна ли прямая между точками для тела радиуса r (для «срезания» пути). */
  clear(a: P, b: P, r = 0.3, ignore?: Bld | null): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    const n = Math.ceil(d / 0.35);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = a.x + dx * t, z = a.z + dz * t;
      for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (!this.free(Math.floor(x + ox), Math.floor(z + oz), ignore)) return false;
    }
    return true;
  }

  /**
   * Путь от a к b: список точек (центры клеток, сглаженный). stop — достаточно подойти на это расстояние
   * (для целей-построек). null — пути нет (или слишком далеко).
   * Быстрый A*: очередь-куча, состояние клеток кэшируется на время поиска (раньше каждая клетка
   * проверялась заново до 16 раз, а недостижимая цель стоила ~30 мс — у базы за стеной это и роняло FPS).
   */
  route(a: P, b: P, stop = 0.5, target?: Bld | null, maxNodes = 1500): P[] | null {
    const sx = Math.floor(a.x), sz = Math.floor(a.z), gx = Math.floor(b.x), gz = Math.floor(b.z);
    if (Math.hypot(gx - sx, gz - sz) > 90) return null;
    this.searches++;
    // окно поиска: клетки в пределах ±W от середины пути — индексы в типизированных массивах вместо Map
    const W = 128, ox = ((sx + gx) >> 1) - W, oz = ((sz + gz) >> 1) - W, S = W * 2;
    const idx = (x: number, z: number) => (x - ox) + (z - oz) * S;
    const inWin = (x: number, z: number) => x >= ox && z >= oz && x < ox + S && z < oz + S;
    const st = this.st, hg = this.hg, gs = this.gs, from = this.from;
    const mark = ++this.gen; if (mark > 2e9) { this.gen = 1; this.stamp.fill(0); }
    const stamp = this.stamp;
    // st: 1 — свободно, 2 — занято, 3 — уже раскрыта; hg — высота клетки
    const cell = (x: number, z: number): boolean => {
      const i = idx(x, z);
      if (stamp[i] !== mark) { stamp[i] = mark; gs[i] = Infinity; from[i] = -1; const h = this.chunks.heightAt(x + 0.5, z + 0.5); hg[i] = h; st[i] = h >= WATER_LEVEL - 0.1 && this.freeNoWater(x, z) ? 1 : 2; }
      return st[i] !== 2;
    };
    const near = (x: number, z: number) => target ? this.touches(target, x, z) || Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z) <= stop : Math.hypot(x + 0.5 - b.x, z + 0.5 - b.z) <= Math.max(stop, 0.75);
    // куча по f: хранит индексы клеток
    const heap = this.heap, hf = this.hf; let hn = 0;
    const push = (i: number, f: number) => { let k = hn++; while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; heap[k] = heap[p]; hf[k] = hf[p]; k = p; } heap[k] = i; hf[k] = f; };
    const pop = (): number => {
      const top = heap[0], li = heap[--hn], lf = hf[hn]; let k = 0;
      for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; heap[k] = heap[c]; hf[k] = hf[c]; k = c; }
      heap[k] = li; hf[k] = lf; return top;
    };
    cell(sx, sz); const s0 = idx(sx, sz); gs[s0] = 0; push(s0, 0);
    let found = -1, n = 0;
    while (hn && n < maxNodes) {
      if (hn >= this.heap.length - 8) break;
      const i = pop(), x = (i % S) + ox, z = Math.floor(i / S) + oz, g = gs[i];
      if (st[i] === 3) continue; // уже раскрыта
      st[i] = 3; n++;
      if (near(x, z)) { found = i; break; }
      const h0 = hg[i];
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const nx = x + dx, nz = z + dz;
        if (!inWin(nx, nz) || !cell(nx, nz)) continue;
        const j = idx(nx, nz);
        if (st[j] === 3) continue;
        if (Math.abs(hg[j] - h0) >= 1.3) continue;
        if (dx && dz && (!inWin(x + dx, z) || !inWin(x, z + dz) || !cell(x + dx, z) || !cell(x, z + dz))) continue; // углы не срезаем
        const ng = g + (dx && dz ? 1.414 : 1);
        if (ng >= gs[j]) continue;
        gs[j] = ng; from[j] = i;
        push(j, ng + Math.hypot(gx - nx, gz - nz));
      }
    }
    budN += n + 50;
    if (found < 0) return null;
    const cells: P[] = [];
    for (let k = found; k >= 0 && k !== s0; k = from[k]) cells.push({ x: (k % S) + ox + 0.5, z: Math.floor(k / S) + oz + 0.5 });
    cells.reverse();
    // сглаживание: выкидываем точки, до которых видно напрямую (не больше 12 проверок на точку)
    const out: P[] = []; let cur: P = a, i = 0;
    while (i < cells.length) {
      let j = Math.min(cells.length - 1, i + 12);
      while (j > i && !this.clear(cur, cells[j], 0.25)) j--;
      out.push(cells[j]); cur = cells[j]; i = j + 1;
    }
    return out;
  }
  /** Сколько поисков пути начато (для бюджета на кадр). */
  searches = 0;
  private freeNoWater(x: number, z: number): boolean {
    if (this.wall(x, z)) return false;
    const n = this.chunks.nodeAt(x + 0.5, z + 0.5);
    return !(n && NODES[n.type].radius > 0);
  }
  private readonly stamp = new Uint32Array(256 * 256);
  private readonly st = new Uint8Array(256 * 256);
  private readonly hg = new Float32Array(256 * 256);
  private readonly gs = new Float32Array(256 * 256);
  private readonly from = new Int32Array(256 * 256);
  private readonly heap = new Int32Array(256 * 256);
  private readonly hf = new Float32Array(256 * 256);
  private gen = 0;
  /**
   * Огорожено ли место стенами/постройками: заливка по проходимым клеткам (без учёта деревьев) — если не удаётся
   * уйти дальше R клеток от точки, место считается закрытой территорией игрока.
   */
  enclosed(x: number, z: number, R = 48, maxCells = 6000): boolean {
    // результат для участка 4×4 помним 8 с (или пока число построек не изменится): заливка стоит ~5 мс
    const ck = Math.floor(x / 4) * 100003 + Math.floor(z / 4), now = performance.now(), hit = this.encCache.get(ck);
    if (hit && hit.n === this.factory.list.length && now - hit.t < 8000) return hit.v;
    if (this.encCache.size > 500) this.encCache.clear();
    const v = this.enclosed0(x, z, R, maxCells);
    this.encCache.set(ck, { v, t: now, n: this.factory.list.length });
    return v;
  }
  private encCache = new Map<number, { v: boolean; t: number; n: number }>();
  private enclosed0(x: number, z: number, R: number, maxCells: number): boolean {
    const sx = Math.floor(x), sz = Math.floor(z);
    // рядом нет ни одной постройки — точно не огорожено (дёшево)
    let any = false;
    for (const b of this.factory.list) if (!b.town && b.lvl === 0 && Math.abs(b.cx - x) < R && Math.abs(b.cz - z) < R && !LOW.has(b.def.kind)) { any = true; break; }
    if (!any) return false;
    const pass = (cx: number, cz: number) => this.chunks.heightAt(cx + 0.5, cz + 0.5) >= WATER_LEVEL - 0.1 && !this.wall(cx, cz);
    if (!pass(sx, sz)) return true;
    const seen = new Set<number>([sx * 100003 + sz]), q: [number, number][] = [[sx, sz]];
    for (let i = 0; i < q.length; i++) {
      if (q.length > maxCells) return false;
      const [cx, cz] = q[i];
      if (Math.abs(cx - sx) > R || Math.abs(cz - sz) > R) return false; // выбрались наружу
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, nz = cz + dz, k = nx * 100003 + nz;
        if (seen.has(k) || !pass(nx, nz) || !this.step(cx, cz, nx, nz)) continue;
        seen.add(k); q.push([nx, nz]);
      }
    }
    return true;
  }
  /** Клетка вплотную к постройке (рядом с её краем). */
  touches(b: Bld, x: number, z: number): boolean {
    return x >= b.x - 1 && x <= b.x + b.w && z >= b.z - 1 && z <= b.z + b.d;
  }
}
