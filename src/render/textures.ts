// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Процедурные пиксельные текстуры (рисуются на canvas, NearestFilter).
import * as THREE from 'three';
import { mulberry32 } from '../core/util';

type RGB = [number, number, number];
const T = 16; // размер тайла в пикселях

function px(ctx: CanvasRenderingContext2D, x: number, y: number, c: RGB, k = 1) {
  ctx.fillStyle = `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
  ctx.fillRect(x, y, 1, 1);
}

interface TileSpec { base: RGB; vari: number; specks?: { c: RGB; n: number }[]; pattern?: 'grass' | 'cracks' | 'ripples' | 'stones' }

function drawTile(ctx: CanvasRenderingContext2D, ox: number, oy: number, s: TileSpec, rnd: () => number) {
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const k = 1 - s.vari / 2 + Math.floor(rnd() * 4) / 3 * s.vari;
    px(ctx, ox + x, oy + y, s.base, k);
  }
  if (s.pattern === 'grass') {
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(rnd() * T), y = Math.floor(rnd() * (T - 1));
      px(ctx, ox + x, oy + y, s.base, 1.16); px(ctx, ox + x, oy + y + 1, s.base, 0.84);
    }
  } else if (s.pattern === 'cracks') {
    for (let i = 0; i < 3; i++) {
      let x = Math.floor(rnd() * T), y = Math.floor(rnd() * T);
      for (let j = 0; j < 7; j++) {
        px(ctx, ox + ((x + T) % T), oy + ((y + T) % T), s.base, 0.72);
        if (rnd() < 0.5) x += rnd() < 0.5 ? 1 : -1; else y += 1;
      }
    }
  } else if (s.pattern === 'ripples') {
    for (let y = 2; y < T; y += 5) for (let x = 0; x < T; x++) {
      const yy = y + Math.round(Math.sin((x / T) * Math.PI * 2) * 1.2);
      px(ctx, ox + x, oy + ((yy + T) % T), s.base, 0.9); px(ctx, ox + x, oy + ((yy + 1 + T) % T), s.base, 1.07);
    }
  } else if (s.pattern === 'stones') {
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd() * (T - 2)), y = Math.floor(rnd() * (T - 2));
      px(ctx, ox + x, oy + y, s.base, 1.2); px(ctx, ox + x + 1, oy + y, s.base, 1.12);
      px(ctx, ox + x, oy + y + 1, s.base, 0.8); px(ctx, ox + x + 1, oy + y + 1, s.base, 0.72);
    }
  }
  for (const sp of s.specks ?? []) for (let i = 0; i < sp.n; i++) {
    const x = Math.floor(rnd() * (T - 1)), y = Math.floor(rnd() * (T - 1));
    px(ctx, ox + x, oy + y, sp.c, 1); if (rnd() < 0.6) px(ctx, ox + x + 1, oy + y, sp.c, 0.85);
    if (rnd() < 0.4) px(ctx, ox + x, oy + y + 1, sp.c, 0.75);
  }
}

// порядок = enum Tile в world/gen.ts
const TILES: TileSpec[] = [
  { base: [104, 168, 72], vari: 0.16, pattern: 'grass' },                                   // Grass
  { base: [70, 132, 62], vari: 0.18, pattern: 'grass', specks: [{ c: [96, 78, 48], n: 2 }] }, // ForestGrass
  { base: [222, 204, 150], vari: 0.1 },                                                     // Sand
  { base: [232, 228, 218], vari: 0.07, pattern: 'cracks' },                                 // Salt
  { base: [122, 122, 128], vari: 0.18, pattern: 'cracks' },                                 // Rock
  { base: [238, 244, 250], vari: 0.05 },                                                    // Snow
  { base: [128, 92, 60], vari: 0.16 },                                                      // Dirt
  { base: [140, 136, 130], vari: 0.16, pattern: 'stones' },                                 // Gravel
  { base: [92, 90, 92], vari: 0.16, pattern: 'stones', specks: [{ c: [28, 28, 32], n: 9 }] },   // Coal
  { base: [136, 112, 100], vari: 0.14, pattern: 'stones', specks: [{ c: [196, 110, 70], n: 8 }] }, // Iron
  { base: [124, 122, 112], vari: 0.14, pattern: 'stones', specks: [{ c: [226, 132, 60], n: 5 }, { c: [70, 170, 140], n: 4 }] }, // Copper
  { base: [176, 170, 100], vari: 0.16, pattern: 'grass' },                                  // DryGrass
  { base: [226, 190, 122], vari: 0.09, pattern: 'ripples' },                                // DesertSand
  { base: [98, 86, 66], vari: 0.12 },                                                       // Mud
  { base: [186, 120, 88], vari: 0.1, pattern: 'cracks' },                                   // Clay
  { base: [128, 130, 134], vari: 0.14, pattern: 'stones', specks: [{ c: [214, 222, 230], n: 8 }] }, // Tin
  { base: [52, 46, 44], vari: 0.12, pattern: 'ripples', specks: [{ c: [18, 16, 18], n: 10 }, { c: [96, 80, 110], n: 3 }] }, // Oil
  { base: [96, 104, 92], vari: 0.14, pattern: 'stones', specks: [{ c: [120, 255, 90], n: 7 }, { c: [60, 150, 50], n: 4 }] }, // Uranium
];

/** Средние цвета тайлов (для карты). */
export const TILE_COLORS = (): [number, number, number][] => TILES.map((t) => t.base);

function canvasTex(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/** Атлас земли 4x4 тайла, каждый тайл с рамкой-повтором в 1px от протечек. */
export const ATLAS_N = 5;
export const ATLAS_PAD = 8;   // ячейка 16+8+8 = 32 px: mip-уровни считаются по ячейкам без протечек между тайлами
export function makeTerrainAtlas(): THREE.CanvasTexture {
  const cell = T + ATLAS_PAD * 2;
  const [c, ctx] = makeCanvas(cell * ATLAS_N, cell * ATLAS_N);
  const rnd = mulberry32(1337);
  const [tc, tctx] = makeCanvas(T, T);
  TILES.forEach((s, i) => {
    drawTile(tctx, 0, 0, s, rnd);
    const ox = (i % ATLAS_N) * cell, oy = Math.floor(i / ATLAS_N) * cell;
    // повторяем тайл 3x3 со сдвигом, чтобы поля содержали продолжение
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      ctx.save();
      ctx.beginPath(); ctx.rect(ox, oy, cell, cell); ctx.clip();
      ctx.drawImage(tc, ox + ATLAS_PAD + dx * T, oy + ATLAS_PAD + dy * T);
      ctx.restore();
    }
  });
  const tex = canvasTex(c);
  // Вдали пиксельные тайлы давали муар. Свои mip-уровни: каждая ячейка уменьшается отдельно (среднее 2×2),
  // поэтому соседние тайлы не смешиваются; вблизи (magFilter) — по-прежнему чёткие пиксели.
  const levels: HTMLCanvasElement[] = [c];
  let prev = ctx.getImageData(0, 0, c.width, c.height), w = c.width;
  while (w > 1) {
    const nw = Math.max(1, w >> 1), [lc, lctx] = makeCanvas(nw, nw), out = lctx.createImageData(nw, nw);
    for (let y = 0; y < nw; y++) for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const sx = Math.min(w - 1, x * 2 + i), sy = Math.min(w - 1, y * 2 + j), o = (sy * w + sx) * 4; r += prev.data[o]; g += prev.data[o + 1]; b += prev.data[o + 2]; n++; }
      const o = (y * nw + x) * 4; out.data[o] = r / n; out.data[o + 1] = g / n; out.data[o + 2] = b / n; out.data[o + 3] = 255;
    }
    lctx.putImageData(out, 0, 0); levels.push(lc); prev = out; w = nw;
  }
  tex.mipmaps = levels as unknown as typeof tex.mipmaps;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}
/** UV-прямоугольник тайла [u0, v0, u1, v1]. */
export function tileUV(i: number): [number, number, number, number] {
  const cell = T + ATLAS_PAD * 2, size = cell * ATLAS_N;
  const ox = (i % ATLAS_N) * cell + ATLAS_PAD, oy = Math.floor(i / ATLAS_N) * cell + ATLAS_PAD;
  return [ox / size, 1 - (oy + T) / size, (ox + T) / size, 1 - oy / size];
}

/** Нейтральная пиксельная «зернистость» для моделей (умножается на цвет вершин). */
export function makeDetailTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32, 32);
  const rnd = mulberry32(77);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const v = 205 + Math.floor(rnd() * 4) * 16;
    ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, 1, 1);
  }
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rnd() * 31), y = Math.floor(rnd() * 31);
    ctx.fillStyle = 'rgb(176,176,176)'; ctx.fillRect(x, y, rnd() < 0.5 ? 2 : 1, 1);
  }
  return canvasTex(c, true);
}

export function makeWaterTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32, 32);
  const rnd = mulberry32(5);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const k = 0.94 + Math.floor(rnd() * 3) * 0.03;
    px(ctx, x, y, [58, 140, 200], k);
  }
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rnd() * 28), y = Math.floor(rnd() * 32), l = 2 + Math.floor(rnd() * 4);
    for (let j = 0; j < l; j++) px(ctx, (x + j) % 32, y, [150, 210, 240]);
  }
  return canvasTex(c, true);
}

/** Пиксельный диск (солнце/луна). */
export function makeDiscTex(color: RGB, craters = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 16);
  const rnd = mulberry32(9);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 7.2) px(ctx, x, y, color, d > 6 ? 0.9 : 1);
  }
  if (craters) for (let i = 0; i < 6; i++) {
    const x = 3 + Math.floor(rnd() * 10), y = 3 + Math.floor(rnd() * 10);
    px(ctx, x, y, color, 0.78); px(ctx, x + 1, y, color, 0.84);
  }
  return canvasTex(c);
}
