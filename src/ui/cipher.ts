// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Название обновления шифром: каждую секунду перешифровывается — символы быстро перебираются и
// застывают в новом случайном шифре. Пробелы остаются пробелами, длина — как у настоящего названия.
// То же самое делает сайт (site/main.js, класс .cipher).
export const RELEASE_TITLE = 'Тысяча открытий';
const GLYPHS = 'ΣΞΔΛΨΩλπ∆◊¤§‡†01{}[]<>#%&@$*/\\|=+?!ʘ⌬⍟⎔ᚠᛟ';
const rnd = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** Элемент-шифр для названия text. Анимация живёт, пока элемент в документе. */
export function cipherEl(text = RELEASE_TITLE, cls = 'cipher'): HTMLElement {
  const root = document.createElement('span');
  root.className = cls; root.setAttribute('aria-label', 'Название обновления зашифровано'); root.title = 'Название обновления — шифр, меняется каждую секунду';
  const cells = [...text].map((ch) => { const s = document.createElement('span'); s.className = ch === ' ' ? 'cz sp' : 'cz'; s.textContent = ch === ' ' ? ' ' : rnd(); root.append(s); return s; });
  let timer = 0;
  const tick = () => {
    if (root.isConnected && root.offsetParent === null) return;   // скрыт (меню спрятано во время игры) — не крутим
    if (!root.isConnected) { if (timer) clearInterval(timer); timer = 0; setTimeout(() => { if (root.isConnected && !timer) timer = window.setInterval(tick, 1000); }, 2000); return; }
    cells.forEach((s, i) => {
      if (s.classList.contains('sp')) return;
      const start = performance.now() + i * 28, end = start + 320 + Math.random() * 120;
      s.classList.add('flip');
      const step = () => { const now = performance.now(); if (now < start) { requestAnimationFrame(step); return; } s.textContent = rnd(); if (now < end) requestAnimationFrame(step); else s.classList.remove('flip'); };
      requestAnimationFrame(step);
    });
  };
  timer = window.setInterval(tick, 1000);
  return root;
}
