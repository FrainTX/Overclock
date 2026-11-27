// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Пакет «Мир»: места мира — руины поселений, заброшенные заводы и метеоритные кратеры.
// Детерминированы по seed (как логова и города), плюс метеориты, упавшие во время игры (сохраняются).
// В каждом месте — тайники: подойти и нажать F. Добыча зависит от вида места и удалённости от старта;
// в последнем тайнике («сейф») руин и заводов может лежать чертёж альтернативного рецепта.
import * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import { hash2, mulberry32 } from '../core/util';
import { WATER_LEVEL, Biome } from '../world/gen';
import type { ChunkManager } from '../world/chunks';
import { RUIN_RECIPES } from '../data/ext/world';

export type SiteKind = 'ruin' | 'factory' | 'meteor';
export interface Cache { i: number; x: number; z: number; y: number; looted: boolean }
export interface Site { key: string; kind: SiteKind; name: string; x: number; z: number; y: number; rot: number; tier: number; caches: Cache[]; mesh: THREE.Mesh | null; lootMesh: THREE.InstancedMesh | null; fresh?: boolean }
export const SITE_NAMES: Record<SiteKind, string> = { ruin: 'Руины', factory: 'Заброшенный завод', meteor: 'Метеорит' };
export interface SiteLoot { items: Record<string, number>; money: number; blueprint: string | null }

const REG = 380;          // регион мест (м): в каждом не больше одного места
const SHOW = 160;         // дальность показа моделей
/** Зона без деревьев и камней (радиус от центра). */
const CLEAR: Record<SiteKind, number> = { ruin: 12, factory: 15, meteor: 8 };
/** Ядро места: там нельзя строить (стены, остовы, кратер). */
const CORE: Record<SiteKind, number> = { ruin: 7, factory: 10, meteor: 5 };

export interface SiteHost {
  seed: number; spawn: { x: number; z: number };
  inTown: (x: number, z: number) => boolean;
  found: () => Set<string>;
  /** Есть ли постройки игрока в круге (по сохранению на момент загрузки) — туда место не ставится. */
  occupied?: (x: number, z: number, r: number) => boolean;
}

const RUIN_N = ['Старая мельница', 'Брошенный хутор', 'Каменный форт', 'Забытая станция', 'Обвалившаяся часовня', 'Пустой посёлок', 'Сторожевая башня'];
const FACT_N = ['Ржавая литейная', 'Мёртвая котельная', 'Заброшенный цех', 'Старый механический завод', 'Остов паровой фабрики', 'Брошенное депо'];

export class Sites {
  private regions = new Map<string, Site | null>();
  /** Метеориты, упавшие в этом мире во время игры. */
  falls: { x: number; z: number; key: string }[] = [];
  looted = new Set<string>();
  private extra = new Map<string, Site>();
  private lootGeo: THREE.BufferGeometry;
  private t = 0;

  constructor(private scene: THREE.Scene, private mat: THREE.Material, private chunks: ChunkManager, private host: SiteHost) {
    // сундук-тайник: ящик с окованными краями и латунным замком
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.9, 0.55, 0.6, 0x6a4a2a); g.box(0, 0.55, 0, 0.94, 0.12, 0.64, 0x4a3420);
    g.box(-0.42, 0, 0, 0.08, 0.6, 0.64, 0x3a3c42); g.box(0.42, 0, 0, 0.08, 0.6, 0.64, 0x3a3c42);
    g.box(0, 0.3, 0.31, 0.16, 0.18, 0.04, 0xc9973a);
    this.lootGeo = g.build();
  }

  // ───────── генерация ─────────
  /** Ровная площадка радиуса r (по рельефу генератора, без правок игрока) — высота центра или null. */
  private flatAt(x: number, z: number, r: number): number | null {
    const gen = this.chunks.gen, h0 = gen.height(x, z);
    if (h0 < WATER_LEVEL + 1.2) return null;
    for (let a = 0; a < 6; a++) { const h = gen.height(x + Math.cos(a * 1.05) * r, z + Math.sin(a * 1.05) * r); if (Math.abs(h - h0) > 2.6 || h < WATER_LEVEL + 0.6) return null; }
    return h0;
  }
  /** Место задевает город (проверяем центр и края). */
  private nearTown(x: number, z: number, r: number) {
    if (this.host.inTown(x, z)) return true;
    for (let a = 0; a < 4; a++) if (this.host.inTown(x + Math.cos(a * Math.PI / 2) * r, z + Math.sin(a * Math.PI / 2) * r)) return true;
    return false;
  }
  private region(rx: number, rz: number): Site | null {
    const key = rx + ',' + rz;
    if (this.regions.has(key)) return this.regions.get(key)!;
    let site: Site | null = null;
    const s = this.host.seed;
    const roll = hash2(rx, rz, s ^ 0x5173);
    if (roll < 0.62) {
      const rnd = mulberry32((hash2(rx, rz, s ^ 0x6a6a) * 4294967296) >>> 0);
      const kind: SiteKind = roll < 0.3 ? 'ruin' : roll < 0.5 ? 'factory' : 'meteor';
      for (let tries = 0; tries < 8 && !site; tries++) {
        const x = Math.round(rx * REG + 40 + rnd() * (REG - 80)), z = Math.round(rz * REG + 40 + rnd() * (REG - 80));
        const skip = rnd(); // всегда тянем число — набор мест не зависит от загруженных чанков
        const dist = Math.hypot(x - this.host.spawn.x, z - this.host.spawn.z);
        if (dist < 90 + CLEAR[kind] || this.nearTown(x, z, CLEAR[kind] + 4)) continue;
        if (this.host.occupied?.(x, z, CORE[kind] + 1)) continue;
        const y = this.flatAt(x, z, kind === 'factory' ? 9 : 6);
        if (y === null) continue;
        // метеоритов в лесу вдвое меньше (кратер среди деревьев плохо видно); биом — по генератору, не по чанку
        if (kind === 'meteor' && this.chunks.gen.cell(Math.floor(x), Math.floor(z), y, 0).biome === Biome.Forest && skip < 0.5) continue;
        site = this.make(key, kind, x, z, y, rnd);
      }
    }
    this.regions.set(key, site);
    return site;
  }
  private make(key: string, kind: SiteKind, x: number, z: number, y: number, rnd: () => number, fresh = false): Site {
    const dist = Math.hypot(x - this.host.spawn.x, z - this.host.spawn.z);
    const tier = Math.min(3, Math.floor(dist / 450));
    const names = kind === 'ruin' ? RUIN_N : FACT_N;
    const pick = Math.floor(rnd() * names.length);
    const name = kind === 'meteor' ? (fresh ? 'Свежий метеорит' : 'Метеоритный кратер') : names[pick];
    const rot = Math.floor(rnd() * 4);
    const n = kind === 'ruin' ? 2 + Math.floor(rnd() * 2) : kind === 'factory' ? 3 + Math.floor(rnd() * 2) : 1;
    const caches: Cache[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.8, r = kind === 'meteor' ? 0 : kind === 'ruin' ? 2.5 + rnd() * 2.5 : 3 + rnd() * 4;
      const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      caches.push({ i, x: cx, z: cz, y: kind === 'meteor' ? y - 0.6 : this.chunks.gen.height(cx, cz), looted: this.looted.has(key + ':' + i) });
    }
    return { key, kind, name, x, z, y, rot, tier, caches, mesh: null, lootMesh: null, fresh };
  }
  /** Места в радиусе r. */
  near(x: number, z: number, r: number): Site[] {
    const out: Site[] = [];
    for (let rz = Math.floor((z - r) / REG); rz <= Math.floor((z + r) / REG); rz++)
      for (let rx = Math.floor((x - r) / REG); rx <= Math.floor((x + r) / REG); rx++) {
        const s = this.region(rx, rz);
        if (s && Math.hypot(s.x - x, s.z - z) < r) out.push(s);
      }
    for (const s of this.extra.values()) if (Math.hypot(s.x - x, s.z - z) < r) out.push(s);
    return out;
  }
  /** Место, в зону которого попадает точка (радиус rad: CLEAR — без деревьев, CORE — без построек). */
  private at(x: number, z: number, rad: Record<SiteKind, number>): Site | null {
    const rx = Math.floor(x / REG), rz = Math.floor(z / REG);
    for (let j = rz - 1; j <= rz + 1; j++) for (let i = rx - 1; i <= rx + 1; i++) {
      const s = this.region(i, j);
      if (s && Math.hypot(s.x - x, s.z - z) < rad[s.kind]) return s;
    }
    for (const s of this.extra.values()) if (Math.hypot(s.x - x, s.z - z) < rad[s.kind]) return s;
    return null;
  }
  /** Точка внутри места (там не растут деревья и не лежат камни). */
  inSite(x: number, z: number): boolean { return !!this.at(x, z, CLEAR); }
  /** Почему здесь нельзя строить (ядро места) или null. */
  blockAt(x: number, z: number): string | null {
    const s = this.at(x + 0.5, z + 0.5, CORE);
    return s ? (s.kind === 'meteor' ? 'Метеоритный кратер' : `Мешают развалины: ${s.name.toLowerCase()}`) : null;
  }
  /** Ближайшее место, где ещё есть тайники (для сканера и подсказок). */
  nearestUnlooted(x: number, z: number, r: number): Site | null {
    let best: Site | null = null, bd = r;
    for (const s of this.near(x, z, r)) { if (s.caches.every((c) => c.looted)) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
    return best;
  }

  // ───────── упавшие метеориты ─────────
  /** Можно ли уронить метеорит в точку (суша, не город, не другое место). */
  canFall(x: number, z: number) {
    return this.chunks.gen.height(x, z) > WATER_LEVEL + 0.6 && !this.nearTown(x, z, 10) && !this.at(x, z, { ruin: 20, factory: 24, meteor: 14 });
  }
  /** Метеорит упал в точку; возвращает место или null (вода/город). */
  fall(x: number, z: number): Site | null {
    x = Math.round(x); z = Math.round(z);
    const key = 'm' + x + ',' + z;
    if (this.extra.has(key)) return this.extra.get(key)!;
    const y = this.chunks.gen.height(x, z);
    if (y < WATER_LEVEL + 0.5 || this.host.inTown(x, z)) return null;
    this.falls.push({ x, z, key });
    const s = this.make(key, 'meteor', x, z, y, mulberry32(x * 31 + z), true);
    this.extra.set(key, s);
    return s;
  }
  load(d: { falls?: { x: number; z: number; key: string }[]; looted?: string[] } | undefined) {
    for (const k of d?.looted ?? []) this.looted.add(k);
    for (const f of d?.falls ?? []) {
      if (this.extra.has(f.key)) continue;
      const y = this.chunks.gen.height(f.x, f.z);
      this.falls.push(f);
      this.extra.set(f.key, this.make(f.key, 'meteor', f.x, f.z, y, mulberry32(f.x * 31 + f.z), true));
    }
  }
  save() {
    // разграбленные упавшие метеориты больше не нужны (кратер исчезнет после перезагрузки)
    const keep = this.falls.filter((f) => !this.extra.get(f.key)?.caches.every((c) => c.looted));
    return { falls: keep, looted: [...this.looted].filter((k) => !k.startsWith('m') || keep.some((f) => k.startsWith(f.key + ':'))) };
  }

  // ───────── тайники ─────────
  /** Тайник в радиусе r от игрока. */
  cacheNear(x: number, z: number, r = 2.6): { site: Site; cache: Cache } | null {
    let best: { site: Site; cache: Cache } | null = null, bd = r;
    for (const s of this.near(x, z, 40)) for (const c of s.caches) {
      if (c.looted) continue;
      const d = Math.hypot(c.x - x, c.z - z) - (s.kind === 'meteor' ? 2.2 : 0);
      if (d < bd) { bd = d; best = { site: s, cache: c }; }
    }
    return best;
  }
  /** Отметить тайник разграбленным (пришло от другого игрока). */
  markLooted(key: string, i: number) {
    this.looted.add(key + ':' + i);
    let s: Site | null | undefined = this.extra.get(key);
    if (!s && !key.startsWith('m')) { const [rx, rz] = key.split(',').map(Number); s = this.region(rx, rz); }
    const c = s?.caches.find((c) => c.i === i);
    if (s && c && !c.looted) { c.looted = true; this.rebuildLoot(s); }
  }
  /** Вскрыть тайник: добыча. */
  open(site: Site, cache: Cache, rnd: () => number = Math.random): SiteLoot {
    cache.looted = true;
    this.looted.add(site.key + ':' + cache.i);
    this.rebuildLoot(site);
    const t = site.tier, items: Record<string, number> = {};
    const put = (id: string, n: number) => { if (n >= 0.5) items[id] = (items[id] ?? 0) + Math.round(n); };
    let money = 0, blueprint: string | null = null;
    if (site.kind === 'meteor') {
      put('meteor_iron', 4 + rnd() * 5 + t * 3);
      if (rnd() < 0.35 + t * 0.12) put('star_crystal', 1 + rnd() * (0.6 + t));
      put('stone', 4 + rnd() * 6);
    } else {
      // чем дальше от старта (t = 0..3), тем ценнее пул и больше количество
      const pool = site.kind === 'ruin'
        ? [['iron_ingot', 5], ['copper_ingot', 5], ['plank', 8], ['gear', 2], ['spare_parts', 2], ['bullet', 12], ['berries', 6], ['coal', 10], ['bronze_ingot', 4]]
        : [['iron_plate', 6], ['gear', 3], ['copper_wire', 10], ['spare_parts', 3], ['mechanism', 1], ['coil', 2], ['steel_ingot', 3], ['circuit', 1], ['motor', 1], ['bearing', 2]];
      const k = 2 + Math.floor(rnd() * 2) + (site.kind === 'factory' ? 1 : 0);
      for (let i = 0; i < k; i++) { const [id, n] = pool[Math.floor(rnd() * Math.min(pool.length, 5 + t * 2))] as [string, number]; put(id, n * (0.6 + rnd() * 0.8) * (1 + t * 0.5)); }
      money = Math.round((site.kind === 'ruin' ? 30 : 60) * (1 + t) * (0.5 + rnd()));
      // чертёж может лежать только в последнем тайнике места («сейф»)
      const bpChance = (site.kind === 'factory' ? 0.8 : 0.4) + t * 0.05;
      if (cache.i === site.caches.length - 1 && rnd() < bpChance) {
        const found = this.host.found();
        const left = RUIN_RECIPES.filter((r) => !found.has(r));
        if (left.length) blueprint = left[Math.floor(rnd() * left.length)];
        else money += 250 * (1 + t);
      }
    }
    return { items, money, blueprint };
  }

  // ───────── модели ─────────
  update(dt: number, px: number, pz: number) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 1.5;
    const want = new Set(this.near(px, pz, SHOW));
    const all = [...this.regions.values(), ...this.extra.values()];
    for (const s of all) {
      if (!s) continue;
      if (want.has(s) && !s.mesh) this.show(s);
      else if (!want.has(s) && s.mesh) this.drop(s);
    }
  }
  private show(s: Site) {
    s.mesh = new THREE.Mesh(siteGeo(s), this.mat); s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.y = s.rot * Math.PI / 2;
    s.mesh.userData.done = s.caches.every((c) => c.looted);
    s.mesh.castShadow = true; s.mesh.receiveShadow = true; this.scene.add(s.mesh);
    this.rebuildLoot(s);
  }
  private drop(s: Site) {
    if (s.mesh) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = null; }
    if (s.lootMesh) { this.scene.remove(s.lootMesh); s.lootMesh.dispose(); s.lootMesh = null; }
  }
  private rebuildLoot(s: Site) {
    if (s.lootMesh) { this.scene.remove(s.lootMesh); s.lootMesh.dispose(); s.lootMesh = null; }
    if (!s.mesh) return;
    if (s.kind === 'meteor') {
      // обыскали — глыба и кристаллы исчезают, остаётся кратер
      const done = s.caches.every((c) => c.looted);
      if (done && !s.mesh.userData.done) { s.mesh.geometry.dispose(); s.mesh.geometry = siteGeo(s); }
      s.mesh.userData.done = done;
      return;
    }
    const left = s.caches.filter((c) => !c.looted);
    if (!left.length) return;
    const m = new THREE.InstancedMesh(this.lootGeo, this.mat, left.length);
    const o = new THREE.Object3D();
    left.forEach((c, i) => { o.position.set(c.x, c.y, c.z); o.rotation.y = c.i * 1.3; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = true; this.scene.add(m); s.lootMesh = m;
  }
  dispose() { for (const s of [...this.regions.values(), ...this.extra.values()]) if (s) this.drop(s); this.lootGeo.dispose(); }
}

// ───────── геометрия ─────────
const STONE = 0x8f8a80, STONE_D = 0x6a665e, MOSS = 0x5d7a3a, RUST = 0x8a4a2a, RUST_D = 0x5e3420, BRICK = 0x9a5038, DARK = 0x2a2624;

function siteGeo(s: Site): THREE.BufferGeometry {
  const g = new GeoBuilder(), rnd = mulberry32(Math.round(s.x * 13 + s.z * 7));
  if (s.kind === 'ruin') {
    // обломки стен вокруг двора, разной высоты, с мхом
    const W = 9, D = 7;
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 1.2), rot = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.22) continue; // пролом
        const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, h = 0.4 + rnd() * 2.4;
        g.box(x, -0.3, z, 0.6, h + 0.3, 1.25, rnd() < 0.3 ? STONE_D : STONE, { rotY: rot });
        if (rnd() < 0.4) g.box(x, h - 0.05, z, 0.66, 0.12, 1.1, MOSS, { rotY: rot });
      }
    };
    wall(-W / 2, -D / 2, W / 2, -D / 2); wall(W / 2, -D / 2, W / 2, D / 2); wall(W / 2, D / 2, 1, D / 2); wall(-1.5, D / 2, -W / 2, D / 2); wall(-W / 2, D / 2, -W / 2, -D / 2);
    // разрушенная башня
    g.cyl(-W / 2 + 0.4, -0.3, -D / 2 + 0.4, 1.4, 4.2 + rnd() * 1.5, STONE_D, 8);
    g.cyl(-W / 2 + 0.4, 3.9, -D / 2 + 0.4, 1.5, 0.3, STONE, 8);
    // груды камня, балки
    for (let i = 0; i < 9; i++) g.box((rnd() - 0.5) * W, -0.1, (rnd() - 0.5) * D, 0.4 + rnd() * 0.6, 0.3 + rnd() * 0.4, 0.4 + rnd() * 0.6, STONE_D, { rotY: rnd() * 3 });
    for (let i = 0; i < 3; i++) g.box((rnd() - 0.5) * W * 0.6, 0, (rnd() - 0.5) * D * 0.6, 0.22, 0.22, 3 + rnd() * 2, 0x5a3a22, { rotY: rnd() * 3, rotX: 0.2 });
  } else if (s.kind === 'factory') {
    // каркас цеха: колонны, остатки крыши, ржавые машины, труба
    const W = 14, D = 10;
    for (let i = 0; i <= 4; i++) for (const zz of [-D / 2, D / 2]) {
      const x = -W / 2 + (i / 4) * W, h = rnd() < 0.25 ? 1 + rnd() * 2 : 5.5;
      g.box(x, -0.3, zz, 0.45, h + 0.3, 0.45, RUST_D);
      if (h > 5) g.box(x, h - 0.2, 0, 0.3, 0.3, D, RUST, { shade: 0.9 });
    }
    // кирпичные стены, частично
    for (let i = 0; i < 4; i++) { const h = 1 + rnd() * 3; g.box(-W / 2 + 1.75 + i * 3.5, -0.3, -D / 2, 3.2, h + 0.3, 0.4, BRICK); }
    g.box(-W / 2, -0.3, 0, 0.4, 2.8, D * 0.7, BRICK);
    // крыша: дырявые листы
    for (let i = 0; i < 6; i++) if (rnd() < 0.55) g.box(-W / 2 + 1.2 + i * 2.3, 5.5, (rnd() - 0.5) * 3, 2.2, 0.08, 4 + rnd() * 3, 0x6a6058, { rotZ: (rnd() - 0.5) * 0.3 });
    // труба
    g.cyl(W / 2 - 1.5, -0.3, -D / 2 - 1.8, 0.9, 11, BRICK, 8); g.cyl(W / 2 - 1.5, 10.6, -D / 2 - 1.8, 1.05, 0.5, DARK, 8);
    // остов котла и станка
    g.cyl(-2, 0.9, 0, 1.1, 4, RUST, 10, 'x'); g.box(-2, -0.2, 0, 3.2, 0.5, 1.6, DARK);
    g.box(3, -0.2, 1.5, 2, 1.4, 1.2, RUST_D); g.cyl(3, 1.2, 1.5, 0.55, 0.3, RUST, 10, 'z');
    for (let i = 0; i < 6; i++) g.box((rnd() - 0.5) * W, -0.1, (rnd() - 0.5) * D, 0.6, 0.15, 0.6, RUST, { rotY: rnd() * 3 });
  } else {
    // кратер: вал из камня, тёмное дно, глыба метеорита с голубыми кристаллами
    const done = s.caches.every((c) => c.looted);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = 3.6 + rnd() * 0.6; g.box(Math.cos(a) * r, -0.6, Math.sin(a) * r, 1.3 + rnd() * 0.6, 0.8 + rnd() * 0.7, 1.0, STONE_D, { rotY: -a, rotX: 0.35 }); }
    g.cone(0, -0.75, 0, 3.4, 0.25, 0x3a332c, 12);
    for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, r = 4.5 + rnd() * 3; g.box(Math.cos(a) * r, -0.15, Math.sin(a) * r, 0.3 + rnd() * 0.4, 0.25, 0.3 + rnd() * 0.4, 0x4a423a, { rotY: rnd() * 3 }); }
    if (!done) {
      g.cone(0, -0.7, 0, 1.4, 1.9, 0x2e2a2e, 7, 0.3, 0.5);
      for (let i = 0; i < 5; i++) { const a = rnd() * 6.28; g.box(Math.cos(a) * 0.9, 0.1 + rnd() * 0.8, Math.sin(a) * 0.9, 0.3, 0.5, 0.3, 0x7ad0ff, { rotY: a, rotZ: 0.5 }); }
    }
  }
  return g.build();
}
