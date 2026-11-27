// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сборка всех пакетов дополнений. Порядок: world, prod, content, core, expand, energy.
import type { ExtPack } from './types';
import { PACK as WORLD } from './world';
import { PACK as PROD } from './prod';
import { PACK as CONTENT } from './content';
import { PACK as CORE } from './core';
import { PACK as EXPAND } from './expand';
import { PACK as ENERGY } from './energy';
import { PACK as BUILD } from './build';
import { PACK as TECH } from './tech';
import { PACK as SPACE } from './space';
import { PACK as AUTO } from './auto';

/** Пакеты модов игроков: их собрал загрузчик (mods/loader.ts) до запуска игры. */
const MODS = ((globalThis as unknown as { __OVERCLOCK_MODS?: ExtPack[] }).__OVERCLOCK_MODS ?? []);
export const PACKS: ExtPack[] = [WORLD, PROD, CONTENT, CORE, EXPAND, ENERGY, BUILD, TECH, SPACE, AUTO, ...MODS];
