// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сцена «планета Guloxy»: знак Guloxy (жемчужная планета, кольцо под −21°, спутник на кольце — геометрия и цвета
// из оригинального favicon.svg сайта Guloxy) собирается из символов кода на чёрном. Хронометраж (с):
// 0.3–3.2 планета проявляется · 2.6–5.4 рисуется орбита · 4.8– спутник летит по орбите (за планетой — скрыт) ·
// 10–11 уход в темноту. Надпись «При поддержке команды Guloxy» — отдельным слоем интерфейса (opening.ts).
export const GULOXY_LEN = 11;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class GuloxyScene {
  draw(c: CanvasRenderingContext2D, cols: number, rows: number, t: number) {
    const K = 1.32, W = cols, H = rows * K;
    c.setTransform(1, 0, 0, 1 / K, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const S = Math.min(W, H) / 64 * 0.82;                     // масштаб: знак 64×64 → экран
    const cx = W / 2, cy = H * 0.46;
    c.translate(cx, cy); c.scale(S, S);
    const appear = ss(0.3, 3.2, t), fade = 1 - ss(10, 10.9, t);
    // звёзды
    c.fillStyle = '#9fb6ff';
    for (let i = 0; i < 90; i++) { const a = rnd(i) * 6.28, r = 26 + rnd(i + 3) * 40; c.globalAlpha = (0.15 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + i))) * appear * fade; c.fillRect(Math.cos(a) * r * 1.6, Math.sin(a) * r * 0.9, 0.35, 0.35); }
    c.globalAlpha = 1;
    const ringK = ss(2.6, 5.4, t);                            // доля прорисованной орбиты
    const ring = (front: boolean) => {
      c.save(); c.rotate(-21 * Math.PI / 180);
      const g = c.createLinearGradient(-29.2, 0, 29.2, 0);
      g.addColorStop(0, '#ff7eb6'); g.addColorStop(0.42, '#c9beff'); g.addColorStop(0.78, '#a6e0ff'); g.addColorStop(1, '#ffffff');
      c.strokeStyle = g; c.lineWidth = front ? 2.1 : 1.7; c.globalAlpha = (front ? 1 : 0.42) * fade;
      // передняя половина — нижняя (y>0), задняя — верхняя; рисуем по мере прорисовки орбиты
      const a0 = front ? 0 : Math.PI, a1 = a0 + Math.PI;
      const end = Math.PI * 2 * ringK;          // орбита рисуется от правой точки по ходу часовой
      c.beginPath();
      for (let a = a0; a <= a1 + 1e-6; a += 0.04) { if (a > end) break; const x = Math.cos(a) * 29.2, y = Math.sin(a) * 9.4; if (a === a0) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke(); c.restore();
    };
    ring(false);
    // планета
    c.globalAlpha = appear * fade;
    const pb = c.createRadialGradient(-16.4 * 0.24 + 0, -16.4 * 0.36, 0, -3.9, -5.9, 16.4 * 1.6);
    pb.addColorStop(0, '#ffffff'); pb.addColorStop(0.13, '#f4f2ff'); pb.addColorStop(0.34, '#d2cbff'); pb.addColorStop(0.58, '#a592ff'); pb.addColorStop(0.8, '#6f56e4'); pb.addColorStop(1, '#36247f');
    c.fillStyle = pb; c.beginPath(); c.arc(0, 0, 16.4, 0, Math.PI * 2); c.fill();
    const rim = (x: number, y: number, r: number, col: string, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', String(a))); g.addColorStop(1, col.replace('A', '0')); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 16.4, 0, Math.PI * 2); c.fill(); };
    rim(9.8, 13.8, 21, 'rgba(255,106,166,A)', 0.9);
    rim(-14.4, 4.6, 19, 'rgba(159,220,255,A)', 0.7);
    // медленные облачные полосы — планета живая
    c.save(); c.beginPath(); c.arc(0, 0, 16.4, 0, Math.PI * 2); c.clip();
    for (let i = 0; i < 7; i++) { const y = -13 + i * 4.3, ph = t * 0.5 + i; c.strokeStyle = `rgba(255,255,255,${0.06 + 0.05 * Math.sin(ph)})`; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-17, y + Math.sin(ph) * 0.8); c.bezierCurveTo(-6, y - 1.2, 6, y + 1.4, 17, y + Math.sin(ph + 1) * 0.8); c.stroke(); }
    const sh = c.createRadialGradient(-2.6, -2.9, 9.8, 0, 0, 16.4 * 1.05); sh.addColorStop(0, 'rgba(18,8,48,0)'); sh.addColorStop(1, 'rgba(18,8,48,0.6)');
    c.fillStyle = sh; c.fillRect(-17, -17, 34, 34);
    // блик
    c.save(); c.translate(-5.9, -7.2); c.rotate(-34 * Math.PI / 180); const sp = c.createRadialGradient(0, 0, 0, 0, 0, 5.9); sp.addColorStop(0, 'rgba(255,255,255,0.95)'); sp.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sp; c.scale(1, 0.61); c.beginPath(); c.arc(0, 0, 5.9, 0, Math.PI * 2); c.fill(); c.restore();
    c.restore();
    c.globalAlpha = 1;
    ring(true);
    // спутник: угол по орбите; на задней половине (sin<0 в системе кольца) — за планетой
    if (t > 4.8) {
      const a = 0.17 + (t - 4.8) * 0.62;                    // из стартовой точки знака (24.8, 5.0 в системе кольца)
      const lx = Math.cos(a) * 29.2, ly = Math.sin(a) * 9.4;
      const r = -21 * Math.PI / 180, x = lx * Math.cos(r) - ly * Math.sin(r), y = lx * Math.sin(r) + ly * Math.cos(r);
      const behind = Math.sin(a) < 0 && Math.hypot(x, y) < 16.4;
      const k = ss(4.8, 5.6, t) * fade * (behind ? 0 : 1);
      // след
      for (let i = 1; i < 14; i++) { const b = a - i * 0.05, tx = Math.cos(b) * 29.2, ty = Math.sin(b) * 9.4, X = tx * Math.cos(r) - ty * Math.sin(r), Y = tx * Math.sin(r) + ty * Math.cos(r); if (Math.sin(b) < 0 && Math.hypot(X, Y) < 16.4) continue; c.fillStyle = `rgba(159,220,255,${0.4 * (1 - i / 14) * k})`; c.beginPath(); c.arc(X, Y, 1.6 * (1 - i / 16), 0, Math.PI * 2); c.fill(); }
      const st = c.createRadialGradient(x - 0.9, y - 0.9, 0, x, y, 2.9);
      st.addColorStop(0, `rgba(255,255,255,${k})`); st.addColorStop(0.45, `rgba(211,240,255,${k})`); st.addColorStop(1, `rgba(108,180,238,${k})`);
      c.fillStyle = st; c.beginPath(); c.arc(x, y, 2.9, 0, Math.PI * 2); c.fill();
      const sg = c.createRadialGradient(x, y, 0, x, y, 7); sg.addColorStop(0, `rgba(159,220,255,${0.45 * k})`); sg.addColorStop(1, 'rgba(159,220,255,0)');
      c.fillStyle = sg; c.fillRect(x - 7, y - 7, 14, 14);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // проявление из символов (шумовой порог)
    if (appear < 1) {
      const img = c.getImageData(0, 0, cols, rows), d = img.data;
      for (let i = 0, n = cols * rows; i < n; i++) { const k = clamp((appear - rnd(i * 0.917) * 0.85) * 5); d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
      c.putImageData(img, 0, 0);
    }
  }
}
