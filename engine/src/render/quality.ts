// N1ks Engine · автоподбор качества графики. Игра задаёт лестницу уровней (у OVERCLOCK — Низкие…Ультра),
// движок раз в interval секунд смотрит на FPS и решает, шагнуть ли вниз или вверх.
// Против «качелей»: после понижения повышать нельзя hold секунд; вверх — только с запасом (upAt × цель).

export interface AutoQualityOptions {
  /** Сколько уровней в лестнице (индексы 0..levels-1). */
  levels: number;
  /** Самый высокий уровень, до которого автоподбор поднимается сам (выше — только вручную). */
  maxAuto?: number;
  /** Как часто решать, с. По умолчанию 4. */
  interval?: number;
  /** Понижать, если FPS < цель × downAt. По умолчанию 0.7. */
  downAt?: number;
  /** Повышать, если FPS > min(цель × upAt, upCap). По умолчанию 1.12 и 57. */
  upAt?: number;
  upCap?: number;
  /** После понижения не повышать столько секунд. По умолчанию 40. */
  hold?: number;
}

export class AutoQuality {
  private t = 0;
  private holdT = 0;
  private o: Required<AutoQualityOptions>;

  constructor(opts: AutoQualityOptions) {
    this.o = { maxAuto: opts.levels - 1, interval: 4, downAt: 0.7, upAt: 1.12, upCap: 57, hold: 40, ...opts };
  }

  /** Начать отсчёт заново (игрок поменял настройки). */
  reset() { this.t = 0; }

  /**
   * Вызывать каждый кадр. cur — текущий уровень, fps — средний FPS, target — желаемый FPS,
   * ready — можно ли сейчас судить (не идёт подгрузка мира). Возвращает новый уровень или -1.
   */
  step(dt: number, cur: number, fps: number, target: number, ready = true): number {
    if (!ready) return -1;
    this.t += dt; this.holdT = Math.max(0, this.holdT - dt);
    if (this.t < this.o.interval) return -1;
    this.t = 0;
    if (fps < target * this.o.downAt && cur > 0) { this.holdT = this.o.hold; return cur - 1; }
    if (this.holdT <= 0 && fps > Math.min(target * this.o.upAt, this.o.upCap) && cur < this.o.maxAuto) return cur + 1;
    return -1;
  }
}
