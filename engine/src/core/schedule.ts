// N1ks Engine · расписание и сглаживание. Schedule — «раз в N секунд сделать то-то» без россыпи счётчиков;
// damp/dampAngle/approach — плавное следование к цели, не зависящее от частоты кадров.

export class Schedule {
  private jobs: { every: number; left: number; fn: () => void; on: () => boolean }[] = [];

  /**
   * Выполнять fn каждые every секунд. first — через сколько первый раз (по умолчанию сразу на первом update).
   * on — условие: пока false, задача ждёт (отсчёт не идёт). Возвращает отмену.
   */
  every(every: number, fn: () => void, o: { first?: number; on?: () => boolean } = {}) {
    const j = { every, left: o.first ?? 0, fn, on: o.on ?? (() => true) };
    this.jobs.push(j);
    return () => { this.jobs = this.jobs.filter((x) => x !== j); };
  }

  /** Каждый кадр (или с реальным временем — для сети, чтобы пауза кадров не сбивала частоту отправок). */
  update(dt: number) {
    for (const j of this.jobs) {
      if (!j.on()) continue;
      j.left -= dt;
      // остаток переносится (частота точная); если сильно отстали (пауза) — не догоняем пачкой, а начинаем заново
      if (j.left <= 1e-9) { j.left += j.every; if (j.left < 0) j.left = j.every; j.fn(); }
    }
  }

  clear() { this.jobs = []; }
}

/** Плавно к цели: доля пути за кадр k = 1 − e^(−rate·dt) — одинаково при 30 и 144 FPS. */
export const damp = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

/** Разница углов в (−π, π]. */
export const angleDelta = (from: number, to: number) => { const d = to - from; return Math.atan2(Math.sin(d), Math.cos(d)); };

/** Угол плавно к цели по короткой дуге. */
export const dampAngle = (cur: number, target: number, rate: number, dt: number) => cur + angleDelta(cur, target) * (1 - Math.exp(-rate * dt));

/** Линейно к цели, не перескакивая её. */
export const approach = (cur: number, target: number, step: number) => (cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step));
