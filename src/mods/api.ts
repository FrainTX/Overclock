// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// API модов OVERCLOCK (официальное). Мод — JSON (только данные) или ES-модуль: export default function (api) { … }.
// Всё, что мод добавляет, собирается в пакет ExtPack до того, как игра соберёт таблицы предметов, рецептов,
// построек и исследований. Поэтому моды загружаются раньше игры (src/main.ts → mods/loader.ts → app.ts).
// Документация для авторов: mods/README.md и страница «Моды» на сайте игры.
import * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import type { ExtPack, WikiTopic } from '../data/ext/types';
import type { ItemDef } from '../data/items';
import type { Recipe } from '../data/recipes';
import type { BDef } from '../data/buildings';
import type { ResearchDef } from '../data/research';

export const MOD_API_VERSION = 1;
type RGB = [number, number, number];
const hexNum = (c: string | number | undefined, d = 0x8a8a8a) => typeof c === 'number' ? c : typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : d;
const rgb = (c: string | number | RGB | undefined, d: RGB = [150, 150, 150]): RGB => Array.isArray(c) ? c : c === undefined ? d : (() => { const n = hexNum(c); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as RGB; })();

/** Предмет мода (упрощённо; недостающее заполняется). */
export interface ModItem { id: string; name: string; desc?: string; price?: number; stack?: number; fuel?: number; food?: number; icon?: ItemDef['icon']['kind']; color?: string | number | RGB; color2?: string | number | RGB; shape?: [number, number, number] }
/** Рецепт мода: машина — id постройки (или её machine). */
export interface ModRecipe { id: string; machine: string; inputs: [string, number][]; outputs: [string, number][]; time: number; alt?: boolean; note?: string }
/** Деталь модели JSON-мода: ['box', x, y, z, w, h, d, цвет] или ['cyl', x, y, z, r, длина, цвет, граней?, ось?]. Y — низ детали. */
export type ModPart = ['box', number, number, number, number, number, number, string | number] | ['cyl', number, number, number, number, number, string | number, number?, ('x' | 'y' | 'z')?];
/** Постройка мода. kind: machine (рецепты), crate, wall, lamp, floor… model — функция (JS) или список деталей (JSON). */
export interface ModBuilding extends Partial<Omit<BDef, 'model'>> { id: string; name: string; model?: ((g: GeoBuilder) => void) | ModPart[] }
export interface ModResearch extends Partial<ResearchDef> { id: string; name: string }
export interface ModWiki { id: string; title: string; text: string; icon?: [kind: 'bld' | 'item', id: string]; lead?: string }

/** Что видит мод во время игры (onStart / onTick). game — сам объект игры: нестабильно, может меняться между версиями. */
export interface ModCtx {
  toast(msg: string): void;
  readonly money: number; addMoney(n: number): void;
  give(item: string, n?: number): void;
  hasResearch(id: string): boolean;
  readonly day: number; readonly time: number;
  readonly player: { x: number; y: number; z: number };
  buildings(): { id: string; x: number; z: number; status: string; working: boolean }[];
  game: unknown;
}
export interface ModApi {
  readonly gameVersion: string; readonly apiVersion: number; readonly modId: string;
  addItem(d: ModItem): void; addRecipe(r: ModRecipe): void; addBuilding(b: ModBuilding): void; addResearch(r: ModResearch): void; addWiki(w: ModWiki): void;
  /** Модель из кода: (g) => { g.box(x, y, z, w, h, d, 0xRRGGBB); g.cyl(x, y, z, r, len, 0xRRGGBB, 12, 'y'); } */
  model(fn: (g: GeoBuilder) => void): () => THREE.BufferGeometry;
  onStart(fn: (ctx: ModCtx) => void): void;
  onTick(fn: (ctx: ModCtx, dt: number) => void): void;
  log(...a: unknown[]): void;
}
export interface ModHooks { start: [string, (ctx: ModCtx) => void][]; tick: [string, (ctx: ModCtx, dt: number) => void][] }

const ID_RE = /^[a-z0-9_]{2,48}$/;
const KINDS = new Set(['machine', 'crate', 'wall', 'lamp', 'floor', 'sell', 'lab', 'belt', 'gen', 'wind', 'battery', 'pole', 'boiler', 'drill', 'pump', 'tank', 'scrubber', 'turret']);

/** Строит API для одного мода и пакет, в который он складывает содержимое. */
export function makeApi(modId: string, hooks: ModHooks, gameVersion: string) {
  const pack: Required<Pick<ExtPack, 'items' | 'recipes' | 'buildings' | 'research' | 'wiki'>> & ExtPack = { items: [], recipes: [], buildings: [], research: [], wiki: [] };
  const counts = { items: 0, recipes: 0, buildings: 0, research: 0, wiki: 0 };
  const chk = (what: string, id: string) => { if (!ID_RE.test(id ?? '')) throw new Error(`${what}: id «${id}» — только латиница в нижнем регистре, цифры и _ (2–48 символов)`); };
  const modelOf = (m: ModBuilding['model'], w: number, d: number): (() => THREE.BufferGeometry) => {
    if (typeof m === 'function') return () => { const g = new GeoBuilder(); m(g); return g.build(); };
    const parts = Array.isArray(m) && m.length ? m : [['box', 0, 0, 0, w * 0.95, 1.2, d * 0.95, '#8a8f96'] as ModPart];
    return () => {
      const g = new GeoBuilder();
      for (const p of parts) {
        if (p[0] === 'box') g.box(p[1], p[2], p[3], p[4], p[5], p[6], hexNum(p[7]));
        else if (p[0] === 'cyl') g.cyl(p[1], p[2], p[3], p[4], p[5], hexNum(p[6]), p[7] ?? 12, p[8] ?? 'y');
      }
      return g.build();
    };
  };
  let wikiN = 0, resN = 0;
  const api: ModApi = {
    gameVersion, apiVersion: MOD_API_VERSION, modId,
    addItem(d) {
      chk('Предмет', d.id);
      pack.items.push({ id: d.id, name: d.name, desc: d.desc ?? '', weight: 1, stack: d.stack ?? 100, price: d.price ?? 10, fuel: d.fuel, food: d.food, shape: d.shape,
        icon: { kind: d.icon ?? 'box', c: rgb(d.color), c2: d.color2 !== undefined ? rgb(d.color2) : undefined } });
      counts.items++;
    },
    addRecipe(r) {
      chk('Рецепт', r.id);
      if (!r.machine || !Array.isArray(r.inputs) || !Array.isArray(r.outputs) || !(r.time > 0)) throw new Error(`Рецепт ${r.id}: нужны machine, inputs, outputs и time > 0`);
      pack.recipes.push({ id: r.id, machine: r.machine, inputs: r.inputs, outputs: r.outputs, time: r.time, alt: r.alt, note: r.note } as Recipe);
      counts.recipes++;
    },
    addBuilding(b) {
      chk('Постройка', b.id);
      const kind = b.kind ?? 'machine';
      if (!KINDS.has(kind)) throw new Error(`Постройка ${b.id}: тип «${kind}» модам недоступен`);
      const size = (b.size ?? [2, 2]) as [number, number];
      const def = { cat: 'production', desc: '', height: 1.6, price: 100, craft: [], ...b, kind, size, model: modelOf(b.model, size[0], size[1]) } as unknown as BDef;
      pack.buildings.push(def);
      counts.buildings++;
    },
    addResearch(r) {
      chk('Исследование', r.id);
      const i = resN++;
      pack.research.push({ era: 'mods', col: i % 6, row: Math.floor(i / 6), money: 500, sci: { basic: 5 }, req: [], desc: '', ...r } as ResearchDef);
      counts.research++;
    },
    addWiki(w) {
      chk('Статья', w.id);
      const i = wikiN++;
      const t: WikiTopic = { id: w.id, title: w.title, ch: 'mods', x: 2500 + (i % 3) * 140, y: 1180 + Math.floor(i / 3) * 90, icon: w.icon ?? ['svg', 'cup'], lead: w.lead ?? '', html: () => w.text };
      pack.wiki.push(t);
      counts.wiki++;
    },
    model: (fn) => () => { const g = new GeoBuilder(); fn(g); return g.build(); },
    onStart: (fn) => { hooks.start.push([modId, fn]); },
    onTick: (fn) => { hooks.tick.push([modId, fn]); },
    log: (...a) => console.log(`[мод ${modId}]`, ...a),
  };
  return { api, pack, counts };
}

/** JSON-мод: { id, name, version, items: [...], recipes: [...], buildings: [...], research: [...], wiki: [...] }. */
export function applyJson(api: ModApi, j: { items?: ModItem[]; recipes?: ModRecipe[]; buildings?: ModBuilding[]; research?: ModResearch[]; wiki?: ModWiki[] }) {
  for (const d of j.items ?? []) api.addItem(d);
  for (const r of j.recipes ?? []) api.addRecipe(r);
  for (const b of j.buildings ?? []) api.addBuilding(b);
  for (const r of j.research ?? []) api.addResearch(r);
  for (const w of j.wiki ?? []) api.addWiki(w);
}
