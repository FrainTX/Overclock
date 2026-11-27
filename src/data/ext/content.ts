// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет дополнений — агент «Контент»: предметы, цепочки, машины, исследования, 6-я эпоха «Орбита».
// Части лежат в src/data/ext/content/*.ts; здесь только сборка.
// Исследования этого пакета используют строки 300–399 (см. ROW_BASE в research.ts) — пересечений с другими пакетами нет.
import type { ExtPack } from './types';
import { ITEMS_C } from './content/items';
import { RECIPES_C } from './content/recipes';
import { BUILDINGS_C } from './content/buildings';
import { MACHINES_C } from './content/machines';
import { RESEARCH_C } from './content/research';
import { packItems, packRecipes } from './content/pack';
import { WIKI_C, CHAPTERS_C } from './content/wiki';

export const PACK: ExtPack = {
  items: ITEMS_C,
  afterItems: packItems,
  recipes: RECIPES_C,
  afterRecipes: packRecipes,
  buildings: [...BUILDINGS_C, ...MACHINES_C],
  research: RESEARCH_C,
  wiki: WIKI_C,
  chapters: CHAPTERS_C,
};
