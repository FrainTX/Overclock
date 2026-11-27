// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Миникарта и большая карта (M) с метками. Рисуются из «памяти» увиденных чанков.
import { el } from './hud';
import { CHUNK } from '../world/gen';
import type { ChunkManager } from '../world/chunks';
import type { Factory } from '../game/factory';
import { audio } from '../audio/audio';
import type { Town } from '../world/towns';

export interface Marker { x: number; z: number; name: string; color: string }
const MCOLORS = ['#ffb23e', '#5fcf7a', '#58a8f0', '#ef5a4a', '#c07af0'];
/** Пакет «Мир»: цвета руд на карте сканера (ключ — предмет залежи). */
const ORE_COL: Record<string, string> = { coal: '#24242c', iron_ore: '#e07a4a', copper_ore: '#3fbf9a', tin_ore: '#e6eef6', clay: '#c77a52', oil: '#6a3a8a', uranium_ore: '#7aff5a', stone: '#9a9aa0' };

function drawWorld(ctx: CanvasRenderingContext2D, w: number, h: number, cx: number, cz: number, scale: number, chunks: ChunkManager, factory: Factory, markers: Marker[], yaw: number, ax = cx, az = cz, towns: Town[] = [], pol?: Map<string, number>) {
  ctx.fillStyle = '#0e1116'; ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const tmp = drawWorld.tmp ??= Object.assign(document.createElement('canvas'), { width: CHUNK, height: CHUNK });
  const tctx = tmp.getContext('2d')!;
  const x0 = cx - w / 2 / scale, z0 = cz - h / 2 / scale;
  const c0x = Math.floor(x0 / CHUNK), c0z = Math.floor(z0 / CHUNK), c1x = Math.floor((x0 + w / scale) / CHUNK), c1z = Math.floor((z0 + h / scale) / CHUNK);
  for (let qz = c0z; qz <= c1z; qz++) for (let qx = c0x; qx <= c1x; qx++) {
    const img = chunks.mapImages.get(qx + ',' + qz);
    if (!img) continue;
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(tmp, Math.floor((qx * CHUNK - x0) * scale), Math.floor((qz * CHUNK - z0) * scale), Math.ceil(CHUNK * scale), Math.ceil(CHUNK * scale));
  }
  if (pol) for (const [k, v] of pol) {
    if (v < 15) continue;
    const [qx, qz] = k.split(',').map(Number);
    ctx.fillStyle = `rgba(120,90,30,${Math.min(0.6, (v - 15) / 150)})`;
    ctx.fillRect(Math.floor((qx * CHUNK - x0) * scale), Math.floor((qz * CHUNK - z0) * scale), Math.ceil(CHUNK * scale), Math.ceil(CHUNK * scale));
  }
  // пакет «Мир»: результат сканера руд — цвет руды, размер точки — чистота, серое — истощено
  const scan = mapExtras.scan?.() ?? [];
  if (scan.length) {
    const cs = Math.max(2, Math.ceil(3 * scale));
    for (const p of scan) {
      const sx = (p.x - x0) * scale, sz = (p.z - z0) * scale;
      if (sx < -cs || sz < -cs || sx > w + cs || sz > h + cs) continue;
      const k = p.d ? 0.5 : p.p === 0 ? 0.55 : p.p === 2 ? 1.25 : 0.85, r = Math.max(1, Math.round(cs * k));
      if (p.p === 2 && !p.d) { ctx.fillStyle = '#ffd04a'; ctx.fillRect(Math.floor(sx - r / 2) - 1, Math.floor(sz - r / 2) - 1, r + 2, r + 2); }
      ctx.globalAlpha = p.d ? 0.45 : p.p === 0 ? 0.55 : p.ore === 'stone' ? 0.6 : 0.95;
      ctx.fillStyle = p.d ? '#555' : ORE_COL[p.ore] ?? '#fff';
      ctx.fillRect(Math.floor(sx - r / 2), Math.floor(sz - r / 2), r, r);
      ctx.globalAlpha = 1;
    }
  }
  for (const b of factory.list) {
    const sx = (b.x - x0) * scale, sz = (b.z - z0) * scale;
    if (sx < -4 || sz < -4 || sx > w + 4 || sz > h + 4) continue;
    ctx.fillStyle = b.def.kind === 'belt' ? '#3a3a40' : b.def.kind === 'pipe' ? '#c97b45' : '#ffb23e';
    ctx.fillRect(Math.floor(sx), Math.floor(sz), Math.max(1, Math.ceil(b.w * scale)), Math.max(1, Math.ceil(b.d * scale)));
  }
  ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const t of towns) {
    const sx = (t.x + 4 - x0) * scale, sz = (t.z + 4 - z0) * scale;
    if (sx < -60 || sz < -20 || sx > w + 60 || sz > h + 20) continue;
    ctx.fillStyle = '#000'; ctx.fillRect(sx - 6, sz - 6, 12, 12); ctx.fillStyle = '#e8e0cc'; ctx.fillRect(sx - 5, sz - 5, 10, 10); ctx.fillStyle = '#8a3a2a'; ctx.fillRect(sx - 3, sz - 3, 6, 6);
    if (w > 200) { ctx.fillStyle = '#000'; ctx.fillText(t.name, sx + 1, sz - 9); ctx.fillStyle = '#fff'; ctx.fillText(t.name, sx, sz - 10); }
  }
  for (const m of markers) {
    const sx = (m.x - x0) * scale, sz = (m.z - z0) * scale;
    const px = Math.max(5, Math.min(w - 5, sx)), pz = Math.max(5, Math.min(h - 5, sz));
    ctx.fillStyle = '#000'; ctx.fillRect(px - 4, pz - 4, 9, 9);
    ctx.fillStyle = m.color; ctx.fillRect(px - 3, pz - 3, 7, 7);
  }
  // пакет «Мир»: места — руины, заводы, метеориты (ромбы; обысканные — серые)
  for (const s of mapExtras.sites?.(cx, cz, Math.max(w, h) / scale) ?? []) {
    const sx = (s.x - x0) * scale, sz = (s.z - z0) * scale;
    if (sx < -10 || sz < -10 || sx > w + 10 || sz > h + 10) continue;
    const done = s.caches.every((c) => c.looted);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(sx, sz - 7); ctx.lineTo(sx + 7, sz); ctx.lineTo(sx, sz + 7); ctx.lineTo(sx - 7, sz); ctx.fill();
    ctx.fillStyle = done ? '#6a6660' : s.kind === 'meteor' ? '#58a8f0' : s.kind === 'factory' ? '#c97b45' : '#c07af0';
    ctx.beginPath(); ctx.moveTo(sx, sz - 5); ctx.lineTo(sx + 5, sz); ctx.lineTo(sx, sz + 5); ctx.lineTo(sx - 5, sz); ctx.fill();
    if (w > 200 && scale >= 1.5) { ctx.fillStyle = '#000'; ctx.fillText(s.name, sx + 1, sz - 9); ctx.fillStyle = done ? '#aaa' : '#fff'; ctx.fillText(s.name, sx, sz - 10); }
  }
  // логова и существа (этап 4)
  for (const l of mapExtras.lairs?.(cx, cz, Math.max(w, h) / scale) ?? []) {
    const sx = (l.x - x0) * scale, sz = (l.z - z0) * scale;
    if (sx < -10 || sz < -10 || sx > w + 10 || sz > h + 10) continue;
    ctx.fillStyle = '#000'; ctx.fillRect(sx - 5, sz - 5, 11, 11); ctx.fillStyle = l.kind === 'hound' ? '#6a6660' : '#b08a5a'; ctx.fillRect(sx - 4, sz - 4, 9, 9);
    ctx.fillStyle = '#ef4a34'; ctx.fillRect(sx - 2, sz - 2, 2, 2); ctx.fillRect(sx + 1, sz - 2, 2, 2); ctx.fillRect(sx - 1, sz + 1, 3, 2);
  }
  for (const f of mapExtras.foes?.() ?? []) {
    const sx = (f.x - x0) * scale, sz = (f.z - z0) * scale;
    if (sx < 0 || sz < 0 || sx > w || sz > h) continue;
    ctx.fillStyle = '#000'; ctx.fillRect(sx - 2, sz - 2, 5, 5); ctx.fillStyle = '#ff4a3a'; ctx.fillRect(sx - 1, sz - 1, 3, 3);
  }
  // игрок — стрелка
  ctx.save(); ctx.translate((ax - x0) * scale, (az - z0) * scale); ctx.rotate(-yaw + Math.PI);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
}
drawWorld.tmp = null as HTMLCanvasElement | null;
/** Дополнительные слои карты (заполняет игра): логова и существа. */
export const mapExtras: {
  lairs?: (x: number, z: number, r: number) => { x: number; z: number; kind: string }[]; foes?: () => { x: number; z: number }[];
  /** пакет «Мир»: места мира и результат сканера руд (p — чистота 0..2, d — истощено) */
  sites?: (x: number, z: number, r: number) => { x: number; z: number; kind: string; name: string; caches: { looted: boolean }[] }[];
  scan?: () => { x: number; z: number; ore: string; p: number; d?: 1 }[];
} = {};

export class Minimap {
  root = el('div', 'minimap');
  private cv = el('canvas');
  private coords = el('div', 'mm-coords');
  constructor(parent: HTMLElement) {
    this.cv.width = 168; this.cv.height = 168;
    this.root.append(this.cv, this.coords, el('div', 'mm-n', 'С'));
    parent.append(this.root);
  }
  draw(x: number, z: number, yaw: number, chunks: ChunkManager, factory: Factory, markers: Marker[], towns: Town[] = [], pol?: Map<string, number>) {
    drawWorld(this.cv.getContext('2d')!, 168, 168, x, z, 1.5, chunks, factory, markers, yaw, x, z, towns, pol);
    this.coords.textContent = `${Math.round(x)}, ${Math.round(z)}`;
  }
}

export class BigMap {
  root = el('div', 'panel bigmap hidden');
  private cv = el('canvas');
  private scale = 2;
  private off = { x: 0, z: 0 };
  /** Снять подписки (при выходе из мира). */
  dispose: () => void = () => {};
  constructor(parent: HTMLElement, private ctx: { chunks: ChunkManager; factory: Factory; markers: Marker[]; player: () => { x: number; z: number; yaw: number }; towns: () => Town[]; pollution: () => Map<string, number>; close: () => void; changed: () => void }) {
    parent.append(this.root);
    this.cv.onwheel = (e) => { e.preventDefault(); this.scale = Math.max(0.5, Math.min(6, this.scale * (e.deltaY > 0 ? 0.85 : 1.18))); this.draw(); };
    let drag: { x: number; y: number } | null = null;
    this.cv.onmousedown = (e) => { drag = { x: e.clientX, y: e.clientY }; };
    const up = () => (drag = null); window.addEventListener('mouseup', up);
    this.dispose = () => window.removeEventListener('mouseup', up);
    this.cv.onmousemove = (e) => { if (!drag) return; this.off.x -= (e.clientX - drag.x) / this.scale; this.off.z -= (e.clientY - drag.y) / this.scale; drag = { x: e.clientX, y: e.clientY }; this.draw(); };
    this.cv.oncontextmenu = (e) => {
      e.preventDefault();
      const r = this.cv.getBoundingClientRect(), p = this.ctx.player();
      const wx = p.x + this.off.x + (e.clientX - r.left - r.width / 2) / this.scale * (this.cv.width / r.width);
      const wz = p.z + this.off.z + (e.clientY - r.top - r.height / 2) / this.scale * (this.cv.height / r.height);
      const hit = this.ctx.markers.findIndex((m) => Math.hypot(m.x - wx, m.z - wz) < 8 / this.scale + 2);
      if (hit >= 0) this.ctx.markers.splice(hit, 1);
      else this.ctx.markers.push({ x: Math.round(wx), z: Math.round(wz), name: `Метка ${this.ctx.markers.length + 1}`, color: MCOLORS[this.ctx.markers.length % MCOLORS.length] });
      audio.click(); this.ctx.changed(); this.draw();
    };
  }
  get open() { return !this.root.classList.contains('hidden'); }
  show(v: boolean) {
    this.root.classList.toggle('hidden', !v);
    if (!v) return;
    this.off = { x: 0, z: 0 };
    const head = el('div', 'panel-head', '<h2>Карта</h2><span>Колёсико — масштаб · перетаскивание — сдвиг · ПКМ — поставить/убрать метку · показаны только увиденные места</span>');
    const x = el('button', 'x', '✕'); x.onclick = () => this.ctx.close(); head.append(x);
    const legend = el('div', 'map-legend', '<span><i style="background:rgba(120,90,30,.6)"></i>загрязнение</span><span><i style="background:#e8e0cc;box-shadow:inset 0 0 0 3px #8a3a2a"></i>города</span><span><i style="background:#ffb23e"></i>постройки</span><span><i style="background:#3a3a40"></i>конвейеры</span><span><i style="background:#2c2c32"></i>уголь</span><span><i style="background:#c8744a"></i>железо</span><span><i style="background:#7e7c72;box-shadow:inset 0 0 0 3px #e2843c"></i>медь</span><span><i style="background:#d6dee6"></i>олово</span><span><i style="background:#ba7858"></i>глина</span><span><i style="background:#c07af0;transform:rotate(45deg) scale(.8)"></i>руины</span><span><i style="background:#c97b45;transform:rotate(45deg) scale(.8)"></i>заводы</span><span><i style="background:#58a8f0;transform:rotate(45deg) scale(.8)"></i>метеориты</span><span><i style="background:#e07a4a;box-shadow:0 0 0 2px #ffd04a"></i>богатая залежь (сканер)</span>');
    this.root.replaceChildren(head, this.cv, legend);
    this.draw();
  }
  draw() {
    if (!this.open) return;
    const r = this.root.getBoundingClientRect();
    this.cv.width = Math.max(300, Math.floor(r.width - 44)); this.cv.height = Math.max(240, Math.floor(r.height - 130));
    const p = this.ctx.player();
    drawWorld(this.cv.getContext('2d')!, this.cv.width, this.cv.height, p.x + this.off.x, p.z + this.off.z, this.scale, this.ctx.chunks, this.ctx.factory, this.ctx.markers, p.yaw, p.x, p.z, this.ctx.towns(), this.ctx.pollution());
  }
}
