// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сцена «глаз из символов кода». Рисуется в холст символьного рендерера (по пикселю на клетку). Координаты —
// в «квадратных» единицах: клетка выше, чем шире (1.32), поэтому по Y масштаб 1/1.32 — круг остаётся кругом.
// Хронометраж (с): 0–2.6 сборка из символов · 2.6–4.4 глаз открывается · 4.4–9.2 осматривается · 9.2–10.4 смотрит
// на игрока · 10.4–13.6 камера ныряет в зрачок · 13.6–14 темнота.
export const EYE_LEN = 14;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Взгляд: точки (x, y в долях радиуса хода) и время — плавные «саккады» с дрожанием. */
const LOOK: [number, number, number][] = [
  [4.4, 0, 0], [5.0, -0.85, -0.15], [6.1, -0.8, -0.2], [6.5, 0.55, -0.55], [7.4, 0.6, -0.5], [7.8, 0.85, 0.25], [8.6, 0.8, 0.3], [9.0, -0.3, 0.45], [9.6, 0, 0],
];
function lookAt(t: number) {
  let x = 0, y = 0;
  for (let i = 0; i < LOOK.length - 1; i++) {
    const [t0, x0, y0] = LOOK[i], [t1, x1, y1] = LOOK[i + 1];
    if (t >= t0 && t <= t1) { const k = ss(t0, t0 + Math.min(0.32, t1 - t0), t); x = mix(x0, x1, k); y = mix(y0, y1, k); }
  }
  if (t > LOOK[LOOK.length - 1][0]) { x = 0; y = 0; }
  // микродвижения глаза
  x += Math.sin(t * 7.3) * 0.012 + Math.sin(t * 3.1) * 0.01; y += Math.sin(t * 5.7 + 1) * 0.01;
  return { x, y };
}

export class EyeScene {
  private fibers: { a: number; w: number; c: number; l: number }[] = [];
  private crypts: { a: number; r: number; s: number }[] = [];
  constructor() {
    for (let i = 0; i < 520; i++) this.fibers.push({ a: rnd(i) * Math.PI * 2, w: 0.25 + rnd(i + 0.3) * 0.9, c: rnd(i + 0.7), l: 0.55 + rnd(i + 0.9) * 0.45 });
    for (let i = 0; i < 26; i++) this.crypts.push({ a: rnd(i * 3.1) * Math.PI * 2, r: 0.45 + rnd(i * 5.3) * 0.38, s: 0.04 + rnd(i * 7.7) * 0.05 });
  }

  draw(c: CanvasRenderingContext2D, cols: number, rows: number, t: number) {
    const K = 1.32, W = cols, H = rows * K;   // квадратные единицы
    c.setTransform(1, 0, 0, 1 / K, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const ew = Math.min(W * 0.78, H * 1.7);            // ширина глаза
    const R = ew * 0.205;                               // радиус радужки
    const look = lookAt(t);
    const ix = cx + look.x * ew * 0.17, iy = cy + look.y * ew * 0.06;
    // зрачок: сужается при открытии, расширяется перед погружением
    const pr = R * (0.36 + 0.06 * Math.sin(t * 1.3) - 0.08 * ss(2.6, 4.4, t) + 0.1 * ss(9.6, 10.6, t));
    // погружение: масштаб вокруг зрачка
    const dive = ss(10.4, 13.6, t), zoom = Math.exp(dive * dive * 5.2);
    c.translate(mix(cx, ix, dive), mix(cy, iy, dive)); c.scale(zoom, zoom); c.translate(-mix(cx, ix, dive), -mix(cy, iy, dive));

    // открытие век: 0 — закрыт, 1 — открыт (с лёгким «дожимом»)
    const op = clamp(ss(2.6, 4.2, t) * 1.04 - 0.04 * ss(4.0, 4.6, t));
    const blink = t > 7.95 && t < 8.25 ? 1 - Math.sin((t - 7.95) / 0.3 * Math.PI) * 0.92 : 1;
    const open = op * blink;
    const up = ew * 0.3 * open, dn = ew * 0.2 * open;
    // контур века: верх (k=-1) слева направо, низ (k=1) справа налево; cont — продолжить текущий контур
    const lid = (k: number, cont = false) => {
      if (k < 0) { if (!cont) c.moveTo(cx - ew / 2, cy); c.bezierCurveTo(cx - ew * 0.3, cy - up * 1.25, cx + ew * 0.22, cy - up * 1.3, cx + ew / 2, cy + ew * 0.01); }
      else { if (!cont) c.moveTo(cx + ew / 2, cy + ew * 0.01); c.bezierCurveTo(cx + ew * 0.25, cy + dn * 1.2, cx - ew * 0.3, cy + dn * 1.15, cx - ew / 2, cy); }
    };
    // кожа вокруг: еле заметный объём века и складка
    const skin = c.createRadialGradient(cx, cy - ew * 0.04, ew * 0.25, cx, cy, ew * 0.56);
    skin.addColorStop(0, 'rgba(58,46,52,0.32)'); skin.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = skin; c.beginPath(); c.ellipse(cx, cy, ew * 0.6, ew * 0.34, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(150,120,120,0.5)'; c.lineWidth = Math.max(0.7, ew * 0.006);
    c.beginPath(); c.moveTo(cx - ew * 0.44, cy - ew * 0.06); c.bezierCurveTo(cx - ew * 0.25, cy - ew * 0.3 - up * 0.2, cx + ew * 0.2, cy - ew * 0.32 - up * 0.2, cx + ew * 0.46, cy - ew * 0.04); c.stroke();

    if (open > 0.01) {
      c.save();
      c.beginPath(); lid(-1); lid(1, true); c.closePath(); c.clip();
      // белок
      const sc = c.createRadialGradient(ix, iy, R * 0.8, cx, cy, ew * 0.55);
      sc.addColorStop(0, '#666d79'); sc.addColorStop(0.5, '#4e5560'); sc.addColorStop(1, '#14161b');
      c.fillStyle = sc; c.fillRect(cx - ew, cy - ew, ew * 2, ew * 2);
      // сосуды
      c.strokeStyle = 'rgba(170,70,70,0.35)'; c.lineWidth = 0.5;
      for (let i = 0; i < 14; i++) {
        const sx = i % 2 ? cx - ew * 0.48 : cx + ew * 0.48, sy = cy + (rnd(i) - 0.5) * ew * 0.14, dir = i % 2 ? 1 : -1;
        c.beginPath(); c.moveTo(sx, sy);
        let x = sx, y = sy; for (let k = 0; k < 4; k++) { x += dir * ew * (0.03 + rnd(i * 9 + k) * 0.04); y += (rnd(i * 5 + k) - 0.5) * ew * 0.04; c.lineTo(x, y); }
        c.stroke();
      }
      // радужка: тёмный лимб, бирюзовое поле, янтарная звезда у зрачка
      const ir = c.createRadialGradient(ix, iy, pr, ix, iy, R);
      ir.addColorStop(0, '#ffe08a'); ir.addColorStop(0.24, '#ffb84a'); ir.addColorStop(0.38, '#6ff6ff'); ir.addColorStop(0.72, '#3cc8f0'); ir.addColorStop(0.86, '#1a7fae'); ir.addColorStop(0.95, '#06283a'); ir.addColorStop(1, '#000000');
      c.fillStyle = ir; c.beginPath(); c.arc(ix, iy, R, 0, Math.PI * 2); c.fill();
      // волокна стромы — они и «живут» символами
      c.lineCap = 'round';
      for (const f of this.fibers) {
        const a = f.a + Math.sin(t * 0.3 + f.c * 6) * 0.004;
        const r0 = pr * 1.05, r1 = mix(pr * 1.4, R * 0.97, f.l);
        const wob = Math.sin(f.c * 40) * 0.05;
        c.strokeStyle = f.c > 0.72 ? `rgba(240,200,120,${0.25 + f.w * 0.35})` : f.c > 0.25 ? `rgba(120,220,225,${0.18 + f.w * 0.3})` : `rgba(10,40,55,${0.3 + f.w * 0.3})`;
        c.lineWidth = Math.max(0.35, f.w * R * 0.012);
        c.beginPath(); c.moveTo(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0);
        c.quadraticCurveTo(ix + Math.cos(a + wob) * (r0 + r1) / 2, iy + Math.sin(a + wob) * (r0 + r1) / 2, ix + Math.cos(a) * r1, iy + Math.sin(a) * r1); c.stroke();
      }
      // крипты
      for (const k of this.crypts) { c.fillStyle = 'rgba(4,20,28,0.55)'; c.beginPath(); c.ellipse(ix + Math.cos(k.a) * R * k.r, iy + Math.sin(k.a) * R * k.r, R * k.s * 1.6, R * k.s, k.a, 0, Math.PI * 2); c.fill(); }
      // воротник у зрачка
      c.strokeStyle = 'rgba(255,214,140,0.55)'; c.lineWidth = Math.max(0.6, R * 0.03); c.beginPath(); c.arc(ix, iy, pr * 1.45, 0, Math.PI * 2); c.stroke();
      // зрачок
      c.fillStyle = '#000'; c.beginPath(); c.arc(ix, iy, pr, 0, Math.PI * 2); c.fill();
      // блик и отражение окна
      const hl = c.createRadialGradient(ix - R * 0.35, iy - R * 0.4, 0, ix - R * 0.35, iy - R * 0.4, R * 0.28);
      hl.addColorStop(0, 'rgba(255,255,255,0.95)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hl; c.fillRect(ix - R, iy - R, R * 2, R * 2);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(ix + R * 0.25, iy + R * 0.2, R * 0.09, R * 0.06);
      // тень верхнего века на глазу
      const sh = c.createLinearGradient(0, cy - up * 1.1, 0, cy - up * 0.35);
      sh.addColorStop(0, 'rgba(0,0,0,0.85)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sh; c.fillRect(cx - ew, cy - ew, ew * 2, ew);
      c.restore();
      // край века и ресницы
      c.strokeStyle = 'rgba(90,60,64,0.9)'; c.lineWidth = Math.max(0.8, ew * 0.008); c.beginPath(); lid(-1); c.stroke();
      c.strokeStyle = 'rgba(70,50,56,0.6)'; c.lineWidth = Math.max(0.6, ew * 0.005); c.beginPath(); lid(1); c.stroke();
      c.strokeStyle = 'rgba(30,24,28,0.95)'; c.lineWidth = Math.max(0.6, ew * 0.0045);
      for (let i = 0; i < 46; i++) {
        const u = i / 45, x = mix(cx - ew * 0.46, cx + ew * 0.46, u);
        const yl = cy - up * 1.22 * 4 * u * (1 - u) * 0.95;
        const len = ew * (0.03 + 0.035 * Math.sin(u * Math.PI)) * (0.6 + 0.4 * open);
        c.beginPath(); c.moveTo(x, yl); c.quadraticCurveTo(x + (u - 0.5) * len * 0.6, yl - len * 0.7, x + (u - 0.5) * len * 1.2, yl - len); c.stroke();
      }
    } else {
      // закрытый глаз — линия смыкания
      c.strokeStyle = 'rgba(120,90,96,0.9)'; c.lineWidth = Math.max(0.8, ew * 0.008); c.beginPath(); lid(-1); c.stroke();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);

    // сборка из символов: клетки проявляются по шумовому порогу; в конце — уход в темноту
    const form = ss(0.2, 2.6, t), fadeOut = 1 - ss(13.2, 13.9, t);
    if (form < 1 || fadeOut < 1) {
      const img = c.getImageData(0, 0, cols, rows), d = img.data;
      for (let i = 0, n = cols * rows; i < n; i++) {
        const x = i % cols, y = (i / cols) | 0;
        const th = rnd(x * 0.731 + y * 17.13) * 0.7 + (Math.abs(x - cols / 2) / cols + Math.abs(y - rows / 2) / rows) * 0.3;
        const k = clamp((form - th) * 6) * fadeOut;
        d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k;
      }
      c.putImageData(img, 0, 0);
    }
  }
}
