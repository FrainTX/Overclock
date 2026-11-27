// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Правила мира: все числа сложности в одном месте. Готовые режимы — наборы значений,
// «Своя» — те же числа, выставленные ползунками при создании мира (WorldSave.custom).
import type { Difficulty } from '../save/db';

export interface Rules {
  /** множитель цен продажи */ prices: number;
  /** богатство руд: скорость буров */ ores: number;
  /** существа: 0 — нет, 1 — как на нормальной */ creatures: number;
  /** частота аварий (взрывы котлов, пожары) */ accidents: number;
  /** стоимость исследований (деньги и очки науки) */ science: number;
  /** скорость смены дня и ночи */ daySpeed: number;
  /** голод включён */ hunger: boolean;
  /** износ машин за секунду работы */ wear: number;
  /** истощение залежей: 0 — нет, 1 — как на хардкоре */ depletion: number;
  /** как быстро насыщается рынок */ saturation: number;
  /** экологический налог */ tax: number;
  /** вред смога здоровью */ tox: number;
  /** штраф к деньгам при смерти (доля) */ deathPenalty: number;
  /** смерть оставляет инвентарь на месте */ deathDrop: boolean;
  /** объём мегапроекта */ mega: number;
  /** ставка банка по кредиту */ bank: number;
}

const NORMAL: Rules = { prices: 1, ores: 1, creatures: 1, accidents: 1, science: 1, daySpeed: 1, hunger: true, wear: 0.0025, depletion: 0, saturation: 1, tax: 0.4, tox: 1, deathPenalty: 0.05, deathDrop: false, mega: 1, bank: 0.05 };

export const PRESETS: Record<Difficulty, Rules> = {
  sandbox: { ...NORMAL, creatures: 0, accidents: 0, hunger: false, wear: 0, tax: 0, tox: 0, deathPenalty: 0, mega: 0.5, bank: 0.02 },
  peaceful: { ...NORMAL, creatures: 0, accidents: 0.3, science: 0.7, hunger: false, wear: 0, tax: 0, tox: 0, deathPenalty: 0, mega: 0.5, bank: 0.02 },
  normal: NORMAL,
  hard: { ...NORMAL, ores: 0.85, accidents: 1.8, saturation: 1.3, wear: 0.006, tax: 0.8, tox: 1.3, deathPenalty: 0.1, mega: 1.3, bank: 0.08 },
  hardcore: { ...NORMAL, ores: 0.75, accidents: 2.5, saturation: 1.6, wear: 0.015, depletion: 1, tax: 1.5, tox: 1.6, deathPenalty: 0.2, deathDrop: true, mega: 1.6, bank: 0.12 },
  custom: NORMAL,
};

/** Ползунки режима «Своя» (то, что сохраняется в мире). */
export interface CustomCfg { prices: number; ores: number; creatures: number; accidents: number; science: number; daySpeed: number; hunger: boolean; wear: boolean; depletion: boolean }
export const CUSTOM_DEFAULT: CustomCfg = { prices: 1, ores: 1, creatures: 1, accidents: 1, science: 1, daySpeed: 1, hunger: true, wear: true, depletion: false };
/** Описание ползунков для меню: [ключ, название, мин, макс, шаг, подсказка]. */
export const CUSTOM_SLIDERS: [keyof CustomCfg, string, number, number, number, string][] = [
  ['prices', 'Цены продажи', 0.5, 2, 0.1, 'Сколько платят за товары'],
  ['ores', 'Богатство руд', 0.5, 2, 0.1, 'Скорость добычи буров'],
  ['creatures', 'Существа', 0, 2, 0.1, '0 — их нет совсем'],
  ['accidents', 'Аварии', 0, 3, 0.1, 'Взрывы котлов, пожары, перегрев'],
  ['science', 'Стоимость науки', 0.25, 3, 0.05, 'Деньги и очки на исследования'],
  ['daySpeed', 'Скорость дня', 0.5, 3, 0.1, 'Больше — сутки проходят быстрее'],
];

const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** Проверить и дополнить ползунки (из сохранения или с сервера). */
export function normCustom(c: Partial<CustomCfg> | null | undefined): CustomCfg {
  const o: CustomCfg = { ...CUSTOM_DEFAULT };
  for (const [k, , lo, hi] of CUSTOM_SLIDERS) (o[k] as number) = clamp(c?.[k], lo, hi, CUSTOM_DEFAULT[k] as number);
  for (const k of ['hunger', 'wear', 'depletion'] as const) if (typeof c?.[k] === 'boolean') o[k] = c[k]!;
  return o;
}

export function rulesFor(diff: Difficulty, custom?: Partial<CustomCfg> | null): Rules {
  if (diff !== 'custom') return PRESETS[diff] ?? NORMAL;
  const c = normCustom(custom);
  return {
    ...NORMAL,
    prices: c.prices, ores: c.ores, creatures: c.creatures, accidents: c.accidents, science: c.science, daySpeed: c.daySpeed, hunger: c.hunger,
    wear: c.wear ? NORMAL.wear : 0, depletion: c.depletion ? 1 : 0,
    // всё, что не на ползунках, слегка подстраивается под общий уровень опасности
    mega: 1, deathPenalty: c.creatures > 0 ? NORMAL.deathPenalty : 0,
  };
}

/** Короткое описание набора «Своя» для списка миров. */
export function customSummary(c: Partial<CustomCfg> | null | undefined): string {
  const n = normCustom(c), p = (v: number) => `×${+v.toFixed(2)}`;
  return `цены ${p(n.prices)}, руды ${p(n.ores)}, существа ${p(n.creatures)}, аварии ${p(n.accidents)}, наука ${p(n.science)}, день ${p(n.daySpeed)}${n.hunger ? '' : ', без голода'}${n.wear ? '' : ', без износа'}${n.depletion ? ', истощение' : ''}`;
}
