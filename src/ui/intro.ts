// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Заставка N1ks Studio (~14.5 с, пропуск кликом/клавишей): всё нарисовано символами кода на чёрном.
// Росток → бутон → розовый цветок раскрывается → лепестки улетают по ветру и рассыпаются в символы →
// сердцевина сжимается в точку → сверхновая (вспышка, ударная волна с хроматическим сдвигом, лучи, туманность) →
// надпись «N1ks Studio» собирается из символов, бегущий блик → подпись печатается снизу.
// Под сценой — глянцевый пол: всё отражается с рябью. Свечение — размытая копия кадра поверх (bloom).
// Рендер: поле считается по клеткам сетки (цвет и яркость), символы рисуются из атласа белыми,
// затем окрашиваются одной картинкой цветов сетки (source-in) — тысячи символов без тысяч fillText.
import { audio } from '../audio/audio';
import type { Backdrop } from './backdrop';

/** Иконка игры (шестерня с молнией) — для логотипа меню. */
export function iconImg(): string { return '<img class="gauge game-icon" src="icon-256.png" alt="" draggable="false">'; }
/** SVG-манометр (раньше был в заставке; оставлен для совместимости). */
export function gaugeSVG(): string {
  let ticks = '';
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI, big = i % 2 === 0, r0 = big ? 33 : 36, col = i >= 11 ? '#ef4a34' : i >= 8 ? '#f0a83a' : '#aab2bc';
    ticks += `<line x1="${(50 + Math.cos(a) * r0).toFixed(1)}" y1="${(50 + Math.sin(a) * r0).toFixed(1)}" x2="${(50 + Math.cos(a) * 41).toFixed(1)}" y2="${(50 + Math.sin(a) * 41).toFixed(1)}" stroke="${col}" stroke-width="${big ? 2.6 : 1.6}"/>`;
  }
  return `<svg class="gauge" viewBox="0 0 100 60" aria-hidden="true"><path d="M5 54 A45 45 0 0 1 95 54 Z" fill="#c9973a"/><path d="M8 54 A42 42 0 0 1 92 54 Z" fill="#14100d"/>${ticks}<g class="gauge-needle"><path d="M50 52 L14 50 L50 48 Z" fill="#ff5a3c"/></g><circle cx="50" cy="50" r="5.5" fill="#f0c868"/></svg>`;
}

const TOTAL = 14.6;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, t: number) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const fract = (x: number) => x - Math.floor(x);
const hash = (n: number) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (i: number, j: number) => hash(i * 157 + j * 311);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return mix(mix(h(xi, yi), h(xi + 1, yi), u), mix(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
const fbm = (x: number, y: number) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 5, y * 2.1 + 1) * 0.3 + vnoise(x * 4.3 + 9, y * 4.3 + 7) * 0.15;

// символы кода по яркости
const RAMP = ['.`\',', ':;-~_', '=+/\\|<>', '(){}[]*?!', '#%&@$01'];
const GLYPHS = RAMP.join('') + 'Σλ';
const GIDX = RAMP.map((set) => [...set].map((ch) => GLYPHS.indexOf(ch)));
const CODE_LINES = [
  'const petals = bloom(seed, 0xFF5FA8);', 'for (const p of petals) p.open(t);', 'petal.rotate(θ += dt * wind);', 'if (t > 5.0) petals.release();',
  'core.collapse(); // M > 1.4 M☉', 'nova.ignite({ energy: 1e44 });', 'shock.radius += c * dt;', 'render(N1ks.studio);', 'await guloxy.connect();',
  'fox.imagine();', 'while (alive) grow();', 'stars.push(new Nebula());', 'return light.reflect(floor);', 'ctx.glyph(x, y, code[i]);',
];

interface Petal { a: number; len: number; w: number; layer: number; td: number; spin: number; drift: number }

export function playIntro(parent: HTMLElement, bg: Backdrop): Promise<void> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div'); wrap.className = 'intro intro-code';
    const cv = document.createElement('canvas'); wrap.append(cv);
    const skip = Object.assign(document.createElement('div'), { className: 'intro-skip', textContent: 'Клик или любая клавиша — пропустить' });
    wrap.append(skip); parent.append(wrap);
    const ctx = cv.getContext('2d')!;

    // ── сетка, атлас символов, вспомогательные холсты ──
    let quality = 1;
    let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, cw = 0, chh = 0, S = 0, cx0 = 0, cy0 = 0, vh = 0;
    const atlas = document.createElement('canvas'), mask = document.createElement('canvas'), colors = document.createElement('canvas'), bloom = document.createElement('canvas'), bloom2 = document.createElement('canvas'), textM = document.createElement('canvas');
    const mctx = mask.getContext('2d')!, colx = colors.getContext('2d')!, bctx = bloom.getContext('2d')!, b2ctx = bloom2.getContext('2d')!;
    let img: ImageData, tmask: Uint8ClampedArray = new Uint8ClampedArray(0), tglow: Float32Array = new Float32Array(0);
    const resize = () => {
      dpr = 1;   // символьной графике не нужна повышенная плотность пикселей — в 2.25 раза меньше работы
      W = Math.round(window.innerWidth * dpr); H = Math.round(window.innerHeight * dpr);
      cv.width = W; cv.height = H; mask.width = W; mask.height = H;
      cols = Math.max(80, Math.min(180, Math.round(window.innerWidth / (10 * quality))));
      cw = W / cols; chh = cw * 1.32; rows = Math.ceil(H / chh);
      S = Math.min(W, H) * 0.5; cx0 = W / 2; cy0 = H * 0.42; vh = -(H * 0.2) / S;        // пол — на 62% высоты
      colors.width = cols; colors.height = rows; img = colx.createImageData(cols, rows);
      bloom.width = Math.ceil(W / 4); bloom.height = Math.ceil(H / 4); bloom2.width = Math.ceil(W / 8); bloom2.height = Math.ceil(H / 8);
      // атлас: белые символы в ячейках cw×chh
      atlas.width = Math.ceil(cw) * GLYPHS.length; atlas.height = Math.ceil(chh);
      const a = atlas.getContext('2d')!; a.clearRect(0, 0, atlas.width, atlas.height);
      a.fillStyle = '#fff'; a.textAlign = 'center'; a.textBaseline = 'middle';
      a.font = `700 ${Math.round(chh * 0.86)}px ui-monospace, "JetBrains Mono", "DejaVu Sans Mono", Consolas, monospace`;
      for (let i = 0; i < GLYPHS.length; i++) a.fillText(GLYPHS[i], (i + 0.5) * Math.ceil(cw), chh * 0.52);
      // маска надписи: 1 пиксель = 1 клетка (с поправкой на вытянутость клетки)
      textM.width = cols; textM.height = rows;
      const t = textM.getContext('2d')!; t.clearRect(0, 0, cols, rows); t.save();
      const ty = (cy0 - 0.1 * S) / chh; t.translate(cols / 2, ty); t.scale(1, cw / chh);
      let fs = rows * 0.24 * (chh / cw); t.font = `900 ${fs}px "Arial Black", "Segoe UI Black", Impact, sans-serif`;
      const wq = t.measureText('N1ks Studio').width; if (wq > cols * 0.86) { fs *= (cols * 0.86) / wq; t.font = `900 ${fs}px "Arial Black", "Segoe UI Black", Impact, sans-serif`; }
      t.fillStyle = '#fff'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('N1ks Studio', 0, 0); t.restore();
      tmask = t.getImageData(0, 0, cols, rows).data;
      // ореол вокруг букв: размытая маска
      tglow = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const rr = r + dy, cc = c + dx; if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) s += tmask[(rr * cols + cc) * 4 + 3]; }
        tglow[r * cols + c] = s / (35 * 255);
      }
    };
    resize(); window.addEventListener('resize', resize);

    // ── цветок ──
    const petals: Petal[] = [];
    for (let i = 0; i < 9; i++) petals.push({ a: (i / 9) * Math.PI * 2 + 0.2, len: 0.34, w: 0.125, layer: 0, td: 5.0 + ((i * 4) % 9) * 0.16, spin: (i % 2 ? 1 : -1) * (2 + hash(i) * 2), drift: hash(i + 9) });
    for (let i = 0; i < 6; i++) petals.push({ a: (i / 6) * Math.PI * 2 + 0.55, len: 0.22, w: 0.09, layer: 1, td: 5.9 + i * 0.12, spin: (i % 2 ? -1 : 1) * (2.5 + hash(i + 3) * 2), drift: hash(i + 31) });
    const CX = 0, CY = 0.0, FS = 1.32;               // цветок масштабируется от основания стебля на полу
    let NCY = 0;
    const setNCY = () => { NCY = vh + (CY - vh) * FS; }; setNCY(); window.addEventListener('resize', setNCY);
    const stemX = (v: number) => 0.035 * Math.sin((v - vh) * 3.2);

    const PB0 = [0.85, 0.12, 0.48], PB1 = [0.95, 0.2, 0.55];
    const LEAVES = ([[-0.24, 2.3, 0.2], [-0.12, 0.85, 0.17]] as [number, number, number][]).map(([lv, ang, len]) => [lv, Math.cos(ang), Math.sin(ang), len, stemX(lv)] as [number, number, number, number, number]);
    const PF = { bud: 0, R: 0, thick: 0, fade: 0, rayK: 0, coreK: 0, neb: 0, frame: 0, p: petals.map(() => ({ on: false, bx: 0, by: 0, ca: 1, sa: 0, L: 0, L2: 0, Wd: 0, f: 0, dis: 0 })) };
    let NB = new Float32Array(0), NEBOK = false;
    /** Всё, что зависит только от времени, — один раз за кадр (а не в каждой клетке). */
    const prep = (t: number) => {
      PF.frame++;
      const bud = PF.bud = ss(1.5, 2.7, t), open = ss(2.6, 4.9, t);
      petals.forEach((P, i) => {
        const Q = PF.p[i], f = clamp01((t - P.td) / 2.4);
        Q.on = bud > 0 && f < 1; if (!Q.on) return;
        const ang0 = Math.PI / 2 + (P.a - Math.PI) * 0.14 * (P.layer ? 0.6 : 1);
        const ang = mix(ang0, P.a, open) + f * P.spin * 0.6 + f * 1.2;
        Q.L = mix(0.09, P.len, open) * bud * (1 - f * 0.35); Q.Wd = mix(0.045, P.w, open) * bud * (1 - f * 0.3); Q.L2 = Q.L * Q.L * 1.1;
        Q.bx = CX + Math.cos(P.a) * 0.25 * f + (0.9 + P.drift * 0.6) * f * f;
        Q.by = CY + Math.sin(P.a) * 0.2 * f + (0.35 + P.drift * 0.4) * f + 0.3 * f * f;
        Q.ca = Math.cos(ang); Q.sa = Math.sin(ang); Q.f = f; Q.dis = ss(0.25, 1, f);
      });
      const tn = t - 7.5;
      if (tn > 0) {
        PF.R = 0.04 + 2.8 * (1 - Math.exp(-tn * 1.25)); PF.thick = 0.035 + 0.07 * tn; PF.fade = Math.exp(-tn * 1.5);
        PF.rayK = Math.exp(-tn * 1.1) * 1.8; PF.coreK = 2.6 * Math.exp(-tn * 1.2) + 0.25;
        PF.neb = ss(0.2, 2.2, tn) * (1 - 0.45 * ss(1.6, 3.2, tn));
      }
      if (NB.length !== cols * rows * 3) { NB = new Float32Array(cols * rows * 3); NEBOK = false; }
    };

    /** Цвет и яркость точки сцены (u — вправо, v — вверх, в единицах S). Возвращает [r, g, b] (может быть > 1). */
    const out = [0, 0, 0];
    const add = (r: number, g: number, b: number, k: number) => { out[0] += r * k; out[1] += g * k; out[2] += b * k; };
    const sceneAt = (u: number, v: number, t: number, ci: number) => {
      out[0] = out[1] = out[2] = 0;
      const uu = u, vv = v; u = u / FS; v = vh + (v - vh) / FS;   // координаты цветка
      // стебель и листья: растут, после полёта лепестков рассыпаются
      const grow = ss(0.25, 2.0, t), wilt = ss(6.1, 7.3, t);
      if (wilt < 1 && v > vh && v < vh + grow * (CY - vh) - 0.02) {
        const d = Math.abs(u - stemX(v));
        if (d < 0.016) { const k = (1 - d / 0.016) * (1 - wilt); if (hash(ci + Math.floor(t * 9)) > wilt) add(0.25, 0.95, 0.45, 0.55 + k * 0.6); }
      }
      const leaf = ss(1.1, 2.4, t) * (1 - wilt);
      if (leaf > 0 && v < -0.02) for (const [lv, ca, sa, len, bx] of LEAVES) {
        const du = u - bx, dv = v - lv;
        const p = du * ca + dv * sa, q = -du * sa + dv * ca, L = len * leaf;
        if (p > 0 && p < L) { const w = 0.05 * Math.pow(Math.sin((Math.PI * p) / L), 0.9) * leaf; if (Math.abs(q) < w) { const e = Math.abs(q) / w; add(0.2, 0.75 + 0.2 * (1 - e), 0.35, 0.45 + (1 - e) * 0.4 + Math.exp(-Math.abs(q) / 0.006) * 0.3); } }
      }
      // лепестки: положения и повороты посчитаны в prep() один раз за кадр
      const bud = PF.bud;
      if (bud > 0) for (let i = petals.length - 1; i >= 0; i--) {
        const Q = PF.p[i];
        if (!Q.on) continue;
        const du = u - Q.bx, dv = v - Q.by;
        if (du * du + dv * dv > Q.L2) continue;                 // грубая проверка: дальше длины лепестка
        const p = du * Q.ca + dv * Q.sa, q = -du * Q.sa + dv * Q.ca, L = Q.L;
        if (p < 0 || p > L) continue;
        const pw = Q.Wd * Math.pow(Math.sin((Math.PI * p) / L), 0.75) * (1 - 0.25 * (p / L));
        if (Math.abs(q) > pw) continue;
        // растворение в символы: при полёте клетка остаётся с вероятностью (1 − f)
        if (Q.f > 0 && hash(ci * 1.7 + Math.floor(t * 12)) < Q.dis) continue;
        const e = Math.abs(q) / pw, k = p / L, P = petals[i];
        const base = P.layer ? PB1 : PB0;
        const r = mix(base[0], 1.0, k), g = mix(base[1], 0.72, k * k), b = mix(base[2], 0.88, k);
        const vein = Math.exp(-Math.abs(q) / (pw * 0.12)) * 0.35, rim = ss(0.75, 1, e) * 0.5;
        add(r, g, b, 0.55 + (1 - e * e) * 0.45 + vein + rim + (P.layer ? 0.15 : 0));
        break;                                              // ближний лепесток закрывает дальние
      }
      // сердцевина: золотые тычинки; после полёта лепестков сжимается в звезду
      const shrink = ss(6.5, 7.45, t);
      const coreR = 0.065 * bud * (1 - shrink * 0.94);
      if (t < 7.5 && coreR > 0.001) {
        const d = Math.hypot(u - CX, v - CY);
        if (d < coreR) { const st = hash(ci) > 0.6 ? 0.4 : 0; add(1.0, 0.78, 0.3, (0.9 + st) * (1 + shrink * 3)); }
        else add(1, 0.6, 0.8, Math.exp(-(d - coreR) * 40) * 0.5 * (1 + shrink * 4) * bud);
      }
      // сверхновая — в координатах экрана
      u = uu; v = vv;
      const tn = t - 7.5;
      if (tn > 0) {
        const du = u - CX, dv = v - NCY, d = Math.sqrt(du * du + dv * dv);
        const R = PF.R, thick = PF.thick, near = Math.abs(d - R) < thick * 3 + 0.03, rayK = PF.rayK;
        if (near || (rayK > 0.01 && d < 2)) {
          const th = Math.atan2(dv, du);
          if (near) {
            const wob = 1 + 0.25 * vnoise(th * 3 + 7, tn), ring = (x: number) => Math.exp(-(((x - R) / thick) ** 2)) * 1.6 * PF.fade;
            add(1.0, 0.45, 0.75, ring(d + 0.02) * wob);          // хроматический сдвиг: красный снаружи,
            add(0.5, 1.0, 0.9, ring(d) * wob * 0.8);             // зелёный посередине,
            add(0.35, 0.55, 1.0, ring(d - 0.02) * wob);          // синий внутри
          }
          if (rayK > 0.01) add(0.9, 0.85, 1.0, (Math.pow(Math.abs(Math.cos(th * 5 + 0.3)), 70) + 0.6 * Math.pow(Math.abs(Math.cos(th * 8 + 1.1)), 90)) * Math.exp(-d * 2.2) * rayK);
        }
        if (d < 0.35) add(1, 0.95, 1, Math.exp(-d * 28) * PF.coreK);                 // ядро, потом пульсар
        // туманность-остаток: медленная — пересчитывается по трети строк за кадр, остальное из кэша
        if (PF.neb > 0.01 && ci >= 0) {
          if ((ci / cols | 0) % 3 === PF.frame % 3 || !NEBOK) {
            const n = fbm(u * 1.8 + tn * 0.05, v * 1.8 - tn * 0.03), m = Math.exp(-Math.max(0, d - 0.15) * 1.6);
            const k = ss(0.3, 0.72, n) * m * 1.7;
            if (k > 0.01) { const c2 = vnoise(u * 1.2 + 3, v * 1.2); NB[ci * 3] = mix(0.85, 0.35, c2) * k; NB[ci * 3 + 1] = mix(0.25, 0.45, c2) * k; NB[ci * 3 + 2] = mix(0.75, 1.0, c2) * k; }
            else NB[ci * 3] = NB[ci * 3 + 1] = NB[ci * 3 + 2] = 0;
          }
          add(NB[ci * 3], NB[ci * 3 + 1], NB[ci * 3 + 2], PF.neb);
        }
        // искры-звёзды
        if (hash(ci * 3.1) > 0.985) add(1, 1, 1, ss(0.3, 1.2, tn) * (0.4 + 0.4 * Math.sin(t * 4 + ci)));
      }
      return out;
    };

    // ── надпись из символов ──
    const textAt = (col: number, row: number, u: number, t: number, ci: number) => {
      if (col < 0 || row < 0 || col >= cols || row >= rows) return;
      const m = tmask[(row * cols + col) * 4 + 3] / 255, g = tglow[row * cols + col];
      if (m < 0.35 && g < 0.04) return;
      const tr = 8.55 + (u + 1) * 0.55 + hash(ci * 1.3) * 0.45;          // момент «расшифровки» клетки
      if (t < tr - 0.6) return;
      const hue = clamp01((u + 0.9) / 1.8);
      const r = mix(1.0, 0.45, hue), gg = mix(0.45, 0.85, hue * hue), b = mix(0.78, 1.0, hue);
      const sweep = Math.exp(-(((u - (-1.4 + ((t - 9.6) % 3.4) * 1.1)) / 0.09) ** 2)) * (t > 9.6 ? 1 : 0);
      if (m >= 0.35) {
        if (t < tr) { add(0.9, 0.9, 1, 0.35 * (1 - (tr - t) / 0.6)); return; }                    // перебор символов до расшифровки
        const pop = Math.exp(-(t - tr) * 6) * 1.2;
        add(r, gg, b, 0.95 + pop + sweep * 1.1 + 0.08 * Math.sin(t * 3 + col * 0.3));
      } else if (t > tr) add(r, gg, b, g * 0.9 * ss(tr, tr + 0.6, t));
    };

    // ── подпись и строки кода ──
    const SUB = 'скоро…  ImaginaryFox × N1ks Studio  on Guloxy';
    const lines = CODE_LINES.map((s, i) => ({ s, x: hash(i * 7) * 0.8 + 0.05, y: hash(i * 13 + 1), sp: 0.008 + hash(i) * 0.012 }));

    // ── кадр ──
    const colStr: string[] = [];
    let FR = new Float32Array(0), FG = new Float32Array(0), FB = new Float32Array(0);
    let shake = 0;
    const draw = (t: number) => {
      const data = img.data;
      mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, W, H);
      const ACW = Math.ceil(cw), ACH = Math.ceil(chh);
      prep(t);
      if (FR.length !== cols * rows) { FR = new Float32Array(cols * rows); FG = new Float32Array(cols * rows); FB = new Float32Array(cols * rows); }
      const hRow = Math.min(rows, Math.ceil((cy0 - vh * S) / chh));
      const flash = t > 7.5 ? 0.95 * Math.exp(-(t - 7.5) * 6.5) : 0;
      for (let row = 0; row < rows; row++) {
        const v0 = (cy0 - (row + 0.5) * chh) / S, refl = row >= hRow, depth = vh - v0, dim = refl ? 0.36 * Math.exp(-depth * 1.9) : 1;
        for (let col = 0; col < cols; col++) {
          const ci = row * cols + col, u0 = ((col + 0.5) * cw - cx0) / S;
          let r: number, g: number, b: number;
          if (!refl) {
            const c = sceneAt(u0, v0, t, ci);
            if (t > 7.9) textAt(col, row, u0, t, ci);
            r = c[0]; g = c[1]; b = c[2]; FR[ci] = r; FG[ci] = g; FB[ci] = b;
          } else {
            // пол: зеркальная клетка с рябью — из уже посчитанного
            const mv = vh + depth + 0.012 * Math.sin(u0 * 26 + t * 2.6 + depth * 38) * Math.min(1, depth * 5);
            const mr = Math.round((cy0 - mv * S) / chh - 0.5), mc = col + Math.round((0.008 * Math.sin(depth * 60 - t * 3) * S) / cw);
            if (mr < 0 || mr >= hRow || mc < 0 || mc >= cols) { r = g = b = 0; } else { const mi = mr * cols + mc; r = FR[mi] * dim * 0.85; g = FG[mi] * dim; b = FB[mi] * dim * 1.1 + 0.01; }
          }
          r += flash * 0.8; g += flash * 0.85; b += flash;   // вспышка — на весь экран, и на пол тоже
          if (Math.abs(v0 - vh) < 0.012) { const k = 0.08 + 0.1 * Math.exp(-Math.abs(u0) * 1.5); r += k * 0.8; g += k * 0.7; b += k; }
          const I = r > g ? (r > b ? r : b) : (g > b ? g : b), p = ci * 4;
          if (I < 0.045) { data[p + 3] = 0; continue; }
          const lvl = I < 0.16 ? 0 : I < 0.34 ? 1 : I < 0.56 ? 2 : I < 0.82 ? 3 : 4;
          const set = GIDX[lvl], seed = hash(ci * 0.37 + Math.floor(t * (2 + (ci % 5)) + hash(ci) * 9));
          const gi = set[Math.floor(seed * set.length)];
          mctx.drawImage(atlas, gi * ACW, 0, ACW, ACH, col * cw, row * chh, ACW, ACH);
          const sc = 255 / Math.max(1, I * 0.85);
          data[p] = Math.min(255, r * sc); data[p + 1] = Math.min(255, g * sc); data[p + 2] = Math.min(255, b * sc); data[p + 3] = 255;
        }
      }
      if (t > 7.5) NEBOK = true;
      void colStr;
      colx.putImageData(img, 0, 0);
      mctx.globalCompositeOperation = 'source-in'; mctx.imageSmoothingEnabled = false;
      mctx.drawImage(colors, 0, 0, W, H);
      // ── сборка кадра: фон, символы, свечение, строки кода, подпись, виньетка ──
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const sx = shake ? (Math.random() - 0.5) * shake * dpr : 0, sy = shake ? (Math.random() - 0.5) * shake * dpr : 0;
      ctx.translate(sx, sy);
      // строки «кода, который рисует картину»
      ctx.font = `500 ${Math.round(11 * dpr)}px ui-monospace, "JetBrains Mono", Consolas, monospace`; ctx.textBaseline = 'top';
      const ca = 0.07 + 0.05 * ss(0, 1.5, t) - 0.07 * ss(7.4, 7.8, t) + 0.05 * ss(8.5, 10, t);
      for (const L of lines) { const y = fract(L.y - t * L.sp) * H; ctx.fillStyle = `rgba(150, 160, 190, ${ca})`; ctx.fillText(L.s, L.x * W, y); }
      ctx.drawImage(mask, 0, 0);
      // свечение: две ступени размытия
      bctx.globalCompositeOperation = 'source-over'; bctx.filter = 'none'; bctx.clearRect(0, 0, bloom.width, bloom.height);
      bctx.imageSmoothingEnabled = true; bctx.drawImage(mask, 0, 0, bloom.width, bloom.height);   // свечение без фильтра размытия
      b2ctx.clearRect(0, 0, bloom2.width, bloom2.height); b2ctx.imageSmoothingEnabled = true; b2ctx.drawImage(bloom, 0, 0, bloom2.width, bloom2.height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85; ctx.drawImage(bloom, 0, 0, W, H);
      ctx.globalAlpha = 0.6 + 0.9 * Math.exp(-Math.max(0, t - 7.5) * 1.5) * (t > 7.5 ? 1 : 0); ctx.drawImage(bloom2, 0, 0, W, H);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      // подпись: печатается по буквам с курсором
      if (t > 10.3) {
        const n = Math.min(SUB.length, Math.floor((t - 10.3) / 0.034));
        const fs = Math.round(Math.max(12, Math.min(19, window.innerHeight * 0.019)) * dpr);
        ctx.font = `600 ${fs}px ui-monospace, "JetBrains Mono", Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const txt = SUB.slice(0, n) + (Math.floor(t * 2.4) % 2 || n < SUB.length ? '▌' : ' ');
        const y = cy0 + 0.25 * S;
        ctx.shadowColor = 'rgba(255, 110, 190, 0.8)'; ctx.shadowBlur = 14 * dpr;
        ctx.fillStyle = `rgba(255, 225, 240, ${0.55 + 0.35 * ss(10.3, 11, t)})`; ctx.fillText(txt, W / 2, y);
        ctx.shadowBlur = 0; ctx.textAlign = 'left';
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // виньетка и едва заметные строки развёртки
      const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.25, W / 2, H * 0.5, Math.max(W, H) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < H; y += 3 * dpr) ctx.fillRect(0, y, W, dpr);
      // уход в меню
      const fo = ss(TOTAL - 0.9, TOTAL, t);
      if (fo > 0) { ctx.fillStyle = `rgba(0,0,0,${fo})`; ctx.fillRect(0, 0, W, H); }
    };

    // ── звук ──
    const cues: [number, () => void][] = [
      [0.2, () => audio.play('i_wind', 0.22, undefined, 0.8)],
      [1.6, () => audio.play('i_cbright', 0.25, undefined, 0.7)],
      [2.7, () => { audio.play('i_cwhoosh', 0.3, undefined, 0.65); audio.play('i_cbright', 0.42, undefined, 0.85); }],
      [4.2, () => audio.play('i_cbright', 0.3, undefined, 1.05)],
      ...petals.map((P, i) => [P.td + 0.05, () => audio.play('i_swish', 0.12 + (i % 3) * 0.04, undefined, 0.6 + hash(i) * 0.5)] as [number, () => void]),
      [6.3, () => audio.play('i_wind', 0.3, undefined, 1.1)],
      [6.55, () => audio.play('i_criser', 0.75)],
      [7.5, () => { audio.play('i_boom', 0.9); audio.play('i_cimpact', 0.95); audio.play('i_bong', 0.45, undefined, 0.6); shake = 26; }],
      [8.55, () => audio.play('i_cstab', 0.45, undefined, 1.1)],
      [8.6, () => audio.play('i_cwhoosh', 0.4, undefined, 1.2)],
      [10.0, () => audio.play('i_cbright', 0.6)],
      ...Array.from({ length: 18 }, (_, k) => [10.3 + k * 0.09, () => audio.play('i_type', 0.12, undefined, 1.2 + hash(k) * 0.4)] as [number, () => void]),
    ];
    cues.sort((a, b) => a[0] - b[0]);

    // фон меню (шестерни) пока выключен: интро закрывает его чёрным
    bg.gearIn = bg.gearIn.map(() => 0); bg.speed = 0; bg.heat = 0.12; bg.emberRate = 0; bg.shake = 0; bg.veil(0);
    bg.start();

    let cueI = 0, raf = 0, done = false, last = performance.now(), slow = 12, nFr = 0;
    const start = last;
    const finish = (skipped: boolean) => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('resize', setNCY);
      window.removeEventListener('keydown', onSkip); wrap.removeEventListener('pointerdown', onSkip);
      bg.gearIn = bg.gearIn.map(() => 1); bg.speed = 0.22; bg.heat = 0.75; bg.shake = 0; bg.emberRate = 14; bg.veil(0);
      if (skipped) audio.play('ui_close', 0.3);
      wrap.classList.add('out');
      setTimeout(() => { wrap.remove(); resolve(); }, skipped ? 380 : 620);
    };
    const onSkip = () => { if (performance.now() - start > 700) finish(true); };
    window.addEventListener('keydown', onSkip); wrap.addEventListener('pointerdown', onSkip);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = (now - start) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      while (cueI < cues.length && t >= cues[cueI][0]) cues[cueI++][1]();
      shake *= Math.exp(-dt * 5);
      const a0 = performance.now(); draw(t); slow = slow * 0.9 + (performance.now() - a0) * 0.1; nFr++;
      // слабая машина — сетка крупнее (один-два раза за заставку)
      if (nFr > 12 && slow > 22 && quality < 1.6) { quality *= 1.25; resize(); setNCY(); slow = 12; nFr = 0; }
      if (t >= TOTAL) finish(false);
    };
    raf = requestAnimationFrame(frame);
    // для тестов: кадр на заданной секунде
    (window as unknown as { __introAt?: (t: number) => void }).__introAt = (t: number) => { cancelAnimationFrame(raf); draw(t); };
  });
}
