// N1ks Engine · подгрузка мира по чанкам. Игра говорит, КАК построить и освободить чанк; движок решает,
// КОГДА: очередь от ближних к дальним по кругу радиуса, бюджет времени на кадр (по скользящему среднему
// цены постройки — следующий чанк начинается, только если успеет уложиться), выгрузка ушедших за радиус + запас.

export interface StreamHooks<C> {
  /** Построить чанк (cx, cz — номер чанка). */
  build(cx: number, cz: number): C;
  /** Освободить чанк (геометрии, объекты сцены). */
  dispose(c: C, cx: number, cz: number): void;
}

export interface StreamOptions {
  /** Радиус в чанках. */
  radius?: number;
  /** Запас при выгрузке: чанк выгружается, когда он дальше radius + margin. По умолчанию 1. */
  margin?: number;
  /** Начальная оценка цены постройки одного чанка, мс. По умолчанию 4. */
  estimateMs?: number;
  /** Часы (для тестов). */
  now?: () => number;
}

export class ChunkStreamer<C> {
  readonly chunks = new Map<string, C>();
  radius: number;
  margin: number;
  private queue: [number, number][] = [];
  private last = { x: 1e9, z: 1e9 };
  private ema: number;
  private now: () => number;

  constructor(readonly size: number, private hooks: StreamHooks<C>, o: StreamOptions = {}) {
    this.radius = o.radius ?? 6;
    this.margin = o.margin ?? 1;
    this.ema = o.estimateMs ?? 4;
    this.now = o.now ?? (() => performance.now());
  }

  static key(cx: number, cz: number) { return cx + ',' + cz; }
  /** Сколько чанков ждёт постройки. */
  get pending() { return this.queue.length; }
  /** Средняя цена постройки одного чанка, мс. */
  get buildMs() { return this.ema; }
  get(cx: number, cz: number) { return this.chunks.get(ChunkStreamer.key(cx, cz)); }
  /** Чанк под точкой мира. */
  at(x: number, z: number) { return this.get(Math.floor(x / this.size), Math.floor(z / this.size)); }

  /** Каждый кадр: позиция игрока и бюджет кадра в мс. Возвращает, сколько чанков построено. */
  update(px: number, pz: number, budgetMs = 5) {
    const ccx = Math.floor(px / this.size), ccz = Math.floor(pz / this.size);
    if (ccx !== this.last.x || ccz !== this.last.z) { this.last = { x: ccx, z: ccz }; this.requeue(ccx, ccz); }
    const t0 = this.now(); let built = 0;
    while (this.queue.length) {
      if (built > 0 && this.now() - t0 + this.ema > budgetMs) break;
      const [cx, cz] = this.queue.shift()!;
      if (this.chunks.has(ChunkStreamer.key(cx, cz))) continue;
      const a = this.now(); this.buildOne(cx, cz); built++;
      this.ema = this.ema * 0.8 + (this.now() - a) * 0.2;
    }
    return built;
  }

  /** Синхронно построить чанки вокруг точки (старт мира, телепорт). */
  buildAround(px: number, pz: number, r: number) {
    const ccx = Math.floor(px / this.size), ccz = Math.floor(pz / this.size);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++)
      if (!this.chunks.has(ChunkStreamer.key(ccx + dx, ccz + dz))) this.buildOne(ccx + dx, ccz + dz);
  }

  setRadius(r: number) { this.radius = r; this.last = { x: 1e9, z: 1e9 }; }

  /** Пересобрать один чанк на месте (правка рельефа). */
  rebuild(cx: number, cz: number) {
    const k = ChunkStreamer.key(cx, cz), c = this.chunks.get(k);
    if (c === undefined) return;
    this.hooks.dispose(c, cx, cz); this.chunks.delete(k);
    this.buildOne(cx, cz);
  }

  /** Выгрузить всё; при следующем update чанки построятся заново (смена качества). */
  rebuildAll() {
    for (const [k, c] of this.chunks) { const [x, z] = k.split(',').map(Number); this.hooks.dispose(c, x, z); }
    this.chunks.clear(); this.queue = [];
    this.last = { x: 1e9, z: 1e9 };
  }

  /** Выход из мира. */
  dispose() { this.rebuildAll(); }

  private buildOne(cx: number, cz: number) {
    const c = this.hooks.build(cx, cz);
    if (c !== undefined && c !== null) this.chunks.set(ChunkStreamer.key(cx, cz), c);
  }

  private requeue(ccx: number, ccz: number) {
    const r = this.radius, far = r + this.margin;
    for (const [k, c] of this.chunks) {
      const [x, z] = k.split(',').map(Number);
      if (Math.abs(x - ccx) > far || Math.abs(z - ccz) > far) { this.hooks.dispose(c, x, z); this.chunks.delete(k); }
    }
    this.queue = [];
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > (r + 0.5) * (r + 0.5)) continue;
      if (!this.chunks.has(ChunkStreamer.key(ccx + dx, ccz + dz))) this.queue.push([ccx + dx, ccz + dz]);
    }
    this.queue.sort((a, b) => (a[0] - ccx) ** 2 + (a[1] - ccz) ** 2 - ((b[0] - ccx) ** 2 + (b[1] - ccz) ** 2));
  }
}
