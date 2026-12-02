// N1ks Engine · интерфейс: построитель элементов и «шифр» — текст, который каждую секунду перешифровывается
// (символы быстро перебираются и застывают в новом случайном шифре; пробелы остаются пробелами).

/** Создать элемент: тег, классы, HTML внутри. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

const GLYPHS = 'ΣΞΔΛΨΩλπ∆◊¤§‡†01{}[]<>#%&@$*/\\\\|=+?!ʘ⌬⍟⎔ᚠᛟ';
const rnd = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** Элемент-шифр для текста text. Анимация живёт, пока элемент в документе; скрытый — не крутится. */
export function cipherEl(text: string, cls = 'cipher', label = 'Название зашифровано', tip = 'Название — шифр, меняется каждую секунду'): HTMLElement {
  const root = document.createElement('span');
  root.className = cls; root.setAttribute('aria-label', label); root.title = tip;
  const cells = [...text].map((ch) => { const s = document.createElement('span'); s.className = ch === ' ' ? 'cz sp' : 'cz'; s.textContent = ch === ' ' ? ' ' : rnd(); root.append(s); return s; });
  let timer = 0;
  const tick = () => {
    if (root.isConnected && root.offsetParent === null) return;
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
