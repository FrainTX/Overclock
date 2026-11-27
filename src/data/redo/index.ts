// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Переделанные модели построек: что здесь указано (model, glow, spin, anims, smoke, height), подменяет
// исходное определение при регистрации (buildings.ts → def). Улучшенные версии (Mk II–V) копируют уже
// новую модель. Разбито по категориям.
import type { BDef } from '../buildings';
import { STEAM } from './steam';
import { LOGI } from './logi';
import { ENERGY } from './energy';
import { FLUIDS } from './fluids';
import { PROD1 } from './prod1';
import { PROD2 } from './prod2';
import { PROD3 } from './prod3';
import { BASE } from './base';
import { DEFENSE } from './defense';
import { TRANSPORT } from './transport';
import { TOP } from './top';
import { BOILER2 } from './boiler2';


export const REDO: Record<string, Partial<BDef>> = {
  // котёл Mk II: два барабана (старый проход в buildings.ts перекрашивал обычный котёл)
  ...STEAM, ...LOGI, ...ENERGY, ...FLUIDS, ...PROD1, ...PROD2, ...PROD3, ...BASE, ...DEFENSE, ...TRANSPORT, ...TOP, ...BOILER2 };
