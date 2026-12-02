// N1ks Engine · системы мира. Игра — набор систем (игрок, стройка, существа, транспорт…), каждая со своими
// tick (фиксированный шаг симуляции) и frame (каждый кадр). Движок вызывает их по порядку регистрации,
// останавливает «симуляционные» на паузе, замеряет каждую профайлером и освобождает в обратном порядке.
import type { Profiler } from './profiler';

export interface System {
  /** Имя — в профайлере и отладке. */
  name: string;
  /** 'sim' — только пока идёт симуляция (не пауза); 'always' — каждый кадр. По умолчанию 'sim'. */
  when?: 'sim' | 'always';
  /** Каждый кадр. */
  frame?(dt: number, now: number): void;
  /** Фиксированный шаг симуляции. */
  tick?(step: number): void;
  /** Освобождение при выходе из мира. */
  dispose?(): void;
}

export class Systems {
  private list: System[] = [];

  constructor(private o: { prof?: Profiler; simulating?: () => boolean } = {}) {}

  /** Добавить систему (в конец порядка). Возвращает её же. */
  add<S extends System>(s: S): S {
    if (this.list.some((x) => x.name === s.name)) throw new Error(`[engine] система «${s.name}» уже есть`);
    this.list.push(s); return s;
  }

  get(name: string) { return this.list.find((s) => s.name === name); }
  remove(name: string) { this.list = this.list.filter((s) => s.name !== name); }
  /** Имена в порядке выполнения. */
  get names() { return this.list.map((s) => s.name); }

  /** Кадр: системы по порядку; 'sim' — только во время симуляции. */
  frame(dt: number, now: number) {
    const sim = this.o.simulating?.() ?? true, P = this.o.prof;
    for (const s of this.list) {
      if (!s.frame || ((s.when ?? 'sim') === 'sim' && !sim)) continue;
      if (P?.enabled) P.measure(s.name, () => s.frame!(dt, now)); else s.frame(dt, now);
    }
  }

  /** Шаг симуляции. */
  tick(step: number) {
    for (const s of this.list) if (s.tick) s.tick(step);
  }

  /** Освободить в обратном порядке; ошибка одной системы не мешает остальным. */
  dispose() {
    for (const s of [...this.list].reverse()) {
      try { s.dispose?.(); } catch (e) { console.warn(`[engine] освобождение системы «${s.name}»`, e); }
    }
    this.list = [];
  }
}
