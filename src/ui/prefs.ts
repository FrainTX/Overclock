// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Настройки интерфейса и доступности → классы на <html> и CSS-переменные (стили — в ds.css).
import { settings } from '../core/settings';

export function applyUiPrefs() {
  const h = document.documentElement, s = settings;
  // «как в системе»: уважаем «уменьшить движение» в ОС
  const m = s.motion === 'auto' ? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full') : s.motion;
  h.classList.toggle('rm', m === 'off');                   // без анимаций
  h.classList.toggle('motion-reduced', m === 'reduced');   // без декоративных повторов и покачиваний
  h.classList.toggle('motion-full', m === 'full');
  h.classList.toggle('lowfx', s.lowFx);                    // без размытия стекла и свечений
  h.classList.toggle('bigtext-1', s.textSize === 1);
  h.classList.toggle('bigtext-2', s.textSize === 2);
  // меню масштабируется с высотой экрана (на 1440p и 4K не мельчит), плюс ручной «Масштаб меню»
  const auto = Math.max(1, Math.min(1.7, innerHeight / 900));
  h.style.setProperty('--ui-zoom', (auto * Math.max(0.75, Math.min(1.4, s.menuZoom || 1))).toFixed(3));
  h.classList.toggle('theme-ny', nyTheme());
  h.lang = s.lang;
}

/** Новогоднее оформление: включено вручную или по дате (1 декабря — 20 января). */
export function nyTheme(d = new Date()) {
  if (settings.theme === 'ny') return true;
  if (settings.theme === 'classic') return false;
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 20);
}

addEventListener('resize', () => applyUiPrefs());
