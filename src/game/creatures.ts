// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Этап 4: дикие существа, логова, турели и трофеи на земле.
// Существа живут только рядом с игроком (до ~120 м) и не сохраняются; логова детерминированы по seed,
// уничтоженные логова и выпавшие трофеи сохраняются.
import * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import { hash2, mulberry32 } from '../core/util';
import { WATER_LEVEL, Biome } from '../world/gen';
import type { ChunkManager } from '../world/chunks';
import type { Factory, Bld } from './factory';
import { ITEMS } from '../data/items';
import { maxHp } from '../data/buildings';
import { audio } from '../audio/audio';
import { Nav, type P } from './pathfind';

export type CKind = 'beetle' | 'hound' | 'smogling';
interface CDef { name: string; hp: number; speed: number; dmg: number; reach: number; cd: number; aggro: number; bldDmg: number; loot: [string, number, number][]; r: number }
export const CREATURES: Record<CKind, CDef> = {
  beetle: { name: 'Ржавый жук', hp: 30, speed: 3.4, dmg: 4, reach: 1.0, cd: 1.0, aggro: 0, bldDmg: 0, loot: [['chitin', 1, 2]], r: 0.45 },
  hound: { name: 'Пепельный волк', hp: 70, speed: 5.9, dmg: 8, reach: 1.5, cd: 1.2, aggro: 15, bldDmg: 6, loot: [['fang', 1, 1], ['chitin', 0, 1]], r: 0.6 },
  smogling: { name: 'Смоговик', hp: 170, speed: 2.5, dmg: 15, reach: 1.7, cd: 1.8, aggro: 11, bldDmg: 14, loot: [['smog_core', 1, 1]], r: 0.75 },
};
export const CREATURE_INFO: Record<CKind, string> = {
  beetle: 'Мелкий вор. Не нападает сам — пробирается к конвейерам, хватает предмет и убегает. Убейте до того, как скроется: трофей вернётся. Днём и ночью, чаще в пустыне (гнёзда).',
  hound: 'Хищник лесов и лугов. Живёт в логовах, ночью бродит по всей карте. Видит игрока с ~15 м (ночью дальше), кусает больно, грызёт стены на пути.',
  smogling: 'Порождение загрязнения: появляется там, где воздух грязнее 60 единиц. Медленный, очень живучий, крушит постройки. Лучшее лекарство — чистый воздух.',
};

const DIFF: Record<string, { hp: number; dmg: number; rate: number; max: number }> = {
  peaceful: { hp: 1, dmg: 0, rate: 0, max: 0 },
  normal: { hp: 1, dmg: 1, rate: 1, max: 6 },
  custom: { hp: 1, dmg: 1, rate: 1, max: 6 },
  hard: { hp: 1.3, dmg: 1.35, rate: 1.5, max: 9 },
  hardcore: { hp: 1.6, dmg: 1.7, rate: 2.2, max: 13 },
};

export interface Lair { key: string; x: number; z: number; y: number; kind: 'hound' | 'beetle'; hp: number; max: number; mesh: THREE.Mesh | null; alive: number }
interface Creature {
  kind: CKind; def: CDef; x: number; y: number; z: number; yaw: number; hp: number; max: number;
  state: 'wander' | 'chase' | 'steal' | 'flee' | 'bash'; goal: { x: number; z: number } | null; t: number; cd: number;
  target: Bld | null; carry: string | null; lair: Lair | null; provoked: boolean; phase: number; flash: number; lunge: number;
  root: THREE.Group; legs: THREE.Object3D[]; body: THREE.Object3D; carryMesh: THREE.Mesh | null; dead: boolean; stuck: number;
  /** путь в обход препятствий, когда пересчитать, когда последний раз видел игрока и где */
  path?: P[]; pathT?: number; pathTo?: P; noPath?: boolean; clr?: boolean; clrT?: number; seenT?: number; sightT?: number; last?: P;
  /** номер для мультиплеера */ id?: number;
  /** чужое существо (симулирует другой игрок): владелец и номер у него */ ghost?: { owner: string; id: number; tx: number; tz: number; ty: number; tyaw: number; seen: number };
}
/** Снимок существа для других игроков. */
export type CreatureSnap = [id: number, kind: CKind, x: number, y: number, z: number, yaw: number, hp: number, max: number, scale: number];
export interface Drop { x: number; y: number; z: number; items: Record<string, number>; bag?: boolean; age: number; mesh?: THREE.Group }

export interface CreatureHost {
  difficulty: string;
  /** режим «Своя»: множитель существ к нормальной сложности (0 — нет) */
  creatureMul?: number;
  seed: number;
  spawn: { x: number; z: number };
  player(): { x: number; y: number; z: number; dead: boolean };
  night(): number;
  pollutionAt(x: number, z: number): number;
  inTown(x: number, z: number): boolean;
  hurtPlayer(dmg: number, fromX: number, fromZ: number, who: string): void;
  give(items: Record<string, number>): Record<string, number>; // возвращает то, что не влезло
  toast(text: string, warn?: boolean): void;
  burst(x: number, y: number, z: number, color: number, n: number): void;
  onKill(kind: CKind, byPlayer: boolean): void;
}

const LREG = 170;
const BEETLE = 0x8a4a22, BEETLE_D = 0x5a2e14, ASH = 0x6a6660, ASH_D = 0x45423e, EYE = 0xffa040, SMOG = 0x3a3638, SMOG_L = 0x5a5458, EMBER = 0xff7a2a;

// ───────── модели ─────────
function beetleModel(): { body: THREE.BufferGeometry; leg: THREE.BufferGeometry } {
  const g = new GeoBuilder();
  g.box(0, 0.16, -0.08, 0.5, 0.26, 0.62, BEETLE, { taper: 0.82 });              // брюшко
  g.box(0, 0.38, -0.08, 0.44, 0.1, 0.56, BEETLE_D, { taper: 0.7 });              // надкрылья
  g.box(0, 0.4, -0.08, 0.02, 0.1, 0.58, 0x2a1408);                               // шов
  g.box(0, 0.16, 0.3, 0.32, 0.2, 0.22, BEETLE_D);                                // грудь
  g.box(0, 0.14, 0.46, 0.24, 0.16, 0.14, 0x3a2010);                              // голова
  for (const s of [-1, 1]) {
    g.box(s * 0.08, 0.14, 0.56, 0.05, 0.05, 0.14, 0x2a1408, { rotY: s * 0.4 });  // жвалы
    g.box(s * 0.08, 0.24, 0.52, 0.02, 0.02, 0.3, 0x2a1408, { rotX: -0.6, rotY: s * 0.35 }); // усики
    g.box(s * 0.07, 0.2, 0.53, 0.05, 0.04, 0.02, EYE);
  }
  for (let i = 0; i < 5; i++) g.box(0, 0.42, -0.3 + i * 0.12, 0.3 - Math.abs(i - 2) * 0.05, 0.02, 0.04, 0xb06a32); // ржавые пятна
  const l = new GeoBuilder();
  l.box(0, -0.2, 0, 0.05, 0.22, 0.05, 0x2a1408, { rotZ: 0 });
  l.box(0, -0.06, 0, 0.32, 0.05, 0.05, 0x3a2010);
  return { body: g.build(), leg: l.build() };
}
function houndModel(): { body: THREE.BufferGeometry; leg: THREE.BufferGeometry } {
  const g = new GeoBuilder();
  g.box(0, 0.55, -0.05, 0.42, 0.42, 0.9, ASH, { taper: 0.9 });                  // туловище
  g.box(0, 0.6, 0.35, 0.48, 0.46, 0.34, ASH_D);                                  // грива
  g.box(0, 0.68, 0.55, 0.32, 0.32, 0.3, ASH);                                    // голова
  g.box(0, 0.66, 0.78, 0.2, 0.16, 0.24, ASH_D);                                  // морда
  g.box(0, 0.6, 0.86, 0.17, 0.05, 0.16, 0xe8e0cc);                               // клыки
  g.box(0, 0.73, 0.9, 0.08, 0.06, 0.04, 0x1a1816);                               // нос
  for (const s of [-1, 1]) {
    g.box(s * 0.1, 0.94, 0.5, 0.08, 0.16, 0.06, ASH_D, { taper: 0.4 });          // уши
    g.box(s * 0.1, 0.76, 0.7, 0.07, 0.05, 0.03, EYE);                            // горящие глаза
  }
  for (let i = 0; i < 4; i++) g.box(0, 0.96 - i * 0.02, 0.25 - i * 0.18, 0.1, 0.12, 0.1, ASH_D, { taper: 0.4 }); // шипы на хребте
  g.box(0, 0.62, -0.5, 0.12, 0.12, 0.5, ASH_D, { rotX: 0.6 });                   // хвост
  const l = new GeoBuilder();
  l.box(0, -0.52, 0, 0.12, 0.54, 0.13, ASH_D, { taper: 0.75 });
  l.box(0, -0.54, 0.03, 0.14, 0.06, 0.18, 0x2a2826);
  return { body: g.build(), leg: l.build() };
}
function smoglingModel(): { body: THREE.BufferGeometry; leg: THREE.BufferGeometry } {
  const g = new GeoBuilder();
  const rnd = mulberry32(77);
  for (let i = 0; i < 9; i++) {
    const y = 0.25 + i * 0.17, w = 0.9 - Math.abs(i - 3.5) * 0.12 + rnd() * 0.1;
    g.box((rnd() - 0.5) * 0.12, y, (rnd() - 0.5) * 0.12, w, 0.24, w * 0.85, i % 2 ? SMOG : SMOG_L, { rotY: rnd() * 0.6 });
  }
  g.box(0, 0.8, 0.36, 0.3, 0.3, 0.1, EMBER);                                    // тлеющее ядро
  g.box(0, 0.85, 0.4, 0.16, 0.16, 0.06, 0xffd27a);
  for (const s of [-1, 1]) g.box(s * 0.15, 1.42, 0.36, 0.1, 0.07, 0.04, 0xffd27a); // глаза
  g.box(0, 1.85, 0, 0.4, 0.2, 0.36, SMOG_L, { taper: 0.5 });
  const l = new GeoBuilder();                                                    // «руки» из дыма
  l.box(0, -0.6, 0, 0.22, 0.66, 0.22, SMOG, { taper: 1.3 });
  l.box(0, -0.76, 0.03, 0.3, 0.2, 0.3, SMOG_L);
  return { body: g.build(), leg: l.build() };
}
function lairGeo(kind: 'hound' | 'beetle'): THREE.BufferGeometry {
  const g = new GeoBuilder(), rnd = mulberry32(kind === 'hound' ? 5 : 9);
  const rock = kind === 'hound' ? 0x6e6a64 : 0xb08a5a, rock2 = kind === 'hound' ? 0x55524e : 0x8a6a42;
  g.cone(0, -0.4, 0, 2.6, 2.0, rock2, 9, 0.2);                                   // холм
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + rnd() * 0.3, r = 2.0 + rnd() * 0.6; g.box(Math.cos(a) * r, -0.2, Math.sin(a) * r, 0.6 + rnd() * 0.6, 0.5 + rnd() * 0.9, 0.6 + rnd() * 0.5, i % 2 ? rock : rock2, { rotY: rnd() * 3 }); }
  g.box(0, 0.05, 1.7, 1.2, 0.9, 0.5, 0x0e0c0b);                                 // чёрная нора
  g.box(0, 0.9, 1.65, 1.5, 0.3, 0.6, rock);
  for (let i = 0; i < 6; i++) { const a = rnd() * Math.PI * 2, r = 1.2 + rnd() * 1.4; g.box(Math.cos(a) * r + 0.3, 0.02, Math.sin(a) * r + 1.8, 0.5, 0.06, 0.08, 0xe8e0cc, { rotY: rnd() * 3 }); } // кости
  if (kind === 'beetle') for (let i = 0; i < 5; i++) { const a = rnd() * Math.PI * 2; g.box(Math.cos(a) * 1.1, 1.2 + rnd() * 0.4, Math.sin(a) * 1.1, 0.3, 0.4, 0.3, 0xd8c070); } // яйца
  return g.build();
}
const BAGS: THREE.BufferGeometry[] = [];
/** Мешок с добычей: две общие модели на всю игру (раньше — новая на каждый мешок, и не освобождалась). */
function bagGeo(big: boolean): THREE.BufferGeometry { return (BAGS[+big] ??= bagGeo0(big)); }
function bagGeo0(big: boolean): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const c = big ? 0x6a4428 : 0x8a6a42;
  g.box(0, 0, 0, big ? 0.7 : 0.38, big ? 0.55 : 0.3, big ? 0.45 : 0.3, c, { taper: 0.75 });
  g.box(0, big ? 0.55 : 0.3, 0, big ? 0.3 : 0.16, 0.1, big ? 0.24 : 0.14, 0x55361f);
  g.box(0, big ? 0.25 : 0.12, (big ? 0.23 : 0.15), big ? 0.2 : 0.1, 0.12, 0.02, 0xc9973a);
  return g.build();
}

const MODELS: Partial<Record<CKind, { body: THREE.BufferGeometry; leg: THREE.BufferGeometry }>> = {};
const model = (k: CKind) => (MODELS[k] ??= k === 'beetle' ? beetleModel() : k === 'hound' ? houndModel() : smoglingModel());
const LEGS: Record<CKind, [number, number, number][]> = {
  beetle: [[-0.24, 0.2, 0.2], [0.24, 0.2, 0.2], [-0.26, 0.2, -0.05], [0.26, 0.2, -0.05], [-0.24, 0.2, -0.3], [0.24, 0.2, -0.3]],
  hound: [[-0.15, 0.55, 0.3], [0.15, 0.55, 0.3], [-0.15, 0.55, -0.38], [0.15, 0.55, -0.38]],
  smogling: [[-0.55, 1.45, 0.05], [0.55, 1.45, 0.05]],
};

export class Creatures {
  list: Creature[] = [];
  drops: Drop[] = [];
  destroyed = new Set<string>();
  private lairs = new Map<string, Lair | null>();
  private spawnT = 2; private turretT = 0; private turrets: Bld[] = [];
  private flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private lairMats: THREE.Material;
  private fx: THREE.LineSegments; private fxPos: Float32Array; private fxCol: Float32Array; private fxLife: number[] = []; private fxN = 0;
  private fireMesh: THREE.InstancedMesh;
  private rnd = mulberry32(1234);
  private tmpV = new THREE.Vector3();
  private dm: { hp: number; dmg: number; rate: number; max: number };

  constructor(private scene: THREE.Scene, private mat: THREE.Material, private chunks: ChunkManager, private factory: Factory, private host: CreatureHost) {
    this.dm = DIFF[host.difficulty] ?? DIFF.normal;
    if (host.creatureMul !== undefined) { const k = host.creatureMul, n = DIFF.normal; this.dm = { hp: n.hp * (0.6 + 0.4 * k), dmg: n.dmg * k, rate: n.rate * k, max: Math.round(n.max * k) }; }
    this.lairMats = mat;
    const MAXL = 160;
    this.fxPos = new Float32Array(MAXL * 6); this.fxCol = new Float32Array(MAXL * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.fxPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.fxCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.fx = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
    this.fx.frustumCulled = false; this.fx.renderOrder = 6;
    this.fxLife = new Array(MAXL).fill(0);
    scene.add(this.fx);
    // пламя пожаров: пул светящихся кубиков
    this.fireMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), 300);
    this.fireMesh.count = 0; this.fireMesh.frustumCulled = false;
    this.fireMesh.setColorAt(0, new THREE.Color(0xffffff));
    scene.add(this.fireMesh);
  }

  get enabled() { return this.dm.max > 0; }

  // ───────── логова ─────────
  private lairOf(rx: number, rz: number): Lair | null {
    const key = rx + ',' + rz;
    if (this.lairs.has(key)) return this.lairs.get(key)!;
    let lair: Lair | null = null;
    const s = this.host.seed;
    if (hash2(rx, rz, s ^ 0x1a1a) < 0.45 && !this.destroyed.has(key)) {
      const x = rx * LREG + 25 + hash2(rx, rz, s ^ 0x2b2b) * (LREG - 50), z = rz * LREG + 25 + hash2(rx, rz, s ^ 0x3c3c) * (LREG - 50);
      const y = this.chunks.gen.height(x, z);
      const steep = Math.abs(this.chunks.gen.height(x + 3, z) - y) + Math.abs(this.chunks.gen.height(x, z + 3) - y) > 2.5;
      const far = Math.hypot(x - this.host.spawn.x, z - this.host.spawn.z) > 150;
      if (y > WATER_LEVEL + 1.4 && !steep && far && !this.host.inTown(x, z)) {
        const b = this.chunks.biomeAt(x, z);
        const kind = b === Biome.Desert || b === Biome.Salt ? 'beetle' : 'hound';
        const max = Math.round(500 * this.dm.hp);
        lair = { key, x, z, y, kind, hp: max, max, mesh: null, alive: 0 };
      }
    }
    this.lairs.set(key, lair);
    return lair;
  }
  /** Логова в радиусе r (для карты и спавна). */
  lairsNear(x: number, z: number, r: number): Lair[] {
    const out: Lair[] = [];
    if (!this.enabled) return out; // на «Мирном» логов нет
    for (let rz = Math.floor((z - r) / LREG); rz <= Math.floor((z + r) / LREG); rz++)
      for (let rx = Math.floor((x - r) / LREG); rx <= Math.floor((x + r) / LREG); rx++) {
        const l = this.lairOf(rx, rz);
        if (l && l.hp > 0 && Math.hypot(l.x - x, l.z - z) < r) out.push(l);
      }
    return out;
  }
  private syncLairMeshes(px: number, pz: number) {
    const near = new Set(this.lairsNear(px, pz, 140));
    for (const l of this.lairs.values()) {
      if (!l) continue;
      const want = near.has(l) && l.hp > 0;
      if (want && !l.mesh) {
        const m = new THREE.Mesh(lairGeo(l.kind), this.lairMats); m.position.set(l.x, l.y, l.z); m.rotation.y = hash2(Math.round(l.x), Math.round(l.z), 7) * 6.28;
        m.castShadow = true; m.receiveShadow = true; this.scene.add(m); l.mesh = m;
      } else if (!want && l.mesh) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh = null; }
    }
  }
  /** Урон логову (оружием игрока). */
  hitLair(l: Lair, dmg: number) {
    if (l.hp <= 0) return;
    l.hp -= dmg;
    this.host.burst(l.x, l.y + 1.2, l.z, l.kind === 'hound' ? 0x6e6a64 : 0xb08a5a, 8);
    audio.play('hit', 0.6, l);
    if (l.hp <= 0) {
      this.destroyed.add(l.key);
      if (l.mesh) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh = null; }
      this.host.burst(l.x, l.y + 1, l.z, 0x8a7a62, 30);
      audio.play('break', 0.9, l); audio.play('c_roar', 0.7, l, 0.7);
      const loot: Record<string, number> = l.kind === 'hound' ? { fang: 3 + Math.floor(this.rnd() * 3), chitin: 2, spare_parts: 2 } : { chitin: 6 + Math.floor(this.rnd() * 4), spare_parts: 1 };
      this.drop(l.x, l.y + 0.3, l.z + 2.2, loot);
      this.host.toast(`${l.kind === 'hound' ? 'Логово волков' : 'Гнездо жуков'} уничтожено! Трофеи — у входа.`);
    }
  }

  // ───────── спавн ─────────
  private spawnAt(kind: CKind, x: number, z: number, lair: Lair | null): Creature | null {
    const y = this.chunks.heightAt(x, z);
    if (y < WATER_LEVEL + 0.2 || this.factory.at(x, z, 0) || this.host.inTown(x, z)) return null;
    // внутри территории, огороженной игроком (стены, постройки) — не появляются
    if (this.nav.enclosed(x, z)) return null;
    const def = CREATURES[kind], m = model(kind);
    const root = new THREE.Group();
    const body = new THREE.Mesh(m.body, this.mat); body.castShadow = true; root.add(body);
    const legs: THREE.Object3D[] = [];
    for (const [lx, ly, lz] of LEGS[kind]) {
      const piv = new THREE.Group(); piv.position.set(lx, ly, lz);
      const leg = new THREE.Mesh(m.leg, this.mat); leg.castShadow = true;
      if (kind === 'beetle') leg.rotation.z = lx < 0 ? -0.3 : 0.3, leg.position.x = lx < 0 ? -0.12 : 0.12;
      piv.add(leg); root.add(piv); legs.push(piv);
    }
    const scale = kind === 'beetle' ? 0.9 + this.rnd() * 0.3 : kind === 'hound' ? 0.95 + this.rnd() * 0.2 : 1 + this.rnd() * 0.25;
    root.scale.setScalar(scale);
    root.position.set(x, y, z);
    this.scene.add(root);
    const max = Math.round(def.hp * this.dm.hp * scale);
    const c: Creature = { kind, def, x, y, z, yaw: this.rnd() * 6.28, hp: max, max, state: 'wander', goal: null, t: 0, cd: 0, target: null, carry: null, lair, provoked: false, phase: this.rnd() * 6, flash: 0, lunge: 0, root, legs, body, carryMesh: null, dead: false, stuck: 0 };
    if (lair) lair.alive++;
    this.list.push(c);
    return c;
  }
  private landPoint(cx: number, cz: number, r0: number, r1: number): [number, number] | null {
    for (let i = 0; i < 6; i++) {
      const a = this.rnd() * Math.PI * 2, r = r0 + this.rnd() * (r1 - r0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      if (this.chunks.heightAt(x, z) > WATER_LEVEL + 0.3 && !this.factory.at(x, z, 0) && !this.host.inTown(x, z)) return [x, z];
    }
    return null;
  }
  private trySpawn() {
    const p = this.host.player();
    if (p.dead || this.list.length >= this.dm.max) return;
    // рядом уже бродят существа другого игрока — своих не плодим
    let foreign = 0; for (const g of this.ghosts.values()) if (Math.hypot(g.x - p.x, g.z - p.z) < 70) foreign++;
    if (foreign + this.list.length >= this.dm.max) return;
    const night = this.host.night(), rate = this.dm.rate;
    // логова поблизости
    for (const l of this.lairsNear(p.x, p.z, 95)) {
      if (l.alive >= 3) continue;
      if (this.rnd() < (night > 0.5 ? 0.3 : 0.1) * rate) { const pt = this.landPoint(l.x, l.z, 2.5, 5); if (pt) this.spawnAt(l.kind, pt[0], pt[1], l); return; }
    }
    // ночные волки по всей карте
    if (night > 0.5 && this.rnd() < 0.045 * rate) { const pt = this.landPoint(p.x, p.z, 36, 52); if (pt) { this.spawnAt('hound', pt[0], pt[1], null); return; } }
    // жуки-воры идут к лентам с грузом
    if (this.rnd() < 0.035 * rate) {
      const belts = this.factory.list.filter((b) => b.def.kind === 'belt' && b.items.length && Math.hypot(b.cx - p.x, b.cz - p.z) < 60);
      if (belts.length) { const b = belts[Math.floor(this.rnd() * belts.length)]; const pt = this.landPoint(b.cx, b.cz, 30, 42); if (pt) { this.spawnAt('beetle', pt[0], pt[1], null); return; } }
    }
    // смоговики там, где грязно
    const pt = this.landPoint(p.x, p.z, 26, 44);
    if (pt) { const pol = this.host.pollutionAt(pt[0], pt[1]); if (pol > 60 && this.rnd() < Math.min(0.5, (pol - 60) / 160) * rate) this.spawnAt('smogling', pt[0], pt[1], null); }
  }

  // ───────── урон и смерть ─────────
  /** Попадание по существу. Возвращает true, если убито. */
  hit(c: Creature, dmg: number, byPlayer: boolean, fromX: number, fromZ: number): boolean {
    if (c.dead) return false;
    if (c.ghost) { c.flash = 0.09; this.onGhostHit(c.ghost.owner, c.ghost.id, dmg, fromX, fromZ); return c.hp - dmg <= 0; }
    c.hp -= dmg; c.flash = 0.09; c.provoked = true;
    const dx = c.x - fromX, dz = c.z - fromZ, d = Math.hypot(dx, dz) || 1;
    const kb = c.kind === 'smogling' ? 0.15 : 0.45;
    this.move(c, (dx / d) * kb, (dz / d) * kb);
    this.host.burst(c.x, c.y + (c.kind === 'smogling' ? 1 : 0.5), c.z, c.kind === 'smogling' ? 0x2a2628 : c.kind === 'hound' ? 0x8a2a1a : 0x6a8a2a, 5);
    if (c.hp <= 0) { this.kill(c, byPlayer); return true; }
    audio.play(c.kind === 'smogling' ? 'c_slime' : 'c_hurt', 0.6, c, c.kind === 'beetle' ? 1.5 : 1);
    if (c.kind === 'beetle' && !c.carry) c.state = 'chase';
    return false;
  }
  private kill(c: Creature, byPlayer: boolean) {
    c.dead = true;
    audio.play(c.kind === 'smogling' ? 'c_slime' : 'c_die', 0.8, c, c.kind === 'beetle' ? 1.4 : c.kind === 'smogling' ? 0.6 : 1);
    this.host.burst(c.x, c.y + 0.6, c.z, c.kind === 'smogling' ? 0x1a1818 : 0x5a3a2a, 18);
    const loot: Record<string, number> = {};
    for (const [id, a, b] of c.def.loot) { const n = a + Math.floor(this.rnd() * (b - a + 1)); if (n > 0) loot[id] = (loot[id] ?? 0) + n; }
    if (c.carry) loot[c.carry] = (loot[c.carry] ?? 0) + 1;
    if (Object.keys(loot).length) {
      if (byPlayer) { const left = this.host.give(loot); if (Object.keys(left).length) this.drop(c.x, c.y, c.z, left); }
      else this.drop(c.x, c.y, c.z, loot);
    }
    this.host.onKill(c.kind, byPlayer);
    this.removeCreature(c);
  }
  private removeCreature(c: Creature) {
    c.dead = true;
    if (c.lair) c.lair.alive = Math.max(0, c.lair.alive - 1);
    this.scene.remove(c.root);
    const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1);
  }
  /** Убрать всех существ (после смерти игрока). */
  clear() { for (const c of [...this.list]) this.removeCreature(c); }

  // ───────── мультиплеер: общие существа ─────────
  private nextCid = 1;
  ghosts = new Map<string, Creature>();
  /** Удар по чужому существу: отправить владельцу. */
  onGhostHit: (owner: string, id: number, dmg: number, fx: number, fz: number) => void = () => {};
  /** Свои существа — для рассылки. */
  snapshot(): CreatureSnap[] {
    return this.list.filter((c) => !c.dead).map((c) => { c.id ??= this.nextCid++; return [c.id, c.kind, +c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2), +c.yaw.toFixed(2), Math.round(c.hp), c.max, +c.root.scale.x.toFixed(2)]; });
  }
  /** Удар от другого игрока по своему существу. */
  hitById(id: number, dmg: number, fx: number, fz: number) { const c = this.list.find((o) => o.id === id); if (c) this.hit(c, dmg, true, fx, fz); }
  /** Существа другого игрока: создать, сдвинуть, убрать пропавших. */
  applyGhosts(owner: string, list: CreatureSnap[]) {
    const now = performance.now(), seen = new Set<string>();
    for (const [id, kind, x, y, z, yaw, hp, max, scale] of list) {
      if (!CREATURES[kind]) continue;
      const key = owner + ':' + id; seen.add(key);
      let g = this.ghosts.get(key);
      if (!g) {
        const m = model(kind), root = new THREE.Group(), body = new THREE.Mesh(m.body, this.mat); body.castShadow = true; root.add(body);
        const legs: THREE.Object3D[] = [];
        for (const [lx, ly, lz] of LEGS[kind]) { const piv = new THREE.Group(); piv.position.set(lx, ly, lz); const leg = new THREE.Mesh(m.leg, this.mat); if (kind === 'beetle') leg.rotation.z = lx < 0 ? -0.3 : 0.3, leg.position.x = lx < 0 ? -0.12 : 0.12; piv.add(leg); root.add(piv); legs.push(piv); }
        root.scale.setScalar(scale); root.position.set(x, y, z); this.scene.add(root);
        g = { kind, def: CREATURES[kind], x, y, z, yaw, hp, max, state: 'wander', goal: null, t: 0, cd: 0, target: null, carry: null, lair: null, provoked: false, phase: Math.random() * 6, flash: 0, lunge: 0, root, legs, body, carryMesh: null, dead: false, stuck: 0, ghost: { owner, id, tx: x, tz: z, ty: y, tyaw: yaw, seen: now } };
        this.ghosts.set(key, g);
      }
      const gh = g.ghost!; gh.tx = x; gh.tz = z; gh.ty = y; gh.tyaw = yaw; gh.seen = now; g.hp = hp; g.max = max;
    }
    for (const [k, g] of this.ghosts) if (k.startsWith(owner + ':') && !seen.has(k)) { this.scene.remove(g.root); this.ghosts.delete(k); }
  }
  /** Все существа игрока owner исчезли (вышел). */
  dropGhosts(owner: string) { this.applyGhosts(owner, []); }
  private updateGhosts(dt: number) {
    const now = performance.now();
    for (const [k, g] of this.ghosts) {
      const gh = g.ghost!;
      if (now - gh.seen > 4000) { this.scene.remove(g.root); this.ghosts.delete(k); continue; }
      const ox = g.x, oz = g.z, a = Math.min(1, dt * 8);
      g.x += (gh.tx - g.x) * a; g.z += (gh.tz - g.z) * a; g.y += (gh.ty - g.y) * a;
      g.yaw = turn(g.yaw, gh.tyaw, dt * 8);
      g.flash = Math.max(0, g.flash - dt);
      this.animate(g, dt, Math.hypot(g.x - ox, g.z - oz) > 0.002);
    }
  }

  // ───────── трофеи на земле ─────────
  drop(x: number, y: number, z: number, items: Record<string, number>, bag = false) {
    const d: Drop = { x, y: this.chunks.heightAt(x, z), z, items: { ...items }, bag, age: 0 };
    this.drops.push(d); this.dropMesh(d);
  }
  private dropMesh(d: Drop) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(bagGeo(!!d.bag), this.mat); m.castShadow = true; g.add(m);
    g.position.set(d.x, d.y, d.z); this.scene.add(g); d.mesh = g;
  }
  loadDrops(list: Drop[] | undefined) { for (const d of list ?? []) { const dd = { ...d, mesh: undefined }; this.drops.push(dd); this.dropMesh(dd); } }
  saveDrops() { return this.drops.map((d) => ({ x: +d.x.toFixed(2), y: +d.y.toFixed(2), z: +d.z.toFixed(2), items: d.items, bag: d.bag, age: Math.round(d.age) })); }

  // ───────── эффекты ─────────
  /** Трассер/молния: линия from→to, цвет, «зигзаг» для молнии. */
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: number, zig = 0) {
    const segs = zig ? 6 : 1, c = new THREE.Color(color);
    let px = ax, py = ay, pz = az;
    for (let i = 1; i <= segs; i++) {
      const k = i / segs, j = i < segs ? zig : 0;
      const nx = ax + (bx - ax) * k + (this.rnd() - 0.5) * j, ny = ay + (by - ay) * k + (this.rnd() - 0.5) * j, nz = az + (bz - az) * k + (this.rnd() - 0.5) * j;
      const s = this.fxN; this.fxN = (this.fxN + 1) % this.fxLife.length;
      this.fxPos.set([px, py, pz, nx, ny, nz], s * 6); this.fxCol.set([c.r, c.g, c.b, c.r, c.g, c.b], s * 6); this.fxLife[s] = zig ? 0.18 : 0.08;
      px = nx; py = ny; pz = nz;
    }
  }
  private updateFx(dt: number) {
    let any = false;
    for (let i = 0; i < this.fxLife.length; i++) {
      if (this.fxLife[i] <= 0) continue;
      this.fxLife[i] -= dt; any = true;
      if (this.fxLife[i] <= 0) this.fxPos.fill(0, i * 6, i * 6 + 6);
      else { const k = 0.82; for (let j = 0; j < 6; j++) this.fxCol[i * 6 + j] *= k; }
    }
    if (any) { (this.fx.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.fx.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true; }
  }
  private fireT = 0;
  /** Пламя над горящими постройками. */
  private updateFire(dt: number, px: number, pz: number) {
    this.fireT += dt;
    let n = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (const b of this.factory.list) {
      if (b.fire <= 0 || Math.abs(b.cx - px) > 80 || Math.abs(b.cz - pz) > 80) continue;
      const k = Math.min(10, 3 + Math.round(b.w * b.d * 2));
      for (let i = 0; i < k && n < 300; i++) {
        const ph = (this.fireT * (1.6 + (i % 3) * 0.4) + i * 0.37) % 1;
        const ox = (hash2(b.uid, i, 1) - 0.5) * b.w * 0.9, oz = (hash2(b.uid, i, 2) - 0.5) * b.d * 0.9;
        const sz = (0.45 + hash2(b.uid, i, 3) * 0.35) * (1 - ph * 0.8);
        p.set(b.cx + ox, b.y + Math.min(b.def.height, 1.6) * 0.6 + ph * 1.6, b.cz + oz);
        q.setFromEuler(new THREE.Euler(ph * 2, ph * 3 + i, 0));
        m.compose(p, q, s.set(sz, sz, sz));
        this.fireMesh.setMatrixAt(n, m);
        this.fireMesh.setColorAt(n, col.setHex(ph < 0.3 ? 0xffe27a : ph < 0.65 ? 0xff8a2a : 0xc8401e));
        n++;
      }
      if (this.rnd() < dt * 0.8) audio.play('fire', 0.35, { x: b.cx, z: b.cz });
    }
    this.fireMesh.count = n;
    this.fireMesh.instanceMatrix.needsUpdate = true;
    if (this.fireMesh.instanceColor) this.fireMesh.instanceColor.needsUpdate = true;
  }

  // ───────── движение и ИИ ─────────
  private _nav: Nav | null = null;
  get nav() { return (this._nav ??= new Nav(this.chunks, this.factory)); }
  private blockedBy(x: number, z: number): Bld | null { return this.nav.wall(x, z); }
  private move(c: Creature, dx: number, dz: number): Bld | null {
    const nx = c.x + dx, nz = c.z + dz;
    const h = this.chunks.heightAt(nx, nz);
    if (h < WATER_LEVEL - 0.1) { c.stuck += 1; return null; }
    // тело, а не точка: проверяем центр и края (сквозь стены и машины не проходит)
    const r = Math.min(0.45, c.def.r * c.root.scale.x * 0.8);
    let b: Bld | null = null;
    for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { b = this.blockedBy(nx + ox, nz + oz); if (b) break; }
    if (b) { c.stuck += 1; return b; }
    // деревья и валуны — не насквозь; на отвесный склон не взбирается (спуститься можно)
    const len = Math.hypot(dx, dz) || 1e-6;
    if ((this.nav.solid(nx, nz, r * 0.7) && !this.nav.solid(c.x, c.z, r * 0.7)) || (h - c.y) / len > 1.7) { c.stuck += 1; return null; }
    c.x = nx; c.z = nz; c.y = h; c.stuck = 0;
    return null;
  }
  private steer(c: Creature, tx: number, tz: number, speed: number, dt: number, stop = 0.2): { arrived: boolean; wall: Bld | null } {
    const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
    if (d <= stop + 0.02) return { arrived: true, wall: null }; // допуск: иначе из-за округления шаги нулевой длины
    let ang = Math.atan2(dx, dz);
    const step = Math.min(d - stop, speed * dt);
    let wall = this.move(c, Math.sin(ang) * step, Math.cos(ang) * step);
    if (c.stuck > 0 && !wall) { // вода/обрыв — пробуем обойти
      for (const off of [0.8, -0.8, 1.6, -1.6]) { const a2 = ang + off; if (!this.move(c, Math.sin(a2) * step, Math.cos(a2) * step) && c.stuck === 0) { ang = a2; break; } }
    } else if (wall && c.kind !== 'smogling') { // задел боком угол — скользим вдоль стены (по одной оси); смоговик же ломится напролом
      const sx = Math.sin(ang) * step, sz = Math.cos(ang) * step;
      for (const [mx, mz] of Math.abs(sx) > Math.abs(sz) ? [[Math.sign(sx) * step, 0], [0, Math.sign(sz) * step]] : [[0, Math.sign(sz) * step], [Math.sign(sx) * step, 0]]) {
        if ((mx || mz) && !this.move(c, mx, mz) && c.stuck === 0) { wall = null; break; }
      }
      if (wall && c.kind === 'beetle') for (const off of [1.2, -1.2]) { const a2 = ang + off; if (!this.move(c, Math.sin(a2) * step, Math.cos(a2) * step) && c.stuck === 0) { ang = a2; wall = null; break; } } // жук протискивается
    }
    c.yaw = turn(c.yaw, ang, dt * 8);
    return { arrived: false, wall };
  }
  /** Идти к точке: напрямую, если путь свободен, иначе — по найденному пути в обход построек. */
  private go(c: Creature, tx: number, tz: number, speed: number, dt: number, stop = 0.2, target?: Bld | null): { arrived: boolean; wall: Bld | null; noPath?: boolean } {
    const r = Math.min(0.45, c.def.r * c.root.scale.x * 0.8);
    // прямая видимость цели — не каждый кадр (это сотни проверок клеток), а 5 раз в секунду
    c.clrT = (c.clrT ?? 0) - dt;
    if (c.clrT <= 0 || Math.hypot(tx - c.x, tz - c.z) <= stop) { c.clrT = 0.2 + this.rnd() * 0.1; c.clr = Math.hypot(tx - c.x, tz - c.z) <= stop || this.nav.clear(c, { x: tx, z: tz }, r, target); }
    if (c.clr) { c.path = undefined; c.noPath = false; return this.steer(c, tx, tz, speed, dt, stop); }
    c.pathT = (c.pathT ?? 0) - dt;
    const moved = c.pathTo && Math.hypot(c.pathTo.x - tx, c.pathTo.z - tz) > 2 && !c.noPath;
    if ((!c.path || c.pathT <= 0 || moved) && this.nav.canRoute()) {
      c.pathTo = { x: tx, z: tz };
      c.path = this.nav.route(c, { x: tx, z: tz }, stop, target) ?? undefined;
      c.noPath = !c.path;
      // пути нет — следующая попытка не скоро: недостижимая цель самая дорогая
      c.pathT = c.noPath ? 3 + this.rnd() * 2 : 1 + this.rnd() * 0.5;
    }
    if (!c.path) return { ...this.steer(c, tx, tz, speed, dt, stop), noPath: !!c.noPath };
    const wp = c.path[0];
    if (!wp) { c.path = undefined; return this.steer(c, tx, tz, speed, dt, stop); }
    const res = this.steer(c, wp.x, wp.z, speed, dt, 0.25);
    if (res.arrived) c.path.shift();
    return { arrived: false, wall: res.wall };
  }
  private nearestBelt(c: Creature): Bld | null {
    let best: Bld | null = null, bd = 45;
    for (const b of this.factory.list) {
      if (b.def.kind !== 'belt' || !b.items.length || b.lvl !== 0) continue;
      const d = Math.hypot(b.cx - c.x, b.cz - c.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  private nearestBuilding(c: Creature, r: number): Bld | null {
    let best: Bld | null = null, bd = r;
    for (const b of this.factory.list) {
      if (b.lvl !== 0 || b.hp <= 0 || maxHp(b.def) <= 0 || b.town || !this.blockedBy(b.cx, b.cz)) continue;
      const d = Math.hypot(b.cx - c.x, b.cz - c.z);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  private attackBuilding(c: Creature, b: Bld) {
    if (c.cd > 0) return;
    c.cd = c.def.cd; c.lunge = 1;
    this.factory.damage(b, c.def.bldDmg * Math.max(0.5, this.dm.dmg), `${c.def.name.toLowerCase()}`);
    this.host.burst(b.cx, b.y + 0.8, b.cz, 0x8a7a62, 4);
    audio.play(b.def.kind === 'wall' && b.def.id === 'wall_wood' ? 'break' : 'hit', 0.4, b);
  }

  private think(c: Creature, dt: number, p: { x: number; y: number; z: number; dead: boolean }) {
    const def = c.def, night = this.host.night();
    const dp = Math.hypot(p.x - c.x, p.z - c.z);
    const aggro = def.aggro * (night > 0.5 ? 1.45 : 1) * (this.host.pollutionAt(c.x, c.z) > 50 ? 1.3 : 1);
    c.t -= dt;
    const hostile = !p.dead && (c.kind !== 'beetle' || c.provoked) && Math.abs(p.y - c.y) < 4;
    // ── жук ──
    if (c.kind === 'beetle' && !c.provoked) {
      if (c.carry) {
        const ax = c.x - p.x, az = c.z - p.z, d = Math.hypot(ax, az) || 1;
        this.steer(c, c.x + (ax / d) * 10, c.z + (az / d) * 10, def.speed * 1.15, dt);
        c.state = 'flee';
        if (dp > 70) { this.host.toast(`Ржавый жук утащил: ${ITEMS[c.carry]?.name ?? c.carry}`, true); this.removeCreature(c); }
        return;
      }
      if (!c.target || !c.target.items.length || c.t <= 0) { c.target = this.nearestBelt(c); c.t = 1.5; }
      if (c.target) {
        c.state = 'steal';
        const r = this.go(c, c.target.cx, c.target.cz, def.speed, dt, 0.75, c.target);
        if (r.arrived && c.target.items.length) {
          const it = c.target.items.pop()!;
          c.carry = it.id; c.target = null;
          const col = ITEMS[it.id]?.icon.c ?? [200, 200, 200];
          c.carryMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), new THREE.MeshLambertMaterial({ color: new THREE.Color(col[0] / 255, col[1] / 255, col[2] / 255) }));
          c.carryMesh.position.set(0, 0.55, -0.05); c.root.add(c.carryMesh);
          audio.play('c_misc', 0.5, c, 1.6);
        }
        return;
      }
      this.wander(c, dt, c.x, c.z);
      if (dp > 110) this.removeCreature(c);
      return;
    }
    // ── хищники: замечают игрока, только если видят его (стены и машины заслоняют); потерял из виду — идёт туда, где видел ──
    const range = c.provoked ? aggro * 1.8 + 8 : aggro;
    if (hostile && dp < range) {
      c.sightT = (c.sightT ?? 0) - dt;
      if (c.sightT <= 0) { c.sightT = 0.3; if (dp < (c.provoked ? 5 : 1.6) /* вплотную — слышит и чует */ || this.nav.sight(c, p)) { c.seenT = 0; c.last = { x: p.x, z: p.z }; } }
    }
    c.seenT = (c.seenT ?? 99) + dt;
    const sees = hostile && dp < range && c.seenT < 0.5;
    if (sees || (hostile && c.last && c.seenT < 12)) {
      if (c.state !== 'chase') { c.state = 'chase'; audio.play(c.kind === 'smogling' ? 'c_monster' : 'c_roar', 0.7, c, c.kind === 'hound' ? 1.1 : 0.7); }
      const reach = def.reach + 0.35;
      if (!sees) { // ищет: идёт к месту, где последний раз видел
        const r = this.go(c, c.last!.x, c.last!.z, def.speed * 0.8, dt, 0.8);
        if (r.arrived) {
          // на месте игрока нет — если он рядом, идёт по следу (чутьё), но не дольше ~12 с без прямой видимости
          if (dp < aggro * 0.6 && c.seenT < 12) { c.last = { x: p.x, z: p.z }; c.seenT = Math.max(0.5, c.seenT - 2); }
          else c.last = undefined;
        }
        return;
      }
      if (dp > reach) {
        const r = this.go(c, p.x, p.z, def.speed, dt, reach * 0.8);
        // пути нет (игрок за стеной) — крушит преграду, если умеет
        if (r.wall && def.bldDmg > 0 && (r.noPath || c.kind === 'smogling')) this.attackBuilding(c, r.wall);
      } else {
        c.yaw = turn(c.yaw, Math.atan2(p.x - c.x, p.z - c.z), dt * 10);
        if (c.cd <= 0) { c.cd = def.cd; c.lunge = 1; this.host.hurtPlayer(def.dmg * this.dm.dmg, c.x, c.z, def.name); audio.play(c.kind === 'smogling' ? 'c_slime' : 'c_misc', 0.6, c); }
      }
      return;
    }
    c.last = undefined;
    if (c.state === 'chase') c.state = 'wander';
    // смоговик крушит постройки, если игрока рядом нет
    if (c.kind === 'smogling') {
      if (!c.target || c.target.hp <= 0 || c.t <= 0) { c.target = this.nearestBuilding(c, 28); c.t = 2; }
      if (c.target) {
        c.state = 'bash';
        const r = this.steer(c, c.target.cx, c.target.cz, def.speed * 0.8, dt, Math.max(c.target.w, c.target.d) / 2 + 0.7); // смоговик идёт напролом — он крушит
        if (r.arrived) this.attackBuilding(c, c.target);
        else if (r.wall) this.attackBuilding(c, r.wall);
        return;
      }
    }
    const home = c.lair ?? null;
    this.wander(c, dt, home ? home.x : c.x, home ? home.z : c.z);
    if (dp > 115) this.removeCreature(c);
  }
  private wander(c: Creature, dt: number, hx: number, hz: number) {
    c.state = 'wander';
    if (!c.goal || c.t <= 0) { const a = this.rnd() * 6.28, r = 3 + this.rnd() * 9; c.goal = { x: hx + Math.cos(a) * r, z: hz + Math.sin(a) * r }; c.t = 3 + this.rnd() * 4; }
    if (this.steer(c, c.goal.x, c.goal.z, c.def.speed * 0.32, dt, 0.4).arrived) c.goal = null;
  }

  private animate(c: Creature, dt: number, moving: boolean) {
    c.phase += dt * (moving ? (c.kind === 'beetle' ? 22 : c.kind === 'hound' ? 13 : 5) : 2);
    const amp = moving ? 1 : 0.15;
    c.legs.forEach((l, i) => {
      const s = Math.sin(c.phase + (i % 2 ? Math.PI : 0) + (i >= 2 ? Math.PI * (c.kind === 'hound' ? 1 : 0.5) : 0));
      if (c.kind === 'smogling') { l.rotation.x = -0.4 - c.lunge * 1.6 + s * 0.15; l.rotation.z = (i ? -1 : 1) * (0.25 + Math.sin(c.phase * 0.7) * 0.1); }
      else if (c.kind === 'hound') l.rotation.x = s * 0.7 * amp;
      else { l.rotation.y = s * 0.5 * amp; l.rotation.x = Math.abs(s) * 0.25 * amp; }
    });
    c.lunge = Math.max(0, c.lunge - dt * 4);
    const bob = c.kind === 'smogling' ? Math.sin(c.phase * 0.6) * 0.08 + 0.15 : moving ? Math.abs(Math.sin(c.phase)) * (c.kind === 'hound' ? 0.06 : 0.02) : 0;
    c.body.position.z = c.lunge * (c.kind === 'smogling' ? 0.15 : 0.35);
    c.body.rotation.x = c.kind === 'hound' ? -c.lunge * 0.25 + (c.state === 'chase' ? 0.06 : 0) : 0;
    c.root.position.set(c.x, c.y + bob, c.z);
    c.root.rotation.y = c.yaw;
    c.flash = Math.max(0, c.flash - dt);
    const mat = c.flash > 0 ? this.flashMat : this.mat;
    c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== c.carryMesh) m.material = mat; });
  }

  // ───────── турели ─────────
  private updateTurrets(dt: number, px: number, pz: number) {
    this.turretT -= dt;
    if (this.turretT <= 0) { this.turretT = 1; this.turrets = this.factory.list.filter((b) => b.def.kind === 'turret' && Math.abs(b.cx - px) < 120 && Math.abs(b.cz - pz) < 120); }
    for (const b of this.turrets) {
      const T = b.def.turret!;
      b.cd -= dt;
      if (b.hp <= 0) continue;
      if (!this.factory.enabled(b)) { b.working = false; b.status = 'Выключено сигналом'; continue; }
      const sat = b.def.power === 'steam' ? b.net?.sat ?? 0 : b.def.power === 'elec' ? (b.esat ?? b.enet?.sat ?? 0) : 1;
      const ammo = T.ammo ? b.inBuf[T.ammo] ?? 0 : 1;
      if (sat <= 0.05) { b.working = false; b.status = b.def.power === 'steam' ? 'Нет пара — подключите котёл паропроводом' : 'Нет тока — подключите к сети'; continue; }
      if (ammo <= 0) { b.working = false; b.status = `Нет патронов: ${ITEMS[T.ammo!].name.toLowerCase()} (конвейером или вручную)`; continue; }
      // ближайшая цель
      let tgt: Creature | null = null, bd = T.range;
      for (const c of this.list) { const d = Math.hypot(c.x - b.cx, c.z - b.cz); if (d < bd) { bd = d; tgt = c; } }
      if (!tgt) { b.working = false; b.status = `Ожидание целей · ${T.ammo ? `патронов ${ammo}` : 'заряжена'}`; if (b.spinH) this.factory.aim(b, b.spinA + dt * 0.3); continue; }
      const want = Math.atan2(tgt.x - b.cx, tgt.z - b.cz) - b.rot * Math.PI / 2;
      const ang = turn(b.spinA, want, dt * 7);
      if (b.spinH) this.factory.aim(b, ang);
      b.working = true; b.status = `Цель: ${tgt.def.name.toLowerCase()} · ${Math.round(bd)} м${T.ammo ? ` · патронов ${ammo}` : ''}`;
      const aligned = !b.spinH || Math.abs(angDiff(ang, want)) < 0.12;
      if (b.cd > 0 || !aligned) continue;
      b.cd = T.cd / Math.max(0.3, sat);
      const wy = b.y + 1.0, wa = ang + b.rot * Math.PI / 2;
      const mx = b.cx + Math.sin(wa) * 0.8, mz = b.cz + Math.cos(wa) * 0.8;
      if (T.chain) {
        // молния: до chain целей по цепочке
        let from = { x: b.cx, y: b.y + 2.6, z: b.cz }, hitList: Creature[] = [], cur: Creature | null = tgt;
        while (cur && hitList.length < T.chain) {
          hitList.push(cur);
          this.line(from.x, from.y, from.z, cur.x, cur.y + 0.6, cur.z, T.beam ?? 0x9fe8ff, 0.6);
          from = { x: cur.x, y: cur.y + 0.6, z: cur.z };
          let nb: Creature | null = null, nd = 7;
          for (const o of this.list) if (!hitList.includes(o)) { const d = Math.hypot(o.x - from.x, o.z - from.z); if (d < nd) { nd = d; nb = o; } }
          cur = nb;
        }
        for (const c of hitList) this.hit(c, T.dmg, false, b.cx, b.cz);
        audio.play('zap', 0.7, b);
      } else {
        b.inBuf[T.ammo!] = ammo - 1; if (b.inBuf[T.ammo!] <= 0) delete b.inBuf[T.ammo!];
        this.line(mx, wy, mz, tgt.x, tgt.y + 0.5, tgt.z, b.def.power === 'steam' ? 0xffd27a : 0xfff2b0);
        this.host.burst(mx, wy, mz, b.def.power === 'steam' ? 0xe8e2d4 : 0xffd27a, 3);
        this.hit(tgt, T.dmg, false, b.cx, b.cz);
        audio.play('shot', 0.55, b, b.def.power === 'steam' ? 0.85 : 1.15);
      }
    }
  }

  // ───────── кадр ─────────
  private lairT = 0; private lairAt = { x: 1e9, z: 1e9 };
  update(dt: number) {
    const p = this.host.player();
    this.lairT -= dt;
    if (this.lairT <= 0 || Math.hypot(p.x - this.lairAt.x, p.z - this.lairAt.z) > 30) { this.lairT = 2; this.lairAt = { x: p.x, z: p.z }; this.syncLairMeshes(p.x, p.z); }
    if (this.enabled) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { this.spawnT = 1.2; this.trySpawn(); }
    }
    for (const c of [...this.list]) {
      if (c.dead) continue;
      c.cd = Math.max(0, c.cd - dt);
      const ox = c.x, oz = c.z;
      this.think(c, dt, p);
      if (c.dead) continue;
      this.animate(c, dt, Math.hypot(c.x - ox, c.z - oz) > 0.002);
    }
    this.updateGhosts(dt);
    this.updateTurrets(dt, p.x, p.z);
    this.updateFx(dt);
    this.updateFire(dt, p.x, p.z);
    // трофеи: вращение и подбор
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.mesh) { d.mesh.rotation.y += dt * 1.2; d.mesh.position.y = d.y + 0.05 + Math.abs(Math.sin(d.age * 2.5)) * 0.12; }
      if (!p.dead && Math.hypot(p.x - d.x, p.z - d.z) < 1.6 && Math.abs(p.y - d.y) < 2.5) {
        const left = this.host.give(d.items);
        const took = Object.keys(d.items).some((k) => (left[k] ?? 0) < d.items[k]);
        if (took) audio.pickup();
        d.items = left;
        if (!Object.keys(left).length) { if (d.mesh) this.scene.remove(d.mesh); this.drops.splice(i, 1); continue; }
      }
      if (!d.bag && d.age > 900) { if (d.mesh) this.scene.remove(d.mesh); this.drops.splice(i, 1); }
    }
  }

  /** Существо под лучом (для наведения и стрельбы). */
  pick(o: THREE.Vector3, dir: THREE.Vector3, maxT: number): { c: Creature | null; lair: Lair | null; t: number } {
    let best: Creature | null = null, bl: Lair | null = null, bt = maxT;
    for (const c of [...this.list, ...this.ghosts.values()]) {
      const r = c.def.r * c.root.scale.x + 0.25, hy = c.kind === 'smogling' ? 1.0 : c.kind === 'hound' ? 0.6 : 0.25;
      this.tmpV.set(c.x - o.x, c.y + hy - o.y, c.z - o.z);
      const t = this.tmpV.dot(dir);
      if (t <= 0 || t > bt) continue;
      const d2 = this.tmpV.lengthSq() - t * t;
      if (d2 < r * r) { bt = t; best = c; }
    }
    for (const l of this.lairs.values()) {
      if (!l || l.hp <= 0 || !l.mesh) continue;
      this.tmpV.set(l.x - o.x, l.y + 0.8 - o.y, l.z - o.z);
      const t = this.tmpV.dot(dir);
      if (t <= 0 || t > bt) continue;
      if (this.tmpV.lengthSq() - t * t < 2.4 * 2.4) { bt = t; bl = l; best = null; }
    }
    return { c: best, lair: bl, t: bt };
  }
  /** Ближайшее существо к точке в радиусе r (ближний бой). */
  nearest(x: number, z: number, r: number): Creature | null {
    let best: Creature | null = null, bd = r;
    for (const c of [...this.list, ...this.ghosts.values()]) { const d = Math.hypot(c.x - x, c.z - z) - c.def.r; if (d < bd) { bd = d; best = c; } }
    return best;
  }
  info(c: Creature) { return { name: c.def.name, frac: c.hp / c.max, kind: c.kind }; }

  dispose() {
    for (const c of [...this.list, ...this.ghosts.values()]) this.scene.remove(c.root);
    this.ghosts.clear();
    for (const l of this.lairs.values()) if (l?.mesh) { this.scene.remove(l.mesh); l.mesh.geometry.dispose(); }
    for (const d of this.drops) if (d.mesh) this.scene.remove(d.mesh);
    this.scene.remove(this.fx, this.fireMesh); this.fx.geometry.dispose(); this.fireMesh.geometry.dispose();
    this.list = []; this.drops = [];
  }
}

export type { Creature };
function angDiff(a: number, b: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
function turn(a: number, b: number, k: number) { const d = angDiff(a, b); return a + Math.sign(d) * Math.min(Math.abs(d), k); }
