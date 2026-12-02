// N1ks Engine · профайлер кадра: сколько миллисекунд уходит на каждую часть (симуляция, чанки, отрисовка…),
// скользящее среднее и пик за последние секунды. Выключенный ничего не стоит: measure просто вызывает функцию.

export interface ProfLine { name: string; avg: number; peak: number }

export class Profiler {
  enabled = false;
  private s = new Map<string, { avg: number; peak: number; peakT: number }>();
  private open = new Map<string, number>();

  /** Измерить кусок кода. */
  measure<T>(name: string, fn: () => T): T {
    if (!this.enabled) return fn();
    const a = performance.now();
    try { return fn(); } finally { this.add(name, performance.now() - a); }
  }

  /** Начать/закончить замер (когда код нельзя обернуть в функцию). */
  begin(name: string) { if (this.enabled) this.open.set(name, performance.now()); }
  end(name: string) { if (!this.enabled) return; const a = this.open.get(name); if (a !== undefined) { this.open.delete(name); this.add(name, performance.now() - a); } }

  /** Добавить готовое значение, мс. */
  add(name: string, ms: number) {
    const now = performance.now();
    let x = this.s.get(name);
    if (!x) this.s.set(name, (x = { avg: ms, peak: ms, peakT: now }));
    x.avg = x.avg * 0.92 + ms * 0.08;
    if (ms >= x.peak || now - x.peakT > 3000) { x.peak = ms; x.peakT = now; }   // пик за последние ~3 с
  }

  /** Части по убыванию среднего. */
  report(): ProfLine[] {
    return [...this.s].map(([name, x]) => ({ name, avg: x.avg, peak: x.peak })).sort((a, b) => b.avg - a.avg);
  }

  /** Текст для отладочной панели: «чанки 1.2 мс (пик 4.0)». */
  text(limit = 8) {
    return this.report().slice(0, limit).map((l) => `${l.name} ${l.avg.toFixed(1)} мс (пик ${l.peak.toFixed(1)})`).join('\n');
  }

  reset() { this.s.clear(); this.open.clear(); }
}
