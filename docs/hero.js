// OVERCLOCK — первый экран сайта: «OVERCLOCK» из символов кода (как в конце заставки) с отражением
// на глянцевом полу и живой атом азота вокруг названия: 7 электронов на трёх наклонных орбитах.
// Лёгкий холст: сетка символов (dpr 1), ~30 кадров/с, пауза вне экрана и в скрытой вкладке,
// при «уменьшить движение» — один неподвижный кадр. Текст h1 остаётся в документе (прозрачным).
(() => {
  const hero = document.querySelector('.hero'), cv = hero && hero.querySelector('.hero-cv'), h1 = hero && hero.querySelector('.logo-type');
  if (!cv || !h1 || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  root.classList.add('cv');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const introShown = root.classList.contains('oc-intro-on');

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ss = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k;
  const fract = (x) => x - Math.floor(x);
  const hash = (n) => fract(Math.sin(n * 12.9898 + 78.233) * 43758.5453);
  const RAMP = ['.`\',', ':;-~_', '=+/\\|<>', '(){}[]*?!', '#%&@$01'];
  const GLYPHS = RAMP.join('');
  const GIDX = RAMP.map((set) => [...set].map((ch) => GLYPHS.indexOf(ch)));

  const atlas = document.createElement('canvas'), mask = document.createElement('canvas'), colors = document.createElement('canvas'), bloom = document.createElement('canvas'), textM = document.createElement('canvas');
  const tint = document.createElement('canvas');
  const mctx = mask.getContext('2d'), colx = colors.getContext('2d'), bctx = bloom.getContext('2d'), tctx = textM.getContext('2d', { willReadFrequently: true });
  let quality = 1, slow = 6, nFr = 0;
  let W = 0, H = 0, cols = 0, rows = 0, cw = 0, chh = 0, img = null;
  let R = new Float32Array(0), G = R, B = R, TM = R, TG = R, tcells = new Int32Array(0);
  let hr = 0, tTop = 0, tBot = 0, tL = 0, tRt = 0, tcx = 0, tcy = 0, tW = 0, tH = 0;
  let ringI = new Int32Array(0), ringW = new Float32Array(0);
  // орбиты азота: 2 электрона на внутренней, 3 + 2 на внешних (всего 7)
  const ORB = [
    { rx: 0.5, tilt: 0.3, rot: -0.1, sp: 1.05, e: [0, Math.PI] },
    { rx: 0.62, tilt: 0.24, rot: 0.16, sp: -0.72, e: [0.4, 0.4 + 2.094, 0.4 + 4.189] },
    { rx: 0.57, tilt: 0.42, rot: -0.42, sp: 0.86, e: [1.3, 1.3 + Math.PI] },
  ];
  let OR = [];   // орбиты в пикселях: rx, ry, cos, sin

  const resize = () => {
    const hrRect = hero.getBoundingClientRect();
    W = Math.max(1, Math.round(hrRect.width)); H = Math.max(1, Math.round(hrRect.height));
    cv.width = W; cv.height = H; mask.width = W; mask.height = H;
    const target = (W < 640 ? 4 : W < 1100 ? 6 : 7.2) * quality;
    cols = Math.max(56, Math.min(300, Math.round(W / target)));
    cw = W / cols; chh = cw * 1.32; rows = Math.ceil(H / chh);
    colors.width = cols; colors.height = rows; img = colx.createImageData(cols, rows);
    bloom.width = Math.ceil(W / 10); bloom.height = Math.ceil(H / 10);
    const n = cols * rows; R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n);
    const ACW = Math.ceil(cw);
    atlas.width = ACW * GLYPHS.length; atlas.height = Math.ceil(chh);
    const a = atlas.getContext('2d'); a.clearRect(0, 0, atlas.width, atlas.height);
    a.fillStyle = '#fff'; a.textAlign = 'center'; a.textBaseline = 'middle';
    a.font = `700 ${Math.round(chh * 0.86)}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    for (let i = 0; i < GLYPHS.length; i++) a.fillText(GLYPHS[i], (i + 0.5) * ACW, chh * 0.52);

    // маска названия — там же, где лежит текст h1 (каждый кусок — свой прямоугольник: на телефоне две строки)
    const pieces = [];
    for (const nd of h1.childNodes) {
      if (nd.nodeType !== 3 || !nd.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(nd);
      const r = rg.getBoundingClientRect();
      if (r.width > 0) pieces.push({ t: nd.textContent.trim(), x: r.left - hrRect.left, y: r.top - hrRect.top, w: r.width, h: r.height });
    }
    const fs0 = parseFloat(getComputedStyle(h1).fontSize) || 120;
    const F = (s) => `400 ${s}px "Russo One", "Arial Black", Impact, sans-serif`;
    const paint = (g) => {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const p of pieces) { g.font = F(fs0); const w0 = g.measureText(p.t).width; g.font = F(w0 > 0 ? fs0 * p.w / w0 : fs0); g.fillText(p.t, p.x + p.w / 2, p.y + p.h / 2); }
    };
    textM.width = cols; textM.height = rows;
    tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, cols, rows);
    tctx.setTransform(1 / cw, 0, 0, 1 / chh, 0, 0); paint(tctx);
    // мягкая «заливка» букв под символами — в половинном разрешении, не зависит от сетки: название читается всегда
    tint.width = Math.ceil(W / 2); tint.height = Math.ceil(H / 2);
    const tg = tint.getContext('2d'); tg.setTransform(0.5, 0, 0, 0.5, 0, 0); paint(tg);
    tg.setTransform(1, 0, 0, 1, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = 'rgb(255,150,40)'; tg.fillRect(0, 0, tint.width, tint.height); tg.globalCompositeOperation = 'source-over';
    const md = tctx.getImageData(0, 0, cols, rows).data;
    TM = new Float32Array(n); TG = new Float32Array(n);
    for (let i = 0; i < n; i++) TM[i] = md[i * 4 + 3] / 255;
    tTop = rows; tBot = -1; tL = cols; tRt = -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (TM[r * cols + c] > 0.35) { if (r < tTop) tTop = r; if (r > tBot) tBot = r; if (c < tL) tL = c; if (c > tRt) tRt = c; }
    if (tBot < 0) { tTop = tBot = Math.round(rows * 0.4); tL = Math.round(cols * 0.2); tRt = Math.round(cols * 0.8); }
    const list = [];
    for (let r = Math.max(0, tTop - 3); r <= Math.min(rows - 1, tBot + 3); r++) for (let c = Math.max(0, tL - 4); c <= Math.min(cols - 1, tRt + 4); c++) {
      let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const rr = r + dy, cc = c + dx; if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) s += TM[rr * cols + cc]; }
      const i = r * cols + c; TG[i] = s / 35;
      if (TM[i] >= 0.35 || TG[i] >= 0.07) list.push(i);
    }
    tcells = Int32Array.from(list);
    hr = tBot + 1; tW = (tRt - tL + 1) * cw; tH = (tBot - tTop + 1) * chh;
    tcx = ((tL + tRt + 1) / 2) * cw; tcy = ((tTop + tBot + 1) / 2) * chh;

    // орбиты: кольца неподвижны — клетки и яркость считаем один раз
    OR = ORB.map((o) => { const rx = o.rx * tW * 1.04, ry = rx * o.tilt; return { rx, ry, c: Math.cos(o.rot), s: Math.sin(o.rot) }; });
    const acc = new Map();
    OR.forEach((o) => {
      const steps = Math.ceil((2 * Math.PI * o.rx) / (cw * 0.5));
      for (let k = 0; k < steps; k++) {
        const ang = (k / steps) * Math.PI * 2, [px, py, z] = orbPx(o, ang);
        const c = Math.floor(px / cw), r = Math.floor(py / chh);
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const i = r * cols + c;
        if (z < 0 && TM[i] > 0.3) continue;           // задняя половина орбиты прячется за названием
        acc.set(i, Math.max(acc.get(i) ?? 0, z < 0 ? 0.17 : 0.4));
      }
    });
    ringI = Int32Array.from(acc.keys()); ringW = Float32Array.from(acc.values());
  };
  // точка орбиты в пикселях холста + глубина (−1 сзади … 1 спереди)
  const orbPx = (o, ang) => { const x = Math.cos(ang) * o.rx, y = Math.sin(ang) * o.ry; return [tcx + x * o.c - y * o.s, tcy + x * o.s + y * o.c, Math.sin(ang)]; };
  const splat = (px, py, r, g, b, k, rad) => {
    const c0 = px / cw - 0.5, r0 = py / chh - 0.5, ext = Math.ceil(rad * 2.2);
    for (let dy = -ext; dy <= ext; dy++) {
      const rr = Math.round(r0) + dy; if (rr < 0 || rr >= rows) continue;
      for (let dx = -ext; dx <= ext; dx++) {
        const cc = Math.round(c0) + dx; if (cc < 0 || cc >= cols) continue;
        const ex = cc - c0, ey = (rr - r0) * 1.32, d2 = ex * ex + ey * ey, w = Math.exp(-d2 / (rad * rad)) * k;
        if (w < 0.01) continue;
        const i = rr * cols + cc; R[i] += r * w; G[i] += g * w; B[i] += b * w;
      }
    }
  };

  const T_IN = introShown || RM ? -10 : 0;    // после заставки название уже собрано — переход без шва
  const draw = (t) => {
    R.fill(0); G.fill(0); B.fill(0);
    const ti = t - T_IN;
    // название: золото → оранжевый, бегущий блик, появление столбцами слева направо
    const span = Math.max(1, tRt - tL);
    for (let k = 0; k < tcells.length; k++) {
      const i = tcells[k], c = i % cols, m = TM[i], g = TG[i], u = (c - tL) / span;
      const tr = 0.15 + u * 0.9 + hash(i * 1.3) * 0.3;
      if (ti < tr - 0.4) continue;
      const kk = clamp01(0.75 - u * 0.6), rr = 1.0, gg = mix(0.55, 0.86, kk), bb = mix(0.16, 0.42, kk);
      const sw = Math.exp(-(((u - (-0.4 + ((ti % 6.5) / 6.5) * 2.2)) / 0.06) ** 2));
      if (m >= 0.35) {
        if (ti < tr) { const q = 0.35 * (1 - (tr - ti) / 0.4); R[i] += q; G[i] += q * 0.9; B[i] += q * 0.8; continue; }
        const q = (m < 0.6 ? 0.6 : 1.0) + Math.exp(-(ti - tr) * 6) * 1.3 + sw * 1.0;
        R[i] += rr * q; G[i] += gg * q; B[i] += bb * q;
      } else if (ti > tr) { const q = g * 0.42 * ss(tr, tr + 0.5, ti); R[i] += rr * q; G[i] += gg * 0.8 * q; B[i] += bb * q; }
    }
    // орбиты
    const ra = ss(0.3, 1.4, ti) * (0.85 + 0.15 * Math.sin(t * 1.3));
    for (let k = 0; k < ringI.length; k++) { const i = ringI[k], w = ringW[k] * ra; R[i] += 0.4 * w; G[i] += 0.72 * w; B[i] += 1.0 * w; }
    // электроны с хвостами; за названием их не видно
    const ea = ss(0.6, 1.6, ti), rad = Math.max(0.9, 1.25 * (9 / Math.max(5, cw)) ** 0.3);
    if (ea > 0.01) ORB.forEach((o, oi) => {
      const P = OR[oi];
      for (const ph of o.e) {
        const ang = ph + t * o.sp;
        for (let j = 7; j >= 0; j--) {
          const [px, py, z] = orbPx(P, ang - Math.sign(o.sp) * j * 0.055);
          const c = Math.floor(px / cw), r = Math.floor(py / chh);
          if (z < 0 && c >= 0 && r >= 0 && c < cols && r < rows && TM[r * cols + c] > 0.3) continue;
          const dz = z < 0 ? 0.5 : 1, k = (j === 0 ? 1.7 : 0.5 * (1 - j / 8)) * dz * ea;
          splat(px, py, 0.55, 0.95, 1.0, k, j === 0 ? rad : rad * 0.7);
          if (j === 0) splat(px, py, 0.5, 0.85, 1.0, 0.2 * dz * ea, rad * 2.4);
        }
      }
    });
    // ядро-название чуть светится изнутри
    // отражение на полу: зеркальная строка с рябью, затухает вниз
    const data = img.data, ACW = Math.ceil(cw), ACH = Math.ceil(chh);
    const refRows = Math.max(3, Math.round((tBot - tTop + 1) * 1.15)), dimK = Math.max(1, (tBot - tTop + 1) * 0.5);
    for (let row = hr; row < Math.min(rows, hr + refRows); row++) {
      const d = row - hr, dim = 0.36 * Math.exp(-d / dimK);
      for (let col = 0; col < cols; col++) {
        const mr = hr - 1 - d + Math.round(Math.sin(col * 0.35 + t * 2.4 + d * 1.3) * Math.min(1, d * 0.4) * 0.6);
        const mc = col + Math.round(Math.sin(d * 1.7 - t * 3) * 0.8 * Math.min(1, d * 0.3));
        if (mr < 0 || mr >= hr || mc < 0 || mc >= cols) continue;
        const mi = mr * cols + mc, i = row * cols + col;
        R[i] += R[mi] * dim * 0.9; G[i] += G[mi] * dim; B[i] += B[mi] * dim * 1.1;
      }
    }
    // линия горизонта под названием
    if (hr < rows) for (let col = Math.max(0, tL - 30); col <= Math.min(cols - 1, tRt + 30); col++) {
      const u = (col - (tL + tRt) / 2) / Math.max(1, (tRt - tL) / 2), k = (0.05 + 0.12 * Math.exp(-u * u * 1.4)) * ss(0.2, 1.2, ti), i = hr * cols + col;
      R[i] += k; G[i] += k * 0.8; B[i] += k * 0.6;
    }
    // символы
    mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, W, H);
    for (let i = 0, n = cols * rows; i < n; i++) {
      const r = R[i], g = G[i], b = B[i], I = r > g ? (r > b ? r : b) : (g > b ? g : b), p = i * 4;
      if (I < 0.05) { data[p + 3] = 0; continue; }
      const lvl = I < 0.16 ? 0 : I < 0.34 ? 1 : I < 0.56 ? 2 : I < 0.82 ? 3 : 4, set = GIDX[lvl];
      const seed = hash(i * 0.37 + Math.floor(t * (1.5 + (i % 5) * 0.6) + hash(i) * 9));
      const gi = set[Math.floor(seed * set.length)], row = (i / cols) | 0, col = i - row * cols;
      mctx.drawImage(atlas, gi * ACW, 0, ACW, ACH, col * cw, row * chh, ACW, ACH);
      const sc = 255 / Math.max(1, I * 0.85);
      data[p] = Math.min(255, r * sc); data[p + 1] = Math.min(255, g * sc); data[p + 2] = Math.min(255, b * sc); data[p + 3] = 255;
    }
    colx.putImageData(img, 0, 0);
    mctx.globalCompositeOperation = 'source-in'; mctx.imageSmoothingEnabled = false; mctx.drawImage(colors, 0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, W, H);
    const fa = ss(0.4, 1.6, ti);
    if (fa > 0) {
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = (W < 640 ? 0.45 : 0.24) * fa; ctx.drawImage(tint, 0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.05 * fa; ctx.translate(0, 2 * hr * chh); ctx.scale(1, -1); ctx.drawImage(tint, 0, 0, W, H); ctx.restore();
      const y0 = hr * chh, y1 = (hr + (tBot - tTop + 1) * 1.15) * chh, fade = ctx.createLinearGradient(0, y0, 0, y1);
      fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = fade; ctx.fillRect(0, y0, W, y1 - y0);
      ctx.fillStyle = '#000'; ctx.fillRect(0, y1, W, H - y1); ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(mask, 0, 0);
    bctx.clearRect(0, 0, bloom.width, bloom.height); bctx.imageSmoothingEnabled = true; bctx.drawImage(mask, 0, 0, bloom.width, bloom.height);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85; ctx.imageSmoothingEnabled = true; ctx.drawImage(bloom, 0, 0, W, H);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };

  // ── цикл: ~30 кадров/с, только когда первый экран виден ──
  let raf = 0, start = 0, last = 0, visible = true, ready = false;
  const frame = (now) => {
    raf = 0;
    if (!visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (!start) start = now;
    const behind = root.classList.contains('oc-intro-on');   // под заставкой — редко, лишь бы кадр был готов
    if (now - last < (behind ? 400 : 33)) return;
    last = now;
    const a0 = performance.now(); draw((now - start) / 1000); const ms = performance.now() - a0;
    if (!behind) { slow = slow * 0.9 + ms * 0.1; nFr++; if (nFr > 20 && slow > 12 && quality < (W < 640 ? 1.3 : 1.6)) { quality = Math.min(W < 640 ? 1.3 : 1.6, quality * 1.25); slow = 6; nFr = 0; resize(); } }
  };
  const kick = () => { if (!ready) return; if (RM) { draw(12); return; } if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };
  let rzT = 0;
  const onResize = () => { clearTimeout(rzT); rzT = setTimeout(() => { resize(); if (RM || !raf) draw(RM ? 12 : last ? (last - start) / 1000 : 0); kick(); }, 120); };
  const go = () => {
    resize(); ready = true;
    draw(RM ? 12 : 0); kick();
    if ('ResizeObserver' in window) { let first = true; new ResizeObserver(() => { if (first) { first = false; return; } onResize(); }).observe(hero); } else addEventListener('resize', onResize);
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }).observe(hero);
    document.addEventListener('visibilitychange', kick);
  };
  const fonts = document.fonts ? Promise.race([Promise.all([document.fonts.load('400 40px "Russo One"'), document.fonts.load('500 20px "JetBrains Mono"')]), new Promise((r) => setTimeout(r, 800))]) : Promise.resolve();
  fonts.then(() => requestAnimationFrame(go));
  window.__heroInfo = () => ({ cols, rows, quality, cw, tTop, tBot, tL, tRt, hr });
  window.__heroAt = (t) => { cancelAnimationFrame(raf); raf = 0; visible = false; resize(); draw(t); };
})();
