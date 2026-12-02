// N1ks Engine · сохранения. Хранилище записей с id в IndexedDB (в браузере и в ПК-версии) и резервные копии:
// при записи предыдущая версия откладывается в копии — не чаще раза в backupEveryMin минут, хранятся последние
// backups штук. Испорченное или неудачное сохранение можно откатить. Плюс выгрузка в файл и загрузка из файла.

export interface StoreOptions {
  /** Сколько резервных копий хранить на запись. 0 — без копий. По умолчанию 5. */
  backups?: number;
  /** Не чаще, чем раз в столько минут откладывать копию (автосохранение идёт часто). По умолчанию 10. */
  backupEveryMin?: number;
  /** Подмена времени (для тестов). */
  now?: () => number;
}

export interface Backup<T> { key: number; id: string; t: number; v: T }

const BACKUPS = '__backups';

export class Store<T extends { id: string }> {
  private dbp: Promise<IDBDatabase> | null = null;
  private o: Required<StoreOptions>;

  constructor(readonly db: string, readonly store: string, o: StoreOptions = {}) {
    this.o = { backups: 5, backupEveryMin: 10, now: () => Date.now(), ...o };
  }

  list() { return this.req<T[]>(this.store, 'readonly', (s) => s.getAll()); }
  get(id: string) { return this.req<T | undefined>(this.store, 'readonly', (s) => s.get(id)); }
  delete(id: string) {
    return this.req(this.store, 'readwrite', (s) => s.delete(id)).then(async () => {
      for (const b of await this.backups(id)) await this.req(BACKUPS, 'readwrite', (s) => s.delete(b.key));
    });
  }

  /** Записать. Предыдущая версия уходит в резервные копии (с учётом частоты и числа копий). */
  async put(v: T) {
    if (this.o.backups > 0) {
      const old = await this.get(v.id);
      if (old) {
        const list = await this.backups(v.id), now = this.o.now();
        const last = list[0];
        if (!last || now - last.t >= this.o.backupEveryMin * 60_000) {
          await this.req(BACKUPS, 'readwrite', (s) => s.add({ id: v.id, t: now, v: old }));
          for (const b of list.slice(this.o.backups - 1)) await this.req(BACKUPS, 'readwrite', (s) => s.delete(b.key)); // оставить последние backups
        }
      }
    }
    return this.req(this.store, 'readwrite', (s) => s.put(v));
  }

  /** Резервные копии записи, новые первыми. */
  async backups(id: string): Promise<Backup<T>[]> {
    const db = await this.open();
    return new Promise((res, rej) => {
      const out: Backup<T>[] = [];
      const r = db.transaction(BACKUPS, 'readonly').objectStore(BACKUPS).index('id').openCursor(IDBKeyRange.only(id));
      r.onsuccess = () => { const c = r.result; if (c) { out.push({ key: c.primaryKey as number, ...(c.value as Omit<Backup<T>, 'key'>) }); c.continue(); } else res(out.sort((x, y) => y.t - x.t)); };
      r.onerror = () => rej(r.error);
    });
  }

  /** Вернуть запись к резервной копии (текущая версия тоже уходит в копии). */
  async restore(id: string, key: number) {
    const b = (await this.backups(id)).find((x) => x.key === key);
    if (!b) throw new Error('Копия не найдена');
    const cur = await this.get(id);
    if (cur) await this.req(BACKUPS, 'readwrite', (s) => s.add({ id, t: this.o.now(), v: cur }));
    await this.req(this.store, 'readwrite', (s) => s.put(b.v));
    return b.v;
  }

  private open(): Promise<IDBDatabase> {
    return (this.dbp ??= new Promise((res, rej) => {
      // версия базы 2: появилось хранилище копий; старые базы (версия 1) дополняются без потери данных
      const r = indexedDB.open(this.db, 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains(this.store)) db.createObjectStore(this.store, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(BACKUPS)) db.createObjectStore(BACKUPS, { autoIncrement: true }).createIndex('id', 'id');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  }

  private req<R>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    return this.open().then((db) => new Promise<R>((res, rej) => {
      const r = fn(db.transaction(store, mode).objectStore(store));
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  }
}

/** Выгрузить данные в файл .json (скачивание в браузере, «Сохранить как» в ПК-версии). */
export function downloadJSON(name: string, data: unknown) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
