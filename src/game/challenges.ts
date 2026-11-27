// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Испытания: задания на мир с целью и ограничением. Принимаются в окне достижений (J),
// прогресс считается от момента принятия. Награда — деньги в этом мире и медаль (общая для всех миров).
import type { Stats } from './quests';

/** Что видит испытание: текущие показатели мира. */
export interface ChalCtx {
  stats: Stats; money: number; day: number; playtime: number;
  research: (id: string) => boolean; loan: boolean; pollutionMax: number; megaStage: number; contracts: number;
}
/** Снимок показателей в момент принятия (база для «приростов»). */
export interface ChalBase { sold: number; ingots: number; gears: number; gathered: number; deaths: number; built: number; day: number; playtime: number; contracts: number; kills: number }
export interface ChalDef {
  id: string; name: string; desc: string;
  /** награда деньгами в мире */ prize: number;
  /** лимит игрового времени, мин (с момента принятия) */ limit?: number;
  /** можно ли принять сейчас (например, цель ещё не достигнута) */ can?: (c: ChalCtx) => string | null;
  /** прогресс 0..1 и подпись */ goal: (c: ChalCtx, b: ChalBase) => [number, string];
  /** провал: причина или null */ fail?: (c: ChalCtx, b: ChalBase) => string | null;
}
export interface ChalState { id: string; base: ChalBase; status: 'active' | 'done' | 'failed'; why?: string; t: number }

const INGOTS = ['iron_ingot', 'copper_ingot', 'tin_ingot', 'bronze_ingot', 'steel_ingot'];
const GEARS = ['gear', 'iron_gear'];
const HAND = ['wood', 'stone', 'iron_ore', 'copper_ore', 'tin_ore', 'coal', 'clay'];
const sumOf = (r: Record<string, number>, ids: string[]) => ids.reduce((s, i) => s + (r[i] ?? 0), 0);
const pct = (v: number, n: number) => Math.min(1, v / n);
const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU');

export function chalBase(c: ChalCtx): ChalBase {
  const s = c.stats;
  return {
    sold: s.sold, ingots: sumOf(s.produced, INGOTS), gears: sumOf(s.produced, GEARS), gathered: sumOf(s.gathered, HAND), deaths: s.deaths ?? 0,
    built: Object.values(s.built).reduce((a, b) => a + b, 0), day: c.day, playtime: c.playtime, contracts: c.contracts, kills: s.kills ?? 0,
  };
}

export const CHALLENGES: ChalDef[] = [
  { id: 'quick_start', name: 'Быстрый старт', desc: 'Продайте товаров на $10 000 за 60 минут игры.', prize: 3000, limit: 60,
    goal: (c, b) => [pct(c.stats.sold - b.sold, 10000), `$${fmt(c.stats.sold - b.sold)} из $10 000`] },
  { id: 'hands_off', name: 'Без рук', desc: 'Сделайте 300 шестерён, ничего не добывая вручную: ни дерева, ни камня, ни руды.', prize: 6000,
    goal: (c, b) => [pct(sumOf(c.stats.produced, GEARS) - b.gears, 300), `${fmt(sumOf(c.stats.produced, GEARS) - b.gears)} из 300 шестерён`],
    fail: (c, b) => (sumOf(c.stats.gathered, HAND) > b.gathered ? 'добыто вручную' : null) },
  { id: 'clean_metal', name: 'Чистая металлургия', desc: 'Выплавьте 3000 слитков так, чтобы загрязнение нигде не поднялось выше 40.', prize: 12000,
    can: (c) => (c.pollutionMax > 40 ? 'Сейчас уже грязно: дождитесь, пока воздух очистится' : null),
    goal: (c, b) => [pct(sumOf(c.stats.produced, INGOTS) - b.ingots, 3000), `${fmt(sumOf(c.stats.produced, INGOTS) - b.ingots)} из 3000 слитков`],
    fail: (c) => (c.pollutionMax > 40 ? 'загрязнение выше 40' : null) },
  { id: 'spark', name: 'Искра', desc: 'Изучите «Электричество» за 3 часа игры.', prize: 8000, limit: 180,
    can: (c) => (c.research('electricity') ? 'Электричество уже изучено' : null),
    goal: (c) => [c.research('electricity') ? 1 : 0, c.research('electricity') ? 'изучено' : 'не изучено'] },
  { id: 'iron_nerve', name: 'Железные нервы', desc: 'Проживите 5 игровых суток подряд, ни разу не погибнув.', prize: 5000,
    goal: (c, b) => [pct(c.day - b.day, 5), `${Math.min(5, c.day - b.day)} из 5 суток`],
    fail: (c, b) => ((c.stats.deaths ?? 0) > b.deaths ? 'инженер погиб' : null) },
  { id: 'debt_free', name: 'Без долгов', desc: 'Накопите на счету $250 000, не беря кредит.', prize: 25000,
    can: (c) => (c.loan ? 'Сначала погасите кредит' : c.money >= 250000 ? 'На счету уже больше' : null),
    goal: (c) => [pct(c.money, 250000), `$${fmt(c.money)} из $250 000`],
    fail: (c) => (c.loan ? 'взят кредит' : null) },
  { id: 'merchant', name: 'Поставщик двора', desc: 'Выполните 5 контрактов торговых городов.', prize: 15000,
    goal: (c, b) => [pct(c.contracts - b.contracts, 5), `${c.contracts - b.contracts} из 5 контрактов`] },
  { id: 'foundry', name: 'Литейный гигант', desc: 'Выплавьте 20 000 слитков за 10 часов игры.', prize: 40000, limit: 600,
    goal: (c, b) => [pct(sumOf(c.stats.produced, INGOTS) - b.ingots, 20000), `${fmt(sumOf(c.stats.produced, INGOTS) - b.ingots)} из 20 000 слитков`] },
  { id: 'hunter', name: 'Егерь', desc: 'Одолейте 30 существ, ни разу не погибнув.', prize: 9000,
    goal: (c, b) => [pct((c.stats.kills ?? 0) - b.kills, 30), `${(c.stats.kills ?? 0) - b.kills} из 30`],
    fail: (c, b) => ((c.stats.deaths ?? 0) > b.deaths ? 'инженер погиб' : null) },
  { id: 'marathon', name: 'Марафон', desc: 'Завершите 3-ю стадию мегапроекта за 40 часов игры.', prize: 150000, limit: 2400,
    can: (c) => (c.megaStage >= 3 ? 'Уже пройдено' : null),
    goal: (c) => [pct(c.megaStage, 3), `стадия ${c.megaStage} из 3`] },
];
export const CHAL_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));

/** Медали: общие для всех миров (браузер). */
const KEY = 'overclock.medals.v1';
export function medals(): Record<string, number> { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } }
export function giveMedal(id: string) { const m = medals(); if (m[id]) return; m[id] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* недоступно */ } }

/** Проверить активные испытания. Возвращает изменившиеся. */
export function tickChallenges(list: ChalState[], c: ChalCtx): ChalState[] {
  const changed: ChalState[] = [];
  for (const s of list) {
    if (s.status !== 'active') continue;
    const d = CHAL_BY_ID[s.id]; if (!d) continue;
    const why = d.fail?.(c, s.base) ?? (d.limit && c.playtime - s.base.playtime > d.limit * 60 && d.goal(c, s.base)[0] < 1 ? 'время вышло' : null);
    if (why) { s.status = 'failed'; s.why = why; s.t = c.playtime; changed.push(s); continue; }
    if (d.goal(c, s.base)[0] >= 1) { s.status = 'done'; s.t = c.playtime; changed.push(s); }
  }
  return changed;
}
