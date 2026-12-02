// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Настройки игрока (localStorage — это удобства конкретного браузера, не сейв мира).
export type Preset = 'auto' | 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type Level = Exclude<Preset, 'auto' | 'custom'>;
import { DEFAULT_LOOK, type Look } from '../render/character';
import { ATMOS_DEFAULTS, type AtmosOpts } from '../game/atmos';

/** Подробные параметры графики. Пресет — это просто набор этих значений; любое ручное изменение → «Своя». */
export interface Gfx {
  radius: number;       // дальность прорисовки, чанков (по 32 м)
  fog: number;          // дальность тумана, множитель 0.6..1.6
  res: number;          // разрешение рендера, % от экрана
  shadow: number;       // размер карты теней (0 — выкл.)
  shadowDist: number;   // радиус области теней, м
  shadowSoft: 'hard' | 'pcf' | 'soft';
  propShadows: boolean; // тени от деревьев и камней
  aniso: number;        // анизотропная фильтрация
  grass: number;        // густота травы и цветов 0..1
  particles: number;    // частицы (пыль, искры, дым) 0..2
  precip: number;       // плотность осадков 0..1
  lights: number;       // динамические огни (фонари) 0..8
  aa: boolean;          // MSAA-сглаживание (после перезапуска)
  detail: number;       // материалы построек и земли: 0 — простые, 1 — фактуры, 2 — фактуры с рельефом
  post: number;         // постобработка: 0 — выкл, 1 — кино (тона, свечение, цвет, SMAA), 2 — кино + затенение в углах (AO)
}

/** Сцена главного меню (категория «Сцена меню»). */
export interface MenuSceneOpts {
  time: 'night' | 'twilight';
  weather: 'clear' | 'snow' | 'heavy' | 'blizzard';
  aurora: boolean;
  fire: number;      // сила костра 0.3..1.5
  wind: number;      // ветер 0..1.5
  motion: boolean;   // покачивание камеры
  sound: boolean;    // звуки костра и ветра
  music: boolean;    // музыка в меню
}
export const MENU_SCENE_DEFAULTS: MenuSceneOpts = { time: 'night', weather: 'snow', aurora: true, fire: 1, wind: 0.6, motion: true, sound: true, music: true };

export interface Settings {
  preset: Preset; gfx: Gfx; autoFps: number;
  volume: number; music: number; sfx: number;
  /** Громкость: интерфейс, окружение (ветер, дождь), персонажи (шаги, голоса), интро, звук сцены меню. */
  volUi: number; volAmb: number; volChars: number; volIntro: number; volScene: number;
  sens: number; invertY: boolean; camLock: boolean;
  /** Чувствительность камеры на геймпаде. */ padSens: number;
  /** Интерфейс и доступность: масштаб меню, крупный текст (0..2), анимации, облегчённые эффекты, язык. */
  menuZoom: number; textSize: number; motion: 'auto' | 'full' | 'reduced' | 'off'; lowFx: boolean; lang: 'ru';
  /** Оформление: «авто» — новогоднее с 1 декабря по 20 января, иначе обычное. */ theme: 'auto' | 'ny' | 'classic';
  /** вид от первого лица (клавиша V) */ firstPerson: boolean;
  fov: number; sprintFov: boolean; shake: number; fpsCap: number;
  bright: number; contrast: number; sat: number; uiScale: number; showFps: boolean;
  keys: Record<string, string>; look: Look;
  menuScene: MenuSceneOpts;
  /** Время суток и погода, которые видит игрок (на игру и других игроков не влияют). */
  atmos: AtmosOpts;
}

export const ACTIONS: [id: string, label: string, def: string][] = [
  ['forward', 'Вперёд', 'KeyW'], ['back', 'Назад', 'KeyS'], ['left', 'Влево', 'KeyA'], ['right', 'Вправо', 'KeyD'],
  ['jump', 'Прыжок', 'Space'], ['sprint', 'Бег', 'ShiftLeft'], ['inventory', 'Инвентарь', 'KeyE'],
  ['build', 'Меню строительства', 'KeyB'], ['rotate', 'Повернуть постройку', 'KeyR'], ['interact', 'Открыть машину', 'KeyF'], ['remove', 'Режим сноса', 'KeyX'], ['blueprint', 'Чертёж участка: копировать / библиотека', 'KeyC'], ['paymode', 'Оплата: деньги/материалы', 'KeyT'], ['research', 'Исследования', 'KeyN'], ['levelUp', 'Этаж выше (стройка)', 'PageUp'], ['levelDown', 'Этаж ниже (стройка)', 'PageDown'], ['map', 'Карта', 'KeyM'], ['market', 'Рынок и банк', 'KeyK'], ['achievements', 'Достижения и статистика', 'KeyJ'], ['horn', 'Гудок (за рулём)', 'KeyG'],
  ['view', 'Вид от первого лица / со стороны', 'KeyV'], ['console', 'Пульт станции на весь экран', 'KeyQ'], ['wiki', 'Энциклопедия', 'KeyH'], ['debug', 'Отладочная информация', 'F3'],
];

export const PRESETS: Record<Level, { name: string } & Gfx> = {
  low: { name: 'Низкие', radius: 4, fog: 1, res: 60, shadow: 0, shadowDist: 50, shadowSoft: 'hard', propShadows: false, aniso: 1, grass: 0.3, particles: 0.5, precip: 0.4, lights: 2, aa: false, detail: 0, post: 0 },
  medium: { name: 'Средние', radius: 6, fog: 1, res: 85, shadow: 1024, shadowDist: 60, shadowSoft: 'pcf', propShadows: true, aniso: 4, grass: 0.7, particles: 1, precip: 0.8, lights: 6, aa: false, detail: 1, post: 0 },
  high: { name: 'Высокие', radius: 8, fog: 1, res: 100, shadow: 2048, shadowDist: 70, shadowSoft: 'pcf', propShadows: true, aniso: 8, grass: 1, particles: 1, precip: 1, lights: 8, aa: false, detail: 2, post: 1 },
  ultra: { name: 'Ультра', radius: 11, fog: 1.1, res: 100, shadow: 4096, shadowDist: 100, shadowSoft: 'soft', propShadows: true, aniso: 16, grass: 1, particles: 1.5, precip: 1, lights: 8, aa: true, detail: 2, post: 2 },
};
export const PRESET_ORDER: Level[] = ['low', 'medium', 'high', 'ultra'];
export function gfxOf(level: Level): Gfx { const { name: _n, ...g } = PRESETS[level]; return g; }
/** Уровень, который сейчас выбрал автоподбор (игра обновляет; меню показывает его значения). */
export const autoState = { level: 'medium' as Level };
/** Действующие параметры графики с учётом пресета/автоподбора. */
export function curGfx(): Gfx {
  if (settings.preset === 'custom') return settings.gfx;
  return gfxOf(settings.preset === 'auto' ? autoState.level : settings.preset);
}

const KEY = 'overclock.settings.v1';
function defaults(): Settings {
  return {
    preset: 'auto', gfx: gfxOf('medium'), autoFps: 50,
    padSens: 1, menuZoom: 1, textSize: 0, motion: 'auto', lowFx: false, lang: 'ru', theme: 'auto',
    volume: 0.7, music: 0.5, sfx: 1, volUi: 0.8, volAmb: 0.8, volChars: 1, volIntro: 0.9, volScene: 0.8, sens: 1, invertY: false, camLock: false, firstPerson: false,
    fov: 62, sprintFov: true, shake: 1, fpsCap: 0, bright: 1, contrast: 1, sat: 1, uiScale: 1, showFps: false,
    keys: Object.fromEntries(ACTIONS.map(([id, , d]) => [id, d])), look: { ...DEFAULT_LOOK },
    menuScene: { ...MENU_SCENE_DEFAULTS },
    atmos: { ...ATMOS_DEFAULTS },
  };
}
export function loadSettings(): Settings {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw); return { ...d, ...s, gfx: { ...d.gfx, ...(s.gfx ?? {}) }, keys: { ...d.keys, ...(s.keys ?? {}) }, look: { ...d.look, ...(s.look ?? {}) }, menuScene: { ...d.menuScene, ...(s.menuScene ?? {}) }, atmos: { ...d.atmos, ...(s.atmos ?? {}) } }; }
  } catch { /* хранилище недоступно — работаем с настройками по умолчанию */ }
  return d;
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* игнорируем */ }
}
export const settings: Settings = loadSettings();

export function keyName(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const m: Record<string, string> = { Space: 'Пробел', ShiftLeft: 'Shift', ShiftRight: 'Shift (пр.)', ControlLeft: 'Ctrl', AltLeft: 'Alt', Tab: 'Tab', Enter: 'Enter' };
  return m[code] ?? code;
}
