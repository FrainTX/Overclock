// OVERCLOCK — заставка сайта (без звука, ~9.5 с): всё нарисовано символами кода на чёрном.
// Спокойно живёт атом углерода (ядро из протонов и нейтронов, электроны на наклонных орбитах) →
// прилетает протон, удар, вспышка — ядро становится азотом (Z 6 → 7, карточка элемента со сбоем) →
// резкий наезд в ядро с полосами скорости → вспышка → «OVERCLOCK» из символов, «by N1ks Studio» и подпись.
// Под сценой — глянцевый пол с отражением. Пропуск — клик, клавиша, колесо. Один раз за сессию.
(() => {
  try { if (sessionStorage.getItem('oc-intro') || matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]nointro/.test(location.search)) return; } catch (e) { /* без хранилища — просто показываем */ }
  const TOTAL = 9.6;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ss = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k;
  const fract = (x) => x - Math.floor(x);
  const hash = (n) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);
  const RAMP = ['.`\',', ':;-~_', '=+/\\|<>', '(){}[]*?!', '#%&@$01'];
  const GLYPHS = RAMP.join('');
  const GIDX = RAMP.map((set) => [...set].map((ch) => GLYPHS.indexOf(ch)));
  const SUB = 'скоро…  ImaginaryFox × N1ks Studio  on Guloxy';

  const wrap = document.createElement('div');
  wrap.className = 'oc-intro';
  wrap.innerHTML = '<canvas></canvas><button class="oc-intro-skip" type="button">Пропустить ›</button>';
  const style = document.createElement('style');
  style.textContent = `.oc-intro{position:fixed;inset:0;z-index:9999;background:#000;transition:opacity .7s;cursor:pointer}.oc-intro.out{opacity:0;pointer-events:none}.oc-intro canvas{position:absolute;inset:0;width:100%;height:100%}
.oc-intro-skip{position:absolute;right:22px;bottom:20px;z-index:2;background:none;border:1px solid rgba(255,190,90,.3);color:rgba(255,215,160,.65);font:500 13px/1 "JetBrains Mono",ui-monospace,monospace;padding:9px 14px;border-radius:8px;cursor:pointer}.oc-intro-skip:hover{color:#ffd58a;border-color:#ffb23e}
html.oc-intro-on{overflow:hidden}`;
  document.head.append(style);
  const mount = () => { document.body.prepend(wrap); document.documentElement.classList.add('oc-intro-on'); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount, { once: true });
  const cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');

  // ── сетка, атлас, холсты ──
  let quality = 1;
  let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, cw = 0, chh = 0, S = 0, cx0 = 0, cy0 = 0, vh = 0;
  const atlas = document.createElement('canvas'), mask = document.createElement('canvas'), colors = document.createElement('canvas'), bloom = document.createElement('canvas'), textM = document.createElement('canvas');
  const mctx = mask.getContext('2d'), colx = colors.getContext('2d'), bctx = bloom.getContext('2d');
  let img, tmask = new Uint8ClampedArray(0), tglow = new Float32Array(0);
  const resize = () => {
    dpr = 1;   // символьная графика не нуждается в повышенной плотности пикселей: в 2.25 раза меньше работы
    W = Math.round(innerWidth * dpr); H = Math.round(innerHeight * dpr);
    cv.width = W; cv.height = H; mask.width = W; mask.height = H;
    cols = Math.max(80, Math.min(170, Math.round(innerWidth / (10 * quality))));
    cw = W / cols; chh = cw * 1.32; rows = Math.ceil(H / chh);
    S = Math.min(W, H) * 0.5; cx0 = W / 2; cy0 = H * 0.44; vh = -(H * 0.22) / S;
    colors.width = cols; colors.height = rows; img = colx.createImageData(cols, rows);
    bloom.width = Math.ceil(W / 10); bloom.height = Math.ceil(H / 10);
    const ACW = Math.ceil(cw);
    atlas.width = ACW * GLYPHS.length; atlas.height = Math.ceil(chh);
    const a = atlas.getContext('2d'); a.clearRect(0, 0, atlas.width, atlas.height);
    a.fillStyle = '#fff'; a.textAlign = 'center'; a.textBaseline = 'middle';
    a.font = `700 ${Math.round(chh * 0.86)}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    for (let i = 0; i < GLYPHS.length; i++) a.fillText(GLYPHS[i], (i + 0.5) * ACW, chh * 0.52);
    // маска «OVERCLOCK»
    textM.width = cols; textM.height = rows;
    const t = textM.getContext('2d'); t.clearRect(0, 0, cols, rows); t.save();
    t.translate(cols / 2, (cy0 - 0.02 * S) / chh); t.scale(1, cw / chh);
    let fs = rows * 0.27 * (chh / cw); const F = (fs) => `400 ${fs}px "Russo One", "Arial Black", Impact, sans-serif`;
    t.font = F(fs); const w0 = t.measureText('OVERCLOCK').width; if (w0 > cols * 0.88) { fs *= (cols * 0.88) / w0; t.font = F(fs); }
    t.fillStyle = '#fff'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText('OVERCLOCK', 0, 0); t.restore();
    tmask = t.getImageData(0, 0, cols, rows).data;
    tglow = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const rr = r + dy, cc = c + dx; if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) s += tmask[(rr * cols + cc) * 4 + 3]; }
      tglow[r * cols + c] = s / (35 * 255);
    }
  };

  // ── атом ──
  // ядро: нуклоны в шаре (детерминированно); протоны красные, нейтроны голубовато-серые
  const nucl = [];
  const addN = (proton, k) => { const a = k * 2.39996, r = 0.035 * Math.sqrt(k + 0.5); nucl.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, p: proton, z: hash(k + 3) }); };
  for (let k = 0; k < 12; k++) addN(k % 2 === 0, k);            // углерод-12: 6 протонов, 6 нейтронов
  addN(true, 12);                                                // прилетевший протон: азот-13
  const ORB = [{ r: 0.42, tilt: 0.35, rot: 0.2, sp: 1.1 }, { r: 0.5, tilt: 0.28, rot: 2.25, sp: 0.85 }, { r: 0.46, tilt: 0.31, rot: 4.1, sp: 0.95 }];
  const ELEC = [[0, 0], [0, Math.PI], [1, 0.6], [1, 0.6 + Math.PI], [2, 1.3], [2, 1.3 + Math.PI]];
  const HIT = 3.6, ZOOM0 = 4.5, ZOOM1 = 5.35;
  const orbPos = (o, ang) => { const x = Math.cos(ang) * o.r, y = Math.sin(ang) * o.r * o.tilt; const c = Math.cos(o.rot), s = Math.sin(o.rot); return [x * c - y * s, x * s + y * c, Math.sin(ang)]; };

  const out = [0, 0, 0];
  const add = (r, g, b, k) => { out[0] += r * k; out[1] += g * k; out[2] += b * k; };
  // ── всё, что зависит только от времени, — один раз за кадр ──
  const ORBC = ORB.map((o) => [Math.cos(-o.rot), Math.sin(-o.rot)]);
  const F = { z: 1, A: 1.7, appear: 0, ring: 0, nn: 12, nx: new Float32Array(13), ny: new Float32Array(13), np: 0, px: new Float32Array(64), py: new Float32Array(64), pr: new Float32Array(64), pg: new Float32Array(64), pb: new Float32Array(64), pk: new Float32Array(64), pi: new Float32Array(64), pc: new Float32Array(64), hit: false, tn: 0, R: 0, th: 0, f: 0, zoomK: 0 };
  const point = (x, y, r, g, b, k, scale) => { const i = F.np++; F.px[i] = x; F.py[i] = y; F.pr[i] = r; F.pg[i] = g; F.pb[i] = b; F.pk[i] = k; F.pi[i] = 1 / scale; const cut = scale * Math.log(Math.max(1.0001, k / 0.01)); F.pc[i] = cut * cut; };
  const prep = (t) => {
    F.z = t < ZOOM0 ? 1 : Math.exp(ss(ZOOM0, ZOOM1, t) * 4.2); F.appear = ss(0.1, 1.2, t);
    F.ring = 0.5 * F.appear * (t > HIT ? 1 + Math.exp(-(t - HIT) * 3) * 2 : 1);
    const wob = 0.004 * Math.sin(t * 3.1); F.nn = t > HIT ? nucl.length : nucl.length - 1;
    for (let i = 0; i < F.nn; i++) { F.nx[i] = nucl[i].x + wob * Math.cos(i); F.ny[i] = nucl[i].y + wob * Math.sin(i * 1.7); }
    F.np = 0;
    const ne = ELEC.length + (t > HIT + 0.6 ? 1 : 0);
    for (let i = 0; i < ne; i++) {
      const [oi, ph] = i < ELEC.length ? ELEC[i] : [2, 2.4];
      const o = ORB[oi], ang = ph + t * o.sp * (1 + (t > HIT ? Math.exp(-(t - HIT) * 2) * 2 : 0)), a = F.appear * (i >= ELEC.length ? ss(HIT + 0.6, HIT + 1.2, t) : 1);
      if (a < 0.01) continue;
      const [ex, ey] = orbPos(o, ang);
      point(ex, ey, 0.55, 0.95, 1.0, 1.6 * a, 0.012); point(ex, ey, 0.55, 0.95, 1.0, 0.25 * a, 0.04);
      for (let k = 1; k <= 5; k++) { const [tx, ty] = orbPos(o, ang - k * 0.07); point(tx, ty, 0.4, 0.8, 1.0, 0.5 * (1 - k / 6) * a, 0.009); }
    }
    if (t > 2.2 && t < HIT + 0.05) {
      const k = ss(2.2, HIT, t), px = mix(-1.6, 0, k), py = mix(0.55, 0, k) + Math.sin(k * Math.PI) * 0.12;
      point(px, py, 1.0, 0.35, 0.25, 2.2, 0.02); point(px, py, 1.0, 0.35, 0.25, 0.5, 0.07);
      for (let j = 1; j <= 14; j++) { const kk = Math.max(0, k - j * 0.02); point(mix(-1.6, 0, kk), mix(0.55, 0, kk) + Math.sin(kk * Math.PI) * 0.12, 1.0, 0.5, 0.3, (1 - j / 15) * 0.9, 0.012); }
    }
    F.hit = t > HIT;
    if (F.hit) { F.tn = t - HIT; F.R = 0.04 + 1.8 * (1 - Math.exp(-F.tn * 2.2)); F.th = 0.03 + 0.05 * F.tn; F.f = Math.exp(-F.tn * 1.6); }
    F.zoomK = t > ZOOM0 && t < ZOOM1 + 0.1 ? ss(ZOOM0, ZOOM1, t) : 0;
  };
  const sceneAt = (u0, v0, t) => {
    out[0] = out[1] = out[2] = 0;
    if (t > ZOOM1 + 0.1) return out;
    const sc = 1 / (F.z * F.A), u = u0 * sc, v = v0 * sc;
    const dN = Math.sqrt(u * u + v * v);
    if (dN < 0.2) {                                                    // ядро: ближний нуклон закрывает дальние
      let best = -1, bi = -1, bd = 0;
      for (let i = 0; i < F.nn; i++) { const dx = u - F.nx[i], dy = v - F.ny[i], d2 = dx * dx + dy * dy; if (d2 < 0.000676 && nucl[i].z > best) { best = nucl[i].z; bi = i; bd = d2; } }
      if (bi >= 0) { const e = Math.sqrt(bd) / 0.026, sh = 1 - e * e * 0.6 + (v - F.ny[bi] > 0 ? 0.25 : 0) * (1 - e); if (nucl[bi].p) add(1.0, 0.32, 0.22, sh * 1.05); else add(0.55, 0.7, 0.95, sh * 0.95); }
      add(1, 0.6, 0.35, Math.exp(-dN * 22) * 0.35 * F.appear);
    }
    if (dN < 0.62) for (let k = 0; k < 3; k++) {                       // кольца орбит
      const o = ORB[k], c = ORBC[k][0], s = ORBC[k][1], x = u * c - v * s, y = (u * s + v * c) / o.tilt;
      const dd = Math.abs(Math.sqrt(x * x + y * y) - o.r) * Math.min(1, o.tilt * 2.2);
      if (dd < 0.03) add(0.4, 0.7, 1.0, Math.exp(-dd / 0.005) * F.ring);
    }
    for (let i = 0; i < F.np; i++) {                                   // электроны, хвосты, протон
      const dx = u - F.px[i], dy = v - F.py[i], d2 = dx * dx + dy * dy;
      if (d2 > F.pc[i]) continue;
      add(F.pr[i], F.pg[i], F.pb[i], Math.exp(-Math.sqrt(d2) * F.pi[i]) * F.pk[i]);
    }
    if (F.hit) {                                                       // ударная волна с хроматическим краем
      const x = dN - F.R;
      if (Math.abs(x) < F.th * 3 + 0.02) { const q = (y) => Math.exp(-((y / F.th) ** 2)) * 1.5 * F.f; add(1, 0.5, 0.3, q(x + 0.018)); add(1, 0.85, 0.5, q(x) * 0.8); add(0.5, 0.7, 1, q(x - 0.018)); }
      if (dN < 0.3) add(1, 0.9, 0.8, Math.exp(-dN * 16) * 3 * Math.exp(-F.tn * 3));
    }
    if (F.zoomK > 0) {                                                 // полосы скорости
      const th = Math.atan2(v0, u0), d = Math.sqrt(u0 * u0 + v0 * v0);
      add(1, 0.75, 0.4, Math.pow(hash(Math.floor(th * 60) + 7), 18) * ss(0.1, 1, d) * F.zoomK * 2.2);
    }
    return out;
  };
  // «OVERCLOCK» из символов: золото → оранжевый, блик
  const textAt = (col, row, u, t, ci) => {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return;
    const m = tmask[(row * cols + col) * 4 + 3] / 255, g = tglow[row * cols + col];
    if (m < 0.35 && g < 0.04) return;
    const tr = ZOOM1 + 0.05 + (u + 1) * 0.35 + hash(ci * 1.3) * 0.3;
    if (t < tr - 0.5) return;
    const k = clamp01(0.5 - u * 0.4);
    const r = 1.0, gg = mix(0.55, 0.85, k), b = mix(0.15, 0.4, k);
    const sweep = t > 7 ? Math.exp(-(((u - (-1.5 + ((t - 7) % 2.6) * 1.4)) / 0.09) ** 2)) : 0;
    if (m >= 0.35) {
      if (t < tr) { add(1, 0.9, 0.8, 0.35 * (1 - (tr - t) / 0.5)); return; }
      add(r, gg, b, 0.95 + Math.exp(-(t - tr) * 6) * 1.3 + sweep * 1.1);
    } else if (t > tr) add(r, gg * 0.8, b, g * 0.9 * ss(tr, tr + 0.5, t));
  };

  // ── кадр ──
  let shake = 0;
  let FR = new Float32Array(0), FG = new Float32Array(0), FB = new Float32Array(0);
  const draw = (t) => {
    const data = img.data, ACW = Math.ceil(cw), ACH = Math.ceil(chh);
    if (FR.length !== cols * rows) { FR = new Float32Array(cols * rows); FG = new Float32Array(cols * rows); FB = new Float32Array(cols * rows); }
    mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, W, H);
    const flash = t > ZOOM1 ? Math.exp(-(t - ZOOM1) * 5) * 1.1 : 0;
    prep(t);
    const hRow = Math.min(rows, Math.ceil((cy0 - vh * S) / chh));          // первая строка пола
    for (let row = 0; row < rows; row++) {
      const v0 = (cy0 - (row + 0.5) * chh) / S, refl = row >= hRow, depth = vh - v0;
      const dim = refl ? 0.34 * Math.exp(-depth * 1.9) : 1;
      for (let col = 0; col < cols; col++) {
        const ci = row * cols + col, u0 = ((col + 0.5) * cw - cx0) / S;
        let r, g, b;
        if (!refl) {
          const c = sceneAt(u0, v0, t);
          if (t > ZOOM1) textAt(col, row, u0, t, ci);
          r = c[0]; g = c[1]; b = c[2]; FR[ci] = r; FG[ci] = g; FB[ci] = b;
        } else {
          // отражение: зеркальная клетка с рябью из уже посчитанного
          const mv = vh + depth + 0.012 * Math.sin(u0 * 26 + t * 2.6 + depth * 38) * Math.min(1, depth * 5);
          const mr = Math.round((cy0 - mv * S) / chh - 0.5), mc = col + Math.round(0.008 * Math.sin(depth * 60 - t * 3) * S / cw);
          if (mr < 0 || mr >= hRow || mc < 0 || mc >= cols) { r = g = b = 0; } else { const mi = mr * cols + mc; r = FR[mi] * dim * 0.9; g = FG[mi] * dim; b = FB[mi] * dim * 1.1 + 0.01; }
        }
        r += flash * 0.9; g += flash * 0.8; b += flash * 0.7;
        if (Math.abs(v0 - vh) < 0.012) { const k = 0.07 + 0.1 * Math.exp(-Math.abs(u0) * 1.5); r += k; g += k * 0.8; b += k * 0.6; }
        const I = r > g ? (r > b ? r : b) : (g > b ? g : b), p = ci * 4;
        if (I < 0.045) { data[p + 3] = 0; continue; }
        const lvl = I < 0.16 ? 0 : I < 0.34 ? 1 : I < 0.56 ? 2 : I < 0.82 ? 3 : 4, set = RAMP[lvl];
        const seed = hash(ci * 0.37 + Math.floor(t * (2 + (ci % 5)) + hash(ci) * 9));
        const gi = GIDX[lvl][Math.floor(seed * set.length)];
        mctx.drawImage(atlas, gi * ACW, 0, ACW, ACH, col * cw, row * chh, ACW, ACH);
        const sc = 255 / Math.max(1, I * 0.85);
        data[p] = Math.min(255, r * sc); data[p + 1] = Math.min(255, g * sc); data[p + 2] = Math.min(255, b * sc); data[p + 3] = 255;
      }
    }
    colx.putImageData(img, 0, 0);
    mctx.globalCompositeOperation = 'source-in'; mctx.imageSmoothingEnabled = false; mctx.drawImage(colors, 0, 0, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (shake) ctx.translate((Math.random() - 0.5) * shake * dpr, (Math.random() - 0.5) * shake * dpr);
    ctx.drawImage(mask, 0, 0);
    bctx.clearRect(0, 0, bloom.width, bloom.height); bctx.imageSmoothingEnabled = true; bctx.drawImage(mask, 0, 0, bloom.width, bloom.height);   // свечение: уменьшение без фильтра размытия
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.imageSmoothingEnabled = true; ctx.drawImage(bloom, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // карточка элемента: углерод → (сбой) → азот
    if (t > 0.6 && t < ZOOM0 + 0.2) {
      const a = ss(0.6, 1.3, t) * (1 - ss(ZOOM0 - 0.2, ZOOM0 + 0.2, t)), glitch = t > HIT && t < HIT + 0.5;
      const N = t > HIT + 0.25, x = cx0 + 0.72 * S, y = cy0 - 0.55 * S, w = 0.32 * S, h = 0.36 * S;
      const gx = glitch ? (Math.random() - 0.5) * 14 * dpr : 0;
      ctx.globalAlpha = a; ctx.strokeStyle = N ? 'rgba(120,200,255,0.8)' : 'rgba(255,190,110,0.7)'; ctx.lineWidth = 1.5 * dpr; ctx.strokeRect(x + gx, y, w, h);
      ctx.fillStyle = N ? '#9fd8ff' : '#ffc070'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `500 ${Math.round(0.05 * S)}px "JetBrains Mono", monospace`; ctx.fillText(N ? '7' : '6', x + gx + 0.025 * S, y + 0.02 * S);
      ctx.font = `400 ${Math.round(0.14 * S)}px "Russo One", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(glitch && Math.random() < 0.5 ? (Math.random() < 0.5 ? 'C' : 'N') : N ? 'N' : 'C', x + gx + w / 2, y + 0.09 * S);
      ctx.font = `500 ${Math.round(0.035 * S)}px "JetBrains Mono", monospace`; ctx.fillText(N ? 'Азот' : 'Углерод', x + gx + w / 2, y + 0.26 * S);
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    // подписи под названием
    if (t > ZOOM1 + 1.0) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const a1 = ss(ZOOM1 + 1.0, ZOOM1 + 1.6, t);
      ctx.shadowColor = 'rgba(255,170,60,0.8)'; ctx.shadowBlur = 16 * dpr;
      ctx.font = `400 ${Math.round(Math.max(15, Math.min(26, innerHeight * 0.028)) * dpr)}px "Russo One", sans-serif`;
      ctx.fillStyle = `rgba(255,220,170,${a1})`; ctx.fillText('by N1ks Studio', W / 2, cy0 + 0.2 * S + (1 - a1) * 10 * dpr);
      if (t > ZOOM1 + 1.6) {
        const n = Math.min(SUB.length, Math.floor((t - ZOOM1 - 1.6) / 0.03));
        ctx.shadowColor = 'rgba(255,110,190,0.7)'; ctx.shadowBlur = 12 * dpr;
        ctx.font = `500 ${Math.round(Math.max(11, Math.min(16, innerHeight * 0.017)) * dpr)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = 'rgba(255,225,240,0.8)'; ctx.fillText(SUB.slice(0, n) + (Math.floor(t * 2.4) % 2 || n < SUB.length ? '▌' : ' '), W / 2, cy0 + 0.3 * S);
      }
      ctx.shadowBlur = 0; ctx.textAlign = 'left';
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.25, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  };

  let raf = 0, done = false, start = 0, last = 0, fired = false, slow = 12, nFr = 0;
  const finish = () => {
    if (done) return; done = true; cancelAnimationFrame(raf);
    try { sessionStorage.setItem('oc-intro', '1'); } catch (e) { /* ничего */ }
    wrap.classList.add('out'); document.documentElement.classList.remove('oc-intro-on');
    removeEventListener('keydown', finish); removeEventListener('wheel', finish); removeEventListener('resize', resize);
    setTimeout(() => wrap.remove(), 750);
  };
  wrap.addEventListener('click', finish); addEventListener('keydown', finish); addEventListener('wheel', finish, { passive: true });
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (!start) { start = now; last = now; }
    const t = (now - start) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!fired && t > HIT) { fired = true; shake = 18; }
    if (t > ZOOM1 && t < ZOOM1 + 0.05) shake = 24;
    shake *= Math.exp(-dt * 5);
    const a0 = performance.now(); draw(t); const ms = performance.now() - a0;
    slow = slow * 0.9 + ms * 0.1; nFr++;
    if (nFr > 12 && slow > 22 && quality < 1.6) { quality *= 1.25; resize(); slow = 12; nFr = 0; }
    if (t >= TOTAL) finish();
  };
  const go = () => { resize(); addEventListener('resize', resize); raf = requestAnimationFrame(frame); };
  // шрифты надписи — до построения маски (не дольше 600 мс)
  const fonts = document.fonts ? Promise.race([Promise.all([document.fonts.load('400 40px "Russo One"'), document.fonts.load('500 20px "JetBrains Mono"')]), new Promise((r) => setTimeout(r, 600))]) : Promise.resolve();
  fonts.then(() => (document.body ? go() : document.addEventListener('DOMContentLoaded', go, { once: true })));
  window.__ocIntroAt = (t) => { cancelAnimationFrame(raf); if (!cols) resize(); draw(t); };
})();
