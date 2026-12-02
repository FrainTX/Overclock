// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Знаки заставки: N1ks Engine («прецизионное ядро») и N1ks Studio (неоновая рамка, N с единицей, цветок).

/** N1ks Engine: кольцо из 48 делений, буква N из трёх граней (объём — светлая/тёмная грань), точка света. */
export function engineMark(): string {
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2 - Math.PI / 2, long = i % 4 === 0;
    const r0 = long ? 50 : 53, r1 = 58;
    return `<line class="em-tick" style="--i:${i}" x1="${(60 + Math.cos(a) * r0).toFixed(2)}" y1="${(60 + Math.sin(a) * r0).toFixed(2)}" x2="${(60 + Math.cos(a) * r1).toFixed(2)}" y2="${(60 + Math.sin(a) * r1).toFixed(2)}"/>`;
  }).join('');
  return `
<svg class="em" viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <linearGradient id="emL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4fbff"/><stop offset="1" stop-color="#b9d9ec"/></linearGradient>
    <linearGradient id="emD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6c8aa0"/><stop offset="1" stop-color="#2f4252"/></linearGradient>
    <linearGradient id="emC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fe2ff"/><stop offset="1" stop-color="#4aa8ff"/></linearGradient>
    <radialGradient id="emP"><stop offset="0" stop-color="#fff"/><stop offset="0.3" stop-color="#bfeaff" stop-opacity="0.8"/><stop offset="1" stop-color="#7fd4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="emS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="emClip"><path d="M36 84 V36 h12 L72 66 V36 h12 v48 H72 L48 54 v30 z"/></clipPath>
  </defs>
  <circle class="em-point" cx="60" cy="60" r="16" fill="url(#emP)"/>
  <circle class="em-ring" cx="60" cy="60" r="44"/>
  <g class="em-ticks">${ticks}</g>
  <g class="em-n">
    <path class="em-f1" d="M36 84 V36 h12 v48 z" fill="url(#emL)"/>
    <path class="em-f2" d="M48 36 L72 66 V84 L48 54 z" fill="url(#emC)"/>
    <path class="em-f3" d="M72 36 h12 v48 H72 z" fill="url(#emD)"/>
    <g clip-path="url(#emClip)"><rect class="em-sweep" x="-30" y="30" width="22" height="60" fill="url(#emS)" transform="skewX(-18)"/></g>
  </g>
</svg>`;
}

/** N1ks Studio: неоновая рамка-«пиксель» со скруглением, монограмма N с единицей, цветок из пяти лепестков. */
export function studioMark(): string {
  const petals = Array.from({ length: 5 }, (_, i) => `<ellipse class="sm-petal" style="--i:${i}" cx="0" cy="-6.4" rx="3.6" ry="6" transform="rotate(${i * 72})"/>`).join('');
  return `
<svg class="sm" viewBox="0 0 140 140" aria-hidden="true">
  <defs>
    <linearGradient id="smG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8fc6"/><stop offset="0.5" stop-color="#c7a6ff"/><stop offset="1" stop-color="#8fe4ff"/></linearGradient>
    <radialGradient id="smF"><stop offset="0" stop-color="#ffe9a6"/><stop offset="1" stop-color="#ffcf5c"/></radialGradient>
  </defs>
  <rect class="sm-frame-glow" x="22" y="22" width="96" height="96" rx="24"/>
  <rect class="sm-frame" x="22" y="22" width="96" height="96" rx="24"/>
  <path class="sm-n" d="M48 96 V46 L84 96 V52"/>
  <path class="sm-one" d="M84 52 l8 -7 v51"/>
  <g class="sm-flower" transform="translate(114 28) scale(1.7)">${petals}<circle class="sm-core" r="3.2"/></g>
</svg>`;
}
