// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Фабрика: сетка построек, симуляция конвейеров/машин/паровых сетей, рендер через пулы инстансов.
// Симуляция детерминирована и не зависит от рендера (в будущем — на сервере).
import * as THREE from 'three';
import { itemGeo, itemModelKind, ITEM_MODEL_KINDS } from '../render/itemModels';
import { makeDetailTex } from '../render/textures';
const ITEM_CAP = 2500;          // начальный размер пула предметов одного вида
const ITEM_MAX = 40000;         // предел роста пула
import type { DynPart, PlantIO } from '../data/plant';
import { BUILDINGS, DIRS, beltFrame, machineOf, maxHp, railArm, type BDef, type Spin } from '../data/buildings';
import { ITEMS, baseOf } from '../data/items';
import { PACK_BONUS } from '../data/ext/content/pack'; // упаковка: надбавка за ящик (пакет «Контент»)
import { RECIPE, recipesFor } from '../data/recipes';
import { FLUIDS } from '../data/fluids';
import { MEGA_STAGES } from '../data/mega';
import { RESEARCH_BY_ID } from '../data/research';
import { MISSION_BY_ID, COUNTDOWN, PAD_RANGE, type Mission } from '../data/space';
import { makeCanvas } from '../render/textures';
import { mulberry32 } from '../core/util';
import { GeoBuilder } from '../render/geo';
import { sharedBldMat, BLD_U } from '../render/bldmat';
import { workProc, DRIVE, type Push } from './workvis';
import { runAssembly, rigFor, type AsmOut } from './assembly';
import { partGeo, rigGeo } from '../render/asmParts';
import { baseClass } from '../render/matclass';
import type { Deposits } from './deposits'; // пакет «Мир»: чистота и истощение залежей

export const SPACING = 0.3;     // минимальный зазор между предметами на ленте
export const OUT_CAP = 20;      // вместимость выходного буфера машины
export const FUEL_CAP = 20;
export const COAL_CAP = 80;
/** Утилизация тепла: сколько кВт даёт горячий сосед, пока работает. */
export const HOT_KW: Record<string, number> = { furnace: 12, furnace2: 18, kiln: 20, tar_kiln: 8, blast_furnace: 80, bf_coke: 40, bf_cast: 25, arc_furnace: 30, ind_furnace: 25, plasma_furnace: 45, glassworks: 20, foundry: 25, foundry2: 30, refinery: 30, cracker: 35, bessemer: 50, caster: 20, coal_plant: 50, boiler: 8, boiler2: 14, gas_turbine: 60, diesel_gen: 20, gas_engine: 35, reactor: 60, rolling_mill: 10, forge_press: 10, scpp: 80, ccgt: 40 };
/** Колошниковый и коксовый газ: литров в секунду от работающего соседа. */
export const TOP_GAS: Record<string, number> = { blast_furnace: 8, bf_coke: 5, bessemer: 3, cracker: 2, tar_kiln: 1 };
/** Приоритеты питания для диспетчерской: 1 — важно, 2 — обычно, 3 — второстепенно. */
export const PRIO: Record<number, string> = { 1: 'важно', 2: 'обычно', 3: 'второстепенно' };
export interface DispNet { supply: number; demand: number; dP: number[]; shed: number; stored: number; cap: number; gens: [string, number][]; avail: number }
export const CRATE_CAP = 800;
export const FLOOR_H = 3;       // высота этажа
export const MAX_LVL = 3;

export interface BeltItem { id: string; p: number; pp: number }
export type Shape = 'S' | 'L' | 'R';
export interface Handle { pool: Pool; index: number }
export interface Net { sat: number; supply: number; demand: number; members: Bld[] }
/** Электросеть. */
export interface ENet { sat: number; supply: number; demand: number; stored: number; cap: number; members: Bld[] }
export const BAT_CAP = 6000, BAT_RATE = 40;
export const TURRET_AMMO = 60;
/** Вместимость складов транспорта. */
export const STORE_CAP: Record<string, number> = { station: 800, depot: 1000, droneport: 200, pneumo: 50 };
export const isRail = (b: Bld | undefined) => !!b && (b.def.kind === 'rail' || b.def.kind === 'station');
/** Трубопроводная сеть: одна жидкость. */
export interface FNet { fluid: string | null; amt: number; cap: number; members: Bld[] }
/** Условие правила контроллера (v2, пакет «Производство»): k — тип: сигнал входа (по умолчанию), число на входе (датчик/счётчик) больше/меньше N, память M1/M2, такт. */
export interface Term { k?: 'in' | 'num' | 'mem' | 'clock'; in: number; on: boolean; cmp?: '<' | '>'; n?: number; m?: number; per?: number }
/** Правило контроллера: ЕСЛИ термы (И/ИЛИ) ТО действие. act не задан — выход ВКЛ/ВЫКЛ (then), как в старых программах; set/reset/toggle — ячейка памяти m. */
export interface Rule { terms: Term[]; op: 'and' | 'or'; then: boolean; act?: 'out' | 'set' | 'reset' | 'toggle'; m?: number }
export interface Bld {
  uid: number; def: BDef; x: number; z: number; rot: number; y: number; minY: number;
  w: number; d: number; cx: number; cz: number;
  recipe: string | null; inBuf: Record<string, number>; outBuf: Record<string, number>; fuelBuf: Record<string, number>;
  fuel: number; progress: number; started: boolean; working: boolean; wants: boolean; status: string;
  items: BeltItem[]; shape: Shape; rr: number; outOn: boolean;
  ore: string | null; oreN: number; net: Net | null; load: number; oc: number;
  lvl: number; rise: number; boost: number; workers: string[]; town?: string;
  mods: string[]; filter: string | null;
  enet: ENet | null; fnet: FNet | null; flAmt: number; flType: string | null; stored: number; sig: boolean; sigIn: number[]; cfg: Record<string, any>; tT: number; cnt: number; pa: boolean; pb: boolean; out: number; // этаж; высота подъёма (лестница/подъёмник)
  h: Handle[]; spinH: Handle | null; glowH: Handle | null; spinA: number; smokeT: number; glowOn: boolean;
  /** Станция с пультом: подвижные части (по def.ctl.parts), экраны пульта, потребление (ГАЭС-насос), кВт. */
  /** питание после разгрузки диспетчером (0 — отключено); нет — как у сети */ esat?: number;
  /** сводка сети для диспетчерской */ dispNet?: DispNet;
  dynH?: Handle[]; pen?: { mesh: THREE.Mesh; key: string } | null; penT?: number; scr?: { mesh: THREE.Mesh; cv: HTMLCanvasElement; tex: THREE.CanvasTexture }[]; dem?: number; scrT?: number;
  /** Состояние, переданное в шейдер (работает ли), — чтобы не писать его каждый кадр. */
  vst?: number;
  /** Таймер эффектов (пар, искры, угли). */
  fxT?: number;
  /** Дополнительные подвижные части и их «время работы». */
  animH?: Handle[]; animT?: number; animHid?: boolean;
  /** Прогресс цикла в прошлом кадре (события процесса: удар пресса и т. п.). */
  lastP?: number;
  /** Комплекс: найденные модули ядра, чего не хватает, таймер перепроверки; у модуля — его ядро. */
  plantMods?: Bld[]; plantMiss?: string | null; plantT?: number; core?: Bld | null;
  /** Энергоблок: множитель выработки от модулей-усилителей вплотную. */
  boostK?: number;
  /** Прочность (0 — сломано), пожар (секунд горения), нагрев от разгона 0..1, перезарядка турели. */
  hp: number; fire: number; heat: number; cd: number;
  /** Качество (пакет «Производство»): бонус к шансу качественного изделия от ★/★★-сырья текущего цикла. */
  qb?: number;
}

const def0name = (b: Bld) => (b.def.id === 'lift_up' ? 'Поднимает на этаж выше' : 'Опускает на этаж ниже');
/** Слоты модулей у постройки. */
export const slotsOf = (d: BDef) => d.slots ?? (d.kind === 'machine' || d.kind === 'drill' || d.kind === 'lab' ? (d.machine ? 3 : 2) : 0);
/** Суммарный эффект модулей. */
export function modFx(b: Bld) {
  let speed = 1, steam = 1, prod = 0, quality = 0, clean = 1;
  for (const m of b.mods) {
    if (m === 'mod_speed') { speed *= 1.25; steam *= 1.4; }
    else if (m === 'mod_eff') steam *= 0.7;
    else if (m === 'mod_prod') { prod += 0.1; speed *= 0.9; }
    else if (m === 'mod_quality') quality += 0.12;
    else if (m === 'mod_clean') { clean *= 0.4; speed *= 0.95; }
    else if (m === 'mod_star') { speed *= 1.3; steam *= 0.8; } // пакет «Мир»: модуль из звёздного кристалла
  }
  return { speed, steam, prod, quality, clean };
}
export const sum = (r: Record<string, number>) => { let s = 0; for (const k in r) s += r[k]; return s; };
/** Качество (пакет «Производство»): сколько в буфере предмета id вместе с его вариантами ★ (_q) и ★★ (_p). */
export const qcount = (r: Record<string, number>, id: string) => (r[id] ?? 0) + (r[id + '_q'] ?? 0) + (r[id + '_p'] ?? 0);
const add = (r: Record<string, number>, id: string, n: number) => { r[id] = (r[id] ?? 0) + n; if (r[id] <= 0) delete r[id]; };

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();
const _ax = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const _yAxis = new THREE.Vector3(0, 1, 0), _xAxis = new THREE.Vector3(1, 0, 0), _zAxis = new THREE.Vector3(0, 0, 1);

/** Пул инстансов одной геометрии. Растёт автоматически. */
export class Pool {
  mesh: THREE.InstancedMesh;
  owners: Handle[] = [];
  /** Состояние инстанса для шейдера построек (1 — работает: вибрация, свечение). */
  private st: Float32Array;
  constructor(private scene: THREE.Scene, private geo: THREE.BufferGeometry, private mat: THREE.Material, private shadow = true, cap = 16) {
    this.st = new Float32Array(cap);
    this.mesh = this.make(cap);
  }
  private make(cap: number) {
    if (this.st.length < cap) { const n = new Float32Array(cap); n.set(this.st); this.st = n; }
    this.geo.setAttribute('iState', new THREE.InstancedBufferAttribute(this.st, 1));
    const m = new THREE.InstancedMesh(this.geo, this.mat, cap);
    m.count = 0; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }
  add(mat: THREE.Matrix4): Handle {
    if (this.owners.length >= this.mesh.instanceMatrix.count) {
      const old = this.mesh, n = this.make(old.instanceMatrix.count * 2);
      (n.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      this.scene.remove(old); old.dispose();
      this.mesh = n;
    }
    const h: Handle = { pool: this, index: this.owners.length };
    this.owners.push(h);
    this.mesh.setMatrixAt(h.index, mat);
    this.mesh.count = this.owners.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.setState(h, 0);
    return h;
  }
  set(h: Handle, mat: THREE.Matrix4) { this.mesh.setMatrixAt(h.index, mat); this.mesh.instanceMatrix.needsUpdate = true; }
  setState(h: Handle, v: number) {
    if (this.st[h.index] === v) return;
    this.st[h.index] = v; (this.geo.getAttribute('iState') as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  remove(h: Handle) {
    const last = this.owners.length - 1;
    if (h.index !== last) {
      this.mesh.getMatrixAt(last, _m2);
      this.mesh.setMatrixAt(h.index, _m2);
      this.st[h.index] = this.st[last]; (this.geo.getAttribute('iState') as THREE.InstancedBufferAttribute).needsUpdate = true;
      this.owners[h.index] = this.owners[last];
      this.owners[h.index].index = h.index;
    }
    this.owners.pop();
    this.mesh.count = this.owners.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  setShadow(on: boolean) { this.shadow = on; this.mesh.castShadow = on; }
  /** Сменить материал (качество графики). */
  setMat(m: THREE.Material) { this.mat = m; this.mesh.material = m; }
  get material() { return this.mat; }
  dispose() { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); }
}

// ── геометрия ленты ──
/** Локальная траектория по ленте (поток в +z). t ∈ [0,1]. */
export function beltPath(shape: Shape, t: number): [number, number] {
  if (shape === 'S') return [0, t - 0.5];
  const sx = shape === 'L' ? -0.5 : 0.5, u = 1 - t;
  return [u * u * sx, t * t * 0.5]; // квадратичная кривая Безье: P0=(sx,0) P1=(0,0) P2=(0,0.5)
}
function beltSurface(shape: Shape): THREE.BufferGeometry {
  const N = shape === 'S' ? 1 : 8, pos: number[] = [], uv: number[] = [], W = 0.4, Y = 0.17;
  let len = 0, prev = beltPath(shape, 0);
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = beltPath(shape, t);
    len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p;
    const q = beltPath(shape, Math.min(1, t + 0.01)), q0 = beltPath(shape, Math.max(0, t - 0.01));
    const tx = q[0] - q0[0], tz = q[1] - q0[1], tl = Math.hypot(tx, tz) || 1;
    pts.push([p[0], p[1], len]);
    (pts[i] as unknown as { n: [number, number] }).n = [tz / tl, -tx / tl];
  }
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[i + 1];
    const na = (a as unknown as { n: [number, number] }).n, nb = (b as unknown as { n: [number, number] }).n;
    const a0 = [a[0] - na[0] * W, Y, a[1] - na[1] * W], a1 = [a[0] + na[0] * W, Y, a[1] + na[1] * W];
    const b0 = [b[0] - nb[0] * W, Y, b[1] - nb[1] * W], b1 = [b[0] + nb[0] * W, Y, b[1] + nb[1] * W];
    pos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
    const va = a[2] * 2, vb = b[2] * 2;
    uv.push(0, va, 0, vb, 1, vb, 0, va, 1, vb, 1, va);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
function beltTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 16);
  const r = mulberry32(3);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let v = 46 + Math.floor(r() * 3) * 5;
    if (y % 8 === 0) v = 78; else if (y % 8 === 1) v = 30;
    if (x === 0 || x === 15) v = 24;
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 4})`; ctx.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function pipeArm(): THREE.BufferGeometry {
  // отвод трубы: от центра к краю клетки по +z
  const b = new GeoBuilder();
  b.cyl(0, 0.6, 0.27, 0.13, 0.46, 0xc97b45, 8, 'z');
  b.cyl(0, 0.6, 0.47, 0.16, 0.05, 0xc9973a, 8, 'z');
  return b.build();
}

/** Материал предметов: цвет экземпляра выше 1 — раскалённый металл (светится; печь, пресс). */
function heatItemMat(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: makeDetailTex() });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 ocHeat = max(diffuseColor.rgb - 1.0, vec3(0.0)); diffuseColor.rgb = min(diffuseColor.rgb, vec3(1.0));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ocHeat * 1.6;');
  };
  m.customProgramCacheKey = () => 'oc-item-heat';
  return m;
}
/** Свечение работающих машин: огонь (оранжево-красное) мерцает языками, неон и лампы — ровно, чуть дышат. */
function flickerMat(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = BLD_U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp = position;\n#ifdef USE_INSTANCING\nvGp += instanceMatrix[3].xyz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vGp; uniform float uTime;
float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), u.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), u.x), u.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float fire = step(diffuseColor.g * 1.35, diffuseColor.r);
  float fl = gn(vec2(vGp.x * 6.0 + vGp.z * 4.0, vGp.y * 5.0 - uTime * 3.5)) * 0.6 + gn(vec2(uTime * 6.0, vGp.x * 3.0)) * 0.4;
  diffuseColor.rgb *= mix(0.97 + 0.05 * sin(uTime * 2.0 + vGp.x), 0.7 + 0.6 * fl, fire);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, 1.15, 1.4), fire * smoothstep(0.75, 1.0, fl) * 0.5); }`);
  };
  m.customProgramCacheKey = () => 'oc-glow';
  return m;
}
/** Узел трубы, стоящей на другой трубе: корпус с фланцами, без стойки. */
function pipeHub(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cyl(0, 0.0, 0, 0.13, 0.46, 0xc97b45, 8, 'y');
  g.cyl(0, 0.44, 0, 0.2, 0.32, 0xc97b45, 8, 'y');
  g.cyl(0, 0.42, 0, 0.22, 0.05, 0xc9973a, 8, 'y'); g.cyl(0, 0.75, 0, 0.22, 0.05, 0xc9973a, 8, 'y');
  g.cyl(0, 0.02, 0, 0.17, 0.05, 0xc9973a, 8, 'y');
  return g.build();
}
/** Стойка эстакады (высота 1 — масштабируется по Y): двутавр с опорной плитой и косынками. */
function pipeStrut(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 0.1, 1, 0.1, 0x555b63); g.box(0, 0, 0, 0.18, 1, 0.03, 0x555b63); g.box(0, 0, 0, 0.03, 1, 0.18, 0x6d747e);
  return g.build();
}
function fpipeArm(): THREE.BufferGeometry {
  const b = new GeoBuilder();
  b.cyl(0, 0.55, 0.27, 0.15, 0.46, 0x8a929c, 8, 'z');
  b.cyl(0, 0.55, 0.47, 0.18, 0.05, 0x555b63, 8, 'z');
  return b.build();
}

export interface FactoryEnv {
  heightAt: (x: number, z: number) => number;
  /** Пакет «Производство»: идёт дождь (ГЭС +20%); бонус к шансу качества от исследований (если есть). */
  rain?: () => boolean;
  quality?: () => number;
  oreAt: (x: number, z: number) => string | null;
  blocked: (x: number, z: number) => string | null;   // причина, почему клетка занята миром
  waterLevel: number;
  recipeOk: (id: string) => boolean;
  labSpeed: () => number;
  fuelMul: () => number;
  isNight: () => boolean;
  powerMul: () => number;
  cleanMul: () => number;
  pollute: (x: number, z: number, amount: number) => void;
  townPrice: (town: string, id: string, base: number) => number;
  /** Износ (% прочности в секунду работы) и множитель аварий — зависят от сложности. */
  wear: () => number;
  accident: () => number;
  /** Живой рынок: множители цены продажи и покупки, ветер погоды. */
  marketMul: (id: string) => number;
  /** Сложность: богатство руд (скорость буров) и скорость насыщения рынка. */
  oreMul?: () => number; satMul?: () => number;
  buyMul: (id: string) => number;
  windMul: () => number;
  /** Солнце 0..1 (день × облачность), бонус скорости машин, множитель объёмов мегапроекта. */
  sun: () => number;
  machineSpeed: () => number;
  megaMul: () => number;
  /** множитель выработки генераторов (исследования) */
  genMul?: () => number;
  /** изучено ли исследование (ключи стадий мегапроекта) */
  researched?: (id: string) => boolean;
  /** выполнена ли разовая миссия космической программы */
  spaceDone?: (id: string) => boolean;
  /** Пакет «Мир»: залежи — чистота клеток (скорость бура и нефтевышки) и истощение. Без него — как раньше. */
  deposits?: Deposits;
  /** Пакет «Мир»: множитель скорости истощения залежей под бурами. 0 — выкл (по умолчанию), 1 — хардкор; сюда же — ползунок «Своя». */
  depletion?: () => number;
}

/** Сырьё, которое можно заказать на торговом посту, и наценка. */
export const BUYABLE = ['wood', 'stone', 'coal', 'iron_ore', 'copper_ore', 'tin_ore', 'clay'];
export const BUY_MARKUP = 2.2;

export class Factory {
  readonly cells = new Map<string, Bld>();
  readonly list: Bld[] = [];
  private uid = 1;
  private pools = new Map<string, Pool>();
  private itemPools = new Map<string, { main: THREE.InstancedMesh; acc: THREE.InstancedMesh; n: number }>();
  private itemMat = heatItemMat();
  readonly beltMat: THREE.MeshLambertMaterial;
  private glowMat = flickerMat();
  /** Материалы построек по качеству: 0 — простой (как деревья), 1 — фактуры, 2 — фактуры с рельефом. */
  private bmats: THREE.Material[];
  private bq = 2;
  private get bmat(): THREE.Material { return this.bmats[this.bq]; }
  /** Текущий материал построек (для городов, транспорта). */
  get material(): THREE.Material { return this.bmat; }
  /** Качество материала построек (по настройкам графики). */
  setQuality(q: 0 | 1 | 2) {
    if (q === this.bq) return;
    const from = this.bmats[this.bq]; this.bq = q;
    for (const p of this.pools.values()) if (p.material === from) p.setMat(this.bmat);
    for (const p of this.asmPools.values()) if (!p.heat) p.m.material = this.bmat;
  }
  /** Отражения металла и стекла; k — яркость неба (день/ночь). */
  setEnv(tex: THREE.Texture | null, k = 1) {
    for (const m of this.bmats) if (m instanceof THREE.MeshStandardMaterial) { if (m.envMap !== tex) { m.envMap = tex; m.needsUpdate = true; } m.envMapIntensity = k; }
  }
  private nets: Net[] = [];
  enets: ENet[] = [];
  private elecDirty = true;
  linksDirty = true;
  readonly byUid = new Map<number, Bld>();
  time = 0;
  private wireMesh: THREE.LineSegments | null = null;
  private linkMesh: THREE.LineSegments | null = null;
  private netsDirty = true;
  shadows = true;
  onSell: (id: string, n: number, money: number, town?: string) => void = () => {};
  onSmoke: (x: number, y: number, z: number, dark: boolean) => void = () => {};
  /** Белый пар градирни (крупные клубы). */
  onVapor: (x: number, y: number, z: number) => void = () => {};
  /** Звук/искры органов управления станций. */
  onPlantFx: (kind: string, x: number, y: number, z: number) => void = () => {};
  /** Постройку поставили или снесли (трава под ней, и т. п.). */
  onLayout: (b: Bld) => void = () => {};
  /** Эффекты работающих машин: пар (паровые), искры (электрические), угли (печи), пыль (буры). */
  onFx: (kind: 'steam' | 'spark' | 'ember' | 'dust', x: number, y: number, z: number) => void = () => {};
  onScience: (id: string, n: number) => void = () => {};
  onProduce: (id: string, n: number) => void = () => {};
  /** Взрыв (котёл): точка и сила 0..1. */
  onExplode: (x: number, y: number, z: number, power: number) => void = () => {};
  /** Мегапроект перешёл на новую стадию (stage — сколько стадий завершено). */
  onMega: (b: Bld, stage: number) => void = () => {};
  /** Расплавление реактора. */
  onMeltdown: (b: Bld) => void = () => {};
  /** Сколько ещё нужно предмета id на текущей стадии мегапроекта. */
  /** Состав комплекса: модули, касающиеся ядра или уже найденных модулей (стороной, на том же этаже). */
  scanPlant(b: Bld) {
    const found: Bld[] = [], seen = new Set<Bld>([b]), q: Bld[] = [b];
    while (q.length) {
      const c = q.pop()!;
      const around = (x: number, z: number) => {
        const t = this.cells.get(Factory.key(x, z, c.lvl));
        if (!t || seen.has(t) || t.def.moduleOf !== b.def.id || t.hp <= 0) return;
        seen.add(t); found.push(t); q.push(t);
      };
      for (let i = 0; i < c.w; i++) { around(c.x + i, c.z - 1); around(c.x + i, c.z + c.d); }
      for (let j = 0; j < c.d; j++) { around(c.x - 1, c.z + j); around(c.x + c.w, c.z + j); }
    }
    for (const m of b.plantMods ?? []) if (!found.includes(m) && m.core === b) m.core = null;
    for (const m of found) m.core = b;
    b.plantMods = found;
    b.plantMiss = b.def.plant!.find((id) => !found.some((m) => m.def.id === id)) ?? null;
  }
  /** Множитель выработки котла/генератора от модулей-усилителей вплотную (перепроверка раз в секунду). */
  boost(b: Bld): number {
    if (b.boostK === undefined || (this.tn + b.uid) % 20 === 0) this.scanBoost(b);
    return b.boostK!;
  }
  scanBoost(b: Bld) {
    const ids = new Set<string>(), mods: Bld[] = [];
    let k = 1;
    const around = (x: number, z: number) => {
      const t = this.cells.get(Factory.key(x, z, b.lvl));
      if (!t || t.hp <= 0 || !t.def.boostFor?.includes(b.def.id) || ids.has(t.def.id) || mods.includes(t)) return;
      if (t.core && t.core !== b && this.list.includes(t.core) && t.core.boostK !== undefined && t.core.plantMods?.includes(t)) return; // уже усиливает соседа
      ids.add(t.def.id); mods.push(t); k *= t.def.boost ?? 1;
    };
    for (let i = 0; i < b.w; i++) { around(b.x + i, b.z - 1); around(b.x + i, b.z + b.d); }
    for (let j = 0; j < b.d; j++) { around(b.x - 1, b.z + j); around(b.x + b.w, b.z + j); }
    for (const m of b.plantMods ?? []) if (!mods.includes(m) && m.core === b) m.core = null;
    for (const m of mods) m.core = b;
    b.plantMods = mods; b.boostK = k;
  }
  private tn = 0;
  /** Модули работают (крутятся, дымят) вместе с ядром. */
  private syncPlant(b: Bld, on: boolean) {
    for (const m of b.plantMods ?? []) { m.working = on; m.status = on ? `Работает в составе: ${b.def.name}` : b.plantMiss ? `Комплекс не собран: нет «${BUILDINGS[b.plantMiss].name}»` : `Ждёт: ${b.status}`; }
  }
  megaNeed(b: Bld, id: string): number {
    const st = MEGA_STAGES[b.cfg.stage ?? 0];
    if (!st || !st.need[id]) return 0;
    return Math.max(0, Math.ceil(st.need[id] * this.env.megaMul()) - (b.inBuf[id] ?? 0));
  }
  /** Текущая стадия ускорителя открыта ключевым исследованием вкладки «Финал». */
  megaOpen(b: Bld): boolean { const st = MEGA_STAGES[b.cfg.stage ?? 0]; return !st || !st.key || !this.env.researched || this.env.researched(st.key); }
  /** Постройка сломалась (прочность 0). */
  onBreak: (b: Bld, why: string) => void = () => {};
  /** Дым/огонь над повреждённой или горящей постройкой (эффекты рисует игра). */
  onDamaged: (b: Bld) => void = () => {};
  /** Детерминированный ГПСЧ симуляции (состояние сохраняется — для будущего мультиплеера). */
  rngState = 0x9e3779b9;
  rnd(): number {
    let t = (this.rngState = (this.rngState + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Насыщение рынка: сколько недавно продано (затухает ~3 мин). */
  sat: Record<string, number> = {};
  /** Упаковка (ItemDef.pack): что на самом деле продаётся и сколько штук. Насыщение рынка — по основе. */
  saleUnit(id: string): [string, number] { return ITEMS[id]?.pack ?? [id, 1]; }
  priceOf(id: string): number {
    const pk = ITEMS[id]?.pack;
    if (pk) return Math.round(this.priceOf(pk[0]) * pk[1] * PACK_BONUS);
    const base = ITEMS[id]?.price ?? 0;
    if (base <= 0) return 0;
    return Math.max(1, Math.round(base * this.priceMul * this.env.marketMul(id) / (1 + (this.sat[id] ?? 0) / 250)));
  }
  buyPrice(id: string) { return Math.ceil((ITEMS[id]?.price ?? 0) * BUY_MARKUP * this.env.buyMul(id)); }
  priceMul = 0.8; // местная цена сбыта

  constructor(private scene: THREE.Scene, propMat: THREE.Material, readonly env: FactoryEnv) {
    this.bmats = [propMat, sharedBldMat(1), sharedBldMat(2)];
    this.beltMat = new THREE.MeshLambertMaterial({ map: beltTexture() });
    for (const k of ITEM_MODEL_KINDS) {
      const geo = itemGeo(k);
      this.itemPools.set(k, { main: this.itemMesh(geo.main, ITEM_CAP), acc: this.itemMesh(geo.acc, ITEM_CAP), n: 0 });
    }
  }
  private itemMesh(g: THREE.BufferGeometry, cap: number) {
    const m = new THREE.InstancedMesh(g, this.itemMat, cap); m.count = 0; m.frustumCulled = false; m.castShadow = this.shadows; m.setColorAt(0, _c.set(0xffffff)); this.scene.add(m); return m;
  }
  /** Пул предметов заполнен: вдвое больше места (раньше лишние предметы просто не рисовались, и при повороте камеры
   *  пропадали то одни, то другие — какие именно, зависело от того, какие конвейеры ближе к камере). */
  private growItems(p: { main: THREE.InstancedMesh; acc: THREE.InstancedMesh; n: number }): boolean {
    const cap = p.main.instanceMatrix.count;
    if (cap >= ITEM_MAX) return false;
    const grow = (old: THREE.InstancedMesh) => {
      const m = this.itemMesh(old.geometry, Math.min(ITEM_MAX, cap * 2));
      (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      (m.instanceColor!.array as Float32Array).set(old.instanceColor!.array as Float32Array);
      this.scene.remove(old); old.dispose();
      return m;
    };
    p.main = grow(p.main); p.acc = grow(p.acc);
    return true;
  }

  static key(x: number, z: number, l = 0) { return x + ',' + z + ',' + l; }
  at(x: number, z: number, l = 0): Bld | undefined { return this.cells.get(Factory.key(Math.floor(x), Math.floor(z), l)); }
  /** Перекрытия: клетка+этаж → плита. */
  readonly decks = new Map<string, Bld>();
  deckAt(x: number, z: number, l: number): Bld | undefined { return this.decks.get(Factory.key(Math.floor(x), Math.floor(z), l)); }
  /** Пол под точкой не выше maxY: перекрытия и лестницы (для игрока). */
  floorAt(x: number, z: number, maxY: number): number {
    let best = -1e9;
    for (let l = 0; l <= MAX_LVL; l++) {
      const dk = l > 0 ? this.deckAt(x, z, l) : undefined;
      if (dk && dk.y <= maxY && dk.y > best) best = dk.y;
      const st = this.at(x, z, l);
      if (st?.def.kind === 'stairs') {
        const th = st.rot * Math.PI / 2, lz = (x - st.cx) * Math.sin(th) + (z - st.cz) * Math.cos(th);
        const y = st.y + Math.max(0, Math.min(1, (lz + st.def.size[1] / 2) / st.def.size[1])) * st.rise;
        if (y <= maxY && y > best) best = y;
      }
    }
    return best;
  }

  // ───────── геометрия размещения ─────────
  dims(def: BDef, rot: number): [number, number] { return rot % 2 ? [def.size[1], def.size[0]] : [def.size[0], def.size[1]]; }
  /** Клетки локального (i,j) → мировые. */
  localCell(b: { def: BDef; cx: number; cz: number; rot: number }, i: number, j: number): [number, number] {
    const [w, d] = b.def.size, th = b.rot * Math.PI / 2;
    const lx = i + 0.5 - w / 2, lz = j + 0.5 - d / 2;
    return [Math.floor(b.cx + lx * Math.cos(th) + lz * Math.sin(th)), Math.floor(b.cz - lx * Math.sin(th) + lz * Math.cos(th))];
  }
  /** Можно ли ходить в клетке (x, z) внутри постройки (цеха с проходами). */
  walkable(b: Bld, x: number, z: number): boolean { return this.walkH(b, x, z) !== null; }
  /** Высота пола внутри цеха в клетке (м над полом цеха) или null — клетка сплошная. */
  walkH(b: Bld, x: number, z: number): number | null {
    const w = b.def.walk; if (!w) return null;
    const th = b.rot * Math.PI / 2, wx = x + 0.5 - b.cx, wz = z + 0.5 - b.cz;
    const lx = wx * Math.cos(th) - wz * Math.sin(th), lz = wx * Math.sin(th) + wz * Math.cos(th);
    const i = Math.floor(lx + b.def.size[0] / 2), j = Math.floor(lz + b.def.size[1] / 2);
    const ch = w[j]?.[i];
    if (ch === '.') return 0;
    const h = ch !== undefined ? b.def.walkY?.[ch] : undefined;
    return h === undefined ? null : h;
  }
  /** Локальная точка постройки → мировые координаты. */
  localPoint(b: Bld, at: [number, number, number]): [number, number, number] {
    const th = b.rot * Math.PI / 2, c = Math.cos(th), s = Math.sin(th);
    return [b.cx + at[0] * c + at[2] * s, b.y + at[1], b.cz - at[0] * s + at[2] * c];
  }
  /** Ближайший орган управления станции к точке (в пределах r): постройка и id. */
  /** Орган управления в досягаемости. С лучом взгляда (ro, rd) — тот, на который смотрят (из нескольких рядом), иначе ближайший. */
  controlNear(x: number, y: number, z: number, r = 1.25, ro?: { x: number; y: number; z: number }, rd?: { x: number; y: number; z: number }): { b: Bld; id: string; d: number } | null {
    let best: { b: Bld; id: string; d: number } | null = null, aim: { b: Bld; id: string; d: number } | null = null, aimS = 0.3;
    for (const b of this.ctlList) {
      if (Math.abs(b.cx - x) > 40 || Math.abs(b.cz - z) > 40) continue;
      for (const c of b.def.ctl!.controls) {
        const [wx, wy, wz] = this.localPoint(b, c.at);
        const d = Math.hypot(wx - x, (wy - y) * 0.8, wz - z);
        if (d >= r) continue;
        if (!best || d < best.d) best = { b, id: c.id, d };
        if (ro && rd) {
          // расстояние от точки органа до луча взгляда (только впереди)
          const vx = wx - ro.x, vy = wy - ro.y, vz = wz - ro.z, t = vx * rd.x + vy * rd.y + vz * rd.z;
          if (t > 0) { const px = vx - rd.x * t, py = vy - rd.y * t, pz = vz - rd.z * t, s = Math.hypot(px, py, pz); if (s < aimS) { aimS = s; aim = { b, id: c.id, d }; } }
        }
      }
    }
    return aim ?? best;
  }
  /** Постройки со своим пультом (их мало — перебираем список, а не все клетки). */
  get ctlList(): Bld[] { if (this.ctlDirty) { this.ctlDirty = false; this.ctlCache = this.list.filter((b) => b.def.ctl); } return this.ctlCache; }
  private ctlCache: Bld[] = []; ctlDirty = true;
  /** Наружная стена цеха (край плана или сплошной ряд) — сквозь неё камера не проходит. */
  wallCell(b: Bld, x: number, z: number): boolean {
    const w = b.def.walk; if (!w) return true;
    const th = b.rot * Math.PI / 2, wx = x + 0.5 - b.cx, wz = z + 0.5 - b.cz;
    const i = Math.floor(wx * Math.cos(th) - wz * Math.sin(th) + b.def.size[0] / 2), j = Math.floor(wx * Math.sin(th) + wz * Math.cos(th) + b.def.size[1] / 2);
    const row = w[j] ?? '';
    if (row[i] !== undefined && row[i] !== '.' && b.def.walkY?.[row[i]] !== undefined) return false;
    return row[i] !== '.' && (i <= 0 || j <= 0 || i >= b.def.size[0] - 1 || j >= b.def.size[1] - 1 || !row.includes('.'));
  }
  portCell(b: Bld): [number, number] { return this.localCell(b, b.def.outI ?? 0, b.def.size[1]); }

  check(def: BDef, x: number, z: number, rot: number, lvl = 0): { ok: boolean; reason: string; y: number; minY: number; ore: string | null; oreN: number } {
    const [w, d] = this.dims(def, rot);
    let maxY = -1e9, minY = 1e9, reason = '';
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
      const h = this.env.heightAt(x + i, z + j);
      maxY = Math.max(maxY, h); minY = Math.min(minY, h);
    }
    if (def.kind === 'vehicle') {
      if (def.vehicle === 'train') { const r = this.cells.get(Factory.key(x, z, 0)); return { ok: isRail(r), reason: isRail(r) ? '' : 'Паровоз ставится на рельсы', y: r?.y ?? maxY, minY, ore: null, oreN: 0 }; }
      let why = '';
      for (let j = 0; j < d && !why; j++) for (let i = 0; i < w && !why; i++) { const o = this.cells.get(Factory.key(x + i, z + j, 0)); if (o && !(o.def.driveIn && this.walkable(o, x + i, z + j))) why = o.def.driveIn ? 'На островок нельзя — ставьте на полосу' : 'Место занято'; else if (this.env.heightAt(x + i + 0.5, z + j + 0.5) < this.env.waterLevel) why = 'В воде'; }
      return { ok: !why, reason: why, y: maxY, minY, ore: null, oreN: 0 };
    }
    if (def.kind === 'floor') {
      if (lvl < 1) return { ok: false, reason: 'Перекрытие ставится на этаж 1 и выше', y: maxY, minY, ore: null, oreN: 0 };
      if (this.deckAt(x, z, lvl)) reason = 'Здесь уже есть перекрытие';
      let y = Math.round((maxY + FLOOR_H * lvl) * 2) / 2;
      const below = this.deckAt(x, z, lvl - 1);
      if (below) y = below.y + FLOOR_H;
      else for (const [dx, dz] of DIRS) { const n = this.deckAt(x + dx, z + dz, lvl); if (n) { y = n.y; break; } }
      if (y - maxY < 2.2) reason ||= 'Слишком низко над землёй';
      if (minY < this.env.waterLevel - 6) reason ||= 'Слишком глубоко';
      return { ok: !reason, reason, y, minY, ore: null, oreN: 0 };
    }
    if (lvl > 0 && def.kind === 'pipe' && !this.deckAt(x, z, lvl)) {
      // паропровод без перекрытия: на другой трубе, на крыше машины или эстакадой от соседней трубы
      const p = this.pipePerch(x, z, lvl);
      if (lvl > MAX_LVL) reason = 'Выше ставить нельзя';
      if (this.cells.has(Factory.key(x, z, lvl))) reason ||= 'Место занято';
      if (!p) reason ||= 'Паропровод ставится на землю, на другую трубу, на машину или продолжением соседней трубы';
      return { ok: !reason, reason, y: p?.y ?? maxY, minY: p?.y ?? maxY, ore: null, oreN: 0 };
    }
    if (lvl > 0) {
      let y = -1e9;
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
        const dk = this.deckAt(x + i, z + j, lvl);
        if (!dk) reason ||= 'Нужно перекрытие под всей постройкой';
        else y = Math.max(y, dk.y);
        if (this.cells.has(Factory.key(x + i, z + j, lvl))) reason ||= 'Место занято постройкой';
        if ((def.kind === 'lift' || def.kind === 'stairs') && this.cells.has(Factory.key(x + i, z + j, lvl + 1))) reason ||= 'Выше занято';
      }
      if (def.kind === 'drill') reason ||= 'Бур ставится только на землю';
      return { ok: !reason, reason, y: y + 0.01, minY: y, ore: null, oreN: 0 };
    }
    const ores = new Map<string, number>();
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const cx = x + i, cz = z + j;
      if (this.cells.has(Factory.key(cx, cz, 0))) reason ||= 'Место занято постройкой';
      if ((def.kind === 'lift') && this.cells.has(Factory.key(cx, cz, 1))) reason ||= 'Выше занято';
      const bl = this.env.blocked(cx, cz);
      if (bl) reason ||= bl;
      if (def.kind === 'drill' || def.pump?.[0] === 'crude' || (def.pump?.[0] === 'gas' && !def.recover)) { const o = this.env.oreAt(cx, cz); if (o && (o === 'oil') === (def.kind !== 'drill')) ores.set(o, (ores.get(o) ?? 0) + 1); }
    }
    if (def.needWater && this.wetAround(x, z, w, d, 3) < 3) reason ||= 'Станцию ставят на берегу реки или озера: вода нужна в 3 клетках от края (нижний бассейн)';
    if (def.hydro) {
      // ГЭС (пакет «Производство») стоит прямо в реке: можно в воду, но хотя бы край — на берегу, и вода рядом
      if (maxY < this.env.waterLevel + 0.2) reason ||= 'Хотя бы край ГЭС должен стоять на берегу';
      if (minY < this.env.waterLevel - 4) reason ||= 'Слишком глубоко';
      if (maxY - minY > 5) reason ||= 'Слишком крутой склон';
      if (this.wetAround(x, z, w, d) < 3) reason ||= 'ГЭС ставят вплотную к реке или озеру: нужно хотя бы 3 клетки воды под ней и вокруг';
    } else {
      if (minY < this.env.waterLevel - 0.05) reason ||= 'Нельзя строить в воде';
      if (maxY - minY > 3.2) reason ||= 'Слишком крутой склон';
    }
    let ore: string | null = null, oreN = 0;
    for (const [o, n] of ores) if (n > oreN) { ore = o; oreN = n; }
    if (def.kind === 'drill' && !ore) reason ||= 'Бур нужно ставить на залежь руды (нефть — нефтевышкой)';
    // пакет «Мир»: залежь под буром вычерпана до дна (хардкор)
    if (def.kind === 'drill' && ore && this.env.deposits && this.env.deposits.power({ x, z, w, d, ore }) <= 0) reason ||= 'Залежь здесь истощена — ищите свежую';
    if ((def.pump?.[0] === 'crude' || (def.pump?.[0] === 'gas' && !def.recover)) && !ore) reason ||= def.pump[0] === 'gas' ? 'Газовую скважину ставят на нефтяную залежь — там же и попутный газ' : 'Нефтевышку ставят на нефтяную залежь (тёмные пятна в пустыне)';
    if (def.pump?.[0] === 'water') {
      let wet = false;
      for (let j = -1; j <= d && !wet; j++) for (let i = -1; i <= w && !wet; i++) if ((i < 0 || j < 0 || i >= w || j >= d) && this.env.heightAt(x + i + 0.5, z + j + 0.5) < this.env.waterLevel - 0.2) wet = true;
      if (!wet) reason ||= 'Насос нужно ставить вплотную к воде';
    }
    return { ok: !reason, reason, y: maxY + 0.02, minY, ore, oreN };
  }

  /** Высота подъёма лестницы/подъёмника: до перекрытия этажом выше (у выхода) или FLOOR_H. */
  private riseFor(b: Bld): number {
    const [px, pz] = this.portCell(b);
    const up = this.deckAt(px, pz, b.lvl + 1) ?? this.deckAt(b.x, b.z, b.lvl + 1);
    return up ? Math.max(1, up.y - b.y) : FLOOR_H;
  }
  /** Ключи клеток, которые занимает постройка. */
  private keys(b: Bld): string[] {
    const k: string[] = [];
    for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
      k.push(Factory.key(b.x + i, b.z + j, b.lvl));
      if (b.def.kind === 'lift') k.push(Factory.key(b.x + i, b.z + j, b.lvl + 1));
    }
    return k;
  }

  place(def: BDef, x: number, z: number, rot: number, saved?: Partial<Bld>, lvl = 0): Bld | null {
    const c = this.check(def, x, z, rot, lvl);
    if (!c.ok && !saved) return null;
    const [w, d] = this.dims(def, rot);
    const b: Bld = {
      uid: this.uid++, def, x, z, rot, y: c.y, minY: c.minY, w, d, cx: x + w / 2, cz: z + d / 2,
      recipe: null, inBuf: {}, outBuf: {}, fuelBuf: {}, fuel: 0, progress: 0, started: false, working: false, wants: false, status: '',
      items: [], shape: 'S', rr: 0, outOn: false, ore: c.ore, oreN: c.oreN, net: null, load: 0, oc: 1, lvl, rise: 0, boost: 1, workers: [], mods: [], filter: null, enet: null, fnet: null, flAmt: 0, flType: null, stored: 0, sig: false, sigIn: [], cfg: {}, tT: 0, cnt: 0, pa: false, pb: false, out: 0,
      h: [], spinH: null, glowH: null, spinA: 0, smokeT: Math.random(), glowOn: false,
      hp: maxHp(def), fire: 0, heat: 0, cd: 0,
      ...saved,
    };
    b.lvl = lvl;
    if (def.kind === 'stairs' || def.kind === 'lift') b.rise = this.riseFor(b);
    for (const k of this.keys(b)) (def.kind === 'floor' ? this.decks : this.cells).set(k, b);
    this.list.push(b);
    if (def.ctl) this.ctlDirty = true;
    this.byUid.set(b.uid, b);
    if (this.isElec(b)) this.elecDirty = true;
    if (def.kind === 'fpipe' || def.kind === 'tank') this.fluidDirty = true;
    this.visual(b);
    this.refreshAround(b);
    this.netsDirty = true;
    if (lvl === 0) this.onLayout(b);
    return b;
  }

  remove(b: Bld): Record<string, number> {
    for (const k of this.keys(b)) (b.def.kind === 'floor' ? this.decks : this.cells).delete(k);
    this.byUid.delete(b.uid);
    if (this.isElec(b)) this.elecDirty = true;
    if (b.def.kind === 'fpipe' || b.def.kind === 'tank') { this.saveFluid(); this.fluidDirty = true; }
    for (const o of this.list) if (o.sigIn.includes(b.uid)) { o.sigIn = o.sigIn.filter((u) => u !== b.uid); this.linksDirty = true; }
    if (b.sigIn.length) this.linksDirty = true;
    const idx = this.list.indexOf(b);
    if (idx >= 0) { this.list[idx] = this.list[this.list.length - 1]; this.list.pop(); }
    if (b.def.ctl) this.ctlDirty = true;
    this.unvisual(b);
    this.refreshAround(b);
    this.netsDirty = true;
    if (b.lvl === 0) this.onLayout(b);
    const out: Record<string, number> = {};
    for (const r of [b.inBuf, b.outBuf, b.fuelBuf]) for (const k in r) add(out, k, r[k]);
    for (const it of b.items) add(out, it.id, 1);
    for (const m of b.mods) add(out, m, 1);
    if (b.started && b.recipe) for (const [id, n] of RECIPE[b.recipe].inputs) add(out, id, n);
    return out;
  }

  /** Пересчитать вид соседей (форма лент, отводы труб). */
  private refreshAround(b: Bld) {
    const seen = new Set<Bld>();
    for (let j = -1; j <= b.d; j++) for (let i = -1; i <= b.w; i++) {
      const n = this.cells.get(Factory.key(b.x + i, b.z + j, b.lvl));
      if (n && !seen.has(n) && (n.def.kind === 'belt' || n.def.kind === 'pipe' || n.def.kind === 'fpipe' || isRail(n))) { seen.add(n); this.revisual(n); }
    }
    // трубы над постройкой (на её крыше) и под ней — перерисовать стойки и стыки
    for (const dl of [-1, 1]) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) { const n = this.cells.get(Factory.key(b.x + i, b.z + j, b.lvl + dl)); if (n && n.def.kind === 'pipe' && !seen.has(n)) { seen.add(n); this.unvisual(n); this.visual(n); } }
    if (this.cells.get(Factory.key(b.x, b.z, b.lvl)) === b && (b.def.kind === 'belt' || b.def.kind === 'pipe' || b.def.kind === 'fpipe' || isRail(b))) this.revisual(b);
  }
  private revisual(b: Bld) {
    if (b.def.kind === 'belt') { const s = this.beltShape(b); if (s === b.shape && b.h.length) return; b.shape = s; }
    this.unvisual(b); this.visual(b);
  }
  beltShape(b: Bld): Shape {
    const r = b.rot, [fx, fz] = DIRS[r];
    const behind = this.cells.get(Factory.key(b.x - fx, b.z - fz, b.lvl));
    if (behind && behind.def.kind === 'belt' && behind.rot === r) return 'S';
    if (behind && behind.def.kind !== 'belt') return 'S';
    const [rx, rz] = DIRS[(r + 1) % 4], [lx, lz] = DIRS[(r + 3) % 4];
    const R = this.cells.get(Factory.key(b.x + rx, b.z + rz, b.lvl)), L = this.cells.get(Factory.key(b.x + lx, b.z + lz, b.lvl));
    const fromR = !!R && R.def.kind === 'belt' && R.rot === (r + 3) % 4;
    const fromL = !!L && L.def.kind === 'belt' && L.rot === (r + 1) % 4;
    return fromR && !fromL ? 'R' : fromL && !fromR ? 'L' : 'S';
  }

  private pool(key: string, make: () => THREE.BufferGeometry, mat: THREE.Material, shadow = true): Pool {
    let p = this.pools.get(key);
    if (!p) { p = new Pool(this.scene, make(), mat, shadow && this.shadows); this.pools.set(key, p); }
    return p;
  }
  private baseMatrix(b: Bld, y = b.y): THREE.Matrix4 {
    return _m.compose(_p.set(b.cx, y, b.cz), _q.setFromAxisAngle(_yAxis, b.rot * Math.PI / 2), _s.set(1, 1, 1));
  }
  private visual(b: Bld) {
    const def = b.def;
    const isBelt = def.kind === 'belt', yOff = isBelt || def.kind === 'splitter' || def.kind === 'sorter' ? 0.3 : 0;
    // фундамент под постройкой, если земля неровная
    if (def.kind === 'floor') {
      b.h.push(this.pool(def.id, def.model, this.bmat).add(this.baseMatrix(b)));
      if (b.x % 2 === 0 && b.z % 2 === 0 && !def.roof) {
        const p = this.pool('pillar', () => { const g = new GeoBuilder(); g.box(0, 0, 0, 1, 1, 1, 0x6d747e); g.box(0, 0, 0, 1.6, 0.04, 1.6, 0x555b63); return g.build(); }, this.bmat);
        const bottom = b.minY - 0.3, top = b.y - 0.2;
        b.h.push(p.add(_m.compose(_p.set(b.x + 0.5, bottom, b.z + 0.5), _q.identity(), _s.set(0.22, top - bottom, 0.22))));
      }
      return;
    }
    if (def.kind === 'stairs' || def.kind === 'lift') {
      b.rise = b.rise || this.riseFor(b);
      b.h.push(this.pool(def.id, def.model, this.bmat).add(this.baseMatrix(b).scale(_s.set(1, b.rise / FLOOR_H, 1))));
      if (b.lvl > 0) return;
    }
    if (def.kind === 'pipe' && this.cells.get(Factory.key(b.x, b.z, b.lvl + 1))?.def.kind === 'pipe') {
      const up = this.cells.get(Factory.key(b.x, b.z, b.lvl + 1))!;
      const p = this.pool('pipe:up', () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.13, 1, 0xc97b45, 8, 'y'); return g.build(); }, this.bmat);
      b.h.push(p.add(_m.compose(_p.set(b.cx, b.y + 0.75, b.cz), _q.identity(), _s.set(1, Math.max(0.1, up.y - b.y), 1))));
    }
    const gap = b.y - b.minY;
    if (b.lvl === 0 && (gap > 0.06 || yOff)) {
      const p = this.pool('plinth', () => { const g = new GeoBuilder(); g.box(0, 0, 0, 1, 1, 1, 0x8d8a86); g.box(0, 0.98, 0, 1.02, 0.04, 1.02, 0x6f6c69); return g.build(); }, this.bmat);
      const top = isBelt || def.kind === 'splitter' || def.kind === 'sorter' ? b.y - 0.1 : b.y, bottom = b.minY - 0.3;
      const sw = isBelt ? 0.3 : b.w - 0.06, sd = isBelt ? 0.3 : b.d - 0.06;
      if (top - bottom > 0.05) b.h.push(p.add(_m.compose(_p.set(b.cx, bottom, b.cz), _q.identity(), _s.set(sw, top - bottom, sd))));
    }
    if (isBelt) {
      const s = b.shape;
      // тиры ленты (пакет «Производство»): своя окраска рамы — def.tintK
      const tk = def.tintK;
      b.h.push(this.pool('belt:' + s + (tk ? ':' + def.id : ''), () => { const g = beltFrame(s); if (tk) { const c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.min(1, c.getX(i) * tk[0]), Math.min(1, c.getY(i) * tk[1]), Math.min(1, c.getZ(i) * tk[2])); } return g; }, this.bmat).add(this.baseMatrix(b, b.y + 0.3)));
      b.h.push(this.pool('beltsurf:' + s, () => beltSurface(s), this.beltMat, false).add(this.baseMatrix(b, b.y + 0.3)));
      return;
    }
    let model: [string, () => THREE.BufferGeometry] = [def.id, def.model];
    if (def.kind === 'pipe' && this.perched(b)) {
      // труба на трубе — без своей стойки (её держит нижняя); на машине — стоит на крыше; эстакада — на стойке до земли
      const sup = this.cells.get(Factory.key(b.x, b.z, b.lvl - 1));
      const onPipe = sup?.def.kind === 'pipe', base = sup && Factory.canHoldPipe(sup) ? Factory.topOf(sup) : this.env.heightAt(b.cx, b.cz) - 0.2;
      if (onPipe) model = ['pipe:hub', pipeHub];
      else if (b.y - base > 0.05) {
        const p = this.pool('pipe:strut', pipeStrut, this.bmat);
        b.h.push(p.add(_m.compose(_p.set(b.cx, base, b.cz), _q.identity(), _s.set(1, b.y - base, 1))));
      }
    }
    if (def.kind !== 'stairs' && def.kind !== 'lift') b.h.push(this.pool(model[0], model[1], this.bmat).add(this.baseMatrix(b, b.y + yOff)));
    if (def.glow) { b.glowH = this.pool(def.id + ':glow', def.glow, this.glowMat, false).add(this.glowMatrix(b, false)); b.glowOn = false; }
    if (def.spin) { b.spinH = this.pool(def.id + ':spin', def.spin.geo, this.bmat).add(this.spinMatrix(b)); }
    if (def.anims) b.animH = def.anims.map((a, i) => this.pool(def.id + ':a' + i, a.geo, this.bmat).add(this.partMatrix(b, a, 0, 0)));
    if (def.ctl) b.dynH = def.ctl.parts.map((pt, i) => this.pool(def.id + ':d' + i, pt.geo, pt.glow ? this.glowMat : this.bmat, !pt.glow).add(this.dynMatrix(b, pt, this.workT)));
    if (def.kind === 'rail' || def.kind === 'station') {
      const arm = this.pool('rail:arm', railArm, this.bmat);
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = DIRS[k];
        if (isRail(this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl)))) b.h.push(arm.add(_m.compose(_p.set(b.cx, b.y, b.cz), _q.setFromAxisAngle(_yAxis, k * Math.PI / 2), _s.set(1, 1, 1))));
      }
    }
    if (def.kind === 'pipe' || def.kind === 'fpipe') {
      const fl = def.kind === 'fpipe';
      const arm = fl ? this.pool('fpipe:arm', fpipeArm, this.bmat) : this.pool('pipe:arm', pipeArm, this.bmat);
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = DIRS[k];
        const n = this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl));
        if (!this.pipeLink(fl, b.x, b.z, b.lvl, n)) continue;
        b.h.push(arm.add(_m.compose(_p.set(b.cx, b.y + (fl ? -0.05 : 0), b.cz), _q.setFromAxisAngle(_yAxis, k * Math.PI / 2), _s.set(1, 1, 1))));
        // сосед-труба выше (эстакада подходит к трубе на крыше машины): вертикальный стык на границе клеток
        if (!fl && n && n.def.kind === 'pipe' && n.y > b.y + 0.05) {
          const rp = this.pool('pipe:rise', () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.13, 1, 0xc97b45, 8, 'y'); g.cyl(0, 0, 0, 0.17, 0.05, 0xc9973a, 8, 'y'); g.cyl(0, 0.95, 0, 0.17, 0.05, 0xc9973a, 8, 'y'); return g.build(); }, this.bmat);
          b.h.push(rp.add(_m.compose(_p.set(b.cx + dx * 0.5, b.y + 0.47, b.cz + dz * 0.5), _q.identity(), _s.set(1, n.y - b.y + 0.26, 1))));
        }
      }
    }
  }
  private unvisual(b: Bld) {
    b.vst = undefined;
    for (const h of b.h) h.pool.remove(h);
    b.h = [];
    if (b.glowH) { b.glowH.pool.remove(b.glowH); b.glowH = null; }
    if (b.spinH) { b.spinH.pool.remove(b.spinH); b.spinH = null; }
    if (b.animH) { for (const h of b.animH) h.pool.remove(h); b.animH = undefined; }
    if (b.dynH) { for (const h of b.dynH) h.pool.remove(h); b.dynH = undefined; }
    this.dropScreens(b);
    if (b.pen) { this.scene.remove(b.pen.mesh); b.pen.mesh.geometry.dispose(); b.pen = null; }
  }
  /** Напорный водовод ГАЭС: от станции по склону к верхнему бассейну, на сёдлах, с фланцами. Пересобирается, если бассейн сменился. */
  private penstock(b: Bld) {
    const lk = b.def.ctl!.link!, r = this.reservoirFor(b), key = r ? `${r.b.uid}:${r.b.x},${r.b.z}` : '';
    if ((b.pen?.key ?? '') === key) return;
    if (b.pen) { this.scene.remove(b.pen.mesh); b.pen.mesh.geometry.dispose(); b.pen = null; }
    if (!r) return;
    const A = this.localPoint(b, lk.at), B = this.localPoint(r.b, lk.resAt);
    const L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(2, Math.ceil(L / 1.2));
    const pts: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = A[0] + (B[0] - A[0]) * t, z = A[2] + (B[2] - A[2]) * t;
      // по склону на 0.9 м над землёй; концы — точно в штуцерах станции и бассейна
      const y = i === 0 ? A[1] : i === n ? B[1] : Math.max(this.env.heightAt(x, z) + 0.9, Math.min(A[1], B[1]));
      pts.push([x, y, z]);
    }
    for (let k = 0; k < 2; k++) for (let i = 1; i < n; i++) pts[i][1] = Math.max(this.env.heightAt(pts[i][0], pts[i][2]) + 0.75, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4);
    const g = new GeoBuilder(), R = 0.62, col = 0x4c6a8c;
    for (let i = 0; i < n; i++) {
      g.tube(pts[i], pts[i + 1], R, col, 12, false);
      if (i % 3 === 0) { const a = pts[i], c = pts[i + 1], d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; g.tube([a[0] - d[0] / l * 0.06, a[1] - d[1] / l * 0.06, a[2] - d[2] / l * 0.06], [a[0] + d[0] / l * 0.06, a[1] + d[1] / l * 0.06, a[2] + d[2] / l * 0.06], R + 0.09, 0xc9973a, 12, true); }
      if (i % 2 === 1) { const p = pts[i], gy = this.env.heightAt(p[0], p[2]); g.box(p[0], gy - 0.3, p[2], 1.3, Math.max(0.2, p[1] - R * 0.6 - gy + 0.3), 0.8, 0x77746e); }
    }
    // анкерные опоры на концах
    for (const p of [pts[1], pts[n - 1]]) { const gy = this.env.heightAt(p[0], p[2]); g.box(p[0], gy - 0.3, p[2], 1.8, Math.max(0.3, p[1] + 0.4 - gy + 0.3), 1.8, 0x9a968f); }
    const mesh = new THREE.Mesh(g.build(), this.bmat);
    mesh.castShadow = this.shadows; mesh.receiveShadow = true;
    this.scene.add(mesh);
    b.pen = { mesh, key };
  }
  /** Подвижная часть станции: база постройки · точка крепления (+ход) · поворот вокруг оси; невидимая — нулевой масштаб. */
  private dynMatrix(b: Bld, pt: DynPart, t: number) {
    const ps = pt.pose(b, t), a = typeof ps === 'number' ? ps : ps[0], k = typeof ps === 'number' ? 0 : ps[1] ?? 0, vis = typeof ps === 'number' ? true : ps[2] ?? true;
    this.baseMatrix(b);
    const mv = pt.move;
    _m2.makeTranslation(pt.at[0] + (mv ? mv[0] * k : 0), pt.at[1] + (mv ? mv[1] * k : 0), pt.at[2] + (mv ? mv[2] * k : 0));
    _m.multiply(_m2);
    if (a) { _m2.makeRotationAxis(pt.axis === 'x' ? _xAxis : pt.axis === 'z' ? _zAxis : _yAxis, a); _m.multiply(_m2); }
    if (!vis) _m.scale(_s.set(0, 0, 0));
    return _m;
  }
  /** Экраны пульта: живут, пока игрок рядом; рисуются 2 раза в секунду. */
  private screens(b: Bld, dt: number, near: boolean) {
    const sc = b.def.ctl?.screens; if (!sc) return;
    if (!near) { if (b.scr) this.dropScreens(b); return; }
    if (!b.scr) {
      b.scr = sc.map((s) => {
        const cv = document.createElement('canvas'); cv.width = Math.round(s.w * 160); cv.height = Math.round(s.h * 160);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        const [x, y, z] = this.localPoint(b, s.at); mesh.position.set(x, y, z); mesh.rotation.y = b.rot * Math.PI / 2 + s.rotY;
        this.scene.add(mesh); return { mesh, cv, tex };
      });
      b.scrT = 0;
    }
    b.scrT = (b.scrT ?? 0) - dt;
    if (b.scrT > 0) return;
    b.scrT = 0.5;
    sc.forEach((s, i) => { const o = b.scr![i], g = o.cv.getContext('2d')!; s.draw(g, b, o.cv.width, o.cv.height, this.workT); o.tex.needsUpdate = true; });
  }
  private dropScreens(b: Bld) {
    if (!b.scr) return;
    for (const o of b.scr) { this.scene.remove(o.mesh); o.mesh.geometry.dispose(); (o.mesh.material as THREE.MeshBasicMaterial).dispose(); o.tex.dispose(); }
    b.scr = undefined;
  }
  private glowMatrix(b: Bld, on: boolean) {
    this.baseMatrix(b);
    if (!on) _m.scale(_s.set(0, 0, 0));
    return _m;
  }
  private spinMatrix(b: Bld) { const sp = b.def.spin!; return this.partMatrix(b, sp, b.spinA, sp.speed ? b.spinA / sp.speed : 0); }
  /** Положение подвижной части: a — угол поворота (или фаза качания), t — время работы, с (для хода). */
  private partMatrix(b: Bld, sp: Spin, a: number, t: number, drive?: number) {
    this.baseMatrix(b, b.y + (b.def.kind === 'splitter' || b.def.kind === 'sorter' ? 0.3 : 0));
    const ph = sp.phase ?? 0;
    let ox = 0, oy = 0, oz = 0;
    if (sp.move) { const k = drive ?? 0.5 - 0.5 * Math.cos(t * (sp.moveSpeed ?? 2) + ph); ox = sp.move[0] * k; oy = sp.move[1] * k; oz = sp.move[2] * k; }
    _m2.makeTranslation(sp.at[0] + ox, sp.at[1] + oy, sp.at[2] + oz);
    _m.multiply(_m2);
    const ang = sp.rock ? Math.sin(a + ph) * sp.rock : sp.speed ? a : 0;
    if (ang) { _m2.makeRotationAxis(_ax[sp.axis], ang); _m.multiply(_m2); }
    return _m;
  }
  /** Соединится ли труба (паровая/жидкостная) в клетке x,z с соседней постройкой n. */
  pipeLink(fl: boolean, x: number, z: number, _lvl: number, n: Bld | undefined): boolean {
    if (!n) return false;
    return fl ? n.def.kind === 'fpipe' || n.def.kind === 'tank' || this.fluidPorts(n).some(([px, pz]) => px === x && pz === z) : this.steamy(n);
  }
  steamy(b: Bld) { return b.def.kind === 'pipe' || b.def.kind === 'boiler' || b.def.power === 'steam'; }
  /** Высота трубы, стоящей «в воздухе» (на этаже lvl без перекрытия): над опорой снизу и вровень с соседними такими же трубами. */
  pipePerch(x: number, z: number, lvl: number): { y: number; sup: Bld | null } | null {
    const sup = this.cells.get(Factory.key(x, z, lvl - 1)) ?? null;
    const top = sup && Factory.canHoldPipe(sup) ? Factory.topOf(sup) : null;
    let ny: number | null = null;
    for (const [dx, dz] of DIRS) {
      const n = this.cells.get(Factory.key(x + dx, z + dz, lvl));
      if (n && n.def.kind === 'pipe' && !this.deckAt(n.x, n.z, lvl)) ny = Math.max(ny ?? -1e9, n.y);
    }
    if (top === null && ny === null) return null;
    // эстакада держит уровень соседей, если опора не выше их (иначе — на опору)
    const y = top === null ? ny! : ny !== null && ny > top && ny - top < 2.6 ? ny : top;
    return { y: Math.round(y * 100) / 100, sup: top === null ? null : sup };
  }
  /** На что можно поставить трубу сверху. */
  static canHoldPipe(b: Bld) { return !['belt', 'splitter', 'sorter', 'rail', 'station', 'floor', 'stairs', 'lift', 'lamp', 'pole', 'link', 'level', 'vehicle', 'fpipe'].includes(b.def.kind) && b.hp > 0; }
  /** Верх постройки (куда встаёт труба). */
  static topOf(b: Bld) { return b.def.kind === 'pipe' ? b.y + 0.8 : b.y + b.def.height; }
  /** Труба «в воздухе» (стоит на чём-то или эстакадой), а не на земле или перекрытии. */
  perched(b: Bld) { return b.def.kind === 'pipe' && b.lvl > 0 && !this.deckAt(b.x, b.z, b.lvl); }

  setShadows(on: boolean) { this.shadows = on; for (const [k, p] of this.pools) if (!k.startsWith('beltsurf') && !k.endsWith(':glow')) p.setShadow(on); for (const p of this.itemPools.values()) { p.main.castShadow = on; p.acc.castShadow = on; } for (const p of this.asmPools.values()) p.m.castShadow = on; }

  // ───────── приём предметов ─────────
  /** Может ли постройка принять предмет, пришедший двигаясь в направлении fromDir. Если да — принимает. */
  insert(t: Bld, id: string, fromDir: number, srcLvl = t.lvl): boolean {
    const def = t.def;
    switch (def.kind) {
      case 'lift': {
        const inLvl = def.id === 'lift_up' ? t.lvl : t.lvl + 1;
        if (srcLvl !== inLvl || fromDir === (t.rot + 2) % 4 || t.items.length >= 4) return false;
        t.items.push({ id, p: 0, pp: 0 });
        return true;
      }
      case 'belt': {
        if (t.rot === (fromDir + 2) % 4) return false;
        let p0 = 0;
        if (t.rot !== fromDir) {
          const side: Shape = fromDir === (t.rot + 3) % 4 ? 'R' : 'L';
          p0 = t.shape === side ? 0 : 0.5;
        }
        for (const it of t.items) if (Math.abs(it.p - p0) < SPACING) return false;
        const it = { id, p: p0, pp: p0 };
        let k = 0;
        while (k < t.items.length && t.items[k].p > p0) k++;
        t.items.splice(k, 0, it);
        return true;
      }
      case 'splitter': case 'sorter':
        if (fromDir !== t.rot || t.items.length >= 2) return false;
        t.items.push({ id, p: 0, pp: 0 });
        return true;
      case 'crate':
        if (sum(t.inBuf) >= (def.cap ?? CRATE_CAP)) return false;
        add(t.inBuf, id, 1); return true;
      case 'sell': {
        const [sid, k] = this.saleUnit(id); // ящик упаковки = k штук основы с надбавкой
        const price = t.town ? this.env.townPrice(t.town, sid, ITEMS[sid]?.price ?? 0) : this.priceOf(sid);
        if (price <= 0) return false;
        this.onSell(sid, k, Math.max(1, Math.round(price * (k > 1 ? PACK_BONUS : 1))), t.town);
        this.sat[sid] = (this.sat[sid] ?? 0) + k * (this.env.satMul?.() ?? 1);
        return true;
      }
      case 'scrubber':
        if (id !== 'filter' || sum(t.fuelBuf) >= FUEL_CAP) return false;
        add(t.fuelBuf, id, 1); return true;
      case 'boiler':
        if (!ITEMS[id]?.fuel || sum(t.fuelBuf) >= FUEL_CAP) return false;
        add(t.fuelBuf, id, 1); return true;
      case 'machine': case 'lab': return this.machineAccept(t, id);
      case 'station': case 'depot': case 'droneport': case 'pneumo':
        if (sum(t.inBuf) >= STORE_CAP[def.kind]) return false;
        if (def.kind === 'pneumo' && t.cfg.mode === 'recv') return false;
        add(t.inBuf, id, 1); return true;
      case 'mcc': {
        if (this.mccNeed(t, id) <= 0) return false;
        add(t.inBuf, id, 1); return true;
      }
      case 'mega': {
        const bid = baseOf(id); // качественная деталь идёт в зачёт обычной (пакет «Производство»)
        if (this.megaNeed(t, bid) <= 0 || !this.megaOpen(t) || ((t.esat ?? t.enet?.sat ?? 0)) < 0.2) return false;
        add(t.inBuf, bid, 1); return true;
      }
      case 'gen':
        if (def.ctl) { if (!def.ctl.fuel?.includes(id) || sum(t.fuelBuf) >= COAL_CAP) return false; add(t.fuelBuf, id, 1); return true; }
        // def.fuelOnly — станция берёт только это топливо (термоядерный реактор — ячейки)
        if (def.coal) { if ((def.fuelOnly ? id !== def.fuelOnly : !ITEMS[id]?.fuel) || sum(t.fuelBuf) >= COAL_CAP) return false; add(t.fuelBuf, id, 1); return true; }
        if (!def.nuclear || id !== 'fuel_rod' || sum(t.fuelBuf) >= 10) return false;
        add(t.fuelBuf, id, 1); return true;
      case 'hut':
        if (id !== 'spare_parts' || (t.inBuf[id] ?? 0) >= 50) return false;
        add(t.inBuf, id, 1); return true;
      case 'turret': {
        const am = def.turret?.ammo;
        if (!am || id !== am || (t.inBuf[id] ?? 0) >= TURRET_AMMO) return false;
        add(t.inBuf, id, 1); return true;
      }
      default: return false;
    }
  }
  /** Сколько предметов id машина ещё готова взять (для ручной загрузки). */
  machineRoom(b: Bld, id: string): number {
    const item = ITEMS[id];
    if (b.def.kind === 'boiler') return item?.fuel ? FUEL_CAP - sum(b.fuelBuf) : 0;
    if (b.def.kind === 'scrubber') return id === 'filter' ? FUEL_CAP - sum(b.fuelBuf) : 0;
    if (b.def.kind === 'crate') return (b.def.cap ?? CRATE_CAP) - sum(b.inBuf);
    if (b.def.kind === 'hut') return id === 'spare_parts' ? 50 - (b.inBuf[id] ?? 0) : 0;
    if (b.def.kind === 'turret') return b.def.turret?.ammo === id ? TURRET_AMMO - (b.inBuf[id] ?? 0) : 0;
    if (STORE_CAP[b.def.kind]) return STORE_CAP[b.def.kind] - sum(b.inBuf);
    if (b.def.kind === 'mega') return this.megaOpen(b) ? this.megaNeed(b, baseOf(id)) : 0;
    if (b.def.kind === 'mcc') return this.mccNeed(b, id);
    if (b.def.coal) return (b.def.fuelOnly ? id === b.def.fuelOnly : item?.fuel) ? COAL_CAP - sum(b.fuelBuf) : 0;
    if (b.def.ctl) return b.def.ctl.fuel?.includes(id) ? COAL_CAP - sum(b.fuelBuf) : 0;
    if (b.def.nuclear) return id === 'fuel_rod' ? 10 - sum(b.fuelBuf) : 0;
    if (b.def.kind !== 'machine' && b.def.kind !== 'lab') return 0;
    // качественная деталь (★/★★) занимает место обычной: рецепт и вместимость — по базовому предмету
    const bid = baseOf(id);
    const r = b.recipe ? RECIPE[b.recipe] : this.autoRecipe(b, bid);
    const inp = r?.inputs.find(([i]) => i === bid);
    if (inp) return Math.max(0, Math.max(inp[1] * 6, 12) - qcount(b.inBuf, bid));
    if (b.def.power === 'fuel' && item?.fuel) return FUEL_CAP - sum(b.fuelBuf);
    return 0;
  }
  private autoRecipe(b: Bld, id: string) {
    const fuelItem = b.def.power === 'fuel' && !!ITEMS[id]?.fuel;
    if (fuelItem) return null;
    if (id === 'cardboard' && machineOf(b.def) === 'packer') return null; // картон подходит ко всем ящикам — рецепт выбирает товар
    const rs = recipesFor(machineOf(b.def)).filter((r) => this.env.recipeOk(r.id) && r.inputs.some(([i]) => i === id));
    return rs.find((r) => !r.alt) ?? rs[0] ?? null;
  }
  private machineAccept(b: Bld, id: string): boolean {
    if (this.machineRoom(b, id) <= 0) return false;
    if (!b.recipe) { const r = this.autoRecipe(b, baseOf(id)); if (r) b.recipe = r.id; }
    const r = b.recipe ? RECIPE[b.recipe] : null;
    if (r?.inputs.some(([i]) => i === baseOf(id))) add(b.inBuf, id, 1);
    else add(b.fuelBuf, id, 1);
    return true;
  }
  /** Сменить рецепт. Возвращает сырьё, которое больше не нужно. */
  setRecipe(b: Bld, rid: string | null): Record<string, number> {
    const back: Record<string, number> = {};
    if (b.recipe === rid) return back;
    if (b.started && b.recipe) for (const [id, n] of RECIPE[b.recipe].inputs) add(back, id, n);
    b.started = false; b.progress = 0; b.recipe = rid;
    const keep = new Set(rid ? RECIPE[rid].inputs.map(([i]) => i) : []);
    for (const k of Object.keys(b.inBuf)) if (!keep.has(baseOf(k))) { add(back, k, b.inBuf[k]); delete b.inBuf[k]; }
    return back;
  }

  // ───────── симуляция ─────────
  private rebuildNets() {
    this.netsDirty = false;
    this.nets = [];
    for (const b of this.list) b.net = null;
    for (const b of this.list) {
      if (b.net || !this.steamy(b)) continue;
      const net: Net = { sat: 0, supply: 0, demand: 0, members: [] };
      const stack = [b]; b.net = net;
      while (stack.length) {
        const c = stack.pop()!;
        net.members.push(c);
        for (let j = 0; j < c.d; j++) for (let i = 0; i < c.w; i++) for (const [dx, dz] of DIRS) {
          const n = this.cells.get(Factory.key(c.x + i + dx, c.z + j + dz, c.lvl));
          if (n && !n.net && this.steamy(n)) { n.net = net; stack.push(n); }
        }
        if (c.def.kind === 'pipe') for (const dl of [-1, 1]) {
          const n = this.cells.get(Factory.key(c.x, c.z, c.lvl + dl));
          // вверх — только трубы; вниз — труба или паровая машина/котёл, на которой труба стоит
          if (n && !n.net && (n.def.kind === 'pipe' || (dl < 0 && this.perched(c) && this.steamy(n)))) { n.net = net; stack.push(n); }
        }
        else for (let j = 0; j < c.d; j++) for (let i = 0; i < c.w; i++) { // труба на крыше паровой машины
          const n = this.cells.get(Factory.key(c.x + i, c.z + j, c.lvl + 1));
          if (n && !n.net && this.perched(n)) { n.net = net; stack.push(n); }
        }
      }
      this.nets.push(net);
    }
  }

  private takeFuel(b: Bld): boolean {
    for (const k in b.fuelBuf) { b.fuel += ITEMS[k].fuel ?? (k === b.def.fuelOnly ? 1 : 0); add(b.fuelBuf, k, -1); return true; } // fuelOnly без fuel — 1 единица (ячейка)
    return false;
  }

  // ───────── жидкости ─────────
  private fluidDirty = true;
  fnets: FNet[] = [];
  /** Есть ли у постройки жидкостные порты. */
  hasFluid(d: BDef) { return !!d.pump || !!d.fuelFluid || d.id === 'refinery' || d.id === 'chem' || !!d.fluidIO || !!d.ctl?.fluid; }
  /** Порты жидкости: [вход (сзади), выход (спереди)] — клетки снаружи постройки. */
  fluidPorts(b: Bld): [number, number][] {
    const d = b.def;
    if (!this.hasFluid(d)) return [];
    const i = d.outI ?? 0, out: [number, number][] = [];
    if (d.id === 'refinery' || d.id === 'chem' || d.fluidIO || d.fuelFluid || d.ctl?.fluid) out.push(this.localCell(b, i, -1));
    if (d.pump) out.push(this.portCell(b));
    else if (d.id === 'refinery' || d.id === 'chem' || d.fluidIO) out.push(this.localCell(b, (i + 1) % d.size[0], d.size[1]));
    return out;
  }
  private netAt(x: number, z: number, l: number): FNet | null {
    const t = this.cells.get(Factory.key(x, z, l));
    return t && (t.def.kind === 'fpipe' || t.def.kind === 'tank') ? t.fnet : null;
  }
  inNet(b: Bld): FNet | null { const p = this.localCell(b, b.def.outI ?? 0, -1); return this.netAt(p[0], p[1], b.lvl); }
  outNet(b: Bld): FNet | null { const p = b.def.pump ? this.portCell(b) : this.localCell(b, ((b.def.outI ?? 0) + 1) % b.def.size[0], b.def.size[1]); return this.netAt(p[0], p[1], b.lvl); }
  push(n: FNet | null, fluid: string, l: number): number {
    if (!n || l <= 0) return 0;
    if (n.fluid && n.fluid !== fluid && n.amt > 0.01) return 0;
    const k = Math.min(l, n.cap - n.amt);
    if (k <= 0) return 0;
    n.fluid = fluid; n.amt += k; return k;
  }
  pull(n: FNet | null, fluid: string, l: number): number {
    if (!n || n.fluid !== fluid) return 0;
    const k = Math.min(l, n.amt); n.amt -= k; return k;
  }
  /** Слить сеть (кнопка в окне цистерны/трубы). */
  drain(n: FNet) { n.amt = 0; n.fluid = null; }
  private rebuildFluid() {
    this.fluidDirty = false;
    this.saveFluid();
    for (const b of this.list) b.fnet = null;
    this.fnets = [];
    for (const b of this.list) {
      if (b.fnet || (b.def.kind !== 'fpipe' && b.def.kind !== 'tank')) continue;
      const n: FNet = { fluid: null, amt: 0, cap: 0, members: [] };
      const st = [b]; b.fnet = n;
      while (st.length) {
        const c = st.pop()!;
        n.members.push(c); n.cap += c.def.tankCap ?? 0; n.amt += c.flAmt;
        if (c.flType && c.flAmt > 0.01 && !n.fluid) n.fluid = c.flType;
        for (let j = 0; j < c.d; j++) for (let i = 0; i < c.w; i++) for (const [dx, dz] of DIRS) {
          const m = this.cells.get(Factory.key(c.x + i + dx, c.z + j + dz, c.lvl));
          if (m && !m.fnet && (m.def.kind === 'fpipe' || m.def.kind === 'tank')) { m.fnet = n; st.push(m); }
        }
      }
      n.amt = Math.min(n.amt, n.cap);
      this.fnets.push(n);
    }
  }
  /** Раскладываем содержимое сетей по трубам (чтобы пережить перестройку и сохранение). */
  saveFluid() {
    for (const n of this.fnets) for (const m of n.members) { m.flAmt = n.cap > 0 ? n.amt * (m.def.tankCap ?? 0) / n.cap : 0; m.flType = n.amt > 0.01 ? n.fluid : null; }
  }

  isElec(b: Bld) { const k = b.def.kind; return b.def.power === 'elec' || k === 'gen' || k === 'wind' || k === 'battery' || k === 'pole'; }
  private wires: [number, number, number, number, number, number][] = [];
  /** Электросети: касание + провода столбов (дальность — меньшая из двух) + зона питания столба. */
  private rebuildElec() {
    this.elecDirty = false;
    const el = this.list.filter((b) => this.isElec(b));
    const parent = new Map<Bld, Bld>();
    const find = (b: Bld): Bld => { let r = b; while (parent.get(r) !== r) r = parent.get(r)!; let c = b; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
    const uni = (a: Bld, b: Bld) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
    for (const b of el) parent.set(b, b);
    this.wires = [];
    const top = (b: Bld) => b.y + (b.def.kind === 'pole' ? b.def.height - 0.4 : Math.min(b.def.height, 2) * 0.8);
    for (const b of el) for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) for (const [dx, dz] of DIRS) {
      const n = this.cells.get(Factory.key(b.x + i + dx, b.z + j + dz, b.lvl));
      if (n && n !== b && parent.has(n)) uni(b, n);
    }
    const poles = el.filter((b) => b.def.kind === 'pole');
    for (let i = 0; i < poles.length; i++) {
      const p = poles[i];
      for (let j = i + 1; j < poles.length; j++) {
        const q = poles[j], r = Math.min(p.def.reach!, q.def.reach!);
        if (Math.hypot(p.cx - q.cx, p.cz - q.cz) <= r) { uni(p, q); this.wires.push([p.cx, top(p), p.cz, q.cx, top(q), q.cz]); }
      }
      const rad = p.def.reach! > 10 ? 2 : 3;
      for (const b of el) {
        if (b.def.kind === 'pole') continue;
        const dx = Math.max(0, Math.abs(p.cx - b.cx) - b.w / 2), dz = Math.max(0, Math.abs(p.cz - b.cz) - b.d / 2);
        if (Math.hypot(dx, dz) <= rad + 0.01) { if (find(b) !== find(p)) this.wires.push([p.cx, top(p), p.cz, b.cx, top(b), b.cz]); uni(b, p); }
      }
    }
    const groups = new Map<Bld, ENet>();
    this.enets = [];
    for (const b of this.list) b.enet = null;
    for (const b of el) {
      const r = find(b);
      let n = groups.get(r);
      if (!n) { n = { sat: 0, supply: 0, demand: 0, stored: 0, cap: 0, members: [] }; groups.set(r, n); this.enets.push(n); }
      n.members.push(b); b.enet = n;
    }
    this.rebuildWireMesh();
  }
  private rebuildWireMesh() {
    if (this.wireMesh) { this.scene.remove(this.wireMesh); this.wireMesh.geometry.dispose(); }
    const pos: number[] = [];
    for (const [x1, y1, z1, x2, y2, z2] of this.wires) {
      const L = Math.hypot(x2 - x1, z2 - z1), sag = Math.min(1.2, L * 0.06), N = L > 3 ? 6 : 1;
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N, s0 = Math.sin(Math.PI * t0) * sag, s1 = Math.sin(Math.PI * t1) * sag;
        pos.push(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0 - s0, z1 + (z2 - z1) * t0, x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1 - s1, z1 + (z2 - z1) * t1);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.wireMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2a2522 }));
    this.wireMesh.frustumCulled = false;
    this.scene.add(this.wireMesh);
  }
  /** Сила ветра 0.1..1 — медленно меняется. */
  wind(b?: Bld): number {
    const t = this.time, ph = b ? (b.x * 0.013 + b.z * 0.017) : 0;
    return Math.max(0.1, Math.min(1.4, (0.55 + 0.3 * Math.sin(t / 47 + ph) + 0.15 * Math.sin(t / 13 + ph * 3)) * this.env.windMul())) * (b && b.y > 14 ? 1.2 : 1);
  }
  /** Пакет «Производство»: клетки воды под площадкой w×d и в кольце шириной 1 вокруг неё. */
  wetAround(x: number, z: number, w: number, d: number, m = 1): number {
    let wet = 0;
    for (let j = -m; j < d + m; j++) for (let i = -m; i < w + m; i++) if (this.env.heightAt(x + i + 0.5, z + j + 0.5) < this.env.waterLevel - 0.2) wet++;
    return wet;
  }
  /** Соседи постройки (вплотную, по периметру), у которых есть запись в таблице (горячие или газовые). Кешируется на 3 с. */
  hotNear(b: Bld, tab: Record<string, number> = HOT_KW): Bld[] {
    const c = b as Bld & { hotT?: number; hotL?: Bld[]; hotK?: object };
    if (c.hotL && c.hotK === tab && (c.hotT ?? 0) > performance.now()) return c.hotL.filter((q) => this.byUid.has(q.uid));
    const seen = new Set<Bld>();
    for (let j = -1; j <= b.d; j++) for (let i = -1; i <= b.w; i++) { if (i >= 0 && j >= 0 && i < b.w && j < b.d) continue; const q = this.cells.get(Factory.key(b.x + i, b.z + j, b.lvl)); if (q && q !== b && tab[q.def.id]) seen.add(q); }
    c.hotL = [...seen]; c.hotK = tab; c.hotT = performance.now() + 3000;
    return c.hotL;
  }
  /** Утилизатор тепла: сумма тепла работающих горячих соседей, не больше паспортной мощности. */
  heatKw(b: Bld): number { return Math.min(b.def.kw!, this.hotNear(b).filter((q) => q.working).reduce((a, q) => a + HOT_KW[q.def.id], 0)) * this.boost(b); }
  /** ГЭС: доля воды под и вокруг (10 клеток — полная мощность), в дождь +20%. Кешируется на постройке. */
  hydroK(b: Bld): number {
    const c = b as Bld & { hk?: number };
    if (c.hk === undefined) c.hk = Math.min(1, this.wetAround(b.x, b.z, b.w, b.d) / 10);
    return c.hk * (this.env.rain?.() ? 1.2 : 1);
  }
  private tickElec(dt: number) {
    const pm = this.env.powerMul(), gm = this.env.genMul?.() ?? 1;
    for (const n of this.enets) {
      let supply = 0, demand = 0, stored = 0, cap = 0;
      const dP = { 1: 0, 2: 0, 3: 0 };
      for (const m of n.members) m.esat = undefined;
      for (const m of n.members) {
        if (!this.enabled(m)) { if (m.def.kind === 'gen' || m.def.kind === 'wind') { m.out = 0; m.working = false; m.status = 'Выключено сигналом'; } continue; }
        // ЦУП после миссии «Орбитальная солнечная станция»: ректенна принимает ток с орбиты
        if (m.def.kind === 'mcc') { m.out = m.hp > 0 && this.env.spaceDone?.('solar') ? (MISSION_BY_ID.solar.beam ?? 0) * gm : 0; supply += m.out; }
        if (m.def.ctl) { supply += m.hp > 0 ? m.out : 0; demand += m.dem ?? 0; continue; }
        if (m.def.coal) { m.out = m.hp > 0 && (m.fuel > 0 || sum(m.fuelBuf) > 0) ? m.def.kw! * (m.cfg.pct ?? 1) * this.boost(m) * gm : 0; supply += m.out; }
        else if (m.def.nuclear) { m.out = m.fuel > 0 || (m.fuelBuf.fuel_rod ?? 0) > 0 ? m.def.kw! * this.boost(m) * gm : 0; supply += m.out; }
        else if (m.def.kind === 'gen') { const f = m.def.fuelFluid; const inn = f ? this.inNet(m) : null; const bk = this.boost(m) * gm; m.out = f ? (inn && inn.fluid === f[0] && inn.amt > 0.1 ? m.def.kw! * bk : 0) : m.wants ? m.def.kw! * bk * (m.net?.sat ?? 0) : 0; supply += m.out; }
        else if (m.def.kind === 'wind') { m.out = m.def.recover === 'heat' ? this.heatKw(m) : m.def.kw! * this.boost(m) * gm * (m.def.solar ? this.env.sun() : m.def.hydro ? this.hydroK(m) : this.wind(m)); supply += m.out; }
        else if (m.def.kind === 'battery') { stored += m.stored; cap += BAT_CAP; }
        else if (m.def.power === 'elec' && m.wants) { const dd = m.def.kw! * m.oc ** 1.5 * modFx(m).steam * pm; demand += dd; dP[(m.cfg.prio ?? 2) as 1 | 2 | 3] += dd; }
      }
      // аккумуляторы: недостаток покрывают, излишек запасают
      const bats = n.members.filter((m) => m.def.kind === 'battery' && this.enabled(m));
      // диспетчерская (пакет «Энергетика»): при нехватке отключает второстепенных, потом обычных — важные работают
      const disp = n.members.find((m) => m.def.id === 'dispatch' && m.hp > 0 && this.enabled(m));
      let shed = 0;
      if (disp) {
        const avail = supply + bats.reduce((a, bt) => a + Math.min(BAT_RATE, bt.stored / Math.max(dt, 1e-3)), 0), c = disp.cfg;
        if (c.manual) shed = 3;
        if ((c.auto ?? 1) && avail < demand - 0.5) shed = avail < dP[1] + dP[2] - 0.5 ? 2 : 3;
        if (shed) { const cut = shed === 2 ? dP[2] + dP[3] : dP[3]; demand -= cut; for (const m of n.members) if (m.def.power === 'elec' && m.def.kind !== 'pole' && (m.cfg.prio ?? 2) >= shed) m.esat = 0; }
        disp.dispNet = { supply, demand: demand + (shed === 2 ? dP[2] + dP[3] : shed === 3 ? dP[3] : 0), dP: [dP[1], dP[2], dP[3]], shed, stored, cap: bats.length * BAT_CAP, gens: n.members.filter((m) => (m.out ?? 0) > 0.5).map((m) => [m.def.name, m.out] as [string, number]).sort((a, b2) => b2[1] - a[1]).slice(0, 7), avail };
      }
      let fromBat = 0;
      if (demand > supply && bats.length) {
        const need = demand - supply;
        for (const bt of bats) { const give = Math.min(BAT_RATE, bt.stored / dt, need / bats.length); bt.stored -= give * dt; fromBat += give; bt.working = give > 0; bt.status = `Разряд ${give.toFixed(0)} кВт · ${Math.round((bt.stored / BAT_CAP) * 100)}%`; }
      } else if (bats.length) {
        const extra = supply - demand;
        for (const bt of bats) { const take = Math.min(BAT_RATE, (BAT_CAP - bt.stored) / dt, extra / bats.length); bt.stored += take * dt; demand += take; bt.working = false; bt.status = `${take > 0.5 ? `Заряд ${take.toFixed(0)} кВт` : 'Ожидание'} · ${Math.round((bt.stored / BAT_CAP) * 100)}%`; }
      }
      n.supply = supply + fromBat; n.demand = demand; n.stored = stored; n.cap = cap;
      n.sat = demand > 0 ? Math.min(1, (supply + fromBat) / demand) : 1;
      const want = demand > 0 || bats.some((bt) => bt.stored < BAT_CAP - 1);
      const load = supply > 0 ? Math.min(1, demand / supply) : 0;
      for (const m of n.members) {
        if (m.def.ctl) { this.tickPlant(m, dt, want, load, n.supply - (m.out ?? 0), n.demand - (m.dem ?? 0)); continue; }
        if (m.def.nuclear && this.enabled(m)) { this.tickReactor(m, dt, want, load); continue; }
        if (m.def.coal && this.enabled(m)) {
          const pct = m.cfg.pct ?? 1; m.wants = want; m.load = load;
          if (m.out > 0 && load > 0) { m.fuel -= dt * m.def.coal * pct * load * this.env.fuelMul(); while (m.fuel <= 0 && this.takeFuel(m)) { /* подкинули уголь */ } if (m.fuel < 0) m.fuel = 0; }
          m.working = m.out > 0 && load > 0;
          m.status = m.out <= 0 ? (m.hp <= 0 ? 'Сломано' : m.def.fuelOnly ? `Нет топлива: ${ITEMS[m.def.fuelOnly]?.name ?? m.def.fuelOnly} — конвейером или вручную` : 'Нет угля — подайте конвейером или загрузите вручную') : !want ? `Мощность ${Math.round(pct * 100)}% · ожидание потребителей` : `Мощность ${Math.round(pct * 100)}% · выдаёт ${(m.out * load).toFixed(0)}/${Math.round(m.out)} кВт`;
          continue;
        }
        if (m.def.kind === 'gen' && this.enabled(m) && m.def.fuelFluid) {
          const f = m.def.fuelFluid; m.wants = want; m.load = load;
          if (m.out > 0 && load > 0) this.pull(this.inNet(m), f[0], f[1] * load * dt);
          m.working = m.out > 0 && load > 0;
          m.status = m.out <= 0 ? 'Нет топлива — подведите трубу с топливом сзади' : !want ? 'Ожидание потребителей' : `Выдаёт ${(m.out * load).toFixed(0)}/${m.def.kw} кВт`;
        } else if (m.def.kind === 'gen' && this.enabled(m)) {
          m.wants = want;
          m.working = m.out > 0 && load > 0;
          m.status = !m.net || m.net.supply <= 0 ? 'Нет пара — подключите к котлу паропроводом' : !want ? 'Ожидание потребителей' : `Выдаёт ${(m.out * load).toFixed(0)}/${m.def.kw} кВт`;
        } else if (m.def.kind === 'wind' && this.enabled(m) && m.def.solar) { m.working = m.out > 0.5; m.status = m.out > 0.5 ? `Солнце ${Math.round(this.env.sun() * 100)}% · до ${m.out.toFixed(0)} кВт · отдаёт ${(m.out * load).toFixed(0)}` : 'Темно — панель не работает'; }
        else if (m.def.kind === 'wind' && this.enabled(m) && m.def.recover === 'heat') { const nb = this.hotNear(m); m.working = m.out > 0.5; m.status = nb.length ? `Горячих соседей ${nb.filter((q) => q.working).length}/${nb.length} · ${m.out.toFixed(0)} кВт · отдаёт ${(m.out * load).toFixed(0)}` : 'Рядом нет горячих машин: ставьте вплотную к печи, домне, турбине'; }
        else if (m.def.kind === 'wind' && this.enabled(m) && m.def.hydro) { m.working = m.out > 0.5; m.status = m.out > 0.5 ? `Вода вокруг ${Math.round(this.hydroK(m) * 100)}%${this.env.rain?.() ? ' (дождь)' : ''} · до ${m.out.toFixed(0)} кВт · отдаёт ${(m.out * load).toFixed(0)}` : 'Нет воды рядом'; }
        else if (m.def.kind === 'wind' && this.enabled(m)) { m.working = true; m.status = `Ветер ${Math.round(this.wind(m) * 100)}% · до ${m.out.toFixed(0)} кВт · отдаёт ${(m.out * load).toFixed(0)}`; }
        else if (m.def.kind === 'pole') { m.status = `Сеть: ${n.supply.toFixed(0)} / ${n.demand.toFixed(0)} кВт`; }
      }
    }
  }
  /** Ввод-вывод станции с пультом: топливо, трубы, бассейн ГАЭС, эффекты. */
  plantIO(b: Bld, want = false, load = 0, supply = 0, demand = 0): PlantIO {
    return {
      want, load, supply, demand, fuelMul: this.env.fuelMul(),
      takeFuel: () => this.takeFuel(b),
      pull: (fl, l) => this.pull(this.inNet(b), fl, l),
      res: b.def.needWater ? this.reservoirFor(b) : null,
      wet: b.def.needWater ? this.wetAround(b.x, b.z, b.w, b.d, 3) > 0 : true,
      fx: (k, lx, ly, lz) => { const [x, y, z] = this.localPoint(b, [lx, ly, lz]); this.onPlantFx(k, x, y, z); },
    };
  }
  private tickPlant(b: Bld, dt: number, want: boolean, load: number, supply: number, demand: number) {
    const sp = b.def.ctl!;
    if (b.hp <= 0) { b.out = 0; b.dem = 0; b.working = false; b.status = 'Сломано — почините гаечным ключом'; return; }
    b.wants = want; b.load = load;
    sp.tick(b, dt, this.plantIO(b, want, load, supply, demand));
  }
  /** Нажать орган управления станции. */
  plantAct(b: Bld, id: string): string | null { return b.def.ctl ? b.def.ctl.act(b, id, this.plantIO(b, b.wants, b.load, b.enet?.supply ?? 0, b.enet?.demand ?? 0)) : null; }
  /** Верхний бассейн ГАЭС: ближайший в 70 клетках, выше минимум на 8 м. */
  reservoirFor(b: Bld): { b: Bld; head: number } | null {
    let best: { b: Bld; head: number } | null = null, bd = 70;
    for (const r of this.list) {
      if (r.def.id !== 'phes_res') continue;
      const d = Math.hypot(r.cx - b.cx, r.cz - b.cz), head = r.y - b.y;
      if (d < bd && head >= 8) { bd = d; best = { b: r, head }; }
    }
    return best;
  }
  /** Можно ли постройке работать (вход управления сигналом). Логика — не управляется. */
  enabled(b: Bld): boolean {
    if (b.hp <= 0 && maxHp(b.def) > 0) return false; // сломано
    if (!b.sigIn.length || b.def.kind === 'logic') return true;
    const s = this.byUid.get(b.sigIn[0]);
    return !s || s.sig;
  }
  private tickLogic(dt: number) {
    for (const b of this.list) {
      if (b.def.kind !== 'logic') continue;
      const A = this.byUid.get(b.sigIn[0])?.sig ?? false, B = this.byUid.get(b.sigIn[1])?.sig ?? false, c = b.cfg;
      let sig = false;
      switch (b.def.logic) {
        case 'lever': sig = !!c.on; break;
        case 'gate': { const m = c.mode ?? 'and'; sig = m === 'and' ? A && B : m === 'or' ? A || B : m === 'xor' ? A !== B : !A; break; }
        case 'sensor': case 'beltsensor': {
          const [dx, dz] = DIRS[b.rot], t = this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl));
          let n = 0;
          if (t) {
            if (c.item) { n = (t.inBuf[c.item] ?? 0) + (t.outBuf[c.item] ?? 0) + (t.fuelBuf[c.item] ?? 0); for (const it of t.items) if (it.id === c.item) n++; }
            else n = sum(t.inBuf) + sum(t.outBuf) + sum(t.fuelBuf) + t.items.length;
          }
          sig = b.def.logic === 'beltsensor' ? n > 0 : (c.cmp ?? '<') === '<' ? n < (c.n ?? 50) : n > (c.n ?? 50);
          b.out = n; break;
        }
        case 'timer': { b.tT += dt; const per = Math.max(1, c.period ?? 10), on = c.on ?? 3; sig = b.tT % per < on; break; }
        case 'controller': {
          // v2 (пакет «Производство»): условия по сигналам, числам входов, памяти M1/M2 и такту; действия — выход или память.
          // Старые программы ({ in, on } и then) работают как раньше: k по умолчанию 'in', act — 'out'.
          const src = [0, 1, 2, 3].map((i) => this.byUid.get(b.sigIn[i]));
          const mem = (Array.isArray(c.mem) ? c.mem : [false, false]) as boolean[];
          const edge = (c.edge ?? {}) as Record<string, boolean>;
          b.tT += dt;
          const test = (t: Term) => {
            switch (t.k ?? 'in') {
              case 'num': { const v = src[t.in]?.out ?? 0, n = t.n ?? 10; return (t.cmp ?? '>') === '>' ? v > n : v < n; }
              case 'mem': return !!mem[t.m ?? 0] === t.on;
              case 'clock': { const per = Math.max(1, t.per ?? 10); return (b.tT % per < per / 2) === t.on; }
              default: return (src[t.in]?.sig ?? false) === t.on;
            }
          };
          let out: boolean | null = null;
          ((c.rules ?? []) as Rule[]).forEach((r, ri) => {
            const vals = r.terms.map(test);
            const ok = vals.length > 0 && (r.op === 'or' ? vals.some(Boolean) : vals.every(Boolean));
            const act = r.act ?? 'out';
            if (act === 'out') { if (ok && out === null) out = r.then; }
            else if (ok) {
              const m = r.m ?? 0;
              if (act === 'set') mem[m] = true;
              else if (act === 'reset') mem[m] = false;
              else if (act === 'toggle' && !edge[ri]) mem[m] = !mem[m];   // переключение — только по фронту условия
            }
            edge[ri] = ok;
          });
          c.mem = mem; c.edge = edge;
          sig = out ?? (c.holdMode === 'hold' ? b.sig : false);
          b.out = (mem[0] ? 1 : 0) + (mem[1] ? 2 : 0);   // число на выходе: M1 = 1, M2 = 2 (для другого контроллера)
          break;
        }
        case 'counter': {
          if (A && !b.pa) b.cnt++;
          if (B && !b.pb) b.cnt = 0;
          b.pa = A; b.pb = B; sig = b.cnt >= (c.n ?? 10); b.out = b.cnt; break;
        }
      }
      b.sig = sig; b.working = sig;
      b.status = sig ? 'Сигнал: ВКЛ' : 'Сигнал: ВЫКЛ';
    }
  }
  /** Добавить сигнальную связь src → dst. */
  link(src: Bld, dst: Bld): string {
    if (src === dst) return 'Нельзя связать с самим собой';
    if (dst.def.kind === 'logic' && (dst.def.logic === 'gate' || dst.def.logic === 'counter' || dst.def.logic === 'controller')) {
      if (dst.sigIn.includes(src.uid)) return 'Уже связано';
      if (dst.sigIn.length >= (dst.def.logic === 'controller' ? 4 : 2)) dst.sigIn.shift();
      dst.sigIn.push(src.uid);
    } else if (dst.def.kind === 'logic') return 'У этого устройства нет входа';
    else dst.sigIn = [src.uid];
    this.linksDirty = true;
    return '';
  }
  unlink(dst: Bld) { dst.sigIn = []; this.linksDirty = true; }
  private updateLinkMesh() {
    const pairs: [Bld, Bld][] = [];
    for (const b of this.list) for (const u of b.sigIn) { const s = this.byUid.get(u); if (s) pairs.push([s, b]); }
    if (this.linksDirty || !this.linkMesh || (this.linkMesh.geometry.getAttribute('position')?.count ?? 0) !== pairs.length * 2) {
      this.linksDirty = false;
      if (this.linkMesh) { this.scene.remove(this.linkMesh); this.linkMesh.geometry.dispose(); (this.linkMesh.material as THREE.Material).dispose(); }
      const pos: number[] = [];
      for (const [s, d] of pairs) pos.push(s.cx, s.y + 1.05, s.cz, d.cx, d.y + Math.min(d.def.height, 1.6) + 0.2, d.cz);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(pos.length).fill(1), 3));
      this.linkMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false }));
      this.linkMesh.frustumCulled = false; this.linkMesh.renderOrder = 6; this.linkMesh.visible = this.showLinks;
      this.scene.add(this.linkMesh);
    }
    const col = this.linkMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    pairs.forEach(([s], i) => { const [r, g, b] = s.sig ? [0.3, 1, 0.45] : [1, 0.3, 0.25]; col.setXYZ(i * 2, r, g, b); col.setXYZ(i * 2 + 1, r, g, b); });
    col.needsUpdate = true;
    this.linkMesh.visible = this.showLinks;
  }
  showLinks = true;

  tick(dt: number) {
    this.time += dt; this.tn++;
    if (this.netsDirty) this.rebuildNets();
    if (this.elecDirty) this.rebuildElec();
    if (this.fluidDirty) this.rebuildFluid();
    this.tickLogic(dt);
    for (const k in this.sat) { this.sat[k] *= 1 - dt * 0.00385; if (this.sat[k] < 0.5) delete this.sat[k]; }
    // паровые сети: спрос прошлого тика vs предложение котлов
    for (const n of this.nets) {
      let demand = 0, supply = 0;
      for (const m of n.members) {
        if (m.def.kind === 'boiler') { if (m.hp > 0 && (m.fuel > 0 || sum(m.fuelBuf) > 0)) supply += m.def.steam! * this.boost(m); }
        else if (m.def.power === 'steam' && m.wants) demand += m.def.steam! * m.oc ** 1.5 * modFx(m).steam;
      }
      n.demand = demand; n.supply = supply;
      n.sat = demand > 0 ? Math.min(1, supply / demand) : 1;
      const load = supply > 0 ? Math.min(1, demand / supply) : 0;
      for (const m of n.members) {
        if (m.def.kind !== 'boiler') continue;
        if (m.hp <= 0) { m.load = 0; m.working = false; continue; }
        m.load = load;
        if (load > 0 && (m.fuel > 0 || this.takeFuel(m))) { m.fuel -= dt * load * this.env.fuelMul(); m.working = true; m.status = `Нагрузка ${Math.round(load * 100)}%`; }
        else { m.working = false; m.status = m.fuel > 0 || sum(m.fuelBuf) > 0 ? 'Ожидание потребителей' : 'Нет топлива'; }
      }
    }
    this.tickElec(dt);
    for (const b of this.list) {
      const k = b.def.kind;
      if (b.fire > 0) this.tickFire(b, dt);
      if (b.hp <= 0 && maxHp(b.def) > 0) { b.working = false; b.wants = false; b.status = b.fire > 0 ? 'Горит!' : 'Сломано — почините гаечным ключом (нужны запчасти)'; continue; }
      if (k === 'turret' || k === 'wall') { if (k === 'turret') b.wants = !b.def.turret!.ammo || (b.inBuf[b.def.turret!.ammo] ?? 0) > 0; continue; } // турели ведёт модуль существ
      if (k !== 'logic' && k !== 'gen' && k !== 'wind' && k !== 'pole' && k !== 'battery' && !this.enabled(b)) { b.working = false; b.wants = false; b.status = 'Выключено сигналом'; continue; }
      if (k === 'belt') this.tickBelt(b, dt);
      else if (k === 'machine' || k === 'drill') { this.tickMachine(b, dt); if (b.def.plant) this.syncPlant(b, b.working); this.pushOut(b); }
      else if (k === 'module' && b.def.boostFor) {
        const c = b.core;
        if (!c || !this.list.includes(c) || !c.plantMods?.includes(b)) { b.core = null; b.working = false; b.status = `Не подключён — поставьте вплотную к: ${b.def.boostFor.map((id) => BUILDINGS[id]?.name).join(', ')}`; }
        else { b.working = c.working; b.status = `Усиливает «${c.def.name}» на +${Math.round(((b.def.boost ?? 1) - 1) * 100)}%${c.working ? '' : ' · сейчас простаивает'}`; }
      }
      else if (k === 'module') { if (!b.core || !this.list.includes(b.core)) { b.core = null; b.working = false; b.status = `Не подключён — поставьте вплотную к постройке «${BUILDINGS[b.def.moduleOf!].name}»`; } }
      else if (k === 'lab') { this.tickMachine(b, dt); for (const id in b.outBuf) { this.onScience(id, b.outBuf[id]); delete b.outBuf[id]; } }
      else if (k === 'sell') this.pushOut(b);
      else if (k === 'pump' && b.def.recover === 'gas') {
        // газоочистка: собирает колошниковый/коксовый газ работающих соседей и отдаёт в трубу
        const sat = (b.esat ?? b.enet?.sat ?? 0), src = this.hotNear(b, TOP_GAS), rate = src.filter((q) => q.working).reduce((a, q) => a + TOP_GAS[q.def.id], 0);
        b.wants = true;
        if (!src.length) { b.working = false; b.status = 'Рядом нет доменной печи, коксовой батареи или конвертера: ставьте вплотную'; }
        else if (sat <= 0) { b.working = false; b.status = 'Нет тока — вентиляторы газоочистки стоят'; }
        else { const out = this.outNet(b), got = this.push(out, 'gas', rate * sat * dt); b.working = got > 0; b.status = !out ? 'Выход не подключён: поставьте трубопровод перед газоочисткой' : !rate ? 'Соседи стоят — газа нет' : got > 0 ? `Отдаёт ${(got / dt).toFixed(1)} л/с газа (${src.filter((q) => q.working).length} источн.)` : out.fluid && out.fluid !== 'gas' ? 'В трубе другая жидкость' : 'Сеть заполнена'; }
      }
      else if (k === 'pump') {
        const sat = (b.esat ?? b.enet?.sat ?? 0), [fl, rate] = b.def.pump!;
        b.wants = true;
        if (sat <= 0) { b.working = false; b.status = 'Нет тока — подключите к сети'; }
        else {
          const out = this.outNet(b);
          const got = this.push(out, fl, rate * sat * (fl === 'crude' || fl === 'gas' ? (this.env.deposits ? this.env.deposits.power(b) / 4 : Math.min(1, b.oreN / 4)) : 1) * (b.def.speed ?? 1) * b.oc * dt);
          b.working = got > 0;
          b.status = !out ? 'Выход не подключён: поставьте трубопровод перед насосом' : got > 0 ? `Качает ${(got / dt).toFixed(0)} л/с` : out.fluid && out.fluid !== fl ? 'В трубе другая жидкость' : 'Сеть заполнена';
        }
      }
      else if (k === 'scrubber') {
        b.wants = b.fuel > 0 || sum(b.fuelBuf) > 0;
        const sat = (b.esat ?? b.enet?.sat ?? 0);
        if (!b.wants) { b.working = false; b.status = 'Нет фильтров'; }
        else if (sat <= 0) { b.working = false; b.status = 'Нет тока'; }
        else { if (b.fuel <= 0) { add(b.fuelBuf, 'filter', -1); b.fuel = 30; } b.fuel -= dt * sat; b.working = true; b.status = `Очищает воздух · фильтр ещё ${Math.ceil(b.fuel)} с`; this.env.pollute(b.cx, b.cz, -3 * sat * dt); }
      }
      else if (k === 'lift') {
        const its = b.items, sp = dt * 2.5 / Math.max(1, b.rise);
        for (let i = 0; i < its.length; i++) { const it = its[i]; it.pp = it.p; it.p = Math.min(1, it.p + sp, i === 0 ? 1 : its[i - 1].p - 0.25); }
        if (its.length && its[0].p >= 1) { b.outBuf = { [its[0].id]: 1 }; const before = sum(b.outBuf); this.pushOut(b); if (sum(b.outBuf) < before) its.shift(); b.outBuf = {}; }
        b.working = its.length > 0; b.status = `${def0name(b)} · предметов ${its.length}`;
      }
      else if (k === 'lamp') {
        const night = this.env.isNight();
        if (b.def.power === 'elec') { b.wants = night; const ok = ((b.esat ?? b.enet?.sat ?? 0)) > 0.3; b.working = night && ok; b.status = !night ? 'Днём выключен' : ok ? 'Горит' : 'Нет тока'; }
        else { b.working = night; b.status = b.working ? 'Горит' : 'Днём выключен'; }
      }
      else if (k === 'splitter') this.tickSplitter(b);
      else if (k === 'sorter') this.tickSorter(b);
      else if ((k === 'crate' || k === 'hut') && b.outOn) this.pushOut(b, b.inBuf);
      else if (k === 'station' || k === 'depot' || k === 'droneport') { if (b.outOn) this.pushOut(b, b.inBuf); b.working = sum(b.inBuf) > 0; if (k !== 'droneport') b.status = `${b.cfg.mode === 'load' ? 'Погрузка' : 'Разгрузка'} · на складе ${sum(b.inBuf)}`; }
      else if (k === 'mega') this.tickMega(b);
      else if (k === 'mcc') this.tickMcc(b, dt);
      else if (k === 'teleport') { b.wants = true; b.working = ((b.esat ?? b.enet?.sat ?? 0)) > 0.5; b.status = b.working ? 'Готов · встаньте на площадку и нажмите F' : 'Нет тока (50 кВт)'; }
      else if (k === 'pneumo') { b.wants = sum(b.inBuf) > 0 || sum(b.outBuf) > 0; this.pushOut(b); }
      if (b.working) this.tickWear(b, dt);
      if (b.working && b.def.smog) this.env.pollute(b.cx, b.cz, b.def.smog * dt * modFx(b).clean * this.env.cleanMul() * b.oc ** 1.5 * (b.def.kind === 'boiler' ? b.load : 1));
    }
  }

  private tickBelt(b: Bld, dt: number) {
    const its = b.items;
    if (!its.length) return;
    const sp = (b.def.belt ?? 1) * dt;
    for (let i = 0; i < its.length; i++) {
      const it = its[i];
      it.pp = it.p;
      const lim = i === 0 ? 1 : its[i - 1].p - SPACING;
      if (lim > it.p) it.p = Math.min(it.p + sp, lim);
    }
    const f = its[0];
    if (f.p >= 1) {
      const [dx, dz] = DIRS[b.rot];
      const t = this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl));
      if (t && this.insert(t, f.id, b.rot, b.lvl)) its.shift();
    }
  }
  private tickSplitter(b: Bld) {
    if (!b.items.length) return;
    const order = [b.rot, (b.rot + 1) % 4, (b.rot + 3) % 4];
    for (let k = 0; k < 3; k++) {
      const d = order[(b.rr + k) % 3], [dx, dz] = DIRS[d];
      const t = this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl));
      if (t && t !== b && this.insert(t, b.items[0].id, d, b.lvl)) { b.items.shift(); b.rr = (b.rr + k + 1) % 3; b.working = true; return; }
    }
  }
  private tickSorter(b: Bld) {
    if (!b.items.length) return;
    const id = b.items[0].id, pass = !b.filter || id === b.filter;
    const order = pass ? [b.rot] : [(b.rot + 1) % 4, (b.rot + 3) % 4];
    for (let k = 0; k < order.length; k++) {
      const d = order[(b.rr + k) % order.length], [dx, dz] = DIRS[d];
      const t = this.cells.get(Factory.key(b.x + dx, b.z + dz, b.lvl));
      if (t && t !== b && this.insert(t, id, d, b.lvl)) { b.items.shift(); if (!pass) b.rr = (b.rr + k + 1) % 2; b.working = true; b.status = b.filter ? `Фильтр: ${ITEMS[b.filter]?.name ?? b.filter}` : 'Фильтр не выбран — пропускает всё'; return; }
    }
  }
  private pushOut(b: Bld, buf = b.outBuf) {
    for (const id in buf) {
      const [px, pz] = this.portCell(b);
      const ol = b.def.id === 'lift_up' ? b.lvl + 1 : b.lvl;
      const t = this.cells.get(Factory.key(px, pz, ol));
      if (t && t !== b && this.insert(t, id, b.rot, ol)) add(buf, id, -1);
      return;
    }
  }

  /** Списать сырьё цикла: сначала ★★, потом ★, потом обычное; b.qb — бонус качества (★ +0.2, ★★ +0.4 на долю сырья). */
  private takeInputs(b: Bld, inputs: [string, number][]) {
    let units = 0, q = 0;
    for (const [id, n] of inputs) {
      units += n; let left = n;
      for (const [suf, w] of [['_p', 0.4], ['_q', 0.2]] as [string, number][]) {
        const k = Math.min(left, b.inBuf[id + suf] ?? 0);
        if (k > 0) { add(b.inBuf, id + suf, -k); left -= k; q += k * w; }
      }
      if (left > 0) add(b.inBuf, id, -left);
    }
    b.qb = units ? q / units : 0;
  }
  private tickMachine(b: Bld, dt: number) {
    const sat = b.def.power === 'steam' ? b.net?.sat ?? 0 : b.def.power === 'elec' ? (b.esat ?? b.enet?.sat ?? 0) : 1;
    const fx = modFx(b);
    const speed = (b.def.speed ?? 1) * b.oc * b.boost * fx.speed * (b.def.kind === 'lab' ? this.env.labSpeed() : this.env.machineSpeed());
    const stop = (s: string) => { b.status = s; b.working = false; };
    if (b.def.plant) {
      b.plantT = (b.plantT ?? 0) - dt;
      if (b.plantT <= 0 || b.plantMiss === undefined) { b.plantT = 1; this.scanPlant(b); }
      if (b.plantMiss) { b.wants = false; this.syncPlant(b, false); return stop(`Нет модуля: ${BUILDINGS[b.plantMiss].name} — поставьте вплотную`); }
    }
    if (b.def.kind === 'drill') {
      if (!b.ore) { b.wants = false; return stop('Нет руды под буром'); }
      // пакет «Мир»: вместо числа клеток — сумма их чистоты (×0.6 / ×1 / ×1.6), истощённые клетки не считаются
      const dep = this.env.deposits, k = dep ? dep.power(b) : b.oreN;
      if (k <= 0) { b.wants = false; return stop('Залежь истощена — перенесите бур на свежую залежь'); }
      b.wants = sum(b.outBuf) < OUT_CAP;
      if (!b.wants) return stop('Выход заполнен — подключите конвейер');
      if (sat <= 0) return stop(b.esat === 0 ? `Отключено диспетчером: в сети нехватка, приоритет «${PRIO[b.cfg.prio ?? 2]}»` : b.def.power === 'elec' ? 'Нет тока — подключите к сети столбом ЛЭП' : 'Нет пара — подключите котёл паропроводом');
      b.progress += (dt * sat * speed * k * (this.env.oreMul?.() ?? 1)) / 18;
      if (b.progress >= 1) {
        b.progress -= 1; const n = 1 + (this.rnd() < fx.prod ? 1 : 0); add(b.outBuf, b.ore, n); this.onProduce(b.ore, n);
        const dl = this.env.depletion?.() ?? 0;
        if (dep && dl > 0) dep.mine(b, dl); // лишний продукт модуля продуктивности залежь не тратит
      }
      b.working = true; b.status = sat < 1 ? `Работает · ${b.def.power === 'elec' ? 'тока' : 'пара'} ${Math.round(sat * 100)}%` : 'Работает';
      if (dep) { const d = dep.info(b); b.status += ` · залежь ${d.label}${(this.env.depletion?.() ?? 0) > 0 || d.left < 1 ? `, остаток ${Math.floor(d.left * 100)}%` : ''}`; }
      return;
    }
    if (!b.recipe && this.hasFluid(b.def)) {
      // жидкостные рецепты выбираются по жидкости на входе
      const n = this.inNet(b);
      const rs = recipesFor(machineOf(b.def)).filter((x) => this.env.recipeOk(x.id) && x.fin && n && x.fin[0] === n.fluid && !x.inputs.length);
      const pick = rs.find((x) => !x.alt) ?? rs[0];
      if (pick) b.recipe = pick.id;
    }
    const r = b.recipe ? RECIPE[b.recipe] : null;
    if (!r) { b.wants = false; return stop(this.hasFluid(b.def) ? 'Выберите рецепт (F) или подведите жидкость' : 'Выберите рецепт или подайте сырьё'); }
    if (!b.started && (r.fin || r.fout)) {
      if (r.fin) { const n = this.inNet(b); if (!n) { b.wants = false; return stop('Вход жидкости не подключён (сзади)'); } if (n.fluid !== r.fin[0] || n.amt < r.fin[1]) { b.wants = false; return stop(`Нет жидкости: ${FLUIDS[r.fin[0]].name}`); } }
      if (r.fout) { const n = this.outNet(b); if (!n) { b.wants = false; return stop('Выход жидкости не подключён (спереди)'); } if ((n.fluid && n.fluid !== r.fout[0] && n.amt > 0.01) || n.cap - n.amt < r.fout[1]) { b.wants = false; return stop(`Выход жидкости заполнен: ${FLUIDS[r.fout[0]].name}`); } }
    }
    if (!b.started) {
      const has = r.inputs.every(([id, n]) => qcount(b.inBuf, id) >= n);
      const room = r.outputs.every(([id, n]) => (b.outBuf[id] ?? 0) + n <= OUT_CAP) && (!r.by || (b.outBuf[r.by[0]] ?? 0) + 1 <= OUT_CAP);
      b.wants = has && room;
      if (!room) return stop('Выход заполнен — подключите конвейер');
      if (!has) return stop('Нет сырья');
    } else b.wants = true;
    if (b.def.power === 'fuel' && b.fuel <= 0 && !this.takeFuel(b)) return stop('Нет топлива');
    if (sat <= 0) return stop(b.esat === 0 ? `Отключено диспетчером: в сети нехватка, приоритет «${PRIO[b.cfg.prio ?? 2]}»` : b.def.power === 'elec' ? 'Нет тока — подключите к сети столбом ЛЭП' : 'Нет пара — подключите котёл паропроводом');
    if (!b.started) { this.takeInputs(b, r.inputs); if (r.fin) this.pull(this.inNet(b), r.fin[0], r.fin[1]); b.started = true; }
    b.progress += (dt * sat * speed) / r.time;
    if (b.def.power === 'fuel') b.fuel -= dt * this.env.fuelMul() * b.oc ** 1.5 * fx.steam;
    if (b.progress >= 1) {
      for (const [id0, n0] of r.outputs) {
        const n = n0 + (this.rnd() < fx.prod ? 1 : 0);
        // качество: модули + качество сырья (+ бонус исследований, если есть модуль или качественное сырьё)
        const qc = fx.quality + (b.qb ?? 0) + (fx.quality > 0 || b.qb ? this.env.quality?.() ?? 0 : 0);
        const roll = qc > 0 && ITEMS[id0 + '_q'] ? this.rnd() : 2;
        const id = roll < qc * 0.2 && ITEMS[id0 + '_p'] ? id0 + '_p' : roll < qc && roll < 1 ? id0 + '_q' : id0;
        add(b.outBuf, id, n); this.onProduce(id0, n);
      }
      if (r.by && this.rnd() < r.by[1]) add(b.outBuf, r.by[0], 1);
      if (r.fout) { this.push(this.outNet(b), r.fout[0], r.fout[1]); this.onProduce(r.fout[0], r.fout[1]); }
      b.progress = 0; b.started = false;
    }
    b.working = true;
    b.status = sat < 1 ? `Работает · ${b.def.power === 'elec' ? 'тока' : 'пара'} ${Math.round(sat * 100)}%` : 'Работает';
  }


  // ───────── атомный реактор ─────────
  private tickReactor(m: Bld, dt: number, want: boolean, load: number) {
    m.wants = want; m.load = load;
    if (m.fuel <= 0 && (m.fuelBuf.fuel_rod ?? 0) > 0) { add(m.fuelBuf, 'fuel_rod', -1); m.fuel = 300; }
    const burning = m.fuel > 0;
    const L = burning ? Math.max(0.25, load) : 0; // реактор не глушится до конца — минимум 25%
    if (burning) {
      const before = m.fuel;
      m.fuel -= dt * L;
      if (before > 0 && m.fuel <= 0) add(m.outBuf, 'nuclear_waste', 1);
      // охлаждение водой
      const need = m.def.fuelFluid![1] * L * dt, got = this.pull(this.inNet(m), 'water', need);
      const cool = need > 0 ? got / need : 1;
      m.heat = Math.max(0, Math.min(1, m.heat + (cool < 0.95 ? (1 - cool) * 0.022 * L : -0.04) * dt * 20 / 20));
    } else m.heat = Math.max(0, m.heat - 0.04 * dt);
    if (m.heat >= 1) { m.heat = 0; this.meltdown(m); return; }
    this.pushOut(m);
    m.working = burning && load > 0;
    const t = `Стержень ${Math.ceil(m.fuel)} с · в запасе ${m.fuelBuf.fuel_rod ?? 0}`;
    m.status = !burning ? 'Нет топливных стержней' : m.heat > 0.05 ? `ПЕРЕГРЕВ ${Math.round(m.heat * 100)}% — нет воды! · ${t}` : `Выдаёт ${(m.out * load).toFixed(0)}/${m.def.kw} кВт · ${t}`;
  }
  /** Расплавление: огромный взрыв, всё вокруг разрушено, сильное загрязнение. */
  meltdown(b: Bld) {
    const R = 9;
    b.hp = 0; b.fuel = 0; b.fuelBuf = {};
    for (const o of this.list) {
      if (o === b || o.town) continue;
      const d = Math.hypot(o.cx - b.cx, o.cz - b.cz);
      if (d > R) continue;
      this.damage(o, maxHp(o.def) * (1.2 - d / R), 'расплавление реактора');
      if (this.rnd() < 0.6) this.ignite(o);
    }
    this.env.pollute(b.cx, b.cz, 600);
    this.onBreak(b, 'расплавление реактора');
    this.onMeltdown(b);
  }
  // ───────── мегапроект ─────────
  private tickMega(b: Bld) {
    const stage = b.cfg.stage ?? 0;
    const sat = (b.esat ?? b.enet?.sat ?? 0);
    b.wants = stage < MEGA_STAGES.length;
    if (stage >= MEGA_STAGES.length) { b.working = true; b.status = 'ЗАПУЩЕН! Проект «Оверклок» завершён'; return; }
    const st = MEGA_STAGES[stage];
    // стадия закрыта ключом вкладки «Финал»: не принимает материалы и не завершается
    if (!this.megaOpen(b)) { b.working = false; b.status = `Стадия ${stage + 1}/5 «${st.name}» закрыта: нужно исследование «${RESEARCH_BY_ID[st.key]?.name ?? st.key}» (вкладка «Финал»)`; return; }
    const done = Object.keys(st.need).every((id) => this.megaNeed(b, id) <= 0);
    if (done) { b.cfg.stage = stage + 1; b.inBuf = {}; this.onMega(b, stage + 1); return; }
    const got = Object.keys(st.need).reduce((a, id) => a + (b.inBuf[id] ?? 0), 0), all = Object.keys(st.need).reduce((a, id) => a + Math.ceil(st.need[id] * this.env.megaMul()), 0);
    b.working = sat > 0.2;
    b.status = sat < 0.2 ? 'Нет тока (200 кВт) — стройка стоит' : `Стадия ${stage + 1}/5 «${st.name}» · ${Math.floor((got / all) * 100)}%`;
  }

  // ───────── космическая программа (ЦУП) ─────────
  /** Событие миссии: старт (ракета со стола pad) или возвращение с наградой. */
  onSpace: (b: Bld, ev: 'launch' | 'done', m: Mission, pad: Bld | null) => void = () => {};
  /** Сколько ещё нужно предмета id для груза выбранной миссии (0 — не принимает). */
  mccNeed(b: Bld, id: string): number {
    const m = MISSION_BY_ID[b.cfg.mission]; if (!m || (b.cfg.ph ?? 'load') !== 'load') return 0;
    if (m.once && this.env.spaceDone?.(m.id)) return 0;
    if (this.env.researched && !this.env.researched(m.req)) return 0;
    return Math.max(0, (m.payload[id] ?? 0) - (b.inBuf[id] ?? 0));
  }
  /** Ближайший исправный стартовый стол в пределах PAD_RANGE клеток. */
  padFor(b: Bld): Bld | null {
    let best: Bld | null = null, bd = PAD_RANGE;
    for (const p of this.list) { if (p.def.id !== 'launch_pad' || p.hp <= 0) continue; const d = Math.hypot(p.cx - b.cx, p.cz - b.cz); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  private tickMcc(b: Bld, dt: number) {
    const c = b.cfg, m = MISSION_BY_ID[c.mission] as Mission | undefined, sat = b.esat ?? b.enet?.sat ?? 0;
    b.wants = true;
    if (sum(b.outBuf) > 0) this.pushOut(b);
    // «Выгрузить груз» / смена миссии: погруженное уходит в выход ЦУП
    if (c.unload) { for (const [id, n] of Object.entries(b.inBuf)) add(b.outBuf, id, n); b.inBuf = {}; c.unload = 0; if ((c.ph ?? 'load') !== 'load') c.ph = 'load'; }
    const ph = c.ph ?? 'load';
    if (!m) { b.working = false; b.status = 'Выберите миссию в окне ЦУП (F)'; return; }
    if (ph === 'load') {
      const left = Object.entries(m.payload).reduce((a, [id, n]) => a + Math.max(0, n - (b.inBuf[id] ?? 0)), 0), all = Object.values(m.payload).reduce((a, n) => a + n, 0);
      b.working = false;
      if (left > 0) { b.status = `«${m.name}»: погрузка ${Math.floor(((all - left) / all) * 100)}% · подайте груз`; return; }
      const pad = this.padFor(b);
      if (!pad) { b.status = `«${m.name}»: груз готов, но нет стартового стола ближе ${PAD_RANGE} клеток`; return; }
      if (sat < 0.5) { b.status = `«${m.name}»: груз готов, нет тока (40 кВт)`; return; }
      c.ph = 'count'; c.t = COUNTDOWN; c.pad = pad.uid; b.status = `«${m.name}»: обратный отсчёт ${COUNTDOWN} с`; return;
    }
    c.t = (c.t ?? 0) - dt; b.working = true;
    if (ph === 'count') {
      b.status = `«${m.name}»: обратный отсчёт ${Math.max(0, Math.ceil(c.t))} с`;
      if (c.t <= 0) { const pad = this.byUid.get(c.pad) ?? this.padFor(b); b.inBuf = {}; c.ph = 'flight'; c.t = m.flight; this.onSpace(b, 'launch', m, pad ?? null); }
      return;
    }
    if (ph === 'flight') {
      b.status = `«${m.name}»: в полёте · до результата ${Math.max(0, Math.ceil(c.t))} с`;
      if (c.t <= 0) {
        for (const [id, n] of Object.entries(m.reward)) add(b.outBuf, id, n);
        c.ph = 'load'; c.t = 0; c.flights = (c.flights ?? 0) + 1;
        this.onSpace(b, 'done', m, null);
        if (m.once || m.beam) c.mission = null;
      }
    }
  }

  // ───────── износ, аварии, пожары, ремонт ─────────
  private tickWear(b: Bld, dt: number) {
    const mx = maxHp(b.def);
    if (mx <= 0) return;
    const k = b.def.kind;
    if (k !== 'machine' && k !== 'drill' && k !== 'boiler' && k !== 'gen' && k !== 'pump' && k !== 'lab' && k !== 'scrubber') return;
    const boiler = k === 'boiler';
    const load = boiler ? b.load : 1;
    this.damage(b, this.env.wear() * b.oc ** 3 * (boiler ? 1.5 : 1) * load * mx / 100 * dt, 'износ');
    // разгон греет машину; перегрев — авария
    if (b.oc > 1.001) b.heat = Math.min(1, b.heat + (b.oc - 1) * 0.035 * this.env.accident() * dt);
    else b.heat = Math.max(0, b.heat - 0.03 * dt);
    if (b.heat >= 1) { b.heat = 0.35; this.accident(b, 'перегрев от разгона'); return; }
    // изношенный котёл может взорваться
    if (boiler && b.hp > 0 && b.hp < mx * 0.3 && load > 0.2 && this.env.accident() > 0.5) {
      const risk = 0.012 * this.env.accident() * (1 - b.hp / (mx * 0.3));
      if (this.rnd() < risk * dt) this.explode(b);
    }
  }
  /** Авария: тяжёлое повреждение и, возможно, пожар. */
  accident(b: Bld, why: string) {
    if (b.def.kind === 'boiler' && this.env.accident() > 0.5) { this.explode(b); return; }
    this.damage(b, maxHp(b.def) * 0.5, why);
    if (this.env.accident() > 0.5 && this.rnd() < 0.5) this.ignite(b);
  }
  /** Взрыв котла: ломает сам котёл, бьёт и поджигает соседей. */
  explode(b: Bld) {
    const R = 3.6;
    b.hp = 0; b.heat = 0; b.fuel = 0; b.fuelBuf = {}; b.working = false;
    this.onBreak(b, 'взрыв котла');
    for (const o of this.list) {
      if (o === b || Math.abs(o.lvl - b.lvl) > 1) continue;
      const d = Math.hypot(o.cx - b.cx, o.cz - b.cz) - Math.max(o.w, o.d) / 2;
      if (d > R) continue;
      const k = 1 - Math.max(0, d) / R;
      this.damage(o, maxHp(o.def) * 0.7 * k, 'взрыв котла по соседству');
      if (d < 2.2 && this.rnd() < 0.55 * k + 0.15) this.ignite(o);
    }
    this.ignite(b);
    this.onExplode(b.cx, b.y + 1, b.cz, 1);
  }
  /** Поджечь постройку (камень, сталь, трубы и столбы не горят). */
  ignite(b: Bld) {
    const id = b.def.id;
    if (maxHp(b.def) <= 0 || b.town || id === 'wall_stone' || id === 'wall_steel' || b.def.kind === 'pipe' || b.def.kind === 'fpipe' || b.def.kind === 'pole') return;
    if (b.fire <= 0) b.fire = 14 + this.rnd() * 10;
  }
  extinguish(b: Bld) { b.fire = 0; }
  private tickFire(b: Bld, dt: number) {
    b.fire = Math.max(0, b.fire - dt);
    this.damage(b, maxHp(b.def) * 0.045 * dt, 'пожар');
    // огонь перекидывается на соседние клетки
    if (this.rnd() < 0.05 * dt * Math.max(0.3, this.env.accident())) {
      const [dx, dz] = DIRS[Math.floor(this.rnd() * 4)];
      const n = this.at(b.x + (dx > 0 ? b.w : dx < 0 ? -1 : Math.floor(this.rnd() * b.w)), b.z + (dz > 0 ? b.d : dz < 0 ? -1 : Math.floor(this.rnd() * b.d)), b.lvl);
      if (n && n !== b && n.hp > 0) this.ignite(n);
    }
    if (b.hp <= 0 && b.fire > 2) b.fire = 2; // сгорело — догорает
  }
  /** Нанести урон постройке. */
  damage(b: Bld, amount: number, why: string) {
    if (amount <= 0 || b.hp <= 0 || maxHp(b.def) <= 0 || b.town) return;
    b.hp = Math.max(0, b.hp - amount);
    if (b.hp <= 0) { b.working = false; this.onBreak(b, why); }
  }
  /** Починить на amount единиц прочности. */
  repair(b: Bld, amount: number) { b.hp = Math.min(maxHp(b.def), b.hp + amount); if (b.hp > 0) b.fire = 0; }
  /** Сколько комплектов запчастей нужно до полной прочности (1 комплект = 25%). */
  partsNeeded(b: Bld): number { const mx = maxHp(b.def); return mx > 0 && b.hp < mx ? Math.ceil(((mx - b.hp) / mx) / 0.25 - 1e-6) : 0; }
  /** Повернуть голову турели на угол (рад). */
  aim(b: Bld, ang: number) { if (!b.spinH) return; b.spinA = ang; b.spinH.pool.set(b.spinH, this.spinMatrix(b)); }

  // ───────── рендер ─────────
  render(dt: number, alpha: number, cam: THREE.Vector3) {
    this.workT += dt;
    this.beltMat.map!.offset.y -= dt * 1.6 * 2;
    this.updateLinkMesh();
    for (const p of this.itemPools.values()) p.n = 0;
    for (const p of this.asmPools.values()) p.n = 0;
    for (const b of this.list) {
      const near = Math.abs(b.cx - cam.x) < 90 && Math.abs(b.cz - cam.z) < 90;
      // анимации машин
      if (b.glowH && b.glowOn !== b.working) { b.glowOn = b.working; b.glowH.pool.set(b.glowH, this.glowMatrix(b, b.working)); }
      const st = b.working ? 1 : 0;
      if (b.vst !== st) { b.vst = st; for (const h of b.h) h.pool.setState(h, st); if (b.spinH) b.spinH.pool.setState(b.spinH, st); if (b.animH) for (const h of b.animH) h.pool.setState(h, st); }
      if (near && (b.fire > 0 || (b.hp < maxHp(b.def) * 0.35 && maxHp(b.def) > 0))) {
        b.smokeT -= dt;
        if (b.smokeT <= 0) { b.smokeT = b.fire > 0 ? 0.08 : 0.5 + Math.random() * 0.4; this.onDamaged(b); }
      }
      if (b.dynH) {
        const dx = Math.abs(b.cx - cam.x), dz = Math.abs(b.cz - cam.z), close = dx < 70 && dz < 70, far = dx < 170 && dz < 170;
        const pts = b.def.ctl!.parts;
        if (far) for (let i = 0; i < pts.length; i++) if (close || pts[i].far) b.dynH[i].pool.set(b.dynH[i], this.dynMatrix(b, pts[i], this.workT));
        this.screens(b, dt, dx < 34 && dz < 34);
        if (b.def.ctl!.link) { b.penT = (b.penT ?? 0) - dt; if (b.penT <= 0) { b.penT = 1; this.penstock(b); } }
        const vp = b.def.ctl!.vapor;
        if (vp && b.working && far) { b.fxT = (b.fxT ?? 0) - dt; if (b.fxT <= 0) { b.fxT = 0.35; for (const v of vp) { const [x, y, z] = this.localPoint(b, v); this.onVapor(x, y, z); } } }
      }
      if (near && b.spinH && b.working && b.def.spin!.speed) { b.spinA += dt * b.def.spin!.speed; b.spinH.pool.set(b.spinH, this.spinMatrix(b)); }
      // видимая сборка: модельные кран/роботы прячутся — их место занимает оснастка, которая собирает изделие
      const asmOn = !!(b.animH && b.working && b.started && b.recipe && rigFor(b.def.id, machineOf(b.def)) && Math.abs(b.cx - cam.x) < 60 && Math.abs(b.cz - cam.z) < 60);
      if (b.animH && asmOn) { if (!b.animHid) { b.animHid = true; _m.makeScale(0, 0, 0); for (const h of b.animH) h.pool.set(h, _m); } }
      else if (b.animH && b.animHid) { b.animHid = false; const an = b.def.anims!; for (let i = 0; i < an.length; i++) b.animH[i].pool.set(b.animH[i], this.partMatrix(b, an[i], 0, 0)); }
      if (near && b.animH && b.working && !asmOn) {
        b.animT = (b.animT ?? 0) + dt;
        const an = b.def.anims!;
        const dr = DRIVE[machineOf(b.def)] as ((p: number) => number) | undefined;
        for (let i = 0; i < an.length; i++) b.animH[i].pool.set(b.animH[i], this.partMatrix(b, an[i], b.animT * an[i].speed, b.animT, dr && an[i].move && i === 0 ? (b.started ? dr(b.progress) : 0) : undefined));
      }
      // видимое производство: изделие внутри машины по ходу цикла рецепта
      if (b.working && b.started && b.recipe && (b.def.kind === 'machine' || b.def.kind === 'lab') && Math.abs(b.cx - cam.x) < 60 && Math.abs(b.cz - cam.z) < 60) this.workVisual(b, alpha);
      if (b.working && b.def.smoke) {
        b.smokeT -= dt;
        if (b.smokeT <= 0) {
          b.smokeT = 0.32 + Math.random() * 0.2;
          if (near) for (const [lx, ly, lz] of b.def.smoke) {
            const th = b.rot * Math.PI / 2;
            this.onSmoke(b.cx + lx * Math.cos(th) + lz * Math.sin(th), b.y + ly, b.cz - lx * Math.sin(th) + lz * Math.cos(th), b.def.kind !== 'boiler');
          }
        }
      }
      if (near && dt > 0) this.machineFx(b, dt);
      // предметы на ленте видно дальше, чем анимации машин (130 м от камеры)
      if (b.def.kind !== 'belt' || !b.items.length || Math.abs(b.cx - cam.x) > 130 || Math.abs(b.cz - cam.z) > 130) continue;
      const th = b.rot * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th);
      for (const it of b.items) {
        const p = it.pp + (it.p - it.pp) * alpha;
        const [lx, lz] = beltPath(b.shape, Math.min(1, p));
        const def = ITEMS[it.id], pool = this.itemPools.get(itemModelKind(def?.icon.kind ?? 'box')) ?? this.itemPools.get('box')!;
        if (pool.n >= pool.main.instanceMatrix.count && !this.growItems(pool)) continue;
        _q.setFromAxisAngle(_yAxis, th + (b.shape === 'S' ? 0 : (b.shape === 'L' ? -1 : 1) * (1 - p) * Math.PI / 2));
        _m.compose(_p.set(b.cx + lx * cs + lz * sn, b.y + 0.48, b.cz - lx * sn + lz * cs), _q, _s.set(1.25, 1.25, 1.25));
        const i = pool.n++;
        pool.main.setMatrixAt(i, _m); pool.acc.setMatrixAt(i, _m);
        const c = def?.icon.c ?? [255, 0, 255], c2 = def?.icon.c2 ?? [Math.min(255, c[0] * 1.35 + 20), Math.min(255, c[1] * 1.35 + 20), Math.min(255, c[2] * 1.35 + 20)];
        pool.main.instanceColor!.setXYZ(i, (c[0] / 255) ** 2.2, (c[1] / 255) ** 2.2, (c[2] / 255) ** 2.2);
        pool.acc.instanceColor!.setXYZ(i, (c2[0] / 255) ** 2.2, (c2[1] / 255) ** 2.2, (c2[2] / 255) ** 2.2);
      }
    }
    for (const p of this.itemPools.values()) for (const m of [p.main, p.acc]) {
      if (m.count === 0 && p.n === 0) continue;
      m.count = p.n; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true;
    }
    for (const p of this.asmPools.values()) {
      if (p.m.count === 0 && p.n === 0) continue;
      p.m.count = p.n; p.m.visible = p.n > 0; p.m.instanceMatrix.needsUpdate = true; if (p.m.instanceColor) p.m.instanceColor.needsUpdate = true;
    }
  }

  /** Предмет в кадр (конвейер, машины): пул по виду модели, цвет предмета, нагрев — светящийся оранжевый. */
  private pushItem(id: string, m: THREE.Matrix4, heat = 0) {
    const def = ITEMS[id], pool = this.itemPools.get(itemModelKind(def?.icon.kind ?? 'box')) ?? this.itemPools.get('box')!;
    if (pool.n >= pool.main.instanceMatrix.count && !this.growItems(pool)) return;
    const i = pool.n++;
    pool.main.setMatrixAt(i, m); pool.acc.setMatrixAt(i, m);
    const c = def?.icon.c ?? [255, 0, 255], c2 = def?.icon.c2 ?? [Math.min(255, c[0] * 1.35 + 20), Math.min(255, c[1] * 1.35 + 20), Math.min(255, c[2] * 1.35 + 20)];
    const hr = 2.4, hg = 0.75 + 0.6 * heat, hb = 0.12;
    const set = (im: THREE.InstancedMesh, cc: number[]) => im.instanceColor!.setXYZ(i, (cc[0] / 255) ** 2.2 * (1 - heat) + hr * heat, (cc[1] / 255) ** 2.2 * (1 - heat) + hg * heat * heat, (cc[2] / 255) ** 2.2 * (1 - heat) + hb * heat);
    set(pool.main, c); set(pool.acc, c2);
  }
  private workT = 0;
  // ───────── видимая сборка (game/assembly.ts): пулы деталей и оснастки ─────────
  private asmPools = new Map<string, { m: THREE.InstancedMesh; n: number; heat: boolean }>();
  private asmPool(key: string, geo: () => THREE.BufferGeometry, heat: boolean) {
    let p = this.asmPools.get(key);
    if (!p) {
      const m = new THREE.InstancedMesh(geo(), heat ? this.itemMat : this.bmat, 96);
      m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = this.shadows; m.receiveShadow = true; m.setColorAt(0, _c.set(0xffffff));
      this.scene.add(m); p = { m, n: 0, heat }; this.asmPools.set(key, p);
    }
    return p;
  }
  /** Пул и линейный цвет для (вид детали, часть, цвет, горячая?) — без строк каждый кадр. */
  private asmCache = new Map<string, Map<number, { pool: { m: THREE.InstancedMesh; n: number; heat: boolean }; r: number; g: number; b: number }>>();
  private asmEntry(kind: string, part: 'm' | 'a', hex: number, heat: boolean) {
    const k1 = kind + part + (heat ? 'h' : '');
    let m = this.asmCache.get(k1); if (!m) { m = new Map(); this.asmCache.set(k1, m); }
    let e = m.get(hex);
    if (!e) {
      const cl = baseClass(hex), lin = (v: number) => (v / 255) ** 2.2;
      e = { pool: this.asmPool(heat ? 'h|' + kind + '|' + part : kind + '|' + part + '|' + cl, () => partGeo(kind, part, cl), heat), r: lin((hex >> 16) & 255), g: lin((hex >> 8) & 255), b: lin(hex & 255) };
      m.set(hex, e);
    }
    return e;
  }
  private asmPutP(p: { m: THREE.InstancedMesh; n: number }, mat: THREE.Matrix4, r: number, g: number, bl: number) {
    if (p.n >= 96) return;
    const i = p.n++;
    p.m.setMatrixAt(i, mat); p.m.setColorAt(i, _c.setRGB(r, g, bl));
  }
  private asmPut(key: string, geo: () => THREE.BufferGeometry, heat: boolean, mat: THREE.Matrix4, r: number, g: number, bl: number) {
    const p = this.asmPool(key, geo, heat);
    if (p.n >= 96) return;
    const i = p.n++;
    p.m.setMatrixAt(i, mat); p.m.setColorAt(i, _c.setRGB(r, g, bl));
  }
  private asmBase = new THREE.Matrix4(); private asmLoc = new THREE.Matrix4(); private asmE = new THREE.Euler(); private asmQ = new THREE.Quaternion(); private asmV = new THREE.Vector3(); private asmS = new THREE.Vector3();
  private asmO: AsmOut | null = null; private asmB: Bld | null = null;
  /** Заранее создать пулы видимой сборки (обычный, горячий, оснастка) — чтобы их шейдеры собрались при входе в мир. */
  prewarm() {
    this.asmEntry('sheet', 'm', 0x8a929c, false); this.asmEntry('sheet', 'm', 0x8a929c, true);
    this.asmPool('rig|crane_bridge', () => rigGeo('crane_bridge'), false);
  }
  private asmOut(b: Bld): AsmOut {
    // один и тот же объект на все кадры: меняется только постройка (без мусора для сборщика)
    this.asmB = b; this.asmBase.copy(this.baseMatrix(b));
    if (this.asmO) return this.asmO;
    const base = this.asmBase, loc = this.asmLoc, e = this.asmE, q = this.asmQ, v = this.asmV, sc = this.asmS;
    const cur = () => this.asmB!;
    const mat = (x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) => {
      e.set(rx, ry, rz, 'YXZ'); q.setFromEuler(e); loc.compose(v.set(x, y, z), q, sc.set(sx, sy, sz));
      return loc.premultiply(base);
    };
    return this.asmO = {
      part: (kind, x, y, z, rx, ry, rz, sx, sy, sz, c, c2, glow) => {
        const m = mat(x, y, z, rx, ry, rz, sx, sy, sz);
        for (let pi = 0; pi < 2; pi++) {
          const hex = pi ? c2 : c, part: 'm' | 'a' = pi ? 'a' : 'm';
          const e = this.asmEntry(kind, part, hex, glow !== 0 && Math.abs(glow) > 0.02);
          const r = e.r, g = e.g, bl = e.b;
          if (glow < -0.02) { const k = -glow, w = 0.55; this.asmPutP(e.pool, m, (r * (1 - w) + w) * (1 + k * 1.3), (g * (1 - w) + 0.92 * w) * (1 + k * 1.3), (bl * (1 - w) + 0.7 * w) * (1 + k * 1.3)); }
          else if (glow > 0.02) this.asmPutP(e.pool, m, r * (1 - glow) + 2.4 * glow, g * (1 - glow) + (0.75 + 0.6 * glow) * glow * glow, bl * (1 - glow) + 0.12 * glow);
          else this.asmPutP(e.pool, m, r, g, bl);
        }
      },
      rig: (kind, x, y, z, rx, ry, rz, sx, sy, sz) => this.asmPut('rig|' + kind, () => rigGeo(kind), false, mat(x, y, z, rx, ry, rz, sx, sy, sz), 1, 1, 1),
      fx: (k, x, y, z) => { const bb = cur(), th = bb.rot * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th); this.onFx(k, bb.cx + x * cs + z * sn, bb.y + y, bb.cz - x * sn + z * cs); },
    };
  }
  /** Видимое производство (game/workvis.ts): предметы рецепта внутри машины по ходу цикла. */
  private workVisual(b: Bld, _alpha: number) {
    const r = RECIPE[b.recipe!];
    if (!r) return;
    const th = b.rot * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th);
    const push: Push = (id, x, y, z, ry, sx, sy, sz, heat = 0, rx = 0) => {
      if (sx < 0.01) return;
      _e.set(rx, th + ry, 0, 'YXZ'); _q.setFromEuler(_e);
      _m.compose(_p.set(b.cx + x * cs + z * sn, b.y + y, b.cz - x * sn + z * cs), _q, _s.set(sx * 1.45, sy * 1.45, sz * 1.45));
      this.pushItem(baseOf(id), _m, heat);
    };
    const mk = machineOf(b.def), p = Math.min(1, b.progress);
    const rig = rigFor(b.def.id, mk);
    if (rig) { const lp = b.lastP ?? p; b.lastP = p; runAssembly({ rig, out: r.outputs[0][0], ins: r.inputs.map((x) => x[0]), p, lp: lp > p ? 0 : lp, t: this.workT + b.uid }, this.asmOut(b)); return; }
    workProc(mk)({ def: b.def, p, ins: r.inputs.map((x) => x[0]), outs: r.outputs.map((x) => x[0]), t: this.workT + b.uid, push });
    // события процесса: удар пресса, стружка, сварка, опилки, пыль — по ходу цикла
    const lp = b.lastP ?? p; b.lastP = p;
    const at = (lx: number, ly: number, lz: number, k: 'spark' | 'dust' | 'steam') => this.onFx(k, b.cx + lx * cs + lz * sn, b.y + ly, b.cz - lx * sn + lz * cs);
    const cross = (x: number) => lp < x && p >= x;
    if (mk === 'press') { if (cross(0.5)) { for (let i = 0; i < 3; i++) at(0, 0.9, 0.1, 'spark'); at(0, 0.95, 0.1, 'steam'); } }
    else if (mk === 'lathe') { if (p > 0.2 && p < 0.85 && Math.random() < 0.25) at(0.1 + (p - 0.5) * 0.6, 1.02, 0.12, 'spark'); }
    else if (mk === 'assembler') { if (p > 0.55 && p < 0.72 && Math.random() < 0.35) at((Math.random() - 0.5) * 0.3, 1.2, 0.2, 'spark'); }
    else if (mk === 'sawmill' || mk === 'carpentry') { if (p > 0.15 && p < 0.9 && Math.random() < 0.3) at(0, 1.05, 0.0, 'dust'); }
    else if (mk === 'crusher' || mk === 'mill' || mk === 'quarry') { if (Math.random() < 0.2) at(0, 0.4, b.d / 2, 'dust'); }
  }

  /** Живые эффекты рядом с игроком: пар над паровыми машинами и стыками труб, искры электрических, угли печей, пыль буров. */
  private machineFx(b: Bld, dt: number) {
    const d = b.def;
    if (d.kind === 'pipe') {
      // редкие струйки пара из стыков работающей сети
      if (!b.net || b.net.supply <= 0) return;
      b.fxT = (b.fxT ?? Math.random() * 12) - dt;
      if (b.fxT <= 0) { b.fxT = 8 + Math.random() * 14; this.onFx('steam', b.cx + (Math.random() - 0.5) * 0.3, b.y + 0.85, b.cz + (Math.random() - 0.5) * 0.3); }
      return;
    }
    if (!b.working) return;
    const kind = d.power === 'steam' || d.kind === 'boiler' ? 'steam' : d.kind === 'drill' ? 'dust' : d.power === 'elec' && (d.kind === 'machine' || d.kind === 'gen') ? 'spark' : d.power === 'fuel' && d.glow && d.smoke ? 'ember' : null;
    if (!kind) return;
    b.fxT = (b.fxT ?? Math.random() * 2) - dt;
    if (b.fxT > 0) return;
    const th = b.rot * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th);
    const at = (lx: number, ly: number, lz: number) => this.onFx(kind, b.cx + lx * cs + lz * sn, b.y + ly, b.cz - lx * sn + lz * cs);
    const rx = (Math.random() - 0.5) * b.w * 0.6, rz = (Math.random() - 0.5) * b.d * 0.6;
    if (kind === 'steam') { b.fxT = d.kind === 'boiler' ? 0.5 + Math.random() * 0.9 : 1.1 + Math.random() * 1.6; at(rx, d.height * (0.75 + Math.random() * 0.2), rz); }
    else if (kind === 'dust') { b.fxT = 0.5 + Math.random() * 0.6; at((Math.random() - 0.5) * b.w, 0.15, b.d / 2 + 0.1); }
    else if (kind === 'spark') { b.fxT = 2.5 + Math.random() * 4; at((Math.random() < 0.5 ? -1 : 1) * b.w * 0.45, d.height * (0.3 + Math.random() * 0.4), rz); }
    else { b.fxT = 0.35 + Math.random() * 0.5; const s = d.smoke![0]; at(s[0], s[1] + 0.1, s[2]); }
  }

  // ───────── сохранение ─────────
  serialize(): unknown[] {
    this.saveFluid();
    return this.list.filter((b) => !b.town).map((b) => this.rowOf(b));
  }
  /** Одна постройка в формате сохранения: [id, x, z, rot, поля]. */
  rowOf(b: Bld): [string, number, number, number, Record<string, unknown>] {
    {
      const e: Record<string, unknown> = {};
      if (b.recipe) e.r = b.recipe;
      if (sum(b.inBuf)) e.i = b.inBuf;
      if (sum(b.outBuf)) e.o = b.outBuf;
      if (sum(b.fuelBuf)) e.f = b.fuelBuf;
      if (b.fuel > 0) e.fu = +b.fuel.toFixed(2);
      if (b.progress > 0) e.p = +b.progress.toFixed(3);
      if (b.started) e.s = 1;
      if (b.items.length) e.it = b.items.map((i) => [i.id, +i.p.toFixed(3)]);
      if (b.outOn) e.on = 1;
      if (b.oc !== 1) e.oc = b.oc;
      if (b.lvl) e.l = b.lvl;
      if (b.workers.length) e.w = b.workers;
      if (b.mods.length) e.m = b.mods;
      if (b.filter) e.fi = b.filter;
      if (Object.keys(b.cfg).length) e.cf = b.cfg;
      if (b.stored > 0) e.st = Math.round(b.stored);
      if (b.flAmt > 0.5 && b.flType) { e.fa = Math.round(b.flAmt); e.ft = b.flType; }
      if (b.cnt) e.cn = b.cnt;
      if (b.sigIn.length) e.si = b.sigIn.map((u) => { const s = this.byUid.get(u); return s ? [s.x, s.z, s.lvl] : null; }).filter(Boolean);
      if (b.def.kind === 'floor' || this.perched(b)) e.y = b.y;
      if (b.hp < maxHp(b.def)) e.hp = +b.hp.toFixed(1);
      if (b.fire > 0) e.fr = +b.fire.toFixed(1);
      if (b.heat > 0.01) e.ht = +b.heat.toFixed(3);
      return [b.def.id, b.x, b.z, b.rot, e];
    }
  }

  // ───────── мультиплеер: применение чужого состояния на месте ─────────
  private loadRow(row: [string, number, number, number, Record<string, any>]): Bld | null {
    const [id, x, z, rot, e] = row, def = BUILDINGS[id];
    if (!def) return null;
    const lvl = e.l ?? 0;
    const c = this.check(def, x, z, rot, lvl);
    const b = this.place(def, x, z, rot, {
      ore: c.ore, oreN: c.oreN,
      recipe: e.r && RECIPE[e.r] ? e.r : null, inBuf: e.i ?? {}, outBuf: e.o ?? {}, fuelBuf: e.f ?? {}, fuel: e.fu ?? 0,
      progress: e.p ?? 0, started: !!e.s, outOn: !!e.on, workers: e.w ?? [], mods: e.m ?? [], filter: e.fi ?? null, cfg: e.cf ?? {}, stored: e.st ?? 0, flAmt: e.fa ?? 0, flType: e.ft ?? null, cnt: e.cn ?? 0, oc: e.oc ?? 1,
      items: (e.it ?? []).filter((i: [string, number]) => ITEMS[i[0]]).map((i: [string, number]) => ({ id: i[0], p: i[1], pp: i[1] })),
      ...(e.y !== undefined ? { y: e.y } : {}),
      ...(e.hp !== undefined ? { hp: e.hp } : {}), fire: e.fr ?? 0, heat: e.ht ?? 0,
    }, lvl);
    if (b && e.si) for (const [sx, sz, sl] of e.si) { const src = this.at(sx, sz, sl); if (src) b.sigIn.push(src.uid); }
    return b;
  }
  /** Переписать динамику постройки из строки сохранения (без пересоздания модели). */
  private patch(b: Bld, e: Record<string, any>) {
    b.recipe = e.r && RECIPE[e.r] ? e.r : null;
    b.inBuf = e.i ?? {}; b.outBuf = e.o ?? {}; b.fuelBuf = e.f ?? {}; b.fuel = e.fu ?? 0;
    b.progress = e.p ?? 0; b.started = !!e.s; b.outOn = !!e.on; b.oc = e.oc ?? 1;
    b.mods = e.m ?? []; b.filter = e.fi ?? null; b.cfg = e.cf ?? {}; b.cnt = e.cn ?? 0;
    if (b.def.kind !== 'battery') b.stored = e.st ?? 0;
    b.items = (e.it ?? []).filter((i: [string, number]) => ITEMS[i[0]]).map((i: [string, number]) => ({ id: i[0], p: i[1], pp: i[1] }));
    b.hp = e.hp ?? maxHp(b.def); b.fire = e.fr ?? 0; b.heat = e.ht ?? 0;
    if (e.si) { b.sigIn = []; for (const [sx, sz, sl] of e.si) { const src = this.at(sx, sz, sl); if (src) b.sigIn.push(src.uid); } }
    else if (b.sigIn.length) b.sigIn = [];
  }
  static rowKey(id: string, x: number, z: number, l: number) { return `${id}|${x}|${z}|${l}`; }
  /** Одна постройка от другого игрока: создать, заменить или обновить. Возвращает true, если поменялся состав. */
  applyRow(row: [string, number, number, number, Record<string, any>]): boolean {
    const [id, x, z, rot, e] = row, lvl = e.l ?? 0;
    // перекрытие и постройка на нём стоят в одной клетке одного этажа — это разные «слои»
    const deck = BUILDINGS[id]?.kind === 'floor';
    const cur = this.list.find((b) => !b.town && b.x === x && b.z === z && b.lvl === lvl && (b.def.kind === 'floor') === deck);
    if (cur && cur.def.id === id && cur.rot === rot) {
      const w0 = cur.workers.join();
      this.patch(cur, e); cur.workers = e.w ?? [];
      return w0 !== cur.workers.join();
    }
    if (cur) this.remove(cur);
    return !!this.loadRow(row) || !!cur;
  }
  /** Снимок завода от хоста: лишнее убрать, недостающее поставить, остальное обновить на месте. */
  applyRows(rows: [string, number, number, number, Record<string, any>][], keep: (key: string, b?: Bld) => boolean): boolean {
    const want = new Map<string, (typeof rows)[number]>();
    for (const r of rows) want.set(Factory.rowKey(r[0], r[1], r[2], r[4]?.l ?? 0) + '|' + r[3], r);
    let changed = false;
    for (const b of this.list.slice()) {
      if (b.town) continue;
      const k = Factory.rowKey(b.def.id, b.x, b.z, b.lvl) + '|' + b.rot, r = want.get(k);
      if (!r) { if (!keep(k, b)) { this.remove(b); changed = true; } continue; }
      want.delete(k);
      if (keep(k, b)) continue;
      const w0 = b.workers.join();
      this.patch(b, r[4]); b.workers = r[4].w ?? [];
      if (w0 !== b.workers.join()) changed = true;
    }
    const rest = [...want.entries()].sort((a, b) => (a[1][4]?.l ?? 0) - (b[1][4]?.l ?? 0) || (BUILDINGS[a[1][0]]?.kind === 'floor' ? -1 : 0) - (BUILDINGS[b[1][0]]?.kind === 'floor' ? -1 : 0));
    for (const [k, r] of rest) { if (keep(k)) continue; if (this.loadRow(r)) changed = true; }
    if (changed) this.linksDirty = true;
    return changed;
  }
  load(data: unknown[]) {
    const rows = (data as [string, number, number, number, Record<string, any>][]).slice().sort((a, b) => (a[4]?.l ?? 0) - (b[4]?.l ?? 0) || (BUILDINGS[a[0]]?.kind === 'floor' ? -1 : 0) - (BUILDINGS[b[0]]?.kind === 'floor' ? -1 : 0));
    const pend: [Bld, [number, number, number][]][] = [];
    for (const row of rows) {
      const [id, x, z, rot, e] = row, def = BUILDINGS[id];
      if (!def) continue;
      const lvl = e.l ?? 0;
      const c = this.check(def, x, z, rot, lvl);
      const b = this.place(def, x, z, rot, {
        ore: c.ore, oreN: c.oreN,
        recipe: e.r && RECIPE[e.r] ? e.r : null, inBuf: e.i ?? {}, outBuf: e.o ?? {}, fuelBuf: e.f ?? {}, fuel: e.fu ?? 0,
        progress: e.p ?? 0, started: !!e.s, outOn: !!e.on, workers: e.w ?? [], mods: e.m ?? [], filter: e.fi ?? null, cfg: e.cf ?? {}, stored: e.st ?? 0, flAmt: e.fa ?? 0, flType: e.ft ?? null, cnt: e.cn ?? 0, oc: e.oc ?? 1,
        items: (e.it ?? []).filter((i: [string, number]) => ITEMS[i[0]]).map((i: [string, number]) => ({ id: i[0], p: i[1], pp: i[1] })),
        ...(e.y !== undefined ? { y: e.y } : {}),
        ...(e.hp !== undefined ? { hp: e.hp } : {}), fire: e.fr ?? 0, heat: e.ht ?? 0,
      }, lvl);
      if (b && e.si) pend.push([b, e.si]);
    }
    // сигнальные связи хранятся координатами источников
    for (const [b, si] of pend) for (const [x, z, l] of si) { const src = this.at(x, z, l); if (src) b.sigIn.push(src.uid); }
    this.repairDecks();
    this.linksDirty = true;
  }
  /** Постройки этажа без плиты под собой (плиты терялись в мультиплеере) — вернуть плиты на место. */
  repairDecks(): number {
    let n = 0;
    for (const b of this.list.slice()) {
      if (b.lvl < 1 || b.town || b.def.kind === 'floor' || b.def.kind === 'pipe') continue; // трубы бывают «в воздухе» — на трубе или машине
      for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
        if (this.deckAt(b.x + i, b.z + j, b.lvl)) continue;
        if (this.place(BUILDINGS.floor, b.x + i, b.z + j, 0, { y: Math.round((b.y - 0.01) * 100) / 100 }, b.lvl)) n++;
      }
    }
    return n;
  }

  dispose() {
    for (const m of [this.wireMesh, this.linkMesh]) if (m) { this.scene.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
    for (const p of this.itemPools.values()) for (const m of [p.main, p.acc]) { this.scene.remove(m); m.dispose(); }
    for (const p of this.asmPools.values()) { this.scene.remove(p.m); p.m.dispose(); }
    this.asmPools.clear(); this.asmCache.clear();
    this.itemMat.map?.dispose(); this.itemMat.dispose();
    this.beltMat.map?.dispose(); this.beltMat.dispose(); this.glowMat.dispose();
  }
}
