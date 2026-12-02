// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// GeoBuilder теперь часть N1ks Engine (engine/src/render/geo.ts). Здесь — палитра материалов OVERCLOCK:
// цвет грани → класс материала (сталь, кирпич, стекло, раскалённое…) для шейдера построек.
import { setMaterialClassifier } from '@n1ks/engine';
import { matClass } from './matclass';
setMaterialClassifier(matClass);
export { GeoBuilder, type BoxOpts } from '@n1ks/engine';
