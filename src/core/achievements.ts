// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Достижения: общие для всех миров (хранятся в браузере), открывают косметику инженера.
export interface AchCtx {
  gathered: (id: string) => number; produced: (id: string) => number; built: (id: string) => number; builtTotal: number;
  sold: number; money: number; kills: number; repairs: number; deaths: number; lairs: number;
  research: (id: string) => boolean; working: (kind: string) => boolean; flags: Record<string, boolean>; megaStage: number; difficulty: string;
  /** сколько исследований изучено */ researchN: number;
}
export interface Ach { id: string; name: string; desc: string; reward?: string; check: (c: AchCtx) => boolean }

const ingots = ['iron_ingot', 'copper_ingot', 'tin_ingot', 'bronze_ingot', 'steel_ingot'];
const ores = ['iron_ore', 'copper_ore', 'tin_ore', 'coal', 'stone', 'clay', 'uranium_ore'];
export const ACHIEVEMENTS: Ach[] = [
  { id: 'first_wood', name: 'Первые брёвна', desc: 'Срубите первое дерево.', check: (c) => c.gathered('wood') > 0 },
  { id: 'first_ingot', name: 'Металлург', desc: 'Выплавьте первый слиток.', check: (c) => ingots.some((i) => c.produced(i) > 0) },
  { id: 'miner', name: 'Горняк', desc: 'Добудьте буром 1000 единиц руды и угля.', check: (c) => ores.reduce((s, i) => s + c.produced(i), 0) >= 1000 },
  { id: 'smelter', name: 'Литейный цех', desc: 'Выплавьте 1000 слитков.', check: (c) => ingots.reduce((s, i) => s + c.produced(i), 0) >= 1000 },
  { id: 'steam_age', name: 'Век пара', desc: 'Изучите паровую энергию.', check: (c) => c.research('steam_power') },
  { id: 'electric', name: 'Да будет ток', desc: 'Постройте паровой генератор.', check: (c) => c.built('steam_gen') > 0 },
  { id: 'chemist', name: 'Химик', desc: 'Изучите химию.', check: (c) => c.research('chemistry') },
  { id: 'modern', name: 'Новое время', desc: 'Откройте современную эпоху (сталеварение).', check: (c) => c.research('steelmaking') },
  { id: 'builder', name: 'Строитель', desc: 'Поставьте 100 построек.', check: (c) => c.builtTotal >= 100 },
  { id: 'megabuilder', name: 'Промышленный гигант', desc: 'Поставьте 1000 построек.', check: (c) => c.builtTotal >= 1000 },
  { id: 'tycoon', name: 'Торговец', desc: 'Заработайте на продажах $100 000.', check: (c) => c.sold >= 100000 },
  { id: 'millionaire', name: 'Миллионер', desc: 'Держите на счету $1 000 000.', reward: 'Цилиндр', check: (c) => c.money >= 1000000 },
  { id: 'banker', name: 'Кредитная история', desc: 'Возьмите кредит и полностью погасите его.', reward: 'Монокль', check: (c) => !!c.flags.loanRepaid },
  { id: 'hunter', name: 'Охотник', desc: 'Одолейте 50 существ.', check: (c) => c.kills >= 50 },
  { id: 'exterminator', name: 'Зачистка', desc: 'Разрушьте логово существ.', check: (c) => c.lairs > 0 },
  { id: 'survivor', name: 'Не в этот раз', desc: 'Погибните впервые. Бывает.', check: (c) => c.deaths > 0 },
  { id: 'mechanic', name: 'Механик', desc: 'Проведите 25 ремонтов.', reward: 'Маска сварщика', check: (c) => c.repairs >= 25 },
  { id: 'driver', name: 'Водитель', desc: 'Постройте паромобиль, джип или машину с баком.', check: (c) => c.built('steamcar') + c.built('jeep') + c.built('car_suv') + c.built('car_sport') + c.built('car_hyper') > 0 },
  { id: 'railway', name: 'Железнодорожник', desc: 'Пустите паровоз.', check: (c) => c.built('locomotive') > 0 },
  { id: 'flyer', name: 'Небо зовёт', desc: 'Взлетите на реактивном ранце.', reward: 'Лётный шлем и реактивный ранец', check: (c) => !!c.flags.flew },
  { id: 'storm', name: 'Буревестник', desc: 'Переживите грозу под открытым небом.', check: (c) => !!c.flags.storm },
  { id: 'nuclear', name: 'Мирный атом', desc: 'Запустите атомный реактор.', check: (c) => c.working('reactor') },
  { id: 'teleport', name: 'Мгновенное перемещение', desc: 'Воспользуйтесь телепортом.', check: (c) => !!c.flags.teleported },
  { id: 'liftoff', name: 'Поехали!', desc: 'Выполните первую миссию Центра управления полётами.', check: (c) => !!c.flags.sp_any },
  { id: 'tech500', name: 'Пятьсот открытий', desc: 'Изучите 500 исследований.', check: (c) => c.researchN >= 500 },
  { id: 'pitstop', name: 'Пит-стоп', desc: 'Заправьте машину на автозаправке.', check: (c) => !!c.flags.refuel },
  { id: 'v300', name: 'Триста!', desc: 'Разгонитесь на машине до 300 км/ч.', check: (c) => !!c.flags.v300 },
  { id: 'mega1', name: 'Первый камень', desc: 'Завершите первую стадию мегапроекта.', check: (c) => c.megaStage >= 1 },
  { id: 'victory', name: 'OVERCLOCK', desc: 'Запустите ускоритель «Оверклок» — пройдите игру.', reward: 'Плащ победителя', check: (c) => c.megaStage >= 5 },
  { id: 'hardcore_win', name: 'Железная воля', desc: 'Пройдите игру на хардкоре.', check: (c) => c.megaStage >= 5 && c.difficulty === 'hardcore' },
];
/** Косметика, которую открывают достижения: «группа:значение» → id достижения. */
export const LOOK_LOCKS: Record<string, string> = {
  'hat:tophat': 'millionaire', 'face:monocle': 'banker', 'hat:welder': 'mechanic', 'hat:aviator': 'flyer', 'back:jetpack': 'flyer', 'back:cape': 'victory',
};

const KEY = 'overclock.ach.v1';
function load(): Record<string, number> { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } }
let cache: Record<string, number> | null = null;
export const achDone = (): Record<string, number> => (cache ??= load());
export function achUnlock(id: string): boolean {
  const d = achDone();
  if (d[id]) return false;
  d[id] = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* хранилище недоступно */ }
  return true;
}
/** Костюмы эпох: открываются, когда в любом мире изучено первое исследование эпохи. */
const ERA_KEY = 'overclock.eras.v1';
export const OUTFIT_ERA: Record<string, [string, string]> = { labcoat: ['elec', 'Электричество'], hazmat: ['chem', 'Нефть и химия'], exo: ['modern', 'Современность'] };
export function erasReached(): Record<string, number> { try { return JSON.parse(localStorage.getItem(ERA_KEY) ?? '{}'); } catch { return {}; } }
export function markEra(era: string): boolean {
  const d = erasReached(); if (d[era]) return false;
  d[era] = Date.now(); try { localStorage.setItem(ERA_KEY, JSON.stringify(d)); } catch { /* хранилище недоступно */ }
  return true;
}
/** Заблокирована ли косметика (группа, значение). Возвращает название достижения или null. */
export function lookLocked(group: string, value: string): string | null {
  if (group === 'outfit' && OUTFIT_ERA[value]) return erasReached()[OUTFIT_ERA[value][0]] ? null : `эпоха «${OUTFIT_ERA[value][1]}»`;
  const a = LOOK_LOCKS[group + ':' + value];
  if (!a || achDone()[a]) return null;
  return ACHIEVEMENTS.find((x) => x.id === a)?.name ?? a;
}
