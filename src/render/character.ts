// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Low-poly инженер: скелет (таз → поясница → грудь → голова; плечо → локоть → кисть → пальцы; бедро → колено → ступня)
// и процедурная анимация. Каждый кадр считается целевая поза; ноги догоняют её без перелёта, руки и корпус — пружиной
// с доводкой, шарф/плащ/хвост — маятники. Лицо живое: взгляд, веки, брови, рот. Ступни ставятся по склону.
import * as THREE from 'three';
import { markShared } from '@n1ks/engine';
import { GeoBuilder } from './geo';
import { M, withMatOverride, baseClass } from './matclass';
import { itemGeo, itemModelKind } from './itemModels';
import { ITEMS } from '../data/items';

export type Hat = 'none' | 'helmet' | 'tophat' | 'bowler' | 'cap' | 'aviator' | 'welder' | 'bandana' | 'strawhat';
export type Face = 'none' | 'goggles' | 'glasses' | 'monocle' | 'respirator' | 'eyepatch';
export type Beard = 'none' | 'mustache' | 'goatee' | 'beard' | 'sideburns';
export type Hair = 'short' | 'long' | 'ponytail' | 'mohawk' | 'bald' | 'bun';
export type Back = 'none' | 'backpack' | 'tank' | 'toolroll' | 'cape' | 'jetpack';
/** Костюм эпохи: рабочий, сюртук (пар), халат электрика, химзащита, экзокостюм (современность). */
export type Outfit = 'work' | 'coat' | 'labcoat' | 'hazmat' | 'exo';

export interface Look {
  skin: number; hair: number; suit: number; accent: number;
  /** Старые флажки (сохранения до v3.1) — учитываются, если новых полей нет. */
  helmet?: boolean; goggles?: boolean; backpack?: boolean;
  hat?: Hat; face?: Face; beard?: Beard; hairStyle?: Hair; back?: Back; outfit?: Outfit;
  scarf?: boolean; pads?: boolean; toolbelt?: boolean; bandolier?: boolean; kneepads?: boolean; apron?: boolean; watch?: boolean;
}
export const DEFAULT_LOOK: Look = {
  skin: 0xe8b48c, hair: 0x4a3222, suit: 0x3f6a9a, accent: 0xd9a03a,
  hat: 'helmet', face: 'goggles', beard: 'none', hairStyle: 'short', back: 'backpack',
  scarf: false, pads: false, toolbelt: true, bandolier: false, kneepads: true, apron: false, watch: false,
};
/** Названия вариантов для экрана «Инженер». */
/** Затемнить цвет. */
function mulC(c: number, k: number) { return (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k); }
export const LOOK_OPTIONS = {
  hat: [['none', 'Без шапки'], ['helmet', 'Каска с фонарём'], ['cap', 'Кепка'], ['tophat', 'Цилиндр'], ['bowler', 'Котелок'], ['aviator', 'Лётный шлем'], ['welder', 'Маска сварщика'], ['bandana', 'Бандана'], ['strawhat', 'Соломенная шляпа']],
  face: [['none', 'Ничего'], ['goggles', 'Гогглы'], ['glasses', 'Очки'], ['monocle', 'Монокль'], ['respirator', 'Респиратор'], ['eyepatch', 'Повязка']],
  hairStyle: [['short', 'Короткие'], ['long', 'Длинные'], ['ponytail', 'Хвост'], ['bun', 'Пучок'], ['mohawk', 'Ирокез'], ['bald', 'Лысый']],
  beard: [['none', 'Нет'], ['mustache', 'Усы'], ['goatee', 'Бородка'], ['beard', 'Борода'], ['sideburns', 'Бакенбарды']],
  outfit: [['work', 'Рабочий'], ['coat', 'Сюртук · пар'], ['labcoat', 'Халат электрика'], ['hazmat', 'Химзащита'], ['exo', 'Экзокостюм']],
  back: [['none', 'Ничего'], ['backpack', 'Рюкзак'], ['tank', 'Паровой ранец'], ['jetpack', 'Реактивный ранец'], ['toolroll', 'Скатка'], ['cape', 'Плащ']],
} as const;
export const LOOK_TOGGLES: [keyof Look, string][] = [
  ['toolbelt', 'Пояс с инструментами'], ['kneepads', 'Наколенники'], ['pads', 'Наплечники'], ['scarf', 'Шарф'],
  ['bandolier', 'Патронташ'], ['apron', 'Кожаный фартук'], ['watch', 'Карманные часы'],
];

/** Приводит старый/неполный внешний вид к полному набору полей. */
export function normLook(l: Look): Required<Look> {
  return {
    skin: l.skin, hair: l.hair, suit: l.suit, accent: l.accent,
    helmet: !!l.helmet, goggles: !!l.goggles, backpack: !!l.backpack,
    hat: l.hat ?? (l.helmet ? 'helmet' : 'none'),
    face: l.face ?? (l.goggles ? 'goggles' : 'none'),
    back: l.back ?? (l.backpack ? 'backpack' : 'none'),
    outfit: l.outfit ?? 'work',
    beard: l.beard ?? 'none', hairStyle: l.hairStyle ?? 'short',
    scarf: !!l.scarf, pads: !!l.pads, toolbelt: !!l.toolbelt, bandolier: !!l.bandolier, kneepads: l.kneepads ?? true, apron: !!l.apron, watch: !!l.watch,
  };
}


const LEATHER = 0x6a4428, LEATHER_D = 0x55361f, BRASS = 0xc9973a, DARK = 0x2c2a2e, STEEL = 0x9aa2ac, WHITE = 0xf2efe6, GLASS = 0x8fe0f0, SOLE = 0x1a181a, WOOD = 0x8a5c36;
/** Геометрия скелета (м). Таз на HIP_Y; бедро → колено → голеностоп → подошва. */
const HIP_Y = 0.9, THIGH = 0.42, SHIN = 0.4, UARM = 0.3, FARM = 0.29;
/** Сдвиг деталей груди: грудной сустав выше поясничного на 0.2. */
const CY = -0.18;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wrapPi = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/** Суставные углы и смещения — одна поза. */
const POSE_KEYS = [
  'y', 'x', 'lean', 'roll', 'hipsY',                        // таз: высота, боковой сдвиг, наклон, крен, разворот
  'spX', 'spY', 'spZ', 'chX', 'chY', 'chZ',                 // поясница и грудь
  'headX', 'headY', 'headZ',
  'clL', 'clR',                                             // подъём плеч
  'shLX', 'shLY', 'shLZ', 'elL', 'wrL', 'grL',              // левая рука: плечо (3 оси), локоть, кисть, хват
  'shRX', 'shRY', 'shRZ', 'elR', 'wrR', 'grR',
  'thL', 'spreadL', 'knL', 'anL', 'thR', 'spreadR', 'knR', 'anR',
  'mouth', 'brow', 'squash',
] as const;
type PK = typeof POSE_KEYS[number];
export type Pose = Record<PK, number>;
const zeroPose = (): Pose => Object.fromEntries(POSE_KEYS.map((k) => [k, 0])) as Pose;
/** Класс сглаживания сустава: 0 — ноги и таз (без перелёта, чтобы ступни не «плыли»), 1 — руки и корпус (пружина с доводкой), 2 — голова и лицо. */
const KIND: Record<PK, 0 | 1 | 2> = Object.fromEntries(POSE_KEYS.map((k) => [k,
  /^(y|x|lean|roll|hipsY|th|kn|an|spread|squash)/.test(k) ? 0 : /^(head|mouth|brow)/.test(k) ? 2 : 1])) as Record<PK, 0 | 1 | 2>;

interface Tail { g: THREE.Group; k: number; base: number; a: number; v: number; z: number; vz: number }
type Fidget = 'wipe' | 'stretch' | 'hand' | 'tap';

export class Character {
  readonly root = new THREE.Group();
  private body = new THREE.Group();      // сжатие/растяжение от земли
  private hips = new THREE.Group();
  private spine = new THREE.Group();
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private pack = new THREE.Group();      // ноша на спине: подпрыгивает на шагах
  private armL = new THREE.Group(); private armR = new THREE.Group();
  private foreL = new THREE.Group(); private foreR = new THREE.Group();
  private handL = new THREE.Group(); private handR = new THREE.Group();
  private fingL = new THREE.Group(); private fingR = new THREE.Group();
  private legL = new THREE.Group(); private legR = new THREE.Group();
  private shinL = new THREE.Group(); private shinR = new THREE.Group();
  private footL = new THREE.Group(); private footR = new THREE.Group();
  private toolSlot = new THREE.Group();
  private pupils: THREE.Mesh | null = null;
  private lids: THREE.Mesh | null = null;
  private browL: THREE.Mesh | null = null; private browR: THREE.Mesh | null = null;
  private mouth: THREE.Mesh | null = null;
  private tails: Tail[] = [];
  private tools: Record<string, THREE.Mesh> = {};
  private meshes: THREE.Mesh[] = [];
  private shoulderY = 0.34;

  private pose = zeroPose(); private tgt = zeroPose(); private vel = zeroPose();
  private phase = 0; private time = Math.random() * 10;
  private swing = 0;       // 1 → 0: удар инструментом
  private swingKind: string | null = null; private hitDone = true;
  private eatT = 0;        // 1 → 0: еда
  private actT = 0;        // 1 → 0: жест «поставить/использовать»
  private landT = 0; private landK = 0;  // амортизация приземления и её сила
  private hurtT = 0; private hurtSide = 1;
  private recoilT = 0; private aimW = 0;
  private wasAir = false; private fallV = 0; private airT = 0;
  private blinkT = 2 + Math.random() * 3; private blink = 0;
  private gazeT = 3; private gazeY = 0; private gazeX = 0;
  private fidT = 6 + Math.random() * 8; private fid: Fidget | null = null; private fidU = 0;
  private first = true;
  private lastYaw = 0; private turn = 0; private lastSpeed = 0; private accel = 0;
  private packY = 0; private packV = 0;
  private stepSide = 0;

  /** Сидит за рулём. */
  sit = false;
  /** Своё действие поверх позы (сцена меню: пить чай, жарить маршмеллоу, разговаривать). t — время персонажа, с. */
  custom: ((T: Pose, t: number, dt: number) => void) | null = null;
  /** Вложить предмет в кисть (кружка, палочка). Кисть: начало координат — ладонь, −Y — вдоль пальцев. */
  holdIn(side: 'L' | 'R', obj: THREE.Object3D) { (side === 'L' ? this.handL : this.handR).add(obj); }
  /** Летит на ранце (тяга включена). */
  fly = false;
  /** Куда смотреть: углы относительно корпуса (рад) и вес 0..1. Задаёт игра (точка под курсором). */
  lookYaw = 0; lookPitch = 0; lookW = 0;
  /** Высота земли под левой/правой ступнёй относительно корня (м) — постановка ног на склоне. */
  gndL = 0; gndR = 0;
  /** Шаг: side −1 левая, +1 правая; power 0..1 (бег сильнее). Вызывается в момент касания земли. */
  onStep: ((side: number, power: number) => void) | null = null;
  /** Момент удара инструментом (контакт). */
  onImpact: ((kind: string | null) => void) | null = null;

  constructor(private mat: THREE.Material, look: Look = DEFAULT_LOOK) {
    this.root.add(this.body); this.body.add(this.hips);
    this.build(look);
  }

  private part(g: GeoBuilder, parent: THREE.Object3D): THREE.Mesh {
    const m = new THREE.Mesh(g.build(), this.mat);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); this.meshes.push(m);
    return m;
  }
  private tail(parent: THREE.Object3D, x: number, y: number, z: number, k: number, base = 0): THREE.Group {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = base; parent.add(g);
    this.tails.push({ g, k, base, a: 0, v: 0, z: 0, vz: 0 });
    return g;
  }

  build(lookIn: Look) {
    const look = normLook(lookIn);
    // материалы персонажа: кожа лица, волосы, выделанная кожа, металл, стекло; всё остальное — ткань
    const LEATHERS = new Set([LEATHER, LEATHER_D, 0x5a3a20, 0x7a4a26, 0x8a2a1c]);
    const KEEP = new Set<number>([M.Iron, M.Brass, M.Copper, M.Glass, M.Dark, M.Hot, M.Wood]);
    withMatOverride((hex) => {
      if (hex === look.skin) return M.Skin;
      if (hex === look.hair) return M.Hair;
      if (LEATHERS.has(hex)) return M.Leather;
      if (hex === 0x5a6470 || hex === 0x3a424c) return M.Paint;   // пластины экзоскелета
      const b = baseClass(hex);
      return KEEP.has(b) ? b : M.Fabric;
    }, () => this.build0(look));   // блочный силуэт (без скругления — так задумано)
  }
  private build0(look: Required<Look>) {
    const keepHeld = this.heldId; this.held = null; this.heldId = null;   // рука очищается ниже — предмет вернём в конце
    for (const m of this.meshes) { m.geometry.dispose(); m.parent?.remove(m); }
    this.meshes = []; this.tails = []; this.pupils = this.lids = this.browL = this.browR = this.mouth = null;
    for (const g of [this.hips, this.spine, this.chest, this.head, this.pack, this.armL, this.armR, this.foreL, this.foreR, this.handL, this.handR, this.fingL, this.fingR, this.legL, this.legR, this.shinL, this.shinR, this.footL, this.footR, this.toolSlot]) g.clear();
    const fit = look.outfit, skin = look.skin;
    const suit = fit === 'hazmat' ? 0xd8b030 : fit === 'exo' ? 0x2e3440 : look.suit;
    // полы сюртука/халата висят с таза; цвет — от костюма
    const coatC = fit === 'labcoat' ? 0xeeeae0 : fit === 'coat' ? mulC(look.suit, 0.62) : 0;
    const armC = coatC || suit;   // рукава — как у сюртука/халата

    // ── таз (пивот — тазобедренные суставы) ──
    this.hips.position.y = HIP_Y;
    const p = new GeoBuilder();
    p.box(0, -0.12, 0, 0.5, 0.2, 0.3, suit, { shade: 0.86, taper: 1.04 });        // штаны: верх
    p.box(0, -0.16, 0, 0.2, 0.08, 0.26, suit, { shade: 0.78 });                    // шаговый шов
    p.box(0, 0.06, 0, 0.5, 0.07, 0.3, suit, { shade: 0.9 });
    p.box(0, 0.1, 0, 0.53, 0.085, 0.33, LEATHER);                                  // ремень
    p.box(0, 0.105, 0.165, 0.13, 0.075, 0.03, BRASS);                              // пряжка
    p.box(0, 0.123, 0.18, 0.06, 0.04, 0.02, LEATHER_D);
    for (const x of [-0.2, 0.2]) p.box(x, 0.095, 0.166, 0.03, 0.095, 0.02, LEATHER_D); // шлёвки
    for (const x of [-0.15, 0.15]) p.box(x, -0.06, -0.152, 0.13, 0.12, 0.02, suit, { shade: 0.74 }); // задние карманы
    if (look.toolbelt) {
      p.box(-0.27, -0.06, 0.04, 0.09, 0.18, 0.16, LEATHER_D);                      // подсумок
      p.box(-0.27, 0.1, 0.04, 0.1, 0.04, 0.17, LEATHER);
      p.box(-0.318, 0.02, 0.04, 0.012, 0.035, 0.035, BRASS);                       // кнопка
      p.box(0.27, -0.1, 0.02, 0.07, 0.2, 0.1, LEATHER_D);                          // петля с ключом
      p.box(0.3, -0.16, 0.02, 0.03, 0.3, 0.05, STEEL);
      p.box(0.3, 0.12, 0.02, 0.04, 0.07, 0.11, STEEL);
      p.box(0.17, -0.02, -0.17, 0.1, 0.12, 0.06, LEATHER_D);                       // задний кармашек
      p.box(-0.12, -0.04, -0.17, 0.05, 0.2, 0.05, WOOD);                           // рукоять молотка
      p.box(-0.12, 0.14, -0.17, 0.13, 0.06, 0.06, STEEL);
      p.box(0.2, -0.05, 0.16, 0.09, 0.13, 0.05, LEATHER_D);                        // малый подсумок спереди
      p.box(0.2, 0.07, 0.165, 0.095, 0.03, 0.055, LEATHER);
    }
    if (look.watch) {
      p.box(0.14, 0.02, 0.16, 0.07, 0.07, 0.02, BRASS);
      p.box(0.14, 0.035, 0.172, 0.04, 0.04, 0.012, WHITE);
      p.box(0.07, 0.07, 0.165, 0.09, 0.015, 0.015, BRASS, { rotZ: 0.5 });
    }
    if (look.apron) {
      p.box(0, -0.42, 0.155, 0.4, 0.5, 0.03, LEATHER, { taper: 1.05 });
      p.box(0, -0.2, 0.175, 0.16, 0.12, 0.02, LEATHER_D);
    }
    if (coatC) {
      // полы: две передние, задняя (с разрезом) и боковые — ниже колен у сюртука, до колен у халата
      const L = fit === 'coat' ? 0.62 : 0.5;
      for (const x of [-0.14, 0.14]) p.box(x, -L + 0.06, 0.16, 0.25, L, 0.03, coatC, { shade: 0.95, taper: 0.92 });
      for (const x of [-0.13, 0.13]) p.box(x, -L + 0.06, -0.165, 0.25, L, 0.03, coatC, { shade: 0.85 });
      for (const x of [-0.27, 0.27]) p.box(x, -L + 0.08, 0, 0.03, L - 0.02, 0.3, coatC, { shade: 0.9 });
      if (fit === 'labcoat') { p.box(-0.15, -0.28, 0.18, 0.13, 0.13, 0.015, 0xd8d4c8); p.box(0.15, -0.28, 0.18, 0.13, 0.13, 0.015, 0xd8d4c8); }
    }
    if (fit === 'hazmat') { for (const y of [-0.3, -0.05]) p.box(0, y, 0, 0.53, 0.05, 0.33, 0x2a2826); }
    if (fit === 'exo') {
      p.box(0, -0.06, 0.17, 0.42, 0.18, 0.04, 0x5a6470); p.box(0, -0.06, -0.17, 0.42, 0.18, 0.04, 0x5a6470);
      for (const x of [-0.27, 0.27]) p.box(x, -0.2, 0, 0.05, 0.28, 0.24, 0x5a6470);
      p.box(0, -0.06, 0.195, 0.3, 0.02, 0.01, 0x5fd8ff);
    }
    this.part(p, this.hips);

    // ── поясница (живот) ──
    this.spine.position.set(0, 0.12, 0); this.hips.add(this.spine);
    const bl = new GeoBuilder();
    bl.box(0, 0.02, 0, 0.47, 0.2, 0.28, suit, { shade: 0.93, taper: 1.06 });
    bl.box(0, 0.05, 0.142, 0.035, 0.035, 0.02, BRASS);                             // нижняя пуговица
    this.part(bl, this.spine);

    // ── грудь ──
    this.chest.position.set(0, 0.2, 0); this.spine.add(this.chest);
    const t = new GeoBuilder();
    t.box(0, 0.0, 0, 0.56, 0.2, 0.33, suit, { taper: 1.04 });                      // рёбра
    t.box(0, 0.2, 0, 0.58, 0.14, 0.34, suit, { shade: 1.03 });                     // грудь
    t.box(0, 0.32, 0, 0.5, 0.07, 0.3, suit, { shade: 1.06, taper: 0.8 });          // плечевой скат
    t.box(0, 0.2, 0.172, 0.24, 0.13, 0.02, suit, { shade: 1.1 });                  // объём груди
    t.box(0, 0.1, -0.168, 0.4, 0.22, 0.02, suit, { shade: 0.9 });                  // спина
    // рубашка и воротник
    t.box(0, 0.26, 0.165, 0.13, 0.11, 0.02, WHITE, { shade: 0.95, taper: 1.6 });   // вырез: рубашка
    t.box(-0.085, 0.3, 0.17, 0.11, 0.085, 0.03, look.accent, { rotZ: -0.5, shade: 0.95 }); // лацканы воротника
    t.box(0.085, 0.3, 0.17, 0.11, 0.085, 0.03, look.accent, { rotZ: 0.5, shade: 0.95 });
    t.box(0, 0.33, -0.02, 0.3, 0.06, 0.24, look.accent, { shade: 0.9 });           // стойка
    t.box(0, 0.37, 0, 0.19, 0.09, 0.19, skin, { shade: 0.9 });                     // шея
    // подтяжки
    t.box(-0.14, 0.02 + CY, 0.005, 0.07, 0.56, 0.35, LEATHER);
    t.box(0.14, 0.02 + CY, 0.005, 0.07, 0.56, 0.35, LEATHER);
    t.box(-0.14, 0.34 + CY, 0.178, 0.09, 0.05, 0.02, BRASS);
    t.box(0.14, 0.34 + CY, 0.178, 0.09, 0.05, 0.02, BRASS);
    t.box(0, 0.3 + CY, -0.178, 0.35, 0.05, 0.02, LEATHER_D);                       // перемычка на спине
    t.box(0.0 + 0.0, 0.24 + CY, 0.176, 0.16, 0.15, 0.022, suit, { shade: 0.8 });   // нагрудный карман
    t.box(0.0, 0.36 + CY, 0.178, 0.17, 0.035, 0.03, suit, { shade: 1.12 });
    t.box(0.045, 0.36 + CY, 0.184, 0.02, 0.1, 0.02, STEEL);                        // карандаш
    t.box(0.045, 0.455 + CY, 0.184, 0.02, 0.015, 0.02, 0xc0392b);
    t.box(-0.22, 0.42 + CY, 0.172, 0.1, 0.1, 0.02, look.accent);                   // нашивка
    t.box(-0.22, 0.45 + CY, 0.176, 0.05, 0.04, 0.02, WHITE);
    t.box(0, 0.2 + CY, 0.176, 0.035, 0.035, 0.02, BRASS);                          // пуговица
    if (coatC) {
      // перед сюртука/халата: две полочки, широкие лацканы, пуговицы
      for (const s of [-1, 1]) {
        t.box(s * 0.16, -0.02 + CY, 0.178, 0.22, 0.5, 0.025, coatC, { shade: 1.02 });
        t.box(s * 0.1, 0.3 + CY, 0.19, 0.1, 0.2, 0.02, fit === 'coat' ? mulC(look.suit, 0.45) : 0xe0dcd0, { rotZ: s * 0.35 });
        for (let i = 0; i < 3; i++) t.box(s * 0.07, 0.02 + i * 0.11 + CY, 0.195, 0.035, 0.035, 0.015, fit === 'coat' ? BRASS : 0xb8b4a8);
      }
      t.box(0, 0.12 + CY, -0.18, 0.5, 0.5, 0.025, coatC, { shade: 0.88 });
    }
    if (fit === 'hazmat') {
      t.box(0, 0.05 + CY, 0.18, 0.5, 0.06, 0.02, 0x2a2826); t.box(0, 0.4 + CY, 0.18, 0.5, 0.05, 0.02, 0x2a2826);
      t.box(-0.13, 0.22 + CY, 0.185, 0.14, 0.14, 0.015, 0xe8e2d4); t.box(-0.13, 0.22 + CY, 0.19, 0.08, 0.08, 0.01, 0x2a2826);   // знак
      t.box(0, 0.42, 0, 0.42, 0.1, 0.36, 0xc8a02a);   // капюшонный воротник
    }
    if (fit === 'exo') {
      t.box(0, 0.1 + CY, 0.19, 0.46, 0.34, 0.05, 0x5a6470, { taper: 0.85 });     // нагрудник
      t.box(0, 0.12 + CY, 0.216, 0.05, 0.26, 0.01, 0x5fd8ff);                     // светящаяся полоса
      t.box(0, 0.1 + CY, -0.19, 0.44, 0.38, 0.05, 0x5a6470);                      // спинная пластина
      t.box(0, 0.2 + CY, -0.23, 0.18, 0.22, 0.06, 0x3a424c); t.box(0, 0.24 + CY, -0.262, 0.08, 0.04, 0.01, 0x5fd8ff);   // блок питания
    }
    if (look.apron) { t.box(0, 0.0 + CY, 0.178, 0.36, 0.42, 0.03, LEATHER); t.box(0, 0.4 + CY, 0.18, 0.04, 0.14, 0.02, LEATHER_D); }
    if (look.bandolier) {
      t.box(0.2, 0.04 + CY, 0.188, 0.085, 0.62, 0.03, LEATHER_D, { rotZ: 0.72 });
      t.box(-0.2, 0.04 + CY, -0.185, 0.085, 0.62, 0.03, LEATHER_D, { rotZ: -0.72 });
      for (let i = 1; i <= 5; i++) t.box(0.2 - i * 0.068, 0.02 + i * 0.078 + CY, 0.203, 0.04, 0.085, 0.035, BRASS, { rotZ: 0.72 });
    }
    if (look.scarf) {
      t.box(0, 0.5 + CY, 0, 0.36, 0.13, 0.36, look.accent, { shade: 1.08, taper: 0.9 });
      t.box(0.1, 0.34 + CY, 0.188, 0.12, 0.2, 0.04, look.accent, { shade: 0.9 });
    }
    this.part(t, this.chest);
    if (look.scarf) {
      const tg = this.tail(this.chest, -0.1, 0.54 + CY, -0.17, 1.2, 0.15);
      const s = new GeoBuilder();
      s.box(0, -0.36, 0, 0.12, 0.36, 0.035, look.accent);
      s.box(0, -0.42, 0, 0.12, 0.06, 0.035, look.accent, { shade: 0.75 });
      this.part(s, tg);
    }

    // спина: ноша в отдельной группе (подпрыгивает)
    this.pack.position.set(0, 0, 0); this.chest.add(this.pack);
    const b = new GeoBuilder();
    switch (look.back) {
      case 'backpack':
        b.box(0, 0.0 + CY, -0.3, 0.44, 0.5, 0.24, LEATHER, { taper: 0.92 });
        b.box(0, 0.46 + CY, -0.3, 0.42, 0.1, 0.24, LEATHER_D, { taper: 0.9 });      // клапан
        b.box(0, 0.36 + CY, -0.425, 0.06, 0.16, 0.02, BRASS);                        // застёжка
        b.box(0, 0.06 + CY, -0.44, 0.26, 0.2, 0.06, LEATHER_D);                      // карман
        b.box(0, 0.2 + CY, -0.47, 0.05, 0.04, 0.02, BRASS);
        b.box(0, 0.56 + CY, -0.3, 0.36, 0.11, 0.2, 0x8a7a5a);                        // скатка одеяла
        for (const x of [-0.19, 0.19]) b.box(x, 0.55 + CY, -0.3, 0.03, 0.13, 0.22, LEATHER_D);
        b.box(-0.27, 0.06 + CY, -0.3, 0.09, 0.3, 0.09, STEEL, { taper: 0.85 });      // фляга
        b.box(-0.27, 0.36 + CY, -0.3, 0.04, 0.05, 0.04, BRASS);
        b.box(0.26, 0.1 + CY, -0.3, 0.05, 0.22, 0.14, LEATHER_D);                    // боковой карман
        b.box(0.275, 0.0 + CY, -0.3, 0.03, 0.34, 0.04, WOOD);                        // черенок лопатки
        b.box(0.275, 0.34 + CY, -0.3, 0.035, 0.13, 0.11, STEEL, { taper: 0.6 });
        for (const x of [-0.15, 0.15]) b.box(x, 0.0 + CY, -0.185, 0.06, 0.5, 0.03, LEATHER_D); // лямки на спине
        break;
      case 'tank':
        for (const x of [-0.14, 0.14]) {
          b.cyl(x, 0.02 + CY, -0.29, 0.11, 0.52, BRASS, 8, 'y');
          b.cyl(x, 0.54 + CY, -0.29, 0.07, 0.05, STEEL, 8, 'y');
          b.cyl(x, 0.2 + CY, -0.29, 0.117, 0.04, LEATHER_D, 8, 'y');
          b.cyl(x, 0.4 + CY, -0.29, 0.117, 0.03, LEATHER_D, 8, 'y');
        }
        b.box(0, 0.1 + CY, -0.2, 0.42, 0.34, 0.06, LEATHER_D);
        b.box(0, 0.58 + CY, -0.29, 0.32, 0.03, 0.03, STEEL);                         // перемычка
        b.box(0.2, 0.58 + CY, -0.2, 0.03, 0.03, 0.2, STEEL);                         // трубка к плечу
        b.cyl(0, 0.36 + CY, -0.42, 0.05, 0.03, 0xf2efe6, 8, 'z');                    // манометр
        b.box(0, 0.365 + CY, -0.44, 0.012, 0.035, 0.012, 0xc0392b);
        break;
      case 'jetpack':
        b.box(0, 0.08 + CY, -0.26, 0.4, 0.44, 0.12, STEEL);
        for (const x of [-0.16, 0.16]) {
          b.cyl(x, -0.02 + CY, -0.36, 0.09, 0.5, 0x8a3a2a, 8, 'y');
          b.cone(x, 0.48 + CY, -0.36, 0.09, 0.12, 0x8a3a2a, 8);
          b.cone(x, -0.14 + CY, -0.36, 0.11, 0.12, DARK, 8, 0, 0.06);
          b.box(x, 0.16 + CY, -0.455, 0.05, 0.14, 0.02, BRASS);
          b.cyl(x, 0.3 + CY, -0.36, 0.096, 0.03, BRASS, 8, 'y');
        }
        b.box(0, 0.3 + CY, -0.34, 0.1, 0.1, 0.06, look.accent);
        b.box(0, 0.12 + CY, -0.325, 0.06, 0.12, 0.02, DARK);
        break;
      case 'toolroll':
        b.cyl(0, 0.36 + CY, -0.26, 0.11, 0.56, 0x8a7a5a, 8, 'x');
        for (const x of [-0.16, 0.16]) b.cyl(x, 0.36 + CY, -0.26, 0.117, 0.05, LEATHER_D, 8, 'x');
        b.box(0, 0.1 + CY, -0.19, 0.07, 0.3, 0.03, LEATHER_D, { rotZ: 0.5 });
        break;
      case 'cape': break;
    }
    if (look.back !== 'none' && look.back !== 'cape') this.part(b, this.pack);
    if (look.back === 'cape') {
      const cg = this.tail(this.chest, 0, 0.52 + CY, -0.18, 0.8, 0.1);
      const c = new GeoBuilder();
      c.box(0, -0.86, 0, 0.56, 0.86, 0.04, look.accent, { shade: 0.85, taper: 0.72 });
      c.box(0, -0.06, 0, 0.44, 0.08, 0.07, look.accent, { shade: 1.05 });
      c.box(0, -0.9, 0, 0.6, 0.05, 0.045, BRASS);
      this.part(c, cg);
    }

    // ── голова (пивот у шеи) ──
    this.head.position.set(0, 0.44, 0); this.chest.add(this.head);
    const h = new GeoBuilder();
    h.box(0, 0.06, 0, 0.4, 0.28, 0.38, skin);                                      // череп
    h.box(0, 0.34, 0, 0.38, 0.06, 0.36, skin, { taper: 0.9 });                     // свод
    h.box(0, -0.01, 0.005, 0.36, 0.08, 0.35, skin, { shade: 0.95, taper: 1.1 });   // челюсть
    h.box(0, -0.035, 0.05, 0.2, 0.04, 0.25, skin, { shade: 0.9, taper: 1.3 });     // подбородок
    h.box(-0.125, 0.065, 0.192, 0.09, 0.07, 0.02, skin, { shade: 1.05 });          // скулы
    h.box(0.125, 0.065, 0.192, 0.09, 0.07, 0.02, skin, { shade: 1.05 });
    h.box(0, 0.1, 0.2, 0.06, 0.1, 0.045, skin, { shade: 0.92, taper: 0.7 });       // нос
    h.box(0, 0.095, 0.215, 0.075, 0.04, 0.04, skin, { shade: 0.88 });              // кончик носа
    h.box(-0.215, 0.13, 0, 0.04, 0.12, 0.09, skin, { shade: 0.9 });                // уши
    h.box(0.215, 0.13, 0, 0.04, 0.12, 0.09, skin, { shade: 0.9 });
    h.box(-0.23, 0.15, 0.005, 0.02, 0.07, 0.05, skin, { shade: 0.78 });
    h.box(0.23, 0.15, 0.005, 0.02, 0.07, 0.05, skin, { shade: 0.78 });
    h.box(-0.1, 0.18, 0.195, 0.09, 0.085, 0.015, WHITE);                           // белки глаз
    h.box(0.1, 0.18, 0.195, 0.09, 0.085, 0.015, WHITE);
    h.box(-0.1, 0.165, 0.197, 0.1, 0.014, 0.014, skin, { shade: 0.8 });            // нижние веки
    h.box(0.1, 0.165, 0.197, 0.1, 0.014, 0.014, skin, { shade: 0.8 });
    // волосы
    const hatHidesTop = look.hat !== 'none' && look.hat !== 'bandana';
    if (look.hairStyle !== 'bald') {
      h.box(0, 0.12, -0.185, 0.43, 0.26, 0.07, look.hair);                         // затылок
      h.box(0, 0.06, -0.19, 0.36, 0.08, 0.06, look.hair, { shade: 0.9 });
      h.box(-0.205, 0.22, -0.05, 0.035, 0.16, 0.28, look.hair);                    // виски
      h.box(0.205, 0.22, -0.05, 0.035, 0.16, 0.28, look.hair);
      if (!hatHidesTop && look.hairStyle !== 'mohawk') {
        h.box(0, 0.36, -0.01, 0.44, 0.1, 0.42, look.hair, { taper: 0.9 });
        h.box(-0.08, 0.44, -0.02, 0.2, 0.03, 0.3, look.hair, { shade: 1.1 });      // пряди
        h.box(0.1, 0.44, 0.02, 0.16, 0.035, 0.28, look.hair, { shade: 0.94 });
        h.box(0.04, 0.33, 0.17, 0.3, 0.07, 0.08, look.hair, { shade: 1.08, rotZ: 0.1 }); // чёлка
        h.box(-0.13, 0.31, 0.185, 0.1, 0.06, 0.05, look.hair, { shade: 0.96, rotZ: -0.25 });
      }
      if (look.hairStyle === 'mohawk' && !hatHidesTop) {
        h.box(0, 0.38, -0.02, 0.09, 0.2, 0.42, look.hair, { taper: 0.6, taperZ: 0.85, shade: 1.1 });
        h.box(0, 0.2, -0.2, 0.08, 0.2, 0.08, look.hair, { shade: 1.05 });
      }
      if (look.hairStyle === 'long') {
        h.box(0, -0.16, -0.19, 0.42, 0.3, 0.08, look.hair, { shade: 0.94 });
        h.box(-0.2, -0.08, -0.08, 0.05, 0.3, 0.2, look.hair, { shade: 0.94 });
        h.box(0.2, -0.08, -0.08, 0.05, 0.3, 0.2, look.hair, { shade: 0.94 });
      }
      if (look.hairStyle === 'bun') {
        h.box(0, 0.26, -0.3, 0.17, 0.17, 0.14, look.hair, { shade: 1.06 });
        h.box(0, 0.33, -0.24, 0.2, 0.03, 0.04, look.accent);
      }
    }
    // борода и усы
    if (look.beard === 'mustache' || look.beard === 'beard' || look.beard === 'goatee') {
      h.box(-0.055, 0.07, 0.205, 0.1, 0.04, 0.035, look.hair, { rotZ: 0.25 });
      h.box(0.055, 0.07, 0.205, 0.1, 0.04, 0.035, look.hair, { rotZ: -0.25 });
    }
    if (look.beard === 'goatee') h.box(0, -0.07, 0.15, 0.13, 0.11, 0.07, look.hair, { taper: 0.6 });
    if (look.beard === 'beard') {
      h.box(0, -0.1, 0.02, 0.42, 0.17, 0.4, look.hair, { taper: 1.02, shade: 0.96 });
      h.box(0, -0.2, 0.08, 0.26, 0.12, 0.24, look.hair, { taper: 1.5, shade: 0.92 });
    }
    if (look.beard === 'sideburns') {
      h.box(-0.205, 0.0, 0.06, 0.04, 0.2, 0.13, look.hair);
      h.box(0.205, 0.0, 0.06, 0.04, 0.2, 0.13, look.hair);
    }
    // головные уборы — матовые: не бликуют и не светятся ночью (каска, латунь, фонарь — всё класс Cloth)
    withMatOverride(() => M.Cloth, () => { switch (look.hat) {
      case 'helmet':
        h.box(0, 0.33, 0, 0.47, 0.17, 0.45, look.accent, { taper: 0.84 });
        h.box(0, 0.31, 0.03, 0.54, 0.045, 0.56, look.accent, { shade: 0.85 });     // поля
        h.box(0, 0.49, 0, 0.09, 0.045, 0.4, look.accent, { shade: 1.15 });         // гребень
        for (const x of [-0.14, 0.14]) h.box(x, 0.47, 0, 0.05, 0.03, 0.34, look.accent, { shade: 1.08 }); // рёбра жёсткости
        h.box(0, 0.36, 0.215, 0.13, 0.12, 0.05, DARK);                              // корпус фонаря
        h.box(0, 0.375, 0.245, 0.09, 0.09, 0.03, 0xfff2b0, { shade: 1.4 });
        h.box(0, 0.335, 0, 0.485, 0.035, 0.465, DARK);                              // ремешок
        h.box(0.2, 0.34, 0.12, 0.03, 0.03, 0.2, DARK);                              // провод
        break;
      case 'cap':
        h.box(0, 0.33, -0.01, 0.45, 0.13, 0.43, look.accent, { taper: 0.9 });
        h.box(0, 0.33, 0.27, 0.36, 0.035, 0.2, look.accent, { shade: 0.8 });       // козырёк
        h.box(0, 0.46, -0.01, 0.07, 0.03, 0.07, BRASS);
        h.box(0, 0.36, 0.208, 0.12, 0.07, 0.02, BRASS);
        break;
      case 'tophat':
        h.box(0, 0.34, 0, 0.6, 0.04, 0.6, DARK);
        h.box(0, 0.38, 0, 0.38, 0.36, 0.38, DARK, { taper: 1.08 });
        h.box(0, 0.38, 0, 0.4, 0.08, 0.4, look.accent);
        h.box(0.12, 0.4, 0.2, 0.09, 0.09, 0.03, BRASS);                             // шестерёнка
        h.box(0.12, 0.425, 0.21, 0.04, 0.04, 0.03, DARK);
        break;
      case 'bowler':
        h.box(0, 0.33, 0, 0.56, 0.04, 0.56, DARK, { shade: 1.2 });
        h.box(0, 0.37, 0, 0.42, 0.14, 0.42, DARK, { shade: 1.2 });
        h.box(0, 0.51, 0, 0.34, 0.07, 0.34, DARK, { shade: 1.3, taper: 0.7 });
        h.box(0, 0.37, 0, 0.435, 0.05, 0.435, look.accent);
        break;
      case 'aviator':
        h.box(0, 0.26, -0.02, 0.46, 0.2, 0.44, LEATHER, { taper: 0.88 });
        h.box(-0.22, 0.02, -0.02, 0.05, 0.28, 0.2, LEATHER);                        // уши шлема
        h.box(0.22, 0.02, -0.02, 0.05, 0.28, 0.2, LEATHER);
        h.box(0, 0.04, -0.2, 0.44, 0.26, 0.05, LEATHER);
        h.box(0, 0.43, 0, 0.06, 0.035, 0.42, LEATHER_D);
        h.box(-0.245, 0.14, -0.02, 0.02, 0.1, 0.1, BRASS);
        h.box(0.245, 0.14, -0.02, 0.02, 0.1, 0.1, BRASS);
        break;
      case 'welder':
        h.box(0, 0.33, -0.02, 0.45, 0.1, 0.42, DARK, { taper: 0.9 });
        h.box(0, 0.0, 0.21, 0.4, 0.42, 0.05, STEEL, { shade: 0.8 });                // щиток
        h.box(0, 0.16, 0.24, 0.24, 0.09, 0.02, 0x1a2a3a);                           // смотровое стекло
        h.box(-0.21, 0.2, 0.1, 0.03, 0.08, 0.22, STEEL, { shade: 0.7 });
        h.box(0.21, 0.2, 0.1, 0.03, 0.08, 0.22, STEEL, { shade: 0.7 });
        for (const x of [-0.16, 0.16]) h.box(x, 0.36, 0.238, 0.03, 0.03, 0.02, BRASS);
        break;
      case 'bandana':
        h.box(0, 0.27, 0, 0.43, 0.1, 0.41, look.accent);
        h.box(0.05, 0.27, -0.24, 0.1, 0.08, 0.1, look.accent, { shade: 0.85 });     // узел
        break;
      case 'strawhat':
        h.box(0, 0.32, 0, 0.78, 0.035, 0.78, 0xd9c070);
        h.box(0, 0.35, 0, 0.44, 0.13, 0.44, 0xd9c070, { taper: 0.82, shade: 1.06 });
        h.box(0, 0.355, 0, 0.455, 0.05, 0.455, look.accent);
        break;
    } });
    if (look.hairStyle === 'ponytail') h.box(0, 0.2, -0.24, 0.1, 0.08, 0.07, look.accent);
    // лицо
    switch (look.face) {
      case 'goggles':
        h.box(0, 0.18, 0.005, 0.44, 0.06, 0.4, LEATHER);                            // ремень
        for (const x of [-0.1, 0.1]) {
          h.cyl(x, 0.205, 0.215, 0.075, 0.07, BRASS, 8, 'z');
          h.cyl(x, 0.205, 0.245, 0.05, 0.02, GLASS, 8, 'z');
          h.box(x + 0.02, 0.22, 0.258, 0.02, 0.02, 0.005, WHITE);                   // блик
        }
        h.box(0, 0.19, 0.22, 0.06, 0.03, 0.03, BRASS);
        break;
      case 'glasses':
        for (const x of [-0.1, 0.1]) { h.box(x, 0.13, 0.21, 0.12, 0.1, 0.015, DARK); h.box(x, 0.145, 0.215, 0.09, 0.07, 0.015, GLASS); }
        h.box(0, 0.17, 0.21, 0.08, 0.02, 0.015, DARK);
        h.box(-0.21, 0.17, 0.1, 0.015, 0.02, 0.22, DARK); h.box(0.21, 0.17, 0.1, 0.015, 0.02, 0.22, DARK);
        break;
      case 'monocle':
        h.cyl(0.1, 0.18, 0.215, 0.07, 0.02, BRASS, 8, 'z');
        h.cyl(0.1, 0.18, 0.222, 0.05, 0.02, GLASS, 8, 'z');
        h.box(0.17, -0.06, 0.2, 0.012, 0.2, 0.012, BRASS, { rotZ: -0.2 });
        break;
      case 'respirator':
        h.box(0, -0.04, 0.17, 0.26, 0.2, 0.12, DARK, { taper: 0.8 });
        for (const x of [-0.16, 0.16]) h.cyl(x, 0.04, 0.2, 0.075, 0.09, STEEL, 8, 'z');
        h.box(0, 0.08, 0.005, 0.43, 0.04, 0.4, LEATHER_D);
        break;
      case 'eyepatch':
        h.box(-0.1, 0.14, 0.205, 0.11, 0.11, 0.02, DARK);
        h.box(0, 0.24, 0.005, 0.43, 0.025, 0.4, DARK, { rotZ: 0.12 });
        break;
    }
    this.part(h, this.head);
    // подвижное лицо: зрачки, веки, брови, рот — отдельные меши
    const faceOn = look.hat !== 'welder';
    if (faceOn) {
      const e = new GeoBuilder();
      e.box(-0.1, -0.035, 0, 0.052, 0.07, 0.015, 0x3a2a1e); e.box(0.1, -0.035, 0, 0.052, 0.07, 0.015, 0x3a2a1e);
      e.box(-0.1, -0.02, 0.003, 0.03, 0.04, 0.014, DARK); e.box(0.1, -0.02, 0.003, 0.03, 0.04, 0.014, DARK);
      e.box(-0.088, 0.008, 0.006, 0.02, 0.02, 0.012, WHITE); e.box(0.112, 0.008, 0.006, 0.02, 0.02, 0.012, WHITE);
      this.pupils = this.part(e, this.head);
      this.pupils.position.set(0, 0.222, 0.2);
      const ld = new GeoBuilder();                                                  // верхние веки: растут вниз от брови
      ld.box(-0.1, -0.1, 0, 0.1, 0.1, 0.022, skin, { shade: 0.86 }); ld.box(0.1, -0.1, 0, 0.1, 0.1, 0.022, skin, { shade: 0.86 });
      this.lids = this.part(ld, this.head);
      this.lids.position.set(0, 0.268, 0.2);
      const brow = (x: number, rz: number) => {
        const g = new GeoBuilder(); g.box(0, -0.014, 0, 0.11, 0.028, 0.025, look.hair, { rotZ: rz });
        const m = this.part(g, this.head); m.position.set(x, 0.29, 0.203); return m;
      };
      this.browL = brow(-0.1, -0.08); this.browR = brow(0.1, 0.08);
    }
    if (faceOn && look.face !== 'respirator') {
      const mg = new GeoBuilder();
      mg.box(0, -0.022, 0, 0.11, 0.022, 0.02, 0x7a3a30);
      this.mouth = this.part(mg, this.head);
      this.mouth.position.set(0, 0.058, 0.197);
    }
    if (look.hairStyle === 'ponytail') {
      const pg = this.tail(this.head, 0, 0.22, -0.26, 1.0, 0.25);
      const pt = new GeoBuilder();
      pt.box(0, -0.34, 0, 0.11, 0.34, 0.09, look.hair, { taper: 1.5 });
      pt.box(0, -0.42, 0, 0.07, 0.1, 0.06, look.hair, { shade: 0.9 });
      this.part(pt, pg);
    }
    if (look.hat === 'bandana') {
      const bg = this.tail(this.head, 0.05, 0.3, -0.26, 1.3, 0.3);
      const bt = new GeoBuilder();
      bt.box(-0.03, -0.2, 0, 0.05, 0.2, 0.02, look.accent); bt.box(0.03, -0.16, 0, 0.05, 0.16, 0.02, look.accent, { shade: 0.85 });
      this.part(bt, bg);
    }

    // ── руки: плечо → локоть → кисть → пальцы ──
    const arm = (side: number, grp: THREE.Group, fore: THREE.Group, hand: THREE.Group, fing: THREE.Group) => {
      const a = new GeoBuilder();
      a.box(0, -0.07, 0, 0.21, 0.14, 0.23, armC, { shade: 1.05, taper: 0.92 });    // дельта
      a.box(0, -UARM + 0.03, 0, 0.175, 0.22, 0.195, armC, { taper: 1.1 });         // плечо
      a.box(0, -UARM - 0.02, 0, 0.2, 0.075, 0.22, look.accent);                    // закатанный рукав
      a.box(0, -UARM - 0.035, 0, 0.205, 0.02, 0.225, look.accent, { shade: 0.8 });
      a.box(side * 0.095, -0.2, 0, 0.02, 0.1, 0.1, armC, { shade: 0.8 });          // нашивка на рукаве
      for (const y of [-0.13, -0.19]) a.box(0, y, 0.1, 0.15, 0.012, 0.012, armC, { shade: 0.75, rotZ: side * 0.15 }); // складки рукава у локтя
      if (look.pads) {
        a.box(side * 0.02, -0.02, 0, 0.26, 0.09, 0.28, STEEL, { taper: 0.82 });
        a.box(side * 0.02, -0.07, 0, 0.27, 0.05, 0.29, BRASS);
        for (const z of [-0.1, 0.1]) a.box(side * 0.13, -0.04, z, 0.03, 0.04, 0.04, BRASS);
      }
      this.part(a, grp);
      const f = new GeoBuilder();
      f.box(0, -0.05, 0, 0.16, 0.09, 0.175, skin, { shade: 0.94 });                // локоть
      f.box(0, -0.19, 0, 0.135, 0.15, 0.15, skin, { taper: 1.2 });                 // предплечье
      f.box(0, -FARM - 0.005, 0, 0.18, 0.13, 0.19, LEATHER, { taper: 1.08 });      // крага
      f.box(0, -FARM + 0.115, 0, 0.195, 0.025, 0.205, BRASS);
      f.box(side * 0.092, -FARM + 0.03, 0, 0.015, 0.05, 0.06, BRASS);              // пряжка краги
      this.part(f, fore);
      const hd = new GeoBuilder();
      hd.box(0, -0.085, 0.005, 0.165, 0.09, 0.185, LEATHER, { shade: 1.04 });      // ладонь
      hd.box(side * -0.085, -0.085, 0.06, 0.05, 0.085, 0.07, LEATHER, { shade: 0.9, rotZ: side * 0.35 }); // большой палец
      hd.box(0, -0.03, -0.094, 0.1, 0.03, 0.012, LEATHER_D);                       // шов на тыльной стороне
      this.part(hd, hand);
      const fg = new GeoBuilder();
      for (let i = 0; i < 4; i++) fg.box(0, -0.075, -0.066 + i * 0.045, 0.15, 0.075, 0.04, LEATHER, { shade: 0.9 + (i % 2) * 0.08, taper: 0.9 });
      this.part(fg, fing);
      fing.position.set(0, -0.085, 0); hand.add(fing);
      hand.position.set(0, -FARM, 0); fore.add(hand);
      fore.position.set(0, -UARM, 0); grp.add(fore);
      grp.position.set(side * 0.39, this.shoulderY, 0);
      this.chest.add(grp);
    };
    arm(-1, this.armL, this.foreL, this.handL, this.fingL); arm(1, this.armR, this.foreR, this.handR, this.fingR);

    // ── ноги: бедро → колено → голеностоп → ступня ──
    const leg = (side: number, grp: THREE.Group, shin: THREE.Group, foot: THREE.Group) => {
      const l = new GeoBuilder();
      l.box(0, -THIGH, 0, 0.2, THIGH + 0.02, 0.23, suit, { shade: 0.86, taper: 1.14 });
      l.box(side * 0.1, -0.3, 0.02, 0.05, 0.16, 0.14, suit, { shade: 0.74 });      // карман-карго
      l.box(side * 0.1, -0.16, 0.02, 0.055, 0.03, 0.15, suit, { shade: 1.0 });
      l.box(side * 0.13, -0.15, 0.02, 0.012, 0.025, 0.03, BRASS);
      l.box(0, -THIGH + 0.0, 0.118, 0.03, THIGH - 0.08, 0.012, suit, { shade: 0.74 }); // стрелка брюк
      l.box(side * 0.102, -THIGH + 0.02, -0.02, 0.012, THIGH - 0.06, 0.02, suit, { shade: 0.7 });        // боковой шов
      l.box(side * -0.04, -0.05, -0.118, 0.07, 0.04, 0.012, suit, { shade: 0.78, rotZ: side * 0.3 });   // складки под ягодицей
      this.part(l, grp);
      const s = new GeoBuilder();
      s.box(0, -0.06, 0.01, 0.2, 0.11, 0.225, suit, { shade: 0.84 });              // колено
      s.box(0, -0.08, 0.122, 0.13, 0.08, 0.012, suit, { shade: 1.12 });            // потёртость на колене
      s.box(0, -0.13, 0.115, 0.16, 0.015, 0.012, suit, { shade: 0.72 });           // складка под коленом
      s.box(0, -0.2, 0, 0.185, 0.15, 0.2, suit, { shade: 0.82, taper: 1.06 });     // голень
      if (look.kneepads) {
        s.box(0, -0.09, 0.09, 0.2, 0.17, 0.08, LEATHER, { taper: 0.85 });
        s.box(0, -0.03, 0.135, 0.1, 0.06, 0.02, BRASS);
        s.box(0, -0.07, -0.105, 0.21, 0.035, 0.02, LEATHER_D);                     // ремешок сзади
      }
      s.box(0, -SHIN, 0, 0.225, 0.2, 0.25, DARK, { taper: 0.96 });                 // голенище
      s.box(0, -0.235, 0, 0.245, 0.05, 0.275, LEATHER_D);                          // отворот
      for (let i = 0; i < 3; i++) s.box(0, -0.37 + i * 0.045, 0.127, 0.1, 0.014, 0.012, 0x8a7a5a); // шнуровка
      s.box(side * 0.118, -0.33, 0.0, 0.02, 0.05, 0.07, BRASS);                    // пряжка
      this.part(s, shin);
      const ft = new GeoBuilder();
      ft.box(0, -0.085, -0.01, 0.23, 0.1, 0.26, DARK, { shade: 1.05 });            // пятка и подъём
      ft.box(0, -0.085, 0.16, 0.225, 0.085, 0.15, DARK, { shade: 1.15, taperZ: 0.8, taper: 0.9 }); // носок
      ft.box(0, -0.085, 0.215, 0.2, 0.06, 0.05, STEEL, { shade: 0.75 });           // стальной подносок
      ft.box(0, -0.11, 0.045, 0.25, 0.03, 0.42, SOLE);                             // подошва
      ft.box(0, -0.125, -0.09, 0.24, 0.02, 0.13, SOLE, { shade: 1.4 });            // каблук
      for (let i = 0; i < 4; i++) ft.box(0, -0.128, 0.1 + i * 0.045, 0.24, 0.012, 0.018, SOLE, { shade: 1.6 }); // протектор
      ft.box(0, -0.096, 0.045, 0.255, 0.012, 0.425, LEATHER_D);                    // рант (прошитый край)
      this.part(ft, foot);
      foot.position.set(0, -SHIN, 0); shin.add(foot);
      shin.position.set(0, -THIGH, 0); grp.add(shin);
      grp.position.set(side * 0.14, 0, 0);
      this.hips.add(grp);
    };
    leg(-1, this.legL, this.shinL, this.footL); leg(1, this.legR, this.shinR, this.footR);

    // ── инструменты в правой кисти ──
    const axe = new GeoBuilder();
    axe.box(0, -0.25, 0, 0.055, 0.92, 0.065, WOOD);
    axe.box(0, -0.25, 0, 0.065, 0.2, 0.075, LEATHER_D);                           // обмотка рукояти
    axe.box(0, -0.27, 0, 0.075, 0.03, 0.085, BRASS);
    axe.box(0, 0.4, 0.0, 0.07, 0.24, 0.1, DARK);                                  // обух
    axe.box(0, 0.4, 0.14, 0.05, 0.24, 0.24, STEEL, { taperZ: 1.0 });
    axe.box(0, 0.37, 0.29, 0.04, 0.3, 0.07, 0xdfe6ee);                            // лезвие
    const pick = new GeoBuilder();
    pick.box(0, -0.25, 0, 0.055, 0.98, 0.065, WOOD);
    pick.box(0, -0.25, 0, 0.065, 0.2, 0.075, LEATHER_D);
    pick.box(0, 0.6, 0, 0.09, 0.13, 0.16, DARK);                                  // проушина
    pick.box(0, 0.62, 0.22, 0.065, 0.09, 0.34, STEEL, { taperZ: 0.9 });
    pick.box(0, 0.62, -0.22, 0.065, 0.09, 0.34, STEEL);
    pick.box(0, 0.57, 0.44, 0.05, 0.08, 0.16, 0xdfe6ee, { rotX: 0.55 });          // острия
    pick.box(0, 0.57, -0.44, 0.05, 0.08, 0.16, 0xdfe6ee, { rotX: -0.55 });
    const wrench = new GeoBuilder();
    wrench.box(0, -0.2, 0, 0.06, 0.62, 0.035, STEEL);
    wrench.box(0, -0.2, 0, 0.07, 0.2, 0.05, 0x8a2a1c);                            // прорезиненная рукоять
    wrench.box(0, 0.4, 0, 0.17, 0.08, 0.04, STEEL); wrench.box(-0.06, 0.46, 0, 0.05, 0.12, 0.04, STEEL); wrench.box(0.06, 0.46, 0, 0.05, 0.1, 0.04, STEEL);
    // огнестрел: ствол вдоль +z (в прицельной позе — вперёд по предплечью)
    const gun = new GeoBuilder();
    gun.box(0, -0.06, -0.02, 0.07, 0.16, 0.08, 0x5a3a20);                         // рукоять
    gun.box(0, 0.06, 0.08, 0.09, 0.1, 0.42, DARK);                                 // ствольная коробка
    gun.cyl(0, 0.1, 0.5, 0.035, 0.62, STEEL, 6, 'z');                              // ствол
    gun.box(0, 0.02, -0.3, 0.08, 0.13, 0.34, 0x7a4a26, { taper: 0.9 });            // приклад
    gun.box(0, 0.16, 0.2, 0.03, 0.04, 0.06, BRASS);                                // мушка
    gun.cyl(0, 0.05, 0.36, 0.05, 0.18, BRASS, 6, 'z');
    this.tools = { axe: this.part(axe, this.toolSlot), pick: this.part(pick, this.toolSlot), wrench: this.part(wrench, this.toolSlot), gun: this.part(gun, this.toolSlot) };
    this.toolSlot.position.set(0, -0.15, 0.07);
    this.toolSlot.rotation.x = Math.PI / 2;
    this.handR.add(this.toolSlot);
    this.setTool(keepHeld ? 'item:' + keepHeld : this.toolKind);
    this.first = true;
  }

  private toolKind: string | null = null;
  /** Предмет в руке (не инструмент): модель предмета с его цветами. */
  private held: THREE.Mesh | null = null; private heldId: string | null = null;
  /** kind — вид инструмента ('axe', 'pick', 'wrench', 'gun') или 'item:<id>' — любой предмет в руке. */
  setTool(kind: string | null) {
    const item = kind?.startsWith('item:') ? kind.slice(5) : null;
    this.toolKind = item ? null : kind;
    for (const k in this.tools) this.tools[k].visible = k === this.toolKind;
    if (item !== this.heldId) {
      this.heldId = item;
      if (this.held) { this.held.parent?.remove(this.held); this.held.geometry.dispose(); this.held = null; }
      if (item && ITEMS[item]) {
        this.held = new THREE.Mesh(heldGeo(item), this.mat); this.held.castShadow = true;
        // в ладони: чуть вперёд и вниз, повёрнут, как держат вещь
        this.held.position.set(0, -0.16, 0.07); this.held.rotation.set(0.25, 0.4, 0); this.held.scale.setScalar(1.25);
        this.handR.add(this.held);
      }
    }
  }
  /** Держит ли предмет (не инструмент) — рука чуть согнута, чтобы его было видно. */
  get holding() { return !!this.held; }
  /** Удар инструментом. */
  hit() { this.swing = 1; this.swingKind = this.toolKind; this.hitDone = false; this.fid = null; }
  /** Отдача выстрела. */
  shoot() { this.recoilT = 1; this.vel.chX -= 2.5; this.vel.headX += 3; }
  /** Поднести руку ко рту (еда). */
  eat() { this.eatT = 1; this.fid = null; }
  /** Короткий жест рукой вперёд (поставить постройку, нажать). */
  act() { this.actT = 1; this.fid = null; }
  /** Вздрогнуть от удара. */
  hurt() { this.hurtT = 1; this.hurtSide = Math.random() < 0.5 ? -1 : 1; this.vel.chX -= 5; this.vel.headX += 6; this.vel.chZ += this.hurtSide * 3; this.fid = null; }

  /** Мировые координаты ступни (side −1/+1), кончика инструмента, сопла ранца. */
  footPos(side: number, out: THREE.Vector3) { return (side < 0 ? this.footL : this.footR).localToWorld(out.set(0, -0.1, 0.05)); }
  toolTip(out: THREE.Vector3, along = 0.55) { return this.toolSlot.localToWorld(out.set(0, along, this.toolKind === 'axe' ? 0.2 : 0)); }
  jetPos(side: number, out: THREE.Vector3) { return this.pack.localToWorld(out.set(side * 0.16, -0.14 + CY, -0.36)); }
  headPos(out: THREE.Vector3) { return this.head.localToWorld(out.set(0, 0.2, 0)); }
  /** Идёт ли сейчас размах инструмента (для шлейфа). 0 — нет, иначе 0..1 сила. */
  get swinging() { const u = 1 - this.swing; return this.swing > 0 && u > 0.2 && u < 0.56 ? 1 - Math.abs(u - 0.38) / 0.18 : 0; }

  /** speed — горизонтальная скорость (м/с), air — в воздухе, swim — в воде, vy — вертикальная скорость. */
  /** Вид от первого лица: голова (с шапкой и очками) прячется, чтобы камера не смотрела изнутри неё. */
  setFirstPerson(on: boolean) { if (this.head.visible === on) this.head.visible = !on; }
  /** Точка глаз в мире: середина головы, чуть впереди лица. */
  eye(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.head.localToWorld(out.set(0, 0.13, 0.16));
  }
  update(dt: number, speed: number, air: boolean, swim: boolean, vy = 0) {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const T = this.tgt, t = this.time;
    for (const k of POSE_KEYS) T[k] = 0;

    // оценки поворота и разгона (для наклонов корпуса)
    const yaw = this.root.rotation.y;
    if (this.first) { this.lastYaw = yaw; this.lastSpeed = speed; }
    const tr = clamp(wrapPi(yaw - this.lastYaw) / Math.max(dt, 1e-3), -8, 8); this.lastYaw = yaw;
    this.turn += (tr - this.turn) * Math.min(1, dt * 8);
    const ac = clamp((speed - this.lastSpeed) / Math.max(dt, 1e-3), -40, 40); this.lastSpeed = speed;
    this.accel += (ac - this.accel) * Math.min(1, dt * 6);

    const ground = !air && !swim && !this.sit;
    const moving = speed > 0.3 && ground;
    const amp = air || this.sit ? 0 : clamp01(speed / 4.2);
    const run = clamp01((speed - 5.6) / 2.2);
    const prev = this.phase;
    if (speed > 0.3) this.phase += dt * (3.4 + speed * 0.92);
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph);
    const idle = 1 - amp;

    // события шага: левая ставится на землю при фазе π/2, правая — при 3π/2
    if (moving && this.onStep) {
      const a = Math.floor((prev - Math.PI / 2 - 0.35) / Math.PI), b = Math.floor((ph - Math.PI / 2 - 0.35) / Math.PI);
      if (b > a) { this.stepSide = b % 2 === 0 ? -1 : 1; this.onStep(this.stepSide, 0.45 + 0.55 * run); this.packV -= 0.35 + 0.5 * run; }
    }

    // ── стойка: дыхание, перенос веса на одну ногу, взгляд ──
    const breath = Math.sin(t * 1.7), sway = Math.sin(t * 0.42), sw2 = Math.sin(t * 0.42 + 0.9);
    T.chX = breath * 0.022 * idle; T.spX = -breath * 0.008 * idle;
    T.clL = T.clR = (breath * 0.5 + 0.5) * 0.012;
    T.y = breath * 0.004 * idle;
    T.x = sway * 0.035 * idle;                                     // вес уходит на одну ногу
    T.roll = sway * 0.045 * idle; T.spZ = -sway * 0.04 * idle; T.chZ = -sway * 0.025 * idle;
    T.hipsY = sw2 * 0.05 * idle;
    T.thL = -0.03 + Math.max(0, sway) * -0.1 * idle; T.knL = 0.06 + Math.max(0, sway) * 0.22 * idle;   // разгруженная нога чуть согнута
    T.thR = -0.03 + Math.max(0, -sway) * -0.1 * idle; T.knR = 0.06 + Math.max(0, -sway) * 0.22 * idle;
    T.spreadL = -0.035; T.spreadR = 0.035;
    T.shLZ = -0.1 - breath * 0.012; T.shRZ = 0.1 + breath * 0.012;
    T.shLY = 0.12; T.shRY = -0.12;
    T.elL = -0.2; T.elR = -0.2; T.grL = 0.45; T.grR = this.toolKind ? 1 : 0.45;
    T.shLX = 0.03 + Math.sin(t * 0.8) * 0.025 * idle; T.shRX = 0.03 - Math.sin(t * 0.8 + 1) * 0.025 * idle;
    T.wrL = 0.1; T.wrR = this.toolKind ? -0.15 : 0.1;
    this.gazeT -= dt;
    if (this.gazeT <= 0) { this.gazeT = 1.4 + Math.random() * 3; this.gazeY = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.1; this.gazeX = (Math.random() - 0.5) * 0.2; }
    T.headY = this.gazeY * idle * (1 - this.lookW); T.headX = this.gazeX * idle * (1 - this.lookW); T.headZ = sway * 0.03 * idle;

    // ── шаг и бег ──
    if (amp > 0) {
      const A = (0.5 + 0.42 * run) * amp;
      T.thL = -s * A - (0.05 + 0.12 * run) * amp; T.thR = s * A - (0.05 + 0.12 * run) * amp;
      // колено: подъём в переносе + хлёст голени назад на беге
      const lift = 0.95 + 0.85 * run, kick = 0.5 * run;
      T.knL = (0.12 + lift * Math.max(0, c) ** 1.3 + kick * Math.max(0, -s) * Math.max(0, c + 0.4)) * amp;
      T.knR = (0.12 + lift * Math.max(0, -c) ** 1.3 + kick * Math.max(0, s) * Math.max(0, -c + 0.4)) * amp;
      T.spreadL = -0.03; T.spreadR = 0.03;
      const B = (0.42 + 0.55 * run) * amp;
      T.shLX = s * B + 0.05; T.shRX = -s * B + 0.05;
      T.elL = -(0.25 + 1.2 * run + 0.35 * Math.max(0, -s)) * amp - 0.1; T.elR = -(0.25 + 1.2 * run + 0.35 * Math.max(0, s)) * amp - 0.1;
      T.shLZ = -0.1 - 0.06 * run; T.shRZ = 0.1 + 0.06 * run;
      T.shLY = 0.12 + 0.2 * run; T.shRY = -0.12 - 0.2 * run;
      T.wrL = 0.1 + s * 0.2 * amp; T.wrR = (this.toolKind ? -0.15 : 0.1) - s * 0.2 * amp;
      T.grL = mix(0.45, 0.85, run);
      T.y = (-0.03 - 0.03 * run + (0.038 + 0.04 * run) * Math.cos(ph * 2 + 0.3)) * amp;
      T.x = -s * 0.022 * amp;                                       // таз над опорной ногой
      T.lean = (0.06 + 0.2 * run) * amp;
      T.hipsY = s * (0.14 + 0.06 * run) * amp; T.spY = -s * 0.12 * amp; T.chY = -s * (0.2 + 0.1 * run) * amp;
      T.roll = c * 0.045 * amp; T.spZ = -c * 0.03 * amp; T.chZ = -c * 0.035 * amp;
      T.spX = 0.04 * run * amp; T.chX = (0.03 + 0.06 * run) * amp + Math.cos(ph * 2) * 0.012 * amp;
      T.headX = -(0.05 + 0.2 * run) * amp + Math.cos(ph * 2 + 0.8) * 0.02 * amp;
      T.headY = s * 0.16 * amp * (1 - this.lookW);                  // голова стабилизируется против скрутки корпуса
      T.headZ = c * 0.02 * amp;
      T.mouth = 0.25 * run;
      T.brow = -0.3 * run;
    }
    // несёт предмет (не инструмент): правая рука согнута перед собой, ладонь вверх — вещь видно
    if (this.held && this.swing <= 0 && !this.sit) {
      const sw = amp > 0 ? Math.sin(ph) * 0.08 * amp : 0;
      T.shRX = -0.42 + sw; T.shRZ = 0.16; T.shRY = -0.25; T.elR = -1.3 + sw * 0.5; T.wrR = 0.35; T.grR = 0.85;
      T.chY += 0.04;
    }
    // наклон в поворот и от разгона/торможения
    if (ground) {
      const bank = clamp(this.turn * 0.035 * amp, -0.22, 0.22);
      T.roll += -bank; T.chZ += -bank * 0.6; T.headZ += bank * 0.5; T.headY += clamp(this.turn * 0.05, -0.3, 0.3) * amp;
      const push = clamp(this.accel * 0.012, -0.2, 0.2);
      T.lean += push; T.chX += push * 0.5; T.headX -= push * 0.6;
      if (push < -0.03) { T.thL -= push * 0.6; T.thR -= push * 0.6; }   // торможение: упор ногами
    }

    // ── прыжок и падение ──
    if (air && !swim) {
      this.airT += dt;
      const up = clamp01(vy / 6 + 0.5); // 1 — взлёт, 0 — падение
      const fl = (1 - up) * Math.min(1, this.airT * 1.5), w = Math.sin(t * 9) * fl;
      T.thL = mix(-0.2, -1.15, up); T.knL = mix(0.5, 1.6, up);
      T.thR = mix(0.25, 0.3, up); T.knR = mix(0.6, 0.55, up);
      T.spreadL = -0.06 - 0.1 * fl; T.spreadR = 0.06 + 0.1 * fl;
      T.anL = mix(0.35, 0.5, up); T.anR = mix(0.4, 0.75, up);
      T.shLX = mix(-0.7 + w * 0.25, -1.0, up); T.shRX = mix(-0.5 - w * 0.25, 0.55, up);
      T.shLZ = mix(-1.3, -0.4, up); T.shRZ = mix(1.3, 0.35, up);
      T.elL = mix(-0.45 - w * 0.2, -0.7, up); T.elR = mix(-0.45 + w * 0.2, -1.15, up);
      T.grL = 0.1; T.grR = this.toolKind ? 1 : 0.1; T.clL = T.clR = 0.03;
      T.lean = mix(0.18, -0.08, up); T.spX = mix(0.08, -0.1, up); T.chX = mix(0.08, -0.12, up);
      T.headX = mix(0.16, -0.22, up); T.headY = 0;
      T.roll = w * 0.04; T.hipsY = 0; T.x = 0;
      T.squash = mix(-0.02, 0.07, up);
      T.mouth = mix(0.5, 0.15, up); T.brow = mix(0.9, 0.3, up);
      this.fallV = Math.min(this.fallV, vy);
    } else this.airT = 0;
    if (this.wasAir && !air && !swim) {
      this.landK = clamp01(0.35 + -this.fallV / 16); this.landT = 1; this.fallV = 0;
      this.packV -= 1.2 * this.landK; this.vel.headX += 5 * this.landK;
      if (this.onStep) { this.onStep(0, 0.6 + this.landK); }
    }
    if (!air) this.fallV = 0;
    this.wasAir = air;
    if (this.landT > 0) {
      this.landT = Math.max(0, this.landT - dt * (3.6 - 1.4 * this.landK));
      const u = 1 - this.landT;
      const k = (u < 0.22 ? ease(u / 0.22) : 1 - ease((u - 0.22) / 0.78)) * this.landK; // быстро присел → плавно встал
      const q = k * 0.85;
      T.thL -= q; T.thR -= q * 0.85; T.knL += q * 1.9; T.knR += q * 1.75;
      T.y -= (THIGH + SHIN) * (1 - Math.cos(q)) * 1.1 + 0.02 * k;
      T.lean += 0.28 * k; T.spX += 0.15 * k; T.headX -= 0.2 * k;
      T.shLZ -= 0.45 * k; T.shRZ += 0.45 * k; T.shLX += 0.25 * k; T.shRX += 0.25 * k; T.elL -= 0.4 * k; T.elR -= 0.4 * k;
      T.spreadL -= 0.08 * k; T.spreadR += 0.08 * k;
      T.squash -= 0.1 * (u < 0.22 ? ease(u / 0.22) : 1 - ease((u - 0.22) / 0.3)) * this.landK;
      T.mouth += 0.4 * k; T.brow -= 0.5 * k;
    }

    // ── полёт на ранце ──
    if (this.fly && air && !swim) {
      const fw = clamp01(speed / 6), wob = Math.sin(t * 5.3);
      T.lean = 0.12 + 0.5 * fw; T.spX = -0.08; T.chX = -0.1 - 0.12 * fw; T.headX = -0.1 - 0.3 * fw;
      T.thL = 0.2 + 0.25 * fw + wob * 0.05; T.thR = 0.05 + 0.25 * fw - wob * 0.05; T.knL = 0.45; T.knR = 0.7;
      T.anL = 0.55; T.anR = 0.55; T.spreadL = -0.08; T.spreadR = 0.08;
      T.shLX = 0.25 + 0.3 * fw; T.shRX = 0.25 + 0.3 * fw; T.shLZ = -0.5 + wob * 0.05; T.shRZ = 0.5 + wob * 0.05;
      T.elL = -0.35; T.elR = -0.35; T.grL = 0.8; T.roll = wob * 0.03;
      T.squash = 0; T.mouth = 0.1; T.brow = -0.3;
    }

    // ── плавание ──
    if (swim) {
      const w = t * (2.2 + speed * 0.5), ws = Math.sin(w), wc = Math.cos(w);
      const mv = clamp01(speed / 2.5);
      T.y = -0.82 + Math.sin(t * 2.1) * 0.03 + ws * 0.03 * mv; T.x = 0; T.lean = mix(0.25, 1.05, mv);
      T.spX = -0.06; T.chX = -0.1; T.headX = mix(-0.15, -0.8, mv); T.headY = 0; T.roll = ws * 0.05 * mv; T.hipsY = 0;
      T.spY = 0; T.chY = 0; T.spZ = 0; T.chZ = wc * 0.06 * mv;
      // гребок брассом: руки вперёд → в стороны → к груди
      const pull = ws * 0.5 + 0.5;
      T.shLX = mix(-0.6, mix(-2.7, -1.5, pull), mv); T.shRX = T.shLX;
      T.shLZ = -mix(0.5 + 0.2 * ws, 0.15 + 1.0 * pull, mv); T.shRZ = -T.shLZ;
      T.shLY = 0; T.shRY = 0;
      T.elL = -mix(0.7, 0.15 + 0.9 * Math.max(0, wc), mv); T.elR = T.elL;
      T.wrL = T.wrR = -0.3 * pull; T.grL = 0; T.grR = this.toolKind ? 1 : 0;
      const kick = Math.sin(w * 2);
      T.thL = mix(0.1 * ws, 0.2 + kick * 0.35, mv); T.thR = mix(-0.1 * ws, 0.2 - kick * 0.35, mv);
      T.knL = mix(0.5 + 0.2 * ws, 0.25 + Math.max(0, kick) * 0.5, mv); T.knR = mix(0.5 - 0.2 * ws, 0.25 + Math.max(0, -kick) * 0.5, mv);
      T.spreadL = -0.12; T.spreadR = 0.12; T.anL = 0.7; T.anR = 0.7;
      T.mouth = 0.2 + 0.3 * Math.max(0, -ws) * mv; T.brow = 0;
    }

    // ── случайные движения в стойке ──
    const calm = ground && amp < 0.05 && this.swing <= 0 && this.eatT <= 0 && this.actT <= 0 && this.hurtT <= 0 && this.landT <= 0 && this.toolKind !== 'gun';
    if (!calm) { this.fid = null; this.fidT = Math.max(this.fidT, 4); }
    else if (!this.fid) {
      this.fidT -= dt;
      if (this.fidT <= 0) { const o: Fidget[] = ['wipe', 'stretch', 'hand', 'tap']; this.fid = o[Math.floor(Math.random() * o.length)]; this.fidU = 0; this.fidT = 7 + Math.random() * 9; }
    }
    if (this.fid) {
      const D = this.fid === 'stretch' ? 2.6 : this.fid === 'tap' ? 1.8 : 2.3;
      this.fidU += dt / D;
      const u = this.fidU, k = ease(u / 0.22) * (1 - ease((u - 0.76) / 0.24));
      if (u >= 1) this.fid = null;
      else if (this.fid === 'wipe') {        // вытереть лоб тыльной стороной левой руки
        const rub = Math.sin(u * 22) * 0.12 * k;
        T.shLX = mix(T.shLX, -2.05, k); T.shLZ = mix(T.shLZ, 0.55 + rub, k); T.shLY = mix(T.shLY, 0.5, k); T.elL = mix(T.elL, -2.0, k); T.wrL = mix(T.wrL, 0.5, k); T.grL = mix(T.grL, 0.2, k);
        T.headX += 0.16 * k; T.headZ += -0.1 * k; T.headY = mix(T.headY, 0.1, k); T.brow = -0.4 * k; T.mouth = 0.25 * k;
      } else if (this.fid === 'stretch') {   // расправить плечи и прогнуться
        const hold = Math.sin(clamp01((u - 0.2) / 0.6) * Math.PI);
        T.shLX = mix(T.shLX, -0.4, k); T.shRX = mix(T.shRX, -0.4, k); T.shLZ = mix(T.shLZ, -1.05 - hold * 0.25, k); T.shRZ = mix(T.shRZ, 1.05 + hold * 0.25, k);
        T.elL = mix(T.elL, -1.7 + hold * 0.5, k); T.elR = mix(T.elR, -1.7 + hold * 0.5, k); T.clL = T.clR = 0.045 * k;
        T.spX += -0.2 * k; T.chX += -0.22 * k; T.headX += -0.3 * k; T.y += 0.015 * k; T.mouth = 0.7 * hold * k; T.brow = 0.6 * k;
        T.headY = mix(T.headY, 0, k);
      } else if (this.fid === 'hand') {      // посмотреть на ладонь/часы
        T.shLX = mix(T.shLX, -1.0, k); T.shLZ = mix(T.shLZ, 0.4, k); T.shLY = mix(T.shLY, 0.9, k); T.elL = mix(T.elL, -1.55, k); T.wrL = mix(T.wrL, -0.4 + Math.sin(u * 9) * 0.25, k); T.grL = mix(T.grL, 0.1, k);
        T.headX += 0.42 * k; T.headY = mix(T.headY, 0.3, k); T.chX += 0.06 * k; T.brow = 0.3 * k;
      } else {                               // постучать носком, поправить пояс
        const tap = Math.max(0, Math.sin(u * 30)) * k;
        T.thR = mix(T.thR, -0.32, k); T.knR = mix(T.knR, 0.3, k); T.anR = -0.3 * tap + 0.2 * k; T.x += -0.03 * k; T.roll += -0.03 * k;
        T.shRX = mix(T.shRX, -0.25, k); T.shRZ = mix(T.shRZ, 0.5, k); T.elR = mix(T.elR, -1.25, k); T.shRY = mix(T.shRY, -0.8, k);
        T.shLX = mix(T.shLX, -0.25, k); T.shLZ = mix(T.shLZ, -0.5, k); T.elL = mix(T.elL, -1.25, k); T.shLY = mix(T.shLY, 0.8, k);
        T.headY = mix(T.headY, -0.5, k); T.headX += 0.05 * k;
      }
    }

    // ── удар инструментом: замах → удар → отдача → возврат ──
    if (this.swing > 0) {
      this.swing = Math.max(0, this.swing - dt * 2.7);
      const u = 1 - this.swing, kind = this.swingKind;
      let w: number, hit: number; // w — замах 0..1, hit — проводка 0..1
      if (u < 0.2) { w = ease(u / 0.2); hit = 0; } else if (u < 0.4) { w = 1; hit = ((u - 0.2) / 0.2) ** 2; } else { w = 1 - ease((u - 0.58) / 0.42); hit = w; }
      const bl2 = u < 0.58 ? 1 : w;
      if (!this.hitDone && u >= 0.5) {       // контакт: встряска по цепочке суставов
        this.hitDone = true;
        this.vel.chX -= 3.2; this.vel.spX -= 1.5; this.vel.headX += 4; this.vel.elR += 5; this.vel.wrR -= 6; this.packV -= 0.5;
        this.onImpact?.(kind);
      }
      const still = !moving && !air && !swim;
      if (kind === 'pick') {
        // кирка: двумя руками из-за головы
        T.shRX = mix(T.shRX, mix(-3.0, -0.95, hit), bl2); T.shLX = mix(T.shLX, mix(-2.9, -1.0, hit), bl2);
        T.shRZ = mix(T.shRZ, mix(-0.1, -0.3, hit), bl2); T.shLZ = mix(T.shLZ, mix(0.1, 0.42, hit), bl2);
        T.shRY = mix(T.shRY, 0, bl2); T.shLY = mix(T.shLY, 0.5, bl2);
        T.elR = mix(T.elR, mix(-1.35, -0.25, hit), bl2); T.elL = mix(T.elL, mix(-1.5, -0.55, hit), bl2);
        T.wrR = mix(T.wrR, mix(-0.6, 0.5, hit), bl2); T.grL = mix(T.grL, 1, bl2);
        T.spX += mix(-0.32, 0.42, hit) * bl2; T.chX += mix(-0.22, 0.38, hit) * bl2; T.lean += mix(-0.08, 0.16, hit) * bl2;
        T.headX += mix(0.3, -0.35, hit) * bl2; T.clL = T.clR = mix(0.05, 0, hit) * bl2; T.chY += -0.12 * bl2;
        if (still) { const q = mix(0.05, 0.42, hit) * bl2; T.thL -= q; T.thR -= q * 0.6; T.knL += q * 1.9; T.knR += q * 1.6; T.y -= 0.1 * hit * bl2 - 0.03 * (1 - hit) * w; T.spreadL -= 0.08 * bl2; T.spreadR += 0.08 * bl2; }
      } else if (kind === 'wrench') {
        // ключ: рука вперёд, проворот кистью
        const tw = Math.sin(clamp01((u - 0.2) / 0.6) * Math.PI * 3) * bl2;
        T.shRX = mix(T.shRX, -1.3, bl2); T.shRZ = mix(T.shRZ, -0.05, bl2); T.elR = mix(T.elR, -0.6 + tw * 0.25, bl2);
        T.shRY = mix(T.shRY, -0.3 + tw * 0.7, bl2); T.wrR = mix(T.wrR, tw * 0.5, bl2);
        T.shLX = mix(T.shLX, -0.9, bl2 * 0.7); T.elL = mix(T.elL, -0.9, bl2 * 0.7); T.shLZ = mix(T.shLZ, 0.3, bl2 * 0.7);
        T.chY += 0.3 * bl2; T.spX += 0.12 * bl2; T.chX += 0.1 * bl2; T.lean += 0.06 * bl2; T.headX += 0.12 * bl2;
        if (still) { T.thL -= 0.2 * bl2; T.knL += 0.35 * bl2; T.thR += 0.12 * bl2; T.knR += 0.2 * bl2; T.y -= 0.03 * bl2; }
      } else if (kind === 'axe' || kind === 'gun') {
        // топор: замах над правым плечом, рубящий удар наискось со скруткой корпуса
        T.shRX = mix(T.shRX, mix(-2.7, -0.7, hit), bl2); T.shRZ = mix(T.shRZ, mix(0.4, -0.3, hit), bl2); T.shRY = mix(T.shRY, mix(0.5, -0.2, hit), bl2);
        T.elR = mix(T.elR, mix(-1.5, -0.15, hit), bl2); T.wrR = mix(T.wrR, mix(-0.7, 0.85, hit), bl2);
        T.shLX = mix(T.shLX, mix(-2.0, -0.95, hit), bl2 * 0.9); T.shLZ = mix(T.shLZ, mix(0.75, 0.45, hit), bl2 * 0.9); T.shLY = mix(T.shLY, 0.4, bl2 * 0.9);
        T.elL = mix(T.elL, mix(-1.5, -0.6, hit), bl2 * 0.9); T.grL = mix(T.grL, 1, bl2);
        T.hipsY += mix(-0.22, 0.2, hit) * bl2; T.spY += mix(-0.3, 0.26, hit) * bl2; T.chY += mix(-0.42, 0.4, hit) * bl2;
        T.spX += mix(-0.14, 0.26, hit) * bl2; T.chX += mix(-0.14, 0.26, hit) * bl2; T.chZ += mix(-0.1, 0.12, hit) * bl2;
        T.lean += mix(-0.05, 0.13, hit) * bl2; T.headX += mix(0.12, -0.24, hit) * bl2; T.headY = mix(T.headY, mix(0.25, -0.2, hit), bl2 * 0.8);
        T.clR = mix(0.05, 0, hit) * bl2;
        if (still) { const q = mix(0.0, 0.24, hit) * bl2; T.thL -= q + 0.16 * bl2; T.knL += q * 2 + 0.1 * bl2; T.thR += 0.22 * bl2 - q * 0.2; T.knR += q * 1.2 + 0.14 * bl2; T.y -= 0.07 * hit * bl2; T.spreadL -= 0.05 * bl2; T.spreadR += 0.05 * bl2; }
      } else {
        // рукой: короткий выпад (сорвать, толкнуть, ударить)
        T.shRX = mix(T.shRX, mix(-0.5, -1.5, hit), bl2); T.shRZ = mix(T.shRZ, mix(0.5, -0.1, hit), bl2); T.elR = mix(T.elR, mix(-2.0, -0.2, hit), bl2);
        T.shRY = mix(T.shRY, -0.3, bl2); T.grR = mix(T.grR, mix(1, 0.2, hit), bl2); T.wrR = mix(T.wrR, 0.2, bl2);
        T.chY += mix(-0.4, 0.42, hit) * bl2; T.spY += mix(-0.2, 0.2, hit) * bl2; T.hipsY += mix(-0.1, 0.12, hit) * bl2;
        T.shLX = mix(T.shLX, -0.5, bl2 * 0.6); T.elL = mix(T.elL, -1.4, bl2 * 0.6);
        T.lean += 0.1 * hit * bl2; T.chX += 0.12 * hit * bl2; T.headX -= 0.1 * hit * bl2;
        if (still) { T.thL -= 0.22 * bl2; T.knL += 0.3 * bl2; T.thR += 0.15 * bl2; T.knR += 0.15 * bl2; T.y -= 0.03 * bl2; }
      }
      T.mouth = Math.max(T.mouth, mix(0.15, 0.75, hit) * bl2); T.brow = mix(T.brow, -0.9, bl2);
    }
    // ── прицельная поза с огнестрелом ──
    const aimTgt = this.toolKind === 'gun' && !swim && this.swing <= 0 ? 1 : 0;
    this.aimW += (aimTgt - this.aimW) * Math.min(1, dt * 10);
    this.recoilT = Math.max(0, this.recoilT - dt * 5);
    if (this.aimW > 0.01) {
      const k = this.aimW * (1 - run * 0.5), rc = this.recoilT, pt = clamp(this.lookPitch, -0.7, 0.7) * this.lookW;
      T.shRX = mix(T.shRX, -1.42 - rc * 0.35 - pt, k); T.shRZ = mix(T.shRZ, 0.08, k); T.shRY = mix(T.shRY, 0, k); T.elR = mix(T.elR, -0.12 + rc * -0.2, k); T.wrR = mix(T.wrR, 0, k);
      T.shLX = mix(T.shLX, -1.25 - pt, k); T.shLZ = mix(T.shLZ, 0.62, k); T.shLY = mix(T.shLY, 0.2, k); T.elL = mix(T.elL, -0.62, k); T.grL = mix(T.grL, 1, k);
      T.chY += -0.22 * k; T.headY = mix(T.headY, 0.18, k); T.headX = mix(T.headX, 0.04 - pt * 0.5, k); T.headZ = mix(T.headZ, -0.1, k);
      T.chX += (-0.08 * rc - pt * 0.25) * k; T.clR = 0.03 * k; T.brow = mix(T.brow, -0.7, k);
    }
    // ── за рулём ──
    if (this.sit) {
      const st = Math.sin(t * 1.3) * 0.08;
      T.thL = -1.5; T.thR = -1.5; T.knL = 1.45; T.knR = 1.45; T.anL = 0.1; T.anR = 0.1; T.lean = -0.05; T.y = 0; T.x = 0; T.hipsY = 0; T.chY = 0; T.spY = 0; T.roll = 0; T.spZ = 0; T.chZ = st * 0.3;
      T.shLX = -1.0 + st; T.shRX = -1.0 - st; T.elL = -0.55; T.elR = -0.55; T.shLZ = 0.25; T.shRZ = -0.25; T.shLY = 0; T.shRY = 0; T.grL = 1; T.grR = 1;
      T.spreadL = -0.1; T.spreadR = 0.1; T.squash = 0;
    }
    // ── еда ──
    if (this.eatT > 0) {
      this.eatT = Math.max(0, this.eatT - dt * 1.25);
      const u = 1 - this.eatT, k = ease(u / 0.2) * (1 - ease((u - 0.8) / 0.2));
      const chew = Math.sin(t * 16) * 0.5 + 0.5;
      T.shLX = mix(T.shLX, -1.25 - chew * 0.06, k); T.shLZ = mix(T.shLZ, 0.42, k); T.shLY = mix(T.shLY, 0.4, k); T.elL = mix(T.elL, -2.15, k); T.grL = mix(T.grL, 0.9, k); T.wrL = mix(T.wrL, 0.3, k);
      T.headX += (0.16 + chew * 0.07) * k; T.headY = mix(T.headY, 0, k);
      T.chX += 0.05 * k; T.mouth = mix(T.mouth, 0.15 + chew * 0.8, k); T.brow = mix(T.brow, 0.3, k);
    }
    // ── жест рукой ──
    if (this.actT > 0) {
      this.actT = Math.max(0, this.actT - dt * 3);
      const k = Math.sin(clamp01(1 - this.actT) * Math.PI);
      T.shLX = mix(T.shLX, -1.5, k); T.shLZ = mix(T.shLZ, 0.1, k); T.shLY = mix(T.shLY, 0, k); T.elL = mix(T.elL, -0.25, k); T.grL = mix(T.grL, 0, k); T.wrL = mix(T.wrL, -0.3, k);
      T.chY += -0.25 * k; T.spX += 0.06 * k; T.chX += 0.08 * k; T.headY = mix(T.headY, 0, k);
    }
    // ── вздрагивание от удара ──
    if (this.hurtT > 0) {
      this.hurtT = Math.max(0, this.hurtT - dt * 2.6);
      const k = ease(this.hurtT);
      T.spX += -0.2 * k; T.chX += -0.18 * k; T.chZ += this.hurtSide * 0.18 * k; T.headX += 0.25 * k; T.headZ += -this.hurtSide * 0.2 * k;
      T.shLZ -= 0.5 * k; T.shRZ += 0.5 * k; T.elL -= 0.6 * k; T.elR -= 0.6 * k; T.clL = T.clR = 0.05 * k;
      T.thL -= 0.15 * k; T.knL += 0.3 * k; T.y -= 0.03 * k;
      T.mouth = Math.max(T.mouth, 0.9 * k); T.brow = mix(T.brow, -1, k);
    }
    // ── действие сцены (меню) ──
    if (this.custom) this.custom(T, t, dt);
    // ── взгляд на цель (голова ведёт, грудь помогает) ──
    if (this.lookW > 0.01 && !swim) {
      const w = this.lookW * (this.swing > 0 ? 0.3 : 1), ly = clamp(this.lookYaw, -1.25, 1.25), lp = clamp(this.lookPitch, -0.45, 0.6);
      T.headY += ly * 0.62 * w; T.chY += ly * 0.2 * w; T.spY += ly * 0.1 * w;
      T.headX += -lp * 0.6 * w; T.chX += -lp * 0.12 * w;
    }

    // ── постановка ног на склоне (в стойке) и ступни по земле ──
    if (ground) {
      const ikW = clamp01(1 - speed / 1.5) * (this.landT > 0 ? 1 - this.landK * 0.5 : 1);
      const gl = clamp(this.gndL, -0.4, 0.4), gr = clamp(this.gndR, -0.4, 0.4), low = Math.min(gl, gr, 0);
      T.y += low * ikW;
      const L = THIGH + SHIN;
      for (const [sh, th, kn] of [[gl - low, 'thL', 'knL'], [gr - low, 'thR', 'knR']] as [number, 'thL' | 'thR', 'knL' | 'knR'][]) {
        const d = sh * ikW; if (d <= 1e-3) continue;
        const bend = 2 * Math.acos(clamp((L * Math.cos(T[kn] * 0.5) - d) / L, 0.3, 1)) - T[kn];
        T[th] -= bend * 0.5; T[kn] += bend;
      }
      // ступня: в опоре плоско на земле, в переносе — носок вниз → на пятку
      const flatL = -(T.thL + T.knL) * 0.92, flatR = -(T.thR + T.knR) * 0.92;
      if (amp > 0.05) {
        const stL = ease(-c * 1.6 + 0.5), stR = ease(c * 1.6 + 0.5);            // 1 — нога в опоре
        const swL = mix(0.55, -0.28, s * 0.5 + 0.5), swR = mix(0.55, -0.28, -s * 0.5 + 0.5);
        const offL = 0.5 * Math.max(0, -s) ** 2 * stL, offR = 0.5 * Math.max(0, s) ** 2 * stR; // отрыв пятки перед толчком
        T.anL = mix(flatL, mix(swL + flatL * 0.3, flatL + offL, stL), amp) + T.anL;
        T.anR = mix(flatR, mix(swR + flatR * 0.3, flatR + offR, stR), amp) + T.anR;
      } else { T.anL += flatL; T.anR += flatR; }
    }

    // ── догоняние цели: ноги — экспонента, руки и корпус — пружина с доводкой ──
    const P = this.pose, V = this.vel;
    if (this.first) { for (const k of POSE_KEYS) { P[k] = T[k]; V[k] = 0; } }
    else {
      const fast = this.swing > 0 || this.hurtT > 0;
      const kLeg = 1 - Math.exp(-dt * (fast ? 26 : air ? 13 : 18));
      const n = dt > 0.02 ? 2 : 1, h = dt / n;
      const w1 = fast ? 30 : air ? 13 : 17, z1 = fast ? 0.8 : 0.62, w2 = 10, z2 = 0.8;
      for (const k of POSE_KEYS) {
        const kd = KIND[k];
        if (kd === 0) { P[k] += (T[k] - P[k]) * kLeg; continue; }
        const w = kd === 1 ? w1 : w2, z = kd === 1 ? z1 : z2;
        for (let i = 0; i < n; i++) { V[k] += (w * w * (T[k] - P[k]) - 2 * z * w * V[k]) * h; P[k] += V[k] * h; }
      }
    }
    this.first = false;

    this.body.scale.set(1 - P.squash * 0.5, 1 + P.squash, 1 - P.squash * 0.5);
    this.hips.position.set(P.x, HIP_Y + P.y, 0);
    this.hips.rotation.set(P.lean, P.hipsY, P.roll);
    this.spine.rotation.set(P.spX, P.spY, P.spZ);
    this.chest.rotation.set(P.chX, P.chY, P.chZ);
    this.head.rotation.set(P.headX, P.headY, P.headZ);
    this.armL.position.y = this.shoulderY + P.clL; this.armR.position.y = this.shoulderY + P.clR;
    this.armL.rotation.set(P.shLX, P.shLY, P.shLZ); this.armR.rotation.set(P.shRX, P.shRY, P.shRZ);
    this.foreL.rotation.x = P.elL; this.foreR.rotation.x = P.elR;
    this.handL.rotation.x = P.wrL; this.handR.rotation.x = P.wrR;
    this.fingL.rotation.x = -P.grL * 1.5; this.fingR.rotation.x = -P.grR * 1.5;
    // ноги компенсируют наклон и разворот таза — ступни не «плывут»
    this.legL.rotation.set(P.thL - P.lean * 0.85, -P.hipsY * 0.8, P.spreadL - P.roll);
    this.legR.rotation.set(P.thR - P.lean * 0.85, -P.hipsY * 0.8, P.spreadR - P.roll);
    this.shinL.rotation.x = P.knL; this.shinR.rotation.x = P.knR;
    this.footL.rotation.x = P.anL; this.footR.rotation.x = P.anR;

    // ── вторичная физика: шарф, плащ, хвост — маятники; ноша подпрыгивает ──
    const back = clamp(speed * 0.085, 0, 0.95) + clamp(-vy * 0.05, -0.5, 0.9) + (swim ? 0.5 : 0);
    const flut = Math.sin(t * 7.3) * 0.05 * clamp01(speed / 6) + Math.sin(t * 1.3) * 0.02;
    const side = clamp(this.turn * 0.09, -0.6, 0.6);
    const hsub = Math.min(dt, 0.033);
    for (const tl of this.tails) {
      const wq = 8.5 / Math.sqrt(tl.k), zq = 0.32;
      tl.v += (wq * wq * (back * tl.k + flut - tl.a) - 2 * zq * wq * tl.v) * hsub; tl.a += tl.v * hsub;
      tl.vz += (wq * wq * (side - tl.z) - 2 * zq * wq * tl.vz) * hsub; tl.z += tl.vz * hsub;
      tl.a = clamp(tl.a, -0.5, 1.9);
      tl.g.rotation.x = tl.base + tl.a - P.lean * 0.7 - P.chX - P.spX;
      tl.g.rotation.z = tl.z;
    }
    this.packV += (-220 * this.packY - 16 * this.packV) * hsub; this.packY = clamp(this.packY + this.packV * hsub, -0.05, 0.03);
    this.pack.position.y = this.packY; this.pack.rotation.x = -this.packY * 1.2;

    // ── лицо: моргание, взгляд, брови, рот ──
    this.blinkT -= dt;
    if (this.blinkT <= 0) { this.blinkT = 2.2 + Math.random() * 3.5; this.blink = 1; }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 9);
    const squint = clamp01(-P.brow) * 0.3;
    if (this.lids) this.lids.scale.y = Math.max(0.04, 0.12 + squint + Math.sin(this.blink * Math.PI) * 0.9);
    if (this.pupils) {
      const ex = clamp((T.headY - P.headY) * 0.05 + this.lookYaw * this.lookW * 0.012, -0.018, 0.018);
      const ey = clamp((P.headX - T.headX) * 0.04, -0.012, 0.012);
      this.pupils.position.set(ex, 0.222 + ey, 0.2);
    }
    if (this.browL && this.browR) {
      const by = 0.29 + clamp(P.brow, -1, 1) * 0.022, bz = clamp(P.brow, -1, 1) * 0.28;
      this.browL.position.y = by; this.browR.position.y = by; this.browL.rotation.z = -bz; this.browR.rotation.z = bz;
    }
    if (this.mouth) { const o = clamp01(P.mouth); this.mouth.scale.set(1 - o * 0.3, 1 + o * 3.2, 1); }
  }

  dispose() { for (const m of this.meshes) m.geometry.dispose(); }
}

/** Модель предмета для руки: основная часть и акцент, окрашенные цветами значка предмета (вершинные цвета). */
const HELD_CACHE = new Map<string, THREE.BufferGeometry>();
function heldGeo(id: string): THREE.BufferGeometry {
  const def = ITEMS[id], key = id;
  const hit = HELD_CACHE.get(key);
  if (hit) return hit.clone();
  const g = itemGeo(itemModelKind(def?.icon.kind ?? 'box'));
  const c = def?.icon.c ?? [200, 200, 200], c2 = def?.icon.c2 ?? [Math.min(255, c[0] * 1.35 + 20), Math.min(255, c[1] * 1.35 + 20), Math.min(255, c[2] * 1.35 + 20)];
  const parts = [[g.main, c], [g.acc, c2]] as const;
  const attrs = ['position', 'normal', 'color', 'uv', 'surf', 'mtl'] as const, sizes = [3, 3, 3, 2, 4, 1];
  const out = new THREE.BufferGeometry(), col = new THREE.Color();
  attrs.forEach((name, ai) => {
    const arr: number[] = [];
    for (const [geo, cc] of parts) {
      const a = geo.getAttribute(name);
      const n = geo.getAttribute('position').count;
      if (!a) { for (let i = 0; i < n * sizes[ai]; i++) arr.push(name === 'mtl' ? 0 : 0); continue; }
      if (name === 'color') { col.setRGB(cc[0] / 255, cc[1] / 255, cc[2] / 255, THREE.SRGBColorSpace); for (let i = 0; i < n; i++) arr.push(a.getX(i) * col.r, a.getY(i) * col.g, a.getZ(i) * col.b); }
      else if (name === 'mtl') { const mm = metalish(cc) ? M.Iron : M.Cloth; for (let i = 0; i < n; i++) arr.push(mm); }
      else arr.push(...(a.array as Float32Array));
    }
    out.setAttribute(name, new THREE.Float32BufferAttribute(arr, sizes[ai]));
  });
  out.computeBoundingSphere();
  HELD_CACHE.set(key, markShared(out));
  return out.clone();
}
/** Металлический ли цвет предмета (серо-голубой, латунь, медь) — для блеска в руке. */
function metalish(c: readonly number[]) { const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return (mx - mn < 30 && mx > 110 && c[2] >= c[0] - 8) || (c[0] > 180 && c[1] > 110 && c[2] < 90 && c[0] - c[2] > 100); }
