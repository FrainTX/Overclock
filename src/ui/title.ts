// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Логотип OVERCLOCK (0.23): «O» — тахометр, стрелка при появлении уходит в красную зону («разгон»),
// слово — раскалённый металл, под ним шкала эпох «пар → электричество → атом → термояд» с бегущей меткой.
// Свечение букв дышит вместе с костром сцены меню (переменная --heat).
import { el } from './hud';


/** Циферблат-«O»: кольцо (штрих буквы), шкала с красной зоной, стрелка. Координаты: −50…50. */
function dialSvg(): string {
  const ticks: string[] = [];
  const A0 = 135, SWEEP = 270, N = 36;
  for (let i = 0; i <= N; i++) {
    const a = ((A0 + (SWEEP * i) / N) * Math.PI) / 180;
    const major = i % 6 === 0, red = i >= N * 0.78;
    const r1 = 31, r2 = major ? 24.5 : 27.5;
    const x1 = Math.cos(a) * r1, y1 = Math.sin(a) * r1, x2 = Math.cos(a) * r2, y2 = Math.sin(a) * r2;
    ticks.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="${red ? 'td-red' : major ? 'td-maj' : 'td-min'}"/>`);
  }
  // красная зона: дуга от 78% до 100% шкалы
  const arc = (r: number, f0: number, f1: number) => {
    const a0 = ((A0 + SWEEP * f0) * Math.PI) / 180, a1 = ((A0 + SWEEP * f1) * Math.PI) / 180;
    return `M ${(Math.cos(a0) * r).toFixed(2)} ${(Math.sin(a0) * r).toFixed(2)} A ${r} ${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}`;
  };
  return `<svg viewBox="-50 -50 100 100" aria-hidden="true">
    <defs>
      <linearGradient id="tdMetal" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0" stop-color="#fff8ec"/><stop offset="0.32" stop-color="#ffe0ac"/><stop offset="0.64" stop-color="#ffb04a"/><stop offset="1" stop-color="#ff6e24"/>
      </linearGradient>
      <radialGradient id="tdFace" cx="0" cy="0" r="40" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#2a1d14"/><stop offset="0.75" stop-color="#140e0a"/><stop offset="1" stop-color="#0a0706"/>
      </radialGradient>
      <filter id="tdGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
    </defs>
    <circle r="33" fill="url(#tdFace)"/>
    <path d="${arc(29, 0.78, 1)}" class="td-zone-glow" filter="url(#tdGlow)"/>
    <path d="${arc(29, 0.78, 1)}" class="td-zone"/>
    <g class="td-ticks">${ticks.join('')}</g>
    <g class="td-needle"><path d="M -1.8 4 L 0 -30 L 1.8 4 Z"/><circle r="4.2" class="td-hub"/><circle r="1.6" class="td-pin"/></g>
    <circle r="40.5" class="td-ring" fill="none" stroke="url(#tdMetal)"/><circle r="49" class="td-edge" fill="none"/>
  </svg>`;
}

/** Шкала эпох под словом. */
function scaleSvg(): string {
  const eras = ['ПАР', 'ЭЛЕКТРИЧЕСТВО', 'АТОМ', 'ТЕРМОЯД'];
  const ticks: string[] = [];
  for (let i = 0; i <= 60; i++) { const x = (i / 60) * 1000, maj = i % 20 === 0; ticks.push(`<line x1="${x}" y1="${maj ? 0 : 5}" x2="${x}" y2="13" class="${maj ? 'ts-maj' : 'ts-min'}"/>`); }
  return `<svg viewBox="-4 -2 1008 18" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="13" x2="1000" y2="13" class="ts-base"/>${ticks.join('')}<rect class="ts-fill" x="0" y="11.5" width="1000" height="3"/></svg>
    <div class="ttl-eras">${eras.map((e) => `<span>${e}</span>`).join('')}</div>`;
}

export function titleEl(): HTMLElement {
  const t = el('div', 'ttl');
  t.setAttribute('role', 'img'); t.setAttribute('aria-label', 'OVERCLOCK — от пара до термояда');
  t.innerHTML = `
    <div class="ttl-eyebrow"><i></i>N1ks Studio представляет</div>
    <div class="ttl-row"><span class="ttl-dial">${dialSvg()}</span><span class="ttl-word" data-t="VERCLOCK">VERCLOCK</span></div>
    <div class="ttl-scale">${scaleSvg()}</div>
    <div class="ttl-ed"><svg viewBox="-12 -12 24 24" aria-hidden="true"><g>${[0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0 -10 V10 M-3 -7 L0 -4 L3 -7 M-3 7 L0 4 L3 7"/>`).join('')}</g></svg>Новогоднее обновление · 2027</div>`;

  return t;
}

/** Огонь сцены меню (0.5..1.5) подсвечивает логотип. */
export function setTitleHeat(t: HTMLElement | null, k: number) { t?.style.setProperty('--heat', k.toFixed(3)); }
