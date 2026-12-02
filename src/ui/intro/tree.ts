// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сцена «древо репозиториев → OVERCLOCK». Из корня n1ks/engine вырастает древо: ветви модулей (core, render, world,
// net, audio, ui, save, fx…), узлы-коммиты, слияния, по рёбрам бегут пакеты данных. Затем каждая светящаяся точка
// древа перелетает на своё место в надписи OVERCLOCK (тысячи частиц по кривым), надпись уплотняется и начинает
// идти снег. Хронометраж (с): 0–7 рост · 7–8.3 древо «дышит», пакеты · 8.3–11.5 перестройка в OVERCLOCK ·
// 11.5– надпись, снег (поздравление — отдельным слоем, opening.ts).
export const TREE_LEN = 21;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (s: number) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

interface Edge { x0: number; y0: number; x1: number; y1: number; t0: number; t1: number; depth: number; hue: number }
interface Node { x: number; y: number; t: number; r: number; hue: number }
interface P { sx: number; sy: number; tx: number; ty: number; d: number; hue: number; ph: number }

const HUES = [196, 168, 262, 32, 330, 140, 48, 210];

export class TreeScene {
  private edges: Edge[] = []; private nodes: Node[] = []; private parts: P[] = [];
  private flakes: { x: number; y: number; r: number; v: number; ph: number }[] = [];
  private W = 0; private H = 0;

  private build(W: number, H: number) {
    this.W = W; this.H = H; this.edges = []; this.nodes = [];
    // структура репозитория: ствол n1ks/engine → 8 модулей веером → подмодули → листья
    const edge = (x0: number, y0: number, x1: number, y1: number, t0: number, depth: number, hue: number) => {
      const dur = 0.35 + Math.hypot(x1 - x0, y1 - y0) / H * 1.4;
      // лёгкий изгиб: ветка — две половинки
      const mx = (x0 + x1) / 2 + (y1 - y0) * 0.08, my = (y0 + y1) / 2 - (x1 - x0) * 0.04;
      this.edges.push({ x0, y0, x1: mx, y1: my, t0, t1: t0 + dur / 2, depth, hue });
      this.edges.push({ x0: mx, y0: my, x1, y1, t0: t0 + dur / 2, t1: t0 + dur, depth, hue });
      this.nodes.push({ x: x1, y: y1, t: t0 + dur, r: [2.2, 1.6, 1.1, 0.8][depth], hue });
      return t0 + dur;
    };
    const bx = W / 2, by = H * 0.97, top = H * 0.62;
    let tt = edge(bx, by, bx, top, 0.2, 0, 196);
    const M = 8;
    for (let i = 0; i < M; i++) {
      const a = -Math.PI * (0.92 - 0.84 * i / (M - 1)), hue = HUES[i], L = H * 0.27 * (0.9 + 0.2 * rnd(i));
      const mx = bx + Math.cos(a) * L * 1.55, my = top + Math.sin(a) * L;
      const t1 = edge(bx, top, mx, my, tt + i * 0.12, 1, hue);
      for (let j = 0; j < 3; j++) {
        const b = a + (j - 1) * 0.42, l2 = L * 0.5;
        const sx = mx + Math.cos(b) * l2 * 1.4, sy = my + Math.sin(b) * l2;
        const t2 = edge(mx, my, sx, sy, t1 + j * 0.1, 2, hue);
        for (let k = 0; k < 2; k++) { const cc = b + (k - 0.5) * 0.5, l3 = l2 * 0.45; edge(sx, sy, sx + Math.cos(cc) * l3 * 1.4, sy + Math.sin(cc) * l3, t2 + k * 0.08, 3, hue); }
      }
    }
    void tt;
    // частицы: точки вдоль рёбер → точки надписи
    const pts: { x: number; y: number; hue: number }[] = [];
    for (const e of this.edges) { const n = Math.max(2, Math.round(Math.hypot(e.x1 - e.x0, e.y1 - e.y0) * 1.4)); for (let i = 0; i < n; i++) { const k = i / n; pts.push({ x: e.x0 + (e.x1 - e.x0) * k, y: e.y0 + (e.y1 - e.y0) * k, hue: e.hue }); } }
    const tc = document.createElement('canvas'); tc.width = Math.round(W); tc.height = Math.round(H);
    const x = tc.getContext('2d', { willReadFrequently: true })!;
    let fs = H * 0.3; x.font = `400 ${fs}px "Russo One", "Arial Black", sans-serif`;
    const tw = x.measureText('OVERCLOCK').width; if (tw > W * 0.86) { fs *= W * 0.86 / tw; x.font = `400 ${fs}px "Russo One", "Arial Black", sans-serif`; }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('OVERCLOCK', W / 2, H * 0.44);
    const id = x.getImageData(0, 0, tc.width, tc.height).data, targ: [number, number][] = [];
    for (let yy = 0; yy < tc.height; yy++) for (let xx = 0; xx < tc.width; xx++) if (id[(yy * tc.width + xx) * 4] > 128) targ.push([xx, yy]);
    this.parts = pts.map((p, i) => { const [tx, ty] = targ[Math.floor(rnd(i * 3.7) * targ.length)] ?? [W / 2, H / 2]; return { sx: p.x, sy: p.y, tx, ty, d: rnd(i * 1.9) * 0.9, hue: p.hue, ph: rnd(i * 5.1) * 6.28 }; });
    const col = document.createElement('canvas'); col.width = tc.width; col.height = tc.height;
    const cx2 = col.getContext('2d')!; cx2.drawImage(tc, 0, 0); cx2.globalCompositeOperation = 'source-in';
    const gr = cx2.createLinearGradient(0, H * 0.3, 0, H * 0.58); gr.addColorStop(0, '#fff1d2'); gr.addColorStop(0.45, '#ffc35c'); gr.addColorStop(1, '#f07a24');
    cx2.fillStyle = gr; cx2.fillRect(0, 0, col.width, col.height);
    this.textMask = col; this.textRaw = tc;
    this.flakes = Array.from({ length: Math.round(W * H / 90) }, (_, i) => ({ x: rnd(i) * W, y: rnd(i + 0.4) * H, r: 0.35 + rnd(i + 0.8) * 0.9, v: 4 + rnd(i + 1.2) * 7, ph: rnd(i + 2) * 6.28 }));
  }
  private textMask: HTMLCanvasElement | null = null; private textRaw: HTMLCanvasElement | null = null;

  draw(c: CanvasRenderingContext2D, cols: number, rows: number, t: number) {
    const K = 1.32, W = cols, H = rows * K;
    if (W !== this.W || H !== this.H) this.build(W, H);
    c.setTransform(1, 0, 0, 1 / K, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    const morph = ss(8.3, 11.5, t), treeA = 1 - ss(8.3, 9.4, t);
    if (treeA > 0) {
      c.lineCap = 'round';
      for (const e of this.edges) {
        const k = clamp((t - e.t0) / (e.t1 - e.t0)); if (k <= 0) continue;
        c.strokeStyle = `hsla(${e.hue}, 85%, ${62 - e.depth * 6}%, ${(0.85 - e.depth * 0.12) * treeA})`; c.lineWidth = [1.4, 1.0, 0.75, 0.6][e.depth];
        c.beginPath(); c.moveTo(e.x0, e.y0); c.lineTo(e.x0 + (e.x1 - e.x0) * k, e.y0 + (e.y1 - e.y0) * k); c.stroke();
        // пакеты данных
        if (k >= 1) { const p = (t * (0.5 + e.depth * 0.15) + e.x0 * 0.013) % 1; c.fillStyle = `hsla(${e.hue}, 100%, 85%, ${0.9 * treeA})`; c.beginPath(); c.arc(e.x0 + (e.x1 - e.x0) * p, e.y0 + (e.y1 - e.y0) * p, 1.1, 0, Math.PI * 2); c.fill(); }
      }
      for (const n of this.nodes) {
        const k = ss(n.t, n.t + 0.35, t); if (k <= 0) continue;
        c.fillStyle = `hsla(${n.hue}, 90%, 72%, ${k * treeA})`; c.beginPath(); c.arc(n.x, n.y, n.r * (1 + 0.15 * Math.sin(t * 3 + n.x)), 0, Math.PI * 2); c.fill();
        c.fillStyle = `rgba(0,0,0,${k * treeA})`; c.beginPath(); c.arc(n.x, n.y, n.r * 0.45, 0, Math.PI * 2); c.fill();
      }
    }
    if (morph > 0) {
      // частицы летят по дугам; цвет — от цвета ветви к тёплому золоту надписи
      for (const p of this.parts) {
        const k = ss(p.d * 0.45, p.d * 0.45 + 0.55, morph);
        const bend = Math.sin(k * Math.PI) * (40 + p.ph * 6);
        const x = p.sx + (p.tx - p.sx) * k + Math.cos(p.ph) * bend * 0.4, y = p.sy + (p.ty - p.sy) * k - bend * 0.5;
        const hue = p.hue + (38 - p.hue) * k, l = 55 + 25 * k;
        c.fillStyle = `hsla(${hue}, 95%, ${l}%, ${0.9})`; c.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      }
    }
    // надпись уплотняется
    const solid = ss(10.6, 12.2, t);
    if (solid > 0 && this.textMask) {
      c.save(); c.globalAlpha = solid;
      c.drawImage(this.textMask, 0, 0);
      // блик по надписи — только по буквам (через маску)
      const sx = (t - 12) * W * 0.35;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = solid * 0.6;
      c.save(); c.beginPath(); c.rect(sx - 18, 0, 36, H); c.clip(); c.drawImage(this.textRaw!, 0, 0); c.restore();
      c.restore();
    }
    // снег
    const snow = ss(12.5, 14.5, t);
    if (snow > 0) {
      for (const f of this.flakes) {
        const y = (f.y + t * f.v) % (H + 4) - 2, x = (f.x + Math.sin(t * 0.7 + f.ph) * 3 + t * 1.2) % W;
        c.fillStyle = `rgba(225,236,255,${(0.35 + f.r * 0.5) * snow})`; c.beginPath(); c.arc(x, y, f.r, 0, Math.PI * 2); c.fill();
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
}
