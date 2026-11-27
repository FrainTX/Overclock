// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Мир»: залежи разной чистоты и их истощение.
// Чистота клетки (бедная / обычная / богатая) детерминирована по seed — пятна шума, у всех игроков одинаковые,
// в сохранении не хранится (поэтому старые буры сразу получают чистоту своих клеток).
// Истощение: сколько руды уже выбрано из клетки. Копится, только если env.depletion() > 0 (хардкор);
// хранится в сохранении (state.deposits), в мультиплеере хост рассылает карту в синхронизации «s».
import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import { mulberry32 } from '../core/util';

export type Purity = 0 | 1 | 2;
/** Уровни чистоты: множитель скорости бура и запаса клетки. */
export const PURITY: { name: string; mul: number; color: string }[] = [
  { name: 'бедная', mul: 0.6, color: '#a09482' },
  { name: 'обычная', mul: 1, color: '#e8dcc0' },
  { name: 'богатая', mul: 1.6, color: '#ffd04a' },
];
/** Запас клетки обычной чистоты, единиц руды (бедная ×0.6, богатая ×1.6). Паровой бур на 4 клетках при
 *  истощении ×1 вычерпывает залежь за ~10 ч работы, Mk II — за ~5 ч, электробур — за ~3.3 ч. */
export const CELL_CAP = 2000;

/** Постройка на залежи (бур, нефтевышка): нужны только место и руда. */
interface OnOre { x: number; z: number; w: number; d: number; ore: string | null }
export interface DepositInfo {
  /** клеток руды под постройкой / из них не истощено */ n: number; live: number;
  /** сила залежи: сумма чистоты живых клеток (раньше было просто число клеток) */ k: number;
  /** средняя чистота живых клеток (×) */ avg: number;
  /** остаток всей залежи под постройкой 0..1 и в единицах руды */ left: number; rest: number;
  /** подпись чистоты: «богатая», «бедная», «смешанная (×1.3)»… */ label: string;
}

const key = (x: number, z: number) => Math.floor(x) + ',' + Math.floor(z);

export class Deposits {
  private noise: NoiseFunction2D;
  /** Выбрано руды из клетки 'x,z' (единиц). */
  mined = new Map<string, number>();
  /** Клетки руды под постройкой (кэш: руда под постройкой не меняется). */
  private under = new WeakMap<object, { ore: string | null; keys: string[]; mul: number[] }>();

  constructor(seed: number, private oreAt: (x: number, z: number) => string | null) {
    // свой поток шума: остальная генерация мира не сдвигается
    this.noise = createNoise2D(mulberry32((seed ^ 0x51ab1e) >>> 0));
  }

  /** Чистота клетки: 0 — бедная (~28%), 1 — обычная (~51%), 2 — богатая (~21%); в среднем ×1.01 — экономика буров прежняя. Пятна 10–25 м. */
  purity(x: number, z: number): Purity {
    const cx = Math.floor(x) + 0.5, cz = Math.floor(z) + 0.5;
    const v = this.noise(cx * 0.045, cz * 0.045) * 0.8 + this.noise(cx * 0.14 + 40.3, cz * 0.14 - 17.1) * 0.2;
    return v < -0.26 ? 0 : v > 0.34 ? 2 : 1;
  }
  mul(x: number, z: number) { return PURITY[this.purity(x, z)].mul; }
  /** Запас клетки (единиц руды). */
  cap(x: number, z: number) { return CELL_CAP * this.mul(x, z); }
  /** Остаток клетки 0..1 (1 — не тронута). */
  left(x: number, z: number) { const m = this.mined.get(key(x, z)); return m ? Math.max(0, 1 - m / this.cap(x, z)) : 1; }

  private cells(b: OnOre) {
    let c = this.under.get(b);
    if (!c || c.ore !== b.ore) {
      c = { ore: b.ore, keys: [], mul: [] };
      if (b.ore) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
        if (this.oreAt(b.x + i, b.z + j) !== b.ore) continue;
        c.keys.push(key(b.x + i, b.z + j)); c.mul.push(this.mul(b.x + i, b.z + j));
      }
      this.under.set(b, c);
    }
    return c;
  }
  private liveK(k: string, mul: number) { const m = this.mined.get(k); return !m || m < CELL_CAP * mul; }
  /** Сила залежи под буром: сумма чистоты не истощённых клеток. 0 — нечего добывать. */
  power(b: OnOre): number {
    const c = this.cells(b);
    let k = 0;
    for (let i = 0; i < c.keys.length; i++) if (this.liveK(c.keys[i], c.mul[i])) k += c.mul[i];
    return k;
  }
  /** Выбрать units единиц руды: делится между живыми клетками по их чистоте. */
  mine(b: OnOre, units: number) {
    const c = this.cells(b), k = this.power(b);
    if (k <= 0 || units <= 0) return;
    for (let i = 0; i < c.keys.length; i++) {
      if (!this.liveK(c.keys[i], c.mul[i])) continue;
      this.mined.set(c.keys[i], (this.mined.get(c.keys[i]) ?? 0) + (units * c.mul[i]) / k);
    }
  }
  /** Сводка для окна бура и подсказок. */
  info(b: OnOre): DepositInfo {
    const c = this.cells(b);
    let k = 0, live = 0, cap = 0, rest = 0;
    for (let i = 0; i < c.keys.length; i++) {
      const cp = CELL_CAP * c.mul[i], m = Math.min(cp, this.mined.get(c.keys[i]) ?? 0);
      cap += cp; rest += cp - m;
      if (m < cp) { live++; k += c.mul[i]; }
    }
    const avg = live ? k / live : 0;
    const ls = c.mul.filter((m, i) => this.liveK(c.keys[i], m));
    const same = ls.length > 0 && ls.every((m) => m === ls[0]);
    const label = !live ? 'истощена' : same ? PURITY.find((p) => p.mul === ls[0])!.name : `смешанная (×${avg.toFixed(2).replace(/0$/, '')})`;
    return { n: c.keys.length, live, k, avg, left: cap ? rest / cap : 0, rest, label };
  }

  // ───────── сохранение / мультиплеер ─────────
  save(): Record<string, number> {
    const o: Record<string, number> = {};
    for (const [k, v] of this.mined) if (v >= 0.5) o[k] = Math.round(v);
    return o;
  }
  load(d: Record<string, number> | undefined | null) {
    this.mined.clear();
    for (const k in d ?? {}) { const v = +d![k]; if (v > 0) this.mined.set(k, v); }
  }
}
