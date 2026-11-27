// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Чертежи участков: выделить прямоугольник завода → сохранить → вставить копию в другом месте (с поворотом).
// Библиотека общая для всех миров (localStorage). В чертёж попадают постройки, рецепты, фильтры и настройки —
// без содержимого буферов, модулей и рабочих.
import * as THREE from 'three';
import { BUILDINGS, type BDef } from '../data/buildings';
import type { Factory, Bld } from './factory';
import { BUILD_RANGE } from './build';

export interface BpEntry { id: string; dx: number; dz: number; rot: number; lvl: number; r?: string; fi?: string; cf?: Record<string, unknown>; oc?: number }
export interface Blueprint { name: string; w: number; d: number; items: BpEntry[]; at: number }
export interface BpPlacement { def: BDef; e: BpEntry; x: number; z: number; rot: number; lvl: number; ok: boolean; reason: string }

const KEY = 'overclock.blueprints.v1';
const SKIP = new Set(['vehicle', 'mega', 'town']);

export function loadLibrary(): Blueprint[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((b) => b && Array.isArray(b.items)) : []; } catch { return []; }
}
export function saveLibrary(list: Blueprint[]) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 40))); } catch { /* хранилище недоступно */ } }

/** Повернуть чертёж на 90° по часовой (+z → +x). */
export function rotateBp(bp: Blueprint, factory: Factory): Blueprint {
  const items = bp.items.map((e) => {
    const def = BUILDINGS[e.id];
    const [w] = factory.dims(def, e.rot);
    return { ...e, dx: e.dz, dz: bp.w - e.dx - w, rot: (e.rot + 1) % 4 };
  });
  return { ...bp, w: bp.d, d: bp.w, items };
}

/** Снять чертёж с участка [x0..x1]×[z0..z1] (все этажи). */
export function capture(factory: Factory, x0: number, z0: number, x1: number, z1: number, name: string): Blueprint | null {
  const inside = factory.list.filter((b: Bld) => !b.town && !SKIP.has(b.def.kind) && b.x >= x0 && b.z >= z0 && b.x + b.w - 1 <= x1 && b.z + b.d - 1 <= z1);
  if (!inside.length) return null;
  const mx = Math.min(...inside.map((b) => b.x)), mz = Math.min(...inside.map((b) => b.z));
  const Mx = Math.max(...inside.map((b) => b.x + b.w)), Mz = Math.max(...inside.map((b) => b.z + b.d));
  const items: BpEntry[] = inside.map((b) => {
    const e: BpEntry = { id: b.def.id, dx: b.x - mx, dz: b.z - mz, rot: b.rot, lvl: b.lvl };
    if (b.recipe) e.r = b.recipe;
    if (b.filter) e.fi = b.filter;
    if (Object.keys(b.cfg).length) e.cf = { ...b.cfg };
    if (b.oc !== 1) e.oc = b.oc;
    return e;
  });
  // нижние этажи раньше верхних: перекрытие должно стоять до того, что на нём
  items.sort((a, b) => a.lvl - b.lvl || (BUILDINGS[a.id].kind === 'floor' ? -1 : 0) - (BUILDINGS[b.id].kind === 'floor' ? -1 : 0));
  return { name, w: Mx - mx, d: Mz - mz, items, at: Date.now() };
}

/** Цена чертежа: деньги (если покупать всё) и материалы (если строить из своего). */
export function bpCost(bp: Blueprint) {
  let money = 0; const mats: Record<string, number> = {};
  for (const e of bp.items) { const d = BUILDINGS[e.id]; if (!d) continue; money += d.price; for (const [id, n] of d.craft) mats[id] = (mats[id] ?? 0) + n; }
  return { money, mats };
}

export class BlueprintMode {
  mode: 'select' | 'paste' | null = null;
  bp: Blueprint | null = null;
  selStart: [number, number] | null = null;
  selEnd: [number, number] | null = null;
  placements: BpPlacement[] = [];
  private holos: THREE.Mesh[] = [];
  private okMat = new THREE.MeshBasicMaterial({ color: 0x58a8f0, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  private badMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  private selBox: THREE.Mesh;
  private geo = new Map<string, THREE.BufferGeometry>();

  constructor(private scene: THREE.Scene, private factory: Factory) {
    this.selBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x58a8f0, transparent: true, opacity: 0.22, depthWrite: false }));
    this.selBox.visible = false; this.selBox.renderOrder = 3;
    scene.add(this.selBox);
  }
  get active() { return this.mode !== null; }
  startSelect() { this.stop(); this.mode = 'select'; }
  startPaste(bp: Blueprint) { this.stop(); this.mode = 'paste'; this.bp = bp; }
  rotate() { if (this.bp) this.bp = rotateBp(this.bp, this.factory); }
  stop() { this.mode = null; this.bp = null; this.selStart = this.selEnd = null; this.placements = []; this.selBox.visible = false; this.hide(0); }
  private hide(from: number) { for (let i = from; i < this.holos.length; i++) this.holos[i].visible = false; }
  private model(def: BDef) { let g = this.geo.get(def.id); if (!g) { g = def.model(); this.geo.set(def.id, g); } return g; }

  /** Прямоугольник выделения (включительно). */
  rect(): [number, number, number, number] | null {
    if (!this.selStart || !this.selEnd) return null;
    const [ax, az] = this.selStart, [bx, bz] = this.selEnd;
    return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
  }

  update(hit: THREE.Vector3 | null, player: THREE.Vector3) {
    this.placements = [];
    if (this.mode === 'select') {
      this.hide(0);
      if (hit) this.selEnd = [Math.floor(hit.x), Math.floor(hit.z)];
      const r = this.selStart ? this.rect() : hit ? [Math.floor(hit.x), Math.floor(hit.z), Math.floor(hit.x), Math.floor(hit.z)] as [number, number, number, number] : null;
      this.selBox.visible = !!r;
      if (r) { const y = this.factory.env.heightAt(r[0] + 0.5, r[1] + 0.5); this.selBox.position.set(r[0], y - 0.2, r[1]); this.selBox.scale.set(r[2] - r[0] + 1, 4, r[3] - r[1] + 1); }
      return;
    }
    this.selBox.visible = false;
    const bp = this.bp;
    if (this.mode !== 'paste' || !bp || !hit) { this.hide(0); return; }
    const ox = Math.floor(hit.x - bp.w / 2 + 0.5), oz = Math.floor(hit.z - bp.d / 2 + 0.5);
    bp.items.forEach((e, i) => {
      const def = BUILDINGS[e.id];
      if (!def) return;
      const x = ox + e.dx, z = oz + e.dz;
      const [w, d] = this.factory.dims(def, e.rot);
      let reason = '';
      // перекрытия/опоры из этого же чертежа ещё не стоят — для верхних этажей проверяем только свободное место
      const c = this.factory.check(def, x, z, e.rot, e.lvl);
      reason = c.reason;
      if (e.lvl > 0 && reason && /перекрыт|опор|пол/i.test(reason) && bp.items.some((f) => BUILDINGS[f.id]?.kind === 'floor' && f.lvl === e.lvl)) reason = '';
      if (Math.hypot(x + w / 2 - player.x, z + d / 2 - player.z) > BUILD_RANGE + Math.max(bp.w, bp.d) / 2) reason ||= 'Слишком далеко';
      this.placements.push({ def, e, x, z, rot: e.rot, lvl: e.lvl, ok: !reason, reason });
      let m = this.holos[i];
      if (!m) { m = new THREE.Mesh(this.model(def), this.okMat); m.renderOrder = 3; this.holos[i] = m; this.scene.add(m); }
      m.geometry = this.model(def); m.material = reason ? this.badMat : this.okMat; m.visible = true;
      m.position.set(x + w / 2, c.y + (def.kind === 'belt' || def.kind === 'splitter' || def.kind === 'sorter' ? 0.3 : 0), z + d / 2);
      m.rotation.y = e.rot * Math.PI / 2;
    });
    this.hide(bp.items.length);
  }
  dispose() {
    this.stop();
    for (const m of this.holos) this.scene.remove(m);
    this.scene.remove(this.selBox); this.selBox.geometry.dispose(); (this.selBox.material as THREE.Material).dispose();
    for (const g of this.geo.values()) g.dispose();
    this.okMat.dispose(); this.badMat.dispose();
  }
}
