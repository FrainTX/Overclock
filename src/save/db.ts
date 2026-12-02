// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
import { Store } from '@n1ks/engine';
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

// N1ks Engine: хранилище миров (IndexedDB) с резервными копиями — 5 последних, не чаще раза в 10 минут.
export const worldStore = new Store<WorldSave>('overclock', 'worlds', { backups: 5, backupEveryMin: 10 });
export const listWorlds = () => worldStore.list().then((w) => w.sort((a, b) => b.played - a.played));
export const getWorld = (id: string) => worldStore.get(id);
export const putWorld = (w: WorldSave) => worldStore.put(w);
export const deleteWorld = (id: string) => worldStore.delete(id);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
