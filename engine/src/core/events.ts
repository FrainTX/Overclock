// N1ks Engine · события. Типизированный источник событий: on/once/off/emit.
// Подписка возвращает функцию отписки — её удобно отдать в Scope (scope.add(emitter.on(...))).

type Handler<A> = (arg: A) => void;

export class Emitter<Events extends Record<string, unknown>> {
  private map = new Map<keyof Events, Set<Handler<never>>>();

  /** Подписаться. Возвращает отписку. */
  on<K extends keyof Events>(type: K, fn: Handler<Events[K]>): () => void {
    let set = this.map.get(type);
    if (!set) this.map.set(type, (set = new Set()));
    set.add(fn as Handler<never>);
    return () => this.off(type, fn);
  }

  /** Подписаться на одно срабатывание. */
  once<K extends keyof Events>(type: K, fn: Handler<Events[K]>): () => void {
    const off = this.on(type, (a) => { off(); fn(a); });
    return off;
  }

  off<K extends keyof Events>(type: K, fn: Handler<Events[K]>) {
    this.map.get(type)?.delete(fn as Handler<never>);
  }

  /** Разослать событие. Ошибка одного обработчика не мешает остальным. */
  emit<K extends keyof Events>(type: K, arg: Events[K]) {
    const set = this.map.get(type);
    if (!set) return;
    for (const fn of [...set]) {
      try { (fn as Handler<Events[K]>)(arg); } catch (e) { console.error(`[engine] обработчик «${String(type)}»`, e); }
    }
  }

  /** Сколько подписчиков (для тестов и поиска утечек). */
  count(type?: keyof Events) {
    if (type !== undefined) return this.map.get(type)?.size ?? 0;
    let n = 0; for (const s of this.map.values()) n += s.size; return n;
  }

  clear() { this.map.clear(); }
}
