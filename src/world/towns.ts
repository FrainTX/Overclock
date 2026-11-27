// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Торговые города NPC: детерминированно по seed. Дома — статичная декорация, контора — особая постройка завода.
import * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import { hash2, mulberry32 } from '../core/util';
import type { WorldGen } from './gen';
import { WATER_LEVEL } from './gen';

export interface House { x: number; z: number; w: number; d: number; rot: number; style: number; y: number }
export interface Town { id: string; name: string; x: number; z: number; houses: House[]; market: { x: number; z: number; rot: number } }

const REGION = 640;
const N1 = ['Медно', 'Паро', 'Угле', 'Железно', 'Котло', 'Стале', 'Шестерне', 'Клёпо', 'Литей', 'Рудо'];
const N2 = ['горск', 'вальск', 'дымск', 'бург', 'поль', 'град', 'ярск', 'озёрск', 'брод', 'город'];

function flat(gen: WorldGen, x: number, z: number, r: number): number | null {
  const h0 = gen.height(x, z);
  if (h0 < WATER_LEVEL + 1.2 || h0 > 22 || gen.mountain(x, z) > 0.05) return null;
  for (let a = 0; a < 8; a++) {
    const h = gen.height(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r);
    if (Math.abs(h - h0) > 2.2 || h < WATER_LEVEL + 0.8) return null;
  }
  return h0;
}

export class TownGen {
  private cache = new Map<string, Town | null>();
  constructor(private gen: WorldGen, private spawn: { x: number; z: number }) {}

  /** Город региона (rx,rz) или null. Регион со спауном всегда содержит город недалеко от игрока. */
  region(rx: number, rz: number): Town | null {
    const key = rx + ',' + rz;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const seed = this.gen.seed;
    const home = Math.floor(this.spawn.x / REGION) === rx && Math.floor(this.spawn.z / REGION) === rz;
    let town: Town | null = null;
    if (home || hash2(rx, rz, seed ^ 0x7a11) < 0.55) {
      const rnd = mulberry32((hash2(rx, rz, seed ^ 0x3c3c) * 4294967296) >>> 0);
      // кандидаты: для домашнего региона — кольцо 140–260 м от спауна
      for (let tries = 0; tries < 60 && !town; tries++) {
        let x: number, z: number;
        if (home) { const a = rnd() * Math.PI * 2, r = 140 + rnd() * 120; x = this.spawn.x + Math.cos(a) * r; z = this.spawn.z + Math.sin(a) * r; }
        else { x = rx * REGION + 80 + rnd() * (REGION - 160); z = rz * REGION + 80 + rnd() * (REGION - 160); }
        x = Math.round(x); z = Math.round(z);
        if (flat(this.gen, x, z, 16) === null) continue;
        const name = N1[Math.floor(rnd() * N1.length)] + N2[Math.floor(rnd() * N2.length)];
        const houses: House[] = [];
        const n = 7 + Math.floor(rnd() * 6);
        for (let i = 0; i < n * 3 && houses.length < n; i++) {
          const a = rnd() * Math.PI * 2, r = 7 + rnd() * 13;
          const w = 3 + Math.floor(rnd() * 3), d = 3 + Math.floor(rnd() * 2), rot = Math.floor(rnd() * 4);
          const hx = Math.round(x + Math.cos(a) * r), hz = Math.round(z + Math.sin(a) * r);
          const [ww, dd] = rot % 2 ? [d, w] : [w, d];
          if (houses.some((h) => Math.abs(h.x + h.w / 2 - (hx + ww / 2)) < (h.w + ww) / 2 + 1.5 && Math.abs(h.z + h.d / 2 - (hz + dd / 2)) < (h.d + dd) / 2 + 1.5)) continue;
          if (Math.abs(hx + ww / 2 - x) < 5 && Math.abs(hz + dd / 2 - z) < 5) continue; // площадь
          let y = -1e9, lo = 1e9;
          for (const [cx, cz] of [[hx, hz], [hx + ww, hz], [hx, hz + dd], [hx + ww, hz + dd]]) { const h = this.gen.height(cx, cz); y = Math.max(y, h); lo = Math.min(lo, h); }
          if (lo < WATER_LEVEL + 0.3 || y - lo > 2.5) continue;
          houses.push({ x: hx, z: hz, w: ww, d: dd, rot, style: Math.floor(rnd() * 3), y });
        }
        town = { id: key, name, x, z, houses, market: { x: x - 1, z: z - 1, rot: Math.floor(rnd() * 4) } };
      }
    }
    this.cache.set(key, town);
    return town;
  }
  /** Точка внутри города (там не растут деревья). */
  inTown(x: number, z: number): boolean {
    for (let rz = Math.floor((z - 300) / REGION); rz <= Math.floor((z + 300) / REGION); rz++)
      for (let rx = Math.floor((x - 300) / REGION); rx <= Math.floor((x + 300) / REGION); rx++) {
        const t = this.region(rx, rz);
        if (t && Math.abs(t.x + 4 - x) < 27 && Math.abs(t.z + 4 - z) < 27 && Math.hypot(t.x + 4 - x, t.z + 4 - z) < 27) return true;
      }
    return false;
  }
  /** Города в радиусе r от точки. */
  near(x: number, z: number, r: number): Town[] {
    const out: Town[] = [];
    const R = r + 300; // город домашнего региона может стоять за его границей
    for (let rz = Math.floor((z - R) / REGION); rz <= Math.floor((z + R) / REGION); rz++)
      for (let rx = Math.floor((x - R) / REGION); rx <= Math.floor((x + R) / REGION); rx++) {
        const t = this.region(rx, rz);
        if (t && Math.hypot(t.x - x, t.z - z) < r) out.push(t);
      }
    return out;
  }
}

const STONE = 0x8d8a86, STONE_D = 0x6f6c68, TIMBER = 0x5a3a22, TIMBER_L = 0x7a5232, GLASS = 0x9fd8ee, IRON = 0x3a3c42;
// стили домов: штукатурка с фахверком, кирпичный двухэтажный, каменный коттедж, деревянная лавка
const STYLES = [
  { wall: 0xe2d4b0, roof: 0x9a3e2c, trim: TIMBER, floors: 1, frame: true },
  { wall: 0xb0603e, roof: 0x47586a, trim: 0xe8e0cc, floors: 2, frame: false },
  { wall: 0xa9a59c, roof: 0x6a4a2a, trim: TIMBER, floors: 1, frame: false },
  { wall: 0xb98a52, roof: 0x3f6a4a, trim: TIMBER, floors: 1, frame: true },
];
const SHUTTER = [0x3f6a4a, 0x7a2e2a, 0x35557a, 0x8a6a2a];

/** Меш города: все дома одним буфером. Дома стоят строго по сетке, на ровном каменном цоколе. */
export function buildTownMesh(t: Town, mat: THREE.Material, heightAt: (x: number, z: number) => number): THREE.Mesh {
  const g = new GeoBuilder();
  const rnd = mulberry32((hash2(t.x, t.z, 0x51f1) * 4294967296) >>> 0);
  for (const h of t.houses) {
    const st = STYLES[(h.style + (h.x * 7 + h.z * 13)) & 3];
    const shut = SHUTTER[(h.x * 3 + h.z * 5) & 3];
    const cx = h.x + h.w / 2, cz = h.z + h.d / 2, rot = (h.rot % 4) * Math.PI / 2;
    const [lw, ld] = h.rot % 2 ? [h.d, h.w] : [h.w, h.d];      // локальные ширина (x) и глубина (z); фасад — локальный +z
    const cs = Math.cos(rot), sn = Math.sin(rot);
    // коробка в локальных координатах дома (lx, lz), y — от верха цоколя
    const lo = Math.min(heightAt(h.x, h.z), heightAt(h.x + h.w, h.z + h.d), heightAt(h.x + h.w, h.z), heightAt(h.x, h.z + h.d));
    const base = h.y + 0.25;
    const B = (lx: number, y: number, lz: number, w: number, hh: number, d: number, col: number, o: Record<string, number> = {}) =>
      g.box(cx + lx * cs + lz * sn, base + y, cz - lx * sn + lz * cs, w, hh, d, col, { ...o, rotY: rot });
    const W = lw - 0.3, D = ld - 0.3;                           // стены
    const fh = 2.3, wallH = fh * st.floors + (st.floors > 1 ? 0.1 : 0);

    // цоколь: от самой низкой точки земли до ровной площадки
    g.box(cx, lo - 0.4, cz, h.w + 0.1, base - lo + 0.4, h.d + 0.1, STONE_D);
    g.box(cx, base - 0.12, cz, h.w + 0.22, 0.12, h.d + 0.22, STONE);
    // стены
    B(0, 0, 0, W, wallH, D, st.wall);
    B(0, 0, 0, W + 0.06, 0.32, D + 0.06, STONE, { shade: 0.95 });                    // каменный низ
    // угловые стойки и пояса
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx * W / 2, 0, sz * D / 2, 0.2, wallH, 0.2, st.trim);
    B(0, wallH - 0.2, 0, W + 0.14, 0.2, D + 0.14, st.trim);                          // верхний пояс
    if (st.floors > 1) B(0, fh - 0.05, 0, W + 0.16, 0.16, D + 0.16, st.trim);        // межэтажный карниз
    if (st.frame) {                                                                  // фахверк: стойки и раскосы на фасаде и тыле
      for (const sz of [-1, 1]) {
        for (const fx of [-0.25, 0.25]) B(fx * W, 0.32, sz * (D / 2 + 0.01), 0.12, wallH - 0.5, 0.06, st.trim);
        B(0, 1.25, sz * (D / 2 + 0.01), W, 0.11, 0.06, st.trim);
      }
      for (const sx of [-1, 1]) B(sx * (W / 2 + 0.01), 1.25, 0, 0.06, 0.11, D, st.trim);
    }

    // двускатная крыша: конёк вдоль локальной оси X, скаты смотрят на фасад и тыл
    const over = 0.38, rise = Math.min(1.9, D * 0.42 + 0.35);
    B(0, wallH, 0, W + 0.1, rise, D, st.wall, { taper: 1, taperZ: 0.02 });           // фронтоны (треугольные торцы)
    B(0, wallH - 0.02, 0, W + over * 2, rise + 0.16, D + over * 2, st.roof, { taper: 1, taperZ: 0.015 });
    B(0, wallH + rise + 0.08, 0, W + over * 2 + 0.06, 0.1, 0.22, st.roof, { shade: 0.78 }); // конёк
    for (const sz of [-1, 1]) B(0, wallH - 0.06, sz * (D / 2 + over), W + over * 2 + 0.04, 0.09, 0.1, st.trim); // карнизная доска
    // фронтоны: слуховое окно
    for (const sx of [-1, 1]) {
      B(sx * (W / 2 + 0.06), wallH + rise * 0.22, 0, 0.06, 0.42, 0.42, GLASS);
      B(sx * (W / 2 + 0.08), wallH + rise * 0.22 - 0.05, 0, 0.06, 0.06, 0.56, st.trim);
      B(sx * (W / 2 + 0.08), wallH + rise * 0.22 + 0.42, 0, 0.06, 0.06, 0.56, st.trim);
    }
    // труба: стоит на скате, прорезает крышу
    const chx = (rnd() < 0.5 ? -1 : 1) * W * 0.28, chz = -D * 0.2;
    B(chx, wallH + 0.1, chz, 0.5, rise + 0.75, 0.5, 0x8a4330);
    B(chx, wallH + rise + 0.85, chz, 0.62, 0.12, 0.62, STONE_D);
    B(chx, wallH + rise + 0.97, chz, 0.3, 0.16, 0.3, IRON);

    // фасад: дверь по центру или сбоку, крыльцо, окна
    const fz = D / 2;
    const doorX = W > 3.4 ? (rnd() < 0.5 ? -1 : 1) * W * 0.22 : 0;
    B(doorX, 0, fz + 0.02, 0.86, 1.75, 0.08, TIMBER_L);                              // полотно двери
    B(doorX, 0, fz + 0.05, 0.3, 1.6, 0.04, TIMBER);
    B(doorX - 0.5, 0, fz + 0.03, 0.12, 1.9, 0.1, st.trim); B(doorX + 0.5, 0, fz + 0.03, 0.12, 1.9, 0.1, st.trim);
    B(doorX, 1.78, fz + 0.03, 1.12, 0.14, 0.12, st.trim);
    B(doorX + 0.28, 0.85, fz + 0.08, 0.07, 0.07, 0.05, 0xc9973a);                    // ручка
    B(doorX, -0.25, fz + 0.5, 1.4, 0.25, 0.9, STONE);                                // крыльцо
    B(doorX, -0.42, fz + 1.05, 1.4, 0.2, 0.4, STONE_D);
    B(doorX, 1.95, fz + 0.4, 1.5, 0.08, 0.8, st.roof, { rotX: 0.28 });               // козырёк
    for (const sx of [-1, 1]) B(doorX + sx * 0.66, 0, fz + 0.72, 0.09, 2.05, 0.09, st.trim);
    B(doorX + 0.75, 1.5, fz + 0.14, 0.14, 0.2, 0.14, 0xffd98a, { shade: 1.3 });      // фонарь у двери
    B(doorX + 0.75, 1.7, fz + 0.1, 0.18, 0.05, 0.2, IRON);

    const win = (lx: number, y: number, lz: number, side: boolean, box: boolean) => {
      // side=false: окно на фасаде/тыле (нормаль ±z), side=true: на боковой стене (нормаль ±x)
      const n = side ? Math.sign(lx) : Math.sign(lz);
      const P = (ox: number, oy: number, w: number, hh: number, th: number, col: number, out = 0) =>
        side ? B(lx + n * out, y + oy, lz + ox, th, hh, w, col) : B(lx + ox, y + oy, lz + n * out, w, hh, th, col);
      P(0, 0, 0.74, 0.86, 0.06, GLASS, 0.01);
      P(0, 0.4, 0.74, 0.06, 0.08, st.trim, 0.02); P(0, 0, 0.06, 0.86, 0.08, st.trim, 0.02);   // переплёт
      P(0, -0.08, 0.98, 0.09, 0.16, st.trim, 0.04); P(0, 0.86, 0.9, 0.08, 0.1, st.trim, 0.02); // подоконник, перемычка
      P(-0.56, 0, 0.3, 0.86, 0.06, shut, 0.03); P(0.56, 0, 0.3, 0.86, 0.06, shut, 0.03);      // ставни
      if (box) { P(0, -0.3, 0.8, 0.2, 0.2, TIMBER_L, 0.12); P(-0.2, -0.1, 0.16, 0.12, 0.14, 0xd9534a, 0.12); P(0.05, -0.1, 0.16, 0.14, 0.14, 0xf0c94a, 0.12); P(0.26, -0.1, 0.14, 0.1, 0.14, 0x5a9a4a, 0.12); }
    };
    for (let f = 0; f < st.floors; f++) {
      const wy = 0.95 + f * fh;
      // фасад: окна по сторонам от двери (на первом этаже — где нет двери)
      const slots = W > 3.4 ? [-0.3, 0.3] : W > 2.4 ? [-0.3, 0.3] : [];
      for (const sxp of slots) { const lx = sxp * W; if (f === 0 && Math.abs(lx - doorX) < 1.25) continue; win(lx, wy, fz, false, f === 0); }
      if (f > 0 && !slots.length) win(0, wy, fz, false, false);
      win(W > 3 ? -W * 0.22 : 0, wy, -fz, false, false);                                       // тыл
      if (W > 3) win(W * 0.22, wy, -fz, false, false);
      if (D > 2.4) for (const sx of [-1, 1]) win(sx * W / 2, wy, 0, true, false);              // бока
    }
    // мелочи у дома
    const r = rnd();
    if (r < 0.4) { B(-W / 2 - 0.5, -0.25, fz - 0.4, 0.6, 0.62, 0.6, TIMBER_L); B(-W / 2 - 0.5, 0.37, fz - 0.4, 0.66, 0.06, 0.66, TIMBER); }   // бочка-ящик
    else if (r < 0.7) { for (let i = 0; i < 3; i++) B(W / 2 + 0.45, -0.25 + i * 0.24, -fz + 0.6, 0.5, 0.24, 1.1 - i * 0.2, 0x8a5c36, { shade: 1 - i * 0.06 }); }  // поленница
    else { B(W / 2 + 0.2, -0.25, fz + 0.5, 1.3, 0.1, 0.4, TIMBER_L); for (const sx of [-0.5, 0.5]) B(W / 2 + 0.2 + sx, -0.25, fz + 0.5, 0.1, 0.36, 0.36, TIMBER); B(W / 2 + 0.2, 0.1, fz + 0.5, 1.3, 0.08, 0.42, TIMBER_L); } // скамья
  }

  // площадь: мощение, колодец, фонари, указатель
  const px = t.x + 3.5, pz = t.z + 3.5, y0 = heightAt(px, pz);
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    if (Math.hypot(i, j) > 4.6) continue;
    const yy = heightAt(px + i, pz + j);
    if (Math.abs(yy - y0) > 1.2) continue;
    g.box(px + i, yy - 0.05, pz + j, 0.94, 0.1, 0.94, (i + j) & 1 ? STONE : STONE_D, { shade: 0.92 + hash2(i, j, 7) * 0.14 });
  }
  g.cyl(px, y0, pz, 0.85, 0.75, STONE, 10, 'y');                                               // колодец
  g.cyl(px, y0 + 0.75, pz, 0.95, 0.1, STONE_D, 10, 'y');
  g.cyl(px, y0 + 0.6, pz, 0.62, 0.08, 0x2f5f9a, 10, 'y');
  for (const dx of [-0.75, 0.75]) g.box(px + dx, y0 + 0.8, pz, 0.14, 1.5, 0.14, TIMBER);
  g.cyl(px, y0 + 2.05, pz, 0.08, 1.7, TIMBER_L, 6, 'x');                                       // ворот
  g.box(px, y0 + 1.45, pz, 0.03, 0.6, 0.03, 0x9a8a6a); g.box(px, y0 + 1.2, pz, 0.26, 0.26, 0.26, TIMBER_L);
  g.box(px, y0 + 2.3, pz, 2.0, 0.6, 1.5, STYLES[0].roof, { taper: 1, taperZ: 0.02 });
  for (const [dx, dz] of [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]]) {                // фонари
    const ly = heightAt(px + dx, pz + dz);
    g.box(px + dx, ly, pz + dz, 0.3, 0.2, 0.3, STONE_D); g.box(px + dx, ly + 0.2, pz + dz, 0.12, 2.6, 0.12, IRON);
    g.box(px + dx, ly + 2.8, pz + dz, 0.34, 0.4, 0.34, 0xffd98a, { shade: 1.3 }); g.box(px + dx, ly + 3.2, pz + dz, 0.46, 0.08, 0.46, IRON); g.cone(px + dx, ly + 3.28, pz + dz, 0.26, 0.2, IRON, 4, Math.PI / 4);
  }
  const m = new THREE.Mesh(g.build(), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
