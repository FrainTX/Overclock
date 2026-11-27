// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Хранилище миров в IndexedDB. Мир = метаданные + состояние.
export type Difficulty = 'sandbox' | 'peaceful' | 'normal' | 'hard' | 'hardcore' | 'custom';
export const DIFFICULTIES: Record<Difficulty, { name: string; desc: string }> = {
  sandbox: { name: 'Песочница', desc: 'Бесконечные деньги, всё изучено, постройки бесплатны, никаких врагов, голода и аварий. Стройте что хотите.' },
  peaceful: { name: 'Мирный', desc: 'Без существ и голода, мягкие аварии, дешёвые исследования. Для спокойного строительства.' },
  normal: { name: 'Нормальный', desc: 'Сбалансированная игра: всё включено в умеренных дозах.' },
  hard: { name: 'Сложный', desc: 'Злые существа, частые аварии, руды беднее, рынок быстрее насыщается.' },
  hardcore: { name: 'Хардкор', desc: 'Износ машин, истощение залежей, высокие штрафы. Смерть: инвентарь выпадает + штраф деньгами.' },
  custom: { name: 'Своя', desc: 'Настройте сами: цены, богатство руд, существа, аварии, стоимость науки, скорость дня, голод, износ и истощение залежей.' },
};

export interface Slot { id: string; n: number }
export interface WorldState {
  player: { x: number; y: number; z: number; yaw: number };
  inv: (Slot | null)[];
  hp: number; hunger: number; money: number;
  time: number;      // время суток 0..1
  day: number;
  removed: string[]; // ключи добытых объектов мира
  factory?: unknown[]; // постройки
  research?: string[]; science?: Record<string, number>; market?: Record<string, number>;
  stats?: import('../game/quests').Stats; quest?: number; questsOn?: boolean; markers?: import('../ui/map').Marker[];
  contracts?: Record<string, import('../game/game').Contract>;
  terrain?: string[];
  pollution?: Record<string, number>; tox?: number;
  lairsDone?: string[]; explored?: string[]; flags?: Record<string, boolean>;
  market5?: ReturnType<import('../game/market').Market['save']>; weather?: ReturnType<import('../game/weather').Weather['save']>; transport?: ReturnType<import('../game/transport').Transport['save']>; drops?: import('../game/creatures').Drop[]; rng?: number; v4?: boolean;
  /** испытания мира */ chal?: import('../game/challenges').ChalState[];
  /** пакет «Мир»: упавшие метеориты и обысканные тайники, найденные чертежи, выбранная руда по клеткам */
  sites?: ReturnType<import('../game/sites').Sites['save']>; found?: string[]; deposits?: Record<string, number>;
}
export interface WorldSave {
  id: string; name: string; seed: number; seedText: string; difficulty: Difficulty;
  /** ползунки режима «Своя» (src/core/rules.ts) */
  custom?: Partial<import('../core/rules').CustomCfg>;
  created: number; played: number; playtime: number; version: number;
  state: WorldState | null;
}

const DB = 'overclock', STORE = 'worlds';
let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((res, rej) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
export const listWorlds = () => tx<WorldSave[]>('readonly', (s) => s.getAll()).then((w) => w.sort((a, b) => b.played - a.played));
export const getWorld = (id: string) => tx<WorldSave | undefined>('readonly', (s) => s.get(id));
export const putWorld = (w: WorldSave) => tx('readwrite', (s) => s.put(w));
export const deleteWorld = (id: string) => tx('readwrite', (s) => s.delete(id));
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
