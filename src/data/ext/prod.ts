// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет дополнений — агент «Производство»: качество, Mk IV–V, ГЭС, термояд, дирижабль, контроллер.
// Исследования этого пакета используют свои строки дерева (см. ROW_BASE в research.ts) — пересечений с другими пакетами нет.
// Части — в папке prod/: quality.ts (варианты ★/★★), tiers.ts (Mk IV/V), energy.ts (ГЭС, термояд), airship.ts, wiki.ts.
// Логика — в game/factory.ts (качество в машинах, ГЭС, fuelOnly, контроллер v2), game/transport.ts (полёт), net/link.ts, ui/panels.ts.
import type { ExtPack } from './types';
import { addQuality } from './prod/quality';
import { addTiers, TIER_RESEARCH } from './prod/tiers';
import { ENERGY_BUILDINGS, ENERGY_ITEMS, ENERGY_RECIPES, ENERGY_RESEARCH } from './prod/energy';
import { AIRSHIP, AIRSHIP_RESEARCH } from './prod/airship';
import { PROD_WIKI } from './prod/wiki';

export const PACK: ExtPack = {
  items: [...ENERGY_ITEMS],
  afterItems: addQuality,
  recipes: [...ENERGY_RECIPES],
  buildings: [...ENERGY_BUILDINGS, AIRSHIP],
  afterBuildings: addTiers,
  research: [...ENERGY_RESEARCH, AIRSHIP_RESEARCH, ...TIER_RESEARCH],
  wiki: PROD_WIKI,
  chapters: [{ id: 'prod', name: 'Глубина производства', color: '#d6a8ff', note: 'Качество, Mk IV–V, энергия, программы' }],
};
