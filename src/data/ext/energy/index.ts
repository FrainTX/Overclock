// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Энергетика» (0.19): огромные станции с пультом внутри — сверхкритический энергоблок, ПГУ, ГАЭС;
// исследования энергоэффективности и справка.
import type { ExtPack } from '../types';
import { SCPP } from './scpp';
import { CCGT } from './ccgt';
import { PHES, PHES_RES } from './phes';
import { HEAT_REC, GAS_REC, DISPATCH } from './small';
import { RESEARCH_E } from './research';
import { WIKI_E, CHAPTERS_E } from './wiki';

export const PACK: ExtPack = { buildings: [SCPP, CCGT, PHES, PHES_RES, HEAT_REC, GAS_REC, DISPATCH], research: RESEARCH_E, wiki: WIKI_E, chapters: CHAPTERS_E };
