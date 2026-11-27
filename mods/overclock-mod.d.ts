// Типы API модов OVERCLOCK (apiVersion 1). Подключите в редакторе: /// <reference path="./overclock-mod.d.ts" />
// Мод — ES-модуль: export default function (api: OverclockModApi) { … }  или JSON с полями items/recipes/buildings/research/wiki.
// © N1ks Studio. Типы можно свободно использовать в своих модах.

type RGB = [number, number, number];
type Color = string | number | RGB;            // '#7d858f', 0x7d858f или [125, 133, 143]
type Stack = [itemId: string, count: number];

interface ModItem {
  id: string; name: string; desc?: string;
  price?: number;                               // базовая цена продажи
  stack?: number;                               // максимум в слоте (по умолчанию 100)
  fuel?: number;                                // секунды горения в топке
  food?: number;                                // сытость при съедании
  icon?: 'chunk' | 'log' | 'drop' | 'pile' | 'ingot' | 'plate' | 'rod' | 'gear' | 'brick' | 'plank' | 'pipe' | 'frame' | 'mech' | 'wire' | 'coil' | 'bulb' | 'cell' | 'core' | 'box';
  color?: Color; color2?: Color;
  shape?: [w: number, h: number, d: number];    // размер на конвейере, м
}
interface ModRecipe { id: string; machine: string; inputs: Stack[]; outputs: Stack[]; time: number; alt?: boolean; note?: string }

/** Построитель модели: y — низ детали, x/z — центр. Цвета — 0xRRGGBB. */
interface Geo {
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, o?: { rotY?: number; rotX?: number; rotZ?: number; taper?: number; cy?: boolean }): Geo;
  cyl(x: number, y: number, z: number, r: number, len: number, color: number, sides?: number, axis?: 'x' | 'y' | 'z'): Geo;
  blob(x: number, y: number, z: number, r: number, color: number): Geo;
}
type ModPart = ['box', number, number, number, number, number, number, Color] | ['cyl', number, number, number, number, number, Color, number?, ('x' | 'y' | 'z')?];

interface ModBuilding {
  id: string; name: string; desc?: string;
  cat?: 'production' | 'logistics' | 'power' | 'struct' | 'mining' | 'fluids' | 'defense' | 'trade' | 'logic' | 'plants' | 'transport';
  kind?: 'machine' | 'crate' | 'wall' | 'lamp' | 'floor' | 'sell' | 'lab' | 'gen' | 'wind' | 'battery' | 'pole' | 'boiler' | 'drill' | 'pump' | 'tank' | 'scrubber' | 'turret';
  size?: [w: number, d: number];                // клетки
  height?: number; price?: number; craft?: Stack[]; hp?: number;
  power?: 'elec' | 'steam' | 'fuel'; kw?: number; // потребление (машины) или выработка (gen/wind)
  outI?: number;                                // клетка выхода вдоль передней стороны
  machine?: string;                             // какие рецепты делает (по умолчанию — свой id)
  model?: ((g: Geo) => void) | ModPart[];
  spin?: { geo: () => unknown; at: [number, number, number]; axis: 'x' | 'y' | 'z'; speed: number };
  [extra: string]: unknown;                     // остальные поля BDef (для опытных авторов)
}
interface ModResearch {
  id: string; name: string; desc?: string; money?: number;
  sci?: Partial<Record<'basic' | 'mech' | 'elec' | 'chem' | 'heavy' | 'modern' | 'space', number>>;
  req?: string[]; buildings?: string[]; recipes?: string[];
  era?: string;                                 // вкладка; по умолчанию «Моды»
  col?: number; row?: number;
  bonus?: { machineSpeed?: number; labSpeed?: number; priceMul?: number; powerEff?: number; fuelEff?: number; cleanEff?: number; genBoost?: number; megaCut?: number; wearCut?: number; speed?: number; slots?: number };
}
interface ModWiki { id: string; title: string; text: string; lead?: string; icon?: ['bld' | 'item', string] }

interface ModCtx {
  toast(msg: string): void;
  readonly money: number; addMoney(n: number): void;
  give(item: string, n?: number): void;
  hasResearch(id: string): boolean;
  readonly day: number; readonly time: number;
  readonly player: { x: number; y: number; z: number };
  buildings(): { id: string; x: number; z: number; status: string; working: boolean }[];
  /** объект игры целиком — нестабильно, может меняться между версиями */
  game: unknown;
}

interface OverclockModApi {
  readonly gameVersion: string; readonly apiVersion: 1; readonly modId: string;
  addItem(d: ModItem): void;
  addRecipe(r: ModRecipe): void;
  addBuilding(b: ModBuilding): void;
  addResearch(r: ModResearch): void;
  addWiki(w: ModWiki): void;
  model(fn: (g: Geo) => void): () => unknown;
  /** после входа в мир */ onStart(fn: (ctx: ModCtx) => void): void;
  /** 20 раз в секунду (такт симуляции) */ onTick(fn: (ctx: ModCtx, dt: number) => void): void;
  log(...a: unknown[]): void;
}
