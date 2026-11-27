// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Общий «разъём» для дополнений: каждый пакет (world, prod, content, core) живёт в своём файле
// и не правит большие таблицы. Здесь — только типы, без значений (никаких циклов импорта).
import type { ItemDef } from '../items';
import type { Recipe } from '../recipes';
import type { ResearchDef } from '../research';
import type { BDef } from '../buildings';

export interface WikiHelpers { itemL: (id: string, n?: number) => string; bldL: (id: string) => string; lnk: (kind: string, id: string, text: string) => string }
export interface WikiTopic {
  /** id темы (уникальный) */ id: string; title: string;
  /** глава карты знаний: basics | factory | money | power | chem | danger | move | modern | (новая из chapters) */ ch: string;
  /** позиция узла на карте знаний (схема 2800×1500, отсчёт от -200,-100) */ x: number; y: number;
  icon: ['bld' | 'item' | 'svg', string]; lead: string;
  html: (h: WikiHelpers) => string;
  /** связи: [откуда, куда, почему] */ links?: [string, string, string][];
}
export interface ExtPack {
  items?: ItemDef[];
  /** вызывается после сборки ITEMS (например, сгенерировать варианты предметов) */
  afterItems?: (ITEMS: Record<string, ItemDef>) => void;
  recipes?: Recipe[];
  afterRecipes?: (RECIPES: Recipe[], ITEMS: Record<string, ItemDef>) => void;
  buildings?: BDef[];
  /** после регистрации всех построек: можно строить тиры от существующих (BUILDINGS уже полон) */
  afterBuildings?: (BUILDINGS: Record<string, BDef>, def: (d: BDef) => void) => void;
  research?: ResearchDef[];
  wiki?: WikiTopic[];
  chapters?: { id: string; name: string; color: string; note: string }[];
}
