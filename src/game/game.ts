// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Игровая сессия: сцена, игрок, камера, добыча, симуляция, автосейв.
import * as THREE from 'three';
import { Loop, Scope, Input, Profiler, Systems, Schedule, readGamepad, type PadState, sweepScene, gpuMemory, markShared, AutoQuality, fitView, pixelRatioFor, warmup } from '@n1ks/engine';
import { WorldGen, BIOME_NAMES, WATER_LEVEL, Tile } from '../world/gen';
import { ChunkManager, type WorldNode } from '../world/chunks';
import { Sky } from '../render/sky';
import { Character, LOOK_OPTIONS } from '../render/character';
import { el } from '../ui/hud';
import { Creatures, CREATURES } from './creatures';
import { Market } from './market';
import { DIFFICULTIES } from '../save/db';
import { MEGA_STAGES } from '../data/mega';
import { rulesFor, type Rules } from '../core/rules';
import { OUTFIT_ERA, markEra } from '../core/achievements';
import { CHALLENGES, CHAL_BY_ID, chalBase, tickChallenges, medals, giveMedal, type ChalCtx, type ChalState } from './challenges';
import { BlueprintMode, capture, loadLibrary, saveLibrary, bpCost } from './blueprint';
import { CharFx } from '../render/charfx';
import { SmokeFx } from '../render/smoke';
import { Post } from '../render/post';
import { GrassField } from '../world/grass';
import { ACHIEVEMENTS, achDone, achUnlock, type AchCtx } from '../core/achievements';
import { GeoBuilder } from '../render/geo';
import { Weather } from './weather';
import { Atmos, nightAt, WX_NAMES } from './atmos';
const WX_LABEL = Object.fromEntries(WX_NAMES.map(([k, n]) => [k, n.toLowerCase()])) as Record<string, string>;
import { Snowfall, makeSnowU } from '../menu3d/nature';
import { WindAmbience } from '../audio/ambience';
import { Transport, VEHICLES } from './transport';
import { MarketPanel } from '../ui/market';
import { maxHp } from '../data/buildings';
import { NODES } from '../data/nodes';
import { ITEMS, itemIcon, type ItemDef } from '../data/items';
import { FLUIDS } from '../data/fluids';
import { PACK_BONUS } from '../data/ext/content/pack'; // упаковка (пакет «Контент»)
import { Inventory, HOTBAR } from './inventory';
import { Hud } from '../ui/hud';
import { audio } from '../audio/audio';
import { settings, saveSettings, keyName, PRESETS, PRESET_ORDER, autoState, curGfx, type Level, type Gfx } from '../core/settings';
import { putWorld, type WorldSave, type WorldState } from '../save/db';
import { angleLerp, clamp } from '../core/util';
import { Factory, sum, slotsOf, type Bld } from './factory';
import { BLD_U, makeEnvMap, sharedBldMat, sharedCharMat } from '../render/bldmat';
import { TERRAIN_U, WIND_U } from '../render/terrainmat';
import { BuildMode, BUILD_RANGE } from './build';
import { wikiLink, BuildMenu, MachinePanel } from '../ui/panels';
import { DIR_NAMES, type BDef } from '../data/buildings';
import { RECIPE, type Stack } from '../data/recipes';
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
import { RESEARCH, RESEARCH_BY_ID, START_BUILDINGS, START_RECIPES, type Sci, type ResearchDef, type Bonus } from '../data/research';
import { ResearchPanel } from '../ui/panels';
import { PlantConsole } from '../ui/console';
import { RocketFx } from '../render/rocket';
import { modHooks } from '../mods/loader';
import type { ModCtx } from '../mods/api';
import { MISSIONS } from '../data/space';
import { BASE_SLOTS } from './inventory';
import { QUESTS, newStats, type Stats } from './quests';
import { Minimap, BigMap, type Marker, mapExtras } from '../ui/map';
import { Wiki } from '../ui/wiki';
import { Pollution } from './pollution';
import { Workers, ROLES, HUT_CAP, type Role } from './workers';
import { TownGen, buildTownMesh, type Town } from '../world/towns';
import { BUILDINGS } from '../data/buildings';
import { hash2 } from '../core/util';
import { MpLink } from '../net/link';
// пакет «Мир»: места (руины, заводы, метеориты), чертежи, сканер руд, чистота и истощение залежей
import { Sites, SITE_NAMES, type Site, type Cache } from './sites';
import { Deposits, PURITY } from './deposits';
import { RUIN_RECIPES, WORLD_START_RECIPES } from '../data/ext/world';
import type { MpSession, Hello } from '../net/mp';

export interface Contract { item: string; qty: number; got: number; reward: number; until: number }
/** Что может требовать город (промежуточные и сложные товары). */
const DEMANDABLE = ['plank', 'stone_brick', 'brick', 'charcoal', 'iron_ingot', 'copper_ingot', 'tin_ingot', 'bronze_ingot', 'iron_plate', 'copper_plate', 'bronze_plate', 'iron_rod', 'copper_pipe', 'gear', 'iron_gear', 'frame', 'mechanism', 'boiler_unit', 'salt', 'resin'];

const TICK = 1 / 20;            // фиксированный шаг симуляции
const DAY_SECONDS = 24 * 60;    // длительность суток
const REACH = 3.4;
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _c = new THREE.Color(), _c2 = new THREE.Color();

interface Particle { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; rot: number; smoke: boolean }

const SANDBOX_MONEY = 999_999_999;
const _fxA = new THREE.Vector3(), _fxB = new THREE.Vector3();

/** Карта отражений одна на рендерер (переживает выход в меню и новый мир). */
const ENV = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
const envFor = (r: THREE.WebGLRenderer) => { let t = ENV.get(r); if (!t) { t = markShared(makeEnvMap(r)); ENV.set(r, t); } /* N1ks Engine: общая для всех миров — уборка не трогает */ return t; };

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1400);
  readonly chunks: ChunkManager;
  readonly sky: Sky;
  readonly hud: Hud;
  readonly inv: Inventory;
  private char: Character;
  private ring: THREE.Mesh;
  private parts: THREE.InstancedMesh;
  private plist: Particle[] = [];
  readonly factory: Factory;
  readonly build: BuildMode;
  private buildMenu: BuildMenu;
  private panel: MachinePanel;
  private aimBld: Bld | null = null;
  private aimGround: THREE.Vector3 | null = null;
  /** Перекрытие под прицелом (для сноса: плиты не лежат в общей сетке построек). */
  private aimDeck: Bld | null = null;
  /** Насколько мокрые поверхности после дождя (0..1). */
  /** Видимые время суток и погода (настройки игрока). */
  readonly atmos = new Atmos();
  private snowU = makeSnowU();
  private snowfall!: Snowfall;
  private windSnd: WindAmbience | null = null;
  /** Точка, где луч прицела вошёл в постройку aimBld. */
  private aimHit = new THREE.Vector3();
  bpMode!: BlueprintMode;
  private bpEl: HTMLElement | null = null;
  private aimLvl = 0;
  private soldMoney = 0; private soldT = 0;
  research = new Set<string>();
  science: Record<Sci, number> = { basic: 0, mech: 0, elec: 0, chem: 0, modern: 0, heavy: 0, space: 0 };
  unlockedB = new Set<string>(START_BUILDINGS);
  unlockedR = new Set<string>(START_RECIPES);
  bonus = { slots: 0, speed: 0, priceMul: 0, labSpeed: 0, fuelEff: 0, overclock: false, tool: 0, modules: false, powerEff: 0, cleanEff: 0, machineSpeed: 0, wage: 0, hunger: 0, genBoost: 0, megaCut: 0, wearCut: 0 };
  private researchPanel!: ResearchPanel;
  /** экранный пульт станции на весь экран (Q) */
  plantConsole!: PlantConsole;
  /** старты ракет космической программы */
  private rocketFx!: RocketFx;
  stats: Stats = newStats();
  questI = 0; questsOn = true;
  markers: Marker[] = [];
  private minimap!: Minimap;
  private bigmap!: BigMap;
  private wiki!: Wiki;
  private mapT = 0;
  private humT = 0;
  private lights: THREE.PointLight[] = [];
  private headLight = new THREE.PointLight(0xffe2a8, 0, 14, 1.6);
  private lightT = 0;
  workers!: Workers;
  towns!: TownGen;
  // ── пакет «Мир» ──
  sites!: Sites;
  deposits!: Deposits;
  /** Найденные чертежи (рецепты из руин): открыты навсегда, в мультиплеере общие. */
  found = new Set<string>();
  /** Результат сканера руд: клетки залежей (p — чистота 0..2, d — истощена) до момента scanUntil. */
  scan: { x: number; z: number; ore: string; p: number; d?: 1 }[] = []; scanUntil = 0;
  /** Секунд до следующего метеорита (считает хост; первый — через 20 минут игры). */
  private meteorT = 1200;
  private meteors: { x: number; z: number; y: number; t: number; dur: number; from: THREE.Vector3; mesh: THREE.Group }[] = [];
  private townBuilt = new Map<string, { t: Town; mesh: THREE.Mesh; market: Bld | null }>();
  private townCells = new Map<string, number>(); // 'x,z' → верх дома (для столкновений)
  contracts: Record<string, Contract> = {};
  pollution!: Pollution;
  tox = 0;
  creatures!: Creatures;
  market!: Market;
  weather!: Weather;
  transport!: Transport;
  private marketPanel!: MarketPanel;
  private jetFuel = 0; private hasJet = false; private upkeepT = 0;
  dead = false;
  private hurtT = 0; private shakeT = 0;
  private deathEl: HTMLElement | null = null;
  private hurtEl!: HTMLElement;
  private combatCd = 0;
  /** Клик ЛКМ, отпущенный раньше следующего кадра (при низком FPS) — всё равно засчитывается. */
  private lmbClick = false;
  private aimCreature: ReturnType<Creatures['pick']> | null = null;
  private taxT = 0; private maskT = 0; private maskWarned = false;

  // игрок
  pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private facing = 0;
  private grounded = true;
  private swim = false;
  hp = 100; hunger = 100; money = 0;
  time = 0.3; day = 1;

  // камера
  yaw = 0; pitch = 0.42; dist = 9;
  private distSm = 9;

  // ввод
  /** N1ks Engine: ввод — зажатые клавиши (не на паузе), сброс залипших при потере фокуса, захват указателя. */
  private input!: Input;
  private get keys() { return this.input.held; }
  /** N1ks Engine: геймпад (левый стик — ходьба/руль, правый — камера, A — прыжок, курки — газ/тормоз). */
  /** N1ks Engine: профайлер кадра — включается вместе с отладкой (F3), выключенный ничего не стоит. */
  readonly prof = new Profiler();
  /** N1ks Engine: системы мира (порядок и пауза — в движке). */
  readonly systems = new Systems({ prof: this.prof, simulating: () => !this.paused || !!this.mp });
  private pad: PadState | null = null; private padJump = false;
  private lmb = false;
  private locked = false;
  /** Вид от первого лица. */
  private fp = false;
  /** Захват мыши снимаем сами (открылось окно) — это не пауза. */
  private fpUnlocking = false;
  private fpEye = new THREE.Vector3();
  paused = false;

  private target: WorldNode | null = null;
  private cooldown = 0;
  private pending: { node: WorldNode; t: number } | null = null;
  private shaking: WorldNode[] = [];
  private stepT = 0;
  private fx!: CharFx;
  /** Дым, пар, пламя — мягкие клубы. */
  private smokeFx!: SmokeFx;
  /** Постобработка (тона, свечение, AO, цвет). */
  private post!: Post;
  /** Густая трава у игрока. */
  private grassF!: GrassField;
  private jetSnd: ReturnType<typeof audio.loopCtl> | null = null; private jetOn = false;
  private wasSwim = false; private lookW = 0; private camDip = 0; private camDipV = 0; private fovK = 0;
  private surf: { s: string; color: number } = { s: 'grass', color: 0x6f8a4a };
  private clockT = 0;
  /** N1ks Engine: всё, что создано в этом мире, освобождается вместе с ним (подписки, таймеры, цикл, объекты сцены). */
  readonly life = new Scope('мир');
  /** N1ks Engine: цикл кадра и фиксированный шаг симуляции (TICK). */
  readonly loop = new Loop({ step: TICK, fpsCap: () => settings.fpsCap, simulate: () => !this.paused || !!this.mp });
  private get fps() { return this.loop.fps || 60; }
  /** N1ks Engine: автоподбор качества (лестница Низкие → Ультра, сам поднимается не выше «Высоких»). */
  private autoQ = new AutoQuality({ levels: PRESET_ORDER.length, maxAuto: 2 });
  private level: Level = 'medium';
  private gfx: Gfx | null = null; private fpsEl: HTMLElement | null = null;
  private dbg = false;
  /** Отладка (F3): вместе с ней включается профайлер кадра; выключение сбрасывает замеры. */
  private get showDebug() { return this.dbg; }
  private set showDebug(v: boolean) { this.dbg = v; this.prof.enabled = v; if (!v) this.prof.reset(); }
  private sessionStart = performance.now();
  private hungerOn: boolean;
  /** Правила сложности (src/core/rules.ts). */
  rules!: Rules;
  private canPay(r: ResearchDef) { const c = this.costOf(r); return this.money >= c.money && Object.entries(c.sci).every(([k, v]) => this.science[k as Sci] >= (v ?? 0)); }
  /** Цена исследования с учётом сложности. */
  costOf(r: ResearchDef): { money: number; sci: Partial<Record<Sci, number>> } {
    const k = this.rules.science;
    if (k === 1) return { money: r.money, sci: r.sci };
    return { money: Math.round(r.money * k), sci: Object.fromEntries(Object.entries(r.sci).map(([s, v]) => [s, Math.max(1, Math.round((v ?? 0) * k))])) };
  }
  /** Цех, внутри которого стоит игрок (камера остаётся под крышей). */
  private walkIn: Bld | null = null;
  /** Орган управления станции, у которого стоит игрок. */
  private ctlAim: { b: Bld; id: string } | null = null;
  onPause: (paused: boolean) => void = () => {};
  /** Мультиплеер: связь с комнатой (null — одиночная игра). Клиент не ведёт экономику — это делает хост. */
  mp: MpLink | null = null;
  get auth() { return !this.mp || this.mp.host; }
  get sandbox() { return this.world.difficulty === 'sandbox'; }

  constructor(private renderer: THREE.WebGLRenderer, private ui: HTMLElement, readonly world: WorldSave) {
    const gen = new WorldGen(world.seed, world.version >= 2 ? 2 : 1); // версия генератора: новые горы только в новых мирах
    TERRAIN_U.uSnow.value = gen.ver >= 2 ? 68 : 54; // снеговая линия: новые горы выше
    const st = world.state;
    this.chunks = new ChunkManager(this.scene, gen, new Set(st?.removed ?? []));
    for (const e of (st as { terrain?: string[] } | null)?.terrain ?? []) { const [x, z, h] = e.split(',').map(Number); this.chunks.edits.set(x + ',' + z, h); }
    this.pollution = new Pollution(this.chunks);
    this.pollution.load((st as { pollution?: Record<string, number> } | null)?.pollution);
    this.tox = (st as { tox?: number } | null)?.tox ?? 0;
    this.towns = new TownGen(gen, gen.findSpawn());
    // пакет «Мир»: места не ставятся туда, где по сохранению уже стоят постройки игрока (старые миры)
    const built = new Set<string>();
    for (const r of (st?.factory ?? []) as [string, number, number][]) built.add(Math.floor(r[1] / 8) + ',' + Math.floor(r[2] / 8));
    this.sites = new Sites(this.scene, sharedBldMat(2), this.chunks, {
      seed: world.seed, spawn: gen.findSpawn(), inTown: (x, z) => this.towns.inTown(x, z), found: () => this.found,
      occupied: (x, z, r) => { for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) if (built.has(i + ',' + j)) return true; return false; },
    });
    this.sites.load(st?.sites);
    for (const r of st?.found ?? []) this.found.add(r);
    this.deposits = new Deposits(world.seed, (x, z) => this.chunks.oreAt(x, z));
    this.deposits.load(st?.deposits);
    this.chunks.exclude = (x, z) => this.towns.inTown(x, z) || this.sites.inSite(x, z);
    this.sky = new Sky(this.scene);
    this.inv = new Inventory(st?.inv);
    this.rules = rulesFor(world.difficulty, world.custom);
    this.hungerOn = this.rules.hunger && world.difficulty !== 'sandbox';

    // в общем мире у новичка ещё нет своего места и инвентаря
    if (st?.player) { this.pos.set(st.player.x, st.player.y, st.player.z); this.yaw = st.player.yaw; }
    else { const sp = gen.findSpawn(); this.pos.set(sp.x + (st ? (Math.random() - 0.5) * 6 : 0), gen.height(sp.x, sp.z), sp.z + (st ? (Math.random() - 0.5) * 6 : 0)); }
    if (st) { this.hp = st.hp ?? 100; this.hunger = st.hunger ?? 100; this.money = st.money; this.time = st.time; this.day = st.day; }
    else this.money = 250;
    if (!st?.inv) { this.inv.add('axe_rusty', 1); this.inv.add('pick_rusty', 1); this.inv.add('wrench', 1); this.inv.add('berries', 6); }
    if (this.sandbox) this.money = SANDBOX_MONEY;

    this.factory = new Factory(this.scene, this.chunks.propMat, {
      heightAt: (x, z) => this.chunks.heightAt(x, z),
      oreAt: (x, z) => this.chunks.oreAt(x, z),
      blocked: (x, z) => { if (this.townCells.has(Math.floor(x) + ',' + Math.floor(z))) return 'Территория города'; const site = this.sites.blockAt(x, z); if (site) return site; const n = this.chunks.nodeAt(x, z); return n && NODES[n.type].radius > 0 ? `Мешает: ${NODES[n.type].name.toLowerCase()} — уберите ${NODES[n.type].tool === 'axe' ? 'топором' : 'киркой'}` : null; },
      waterLevel: WATER_LEVEL,
      recipeOk: (id) => this.unlockedR.has(id),
      labSpeed: () => 1 + this.bonus.labSpeed,
      fuelMul: () => Math.max(0.25, 1 - this.bonus.fuelEff),
      isNight: () => nightAt(this.time) > 0.45, // игровая ночь — по часам мира, не по картинке игрока
      powerMul: () => Math.max(0.15, 1 - this.bonus.powerEff),
      cleanMul: () => Math.max(0.1, 1 - this.bonus.cleanEff),
      genMul: () => 1 + Math.min(0.6, this.bonus.genBoost ?? 0),
      researched: (id) => this.sandbox || this.research.has(id),
      spaceDone: (id) => !!this.flags['sp_' + id],
      pollute: (x, z, a) => this.pollution.add(x, z, a),
      marketMul: (id) => (this.market?.mul(id) ?? 1) * this.rules.prices,
      buyMul: (id) => this.market?.buyMul(id) ?? 1,
      windMul: () => this.weather?.wind ?? 1,
      rain: () => !!this.weather && (this.weather.type === 'rain' || this.weather.type === 'storm') && this.weather.cur.precip > 0.3,   // ГЭС +20% (пакет «Производство»)
      sun: () => Math.max(0, 1 - nightAt(this.time) * 1.15) * (1 - 0.7 * (this.weather?.cur.overcast ?? 0)),
      machineSpeed: () => 1 + this.bonus.machineSpeed,
      megaMul: () => this.rules.mega * (1 - Math.min(0.45, this.bonus.megaCut ?? 0)),
      wear: () => this.rules.wear * (1 - Math.min(0.6, this.bonus.wearCut ?? 0)),
      accident: () => this.rules.accidents,
      oreMul: () => this.rules.ores,
      satMul: () => this.rules.saturation,
      deposits: this.deposits,
      depletion: () => this.rules.depletion,
      townPrice: (town, id, base) => Math.max(1, Math.round(base * (this.market?.mul(id) ?? 1) * this.rules.prices * (this.townDemand(town).includes(id) ? 1.6 : 1) / (1 + (this.factory.sat[id] ?? 0) / 250))),
    });
    this.factory.onScience = (id, n) => { if (!this.auth) return; if (id === 'sci_heavy') this.science.heavy += n; else if (id === 'sci_modern') this.science.modern += n; else if (id === 'sci_basic') this.science.basic += n; else if (id === 'sci_elec') this.science.elec += n; else if (id === 'sci_chem') this.science.chem += n; else if (id === 'sci_space') this.science.space += n; else this.science.mech += n; this.stats.science += n; };
    this.factory.onProduce = (id, n) => { this.stats.produced[id] = (this.stats.produced[id] ?? 0) + n; };
    if (st?.stats) this.stats = { ...newStats(), ...st.stats };
    this.chal = Array.isArray(st?.chal) ? st!.chal!.filter((c) => CHAL_BY_ID[c.id]) : [];
    this.questI = st?.quest ?? 0; this.questsOn = st?.questsOn ?? true; this.markers = st?.markers ?? [];
    for (const r of st?.research ?? []) this.research.add(r);
    if (st?.science) Object.assign(this.science, st.science);
    if (st?.market) this.factory.sat = { ...st.market };
    if (this.sandbox) { for (const r of RESEARCH) this.research.add(r.id); this.questsOn = false; }
    this.applyResearch();
    this.factory.onSell = (id, n, m, town) => { if (!this.auth) return; this.money += m * n; this.soldMoney += m * n; this.stats.sold += m * n; if (town) this.contractProgress(town, id, n); };
    this.factory.onSmoke = (x, y, z, dark) => this.smoke(x, y, z, dark);
    this.factory.onVapor = (x, y, z) => { if ((this.gfx?.particles ?? 1) > 0) this.smokeFx.puff('vapor', x, y, z, 1.6 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6); };
    this.factory.onPlantFx = (k, x, y, z) => {
      if (k === 'steam') this.smokeFx.puff('steam', x, y, z, 1.4);
      else if (k === 'smoke') this.smoke(x, y, z, false);
      else if (k === 'spark') this.fx.sparks(x, y, z, 0xffd27a, 8, 3);
      else if (k === 'alarm') audio.deny();
      else if (k === 'clunk') audio.play('repair', 0.35);
      else audio.click();
    };
    // пар, искры и угли работающих машин (factory.render решает, когда)
    this.factory.onFx = (kind, x, y, z) => {
      const pm = this.gfx?.particles ?? 1;
      if (pm <= 0 || Math.random() > pm) return;
      if (kind === 'steam') this.smokeFx.puff('steam', x, y, z, 1);
      else if (kind === 'spark') this.fx.sparks(x, y, z, 0xffd27a, 5, 3);
      else if (kind === 'ember') { this.smokeFx.puff('fire', x, y, z, 0.6); }
      else if (kind === 'dust') this.smokeFx.puff('dust', x, y, z, 1);
    };
    this.factory.onDamaged = (b) => { if (b.fire > 0) { this.smoke(b.cx + (Math.random() - 0.5) * b.w, b.y + Math.min(2, b.def.height), b.cz + (Math.random() - 0.5) * b.d, true); } else this.smoke(b.cx, b.y + b.def.height * 0.8, b.cz, true); };
    this.factory.onExplode = (x, y, z, pw) => this.explosionFx(x, y, z, pw);
    this.factory.onMega = (b, stage) => this.onMegaStage(b, stage);
    // космическая программа: старт ракеты со стола и возвращение миссии
    this.factory.onSpace = (b, ev, m, pad) => {
      if (ev === 'launch') {
        if (pad) { this.rocketFx.launch(pad.cx, pad.y + 0.62, pad.cz); audio.rocket(Math.hypot(pad.cx - this.pos.x, pad.cz - this.pos.z)); }
        this.hud.toast(`Старт! ЦУП: миссия «${m.name}» — ракета ушла со стартового стола`, undefined, 'good');
        return;
      }
      const first = !this.flags['sp_' + m.id];
      if (this.auth && (m.once || m.beam)) this.flags['sp_' + m.id] = true;
      this.flags['sp_any'] = true;
      if (m.once && first) this.applyResearch();
      audio.quest();
      this.hud.toast(`Миссия «${m.name}» выполнена${m.once && first ? ' · бонус навсегда' : ''}${m.beam ? ` · +${m.beam} кВт с орбиты` : ''}. Награда — в выходе ЦУП`, undefined, 'good');
    };
    this.factory.onMeltdown = (b) => this.meltdownFx(b);
    this.factory.onBreak = (b, why) => {
      const d = Math.hypot(b.cx - this.pos.x, b.cz - this.pos.z);
      if (d < 90) { audio.play('break', 0.8, { x: b.cx, z: b.cz }); this.burst(b.cx, b.y + 0.8, b.cz, 0x8a7a62, 12); }
      if (b.def.kind !== 'belt' && b.def.kind !== 'pipe' && b.def.kind !== 'fpipe') this.hud.toast(`Сломалось: ${b.def.name} (${why}). Почините гаечным ключом.`, undefined, 'warn');
    };
    this.build = new BuildMode(this.scene, this.factory);
    this.bpMode = new BlueprintMode(this.scene, this.factory);

    this.char = new Character(sharedCharMat(), settings.look); // PBR: ткань, кожа, металл
    this.scene.add(this.char.root);
    this.fx = new CharFx(this.scene, WATER_LEVEL);
    this.smokeFx = new SmokeFx(this.scene);
    this.rocketFx = new RocketFx(this.scene, this.smokeFx);
    this.post = new Post(this.renderer, this.scene, this.camera);
    this.grassF = new GrassField(this.scene, this.chunks);
    this.grassF.blocked = (x, z) => !!this.factory.at(x, z, 0) || this.townCells.has(x + ',' + z);
    this.factory.onLayout = (b) => { for (const [dx, dz] of [[0, 0], [b.w, 0], [0, b.d], [b.w, b.d]]) this.grassF.refreshAt(b.x + dx, b.z + dz); };
    this.char.onStep = (side, power) => this.footFx(side, power);
    this.char.onImpact = (kind) => { if (!kind) this.fx.dust(_fxA.copy(this.pos).x + Math.sin(this.facing) * 0.6, this.pos.y + 1.0, this.pos.z + Math.cos(this.facing) * 0.6, 0xd8d0c0, 2, 0.4, 0.3); };
    this.scene.add(this.headLight);
    for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xffc870, 0, 16, 1.5); this.lights.push(l); this.scene.add(l); }

    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffb23e, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    this.ring.renderOrder = 5; this.ring.visible = false;
    this.scene.add(this.ring);

    this.parts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 400);
    this.parts.count = 0; this.parts.frustumCulled = false;
    this.parts.setColorAt(0, _c.set(0xffffff));
    this.scene.add(this.parts);

    this.hud = new Hud(ui, this.inv);
    this.hud.onSelect = (i) => this.selectSlot(i);
    this.buildMenu = new BuildMenu(ui, {
      money: () => this.money, have: (id) => this.have(id),
      onPick: (def) => this.pickBuilding(def), onClose: () => this.closeUi(),
      locked: (def) => this.lockReason('b', def.id),
    });
    this.hud.onQuestClose = () => { this.questsOn = false; this.hud.setQuest(null); this.hud.toast('Обучение скрыто. Вернуть — в меню паузы.'); };
    this.minimap = new Minimap(this.hud.rightCol);
    this.hud.rightCol.prepend(this.minimap.root);
    this.bigmap = new BigMap(ui, { chunks: this.chunks, factory: this.factory, markers: this.markers, player: () => ({ x: this.pos.x, z: this.pos.z, yaw: this.yaw }), towns: () => this.knownTowns(), pollution: () => this.pollution.map, close: () => this.closeUi(), changed: () => {} });
    this.wiki = new Wiki(ui, () => this.closeUi());
    wikiLink.open = (id) => this.openUi('wiki', undefined, id);
    this.researchPanel = new ResearchPanel(ui, {
      state: (r) => this.research.has(r.id) ? 'done' : r.req.every((q) => this.research.has(q)) ? 'open' : 'locked',
      afford: (r) => this.canPay(r),
      cost: (r) => this.costOf(r),
      science: () => this.science, money: () => this.money,
      doResearch: (r) => this.doResearch(r),
      close: () => this.closeUi(),
    });
    this.plantConsole = new PlantConsole(ui, {
      factory: this.factory,
      act: (b, id) => { const msg = this.factory.plantAct(b, id); audio.click(); return msg; },
      close: () => this.closeUi(),
    });
    this.panel = new MachinePanel(ui, {
      inv: this.inv, factory: this.factory,
      take: (b, buf, id) => this.takeFrom(b, buf, id),
      put: (b, id) => this.putInto(b, id),
      sell: (id, all) => this.sellManual(id, all),
      setRecipe: (b, rid) => { this.giveBack(this.factory.setRecipe(b, rid)); this.panel.update(); },
      recipeLock: (rid) => this.lockReason('r', rid),
      overclock: () => this.bonus.overclock,
      buy: (b, id) => this.buyRaw(b, id),
      hire: (b, role) => this.hire(b, role as Role),
      fire: (b, i) => { b.workers.splice(i, 1); this.workers.sync(); audio.click(); this.panel.update(); },
      workerStatus: (b) => this.workers.status(b),
      modsOn: () => this.bonus.modules,
      insertMod: (b, id) => { if (b.mods.length >= slotsOf(b.def) || this.inv.removeId(id, 1) < 1) { audio.deny(); return; } b.mods.push(id); audio.place(true); this.panel.update(); },
      removeMod: (b, i) => { const [m] = b.mods.splice(i, 1); if (m) this.giveBack({ [m]: 1 }); audio.click(); this.panel.update(); },
      setFilter: (b, id) => { b.filter = id; audio.click(); this.panel.update(); },
      setCfg: (b, patch) => { Object.assign(b.cfg, patch); for (const k in patch) if (patch[k] === null) delete b.cfg[k]; audio.click(); this.panel.update(); },
      unlink: (b) => { this.factory.unlink(b); audio.click(); this.panel.update(); },
      drain: (b) => { if (b.fnet) this.factory.drain(b.fnet); audio.play('splash', 0.6); this.panel.update(); },
      pollutionAt: (b) => this.pollution.at(b.cx, b.cz),
      openConsole: (b) => this.openConsole(b),
      priceFor: (b, id) => b.town ? this.factory.env.townPrice(b.town, id, ITEMS[id].price) : this.factory.priceOf(id),
      townInfo: (b) => b.town ? { name: this.townName(b.town), demand: this.townDemand(b.town), contract: this.contract(b.town), day: this.day } : null,
      close: () => this.closeUi(),
      repair: (b) => this.repairAll(b),
    });

    autoState.level = 'medium';
    this.applyGfx();
    this.chunks.buildAround(this.pos.x, this.pos.z, 2);
    if (st?.factory) this.factory.load(st.factory);
    this.workers = new Workers(this.scene, this.chunks.propMat, this.chunks, this.factory);
    this.workers.sync();
    const spawn0 = gen.findSpawn();
    this.creatures = new Creatures(this.scene, this.chunks.propMat, this.chunks, this.factory, {
      difficulty: world.difficulty === 'sandbox' ? 'peaceful' : world.difficulty, creatureMul: world.difficulty === 'custom' ? this.rules.creatures : undefined, seed: world.seed, spawn: spawn0,
      player: () => ({ x: this.pos.x, y: this.pos.y, z: this.pos.z, dead: this.dead }),
      night: () => nightAt(this.time),
      pollutionAt: (x, z) => this.pollution.at(x, z),
      inTown: (x, z) => this.towns.inTown(x, z),
      hurtPlayer: (dmg, fx, fz, who) => this.hurt(dmg, fx, fz, who),
      give: (items) => this.giveItems(items),
      toast: (t, warn) => this.hud.toast(t, undefined, warn ? 'warn' : undefined),
      burst: (x, y, z, c, n) => this.burst(x, y, z, c, n),
      onKill: (k, byPlayer) => { this.stats.kills = (this.stats.kills ?? 0) + 1; this.stats.killed = { ...(this.stats.killed ?? {}), [k]: ((this.stats.killed ?? {})[k] ?? 0) + 1 }; if (byPlayer) this.hud.toast(`Повержен: ${CREATURES[k].name}`); },
    });
    for (const k of st?.lairsDone ?? []) this.creatures.destroyed.add(k);
    this.chunks.restoreMap(st?.explored ?? []);
    this.creatures.loadDrops(st?.drops);
    if (st?.rng) this.factory.rngState = st.rng;
    if (st && !st.v4 && this.inv.count('wrench') === 0) this.inv.add('wrench', 1); // старые сохранения получают ключ
    this.hurtEl = el('div', 'hurt-flash'); ui.append(this.hurtEl);
    this.market = new Market(world.seed, world.difficulty);
    this.market.load(st?.market5);
    this.weather = new Weather(this.scene, world.seed);
    this.weather.density = curGfx().precip;
    this.weather.load(st?.weather);
    this.weather.onStrike = (x, z) => this.lightning(x, z);
    this.snowfall = new Snowfall(9000, this.snowU); this.scene.add(this.snowfall.points);
    this.life.add(() => { this.scene.remove(this.snowfall.points); this.snowfall.dispose(); this.windSnd?.dispose(); this.windSnd = null; }, 'атмосфера');
    this.transport = new Transport(this.scene, this.factory.material, this.chunks, this.factory, { toast: (t, w) => this.hud.toast(t, undefined, w ? 'warn' : undefined), smoke: (x, y, z) => this.smoke(x, y, z, false) });
    this.hud.tanks = () => this.transport.cars.filter((c) => VEHICLES[c.type]?.tank).map((c) => ({ name: VEHICLES[c.type].name, fuel: c.fuel, tank: VEHICLES[c.type].tank!, dist: Math.hypot(c.x - this.pos.x, c.z - this.pos.z), drive: c === this.transport.driving })).sort((a, b) => a.dist - b.dist);
    this.transport.load(st?.transport);
    this.flags = { ...(st?.flags ?? {}) };
    this.marketPanel = new MarketPanel(ui, {
      market: this.market, price: (id) => this.factory.priceOf(id), money: () => this.money, worth: () => this.netWorth(),
      borrow: (n) => { if (!this.auth) { this.mp!.op({ t: 'bank', op: 'borrow', n }); audio.coin(); return; } this.market.borrow(n); this.money += n; audio.coin(); this.hud.toast(`Кредит: +$${n.toLocaleString('ru-RU')}`); },
      repay: (n) => { if (!this.auth) { this.mp!.op({ t: 'bank', op: 'repay', n }); audio.coin(); return; } const a = this.market.repay(Math.min(n, Math.max(0, this.money))); this.money -= a; if (a) audio.coin(); else audio.deny(); if (a && !this.market.loan) this.flags.loanRepaid = true; },
      deposit: (n) => { if (!this.auth) { this.mp!.op({ t: 'bank', op: 'deposit', n }); audio.coin(); return; } const a = Math.min(n, Math.max(0, this.money)); if (a <= 0) { audio.deny(); return; } this.money -= a; this.market.deposit += a; audio.coin(); },
      withdraw: (n) => { if (!this.auth) { this.mp!.op({ t: 'bank', op: 'withdraw', n }); audio.coin(); return; } this.money += n; this.market.deposit -= n; audio.coin(); },
      close: () => this.closeUi(),
    });
    mapExtras.lairs = (x, z, r) => this.creatures.lairsNear(x, z, Math.min(r, 900)).filter((l) => this.chunks.seen(l.x, l.z));
    mapExtras.foes = () => this.creatures.list;
    mapExtras.sites = (x, z, r) => this.sites.near(x, z, Math.min(r, 900)).filter((s) => this.chunks.seen(s.x, s.z) || this.scanUntil > this.clock);
    mapExtras.scan = () => (this.scanUntil > this.clock ? this.scan : []);
    this.contracts = (st as { contracts?: Record<string, Contract> } | null)?.contracts ?? {};
    this.updateTowns(true);
    this.pos.y = Math.max(this.pos.y, this.chunks.heightAt(this.pos.x, this.pos.z));
    this.bind();
    this.resize();
    this.selectSlot(0);
    this.life.add(this.loop, 'цикл');
    this.initSystems();
    this.loop.onTick(() => this.prof.measure('симуляция', () => this.tick()));
    this.loop.onFrame(this.frame);
    this.loop.onFps((f) => { if (this.fpsEl) this.fpsEl.textContent = `${f.toFixed(0)} FPS · ${settings.preset === 'custom' ? 'своя' : PRESETS[this.level].name.toLowerCase()}`; });
    this.loop.start();
    // моды: onStart после входа в мир
    if (modHooks().start.length) setTimeout(() => this.runModHooks('start'), 500);
    // прогрев шейдеров через секунду после входа (и после смены графики — см. applyGfx)
    this.warmT = this.life.timeout(() => this.warmShaders(), 1200) as unknown as number;
    // вид от первого лица запоминается: мышь захватится по первому клику
    if (settings.firstPerson) { this.fp = true; this.pitch = 0.1; this.hud.root.classList.add('fp', 'fp-free'); }
  }

  private warmT = 0; private disposed = false;
  /**
   * Прогрев шейдеров: three собирает программу при первой отрисовке объекта — скрытые до поры объекты
   * (кольца эффектов, призраки стройки, пулы видимой сборки) собирались прямо посреди игры, и кадр
   * замирал на 0.3–1 с («FPS падает сам по себе»). Здесь всё скрытое на миг делается видимым и компилируется.
   */
  private warmShaders() {
    if (this.disposed) return;
    this.factory.prewarm();
    warmup(this.renderer, this.scene, this.camera); // N1ks Engine
  }

  // ───────── настройки графики ─────────
  /** Применить действующие параметры графики (пресет, автоподбор или «Своя»). Меняет только то, что изменилось. */
  applyGfx() {
    // после смены графики — снова прогреть шейдеры (новые варианты материалов, пост-обработка)
    if (this.warmT) { clearTimeout(this.warmT); this.warmT = window.setTimeout(() => this.warmShaders(), 400); }
    const g = curGfx(), o = this.gfx;
    if (settings.preset !== 'custom') this.level = settings.preset === 'auto' ? autoState.level : settings.preset;
    this.renderer.setPixelRatio(pixelRatioFor(g.res)); // N1ks Engine
    const shadowOn = g.shadow > 0;
    this.renderer.shadowMap.enabled = shadowOn;
    const type = g.shadowSoft === 'hard' ? THREE.BasicShadowMap : THREE.PCFShadowMap; // «мягкие» — тот же PCF с большим радиусом выборки
    if (this.renderer.shadowMap.type !== type || (o && (o.shadow > 0) !== shadowOn)) {
      this.renderer.shadowMap.type = type;
      this.sky.setShadows(0); // пересоздать карту теней под новый тип
      this.scene.traverse((ob) => { const m = (ob as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    }
    this.sky.setShadows(g.shadow);
    this.sky.setShadowDist(g.shadowDist);
    this.sky.sun.shadow.radius = g.shadowSoft === 'soft' ? 3 : 1;
    this.chunks.setPropShadows(shadowOn && g.propShadows);
    this.factory.setShadows(shadowOn);
    this.chunks.setAniso(Math.max(1, Math.min(g.aniso, this.renderer.capabilities.getMaxAnisotropy())));
    this.chunks.setRadius(g.radius);
    this.sky.setFog((g.radius * 32 - 8) * g.fog);
    this.camera.far = Math.max(1400, g.radius * 32 * g.fog * 1.6); this.camera.updateProjectionMatrix();
    if (o && o.grass !== g.grass) { this.chunks.grass = g.grass; this.chunks.rebuildAll(); } else this.chunks.grass = g.grass;
    this.fx.mul = g.particles;
    this.factory.setQuality(Math.max(0, Math.min(2, Math.round(g.detail ?? 1))) as 0 | 1 | 2);
    this.chunks.setDetail(Math.max(0, Math.min(2, Math.round(g.detail ?? 1))));
    this.sky.setSmooth((g.detail ?? 1) > 0);
    this.post.setLevel(g.post ?? 0, g.aa); this.sky.setPost((g.post ?? 0) > 0);
    { const gl = (g.detail ?? 1) >= 2 && g.grass > 0.4 ? (g.radius >= 10 ? 2 : 1) : 0; this.grassF.setLevel(gl);
      if (this.chunks.fieldGrass !== gl > 0) { this.chunks.fieldGrass = gl > 0; if (this.chunks.chunks.size) this.chunks.rebuildAll(); } }
    if (this.weather) this.weather.density = g.precip;
    this.gfx = { ...g };
    this.applyScreen();
    this.resize();
  }
  /** Яркость/контраст/насыщенность, счётчик FPS, масштаб интерфейса. */
  private applyScreen() {
    const f = settings.bright !== 1 || settings.contrast !== 1 || settings.sat !== 1;
    this.renderer.domElement.style.filter = f ? `brightness(${settings.bright}) contrast(${settings.contrast}) saturate(${settings.sat})` : '';
    this.hud.root.style.setProperty('zoom', settings.uiScale !== 1 ? String(settings.uiScale) : '');
    if (settings.showFps && !this.fpsEl) { this.fpsEl = el('div', 'fps-meter'); this.ui.append(this.fpsEl); }
    if (!settings.showFps && this.fpsEl) { this.fpsEl.remove(); this.fpsEl = null; }
  }
  /** Вызывается из настроек при любом изменении. */
  refreshSettings() {
    this.hud.refreshKeys();
    if (settings.preset === 'auto') this.autoQ.reset();
    this.applyGfx();
    audio.applyVolume();
  }
  private autoTune(dt: number) {
    if (settings.preset !== 'auto') return;
    // N1ks Engine: решение «вниз/вверх» с защитой от качелей; «Ультра» (3) — только вручную
    const to = this.autoQ.step(dt, PRESET_ORDER.indexOf(this.level), this.fps, settings.autoFps, this.chunks.pending === 0);
    if (to < 0) return;
    autoState.level = PRESET_ORDER[to];
    this.applyGfx();
  }

  // ───────── ввод ─────────
  private bind() {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, ev: K | string, fn: (e: any) => void, opt?: AddEventListenerOptions) => {
      this.life.listen(t, ev, fn, opt);
    };
    const cv = this.renderer.domElement;
    this.input = new Input(this.life, { accept: () => !this.paused, bindings: () => settings.keys });
    on(window, 'resize', () => this.resize());
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (e.code === 'Tab' || e.code === 'F3') e.preventDefault();
      if (e.repeat) return;
      const k = settings.keys;
      if (e.code === 'Escape') {
        if (this.achEl) { this.toggleAchievements(); return; }
        if (this.tpEl) { this.tpEl.remove(); this.tpEl = null; this.hud.setUiOpen(this.uiOpen); return; }
        if (this.bpEl) { this.closeBpLib(); return; }
        if (this.bpMode.active) { this.bpMode.stop(); this.hud.setBuildHint(null); return; }
        if (this.uiOpen) this.closeUi();
        else if (this.build.active) { this.build.stop(); this.hud.setBuildHint(null); }
        else if (!this.locked) this.setPaused(!this.paused);
        return;
      }
      if (this.paused) return;
      // бег двойным нажатием «вперёд» (Shift тоже работает): в Firefox/Zen Shift+ПКМ всегда открывает меню браузера
      if (e.code === k.forward) { const now = performance.now(); this.dashRun = now - this.fwdTap < 300; this.fwdTap = now; }
      if (e.code === k.inventory || e.code === 'Tab') { if (this.panel.open || this.buildMenu.open) this.closeUi(); this.toggleInv(!this.hud.invOpen); }
      else if (e.code === k.build) { this.bpMode.stop(); if (this.buildMenu.open) this.closeUi(); else this.openUi('build'); }
      else if (e.code === k.map) { if (this.bigmap.open) this.closeUi(); else this.openUi('map'); }
      else if (e.code === k.wiki) {
        if (this.wiki.open) this.closeUi();
        else this.openUi('wiki', undefined, this.aimBld && this.reachBld(this.aimBld) ? 'bld:' + this.aimBld.def.id : this.target ? 'node:' + this.target.type : this.heldItem() ? 'item:' + this.inv.slots[this.hud.selected]!.id : undefined);
      }
      else if (e.code === k.research) { if (this.researchPanel.open) this.closeUi(); else this.openUi('research'); }
      else if (e.code === k.achievements) { this.toggleAchievements(); }
      else if (e.code === k.console && !this.uiOpen) { const cb = this.consoleTarget(); if (cb) this.openConsole(cb); else { audio.deny(); this.hud.toast('Пульт на весь экран открывается у станции с пультом: подойдите к её рычагам или зайдите внутрь', undefined, 'warn'); } }
      else if (e.code === k.horn && this.transport.driving) { this.transport.horn(); }
      else if (e.code === k.market) { if (this.marketPanel.open) this.closeUi(); else this.openUi('market'); }
      else if (e.code === k.interact) { if (this.panel.open) this.closeUi(); else if (!this.uiOpen) this.interact(); }
      else if (this.uiOpen) return;
      else if (e.code === k.blueprint) { if (this.bpMode.active || this.bpEl) this.toggleBpLib(); else { this.build.stop(); this.bpMode.startSelect(); audio.click(); } }
      else if (e.code === k.rotate && this.bpMode.mode === 'paste') { this.bpMode.rotate(); audio.click(); }
      else if (e.code === k.rotate) { if (this.build.def) { this.build.rotate(); audio.click(); } }
      else if (e.code === k.remove) { this.bpMode.stop(); if (this.build.removing) this.build.stop(); else this.build.startRemove(); audio.click(); }
      else if (e.code === k.levelUp || e.code === k.levelDown) { if (this.build.def) { this.build.level = clamp(this.build.level + (e.code === k.levelUp ? 1 : -1), 1, 3); audio.click(); } }
      else if (e.code === k.paymode) { if (this.build.def) { this.build.payMoney = !this.build.payMoney; audio.click(); } }
      else if (e.code === k.debug) this.showDebug = !this.showDebug;
      else if (e.code === k.view) this.setFp(!this.fp);
      else if (e.code.startsWith('Digit')) { const n = +e.code.slice(5); if (n >= 1 && n <= HOTBAR) this.selectSlot(n - 1); }
    });
    on(window, 'keyup', (e: KeyboardEvent) => { if (e.code === settings.keys.forward) this.dashRun = false; });
    // меню браузера/другое окно «съело» отпускание кнопок — сбрасываем всё зажатое, иначе камера и клавиши залипают
    const release = () => { this.lmb = false; this.dashRun = false; if (this.rmb) { this.rmb = null; this.unlock(); } };
    on(window, 'blur', release);
    on(document, 'visibilitychange', () => { if (document.hidden) release(); });
    // Управление как в Roblox: курсор свободный, камера — зажатая ПКМ (курсор прячется на время поворота).
    on(cv, 'mousedown', (e: MouseEvent) => {
      if (this.paused || this.uiOpen || this.dead) return;
      audio.unlock();
      if (this.fp && !this.transport.driving) {
        if (!this.locked) { this.fpLock(); return; }       // первый клик — только захват мыши
        if (e.button === 2) { this.rightClick(); return; } // ПКМ — сразу действие (камеру крутит мышь)
      } else this.setMouse(e);
      if (e.button === 2) { this.rmb = { t: performance.now(), moved: 0, x: e.clientX, y: e.clientY }; this.lock(); return; }
      if (e.button !== 0) return;
      if (this.build.def?.kind === 'link') { this.linkClick(0); return; }
      if (this.bpMode.mode === 'select') { if (this.bpMode.selEnd) this.bpMode.selStart = [...this.bpMode.selEnd]; return; }
      if (this.bpMode.mode === 'paste') { this.pasteBp(); return; }
      if (this.build.active) {
        if (this.build.removing) { this.removeAimed(); return; }
        const p = this.build.placements[0];
        if (this.build.def?.kind === 'level' && p) { this.build.dragStart = [p.x, p.z]; return; }
        if ((this.build.def?.kind === 'belt' || this.build.def?.kind === 'pipe' || this.build.def?.kind === 'fpipe' || this.build.def?.kind === 'rail' || this.build.def?.kind === 'wall' || this.build.def?.kind === 'floor') && p) { this.build.dragStart = [p.x, p.z]; this.build.dragLvl = p.lvl; return; }
        this.placeAll();
        return;
      }
      this.lmb = true; this.lmbClick = true;
    });
    on(window, 'mouseup', (e: MouseEvent) => {
      if (e.button === 2 && this.rmb) {
        const click = this.rmb.moved < 6 && performance.now() - this.rmb.t < 350;
        this.rmb = null;
        this.unlock();
        this.setMouse(e);
        if (click && !this.paused && !this.uiOpen) this.rightClick();
        return;
      }
      if (e.button !== 0) return;
      this.lmb = false;
      if (this.build.dragStart) { this.placeAll(); this.build.dragStart = null; }
      if (this.bpMode.mode === 'select' && this.bpMode.selStart) this.finishCapture();
    });
    on(cv, 'contextmenu', (e: Event) => e.preventDefault());
    on(document, 'mousemove', (e: MouseEvent) => {
      // вид от первого лица: мышь (с захватом) всегда вращает взгляд
      if (this.fp && !this.transport.driving) {
        if (!this.locked || this.uiOpen || this.paused) { if (this.uiOpen) this.setMouse(e); return; }
        if (this.skipMove > 0) { this.skipMove--; return; }
        const mx = e.movementX, my = e.movementY;
        if (Math.abs(mx) > 250 || Math.abs(my) > 250) return;
        this.yaw -= mx * 0.0032 * settings.sens;
        this.pitch = clamp(this.pitch + my * 0.0032 * settings.sens * (settings.invertY ? -1 : 1), -1.45, 1.45);
        return;
      }
      if (this.rmb && !(e.buttons & 2)) { this.rmb = null; this.unlock(); } // ПКМ отпущена вне страницы
      if (this.lmb && !(e.buttons & 1)) this.lmb = false;
      if (this.rmb) {
        // Браузер иногда шлёт «скачок» в момент захвата/отпускания указателя — такие события отбрасываем.
        if (this.skipMove > 0) { this.skipMove--; return; }
        const mx = e.movementX, my = e.movementY;
        if (Math.abs(mx) > 250 || Math.abs(my) > 250) return;
        this.rmb.moved += Math.abs(mx) + Math.abs(my);
        this.yaw -= mx * 0.0045 * settings.sens;
        this.pitch = clamp(this.pitch + my * 0.0038 * settings.sens * (settings.invertY ? -1 : 1), -0.25, 1.45);
        return; // курсор «замер» на месте нажатия
      }
      this.setMouse(e);
    });
    on(cv, 'wheel', (e: WheelEvent) => {
      e.preventDefault();
      if (this.paused || this.uiOpen) return;
      if (this.keys.has('ControlLeft')) { this.selectSlot((this.hud.selected + (e.deltaY > 0 ? 1 : HOTBAR - 1)) % HOTBAR); return; }
      // колёсико: ближе упора — в глаза героя, отдалить — обратно вид со стороны
      if (this.fp) { if (e.deltaY > 0) { this.dist = 4; this.setFp(false); } return; }
      if (e.deltaY < 0 && this.dist <= 3.05) { this.setFp(true); return; }
      this.dist = clamp(this.dist * (e.deltaY > 0 ? 1.12 : 0.89), 3, 46);
    }, { passive: false });
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === cv; this.skipMove = 2;
      // от первого лица Esc снимает захват мыши — это пауза (если окно не открывали мы сами)
      if (this.fp && !this.locked && !this.fpUnlocking && !this.uiOpen && !this.paused && !this.dead) this.setPaused(true);
      if (!this.locked) this.fpUnlocking = false;
      this.hud.root.classList.toggle('fp-free', this.fp && !this.locked);
    });
    on(document, 'visibilitychange', () => { if (document.hidden) void this.save(); });
  }
  /** Последняя позиция курсора в координатах экрана (−1..1). */
  private mouse = new THREE.Vector2(0, 0);
  private rmb: { t: number; moved: number; x: number; y: number } | null = null;
  private skipMove = 0;
  private dashRun = false; private fwdTap = -1e9;
  /** Сглаженная дистанция камеры с учётом рельефа (без рывков при повороте). */
  private camD = 9;
  private ray = new THREE.Raycaster();
  private setMouse(e: MouseEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.hud.moveTarget(e.clientX, e.clientY);
  }
  /** Луч из камеры через курсор. */
  private mouseRay(): { o: THREE.Vector3; dir: THREE.Vector3 } {
    this.ray.setFromCamera(this.mouse, this.camera);
    return { o: this.ray.ray.origin, dir: this.ray.ray.direction };
  }
  /** Короткий клик ПКМ (без поворота камеры): отмена стройки / снять связь / съесть. */
  private rightClick() {
    if (this.build.def?.kind === 'link') { this.linkClick(2); return; }
    if (this.bpMode.active) { this.bpMode.stop(); this.hud.setBuildHint(null); return; }
    if (this.build.active) { this.build.stop(); this.hud.setBuildHint(null); return; }
    this.useItem();
  }
  private lock() {
    document.body.classList.add('cam-drag'); // курсор прячется на время поворота
    if (!settings.camLock) return; // по умолчанию без захвата — браузер не показывает свою плашку
    this.skipMove = 1;
    this.input.lockPointer(this.renderer.domElement); // N1ks Engine: «сырая» мышь без ускорения ОС, иначе обычный захват
  }
  /** Вид от первого лица: включить/выключить (запоминается в настройках). */
  setFp(on: boolean) {
    if (this.transport.driving && on) { this.hud.toast('За рулём — вид со стороны'); return; }
    this.fp = on; settings.firstPerson = on; saveSettings(settings);
    this.hud.root.classList.toggle('fp', on); this.hud.root.classList.toggle('fp-free', on && !this.locked);
    this.char.setFirstPerson(on);
    this.rmb = null; document.body.classList.remove('cam-drag');
    if (on) { this.pitch = clamp(this.pitch - 0.42, -1.45, 1.45); this.fpLock(); this.hud.toast(`Вид от первого лица · ${keyName(settings.keys.view)} или колёсико назад — вид со стороны`); }
    else { this.pitch = clamp(this.pitch + 0.42, -0.25, 1.45); this.fpUnlocking = true; if (document.pointerLockElement) document.exitPointerLock(); else this.fpUnlocking = false; }
    this.hud.refreshKeys();
  }
  private fpLock() {
    this.skipMove = 1;
    this.input.lockPointer(this.renderer.domElement);
  }
  private unlock() {
    document.body.classList.remove('cam-drag');
    if (!document.pointerLockElement) return;
    document.exitPointerLock();
  }

  setPaused(p: boolean) {
    if (this.paused === p) return;
    this.paused = p;
    this.keys.clear(); this.lmb = false;
    if (p) { this.unlock(); this.rmb = null; void this.save(); }
    this.onPause(p);
  }
  get uiOpen() { return !!this.plantConsole?.open || !!this.achEl || !!this.tpEl || !!this.bpEl || this.hud.invOpen || this.buildMenu.open || this.panel.open || this.researchPanel.open || this.bigmap.open || this.wiki.open || !!this.marketPanel?.open; }
  private toggleInv(open: boolean) {
    this.hud.toggleInv(open);
    this.keys.clear(); this.lmb = false;
    audio.click();
    this.unlock();
  }
  private openUi(kind: 'build' | 'panel' | 'research' | 'map' | 'wiki' | 'market', b?: Bld, article?: string) {
    if (this.hud.invOpen) this.hud.toggleInv(false);
    this.keys.clear(); this.lmb = false;
    this.build.dragStart = null;
    this.panel.show(null); this.buildMenu.show(false); this.researchPanel.show(false); this.bigmap.show(false); this.wiki.show(false); this.marketPanel.show(false);
    if (kind === 'build') this.buildMenu.show(true);
    else if (kind === 'market') this.marketPanel.show(true);
    else if (kind === 'map') this.bigmap.show(true);
    else if (kind === 'wiki') this.wiki.show(true, article);
    else if (kind === 'research') this.researchPanel.show(true);
    else this.panel.show(b ?? null);
    this.hud.setUiOpen(true);
    audio.click();
    this.unlock();
  }
  /** Пульт станции на весь экран: все рычаги, приборы и мониторы сразу. */
  openConsole(b: Bld) {
    if (!b.def.ctl?.console) return;
    if (this.hud.invOpen) this.hud.toggleInv(false);
    this.keys.clear(); this.lmb = false; this.build.dragStart = null;
    this.panel.show(null); this.buildMenu.show(false); this.researchPanel.show(false); this.bigmap.show(false); this.wiki.show(false); this.marketPanel.show(false);
    this.plantConsole.show(b);
    this.hud.setUiOpen(true);
    this.unlock(); if (document.pointerLockElement) { this.fpUnlocking = true; document.exitPointerLock(); }
  }
  /** Станция для Q: рычаг рядом, цех, в котором стоим, или станция под прицелом. */
  private consoleTarget(): Bld | null {
    if (this.ctlAim?.b.def.ctl?.console) return this.ctlAim.b;
    if (this.walkIn?.def.ctl?.console) return this.walkIn;
    const a = this.aimBld; if (a?.def.ctl?.console && this.reachBld(a)) return a;
    return null;
  }
  closeUi() {
    if (this.plantConsole?.open) { this.plantConsole.hide(); audio.close(); }
    if (this.hud.invOpen) this.hud.toggleInv(false);
    this.buildMenu.show(false); this.panel.show(null); this.researchPanel.show(false); this.bigmap.show(false); this.wiki.show(false); this.marketPanel.show(false);
    this.hud.setUiOpen(false);
    this.keys.clear();
  }
  private selectSlot(i: number) {
    this.hud.select(i);
    const s = this.inv.slots[i];
    const it = s ? ITEMS[s.id] : null;
    const tool = !it ? null : it.id === 'wrench' ? 'wrench' : it.weapon && !it.weapon.melee ? 'gun' : it.tool?.kind ?? null;
    if (tool !== this.heldTool) { this.heldTool = tool; if (this.fx && tool) audio.equip(); }
    this.char.setTool(tool ?? (it ? 'item:' + it.id : null));   // любой предмет в руке виден
  }
  private heldTool: string | null = null; private surfT = 0;

  /** Поверхность под ногами: звук шага и цвет пыли. */
  private surfaceAt(x: number, z: number, ground: number, bFloor: number): { s: string; color: number } {
    if (bFloor > ground + 0.02) { const b = this.factory.at(x, z, 0) ?? this.factory.at(x, z, 1); return b && (b.def.kind === 'floor' || b.def.kind === 'stairs') ? { s: 'wood', color: 0xb89a6a } : { s: 'metal', color: 0x9a9488 }; }
    if (this.townCells.has(Math.floor(x) + ',' + Math.floor(z))) return { s: 'stone', color: 0xa39a8a };
    if (ground < WATER_LEVEL - 0.02) return { s: 'water', color: 0xcfe8f6 };
    const t = this.chunks.gen.cell(Math.floor(x), Math.floor(z), ground, 0.2).tile;
    if (ground > TERRAIN_U.uSnow.value + 1 && (t === Tile.Rock || t === Tile.Gravel)) return { s: 'sand', color: 0xf2f4f6 }; // снег на вершинах
    switch (t) {
      case Tile.Sand: case Tile.DesertSand: return { s: 'sand', color: 0xd9c48a };
      case Tile.Salt: return { s: 'sand', color: 0xe8e4da };
      case Tile.Snow: return { s: 'sand', color: 0xf2f4f6 };
      case Tile.Rock: case Tile.Gravel: case Tile.Coal: case Tile.Iron: case Tile.Copper: case Tile.Tin: case Tile.Uranium: return { s: 'stone', color: 0x8f8a82 };
      case Tile.Dirt: case Tile.Mud: case Tile.Clay: case Tile.Oil: return { s: 'grass', color: 0x8a6a4a };
      case Tile.DryGrass: return { s: 'grass', color: 0xa89a5a };
      default: return { s: 'grass', color: 0x6f8a4a };
    }
  }
  /** Шаг или приземление (side 0): звук по поверхности и пыль из-под ступни. */
  private footFx(side: number, power: number) {
    const sf = this.surf;
    if (side === 0) {
      const pw = Math.min(1.4, power);
      audio.land(sf.s, pw);
      if (sf.s === 'water') this.fx.splash(this.pos.x, this.pos.z, 0.4 + pw * 0.5); else this.fx.landRing(this.pos.x, this.pos.y, this.pos.z, sf.color, pw - 0.5);
      this.camDipV -= 1.2 + pw * 2.2; if (pw > 1.05) this.shakeT = Math.max(this.shakeT, 0.12);
      return;
    }
    audio.step(sf.s, power);
    const p = this.char.footPos(side, _fxA);
    if (sf.s === 'water') { this.fx.splash(p.x, p.z, 0.12 + power * 0.2); return; }
    if (sf.s === 'metal' || sf.s === 'wood') return;
    const run = power > 0.7, n = sf.s === 'sand' ? (run ? 4 : 2) : run ? 3 : 1;
    this.fx.dust(p.x, this.pos.y, p.z, sf.color, n, 0.35, 0.35 + power * 0.3, -Math.sin(this.facing) * power * 0.8, -Math.cos(this.facing) * power * 0.8, sf.s === 'grass' ? 0.07 : 0.1);
    // мягкое облачко пыли из-под ноги на бегу по песку и земле
    if (run && (sf.s === 'sand' || sf.s === 'stone') && Math.random() < 0.7) this.smokeFx.puff('dust', p.x, this.pos.y + 0.05, p.z, 0.55, -Math.sin(this.facing) * 0.6, -Math.cos(this.facing) * 0.6);
    if (sf.s === 'grass' && run && Math.random() < 0.5) this.fx.chips(p.x, this.pos.y + 0.05, p.z, 0x5f9a3a, 2, -Math.sin(this.facing) * 0.4, -Math.cos(this.facing) * 0.4, this.pos.y);
  }
  /** Эффекты персонажа каждый кадр: шлейф инструмента, пламя и гул ранца. */
  private updateCharFx(dt: number) {
    const k = this.char.swinging;
    if (k > 0 || this.trailOn) {
      this.trailOn = k > 0;
      const tool = this.heldTool;
      this.fx.swingTrail(this.char.toolTip(_fxA, tool ? 0.15 : 0.02), this.char.toolTip(_fxB, tool === 'wrench' ? 0.5 : tool ? 0.7 : 0.16), tool === 'gun' ? 0 : k, tool === 'axe' || tool === 'pick' ? 0xfff0d0 : 0xcfe0ff);
    }
    const jet = this.jetOn && !this.dead;
    this.fx.jet(jet, this.char.jetPos(-1, _fxA), this.char.jetPos(1, _fxB), dt, this.vel.x, this.vel.z);
    if (jet && Math.random() < dt * 30) { // ранец: язык пламени и дымный хвост
      for (const sd of [-1, 1]) { const q = this.char.jetPos(sd, _fxA); this.smokeFx.puff('fire', q.x, q.y - 0.1, q.z, 0.45); if (Math.random() < 0.5) this.smokeFx.puff('light', q.x, q.y - 0.35, q.z, 0.5); }
    }
    if (jet && !this.jetSnd) this.jetSnd = audio.loopCtl('jet');
    this.jetSnd?.set(jet ? 0.42 : 0, 0.9 + Math.min(0.5, Math.abs(this.vel.y) * 0.04));
    this.jetOn = false;
    this.fx.update(dt);
  }
  private trailOn = false;
  private heldItem() { const s = this.inv.slots[this.hud.selected]; return s ? ITEMS[s.id] : null; }

  private useItem() {
    const it = this.heldItem();
    if (it?.id === 'ore_scanner') { this.scanOres(); return; } // пакет «Мир»
    if (it?.food || it?.heal) { // heal — лекарства и аптечки (пакет «Контент»)
      if ((!it.food || this.hunger >= 99) && this.hp >= 99) { this.hud.toast(it.food ? 'Вы не голодны' : 'Вы здоровы', undefined, 'warn'); return; }
      this.hunger = Math.min(100, this.hunger + (it.food ?? 0)); this.hp = Math.min(100, this.hp + 2 + (it.heal ?? 0));
      this.inv.removeAt(this.hud.selected, 1);
      audio.eat(); this.char.eat();
      this.selectSlot(this.hud.selected);
    }
  }

  private resize() {
    fitView(this.renderer, this.camera, window.innerWidth, window.innerHeight, this.post); // N1ks Engine
  }

  // ───────── цикл ─────────
  /**
   * N1ks Engine: игра как набор систем. Порядок — порядок выполнения в кадре. 'sim' — только во время симуляции
   * (не на паузе; в общем мире — всегда), 'always' — каждый кадр. Каждая система видна в профайлере (F3).
   */
  private initSystems() {
    const S = this.systems, sched = new Schedule();
    sched.every(1, () => this.updateTowns(false));            // города: раз в секунду
    sched.every(2, () => this.checkAchievements());           // достижения: раз в 2 с
    sched.every(60, () => void this.save(), { first: 60 });   // автосохранение: раз в минуту
    S.add({ name: 'игрок', frame: (dt) => { this.pad = this.uiOpen ? null : readGamepad(); this.padJump = !!this.pad?.buttons[0]; this.updatePlayer(dt); } });
    S.add({ name: 'стройка', frame: () => this.updateBuild() });
    S.add({ name: 'добыча', frame: (dt) => this.updateGather(dt) });
    S.add({ name: 'эффекты', frame: (dt) => { this.updateParticles(dt); this.smokeFx.update(dt); this.rocketFx.update(dt); this.updateCharFx(dt); } });
    S.add({ name: 'существа', frame: (dt) => this.creatures.update(dt) });
    S.add({ name: 'места', frame: (dt) => { this.sites.update(dt, this.pos.x, this.pos.z); this.updateMeteors(dt); } }); // пакет «Мир»
    S.add({ name: 'транспорт', frame: (dt) => this.transport.update(dt, this.pos.x, this.pos.z) });
    S.add({ name: 'мегапроекты', frame: (dt) => this.updateMegaVisual(dt) });
    S.add({ name: 'рабочие', frame: (dt) => {
      this.combatCd -= dt;
      this.workers.setPlayer(this.pos);
      this.workers.update(dt, this.pos, (a) => { if (!this.auth || this.sandbox) return true; a *= Math.max(0.3, 1 - this.bonus.wage); if (this.money < a) return false; this.money -= a; return true; }); // wage — «Трудовой договор»
    } });
    S.add({ name: 'расписание', frame: (dt) => { this.autoTune(dt); sched.update(dt); } });
    S.add({ name: 'сеть', when: 'always', frame: (dt) => this.mp?.update(dt) });
    S.add({ name: 'чанки', when: 'always', frame: () => { this.chunks.update(this.pos.x, this.pos.z, this.paused ? 2 : 5); this.grassF.update(this.pos.x, this.pos.z); } });
  }

  /** Кадр (N1ks Engine Loop вызывает его после тиков симуляции; ограничение FPS и счётчик — в движке). */
  private frame = (dt: number, now: number) => {
    this.systems.frame(dt, now); // N1ks Engine: системы мира по порядку (см. initSystems)
    this.updateCamera(dt);
    audio.setListener(this.camera.position.x, this.camera.position.z, this.yaw);
    if (!this.paused) {
      this.humT -= dt;
      if (this.humT <= 0) {
        this.humT = 0.9 + Math.random() * 0.6;
        let best: Bld | null = null, bd = 18;
        for (const b of this.factory.list) if (b.working && b.def.kind !== 'belt' && b.def.kind !== 'splitter') { const d = Math.hypot(b.cx - this.pos.x, b.cz - this.pos.z); if (d < bd) { bd = d; best = b; } }
        if (best) audio.machine({ x: best.cx, z: best.cz });
      }
    }
    {
      const b = this.chunks.biomeAt(this.pos.x, this.pos.z), zone = b === 3 || b === 4 ? 1 : b === 2 ? 2 : 0; // пустыня/солончак, горы
      // видимая атмосфера: время и погода по настройкам игрока (игровые часы и погода мира не меняются)
      const v = this.atmos.update(dt, settings.atmos, this.time, this.weather.type, this.weather.cur);
      this.weather.vis = { rain: v.rain, sand: v.sand, wind: v.wind };
      this.weather.update(dt, this.camera.position, zone, this.sky.night, this.paused);
      this.sky.overcast = v.overcast; this.sky.fogAmt = v.fog; this.sky.sand = v.sand; this.sky.flash = v.flash ? this.weather.flash : 0;
      // снегопад вокруг камеры (на видеокарте), метель — быстрее и с порывами
      const su = this.snowU, gust = Math.max(0, Math.sin(now * 0.00021) * Math.sin(now * 0.00053 + 1)) * 1.2;
      su.uTime.value = now / 1000; su.uWind.value.set(0.9 * v.wind, 0.3 * v.wind); su.uGust.value = gust * v.wind;
      const blizzard = v.wind > 1.8;
      this.snowfall.set(9000 * Math.min(1, v.snow) * curGfx().precip, this.camera.position, this.renderer.domElement.height / Math.tan((this.camera.fov * Math.PI) / 360) * 0.5, blizzard ? 1.7 : 1);
      // ветер: слышно в непогоду, на высоте и в метель
      const windK = Math.max(0, v.wind - 0.6) * 0.6 + v.snow * 0.3 + Math.max(0, (this.pos.y - 30) / 60);
      if (!this.windSnd && windK > 0.08 && audio.started) this.windSnd = audio.wind();
      this.windSnd?.setWind(Math.min(2, windK), gust * v.wind);
    }
    this.sky.smog += (Math.min(1, Math.max(0, (this.pollution.at(this.pos.x, this.pos.z) - 20) / 120)) - this.sky.smog) * Math.min(1, dt);
    this.sky.update(this.atmos.t, this.pos, this.camera.position, now / 1000);
    this.sky.sun.shadow.intensity = 1 - 0.7 * this.sky.overcast - 0.25 * this.sky.fogAmt;
    TERRAIN_U.uCover.value = BLD_U.uCover.value = this.atmos.cover;
    _c.copy(this.sky.hemi.color).multiplyScalar(this.sky.hemi.intensity * 0.75).add(_c2.copy(this.sky.sun.color).multiplyScalar(this.sky.sun.intensity * 0.32));
    this.smokeFx.setLight(_c);
    this.snowfall.setLight(_c2.copy(_c).multiplyScalar(1.1).addScalar(0.08));
    // материалы построек: время (вибрация, огонь), мокро после дождя, отражения по яркости неба
    BLD_U.uTime.value = now / 1000; WIND_U.uTime.value = now / 1000;
    { const target = Math.max(0.2, this.atmos.vis.wind * 0.55 + this.atmos.vis.rain * 0.3); WIND_U.uWind.value += (target - WIND_U.uWind.value) * Math.min(1, dt * 0.3); this.smokeFx.wind.x = 0.25 + WIND_U.uWind.value * 0.8; }
    BLD_U.uWet.value = TERRAIN_U.uWet.value = this.atmos.wet;
    { const env = envFor(this.renderer), day = 1 - this.sky.night, k = (0.06 + 0.84 * day) * (1 - 0.35 * this.sky.overcast); this.factory.setEnv(env, k); this.sky.setWaterEnv(env, k * 0.3); }
    // экранный пульт закрывает весь мир: не рисуем сцену (станции продолжают работать в такте)
    if (this.plantConsole?.open) return;
    this.prof.measure('фабрика', () => this.factory.render(this.paused ? 0 : dt, this.loop.alpha, this.camera.position));
    this.updateLights(dt);
    this.prof.measure('интерфейс', () => this.updateHud(dt));
    this.post.setNight(this.sky.night);
    this.prof.measure('отрисовка', () => this.post.render());
  };

  /** Фиксированный шаг симуляции (20 раз/с) — сюда же позже придут машины и конвейеры. */
  /** Что видят моды (onStart / onTick). */
  private modCtxCache: ModCtx | null = null;
  modCtx(): ModCtx {
    if (this.modCtxCache) return this.modCtxCache;
    const g = this; // eslint-disable-line @typescript-eslint/no-this-alias
    this.modCtxCache = {
      toast: (m) => g.hud.toast(String(m)),
      get money() { return g.money; }, addMoney: (n) => { if (g.auth && Number.isFinite(n)) g.money += n; },
      give: (id, n = 1) => { if (ITEMS[id]) g.giveItems({ [id]: Math.max(1, Math.floor(n)) }); },
      hasResearch: (id) => g.research.has(id),
      get day() { return g.day; }, get time() { return g.time; },
      get player() { return { x: g.pos.x, y: g.pos.y, z: g.pos.z }; },
      buildings: () => g.factory.list.filter((b) => !b.town).map((b) => ({ id: b.def.id, x: b.x, z: b.z, status: b.status, working: b.working })),
      game: g,
    };
    return this.modCtxCache;
  }
  /** Вызвать хуки модов; сломанный хук отключается, игрок видит сообщение. */
  private runModHooks(kind: 'start' | 'tick') {
    const h = modHooks(); const list = h[kind] as [string, (ctx: ModCtx, dt: number) => void][];
    for (let i = list.length - 1; i >= 0; i--) {
      try { list[i][1](this.modCtx(), TICK); }
      catch (e) { const id = list[i][0]; list.splice(i, 1); console.warn('[мод]', id, e); this.hud.toast(`Мод «${id}» выдал ошибку и отключён до перезапуска: ${(e as Error)?.message ?? e}`, undefined, 'warn'); }
    }
  }
  private tick() {
    if (modHooks().tick.length) this.runModHooks('tick');
    if (this.auth) {
      this.market.tick(TICK, this.factory.sat, (e) => { this.hud.toast(`Рынок · ${e.title}: ${e.desc}`, undefined, e.kind === 'crash' || e.kind === 'dump' ? 'warn' : 'good'); audio.play('ui_confirm', 0.4); });
      this.money += this.market.bankTick(TICK, DAY_SECONDS / this.rules.daySpeed, this.money, (t, w) => this.hud.toast(t, undefined, w ? 'warn' : undefined));
    }
    if (this.sandbox) this.money = SANDBOX_MONEY;
    if (this.weather.raining) {
      for (const b of this.factory.list) if (b.fire > 0) b.fire = Math.max(0, b.fire - TICK * 2); // дождь тушит
      this.pollution.wash?.(TICK);
    }
    // пакет «Мир»: метеориты роняет только хост (раз в 20–40 мин), остальным приходит op «meteor»
    if (this.auth) { this.meteorT -= TICK; if (this.meteorT <= 0) { this.meteorT = 1200 + Math.random() * 1200; if (!this.meteorFall()) this.meteorT = 60; } }
    this.upkeepT += TICK;
    if (this.upkeepT >= 10 && this.auth) { this.upkeepT = 0; const u = this.transport.upkeep() / 6; if (u > 0) this.money -= u; }
    this.pollution.tick(TICK);
    this.tickEcology(TICK);
    this.factory.tick(TICK);
    this.time += TICK * this.rules.daySpeed / DAY_SECONDS;
    if (this.time >= 1) { this.time -= 1; this.day++; }
    if (this.hungerOn) {
      this.hunger = Math.max(0, this.hunger - (TICK * 100) / (45 * 60) * Math.max(0.3, 1 - this.bonus.hunger)); // hunger — «Сытный рацион»
      if (this.hunger <= 0) this.hp = Math.max(1, this.hp - TICK / 6);
    }
    if (this.hunger > 40 && this.hp < 100) this.hp = Math.min(100, this.hp + TICK / 4);
  }

  private updatePlayer(dt: number) {
    const k = settings.keys, K = this.keys;
    if (this.transport.driving) {
      const c = this.transport.driving, act = !this.uiOpen && !this.dead;
      const P = this.pad;
      const th = act ? Math.max(-1, Math.min(1, (K.has(k.forward) ? 1 : 0) - (K.has(k.back) ? 1 : 0) + (P ? P.rt - P.lt : 0))) : 0;
      const st = act ? Math.max(-1, Math.min(1, (K.has(k.right) ? 1 : 0) - (K.has(k.left) ? 1 : 0) + (P?.lx ?? 0))) : 0;
      const lift = act ? (K.has(k.jump) ? 1 : 0) - (K.has(k.sprint) || K.has('ShiftRight') ? 1 : 0) : 0;   // дирижабль: вверх/вниз
      this.transport.drive(dt, th, st, (items) => {
        const pool = items ?? Object.values(ITEMS).filter((i) => i.fuel && i.id !== 'fuel_can').sort((a, b) => b.fuel! - a.fuel!).map((i) => i.id);
        for (const id of pool) if (this.inv.count(id) > 0) { this.inv.removeId(id, 1); return id === 'fuel_can' ? 30 : ITEMS[id].fuel ?? 0; }
        return 0;
      }, lift, act && (K.has(k.sprint) || K.has('ShiftRight')));
      const V = VEHICLES[c.type], cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
      this.pos.set(c.x + V.seat[0] * cs + V.seat[2] * sn, c.y + V.seat[1] - 0.9, c.z - V.seat[0] * sn + V.seat[2] * cs);
      this.vel.set(0, 0, 0); this.grounded = true; this.swim = false;
      this.facing = c.yaw;
      this.char.root.position.copy(this.pos); this.char.root.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ');
      this.char.update(dt, 0, false, false, 0);
      return;
    }
    const active = !this.hud.invOpen && !this.dead;
    let fx = 0, fz = 0;
    if (active) {
      if (K.has(k.forward)) fz += 1; if (K.has(k.back)) fz -= 1;
      if (K.has(k.right)) fx += 1; if (K.has(k.left)) fx -= 1;
      const P = this.pad;
      if (P) {
        fz -= P.ly; fx += P.lx;
        // правый стик — камера (как мышь: чувствительность и инверсия из настроек)
        const sens = 2.6 * settings.padSens * dt;
        this.yaw -= P.rx * sens;
        this.pitch = clamp(this.pitch + P.ry * sens * 0.75 * (settings.invertY ? -1 : 1), this.fp ? -1.45 : -0.25, 1.45);
      }
    }
    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
    let dx = fwdX * fz - fwdZ * fx, dz = fwdZ * fz + fwdX * fx;
    const len = Math.hypot(dx, dz);
    let speed = (active && (K.has(k.sprint) || (this.dashRun && K.has(k.forward)) || !!this.pad?.buttons[10]) ? 8.2 : 5) * (1 + this.bonus.speed);
    if (this.swim) speed *= 0.55;
    if (len > 0) { dx /= len; dz /= len; }
    const accel = this.grounded ? 14 : 5;
    this.vel.x += (dx * speed * Math.min(1, len) - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (dz * speed * Math.min(1, len) - this.vel.z) * Math.min(1, accel * dt);

    if (active && (K.has(k.jump) || this.padJump) && (this.grounded || this.swim)) {
      if (this.swim) this.vel.y = 2.2; else { this.vel.y = 7.4; this.grounded = false; audio.jump(); this.fx.dust(this.pos.x, this.pos.y, this.pos.z, this.surf.color, 5, 0.9, 0.4); }
    }
    this.vel.y -= 22 * dt;
    // реактивный ранец: в воздухе зажат «прыжок»
    if (this.hasJet && active && !this.grounded && !this.swim && (K.has(k.jump) || this.padJump)) {
      if (this.jetFuel <= 0 && this.inv.removeId('fuel_can', 1)) this.jetFuel = 60;
      if (this.jetFuel > 0) {
        this.jetFuel -= dt; this.flags.flew = true;
        const ceil = this.chunks.heightAt(this.pos.x, this.pos.z) + 45;
        this.vel.y = Math.min(this.vel.y + 34 * dt, this.pos.y < ceil ? 7 : 0);
        this.jetOn = true;
      } else if (Math.random() < dt) this.hud.toast('Ранцу нужны канистры топлива', undefined, 'warn');
    }

    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    // крутые склоны: не даём забегать на «стены»
    const hNow = this.chunks.heightAt(this.pos.x, this.pos.z), hNext = this.chunks.heightAt(nx, nz);
    const step = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    if (this.grounded && step > 1e-4 && (hNext - hNow) / step > 1.7) { nx = this.pos.x; nz = this.pos.z; this.vel.x *= 0.5; this.vel.z *= 0.5; }
    // столкновения с деревьями и камнями
    this.chunks.forNear(nx, nz, (c) => {
      for (const n of c.solid) {
        const r = NODES[n.type].radius * n.scale + 0.3;
        const ox = nx - n.x, oz = nz - n.z, d2 = ox * ox + oz * oz;
        if (d2 < r * r && d2 > 1e-6 && this.pos.y < n.y + NODES[n.type].height * n.scale + 0.6) {
          const d = Math.sqrt(d2); nx = n.x + (ox / d) * r; nz = n.z + (oz / d) * r;
        }
      }
    });
    // постройки на всех этажах: низкие относительно ног — пол, высокие — стена
    let bFloor = this.factory.floorAt(nx, nz, this.pos.y + 0.55);
    let walkIn: Bld | null = null;
    const R = 0.32, py = this.pos.y;
    for (let cz = Math.floor(nz) - 1; cz <= Math.floor(nz) + 1; cz++) for (let cx = Math.floor(nx) - 1; cx <= Math.floor(nx) + 1; cx++) {
      const top = this.townCells.get(cx + ',' + cz);
      if (top === undefined || top < py) continue;
      const qx = clamp(nx, cx, cx + 1), qz = clamp(nz, cz, cz + 1), ddx = nx - qx, ddz = nz - qz, dd = Math.hypot(ddx, ddz);
      if (dd > 1e-5 && dd < R) { nx = qx + (ddx / dd) * R; nz = qz + (ddz / dd) * R; }
    }
    for (let cz = Math.floor(nz) - 1; cz <= Math.floor(nz) + 1; cz++) for (let cx = Math.floor(nx) - 1; cx <= Math.floor(nx) + 1; cx++) for (let l = 0; l <= 3; l++) {
      const b = this.factory.at(cx, cz, l);
      if (!b || b.def.kind === 'stairs' || b.def.gate) continue;
      let wTop = -1e9;
      if (b.def.walk) {
        const wh = this.factory.walkH(b, cx, cz);
        if (wh !== null) {
          const fy = b.y + 0.15 + wh;
          // пол цеха, площадка или ступень: если до неё можно шагнуть — это пол, иначе — стенка высотой до площадки
          if (fy <= py + 0.55) { if (cx === Math.floor(nx) && cz === Math.floor(nz) && py + 0.55 >= b.y) { bFloor = Math.max(bFloor, fy); walkIn = b; } continue; }
          wTop = fy;
        }
      }
      const base = b.lvl > 0 ? b.y : Math.min(b.y, b.minY) - 1;
      const top = wTop > -1e8 ? wTop : b.y + (b.def.kind === 'belt' || b.def.kind === 'splitter' || b.def.kind === 'sorter' ? 0.3 : 0) + (b.def.kind === 'lift' ? b.rise : b.def.height);
      if (py + 1.7 < base || py > top + 0.05) continue; // нет вертикального пересечения
      // тонкая стена цеха занимает только полосу посередине клетки, вдоль своей длины
      let x0 = cx, x1 = cx + 1, z0 = cz, z1 = cz + 1;
      const th = b.def.thin;
      if (th) { if (b.rot % 2 === 0) { z0 = cz + 0.5 - th / 2; z1 = cz + 0.5 + th / 2; } else { x0 = cx + 0.5 - th / 2; x1 = cx + 0.5 + th / 2; } }
      const qx = clamp(nx, x0, x1), qz = clamp(nz, z0, z1), ddx = nx - qx, ddz = nz - qz, dd = Math.hypot(ddx, ddz);
      if (dd >= R) continue;
      if (top <= py + 0.55) { bFloor = Math.max(bFloor, top); continue; }
      if (dd < 1e-5) {
        const ex = [nx - x0, x1 - nx, nz - z0, z1 - nz], m = Math.min(...ex), i = ex.indexOf(m);
        if (i === 0) nx = x0 - R; else if (i === 1) nx = x1 + R; else if (i === 2) nz = z0 - R; else nz = z1 + R;
      } else { nx = qx + (ddx / dd) * R; nz = qz + (ddz / dd) * R; }
    }
    this.pos.x = nx; this.pos.z = nz; this.walkIn = walkIn;
    this.pos.y += this.vel.y * dt;

    const ground = this.chunks.heightAt(nx, nz);
    const floatY = WATER_LEVEL - 1.25;
    this.swim = ground < floatY - 0.1 && this.pos.y <= floatY + 0.15 && bFloor < floatY;
    const floor = Math.max(ground, floatY, bFloor);
    if (this.pos.y <= floor) {
      this.pos.y = floor; this.vel.y = Math.max(0, this.vel.y); this.grounded = true;
    } else if (this.pos.y - floor < 0.35 && this.vel.y <= 0 && this.grounded) {
      this.pos.y = floor; // прилипание к земле на спусках
    } else this.grounded = false;

    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.target && (this.lmb || this.cooldown > 0.2)) this.facing = angleLerp(this.facing, Math.atan2(this.target.x - this.pos.x, this.target.z - this.pos.z), Math.min(1, dt * 14));
    else if (hs > 0.4) this.facing = angleLerp(this.facing, Math.atan2(this.vel.x, this.vel.z), Math.min(1, dt * 12));
    if (this.fp) this.facing = this.yaw + Math.PI;     // от первого лица тело смотрит туда же, куда взгляд
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.y = this.facing;
    // взгляд на точку под курсором, постановка ног по склону, полёт
    const ag = !this.uiOpen && !this.dead ? this.aimGround : null;
    this.lookW += ((ag ? 1 : 0) - this.lookW) * Math.min(1, dt * 5);
    if (ag) {
      const ldx = ag.x - this.pos.x, ldz = ag.z - this.pos.z, ld = Math.hypot(ldx, ldz);
      if (ld > 0.8) { this.char.lookYaw = angleLerp(0, Math.atan2(ldx, ldz) - this.facing, 1); this.char.lookPitch = Math.atan2(ag.y - (this.pos.y + 1.6), ld); }
    }
    this.char.lookW = this.lookW;
    if (this.grounded && !this.swim) {
      const cs = Math.cos(this.facing), sn = Math.sin(this.facing), onFloor = bFloor > ground + 0.02;
      this.char.gndL = onFloor ? 0 : this.chunks.heightAt(this.pos.x - cs * 0.14, this.pos.z + sn * 0.14) - this.pos.y;
      this.char.gndR = onFloor ? 0 : this.chunks.heightAt(this.pos.x + cs * 0.14, this.pos.z - sn * 0.14) - this.pos.y;
    } else { this.char.gndL = 0; this.char.gndR = 0; }
    this.char.fly = this.jetOn;
    this.surfT -= dt;
    if (this.surfT <= 0) { this.surfT = 0.15; this.surf = this.surfaceAt(nx, nz, ground, bFloor); }
    this.char.update(dt, hs, !this.grounded && !this.swim, this.swim, this.vel.y);

    // вода: вход/выход и гребки
    if (this.swim !== this.wasSwim) {
      this.wasSwim = this.swim;
      const pw = Math.min(1.3, 0.35 + Math.abs(this.vel.y) * 0.08 + hs * 0.05);
      this.fx.splash(this.pos.x, this.pos.z, pw); if (this.swim) audio.splashIn(pw); else audio.step('water', 0.8);
    }
    if (this.swim) {
      this.stepT -= dt * (0.6 + hs);
      if (this.stepT <= 0) { this.stepT = hs > 1 ? 1.9 : 2.6; this.fx.ripple(this.pos.x, this.pos.z, hs > 1 ? 1.3 : 0.8, 1.1); if (hs > 1) { audio.swimStroke(); this.fx.splash(this.pos.x + Math.sin(this.facing) * 0.5, this.pos.z + Math.cos(this.facing) * 0.5, 0.15); } }
    }
    // камера: лёгкий «нырок» при приземлении, шире обзор на бегу
    const sprint = this.grounded && hs > 6.5 ? 1 : 0;
    this.fovK += (sprint - this.fovK) * Math.min(1, dt * 4);
    this.camDipV += (-90 * this.camDip - 14 * this.camDipV) * dt; this.camDip += this.camDipV * dt;
  }

  private updateCamera(dt: number) {
    // вид от первого лица: камера в глазах героя, луч действий — из центра экрана
    const fpOn = this.fp && !this.transport.driving;
    this.char.setFirstPerson(fpOn);
    if (fpOn) {
      if (this.uiOpen && document.pointerLockElement) { this.fpUnlocking = true; document.exitPointerLock(); }
      const fov = settings.fov + (settings.sprintFov ? this.fovK * 5 : 0); if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      const e = this.char.eye(this.fpEye), cp = Math.cos(this.pitch);
      e.y += this.camDip * settings.shake * 0.5;
      this.camera.position.copy(e);
      this.camera.lookAt(e.x - Math.sin(this.yaw) * cp, e.y - Math.sin(this.pitch), e.z - Math.cos(this.yaw) * cp);
      if (!this.uiOpen) { this.mouse.set(0, 0); const r = this.renderer.domElement.getBoundingClientRect(); this.hud.moveTarget(r.left + r.width / 2 + 40, r.top + r.height / 2 + 30); }
      if (this.shakeT > 0) { this.shakeT = Math.max(0, this.shakeT - dt); const k = this.shakeT * 0.12 * settings.shake; this.camera.position.x += (Math.random() - 0.5) * k; this.camera.position.y += (Math.random() - 0.5) * k; }
      return;
    }
    this.distSm += (this.dist - this.distSm) * Math.min(1, dt * 10);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const tx = this.pos.x, ty = this.pos.y + 1.7 + (this.swim ? -0.6 : 0) + this.camDip * settings.shake, tz = this.pos.z;
    const fov = settings.fov + (settings.sprintFov ? this.fovK * 5 : 0); if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    // камера не уходит под землю: ищем максимальную свободную дистанцию по лучу (мелкими шагами)
    const sx = Math.sin(this.yaw) * cp, sz = Math.cos(this.yaw) * cp;
    const wi = this.walkIn;
    const clear = (dd: number) => {
      if (ty + sp * dd < Math.max(this.chunks.heightAt(tx + sx * dd, tz + sz * dd), WATER_LEVEL) + 0.35) return false;
      if (!wi) return true;
      // внутри цеха: камера не выше ферм и не сквозь стены и машины
      if (ty + sp * dd > wi.y + (wi.def.walkCeil ?? 3.85)) return false;
      const qx = Math.floor(tx + sx * dd), qz = Math.floor(tz + sz * dd), o = this.factory.at(qx, qz, wi.lvl);
      return o !== wi || !this.factory.wallCell(wi, qx, qz);
    };
    let lim = this.distSm;
    for (let k = 1; k <= 16; k++) { const dd = (this.distSm * k) / 16; if (!clear(dd)) { lim = Math.max(1.2, (this.distSm * (k - 1)) / 16); break; } }
    // приближаемся быстро, отдаляемся плавно — без дёрганья на неровностях
    this.camD += (lim - this.camD) * Math.min(1, dt * (lim < this.camD ? 18 : 4));
    const d = this.camD;
    const cx = tx + sx * d, cz = tz + sz * d;
    const cy = Math.max(ty + sp * d, Math.max(this.chunks.heightAt(cx, cz), WATER_LEVEL) + 0.35);
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(tx, ty, tz);
    if (this.shakeT > 0) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      const k = this.shakeT * 0.35 * settings.shake;
      this.camera.position.x += (Math.random() - 0.5) * k; this.camera.position.y += (Math.random() - 0.5) * k; this.camera.position.z += (Math.random() - 0.5) * k;
    }
  }

  /** Ночное освещение: налобный фонарь + ближайшие фонари завода (пул из 8 источников). */
  private updateLights(dt: number) {
    const n = this.sky.night;
    // налобный фонарь светит вперёд по ходу: источник — в 1.8 м перед персонажем, а не над каской
    // (вплотную к голове он засвечивал шапку, и ночью она слепила)
    this.headLight.intensity = n * 4.5;
    this.headLight.position.set(this.pos.x + Math.sin(this.facing) * 1.8, this.pos.y + 1.7, this.pos.z + Math.cos(this.facing) * 1.8);
    this.lightT -= dt;
    if (this.lightT > 0) return;
    this.lightT = 0.4;
    // внутри большого цеха: его светильники горят и днём (ближайшие к игроку)
    const wl = this.walkIn?.def.walkLights;
    if (wl) {
      const b = this.walkIn!, mx = this.gfx?.lights ?? 8, pts = wl.map((q) => ({ p: this.factory.localPoint(b, [q[0], q[1], q[2]]), k: q[3] ?? 30 })).map((e) => ({ ...e, d: Math.hypot(e.p[0] - this.pos.x, e.p[2] - this.pos.z) })).sort((a, c) => a.d - c.d);
      this.lights.forEach((l, i) => { const e = i < mx ? pts[i] : undefined; if (!e) { l.intensity = 0; return; } l.position.set(e.p[0], e.p[1], e.p[2]); l.color.setHex(0xfff0d8); l.intensity = e.k; });
      return;
    }
    const lamps = n > 0.05 ? this.factory.list.filter((b) => b.working && (b.def.kind === 'lamp' || b.def.glow)).map((b) => ({ b, d: Math.hypot(b.cx - this.pos.x, b.cz - this.pos.z) })).filter((x) => x.d < 60).sort((a, c) => a.d - c.d) : [];
    const maxL = this.gfx?.lights ?? 8;
    this.lights.forEach((l, i) => {
      const e = i < maxL ? lamps[i] : undefined;
      if (!e) { l.intensity = 0; return; } // не прячем: смена числа видимых огней пересобирает шейдеры
      const lamp = e.b.def.kind === 'lamp', th = e.b.rot * Math.PI / 2;
      const ox = e.b.def.id === 'elamp' ? 0.5 : 0.38, oy = e.b.def.id === 'elamp' ? 2.4 : e.b.def.id === 'lamp' ? 1.6 : e.b.def.height * 0.85; // новые фонари — свет под колпаком
      if (lamp) l.position.set(e.b.cx + ox * Math.cos(th), e.b.y + oy, e.b.cz - ox * Math.sin(th));
      else l.position.set(e.b.cx + Math.sin(th) * (e.b.d / 2 + 0.3), e.b.y + 0.6, e.b.cz + Math.cos(th) * (e.b.d / 2 + 0.3));
      l.color.setHex(lamp ? 0xffc870 : 0xff8a3a);
      l.intensity = (e.b.def.id === 'lamp' ? 14 : lamp ? 26 * Math.max(1, e.b.def.height / 3) : 6) * Math.max(0.25, n);
    });
  }

  /** Токсичность игрока, противогаз, экологический налог. */
  private tickEcology(dt: number) {
    const toxMul = this.rules.tox, taxRate = this.rules.tax;
    const p = this.pollution.at(this.pos.x, this.pos.z);
    let masked = false;
    if (p > 30 && this.inv.count('gas_mask') > 0) {
      this.maskT -= dt;
      if (this.maskT <= 0) {
        if (this.inv.removeId('filter', 1)) { this.maskT = 60; this.maskWarned = false; }
        else if (!this.maskWarned) { this.maskWarned = true; this.hud.toast('Противогаз без фильтров не защищает!', undefined, 'warn'); }
      }
      masked = this.maskT > 0;
    }
    if (p > 30 && !masked) this.tox = Math.min(100, this.tox + ((p - 30) / 40) * toxMul * dt);
    else this.tox = Math.max(0, this.tox - 2 * dt);
    if (this.tox > 60) this.hp = Math.max(1, this.hp - (this.tox - 60) / 20 * dt);
    this.taxT += dt;
    if (this.taxT >= 60) {
      this.taxT = 0;
      const tax = Math.round(this.pollution.emitted * taxRate);
      this.pollution.emitted = 0;
      if (tax > 0 && this.auth && !this.sandbox) { this.money -= tax; this.hud.toast(`Экологический налог: −$${tax.toLocaleString('ru-RU')}`, undefined, 'warn'); }
    }
  }

  private updateQuest() {
    const q = QUESTS[this.questI];
    if (!this.questsOn || !q) { this.hud.setQuest(null); return; }
    const v = q.value({ stats: this.stats, research: this.research, money: this.money });
    if (v >= q.goal && this.auth) {
      this.money += q.reward;
      this.questI++;
      audio.quest();
      this.hud.toast(`Задание выполнено: ${q.title} · +$${q.reward}`, undefined, 'good');
      if (!QUESTS[this.questI]) this.hud.toast('Обучение пройдено! Дальше — свободная игра и исследования.', undefined, 'good');
      return;
    }
    this.hud.setQuest(q.title, q.text, v, q.goal, q.hint, this.questI, QUESTS.length);
  }
  showQuests() { this.questsOn = true; }

  // ───────── города ─────────
  /** Спрос города на сегодня: 3 товара ×1.6. */
  townDemand(town: string): string[] {
    const h = (k: number) => Math.floor(hash2(this.day, k, this.world.seed ^ town.length * 7919 ^ (town.charCodeAt(0) << 8) ^ (town.charCodeAt(town.length - 1) << 16)) * DEMANDABLE.length);
    const out: string[] = [];
    for (let k = 0; out.length < 3 && k < 20; k++) { const id = DEMANDABLE[h(k)]; if (!out.includes(id)) out.push(id); }
    return out;
  }
  contract(town: string): Contract {
    let c = this.contracts[town];
    if (!c || c.until < this.day || c.got >= c.qty) {
      if (c && c.got >= c.qty && c.until >= this.day) return c; // выполнен, ждёт следующего дня
      const r = hash2(this.day, 77, this.world.seed ^ town.length), item = DEMANDABLE[Math.floor(r * DEMANDABLE.length)];
      const price = ITEMS[item].price, qty = Math.max(5, Math.min(80, Math.round((500 + r * 700) / price / 5) * 5));
      c = this.contracts[town] = { item, qty, got: 0, reward: Math.round(qty * price * 1.5 + 100), until: this.day + 2 };
    }
    return c;
  }
  private contractProgress(town: string, id: string, n: number) {
    if (!this.auth) return;
    const c = this.contract(town);
    if (c.item !== id || c.got >= c.qty) return;
    c.got = Math.min(c.qty, c.got + n);
    if (c.got >= c.qty) { this.money += c.reward; this.stats.sold += c.reward; this.stats.contracts = (this.stats.contracts ?? 0) + 1; audio.quest(); this.hud.toast(`Контракт выполнен! +$${c.reward.toLocaleString('ru-RU')}`, undefined, 'good'); }
  }
  townName(id: string) { return this.townBuilt.get(id)?.t.name ?? 'Город'; }
  knownTowns(): Town[] { return [...this.townBuilt.values()].map((v) => v.t); }
  private updateTowns(first: boolean) {
    const near = this.towns.near(this.pos.x, this.pos.z, 300);
    for (const t of near) {
      if (this.townBuilt.has(t.id)) continue;
      for (const h of t.houses) for (let j = 0; j < h.d; j++) for (let i = 0; i < h.w; i++) this.townCells.set((h.x + i) + ',' + (h.z + j), h.y + 4);
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (!this.townCells.has((t.x + i) + ',' + (t.z + j))) this.townCells.set((t.x + i) + ',' + (t.z + j), -1e9);
      const mesh = buildTownMesh(t, this.factory.material, (x, z) => this.chunks.gen.height(x, z));
      this.scene.add(mesh);
      const market = this.factory.place(BUILDINGS.town_market, t.market.x, t.market.z, t.market.rot, { town: t.id }, 0);
      this.townBuilt.set(t.id, { t, mesh, market });
      if (!first) this.hud.toast(`Рядом город: ${t.name}`);
    }
    for (const [id, v] of this.townBuilt) {
      if (Math.hypot(v.t.x - this.pos.x, v.t.z - this.pos.z) < 420) continue;
      this.scene.remove(v.mesh); v.mesh.geometry.dispose();
      if (v.market) this.factory.remove(v.market);
      for (const h of v.t.houses) for (let j = 0; j < h.d; j++) for (let i = 0; i < h.w; i++) this.townCells.delete((h.x + i) + ',' + (h.z + j));
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) this.townCells.delete((v.t.x + i) + ',' + (v.t.z + j));
      this.townBuilt.delete(id);
    }
  }

  // ───────── исследования ─────────
  private applyResearch() {
    this.unlockedB = new Set(START_BUILDINGS); this.unlockedR = new Set(START_RECIPES);
    const b = { slots: 0, speed: 0, priceMul: 0, labSpeed: 0, fuelEff: 0, overclock: false, tool: 0, modules: false, powerEff: 0, cleanEff: 0, machineSpeed: 0, wage: 0, hunger: 0, genBoost: 0, megaCut: 0, wearCut: 0 };
    for (const id of this.research) {
      const r = RESEARCH_BY_ID[id];
      if (!r) continue;
      r.buildings?.forEach((x) => this.unlockedB.add(x));
      r.recipes?.forEach((x) => this.unlockedR.add(x));
      const o = r.bonus;
      if (o) add(o);
    }
    // космическая программа: разовые миссии дают бонус навсегда
    for (const m of MISSIONS) if (m.once && this.flags['sp_' + m.id]) add(m.once);
    function add(o: Bonus) {
      { b.slots += o.slots ?? 0; b.speed += o.speed ?? 0; b.priceMul += o.priceMul ?? 0; b.labSpeed += o.labSpeed ?? 0; b.fuelEff += o.fuelEff ?? 0; b.tool += o.tool ?? 0; b.overclock ||= !!o.overclock; b.modules ||= !!o.modules; b.powerEff += o.powerEff ?? 0; b.cleanEff += o.cleanEff ?? 0; b.machineSpeed += o.machineSpeed ?? 0; b.wage += o.wage ?? 0; b.hunger += o.hunger ?? 0; b.genBoost += o.genBoost ?? 0; b.megaCut += o.megaCut ?? 0; b.wearCut += o.wearCut ?? 0; }
    }
    if (!this.sandbox) for (const id of this.research) { const e = RESEARCH_BY_ID[id]?.era; if (e && e !== 'steam') markEra(e); }
    // пакет «Мир»: найденные чертежи и рецепты, открытые со старта (в песочнице — все чертежи)
    for (const r of this.found) this.unlockedR.add(r);
    for (const r of WORLD_START_RECIPES) this.unlockedR.add(r);
    if (this.sandbox) for (const r of RUIN_RECIPES) this.unlockedR.add(r);
    this.bonus = b;
    this.inv.resize(BASE_SLOTS + b.slots);
    this.factory.priceMul = 0.8 + b.priceMul;
  }
  /** Почему закрыто: название исследования или null. */
  private lockReason(kind: 'b' | 'r', id: string): string | null {
    if (kind === 'b' ? this.unlockedB.has(id) : this.unlockedR.has(id)) return null;
    if (kind === 'r' && RUIN_RECIPES.includes(id)) return 'чертёж из руин'; // пакет «Мир»
    const r = RESEARCH.find((x) => (kind === 'b' ? x.buildings : x.recipes)?.includes(id));
    return r ? r.name : 'недоступно';
  }
  doResearch(r: ResearchDef) {
    if (this.research.has(r.id) || !r.req.every((q) => this.research.has(q))) return;
    if (!this.auth) { // в общем мире исследование покупает хост — из общих денег и науки
      const ok0 = this.canPay(r);
      if (!ok0) { audio.deny(); this.hud.toast('Не хватает денег или очков науки', undefined, 'warn'); return; }
      this.mp!.op({ t: 'res', id: r.id }); audio.confirm(); this.hud.toast(`Исследование: ${r.name}`, undefined, 'good'); return;
    }
    const ok = this.canPay(r);
    if (!ok) { audio.deny(); this.hud.toast('Не хватает денег или очков науки', undefined, 'warn'); return; }
    const cost = this.costOf(r);
    this.money -= cost.money;
    for (const [k, v] of Object.entries(cost.sci)) this.science[k as Sci] -= v ?? 0;
    this.research.add(r.id);
    this.applyResearch();
    audio.research();
    this.hud.toast(`Исследовано: ${r.name}`, undefined, 'good');
    this.researchPanel.render();
    const era = r.era ?? 'steam', fit = Object.entries(OUTFIT_ERA).find(([, v]) => v[0] === era);
    if (fit && !this.sandbox && markEra(era)) this.hud.toast(`Открыт костюм эпохи: ${LOOK_OPTIONS.outfit.find((o) => o[0] === fit[0])?.[1]} — главное меню → «Инженер»`, undefined, 'good');
  }
  private hire(b: Bld, role: Role) {
    const r = ROLES[role];
    if (role === 'repair' && !this.research.has('repair')) { audio.deny(); this.hud.toast('Сначала изучите «Ремонтное дело»', undefined, 'warn'); return; }
    if (b.workers.length >= HUT_CAP) { audio.deny(); this.hud.toast('Барак заполнен (4 рабочих)', undefined, 'warn'); return; }
    if (this.money < r.hire) { audio.deny(); this.hud.toast('Не хватает денег на наём', undefined, 'warn'); return; }
    this.money -= r.hire;
    b.workers.push(role);
    this.workers.sync();
    audio.coin();
    this.hud.toast(`Нанят: ${r.name} · $${r.wage}/мин`, undefined, 'good');
    this.panel.update();
  }
  private buyRaw(b: Bld, id: string) {
    const n = 10, cost = this.factory.buyPrice(id) * n;
    if (this.money < cost) { audio.deny(); this.hud.toast('Не хватает денег', undefined, 'warn'); return; }
    if (sum(b.outBuf) + n > 200) { audio.deny(); this.hud.toast('Склад поста переполнен — заберите товар или подведите конвейер', undefined, 'warn'); return; }
    this.money -= cost;
    b.outBuf[id] = (b.outBuf[id] ?? 0) + n;
    audio.coin();
    this.panel.update();
  }

  // ───────── строительство и машины ─────────
  private nearCrates(): Bld[] {
    return this.factory.list.filter((b) => (b.def.kind === 'crate' || b.def.kind === 'hut') && Math.hypot(b.cx - this.pos.x, b.cz - this.pos.z) < 12);
  }
  /** Сколько предмета доступно для стройки: инвентарь + ближние ящики. */
  have(id: string): number {
    let n = this.inv.count(id);
    for (const c of this.nearCrates()) n += c.inBuf[id] ?? 0;
    return n;
  }
  private canMats(cost: Stack[]) { return cost.every(([id, n]) => this.have(id) >= n); }
  private takeMats(cost: Stack[]) {
    const crates = this.nearCrates();
    for (const [id, n] of cost) {
      let left = n - this.inv.removeId(id, n);
      for (const c of crates) {
        if (left <= 0) break;
        const k = Math.min(left, c.inBuf[id] ?? 0);
        if (k > 0) { c.inBuf[id] -= k; if (c.inBuf[id] <= 0) delete c.inBuf[id]; left -= k; }
      }
    }
  }
  private pickBuilding(def: BDef) {
    if (this.lockReason('b', def.id)) { audio.deny(); return; }
    this.closeUi();
    this.build.start(def);
    this.build.payMoney = !this.canMats(def.craft) && this.money >= def.price;
  }
  private placeAll() {
    const def = this.build.def;
    if (!def) return;
    if (def.kind === 'level') { this.levelTerrain(); return; }
    let placed = 0, why = '';
    for (const p of this.build.placements) {
      if (!p.ok) { why ||= p.reason; continue; }
      const useMoney = this.build.payMoney && !this.sandbox;
      if (!this.sandbox && (useMoney ? this.money < def.price : !this.canMats(def.craft))) { why = useMoney ? 'Не хватает денег' : 'Не хватает материалов (T — купить за деньги)'; break; }
      // убираем траву/цветы под постройкой
      const [w, d] = this.factory.dims(def, p.rot);
      if (p.lvl === 0) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const n = this.chunks.nodeAt(p.x + i, p.z + j); if (n) this.chunks.removeNode(n); }
      if (def.kind === 'mega' && this.factory.list.some((o) => o.def.kind === 'mega')) { why = 'Ускоритель можно построить только один'; break; }
      if (def.kind === 'vehicle') {
        if (!this.auth) this.mp!.op({ t: 'veh', k: def.vehicle!, x: p.x + w / 2, z: p.z + d / 2, r: p.rot });
        else if (!this.transport.spawn(def.vehicle!, p.x + w / 2, p.z + d / 2, p.rot)) continue;
        if (this.sandbox) { /* бесплатно */ } else if (useMoney) this.money -= def.price; else this.takeMats(def.craft);
        this.stats.built[def.id] = (this.stats.built[def.id] ?? 0) + 1; placed++;
        continue;
      }
      const b = this.factory.place(def, p.x, p.z, p.rot, undefined, p.lvl);
      if (!b) continue;
      if (this.sandbox) { /* бесплатно */ } else if (useMoney) this.money -= def.price; else this.takeMats(def.craft);
      this.stats.built[def.id] = (this.stats.built[def.id] ?? 0) + 1;
      if (def.kind === 'hut') this.workers.sync();
      placed++;
    }
    if (placed) { this.char.act(); const p0 = this.build.placements[0]; this.facing = Math.atan2(p0.x + 0.5 - this.pos.x, p0.z + 0.5 - this.pos.z);
      audio.place(def.kind !== 'belt' && def.kind !== 'crate' && def.kind !== 'sell'); this.burst(this.build.placements[0].x + 0.5, (this.aimGround?.y ?? this.pos.y) + 0.2, this.build.placements[0].z + 0.5, 0xb8a888, 10); }
    else { audio.deny(); if (why) this.hud.toast(why, undefined, 'warn'); }
    if (placed && why) this.hud.toast(why, undefined, 'warn');
  }
  private linkClick(button: number) {
    const t = this.build.target;
    if (button === 2) {
      if (t && t.sigIn.length) { this.factory.unlink(t); audio.remove(); this.hud.toast(`Связи убраны: ${t.def.name}`); }
      else if (this.build.linkSrc) this.build.linkSrc = null;
      else { this.build.stop(); this.hud.setBuildHint(null); }
      return;
    }
    if (button !== 0 || !t) return;
    if (!this.build.linkSrc) {
      if (t.def.kind !== 'logic') { audio.deny(); this.hud.toast('Сначала выберите источник сигнала: рычаг, датчик, вентиль, таймер или счётчик', undefined, 'warn'); return; }
      this.build.linkSrc = t; audio.click(); return;
    }
    if (t === this.build.linkSrc) { this.build.linkSrc = null; audio.click(); return; }
    const err = this.factory.link(this.build.linkSrc, t);
    if (err) { audio.deny(); this.hud.toast(err, undefined, 'warn'); return; }
    audio.place(true);
    this.hud.toast(`${this.build.linkSrc.def.name} → ${t.def.name}`);
    this.build.linkSrc = null;
  }
  private levelTerrain() {
    const ok = this.build.placements.filter((p) => p.ok);
    if (!ok.length) { audio.deny(); const bad = this.build.placements.find((p) => !p.ok); if (bad) this.hud.toast(bad.reason, undefined, 'warn'); return; }
    const cost = ok.length * BUILDINGS.level.price;
    if (this.money < cost) { audio.deny(); this.hud.toast(`Нужно $${cost}`, undefined, 'warn'); return; }
    this.money -= cost;
    const pts = new Map<string, [number, number, number]>();
    for (const p of ok) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) pts.set((p.x + dx) + ',' + (p.z + dz), [p.x + dx, p.z + dz, p.y!]);
    for (const p of ok) { const n = this.chunks.nodeAt(p.x, p.z); if (n) this.chunks.removeNode(n); }
    this.chunks.setHeights([...pts.values()]);
    audio.play('breakstone', 0.6) || audio.place();
    this.burst(ok[0].x + 0.5, ok[0].y! + 0.3, ok[0].z + 0.5, 0x8a6a42, 16);
    this.hud.toast(`Выровнено клеток: ${ok.length} · −$${cost}`);
  }
  private removeAimed() {
    const b = this.build.target;
    if (!b) {
      const g = this.aimGround; if (!g) return;
      const t = this.transport.removeNear(g.x, g.z);
      if (!t) return;
      const def = Object.values(BUILDINGS).find((d) => d.vehicle === t);
      if (def) this.giveBack(Object.fromEntries(def.craft), true);
      audio.remove(); this.burst(g.x, g.y + 0.6, g.z, 0x9a9488, 16);
      return;
    }
    if (b.town) { audio.deny(); this.hud.toast('Городские здания нельзя снести', undefined, 'warn'); return; }
    if (b.def.kind === 'floor') {
      const top = this.factory.at(b.x, b.z, b.lvl);
      if (top && top.lvl === b.lvl) { audio.deny(); this.hud.toast(`Сначала снесите то, что стоит на перекрытии: ${top.def.name}`, undefined, 'warn'); return; }
    }
    if (this.panel.b === b) this.closeUi();
    const back = this.factory.remove(b);
    if (b.def.kind === 'hut') this.workers.sync();
    for (const [id, n] of b.def.craft) back[id] = (back[id] ?? 0) + n;
    this.giveBack(back, true);
    audio.remove();
    this.burst(b.cx, b.y + 0.5, b.cz, 0x9a9488, 16);
  }
  /** Положить предметы игроку; что не влезло — продаётся по местной цене. */
  private giveBack(items: Record<string, number>, announce = false) {
    let sold = 0;
    for (const id in items) {
      const left = this.inv.add(id, items[id]);
      if (announce && items[id] - left > 0) this.hud.toast(`+${items[id] - left} ${ITEMS[id].name}`, itemIcon(id));
      if (left > 0) sold += Math.round(ITEMS[id].price * this.factory.priceMul) * left;
    }
    if (sold > 0) { this.money += sold; this.hud.toast(`Не влезло в инвентарь — продано за $${sold}`, undefined, 'warn'); }
  }
  private interact() {
    // рычаги и кнопки на пульте станции — раньше всего остального
    if (this.ctlAim && !this.transport.driving) {
      const msg = this.factory.plantAct(this.ctlAim.b, this.ctlAim.id);
      audio.click(); if (msg) this.hud.toast(msg);
      return;
    }
    // дирижабль (пакет «Производство»): выйти можно только у земли
    if (this.transport.driving && VEHICLES[this.transport.driving.type].fly && this.transport.altitude(this.transport.driving) > 2.5) { this.hud.toast('Сначала опуститесь к земле (Shift), потом выходите', undefined, 'warn'); audio.deny(); return; }
    if (this.transport.driving) { const p = this.transport.exit(); if (p) { this.pos.set(p[0], this.chunks.heightAt(p[0], p[1]) + 0.3, p[1]); this.char.sit = false; } this.hud.setBuildHint(null); return; }
    // пакет «Мир»: тайник рядом — обыскать (если не целимся в постройку рядом)
    const cache = this.sites.cacheNear(this.pos.x, this.pos.z);
    if (cache && !(this.aimBld && this.reachBld(this.aimBld))) { this.openCache(cache.site, cache.cache); return; }
    const under = this.factory.at(this.pos.x, this.pos.z, 0);
    if (under?.def.kind === 'teleport') { this.teleportMenu(under); return; }
    const car = this.transport.nearestCar(this.pos.x, this.pos.z, 3.2);
    if (car && !(this.aimBld && this.reachBld(this.aimBld))) { this.transport.enter(car); this.char.sit = true; audio.play('repair', 0.3); return; }
    const b = this.aimBld;
    if (!b) return;
    if (b.def.kind === 'lamp' && b.def.power !== 'elec' || b.def.kind === 'stairs' || b.def.kind === 'floor') return;
    if (b.def.kind === 'belt' || b.def.kind === 'splitter') { this.hud.toast(`${b.def.name}: направление — ${DIR_NAMES[b.rot]}, предметов ${b.items.length}`); return; }
    this.openUi('panel', b);
  }
  private takeFrom(b: Bld, buf: 'in' | 'out' | 'fuel', id: string) {
    const r = buf === 'in' ? b.inBuf : buf === 'out' ? b.outBuf : b.fuelBuf;
    const n = r[id] ?? 0;
    if (!n) return;
    const left = this.inv.add(id, Math.min(n, ITEMS[id].stack));
    const got = Math.min(n, ITEMS[id].stack) - left;
    if (got <= 0) { this.hud.toast('Нет свободных слотов в инвентаре', undefined, 'warn'); audio.deny(); return; }
    r[id] -= got; if (r[id] <= 0) delete r[id];
    audio.pickup();
    this.panel.update();
  }
  private putInto(b: Bld, id: string) {
    let n = Math.min(this.inv.count(id), this.factory.machineRoom(b, id)), k = 0;
    while (n-- > 0 && this.factory.insert(b, id, b.rot)) k++;
    this.inv.removeId(id, k);
    if (k) audio.pickup();
    this.panel.update();
  }
  private sellManual(id: string, all: boolean) {
    let total = 0;
    for (const s of [...this.inv.slots]) {
      if (!s || (!all && s.id !== id)) continue;
      const def = ITEMS[s.id];
      if (def.price <= 0 || def.tool) continue;
      const n = this.inv.removeId(s.id, this.inv.count(s.id));
      const town = this.panel.b?.town;
      const [sid, k] = this.factory.saleUnit(s.id); // ящик упаковки продаётся как k штук основы
      for (let i = 0; i < n; i++) { total += k * Math.round((town ? this.factory.env.townPrice(town, sid, ITEMS[sid].price) : this.factory.priceOf(sid)) * (k > 1 ? PACK_BONUS : 1)); this.factory.sat[sid] = (this.factory.sat[sid] ?? 0) + k; }
      if (town) this.contractProgress(town, sid, n * k);
    }
    if (total > 0) { this.stats.sold += total; this.money += total; this.hud.toast(`Продано: +$${total}`); audio.coin(); }
    this.panel.update();
  }
  /** Луч из камеры: точка на земле и постройка под прицелом. */
  private aim() {
    const { o, dir } = this.mouseRay();
    this.aimBld = null; this.aimGround = null; this.aimLvl = 0; this.aimDeck = null;
    const maxT = this.distSm + BUILD_RANGE + 6;
    let prev = 0, py = o.y;
    for (let t = 0.5; t < maxT; t += 0.12) {
      const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t;
      for (let l = 0; l <= 3 && !this.aimBld; l++) {
        const b = this.factory.at(x, z, l);
        if (!b) continue;
        const lift = b.def.kind === 'belt' || b.def.kind === 'splitter' || b.def.kind === 'sorter' ? 0.3 : 0;
        const top = b.y + lift + (b.def.kind === 'stairs' || b.def.kind === 'lift' ? b.rise : b.def.height) + 0.1;
        if (y <= top && y >= (l > 0 ? b.y - 0.1 : b.minY - 0.4)) { this.aimBld = b; this.aimHit.set(x, y, z); }
      }
      // перекрытия: луч пересёк плиту сверху (на неё можно строить) или снизу (её можно только снести)
      for (let l = 1; l <= 3; l++) {
        const dk = this.factory.deckAt(x, z, l);
        if (!dk) continue;
        if (py > dk.y && y <= dk.y) { this.aimGround = new THREE.Vector3(x, dk.y, z); this.aimLvl = l; this.aimDeck = dk; return; }
        if (py < dk.y - 0.3 && y >= dk.y - 0.3) { this.aimDeck = dk; return; }
      }
      const h = this.chunks.heightAt(x, z);
      if (y <= h) {
        let lo = prev, hi = t;
        for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (o.y + dir.y * m <= this.chunks.heightAt(o.x + dir.x * m, o.z + dir.z * m)) hi = m; else lo = m; }
        this.aimGround = new THREE.Vector3(o.x + dir.x * hi, o.y + dir.y * hi, o.z + dir.z * hi);
        break;
      }
      prev = t; py = y;
    }
  }
  private updateBuild() {
    this.aim();
    if (this.bpMode.active) { this.bpMode.update(this.aimGround, this.pos); this.bpHint(); return; }
    if (this.build.active) {
      let ground = this.aimGround, lvl = this.aimLvl;
      // паропровод на трубу или на машину: прицел на постройку — ставим на её крышу, этажом выше
      const sb = this.aimBld;
      if (!this.build.removing && this.build.def?.kind === 'pipe' && !this.build.dragStart && sb && Factory.canHoldPipe(sb) && sb.lvl < 3) {
        const cx = Math.min(sb.x + sb.w - 1, Math.max(sb.x, Math.floor(this.aimHit.x))), cz = Math.min(sb.z + sb.d - 1, Math.max(sb.z, Math.floor(this.aimHit.z)));
        if (!this.factory.deckAt(cx, cz, sb.lvl + 1)) { ground = new THREE.Vector3(cx + 0.5, Factory.topOf(sb), cz + 0.5); lvl = sb.lvl + 1; }
      }
      this.build.update(ground, lvl, this.build.removing ? this.aimBld ?? this.aimDeck : this.aimBld, this.pos);
      const def = this.build.def;
      if (def?.kind === 'link') {
        const src = this.build.linkSrc, t = this.build.target;
        this.hud.setBuildHint(`<b>Сигнальный провод</b><span>${src ? `источник: <b>${src.def.name}</b> → выберите цель` : 'выберите источник сигнала'}</span>${t ? `<span>${t.def.name}${t.sigIn.length ? ' · есть связи' : ''}</span>` : ''}<span class="bh-keys"><i>ЛКМ</i> выбрать · <i>ПКМ</i> по цели — убрать связи · <i>Esc</i> выйти</span>`);
      } else if (def) {
        const p = this.build.placements;
        const cnt = Math.max(1, p.filter((x) => x.ok).length);
        const cost = this.build.payMoney
          ? `<span class="${this.money >= def.price * cnt ? '' : 'no'}">$${def.price * cnt}</span>`
          : def.craft.map(([id, n]) => `<span class="${this.have(id) >= n * cnt ? '' : 'no'}"><img src="${itemIcon(id)}">${n * cnt}</span>`).join('');
        const bad = p.find((x) => !x.ok);
        const ore = this.oreHint(def, p[0]); // пакет «Мир»: чистота залежи под буром
        this.hud.setBuildHint(`<b>${def.name}</b>${ore}${def.kind === 'floor' ? `<span class="bh-lvl">Этаж ${this.build.level} · PgUp/PgDn</span>` : p[0]?.lvl ? `<span class="bh-lvl">Этаж ${p[0].lvl}</span>` : ''}<span class="bh-cost">${p.length > 1 ? `${p.filter((q) => q.ok).length} шт · ` : ''}${cost}</span>${bad ? `<span class="bh-bad">${bad.reason}</span>` : ''}<span class="bh-keys"><i>ЛКМ</i> ${def.kind === 'belt' || def.kind === 'pipe' || def.kind === 'fpipe' || def.kind === 'rail' || def.kind === 'wall' ? 'поставить / тянуть линией' : def.kind === 'level' || def.kind === 'floor' ? 'поставить / тянуть прямоугольником' : 'поставить'} · <i>R</i> повернуть · <i>T</i> ${this.build.payMoney ? 'платить материалами' : 'купить за $'} · <i>ПКМ</i> отмена</span>`);
      } else {
        const t = this.build.target;
        this.hud.setBuildHint(`<b>Снос</b>${t ? `<span>${t.def.name} — вернутся материалы: ${t.def.craft.map(([id, n]) => `<img src="${itemIcon(id)}">${n}`).join(' ')}</span>` : '<span>наведите на постройку</span>'}<span class="bh-keys"><i>ЛКМ</i> снести · <i>X</i>/<i>ПКМ</i> выйти</span>`);
      }
    } else if (!this.transport.driving) {
      // пакет «Мир»: рядом тайник
      const c = this.sites.cacheNear(this.pos.x, this.pos.z);
      this.hud.setBuildHint(c ? `<b>${c.site.name}</b><span>${c.site.kind === 'meteor' ? 'обломок метеорита' : 'тайник'}</span><span class="bh-keys"><i>F</i> ${c.site.kind === 'meteor' ? 'отколоть' : 'обыскать'}</span>` : null);
    }   // за рулём подсказку ведёт updateDriveHint (раньше здесь её стирали каждый кадр — она мигала)
  }
  /** Пакет «Мир»: подсказка стройки бура/нефтевышки — чистота и остаток залежи под ней. */
  private oreHint(def: BDef, p?: { x: number; z: number; rot: number }): string {
    if (!p || (def.kind !== 'drill' && def.pump?.[0] !== 'crude' && def.pump?.[0] !== 'gas')) return '';
    const [w, d] = this.factory.dims(def, p.rot);
    const c = this.factory.check(def, p.x, p.z, p.rot);
    if (!c.ore) return '';
    const inf = this.deposits.info({ x: p.x, z: p.z, w, d, ore: c.ore });
    const rate = def.kind === 'drill' ? ` · ~${((60 * inf.k * (def.speed ?? 1)) / 18).toFixed(1)}/мин` : '';
    return `<span>${ITEMS[c.ore]?.name ?? c.ore}: ${inf.n} кл. · ${inf.label}${inf.left < 1 ? ` · остаток ${Math.floor(inf.left * 100)}%` : ''}${rate}</span>`;
  }
  private reachBld(b: Bld | null): b is Bld {
    if (!b) return false;
    const dx = Math.max(0, Math.abs(this.pos.x - b.cx) - b.w / 2), dz = Math.max(0, Math.abs(this.pos.z - b.cz) - b.d / 2);
    return Math.hypot(dx, dz) < 3.2;
  }



  // ───────── этап 6: достижения, телепорты, мегапроект ─────────
  flags: Record<string, boolean> = {};
  private achCtx(): AchCtx {
    const st = this.stats, mega = this.factory.list.find((b) => b.def.kind === 'mega');
    return {
      gathered: (id) => st.gathered[id] ?? 0, produced: (id) => st.produced[id] ?? 0, built: (id) => st.built[id] ?? 0,
      builtTotal: Object.values(st.built).reduce((a, b) => a + b, 0), sold: st.sold, money: this.money,
      kills: st.kills ?? 0, repairs: st.repairs ?? 0, deaths: st.deaths ?? 0, lairs: this.creatures.destroyed.size,
      research: (id) => this.research.has(id), working: (id) => this.factory.list.some((b) => b.def.id === id && b.working),
      flags: this.flags, megaStage: mega?.cfg.stage ?? (this.flags.victory ? 5 : 0), difficulty: this.world.difficulty, researchN: this.research.size,
    };
  }
  // ───────── испытания ─────────
  /** Испытания мира (общие в мультиплеере; считает ведущий). */
  chal: ChalState[] = [];
  private get playtime() { return this.world.playtime + (performance.now() - this.sessionStart) / 1000; }
  private chalCtx(): ChalCtx {
    let pmax = 0; for (const v of Object.values(this.pollution.serialize())) if (v > pmax) pmax = v;
    return { stats: this.stats, money: this.money, day: this.day, playtime: this.playtime, research: (id) => this.research.has(id), loan: !!this.market.loan, pollutionMax: pmax, megaStage: this.achCtx().megaStage, contracts: this.stats.contracts ?? 0 };
  }
  /** Принять испытание (у клиента — просьба ведущему). */
  acceptChallenge(id: string): string | null {
    const d = CHAL_BY_ID[id]; if (!d) return 'Нет такого испытания';
    if (this.chal.some((s) => s.id === id && s.status === 'active')) return 'Уже идёт';
    if (this.chal.filter((s) => s.status === 'active').length >= 3) return 'Одновременно — не больше трёх испытаний';
    const c = this.chalCtx(), why = d.can?.(c); if (why) return why;
    if (!this.auth) { this.mp!.op({ t: 'chal', id }); return null; }
    this.chal = this.chal.filter((s) => s.id !== id);
    this.chal.push({ id, base: chalBase(c), status: 'active', t: c.playtime });
    return null;
  }
  dropChallenge(id: string) {
    if (!this.auth) { this.mp!.op({ t: 'chalDrop', id }); return; }
    this.chal = this.chal.filter((s) => !(s.id === id && s.status === 'active'));
  }
  /** Итог испытания: награда у ведущего, медаль и сообщение — у каждого. */
  noteChallenge(s: ChalState) {
    const d = CHAL_BY_ID[s.id]; if (!d) return;
    if (s.status === 'done') { if (!medals()[s.id]) giveMedal(s.id); audio.quest(); this.hud.toast(`Испытание «${d.name}» пройдено! +$${d.prize.toLocaleString('ru-RU')} и медаль`, undefined, 'good'); }
    else if (s.status === 'failed') { audio.deny(); this.hud.toast(`Испытание «${d.name}» провалено: ${s.why}`, undefined, 'warn'); }
  }
  private checkChallenges() {
    if (!this.auth || this.sandbox || !this.chal.length) return;
    for (const s of tickChallenges(this.chal, this.chalCtx())) {
      if (s.status === 'done') this.money += CHAL_BY_ID[s.id].prize;
      this.noteChallenge(s);
    }
  }
  private checkAchievements() {
    this.checkChallenges();
    if (this.sandbox) return;
    if (this.weather.type === 'storm' && this.weather.cur.precip > 0.8 && !this.transport.driving) this.flags.storm = true;
    const c = this.achCtx(), done = achDone();
    for (const a of ACHIEVEMENTS) {
      if (done[a.id] || !a.check(c)) continue;
      if (achUnlock(a.id)) {
        audio.quest();
        this.hud.toast(`Достижение: «${a.name}»${a.reward ? ` · открыто: ${a.reward}` : ''}`, undefined, 'good');
      }
    }
  }
  /** Окно достижений и статистики (клавиша J). */
  private achEl: HTMLElement | null = null;
  toggleAchievements() {
    if (this.achEl) { this.achEl.remove(); this.achEl = null; this.hud.setUiOpen(this.uiOpen); return; }
    const done = achDone(), st = this.stats;
    const p = el('div', 'panel achv');
    const head = el('div', 'panel-head', `<h2>Достижения</h2><span>${Object.keys(done).length}/${ACHIEVEMENTS.length} · общие для всех миров</span>`);
    const x = el('button', 'x', '✕'); x.onclick = () => this.toggleAchievements(); head.append(x);
    const grid = el('div', 'ach-grid');
    for (const a of ACHIEVEMENTS) grid.append(el('div', 'ach' + (done[a.id] ? ' done' : ''), `<b>${a.name}</b><span>${a.desc}</span>${a.reward ? `<small>Награда: ${a.reward}</small>` : ''}`));
    const top = Object.entries(st.produced).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const stats = el('div', 'ach-stats', `<h3>Статистика мира</h3><div class="m-stats"><span>Дней <b>${this.day}</b></span><span>Наиграно <b>${Math.round((this.world.playtime + (performance.now() - this.sessionStart) / 1000) / 60)} мин</b></span><span>Построек <b>${this.factory.list.filter((b) => !b.town).length}</b></span><span>Продано на <b>$${Math.round(st.sold ?? 0).toLocaleString('ru-RU')}</b></span><span>Существ одолено <b>${st.kills ?? 0}</b></span><span>Ремонтов <b>${st.repairs ?? 0}</b></span><span>Смертей <b>${st.deaths ?? 0}</b></span></div>
      <h3>Больше всего произведено</h3><div class="ach-top">${top.map(([id, n]) => `<span><img src="${itemIcon(id)}">${ITEMS[id]?.name ?? FLUIDS[id]?.name ?? id} <b>${Math.round(n).toLocaleString('ru-RU')}${FLUIDS[id] && !ITEMS[id] ? ' л' : ''}</b></span>`).join('') || '<span class="m-empty">Пока ничего</span>'}</div>`);
    // вкладки: достижения / испытания
    const tabs = el('div', 'tabs ach-tabs'), chal = el('div', 'chal-list');
    const show = (t: 'ach' | 'chal') => {
      tabs.querySelectorAll('.tab').forEach((b) => b.classList.toggle('sel', (b as HTMLElement).dataset.t === t));
      grid.style.display = stats.style.display = t === 'ach' ? '' : 'none'; chal.style.display = t === 'chal' ? '' : 'none';
      if (t === 'chal') this.renderChallenges(chal);
      Game.achTab = t;
    };
    for (const [t, n] of [['ach', 'Достижения'], ['chal', 'Испытания']] as const) { const b = el('button', 'tab', n); b.dataset.t = t; b.onclick = () => { audio.click(); show(t); }; tabs.append(b); }
    p.append(head, tabs, grid, stats, chal);
    show(Game.achTab);
    this.achEl = p; this.ui.append(p);
    this.hud.setUiOpen(true); audio.open();
  }
  private static achTab: 'ach' | 'chal' = 'ach';
  private renderChallenges(box: HTMLElement) {
    const c = this.chalCtx(), md = medals();
    box.innerHTML = `<p class="chal-note">Испытание засчитывается с момента, когда вы его приняли. Одновременно — до трёх. Награда: деньги в этом мире и медаль (общая для всех миров).${this.mp ? ' В общем мире испытания общие.' : ''}</p>`;
    for (const d of CHALLENGES) {
      const s = [...this.chal].reverse().find((x) => x.id === d.id);
      const [p, label] = s ? d.goal(c, s.base) : [0, ''];
      const left = s?.status === 'active' && d.limit ? Math.max(0, d.limit - Math.floor((c.playtime - s.base.playtime) / 60)) : null;
      const st = !s ? '' : s.status === 'active' ? `<div class="chal-bar"><i style="width:${Math.round(p * 100)}%"></i></div><small>${label}${left !== null ? ` · осталось ${left} мин` : ''}</small>` : s.status === 'done' ? '<small class="ok">Пройдено ✓</small>' : `<small class="bad">Провалено: ${s.why}</small>`;
      const row = el('div', 'chal' + (s?.status === 'done' ? ' done' : s?.status === 'failed' ? ' failed' : s ? ' on' : ''), `<div><b>${md[d.id] ? '🏅 ' : ''}${d.name}</b><span>${d.desc}${d.limit ? ` Лимит: ${d.limit >= 120 ? d.limit / 60 + ' ч' : d.limit + ' мин'}.` : ''}</span>${st}</div><em>$${d.prize.toLocaleString('ru-RU')}</em>`);
      const btn = el('button', 'btn small' + (s?.status === 'active' ? ' ghost' : ''), s?.status === 'active' ? 'Отказаться' : s ? 'Ещё раз' : 'Принять');
      btn.onclick = () => {
        if (s?.status === 'active') { this.dropChallenge(d.id); audio.click(); }
        else { const why = this.acceptChallenge(d.id); if (why) { audio.deny(); this.hud.toast(why, undefined, 'warn'); } else { audio.confirm(); this.hud.toast(`Испытание принято: «${d.name}»`); } }
        setTimeout(() => this.renderChallenges(box), this.auth ? 0 : 1200);
      };
      if (this.sandbox) btn.disabled = true;
      row.append(btn); box.append(row);
    }
    if (this.sandbox) box.prepend(el('p', 'chal-note', 'В песочнице испытаний нет.'));
  }
  /** Телепорт: стоим на площадке → выбор цели. */
  private tpEl: HTMLElement | null = null;
  private teleportMenu(from: Bld) {
    if (!from.working) { audio.deny(); this.hud.toast('Телепорту нужен ток (50 кВт)', undefined, 'warn'); return; }
    const others = this.factory.list.filter((b) => b.def.kind === 'teleport' && b !== from);
    if (!others.length) { audio.deny(); this.hud.toast('Нужен второй телепорт', undefined, 'warn'); return; }
    this.tpEl?.remove();
    const p = el('div', 'panel tp-menu', '<div class="panel-head"><h2>Телепорт</h2><span>Куда отправиться?</span></div>');
    for (const t of others) {
      const d = Math.round(Math.hypot(t.cx - from.cx, t.cz - from.cz));
      const btn = el('button', 'recipe', `<span><b>Телепорт #${t.uid}</b><br><small>${Math.round(t.cx)}, ${Math.round(t.cz)} · ${d} м${t.working ? '' : ' · нет тока!'}</small></span>`);
      btn.onclick = () => {
        this.tpEl?.remove(); this.tpEl = null; this.hud.setUiOpen(this.uiOpen);
        if (!t.working) { audio.deny(); this.hud.toast('У телепорта назначения нет тока', undefined, 'warn'); return; }
        this.burst(this.pos.x, this.pos.y + 1, this.pos.z, 0x5fd8ff, 24);
        this.pos.set(t.cx, t.y + 0.3, t.cz); this.vel.set(0, 0, 0);
        this.burst(this.pos.x, this.pos.y + 1, this.pos.z, 0x5fd8ff, 24);
        this.creatures.line(t.cx, t.y, t.cz, t.cx, t.y + 30, t.cz, 0x9fe8ff, 0.3);
        audio.play('zap', 0.8, undefined, 0.6); audio.play('i_swish', 0.6, undefined, 0.6);
        this.flags.teleported = true;
      };
      p.append(btn);
    }
    const cancel = el('button', 'btn ghost', 'Отмена'); cancel.onclick = () => { this.tpEl?.remove(); this.tpEl = null; this.hud.setUiOpen(this.uiOpen); }; p.append(cancel);
    this.tpEl = p; this.ui.append(p); this.hud.setUiOpen(true); audio.open();
  }
  // визуал мегапроекта по стадиям
  private megaVis = new Map<number, { g: THREE.Group; stage: number; core: THREE.Object3D[] }>();
  private updateMegaVisual(dt: number) {
    for (const b of this.factory.list) {
      if (b.def.kind !== 'mega') continue;
      const stage = b.cfg.stage ?? 0;
      let v = this.megaVis.get(b.uid);
      if (!v || v.stage !== stage) {
        if (v) this.scene.remove(v.g);
        const g = new THREE.Group(), core: THREE.Object3D[] = [];
        const gb = new GeoBuilder(), glow = new GeoBuilder();
        const R = 2.7, steel = 0x8a929c, steelD = 0x4c545e, neon = 0x5fd8ff, gold = 0xd8b030;
        if (stage >= 1) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; gb.box(Math.cos(a) * R, 0.5, Math.sin(a) * R, 1.1, 0.7, 0.9, 0x9a958c, { rotY: -a }); }
        if (stage >= 2) {
          for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; gb.box(Math.cos(a) * 1.9, 0.5, Math.sin(a) * 1.9, 0.4, 7.5, 0.4, steel, { rotX: Math.sin(a) * 0.12, rotZ: -Math.cos(a) * 0.12 }); }
          for (let h = 0; h < 4; h++) { const y = 1.5 + h * 1.6, r = 1.8 - h * 0.18; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; gb.box(Math.cos(a) * r, y, Math.sin(a) * r, r * 0.8, 0.12, 0.12, steelD, { rotY: -a + Math.PI / 2 }); } }
        }
        if (stage >= 3) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; gb.cyl(Math.cos(a) * R, 1.25, Math.sin(a) * R, 0.38, 0.8, 0x3f6fae, 10, 'y'); gb.cyl(Math.cos(a) * R, 1.3, Math.sin(a) * R, 0.4, 0.1, 0xc97b45, 10, 'y'); }
        if (stage >= 4) {
          for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; gb.box(Math.cos(a) * 3.15, 0.52, Math.sin(a) * 3.15, 0.5, 1.4, 0.3, 0x2e3a4a, { rotY: -a + Math.PI / 2 }); glow.box(Math.cos(a) * 3.31, 1.1, Math.sin(a) * 3.31, 0.36, 0.5, 0.02, neon, { rotY: -a + Math.PI / 2 }); }
          gb.box(0, 8.0, 0, 1.6, 0.4, 1.6, gold);
        }
        if (stage >= 5) glow.cyl(0, 0.5, 0, 0.25, 40, 0xbff4ff, 8, 'y');
        const m = new THREE.Mesh(gb.build(), this.factory.material); m.castShadow = true; g.add(m);
        const gm = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })); g.add(gm);
        if (stage >= 5 || stage >= 3) {
          for (let k = 0; k < (stage >= 5 ? 3 : 1); k++) {
            const rg = new GeoBuilder(); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; rg.box(Math.cos(a) * (2.2 - k * 0.5), 0, Math.sin(a) * (2.2 - k * 0.5), 0.6 - k * 0.1, 0.12, 0.12, stage >= 5 ? neon : 0xc97b45, { rotY: -a + Math.PI / 2 }); }
            const ring = new THREE.Mesh(rg.build(), stage >= 5 ? new THREE.MeshBasicMaterial({ vertexColors: true }) : this.chunks.propMat);
            ring.position.y = 4 + k * 1.6; g.add(ring); core.push(ring);
          }
        }
        g.position.set(b.cx, b.y, b.cz);
        this.scene.add(g);
        v = { g, stage, core }; this.megaVis.set(b.uid, v);
      }
      v.core.forEach((r, i) => { r.rotation.y += dt * (0.4 + i * 0.5) * (i % 2 ? -1 : 1) * (stage >= 5 ? 3 : 1); r.rotation.x = stage >= 5 ? Math.sin(performance.now() / 1000 + i) * 0.3 : 0; });
    }
  }
  private onMegaStage(b: Bld, stage: number) {
    audio.play('i_slam', 0.9); audio.play('i_whistle', 0.6);
    this.burst(b.cx, b.y + 3, b.cz, 0xffd27a, 40);
    if (stage < MEGA_STAGES.length) { this.hud.toast(`Мегапроект: стадия «${MEGA_STAGES[stage - 1].name}» завершена! Следующая — «${MEGA_STAGES[stage].name}»`, undefined, 'good'); return; }
    this.flags.victory = true;
    audio.play('i_boom', 1); this.shakeT = 1.2;
    setTimeout(() => this.victory(), 2500);
  }
  private victory() {
    const st = this.stats, mins = Math.round((this.world.playtime + (performance.now() - this.sessionStart) / 1000) / 60);
    const produced = Object.values(st.produced).reduce((a, b) => a + b, 0);
    const v = el('div', 'victory', `<div class="victory-in">
      <div class="v-sub">N1ks Studio</div><h1>ОВЕРКЛОК ЗАПУЩЕН</h1>
      <p>Сверхпроводящий ускоритель вышел на полную мощность. Из ржавого топора и $250 вы построили промышленную империю.</p>
      <div class="m-stats"><span>Дней <b>${this.day}</b></span><span>Время <b>${Math.floor(mins / 60)} ч ${mins % 60} мин</b></span><span>Произведено <b>${produced.toLocaleString('ru-RU')}</b></span><span>Продано на <b>$${Math.round(st.sold ?? 0).toLocaleString('ru-RU')}</b></span><span>Построек <b>${this.factory.list.filter((b) => !b.town).length}</b></span><span>Сложность <b>${DIFFICULTIES[this.world.difficulty].name}</b></span></div>
      <div class="v-credits"><b>OVERCLOCK</b><span>игра студии N1ks Studio</span><span>звуки — авторы CC0 с OpenGameArt (см. sfx/LICENSE.txt)</span><span>спасибо за игру!</span></div>
      <button class="btn primary">Продолжить свободную игру</button></div>`);
    v.querySelector('button')!.addEventListener('click', () => { v.remove(); audio.confirm(); });
    this.ui.append(v);
    audio.quest(); audio.theme(true, 2); setTimeout(() => audio.theme(false, 4), 30000);
  }
  private meltdownFx(b: Bld) {
    const x = b.cx, z = b.cz, y = b.y + 2;
    audio.play('explosion', 1, undefined, 0.6); audio.play('i_boom', 1); audio.play('thunder', 0.8);
    this.burst(x, y, z, 0x78ff5a, 60); this.burst(x, y, z, 0xffd27a, 40); this.burst(x, y, z, 0x2a2626, 40);
    for (let i = 0; i < 30; i++) this.smoke(x + (Math.random() - 0.5) * 6, y, z + (Math.random() - 0.5) * 6, true);
    this.sky.flash = 1;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (d < 60) this.shakeT = Math.max(this.shakeT, 1.4 * (1 - d / 60));
    if (d < 12) this.hurt(120 * (1 - d / 12) + 20, x, z, 'расплавление реактора');
    this.hud.toast('РАСПЛАВЛЕНИЕ РЕАКТОРА! Охлаждение не работало. Округа разрушена и заражена.', undefined, 'warn');
  }

  // ───────── погода и транспорт ─────────
  /** Удар молнии: в самую высокую постройку рядом, если нет громоотвода. */
  private lightning(x: number, z: number) {
    let best: Bld | null = null, bh = 1.5;
    for (const b of this.factory.list) {
      if (b.town || Math.abs(b.cx - x) > 10 || Math.abs(b.cz - z) > 10) continue;
      const h = b.def.height + b.lvl * 3;
      if (h > bh) { bh = h; best = b; }
    }
    const rod = this.factory.list.find((r) => r.def.kind === 'rod' && r.hp > 0 && Math.hypot(r.cx - x, r.cz - z) < 14);
    if (rod) { this.creatures.line(rod.cx, rod.y + 12 + 30, rod.cz, rod.cx, rod.y + rod.def.height, rod.cz, 0xe8f0ff, 1.4); this.burst(rod.cx, rod.y + rod.def.height, rod.cz, 0xbfe0ff, 10); return; }
    const tx = best ? best.cx : x, tz = best ? best.cz : z, ty = best ? best.y + best.def.height : this.chunks.heightAt(x, z);
    this.creatures.line(tx + 3, ty + 40, tz - 2, tx, ty, tz, 0xe8f0ff, 2.2);
    this.burst(tx, ty, tz, 0xbfe0ff, 14);
    if (best) {
      this.factory.damage(best, maxHp(best.def) * 0.4, 'удар молнии');
      if (Math.random() < 0.5) this.factory.ignite(best);
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 80) this.hud.toast(`Молния ударила в «${best.def.name}»! Поставьте громоотвод.`, undefined, 'warn');
    }
    if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 3) this.hurt(35, tx, tz, 'удар молнии');
  }
  /** Состояние: деньги + стоимость построек + вклад − долг. */
  netWorth() { let w = this.money + this.market.deposit - (this.market.loan?.debt ?? 0); for (const b of this.factory.list) if (!b.town) w += b.def.price * 0.6; return Math.max(0, w); }
  private updateDriveHint() {
    const c = this.transport.driving;
    if (!c) return;
    const kmh = Math.round(Math.abs(c.speed) * 3.6);
    if (VEHICLES[c.type].fly) {   // дирижабль: высота и свои клавиши
      const alt = this.transport.altitude(c);
      this.hud.setBuildHint(`<b>${VEHICLES[c.type].name}</b><span>${kmh} км/ч</span><span>высота ${Math.max(0, Math.round(alt))} м</span><span>топливо ${Math.ceil(c.fuel)} с${c.fuel <= 0 ? ' — нет канистр, снижается' : ''}</span><span class="bh-keys"><i>W/S</i> газ · <i>A/D</i> руль · <i>Пробел</i> вверх · <i>Shift</i> вниз · <i>F</i> ${alt > 2.5 ? 'выйти — только у земли' : 'выйти'}</span>`);
      return;
    }
    const V = VEHICLES[c.type];
    if (V.tank) {   // машина с баком: шкала бака, заправка, нитро
      const k = c.fuel / V.tank, pumping = (c.pumpT ?? 0) > performance.now() - 300;
      if (pumping && (c.pumpRate ?? 0) > 0.1) this.flags.refuel = true;
      if (kmh >= 300) this.flags.v300 = true;
      const pump = pumping ? (c.pumpRate ?? 0) > 0.1 ? `<span class="bh-pump">⛽ заправка +${Math.round(c.pumpRate!)} л/с</span>` : `<span class="bh-pump warn">⛽ ${c.pumpNote}</span>` : '';
      this.hud.setBuildHint(`<b>${V.name}</b><span>${kmh} км/ч${c.boost ? ' <em class="bh-nitro">НИТРО</em>' : ''}</span><span class="bh-tank${k < 0.15 ? ' low' : ''}"><i style="width:${Math.round(k * 100)}%"></i><u>бак ${Math.floor(c.fuel)}/${V.tank} л</u></span>${c.fuel <= 0 ? '<span class="bh-pump warn">бак пуст — заедьте на автозаправку</span>' : ''}${pump}<span class="bh-keys"><i>W/S</i> газ/тормоз · <i>A/D</i> руль · <i>Shift</i> нитро · <i>G</i> гудок · <i>F</i> выйти</span>`);
      return;
    }
    this.hud.setBuildHint(`<b>${VEHICLES[c.type].name}</b><span>${kmh} км/ч</span><span>топливо ${Math.ceil(c.fuel)} с${c.fuel <= 0 ? ' — нет топлива в инвентаре' : ''}</span><span class="bh-keys"><i>W/S</i> газ/тормоз · <i>A/D</i> руль · <i>G</i> гудок · <i>F</i> выйти</span>`);
  }

  // ───────── бой, урон, смерть ─────────
  /** Лучшая броня в инвентаре (0..1). */
  armor(): number { let a = 0; for (const s of this.inv.slots) if (s) a = Math.max(a, ITEMS[s.id]?.armor ?? 0); return a; }
  /** Положить предметы в инвентарь; вернуть то, что не влезло. */
  giveItems(items: Record<string, number>): Record<string, number> {
    const left: Record<string, number> = {}, got: string[] = [];
    for (const id in items) {
      const n = items[id], rest = this.inv.add(id, n);
      if (rest > 0) left[id] = rest;
      if (n - rest > 0) got.push(`${ITEMS[id]?.name ?? id} ×${n - rest}`);
    }
    if (got.length) this.hud.toast('Получено: ' + got.join(', '));
    return left;
  }
  hurt(dmg: number, fx: number, fz: number, who: string) {
    if (this.dead || dmg <= 0 || this.sandbox) return;
    const a = this.armor(), d = dmg * (1 - a);
    this.hp -= d;
    this.shakeT = Math.max(this.shakeT, 0.25);
    this.hurtEl.classList.remove('on'); void this.hurtEl.offsetWidth; this.hurtEl.classList.add('on');
    audio.play('hurt', 0.7); audio.grunt(0.3); this.char.hurt();
    // отбрасывание
    const dx = this.pos.x - fx, dz = this.pos.z - fz, dd = Math.hypot(dx, dz) || 1;
    this.vel.x += (dx / dd) * 4; this.vel.z += (dz / dd) * 4; this.vel.y = Math.max(this.vel.y, 2.5);
    if (this.hp <= 0) this.die(who);
  }
  private die(who: string) {
    this.hp = 0; this.dead = true; this.lmb = false; this.keys.clear();
    this.stats.deaths = (this.stats.deaths ?? 0) + 1;
    const pen = this.rules.deathPenalty;
    const lost = Math.max(0, Math.round(this.money * pen));
    this.money -= lost;
    let bagNote = '';
    if (this.rules.deathDrop) {
      const items: Record<string, number> = {};
      for (let i = 0; i < this.inv.slots.length; i++) { const s = this.inv.slots[i]; if (s) { items[s.id] = (items[s.id] ?? 0) + s.n; this.inv.slots[i] = null; } }
      this.inv.onChange?.();
      if (Object.keys(items).length) {
        this.creatures.drop(this.pos.x, this.pos.y, this.pos.z, items, true);
        this.markers.push({ x: this.pos.x, z: this.pos.z, name: 'Мои вещи', color: '#ef5a4a' });
        bagNote = '<p>Все вещи остались в рюкзаке на месте гибели — он отмечен на карте.</p>';
      }
    }
    this.char.root.rotation.x = -Math.PI / 2; this.char.root.position.y += 0.25;
    audio.play('c_die', 0.4, undefined, 0.6);
    this.deathEl = el('div', 'death', `<div class="death-in"><h1>Вы погибли</h1><p class="death-why">${who ? `Причина: ${who.toLowerCase()}` : ''}</p>${lost ? `<p>Штраф: −$${lost.toLocaleString('ru-RU')}</p>` : ''}${bagNote}<button class="btn primary">Возродиться</button></div>`);
    this.deathEl.querySelector('button')!.addEventListener('click', () => this.respawn());
    this.ui.append(this.deathEl);
  }
  private respawn() {
    if (!this.dead) return;
    this.deathEl?.remove(); this.deathEl = null;
    this.creatures.clear();
    const sp = this.chunks.gen.findSpawn();
    this.pos.set(sp.x, this.chunks.heightAt(sp.x, sp.z), sp.z);
    this.vel.set(0, 0, 0);
    this.hp = 60; this.tox = 0; this.dead = false;
    this.char.root.rotation.x = 0;
    audio.confirm();
  }
  // ───────── чертежи участков ─────────
  private bpHint() {
    const m = this.bpMode;
    if (m.mode === 'select') {
      const r = m.rect();
      this.hud.setBuildHint(`<b>Чертёж участка</b><span>${m.selStart && r ? `участок ${r[2] - r[0] + 1}×${r[3] - r[1] + 1}` : 'зажмите ЛКМ и протяните рамку вокруг построек'}</span><span class="bh-keys"><i>ЛКМ</i> выделить · <i>C</i> библиотека · <i>ПКМ</i>/<i>Esc</i> выйти</span>`);
      return;
    }
    const bp = m.bp!, bad = m.placements.filter((p) => !p.ok), c = bpCost(bp);
    const mats = Object.entries(c.mats).map(([id, n]) => `<img src="${itemIcon(id)}">${n}`).join(' ');
    this.hud.setBuildHint(`<b>${esc(bp.name)}</b><span>${bp.items.length} построек · $${c.money.toLocaleString('ru-RU')} или ${mats}</span>${bad.length ? `<span class="bh-bad">${bad.length} не встанут: ${bad[0].reason}</span>` : ''}<span class="bh-keys"><i>ЛКМ</i> построить · <i>R</i> повернуть · <i>C</i> библиотека · <i>ПКМ</i> выйти</span>`);
  }
  private finishCapture() {
    const r = this.bpMode.rect();
    this.bpMode.selStart = null;
    if (!r) return;
    const lib = loadLibrary();
    const bp = capture(this.factory, r[0], r[1], r[2], r[3], `Чертёж ${lib.length + 1}`);
    if (!bp) { audio.deny(); this.hud.toast('В рамке нет построек целиком', undefined, 'warn'); return; }
    lib.unshift(bp); saveLibrary(lib);
    this.bpMode.startPaste(bp);
    audio.place(true);
    this.hud.toast(`Сохранено: «${bp.name}» (${bp.items.length} построек). Наведите и нажмите ЛКМ, чтобы построить копию. C — библиотека.`, undefined, 'good');
    this.flags.blueprint = true;
  }
  private pasteBp() {
    const pls = this.bpMode.placements;
    if (!pls.length) return;
    let placed = 0, why = '';
    for (const p of pls) {
      if (!p.ok) { why ||= p.reason; continue; }
      const def = p.def;
      if (this.lockReason('b', def.id)) { why ||= `${def.name}: не изучено`; continue; }
      const mats = !this.sandbox && this.canMats(def.craft);
      if (!this.sandbox && !mats && this.money < def.price) { why = 'Не хватает денег и материалов'; break; }
      const re = this.factory.check(def, p.x, p.z, p.rot, p.lvl);
      if (!re.ok) { why ||= re.reason; continue; }
      const [w, d] = this.factory.dims(def, p.rot);
      if (p.lvl === 0) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const n = this.chunks.nodeAt(p.x + i, p.z + j); if (n) this.chunks.removeNode(n); }
      const e = p.e;
      const b = this.factory.place(def, p.x, p.z, p.rot, {
        ore: re.ore, oreN: re.oreN,
        ...(e.r && RECIPE[e.r] && this.unlockedR.has(e.r) ? { recipe: e.r } : {}), ...(e.fi ? { filter: e.fi } : {}), ...(e.cf ? { cfg: { ...e.cf } } : {}), ...(e.oc && this.bonus.overclock ? { oc: e.oc } : {}),
      }, p.lvl);
      if (!b) continue;
      if (this.sandbox) { /* бесплатно */ } else if (mats) this.takeMats(def.craft); else this.money -= def.price;
      this.stats.built[def.id] = (this.stats.built[def.id] ?? 0) + 1;
      if (def.kind === 'hut') this.workers.sync();
      placed++;
    }
    if (placed) { this.char.act(); audio.place(true); const p0 = pls[0]; this.burst(p0.x + 0.5, (this.aimGround?.y ?? this.pos.y) + 0.2, p0.z + 0.5, 0x58a8f0, 16); this.hud.toast(`Построено по чертежу: ${placed} из ${pls.length}${placed < pls.length && why ? ' — ' + why : ''}`, undefined, placed === pls.length ? 'good' : 'warn'); }
    else { audio.deny(); if (why) this.hud.toast(why, undefined, 'warn'); }
  }
  private closeBpLib() { this.bpEl?.remove(); this.bpEl = null; this.hud.setUiOpen(this.uiOpen); }
  private toggleBpLib() {
    if (this.bpEl) { this.closeBpLib(); return; }
    const lib = loadLibrary();
    const p = el('div', 'panel tp-menu bp-lib', '<div class="panel-head"><h2>Чертежи участков</h2><span>Общие для всех миров · C — закрыть</span></div>');
    const render = () => {
      p.querySelectorAll('.bp-row, .bp-empty').forEach((x) => x.remove());
      if (!lib.length) p.append(el('div', 'bp-empty', '<p>Пока пусто. Нажмите <b>C</b>, протяните рамку вокруг части завода — копия сохранится здесь.</p>'));
      lib.forEach((bp, i) => {
        const c = bpCost(bp);
        const row = el('div', 'bp-row');
        const go = el('button', 'recipe', `<span><b>${esc(bp.name)}</b><br><small>${bp.w}×${bp.d} · ${bp.items.length} построек · $${c.money.toLocaleString('ru-RU')}</small></span>`);
        go.onclick = () => { this.closeBpLib(); this.build.stop(); this.bpMode.startPaste(JSON.parse(JSON.stringify(bp))); audio.click(); };
        const ren = el('button', 'btn ghost', '✎'); ren.title = 'Переименовать';
        ren.onclick = () => { const inp = el('input') as HTMLInputElement; inp.value = bp.name; inp.maxLength = 40; go.replaceWith(inp); inp.focus(); inp.select(); const done = () => { bp.name = inp.value.trim() || bp.name; saveLibrary(lib); render(); }; inp.onkeydown = (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') done(); if (ev.key === 'Escape') render(); }; inp.onblur = done; };
        const del = el('button', 'btn ghost', '✕'); del.title = 'Удалить';
        del.onclick = () => { lib.splice(i, 1); saveLibrary(lib); audio.remove(); render(); };
        row.append(go, ren, del); p.insertBefore(row, close);
      });
    };
    const close = el('button', 'btn ghost', 'Закрыть'); close.onclick = () => this.closeBpLib();
    p.append(close); render();
    this.bpEl = p; this.ui.append(p); this.hud.setUiOpen(true); audio.open();
  }

  /** label — тост рядом со взрывом (пусто — без тоста; метеорит пишет свой). */
  private explosionFx(x: number, y: number, z: number, pw: number, label = 'Взрыв котла! Соседние постройки повреждены.') {
    audio.play('explosion', 1, { x, z }); audio.play('break', 0.8, { x, z }, 0.7);
    this.burst(x, y, z, 0xff8a2a, 30); this.burst(x, y, z, 0x3a3634, 24);
    for (let i = 0; i < 14; i++) this.smoke(x + (Math.random() - 0.5) * 2, y, z + (Math.random() - 0.5) * 2, true);
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    if (d < 30) this.shakeT = Math.max(this.shakeT, 0.7 * (1 - d / 30));
    if (d < 4.5) this.hurt(55 * pw * (1 - d / 4.5) + 10, x, z, label ? 'взрыв котла' : 'метеорит');
    if (d < 120 && label) this.hud.toast(label, undefined, 'warn');
  }
  /** Выстрел/удар оружием из рук. */
  private attack(wp: NonNullable<ItemDef['weapon']>) {
    const { o, dir } = this.mouseRay();
    const hitInfo = this.creatures.pick(o, dir, 200);
    const chest = new THREE.Vector3(this.pos.x, this.pos.y + 1.35, this.pos.z);
    if (wp.melee) {
      // ближний бой: цель под курсором или ближайшая впереди
      const c = hitInfo.c && Math.hypot(hitInfo.c.x - this.pos.x, hitInfo.c.z - this.pos.z) < wp.range + hitInfo.c.def.r ? hitInfo.c : this.creatures.nearest(this.pos.x + Math.sin(this.facing) * 1.2, this.pos.z + Math.cos(this.facing) * 1.2, wp.range * 0.8);
      this.char.hit(); this.combatCd = wp.cd;
      if (c) {
        this.facing = Math.atan2(c.x - this.pos.x, c.z - this.pos.z);
        setTimeout(() => { if (!c.dead) { this.creatures.hit(c, wp.dmg + this.bonus.tool * 2, true, this.pos.x, this.pos.z); audio.play('hit', 0.7); } }, 170);
      } else if (hitInfo.lair && Math.hypot(hitInfo.lair.x - this.pos.x, hitInfo.lair.z - this.pos.z) < 4.5) {
        const l = hitInfo.lair; setTimeout(() => this.creatures.hitLair(l, wp.dmg), 170);
      }
      return;
    }
    // огнестрел: точка прицела — существо/логово под курсором, иначе земля или даль
    const ammo = wp.ammo!;
    if (this.inv.count(ammo) <= 0) { this.combatCd = 0.4; audio.deny(); this.hud.toast(`Нет боеприпасов: ${ITEMS[ammo].name.toLowerCase()}`, undefined, 'warn'); return; }
    this.inv.removeId(ammo, 1);
    this.combatCd = wp.cd;
    let tx: number, ty: number, tz: number;
    if (hitInfo.c) { tx = hitInfo.c.x; ty = hitInfo.c.y + 0.5; tz = hitInfo.c.z; }
    else if (hitInfo.lair) { tx = hitInfo.lair.x; ty = hitInfo.lair.y + 0.8; tz = hitInfo.lair.z; }
    else if (this.aimGround) { tx = this.aimGround.x; ty = this.aimGround.y + 0.6; tz = this.aimGround.z; }
    else { tx = o.x + dir.x * 60; ty = o.y + dir.y * 60; tz = o.z + dir.z * 60; }
    this.facing = Math.atan2(tx - this.pos.x, tz - this.pos.z);
    const muzzle = chest.clone().add(new THREE.Vector3(Math.sin(this.facing) * 0.9, 0, Math.cos(this.facing) * 0.9));
    const dist = Math.hypot(tx - muzzle.x, ty - muzzle.y, tz - muzzle.z);
    const k = Math.min(1, wp.range / Math.max(0.1, dist));
    const ex = muzzle.x + (tx - muzzle.x) * k, ey = muzzle.y + (ty - muzzle.y) * k, ez = muzzle.z + (tz - muzzle.z) * k;
    const plasma = ammo === 'plasma_cell';
    this.creatures.line(muzzle.x, muzzle.y, muzzle.z, ex, ey, ez, plasma ? 0x7fe8ff : 0xfff0b0, plasma ? 0.25 : 0);
    this.burst(muzzle.x, muzzle.y, muzzle.z, plasma ? 0x7fe8ff : 0xffd27a, 4);
    this.char.shoot();
    audio.play(plasma ? 'zap' : 'shot', 0.75, undefined, ammo === 'bullet' ? 0.85 : plasma ? 1.3 : 1.1);
    if (k >= 1) {
      if (hitInfo.c) this.creatures.hit(hitInfo.c, wp.dmg, true, this.pos.x, this.pos.z);
      else if (hitInfo.lair) this.creatures.hitLair(hitInfo.lair, wp.dmg);
      else this.burst(ex, ey, ez, 0x8a7a62, 4);
    }
  }
  /** Ремонт/тушение гаечным ключом. */
  private wrenchUse(b: Bld) {
    this.combatCd = 0.6; this.char.hit();
    this.facing = Math.atan2(b.cx - this.pos.x, b.cz - this.pos.z);
    if (b.fire > 0) { this.factory.extinguish(b); audio.play('splash', 0.7); this.smoke(b.cx, b.y + 1, b.cz, false); this.hud.toast(`Пожар потушен: ${b.def.name}`); return; }
    const mx = maxHp(b.def);
    if (b.hp >= mx) return;
    if (this.inv.count('spare_parts') <= 0) { audio.deny(); this.hud.toast('Нужны запчасти (токарный станок, исследование «Ремонтное дело»)', undefined, 'warn'); return; }
    this.inv.removeId('spare_parts', 1);
    const was = b.hp;
    this.factory.repair(b, mx * 0.25);
    this.stats.repairs = (this.stats.repairs ?? 0) + 1;
    audio.play('repair', 0.8); audio.play('wrench', 0.5);
    this.burst(b.cx, b.y + 0.8, b.cz, 0xffd27a, 6);
    if (was <= 0 && b.hp > 0) this.hud.toast(`${b.def.name} снова в строю`);
  }
  /** Починить всё, на что хватает запчастей (кнопка в окне постройки). */
  repairAll(b: Bld) {
    if (this.inv.count('wrench') <= 0) { audio.deny(); this.hud.toast('Нужен гаечный ключ в инвентаре', undefined, 'warn'); return; }
    if (b.fire > 0) { this.factory.extinguish(b); audio.play('splash', 0.7); }
    let need = this.factory.partsNeeded(b), used = 0;
    while (need-- > 0 && this.inv.count('spare_parts') > 0) { this.inv.removeId('spare_parts', 1); this.factory.repair(b, maxHp(b.def) * 0.25); used++; }
    if (used) { this.stats.repairs = (this.stats.repairs ?? 0) + 1; audio.play('repair', 0.8); } else if (this.factory.partsNeeded(b)) { audio.deny(); this.hud.toast('Нет запчастей', undefined, 'warn'); }
    this.panel.update();
  }

  private smoke(x: number, y: number, z: number, dark: boolean) {
    this.smokeFx.puff(dark ? 'dark' : 'light', x, y, z, 1, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
  }

  // ───────── добыча ─────────
  private findTarget(): WorldNode | null {
    const { o, dir } = this.mouseRay();
    let best: WorldNode | null = null, bestT = 1e9;
    this.chunks.forNear(this.pos.x, this.pos.z, (c) => {
      for (const n of c.nodes) {
        if (!n.alive) continue;
        const def = NODES[n.type];
        if (def.hp <= 0) continue;
        const dxp = n.x - this.pos.x, dzp = n.z - this.pos.z, dp = Math.hypot(dxp, dzp);
        if (dp > REACH + def.radius * n.scale) continue;
        const rr = Math.max(def.radius, 0.4) * n.scale + 0.3, hh = def.height * n.scale;
        for (let s = 0; s < 3; s++) {
          _v2.set(n.x - o.x, n.y + hh * (0.15 + s * 0.4) - o.y, n.z - o.z);
          const t = _v2.dot(dir);
          if (t <= 0) continue;
          const d2 = _v2.lengthSq() - t * t;
          if (d2 < rr * rr && t < bestT) { bestT = t; best = n; }
        }
      }
    });
    return best;
  }

  private updateGather(dt: number) {
    this.cooldown -= dt;
    if (this.dead) { this.ring.visible = false; this.hud.setTarget(null); this.target = null; return; }
    const held = this.heldItem();
    // оружие в руке; топор, кирка и даже кулаки годятся для ближнего боя
    const wp = held?.weapon ?? { dmg: held?.tool ? held.tool.power * 2 + 1 : 3, range: 2.4, cd: held?.tool ? 0.6 : 0.5, melee: true };
    // существа и логова под курсором
    const free = !this.uiOpen && !this.build.active;
    const { o: ro, dir: rd } = this.mouseRay();
    const cp = free ? this.creatures.pick(ro, rd, 140) : null;
    const foe = cp && (cp.c || cp.lair) ? cp : null;
    const bldAim = free && !foe && this.reachBld(this.aimBld) ? this.aimBld : null;
    this.target = !free || bldAim || foe || !wp.melee ? null : this.findTarget();
    const t = this.target;
    const fixing = held?.id === 'wrench' && bldAim && (bldAim.fire > 0 || bldAim.hp < maxHp(bldAim.def)) ? bldAim : null;
    const vh = free && !foe ? this.transport.hoverInfo(ro, rd) : null;
    // орган управления станции рядом (рычаг, кнопка, штурвал): F — переключить
    const ctl = free && !foe && !this.transport.driving ? this.factory.controlNear(this.pos.x, this.pos.y + 1.15, this.pos.z, 1.25, ro, rd) : null;
    this.ctlAim = ctl;
    if (ctl) {
      this.ring.visible = false;
      const c = ctl.b.def.ctl!.controls.find((q) => q.id === ctl.id)!;
      this.hud.setTarget(c.label, null, `F — ${c.hint(ctl.b)}${ctl.b.def.ctl!.console ? ` · ${keyName(settings.keys.console)} — пульт на весь экран` : ''}`, ctl.b.working);
    } else if (vh && !this.transport.driving) {
      this.ring.visible = false;
      this.hud.setTarget(vh.name, null, vh.note);
    } else if (foe) {
      this.ring.visible = false;
      if (foe.c) this.hud.setTarget(foe.c.def.name, foe.c.hp / foe.c.max, wp.melee ? (held?.weapon ? 'ЛКМ — удар вблизи' : 'ЛКМ — удар (лучше взять оружие)') : 'ЛКМ — выстрел');
      else if (foe.lair) this.hud.setTarget(foe.lair.kind === 'hound' ? 'Логово волков' : 'Гнездо жуков', foe.lair.hp / foe.lair.max, 'Разрушьте логово — существа перестанут появляться');
      if ((this.lmb || this.lmbClick) && this.combatCd <= 0) this.attack(wp);
    } else if (fixing) {
      this.ring.visible = false;
      this.hud.setTarget(fixing.def.name, fixing.hp / maxHp(fixing.def), fixing.fire > 0 ? 'ГОРИТ — ЛКМ, чтобы потушить' : `ЛКМ — чинить · запчастей ${this.inv.count('spare_parts')}`);
      if ((this.lmb || this.lmbClick) && this.combatCd <= 0) this.wrenchUse(fixing);
    } else if (!wp.melee && free) {
      this.ring.visible = false;
      this.hud.setTarget(null);
      if ((this.lmb || this.lmbClick) && this.combatCd <= 0) this.attack(wp);
    } else if (t) {
      const def = NODES[t.type], r = Math.max(def.radius, 0.45) * t.scale + 0.25;
      this.ring.visible = true;
      this.ring.position.set(t.x, t.y + 0.14, t.z);
      this.ring.scale.setScalar(r * (1 + Math.sin(performance.now() / 180) * 0.04));
      const it = this.heldItem();
      const ok = !def.tool || it?.tool?.kind === def.tool;
      this.hud.setTarget(def.name, t.hp / def.hp, ok ? '' : def.tool === 'axe' ? 'Нужен топор' : 'Нужна кирка');
    } else if (bldAim) {
      this.ring.visible = false;
      const it = bldAim.def.kind === 'belt' || bldAim.def.kind === 'splitter';
      const mx = maxHp(bldAim.def), dmg = mx > 0 && bldAim.hp < mx;
      const note = bldAim.fire > 0 ? 'ГОРИТ! Возьмите гаечный ключ и потушите' : bldAim.hp <= 0 && mx > 0 ? 'Сломано — почините гаечным ключом' : it ? `${DIR_NAMES[bldAim.rot]} · предметов ${bldAim.items.length}` : bldAim.def.kind === 'lamp' || bldAim.def.kind === 'lift' || bldAim.def.kind === 'wall' ? bldAim.status : bldAim.def.kind === 'stairs' || bldAim.def.kind === 'floor' ? 'конструкция' : `F — открыть · ${bldAim.status || 'готов'}`;
      this.hud.setTarget(bldAim.def.name, dmg ? bldAim.hp / mx : null, note, bldAim.working && bldAim.fire <= 0);
    } else {
      this.ring.visible = false;
      // пакет «Мир»: курсор на залежи — её руда, чистота и остаток
      const g = free && !this.aimBld && this.aimLvl === 0 ? this.aimGround : null;
      const ore = g && Math.hypot(g.x - this.pos.x, g.z - this.pos.z) < 40 ? this.chunks.oreAt(g.x, g.z) : null;
      if (ore) {
        const pu = PURITY[this.deposits.purity(g!.x, g!.z)], left = this.deposits.left(g!.x, g!.z);
        this.hud.setTarget(`Залежь: ${ITEMS[ore]?.name ?? ore}`, null, `${pu.name}, ×${pu.mul}${left < 1 ? ` · остаток ${Math.floor(left * 100)}%` : ''}${left <= 0 ? ' — истощена' : ''}`);
      } else this.hud.setTarget(null);
    }

    if (this.combatCd <= 0) this.lmbClick = false;
    if (this.pending) {
      this.pending.t -= dt;
      if (this.pending.t <= 0) { const n = this.pending.node; this.pending = null; if (n.alive) this.strike(n); }
    }
    if (this.lmb && t && this.cooldown <= 0 && !this.pending) {
      this.cooldown = 0.52;
      this.char.hit(); audio.swing(!!this.heldTool);
      this.pending = { node: t, t: 0.19 };
    }
    // тряска объектов после удара
    for (let i = this.shaking.length - 1; i >= 0; i--) {
      const n = this.shaking[i];
      n.shake -= dt;
      if (n.shake <= 0 || !n.alive) { n.shake = 0; if (n.alive) this.chunks.writeMatrix(n); this.shaking.splice(i, 1); continue; }
      const a = Math.sin(n.shake * 55) * n.shake * 0.45;
      this.chunks.writeMatrix(n, a, a * 0.6, 1 - n.shake * 0.12);
    }
  }

  private strike(n: WorldNode) {
    const def = NODES[n.type], it = this.heldItem();
    const dmg = !def.tool ? Math.max(1.5, it?.tool?.power ?? 0) : it?.tool?.kind === def.tool ? it.tool.power + this.bonus.tool : 0.5;
    n.hp -= dmg;
    if (def.tool === 'pick') audio.mine(); else if (def.tool === 'axe') audio.chop(); else audio.rustle();
    this.burst(n.x, n.y + def.height * n.scale * 0.6, n.z, def.particle, 6);
    {
      const ddx = this.pos.x - n.x, ddz = this.pos.z - n.z, dl = Math.hypot(ddx, ddz) || 1, r = NODES[n.type].radius * n.scale;
      const hx = n.x + (ddx / dl) * r, hz = n.z + (ddz / dl) * r, hy = Math.min(this.pos.y + 1.15, n.y + def.height * n.scale * 0.8);
      this.fx.chips(hx, hy, hz, def.particle, def.tool === 'axe' ? 7 : 5, ddx / dl, ddz / dl, n.y);
      if (def.tool === 'pick') this.fx.sparks(hx, hy, hz, 0xffd9a0, 6, 3.5);
      this.fx.dust(hx, hy - 0.1, hz, def.tool === 'pick' ? 0xb0aaa0 : 0xc8b890, 2, 0.5, 0.4);
      this.camDipV -= 0.5;
    }
    if (n.hp > 0) { if (n.shake <= 0) this.shaking.push(n); n.shake = 0.28; return; }

    this.chunks.removeNode(n);
    audio.breakNode(def.tool === 'pick');
    this.burst(n.x, n.y + def.height * n.scale * 0.5, n.z, def.particle, 18);
    let lost = false;
    for (const [id, min, max] of def.drops) {
      const cnt = min + Math.floor(Math.random() * (max - min + 1));
      if (cnt <= 0) continue;
      const left = this.inv.add(id, cnt);
      if (cnt - left > 0) { this.hud.toast(`+${cnt - left} ${ITEMS[id].name}`, itemIcon(id)); this.stats.gathered[id] = (this.stats.gathered[id] ?? 0) + cnt - left; }
      if (left > 0) lost = true;
    }
    if (lost) { this.hud.toast('Инвентарь полон! Часть добычи не поместилась', undefined, 'warn'); audio.deny(); } else audio.pickup();
  }

  private burst(x: number, y: number, z: number, color: number, count: number) {
    const pm = this.gfx?.particles ?? 1; count = Math.floor(count * pm + Math.random()); // настройка «Частицы»
    for (let i = 0; i < count && this.plist.length < 400; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2.5, life = 0.5 + Math.random() * 0.5;
      this.plist.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * s, 2 + Math.random() * 3.5, Math.sin(a) * s), life, max: life, size: 0.08 + Math.random() * 0.1, rot: Math.random() * 6, smoke: false });
      this.parts.setColorAt(this.plist.length - 1, _c.setHex(color).multiplyScalar(0.8 + Math.random() * 0.4));
    }
    if (this.parts.instanceColor) this.parts.instanceColor.needsUpdate = true;
  }
  private updateParticles(dt: number) {
    const L = this.plist;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) {
        const lastI = L.length - 1;
        if (i !== lastI) { L[i] = L[lastI]; this.parts.getColorAt(lastI, _c); this.parts.setColorAt(i, _c); }
        L.pop(); continue;
      }
      if (p.smoke) { p.v.y += (0.9 - p.v.y) * dt * 1.5; p.v.x *= 1 - dt * 0.3; p.size += dt * 0.32; }
      else p.v.y -= 16 * dt;
      p.p.addScaledVector(p.v, dt);
    }
    for (let i = 0; i < L.length; i++) {
      const p = L[i], s = p.smoke ? p.size * Math.min(1, p.life * 1.2) : p.size * Math.min(1, p.life * 4);
      _q.setFromAxisAngle(_v.set(0.5, 0.7, 0.2).normalize(), p.rot + p.life * 6);
      this.parts.setMatrixAt(i, _m.compose(p.p, _q, _v2.set(s, s, s)));
    }
    this.parts.count = L.length;
    this.parts.instanceMatrix.needsUpdate = true;
    if (this.parts.instanceColor) this.parts.instanceColor.needsUpdate = true;
  }

  private updateHud(dt: number) {
    this.clockT -= dt;
    if (this.clockT > 0) return;
    this.clockT = 0.25;
    if (this.panel.open) { if (this.panel.b && !this.factory.list.includes(this.panel.b)) this.closeUi(); else this.panel.update(); }
    this.marketPanel.update();
    this.researchPanel.refresh();
    if (this.buildMenu.open) { /* деньги могли измениться */ }
    this.soldT += 0.25;
    this.updateQuest();
    this.mapT -= 0.25;
    if (this.mapT <= 0) { this.mapT = 0.5; this.minimap.draw(this.pos.x, this.pos.z, this.yaw, this.chunks, this.factory, this.markers, this.knownTowns(), this.pollution.map); if (this.bigmap.open) this.bigmap.draw(); }
    if (this.soldMoney > 0 && this.soldT > 2.5) { this.hud.toast(`Продажи: +$${this.soldMoney.toLocaleString('ru-RU')}`); audio.coin(); this.soldMoney = 0; this.soldT = 0; }
    this.hud.setStats(this.hp, this.hunger, this.hungerOn);
    const jet = this.inv.count('jetpack') > 0;
    if (jet !== this.hasJet) { this.hasJet = jet; this.char.build(jet ? { ...settings.look, back: 'jetpack' } : settings.look); }
    this.hud.setArmor(this.armor());
    const pol = this.pollution.at(this.pos.x, this.pos.z);
    this.hud.setTox(this.tox, this.tox > 0.5 || pol > 30);
    this.hud.setTop(this.sandbox ? Infinity : this.money, this.day, this.time, `${BIOME_NAMES[this.chunks.biomeAt(this.pos.x, this.pos.z)]} · ${this.weather.name}${settings.atmos.weather !== 'dynamic' ? ` (у вас: ${WX_LABEL[settings.atmos.weather]})` : ''} · воздух ${Pollution.label(pol)}`);
    this.updateDriveHint();
    this.hud.setDebug(this.showDebug
      ? `FPS ${this.fps.toFixed(0)} · графика: ${settings.preset === 'custom' ? 'своя' : PRESETS[this.level].name}${settings.preset === 'auto' ? ' (авто)' : ''}\nXYZ ${this.pos.x.toFixed(1)} ${this.pos.y.toFixed(1)} ${this.pos.z.toFixed(1)}\nчанки ${this.chunks.chunks.size} (+${this.chunks.pending}) · вызовы ${this.renderer.info.render.calls} · треуг. ${(this.renderer.info.render.triangles / 1000).toFixed(0)}k\nseed ${this.world.seedText}\n— кадр по частям (N1ks Engine) —\n${this.prof.text(8)}`
      : null);
  }

  // ───────── пакет «Мир»: тайники, сканер руд, метеориты ─────────
  private get clock() { return performance.now() / 1000; }
  /** Обыскать тайник: добыча игроку, чертёж — всем (в мультиплеере op «loot» и «bp»). */
  openCache(site: Site, cache: Cache) {
    if (cache.looted) return;
    const loot = this.sites.open(site, cache);
    this.mp?.op({ t: 'loot', k: site.key, i: cache.i });
    if (loot.blueprint) this.mp?.op({ t: 'bp', id: loot.blueprint });
    this.char.hit();
    audio.play(site.kind === 'meteor' ? 'mine' : 'chop', 0.7, cache);
    this.burst(cache.x, cache.y + 0.6, cache.z, site.kind === 'meteor' ? 0x7ad0ff : 0x8a6a42, 14);
    const left = this.giveItems(loot.items);
    if (Object.keys(left).length) this.creatures.drop(this.pos.x, this.pos.y, this.pos.z + 1, left);
    if (loot.money) { this.money += loot.money; this.hud.toast(`Найдено: $${loot.money}`, undefined, 'good'); audio.coin(); }
    if (loot.blueprint) {
      this.found.add(loot.blueprint); this.applyResearch();
      const r = RECIPE[loot.blueprint], out = r?.outputs[0] ? ITEMS[r.outputs[0][0]]?.name : '';
      this.hud.toast(`Чертёж! Новый рецепт: ${out}${r?.note ? ' — ' + r.note.replace(/^Чертёж[^:]*: ?/, '') : ''}`, undefined, 'good');
      audio.quest();
    }
    if (site.caches.every((c) => c.looted)) this.hud.toast(`${site.name}: всё обыскано`);
  }
  /** Сканер руд (ПКМ): залежи в радиусе 90 м с чистотой — на карту на 3 минуты, ближайшее место — меткой. */
  scanOres() {
    if (this.scanUntil > this.clock + 170) { this.hud.toast('Сканер перезаряжается…', undefined, 'warn'); audio.deny(); return; }
    const R = 90, step = 3, hits: Game['scan'] = [], count: Record<string, number> = {}, rich: Record<string, boolean> = {};
    const px = Math.round(this.pos.x), pz = Math.round(this.pos.z);
    for (let dz = -R; dz <= R; dz += step) for (let dx = -R; dx <= R; dx += step) {
      if (dx * dx + dz * dz > R * R) continue;
      const x = px + dx, z = pz + dz, o = this.chunks.oreAt(x, z);
      if (!o) continue;
      const p = this.deposits.purity(x, z), dead = this.deposits.left(x, z) <= 0;
      hits.push(dead ? { x, z, ore: o, p, d: 1 } : { x, z, ore: o, p });
      if (o === 'stone') continue;
      count[o] = (count[o] ?? 0) + 1; if (p === 2 && !dead) rich[o] = true;
    }
    this.scan = hits; this.scanUntil = this.clock + 180;
    const site = this.sites.nearestUnlooted(this.pos.x, this.pos.z, 700);
    if (site && !this.markers.some((m) => Math.hypot(m.x - site.x, m.z - site.z) < 4)) this.markers.push({ x: Math.round(site.x), z: Math.round(site.z), name: site.name, color: site.kind === 'meteor' ? '#58a8f0' : site.kind === 'factory' ? '#c97b45' : '#c07af0' });
    const list = Object.entries(count).sort((a, b) => b[1] - a[1]).map(([o]) => `${(ITEMS[o]?.name ?? o).toLowerCase()}${rich[o] ? ' (есть богатая)' : ''}`).join(', ');
    this.hud.toast(`Сканер: ${list || 'руды рядом нет'}${site ? ` · ${SITE_NAMES[site.kind].toLowerCase()} в ${Math.round(Math.hypot(site.x - this.pos.x, site.z - this.pos.z))} м — метка` : ''}. Карта — M.`);
    audio.play('ui_confirm', 0.6);
    this.flags.scanned = true;
  }
  /** Хост роняет метеорит недалеко от игрока (или в точку at). Возвращает точку или null. */
  meteorFall(at?: { x: number; z: number }): { x: number; z: number } | null {
    let pt = at ?? null;
    for (let i = 0; i < 12 && !pt; i++) {
      const a = Math.random() * Math.PI * 2, r = 70 + Math.random() * 110, x = Math.round(this.pos.x + Math.cos(a) * r), z = Math.round(this.pos.z + Math.sin(a) * r);
      if (this.sites.canFall(x, z) && !this.factory.list.some((b) => Math.abs(b.cx - x) < 10 && Math.abs(b.cz - z) < 10)) pt = { x, z };
    }
    if (!pt) return null;
    this.mp?.op({ t: 'meteor', x: pt.x, z: pt.z });
    this.meteorFx(pt.x, pt.z);
    return pt;
  }
  /** Огненный шар с хвостом летит с неба; в момент удара — взрыв и новый кратер (Sites.fall). */
  meteorFx(x: number, z: number) {
    const y = this.chunks.gen.height(x, z), a = Math.random() * Math.PI * 2;
    const from = new THREE.Vector3(x + Math.cos(a) * 90, y + 140, z + Math.sin(a) * 90);
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }));
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.5, 22, 8, 1, true).translate(0, 11, 0), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    tail.quaternion.setFromUnitVectors(_v.set(0, 1, 0), _v2.set(from.x - x, from.y - y, from.z - z).normalize());
    g.add(ball, tail); g.position.copy(from); this.scene.add(g);
    this.meteors.push({ x, z, y, t: 0, dur: 2.2, from, mesh: g });
    audio.play('i_cwhoosh', 0.6);
  }
  private updateMeteors(dt: number) {
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.t += dt;
      const k = Math.min(1, m.t / m.dur), e = k * k;
      m.mesh.position.set(m.from.x + (m.x - m.from.x) * e, m.from.y + (m.y - m.from.y) * e, m.from.z + (m.z - m.from.z) * e);
      m.mesh.children[0].rotation.x += dt * 7;
      if (Math.random() < 0.5) this.burst(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, 0xffa040, 2);
      if (k < 1) continue;
      this.scene.remove(m.mesh);
      m.mesh.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
      this.meteors.splice(i, 1);
      const site = this.sites.fall(m.x, m.z);
      this.explosionFx(m.x, m.y + 0.5, m.z, 0.6, '');
      this.burst(m.x, m.y + 1, m.z, 0x7ad0ff, 24);
      audio.play('i_boom', 0.35);
      if (!site) continue;
      if (!this.markers.some((mk) => Math.hypot(mk.x - site.x, mk.z - site.z) < 4)) this.markers.push({ x: Math.round(site.x), z: Math.round(site.z), name: 'Метеорит', color: '#58a8f0' });
      this.hud.toast(`Упал метеорит в ${Math.round(Math.hypot(site.x - this.pos.x, site.z - this.pos.z))} м! Метка на карте — там метеоритное железо.`, undefined, 'good');
    }
  }

  /** Подключить игру к комнате мультиплеера (после создания мира из состояния сервера). */
  attachMp(s: MpSession, hello: Hello) { this.mp = new MpLink(this as any, s, hello); }

  // ───────── сохранение ─────────
  snapshot(): WorldState {
    return {
      player: { x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.yaw },
      inv: this.inv.slots.map((s) => (s ? { ...s } : null)),
      hp: this.hp, hunger: this.hunger, money: this.money, time: this.time, day: this.day,
      removed: [...this.chunks.removed],
      pollution: this.pollution.serialize(), tox: Math.round(this.tox),
      terrain: [...this.chunks.edits].map(([k, h]) => k + ',' + h),
      factory: this.factory.serialize(),
      research: [...this.research], science: { ...this.science }, market: { ...this.factory.sat },
      contracts: this.contracts,
      stats: this.stats, quest: this.questI, questsOn: this.questsOn, markers: this.markers, chal: this.chal,
      flags: this.flags, market5: this.market.save(), weather: this.weather.save(), transport: this.transport.save(),
      explored: [...this.chunks.explored], lairsDone: [...this.creatures.destroyed], drops: this.creatures.saveDrops(), rng: this.factory.rngState, v4: true,
      sites: this.sites.save(), found: [...this.found], deposits: this.deposits.save(), // пакет «Мир»
    };
  }
  async save() {
    if (this.mp) { this.mp.save(); return; }
    const now = performance.now();
    this.world.playtime += (now - this.sessionStart) / 1000;
    this.sessionStart = now;
    this.world.played = Date.now();
    this.world.state = this.snapshot();
    try { await putWorld(this.world); } catch (e) { console.error('save failed', e); this.hud.toast('Не удалось сохранить мир', undefined, 'warn'); }
  }

  async dispose() {
    this.loop.stop(); this.disposed = true; clearTimeout(this.warmT);
    await this.save();
    this.mp?.dispose(); this.mp = null;
    this.unlock();
    const rep = this.life.dispose(); // N1ks Engine: подписки, таймеры и цикл мира — в том же месте, где раньше снимались подписки
    this.hud.dispose();
    this.char.dispose(); this.fx.dispose(); this.smokeFx.dispose(); this.rocketFx.dispose(); this.post.dispose(); this.grassF.dispose(); this.jetSnd?.stop();
    for (const v of this.townBuilt.values()) { this.scene.remove(v.mesh); v.mesh.geometry.dispose(); }
    this.workers.dispose();
    this.creatures.dispose();
    this.sites.dispose(); mapExtras.sites = undefined; mapExtras.scan = undefined; // пакет «Мир»
    for (const m of this.meteors) { this.scene.remove(m.mesh); m.mesh.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
    this.transport.dispose(); this.weather.dispose();
    for (const v of this.megaVis.values()) this.scene.remove(v.g);
    this.achEl?.remove(); this.tpEl?.remove();
    mapExtras.lairs = undefined; mapExtras.foes = undefined;
    this.hurtEl.remove(); this.deathEl?.remove();
    this.build.dispose();
    this.factory.dispose();
    this.marketPanel.root.remove(); this.buildMenu.root.remove(); this.panel.root.remove(); this.researchPanel.root.remove(); this.bigmap.root.remove(); this.bigmap.dispose(); this.wiki.root.remove();
    this.chunks.disposeAll();
    this.sky.dispose();
    for (const l of this.lights) this.scene.remove(l);
    this.scene.remove(this.headLight);
    this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose();
    this.parts.geometry.dispose(); (this.parts.material as THREE.Material).dispose(); this.parts.dispose();
    // N1ks Engine: «уборка» сцены — всё, что система забыла освободить
    const swept = sweepScene(this.scene);
    this.renderer.renderLists.dispose();
    const mem = gpuMemory(this.renderer);
    (window as unknown as { __engineExit?: unknown }).__engineExit = { released: rep.released, errors: rep.errors.length, swept, mem };
    if (import.meta.env.DEV) console.info('[engine] выход из мира:', rep.released, 'ресурсов, подобрано в сцене', swept, 'видеокарта', mem);
  }
}
