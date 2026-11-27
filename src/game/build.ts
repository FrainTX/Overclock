// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Режим строительства: голограмма, поворот, протяжка конвейеров, снос.
import * as THREE from 'three';
import { DIRS, beltFrame, type BDef } from '../data/buildings';
import type { Factory, Bld } from './factory';

export interface Placement { x: number; z: number; rot: number; lvl: number; ok: boolean; reason: string; y?: number }
export const BUILD_RANGE = 22;

export class BuildMode {
  def: BDef | null = null;
  rot = 0;
  removing = false;
  payMoney = false;
  dragStart: [number, number] | null = null;
  dragLvl = 0;
  /** Этаж для перекрытий (PgUp/PgDn). */
  level = 1;
  /** Целевая высота выравнивания. */
  levelY = 0;
  placements: Placement[] = [];
  private holos: THREE.Mesh[] = [];
  private arrows: THREE.Mesh[] = [];
  private geoCache = new Map<string, THREE.BufferGeometry>();
  private okMat = new THREE.MeshBasicMaterial({ color: 0x5fe08a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  private badMat = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  private arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide });
  private arrowGeo: THREE.BufferGeometry;
  private fArrows: THREE.Mesh[] = [];
  /** Полоса вдоль передней стороны предпросмотра — сразу видно, куда «смотрит» постройка. */
  private fronts: THREE.Mesh[] = [];
  /** Трубы: стрелки к соседям, с которыми труба соединится (у труб нет направления — показываем стыки). */
  private links: THREE.Mesh[] = [];
  private linkMatF = new THREE.MeshBasicMaterial({ color: 0x4ab0ff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide });
  private linkMatS = new THREE.MeshBasicMaterial({ color: 0xe8e2d4, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide });
  private frontMat = new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.85, depthTest: false });
  private frontGeo = new THREE.BoxGeometry(1, 0.08, 0.14);
  private fArrowMat = new THREE.MeshBasicMaterial({ color: 0x4ab0ff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide });
  private delBox: THREE.Mesh;
  target: Bld | null = null;
  /** Источник сигнала, выбранный инструментом «Сигнальный провод». */
  linkSrc: Bld | null = null;
  private selBox: THREE.Mesh;

  constructor(private scene: THREE.Scene, private factory: Factory) {
    const s = new THREE.Shape();
    s.moveTo(-0.16, -0.3); s.lineTo(0.16, -0.3); s.lineTo(0.16, 0); s.lineTo(0.3, 0); s.lineTo(0, 0.32); s.lineTo(-0.3, 0); s.lineTo(-0.16, 0);
    this.arrowGeo = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
    this.delBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.32, depthWrite: false }));
    this.delBox.visible = false;
    scene.add(this.delBox);
    this.selBox = new THREE.Mesh(this.delBox.geometry, new THREE.MeshBasicMaterial({ color: 0x5fe08a, transparent: true, opacity: 0.32, depthWrite: false }));
    this.selBox.visible = false;
    scene.add(this.selBox);
  }

  get active() { return !!this.def || this.removing; }
  start(def: BDef) { this.def = def; this.removing = false; this.dragStart = null; }
  startRemove() { this.def = null; this.removing = true; this.dragStart = null; }
  stop() { this.def = null; this.removing = false; this.dragStart = null; this.placements = []; this.hide(); this.delBox.visible = false; this.selBox.visible = false; this.target = null; this.linkSrc = null; }
  rotate() { this.rot = (this.rot + 1) % 4; }

  private geo(def: BDef) {
    let g = this.geoCache.get(def.id);
    if (!g) { g = def.kind === 'belt' ? beltFrame('S') : def.model(); this.geoCache.set(def.id, g); }
    return g;
  }
  private hide(from = 0) { for (let i = from; i < this.holos.length; i++) { this.holos[i].visible = false; this.arrows[i].visible = false; this.fronts[i].visible = false; } for (let i = from * 2; i < this.fArrows.length; i++) this.fArrows[i].visible = false; for (let i = from * 4; i < this.links.length; i++) this.links[i].visible = false; }

  /** hit — точка на земле под прицелом; player — позиция игрока. */
  update(hit: THREE.Vector3 | null, hitLvl: number, aimed: Bld | null, player: THREE.Vector3) {
    this.placements = [];
    if (this.removing) {
      this.hide();
      this.target = aimed && Math.hypot(aimed.cx - player.x, aimed.cz - player.z) < BUILD_RANGE ? aimed : null;
      const t = this.target;
      this.delBox.visible = !!t;
      if (t) { this.delBox.position.set(t.cx, Math.min(t.y, t.minY) - 0.05, t.cz); this.delBox.scale.set(t.w + 0.1, t.y - t.minY + t.def.height + 0.45, t.d + 0.1); }
      return;
    }
    this.delBox.visible = false;
    const def = this.def;
    if (def?.kind === 'link') {
      this.hide();
      const box = (m: THREE.Mesh, t: Bld | null) => { m.visible = !!t; if (t) { m.position.set(t.cx, t.y - 0.05, t.cz); m.scale.set(t.w + 0.12, t.def.height + 0.3, t.d + 0.12); } };
      this.target = aimed && Math.hypot(aimed.cx - player.x, aimed.cz - player.z) < BUILD_RANGE ? aimed : null;
      if (this.linkSrc && !this.factory.byUid.has(this.linkSrc.uid)) this.linkSrc = null;
      box(this.selBox, this.linkSrc);
      box(this.delBox, this.target !== this.linkSrc ? this.target : null);
      (this.delBox.material as THREE.MeshBasicMaterial).color.setHex(0x58a8f0);
      return;
    }
    (this.delBox.material as THREE.MeshBasicMaterial).color.setHex(0xff4a3a);
    if (!def || !hit) { this.hide(); return; }
    const [w, d] = this.factory.dims(def, this.rot);
    const cx = Math.floor(hit.x - w / 2 + 0.5), cz = Math.floor(hit.z - d / 2 + 0.5);
    const lvl = def.kind === 'floor' ? this.level : this.dragStart ? this.dragLvl : hitLvl;
    if (def.kind === 'level') {
      const [sx, sz] = this.dragStart ?? [cx, cz];
      if (!this.dragStart) this.levelY = Math.round(this.factory.env.heightAt(cx + 0.5, cz + 0.5) * 2) / 2;
      const x0 = Math.max(Math.min(sx, cx), sx - 11), x1 = Math.min(Math.max(sx, cx), sx + 11), z0 = Math.max(Math.min(sz, cz), sz - 11), z1 = Math.min(Math.max(sz, cz), sz + 11);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        let reason = '';
        for (let l = 0; l <= 3; l++) if (this.factory.at(x, z, l)) reason = 'Здесь постройка';
        reason ||= this.factory.env.blocked(x, z) ?? '';
        if (this.levelY < this.factory.env.waterLevel + 0.3) reason ||= 'Ниже уровня воды';
        if (Math.hypot(x + 0.5 - player.x, z + 0.5 - player.z) > BUILD_RANGE) reason ||= 'Слишком далеко';
        this.placements.push({ x, z, rot: 0, lvl: 0, ok: !reason, reason, y: this.levelY });
      }
    } else if (def.kind === 'floor' && this.dragStart) {
      // перекрытие/кровля протяжкой: прямоугольник до 16×16, все плиты на одной высоте с первой
      const [sx, sz] = this.dragStart;
      const x0 = Math.max(Math.min(sx, cx), sx - 15), x1 = Math.min(Math.max(sx, cx), sx + 15), z0 = Math.max(Math.min(sz, cz), sz - 15), z1 = Math.min(Math.max(sz, cz), sz + 15);
      const y0 = this.factory.check(def, sx, sz, 0, lvl).y;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const p = this.mk(def, x, z, 0, lvl, player);
        if (!this.factory.deckAt(x, z, lvl - 1) && ![[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dz]) => this.factory.deckAt(x + dx, z + dz, lvl))) {
          p.y = y0;
          let top = -1e9; for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) top = Math.max(top, this.factory.env.heightAt(x + i, z + j));
          if (p.reason === 'Слишком низко над землёй' && y0 - top >= 2.2) { p.reason = ''; p.ok = Math.hypot(x + 0.5 - player.x, z + 0.5 - player.z) <= BUILD_RANGE; if (!p.ok) p.reason = 'Слишком далеко'; }
          else if (!p.reason && y0 - top < 2.2) { p.ok = false; p.reason = 'Слишком низко над землёй'; }
        }
        this.placements.push(p);
      }
      // ставим от первой плиты «волной»: каждая следующая опирается на соседнюю и берёт её высоту
      this.placements.sort((a, b) => Math.abs(a.x - sx) + Math.abs(a.z - sz) - Math.abs(b.x - sx) - Math.abs(b.z - sz));
    } else if (def.kind === 'wall' && this.dragStart) {
      // стены протяжкой по прямой: стена разворачивается вдоль линии
      const [sx, sz] = this.dragStart, ddx = cx - sx, ddz = cz - sz;
      const alongX = Math.abs(ddx) >= Math.abs(ddz), n = Math.min(64, Math.max(Math.abs(ddx), Math.abs(ddz)));
      const rot = n === 0 ? this.rot : alongX ? (this.rot % 2 === 0 ? this.rot : 0) : (this.rot % 2 === 1 ? this.rot : 1);
      const fx = n === 0 ? 0 : alongX ? Math.sign(ddx) : 0, fz = n === 0 ? 0 : alongX ? 0 : Math.sign(ddz);
      for (let i = 0; i <= n; i++) this.placements.push(this.mk(def, sx + fx * i, sz + fz * i, rot, lvl, player));
    } else if ((def.kind === 'belt' || def.kind === 'pipe' || def.kind === 'fpipe') && this.dragStart) {
      const [sx, sz] = this.dragStart, ddx = cx - sx, ddz = cz - sz;
      const alongX = Math.abs(ddx) >= Math.abs(ddz), n = Math.min(64, Math.max(Math.abs(ddx), Math.abs(ddz)));
      const rot = n === 0 ? this.rot : alongX ? (ddx > 0 ? 1 : 3) : ddz > 0 ? 0 : 2;
      const [fx, fz] = DIRS[rot];
      for (let i = 0; i <= n; i++) this.placements.push(this.mk(def, sx + fx * i, sz + fz * i, rot, lvl, player));
      // эстакада паропровода «в воздухе»: каждая следующая труба держится за предыдущую из той же протяжки
      if (def.kind === 'pipe' && lvl > 0) for (let i = 1; i < this.placements.length; i++) {
        const p = this.placements[i], q = this.placements[i - 1];
        if (p.ok || !q.ok || !/соседней трубы/.test(p.reason) || this.factory.deckAt(p.x, p.z, lvl)) continue;
        const own = this.factory.pipePerch(p.x, p.z, lvl);
        const qy = q.y ?? this.factory.check(def, q.x, q.z, q.rot, lvl).y;
        p.y = own ? own.y : qy; p.ok = true; p.reason = '';
        if (Math.hypot(p.x + 0.5 - player.x, p.z + 0.5 - player.z) > BUILD_RANGE) { p.ok = false; p.reason = 'Слишком далеко'; }
      }
    } else this.placements.push(this.mk(def, cx, cz, this.rot, lvl, player));

    const g = this.geo(def);
    this.placements.forEach((p, i) => {
      if (!this.holos[i]) {
        const m = new THREE.Mesh(g, this.okMat); m.renderOrder = 3; this.holos.push(m); this.scene.add(m);
        const a = new THREE.Mesh(this.arrowGeo, this.arrowMat); a.renderOrder = 4; this.arrows.push(a); this.scene.add(a);
        const f = new THREE.Mesh(this.frontGeo, this.frontMat); f.renderOrder = 4; this.fronts.push(f); this.scene.add(f);
      }
      const m = this.holos[i], a = this.arrows[i];
      const c = def.kind === 'level' ? { y: p.y! + 0.05 } : p.y !== undefined ? { y: p.y } : this.factory.check(def, p.x, p.z, p.rot, p.lvl);
      const [pw, pd] = this.factory.dims(def, p.rot);
      m.geometry = g; m.material = p.ok ? this.okMat : this.badMat; m.visible = true;
      const yOff = def.kind === 'belt' || def.kind === 'splitter' || def.kind === 'sorter' ? 0.3 : 0;
      m.position.set(p.x + pw / 2, c.y + yOff, p.z + pd / 2);
      m.rotation.y = p.rot * Math.PI / 2;
      // направление: стрелка перед фасадом (у машин с выходом — у порта выхода) + полоса вдоль передней стороны
      const fr = this.fronts[i];
      const dirless = (['level', 'floor', 'pole', 'pipe', 'fpipe', 'link', 'lamp'] as string[]).includes(def.kind);
      a.visible = !dirless; // у конвейера — на каждой клетке, прямо на ленте
      fr.visible = !dirless && def.kind !== 'belt' && def.kind !== 'splitter' && def.kind !== 'sorter';
      const [fx, fz] = DIRS[p.rot];
      const bob = 0.08 * Math.sin(performance.now() / 160);
      if (a.visible) {
        const far = def.kind === 'belt' ? 0.12 + bob : (p.rot % 2 ? pw : pd) / 2 + 0.75 + bob;
        const port = def.outI !== undefined && def.kind !== 'crate' ? this.factory.localCell({ def, cx: p.x + pw / 2, cz: p.z + pd / 2, rot: p.rot }, def.outI, def.size[1]) : null;
        if (port) a.position.set(port[0] + 0.5 + fx * (0.45 + bob), c.y + 0.3, port[1] + 0.5 + fz * (0.45 + bob));
        else a.position.set(p.x + pw / 2 + fx * far, c.y + yOff + 0.3, p.z + pd / 2 + fz * far);
        a.rotation.y = p.rot * Math.PI / 2;
        a.scale.setScalar(def.kind === 'belt' ? 1.15 : Math.min(2.2, 1.3 + Math.max(pw, pd) * 0.15));
      }
      if (fr.visible) {
        const half = (p.rot % 2 ? pw : pd) / 2, len = p.rot % 2 ? pd : pw;
        fr.position.set(p.x + pw / 2 + fx * (half + 0.05), c.y + 0.06, p.z + pd / 2 + fz * (half + 0.05));
        fr.rotation.y = p.rot * Math.PI / 2;
        fr.scale.set(len, 1, 1);
      }
      // трубы: стрелки-стыки к каждому соседу, с которым соединится (в том числе к соседним трубам той же протяжки)
      const pipe = def.kind === 'pipe' || def.kind === 'fpipe';
      for (let k = 0; k < 4; k++) {
        let l = this.links[i * 4 + k];
        if (!l) { l = new THREE.Mesh(this.arrowGeo, this.linkMatF); l.renderOrder = 4; this.links[i * 4 + k] = l; this.scene.add(l); }
        if (!pipe) { l.visible = false; continue; }
        const [dx, dz] = DIRS[k], nx = p.x + dx, nz = p.z + dz;
        const inBatch = this.placements.some((q) => q.x === nx && q.z === nz && q.lvl === p.lvl);
        l.visible = inBatch || this.factory.pipeLink(def.kind === 'fpipe', p.x, p.z, p.lvl, this.factory.at(nx, nz, p.lvl));
        if (!l.visible) continue;
        l.material = def.kind === 'fpipe' ? this.linkMatF : this.linkMatS;
        l.position.set(p.x + 0.5 + dx * (0.38 + bob * 0.5), c.y + 0.5, p.z + 0.5 + dz * (0.38 + bob * 0.5));
        l.rotation.y = k * Math.PI / 2; l.scale.setScalar(0.9);
      }
      // порты жидкостей: синие стрелки
      const fb = { def, cx: p.x + pw / 2, cz: p.z + pd / 2, rot: p.rot, x: p.x, z: p.z, lvl: p.lvl } as unknown as Bld;
      const fps = this.factory.hasFluid(def) ? this.factory.fluidPorts(fb) : [];
      for (let k = 0; k < 2; k++) {
        let fa = this.fArrows[i * 2 + k];
        if (!fa) { fa = new THREE.Mesh(this.arrowGeo, this.fArrowMat); fa.renderOrder = 4; this.fArrows[i * 2 + k] = fa; this.scene.add(fa); }
        const port = fps[k];
        fa.visible = !!port && !def.pump;
        if (port) { fa.position.set(port[0] + 0.5, c.y + 0.3, port[1] + 0.5); fa.rotation.y = p.rot * Math.PI / 2; }
      }
    });
    this.hide(this.placements.length);
  }

  private mk(def: BDef, x: number, z: number, rot: number, lvl: number, player: THREE.Vector3): Placement {
    const [w, d] = this.factory.dims(def, rot);
    const c = this.factory.check(def, x, z, rot, lvl);
    let reason = c.reason;
    if (Math.hypot(x + w / 2 - player.x, z + d / 2 - player.z) > BUILD_RANGE) reason ||= 'Слишком далеко';
    return { x, z, rot, lvl, ok: !reason, reason };
  }

  dispose() {
    for (const m of [...this.holos, ...this.arrows, ...this.fronts, ...this.links]) this.scene.remove(m);
    this.scene.remove(this.delBox, this.selBox);
    (this.selBox.material as THREE.Material).dispose();
    for (const g of this.geoCache.values()) g.dispose();
    this.arrowGeo.dispose(); this.frontGeo.dispose(); this.frontMat.dispose(); this.linkMatF.dispose(); this.linkMatS.dispose(); this.delBox.geometry.dispose();
    for (const m of [this.okMat, this.badMat, this.arrowMat, this.delBox.material as THREE.Material]) m.dispose();
  }
}
