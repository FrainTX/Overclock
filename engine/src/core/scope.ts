// N1ks Engine · Scope — «время жизни». Всё, что создано внутри мира (подписки на события, таймеры, циклы,
// объекты сцены, геометрии, материалы, текстуры, вложенные системы), регистрируется в его Scope.
// scope.dispose() освобождает всё разом, в обратном порядке, вложенные Scope — первыми.
// Ошибка при освобождении одного ресурса не мешает остальным: она записывается в отчёт.

export interface Disposable { dispose(): unknown }
export type Resource = Disposable | (() => unknown);

export interface DisposeReport {
  /** Имя области. */
  name: string;
  /** Сколько ресурсов освобождено (включая вложенные области). */
  released: number;
  /** Ошибки при освобождении — игра продолжает работу, но их стоит починить. */
  errors: { what: string; error: unknown }[];
  /** Сколько времени заняло, мс. */
  ms: number;
}

type Target = { addEventListener(t: string, f: never, o?: unknown): void; removeEventListener(t: string, f: never, o?: unknown): void };

export class Scope {
  private items: { r: Resource; what: string }[] = [];
  private kids = new Set<Scope>();
  private _disposed = false;

  constructor(readonly name = 'scope', private parent: Scope | null = null) {
    parent?.kids.add(this);
  }

  get disposed() { return this._disposed; }
  /** Сколько ресурсов зарегистрировано сейчас (без вложенных областей). */
  get size() { return this.items.length; }
  /** Все ресурсы, включая вложенные области. */
  get total(): number { let n = this.items.length; for (const k of this.kids) n += k.total; return n; }

  /** Вложенная область: освобождается вместе с родителем или раньше — сама. */
  child(name: string) {
    if (this._disposed) throw new Error(`[engine] Scope «${this.name}» уже освобождён`);
    return new Scope(name, this);
  }

  /**
   * Зарегистрировать ресурс: объект с dispose() или функцию освобождения. Возвращает его же.
   * Если область уже освобождена — ресурс освобождается сразу (поздние асинхронные загрузки не утекают).
   */
  add<T extends Resource>(r: T, what?: string): T {
    const w = what ?? (typeof r === 'function' ? r.name || 'fn' : r.constructor?.name ?? 'obj');
    if (this._disposed) { release(r); return r; }
    this.items.push({ r, what: w });
    return r;
  }

  /** Освободить ресурс раньше времени и забыть о нём. */
  release(r: Resource) {
    const i = this.items.findIndex((x) => x.r === r);
    if (i >= 0) { this.items.splice(i, 1); release(r); }
  }

  /** Выполнить функцию при освобождении. */
  defer(fn: () => unknown, what = 'defer') { this.add(fn, what); }

  /** addEventListener, который снимется сам. */
  listen(target: Target, type: string, fn: (e: never) => unknown, opts?: AddEventListenerOptions | boolean) {
    target.addEventListener(type, fn as never, opts);
    this.add(() => target.removeEventListener(type, fn as never, opts), 'listen:' + type);
  }

  /** setTimeout, который отменится сам. */
  timeout(fn: () => void, ms: number) {
    const id = setTimeout(fn, ms);
    this.add(() => clearTimeout(id), 'timeout');
    return id;
  }

  /** setInterval, который остановится сам. */
  interval(fn: () => void, ms: number) {
    const id = setInterval(fn, ms);
    this.add(() => clearInterval(id), 'interval');
    return id;
  }

  /** Освободить всё. Повторный вызов ничего не делает. */
  dispose(): DisposeReport {
    const t0 = now();
    const rep: DisposeReport = { name: this.name, released: 0, errors: [], ms: 0 };
    if (this._disposed) return rep;
    this._disposed = true;
    for (const k of [...this.kids].reverse()) {
      const r = k.dispose();
      rep.released += r.released; rep.errors.push(...r.errors);
    }
    this.kids.clear();
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      try { release(it.r); rep.released++; } catch (error) { rep.errors.push({ what: `${this.name}/${it.what}`, error }); }
    }
    this.items.length = 0;
    this.parent?.kids.delete(this);
    rep.ms = now() - t0;
    for (const e of rep.errors) console.warn('[engine] ошибка освобождения', e.what, e.error);
    return rep;
  }
}

function release(r: Resource) {
  if (typeof r === 'function') r(); else r.dispose();
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
