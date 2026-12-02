// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Название обновления шифром (анимация — N1ks Engine, engine/src/ui/dom.ts). То же делает сайт (site/main.js, .cipher).
import { cipherEl as engineCipher } from '@n1ks/engine';
export const RELEASE_TITLE = 'Своё ядро';
export function cipherEl(text = RELEASE_TITLE, cls = 'cipher'): HTMLElement {
  return engineCipher(text, cls, 'Название обновления зашифровано', 'Название обновления — шифр, меняется каждую секунду');
}
