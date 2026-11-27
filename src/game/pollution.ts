// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Загрязнение воздуха по чанкам: выбросы машин, расползание, поглощение лесом, перекраска мира.
import { CHUNK } from '../world/gen';
import { ChunkManager } from '../world/chunks';

export class Pollution {
  readonly map = new Map<string, number>();
  /** Выброшено за текущий налоговый период. */
  emitted = 0;
  private t = 0;
  constructor(private chunks: ChunkManager) {}

  static key(x: number, z: number) { return Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK); }
  at(x: number, z: number): number { return this.map.get(Pollution.key(x, z)) ?? 0; }
  add(x: number, z: number, a: number) {
    const k = Pollution.key(x, z), v = Math.max(0, (this.map.get(k) ?? 0) + a);
    if (a > 0) this.emitted += a;
    if (v < 0.01) this.map.delete(k); else this.map.set(k, v);
  }

  /** Раз в секунду: диффузия к соседям, естественный распад, поглощение лесом; перекраска видимых чанков. */
  tick(dt: number) {
    this.t += dt;
    if (this.t < 1) return;
    const step = this.t; this.t = 0;
    const next = new Map<string, number>();
    const put = (k: string, v: number) => next.set(k, (next.get(k) ?? 0) + v);
    for (const [k, v] of this.map) {
      const [cx, cz] = k.split(',').map(Number);
      const c = this.chunks.chunks.get(k);
      const trees = c ? this.chunks.trees(c) : 25;
      const keep = Math.max(0, v * (1 - 0.002 * step) - (0.001 * trees) * step);
      const spread = keep * 0.006 * step;
      put(k, keep - spread * 4);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put((cx + dx) + ',' + (cz + dz), spread);
    }
    this.map.clear();
    for (const [k, v] of next) if (v > 0.05) this.map.set(k, v);
    for (const c of this.chunks.chunks.values()) {
      const p = this.map.get(c.cx + ',' + c.cz) ?? 0;
      const f = Math.round(Math.min(1, Math.max(0, (p - 15) / 120)) * 10) / 10;
      if (f !== c.polF) this.chunks.tint(c, f);
    }
  }
  /** Дождь вымывает загрязнение (дополнительный распад). */
  wash(dt: number) { const k = 1 - 0.004 * dt; for (const [key, v] of this.map) this.map.set(key, v * k); }
  /** Подпись качества воздуха. */
  static label(p: number) { return p < 15 ? 'чистый' : p < 40 ? 'дымка' : p < 90 ? 'грязный' : 'ядовитый'; }
  serialize(): Record<string, number> { const o: Record<string, number> = {}; for (const [k, v] of this.map) if (v > 1) o[k] = Math.round(v * 10) / 10; return o; }
  load(o: Record<string, number> | undefined) { for (const k in o ?? {}) this.map.set(k, o![k]); }
}
