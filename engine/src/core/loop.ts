// N1ks Engine · игровой цикл. Один requestAnimationFrame на мир, ограничение кадров, защита от «скачка» после
// паузы вкладки (dt не больше maxDt), фиксированный шаг симуляции (tick) с долей alpha для плавной отрисовки,
// счётчик FPS. Время и планировщик можно подменить — так цикл проверяется в тестах без браузера.

export interface LoopOptions {
  /** Шаг симуляции, с. По умолчанию 1/20. */
  step?: number;
  /** Самый длинный кадр, с: после сворачивания окна игра не «прыгает». По умолчанию 0.1. */
  maxDt?: number;
  /** Сколько тиков симуляции можно догнать за один кадр (защита от «спирали смерти»). По умолчанию 8. */
  maxTicks?: number;
  /** Ограничение кадров в секунду; 0 — без ограничения. Читается каждый кадр. */
  fpsCap?: () => number;
  /** Идёт ли симуляция (тики). Кадры рисуются всегда. */
  simulate?: () => boolean;
  /** Подмена планировщика и часов (для тестов). */
  raf?: (cb: (t: number) => void) => number;
  caf?: (id: number) => void;
  now?: () => number;
}

export type TickFn = (step: number) => void;
export type FrameFn = (dt: number, now: number) => void;

export class Loop {
  readonly step: number;
  /** Доля следующего тика (0..1) — для сглаживания движения между тиками. */
  alpha = 0;
  /** Средний FPS за последние полсекунды. */
  fps = 0;
  /** Сколько тиков выполнено всего. */
  ticks = 0;
  /** Сколько кадров нарисовано всего. */
  frames = 0;
  running = false;

  private acc = 0;
  private last = 0;
  private id = 0;
  private fpsT = 0; private fpsN = 0;
  private tickFns: TickFn[] = [];
  private frameFns: FrameFn[] = [];
  private fpsFns: ((fps: number) => void)[] = [];
  private o: Required<Omit<LoopOptions, 'step'>>;

  constructor(opts: LoopOptions = {}) {
    this.step = opts.step ?? 1 / 20;
    this.o = {
      maxDt: opts.maxDt ?? 0.1,
      maxTicks: opts.maxTicks ?? 8,
      fpsCap: opts.fpsCap ?? (() => 0),
      simulate: opts.simulate ?? (() => true),
      raf: opts.raf ?? ((cb) => requestAnimationFrame(cb)),
      caf: opts.caf ?? ((id) => cancelAnimationFrame(id)),
      now: opts.now ?? (() => performance.now()),
    };
  }

  /** Фиксированный шаг симуляции. Возвращает отписку. */
  onTick(fn: TickFn) { this.tickFns.push(fn); return () => { this.tickFns = this.tickFns.filter((f) => f !== fn); }; }
  /** Каждый кадр, после тиков. Возвращает отписку. */
  onFrame(fn: FrameFn) { this.frameFns.push(fn); return () => { this.frameFns = this.frameFns.filter((f) => f !== fn); }; }
  /** Раз в полсекунды — новое значение FPS. */
  onFps(fn: (fps: number) => void) { this.fpsFns.push(fn); return () => { this.fpsFns = this.fpsFns.filter((f) => f !== fn); }; }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = this.o.now();
    this.id = this.o.raf(this.frame);
  }

  stop() {
    this.running = false;
    this.o.caf(this.id);
  }

  /** Для Scope: loop останавливается вместе с миром. */
  dispose() { this.stop(); this.tickFns = []; this.frameFns = []; this.fpsFns = []; }

  /** Один кадр. Публичный — тесты и отладка могут «прокрутить» цикл вручную. */
  readonly frame = (now: number) => {
    if (!this.running) return;
    this.id = this.o.raf(this.frame);
    const cap = this.o.fpsCap();
    if (cap > 0 && now - this.last < 1000 / cap - 1.5) return;
    const dt = Math.min(this.o.maxDt, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.frames++;
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 0.5) {
      this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0;
      for (const f of this.fpsFns) f(this.fps);
    }
    if (this.o.simulate()) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= this.step) {
        if (n++ >= this.o.maxTicks) { this.acc = 0; break; }
        this.ticks++;
        for (const f of this.tickFns) f(this.step);
        this.acc -= this.step;
      }
    }
    this.alpha = this.acc / this.step;
    for (const f of this.frameFns) f(dt, now);
  };
}
