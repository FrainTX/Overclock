// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Большие станции с пультом внутри (пакет «Энергетика»): подвижные части, рычаги и приборы прямо в постройке.
// Только типы и общие помощники — без зависимостей от game/* (данные не тянут движок).
import type * as THREE from 'three';

export type V3 = [number, number, number];

/** Минимум полей постройки, который нужен станции (настоящий тип — Bld в game/factory). */
export interface PlantBld {
  uid: number; x: number; z: number; y: number; cx: number; cz: number; rot: number; w: number; d: number;
  cfg: Record<string, any>; fuelBuf: Record<string, number>; fuel: number; out: number; hp: number;
  working: boolean; wants: boolean; load: number; status: string;
  /** потребление станции (ГАЭС в насосном режиме), кВт */ dem?: number;
  /** сводка своей электросети (только у диспетчерской) */ dispNet?: { supply: number; demand: number; dP: number[]; shed: number; stored: number; cap: number; gens: [string, number][]; avail: number };
}

/** Подвижная часть: поза задаётся функцией от состояния станции (не от времени работы, как у anims). */
export interface DynPart {
  geo: () => THREE.BufferGeometry;
  /** точка крепления в локальных координатах постройки (ось вращения проходит через неё) */ at: V3;
  axis?: 'x' | 'y' | 'z';
  /** ход: смещение в крайней точке (pose[1] = 0..1) */ move?: V3;
  /** светящаяся часть (лампа-индикатор, пламя, экран): материал свечения */ glow?: boolean;
  /** анимировать и издалека (до 160 м): лопасти, кран, факел над трубой */ far?: boolean;
  /** [угол, рад; доля хода 0..1; видна ли] */ pose: (b: PlantBld, t: number) => number | [number, number?, boolean?];
}

/** Орган управления в постройке: подходите и нажимаете F. Ручка — отдельная DynPart с тем же id. */
export interface Control {
  id: string; at: V3; label: string;
  /** что произойдёт по F (подсказка) */ hint: (b: PlantBld) => string;
}

/** Экран мнемосхемы: холст рисуется, когда игрок рядом (2 раза в секунду). */
export interface Screen { at: V3; rotY: number; w: number; h: number; draw: (g: CanvasRenderingContext2D, b: PlantBld, W: number, H: number, t: number) => void }

/** Что станция видит из сети и окружения на каждом такте. */
export interface PlantIO {
  /** сети нужна энергия (есть потребители или незаряженные накопители) */ want: boolean;
  /** доля мощности, которую сеть забирает (0..1) */ load: number;
  /** выработка и потребление всей сети на прошлом такте, кВт (без этой станции) */ supply: number; demand: number;
  /** взять единицу топлива из буфера в b.fuel; false — пусто */ takeFuel: () => boolean;
  /** взять жидкость из трубы сзади, вернуть сколько взято */ pull: (fluid: string, litres: number) => number;
  /** множитель расхода топлива сложности */ fuelMul: number;
  /** верхний бассейн ГАЭС (если связан): уровень 0..1 и перепад высот, м */ res?: { b: PlantBld; head: number } | null;
  /** вода рядом (для ГАЭС — нижний бьеф) */ wet: boolean;
  /** звук и частицы */ fx: (kind: 'steam' | 'spark' | 'click' | 'alarm' | 'clunk' | 'smoke', lx: number, ly: number, lz: number) => void;
}

/** Цвет кнопки или лампы на экранном пульте. */
export type ConsoleCol = 'green' | 'blue' | 'red' | 'yellow' | 'white' | 'black' | 'orange';
/** Прибор или орган экранного пульта (окно на весь экран). Нажатие вызывает тот же act, что рычаг в постройке. */
export type ConsoleItem =
  | { t: 'lever'; id: string; label: string; on: (b: PlantBld) => boolean; knob?: ConsoleCol; note?: string }
  | { t: 'button'; id: string; label: string; col: ConsoleCol; lamp?: (b: PlantBld, t: number) => boolean; note?: string }
  /** аварийный грибок под откидной крышкой: первый клик поднимает крышку, второй — жмёт */
  | { t: 'estop'; id: string; label: string }
  /** поворотный переключатель: позиции подписаны; щелчок по позиции жмёт step[0]/step[1] нужное число раз (или cycle по кругу) */
  | { t: 'rotary'; label: string; names: string[]; pos: (b: PlantBld) => number; step?: [down: string, up: string]; cycle?: string }
  | { t: 'gauge'; label: string; unit: string; max: number; v: (b: PlantBld) => number; red?: number; dec?: number }
  | { t: 'sync'; label: string; ang: (b: PlantBld) => number; ok: (b: PlantBld) => boolean; on: (b: PlantBld) => boolean }
  | { t: 'lamp'; label: string; col: ConsoleCol; on: (b: PlantBld, t: number) => boolean }
  | { t: 'bar'; label: string; unit: string; max: number; v: (b: PlantBld) => number; red?: number }
  /** цифровое табло (семисегментное) */
  | { t: 'digit'; label: string; v: (b: PlantBld) => string };
export interface ConsoleSpec {
  /** панели пульта слева направо: приборы сверху, органы управления снизу */
  sections: { title: string; items: ConsoleItem[] }[];
  /** табло сигнализации: [надпись, горит] — мигает до квитирования */
  alarms?: (b: PlantBld) => [string, boolean][];
  /** самописцы: что записывать раз в секунду (5 минут истории) */
  trends?: { label: string; unit: string; max: number; col: string; v: (b: PlantBld) => number }[];
  /** подсказка «порядок пуска» сбоку */
  steps?: [label: string, done: (b: PlantBld) => boolean][];
  /** диспетчерская: список станций своей сети с кнопкой «открыть пульт» */
  remote?: boolean;
}

export interface PlantSpec {
  /** экранный пульт на весь экран (все рычаги, приборы и мониторы сразу) */
  console?: ConsoleSpec;
  parts: DynPart[];
  controls: Control[];
  screens?: Screen[];
  /** принимает твёрдое топливо конвейером/вручную (как угольная ТЭС) */ fuel?: string[];
  /** топливо по трубе сзади */ fluid?: [fluid: string, litresPerSec: number];
  /** белый пар (градирня): точки выхода в локальных координатах */ vapor?: V3[];
  /** напорный водовод к верхнему бассейну ГАЭС: точка на станции и точка на бассейне (локальные) */ link?: { at: V3; resAt: V3 };
  /** такт станции: выставляет b.out (выработка, кВт), b.dem (потребление), b.working, b.status */
  tick: (b: PlantBld, dt: number, io: PlantIO) => void;
  /** нажатие на орган управления; вернуть сообщение игроку (или null) */
  act: (b: PlantBld, id: string, io: PlantIO) => string | null;
  /** короткое состояние для панели и подсказки */
  info: (b: PlantBld) => string[];
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Плавное приближение значения к цели со скоростью rate в секунду. */
export const approach = (v: number, target: number, rate: number, dt: number) => v + clamp(target - v, -rate * dt, rate * dt);
export { clamp };
