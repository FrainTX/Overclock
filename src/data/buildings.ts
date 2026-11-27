// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Постройки: параметры, стоимость (деньги / материалы) и low-poly модели.
// Локальная система модели: центр площадки в (0,0), низ y=0, «перед» (выход) — +z.
import type * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import * as M2 from './models2';
import { REDO } from './redo';
import { railing } from './redo/kit';
import type { Stack } from './recipes';
import type { PlantSpec } from './plant';

export type BKind = 'module' | 'belt' | 'splitter' | 'crate' | 'machine' | 'drill' | 'boiler' | 'pipe' | 'sell' | 'lab' | 'lamp' | 'floor' | 'stairs' | 'lift' | 'hut' | 'sorter' | 'level' | 'gen' | 'wind' | 'battery' | 'pole' | 'logic' | 'link' | 'fpipe' | 'tank' | 'pump' | 'scrubber' | 'wall' | 'turret' | 'rail' | 'station' | 'vehicle' | 'depot' | 'droneport' | 'pneumo' | 'rod' | 'teleport' | 'mega' | 'mcc';
export type BCat = 'plants' | 'logistics' | 'production' | 'mining' | 'power' | 'trade' | 'struct' | 'logic' | 'fluids' | 'defense' | 'transport';
export const CATS: [BCat, string][] = [['logistics', 'Логистика'], ['production', 'Производство'], ['mining', 'Добыча'], ['power', 'Энергия'], ['trade', 'Торговля'], ['fluids', 'Жидкости'], ['struct', 'Конструкции'], ['logic', 'Логика'], ['defense', 'Оборона'], ['transport', 'Транспорт'], ['plants', 'Комбинаты']];

export interface Spin {
  geo: () => THREE.BufferGeometry; at: [number, number, number]; axis: 'x' | 'y' | 'z'; speed: number;
  /** качание вместо вращения: амплитуда в радианах */ rock?: number;
  /** ход туда-обратно (поршень, каретка, крюк): смещение в крайней точке и частота, рад/с */ move?: [number, number, number]; moveSpeed?: number;
  /** сдвиг фазы хода/качания */ phase?: number;
}
export interface BDef {
  id: string; name: string; desc: string; cat: BCat; kind: BKind;
  size: [w: number, d: number]; height: number;
  price: number; craft: Stack[];
  power?: 'fuel' | 'steam' | 'elec';
  kw?: number;           // кВт: потребление (elec) или выработка (gen/wind)
  reach?: number;        // столбы: дальность провода
  pump?: [fluid: string, litresPerSec: number];   // насосы и нефтевышки
  fuelFluid?: [fluid: string, litresPerSec: number]; // дизель
  tankCap?: number;      // литров в трубе/цистерне
  smog?: number;         // загрязнение в секунду при работе
  logic?: 'lever' | 'gate' | 'sensor' | 'beltsensor' | 'timer' | 'counter' | 'controller';
  steam?: number;        // пар/с: потребление машины или выработка котла
  speed?: number;        // множитель скорости (тиры)
  belt?: number;         // скорость конвейера, клеток/с
  outI?: number;         // индекс клетки переднего края, куда выходит продукция
  smoke?: [number, number, number][];
  model: () => THREE.BufferGeometry;
  glow?: () => THREE.BufferGeometry;
  spin?: Spin;
  /** Дополнительные подвижные части (ползуны, тележки, поршни, вторые колёса). */
  anims?: Spin[];
  machine?: string;      // чьи рецепты использует (для Mk II)
  hidden?: boolean;      // не строится игроком (городские здания)
  slots?: number;        // слоты модулей
  hp?: number;           // прочность (по умолчанию — по типу постройки)
  gate?: boolean;        // ворота: игрок проходит, существа — нет
  /** тонкая стена цеха: толщина (м) полосы посередине клетки, вдоль длины стены — для столкновений */
  thin?: number;
  /** кровля: перекрытие без опор до земли (держится на стенах) */
  roof?: boolean;
  /** Турель: патрон (нет — электрическая молния), дальность, урон, перезарядка, сколько целей бьёт молния. */
  turret?: { ammo?: string; range: number; dmg: number; cd: number; chain?: number; /** цвет луча (молния/лазер) */ beam?: number };
  /** Транспорт: id описания в game/transport.ts. */
  vehicle?: string;
  /** Атомный реактор (стержни + охлаждение водой) и солнечная панель. */
  nuclear?: boolean; solar?: boolean;
  /** Заводской комплекс: ядро перечисляет обязательные модули; модуль знает своё ядро. */
  plant?: string[]; moduleOf?: string;
  /** Модуль-усилитель энергоблока: кого усиливает и во сколько раз (необязателен, ставится вплотную). */
  boostFor?: string[]; boost?: number;
  /** Угольная станция: расход топлива (единиц топлива в секунду на полной мощности); мощность задаётся игроком (cfg.pct). */
  coal?: number;
  /** Пакет «Производство»: станция берёт только это топливо (термояд — ячейки); ГЭС — ток от воды вокруг; окраска рамы ленты (тиры конвейера). */
  fuelOnly?: string; hydro?: boolean; tintK?: [number, number, number];
  /** утилизатор тепла: ток от горячих соседей (heat) или газ от доменных печей (gas) */ recover?: 'heat' | 'gas';
  /** Проходимые клетки: строки по глубине (j), символ по ширине (i); '.' — можно ходить внутри. */
  walk?: string[];
  /** машины проезжают по проходимым клеткам (walk) — автозаправка */
  driveIn?: boolean;
  /** автозаправка: машины с баком на площадке заправляются топливом из своей трубопроводной сети */
  fuelStation?: boolean;
  /** Высота пола проходимых клеток по символу плана, м над полом цеха ('.' — 0). Лестницы — ступени по 0.5 м. */
  walkY?: Record<string, number>;
  /** Высота потолка цеха над полом (камера не поднимается выше), м; по умолчанию 3.85. */
  walkCeil?: number;
  /** Светильники цеха (локальные точки): когда игрок внутри, свет горит и днём — под крышей темно. */
  walkLights?: ([number, number, number] | [number, number, number, number])[];
  /** Большая станция с пультом внутри (пакет «Энергетика»). */
  ctl?: PlantSpec;
  /** Ставится вплотную к реке или озеру (нижний бьеф ГАЭС). */
  needWater?: boolean;
  /** Склад (kind 'crate'): вместимость вместо CRATE_CAP. */
  cap?: number;
  /** Машина с жидкостными портами, как химзавод: вход сзади, выход спереди сбоку. */
  fluidIO?: boolean;
}
/** Максимальная прочность постройки. */
export const maxHp = (d: BDef) => d.hp ?? (d.kind === 'belt' || d.kind === 'pipe' || d.kind === 'fpipe' || d.kind === 'link' ? 40 : d.kind === 'pole' || d.kind === 'lamp' || d.kind === 'logic' ? 60 : d.kind === 'floor' || d.kind === 'stairs' || d.kind === 'level' ? 0 : 100);
export const machineOf = (d: BDef) => d.machine ?? d.id;

const STONE = 0x8d8a86, STONE_D = 0x6f6c69, STONE_L = 0xa6a29c, BRICK = 0xa8553c, BRICK_D = 0x8a4330;
const COPPER = 0xc97b45, BRASS = 0xc9973a, BRASS_D = 0x9a7128, IRON = 0x7d858f, IRON_D = 0x555b63, IRON_L = 0x9aa2ac;
const WOOD = 0x8a5c36, WOOD_D = 0x6b4426, PLANK = 0xb88a55, DARK = 0x2c2a2e, RED = 0xb8402c, CLOTH = 0xe8e0cc;
const FIRE = 0xff8a2a;

/** Короб-лоток выхода продукции на переднем крае. */
function chute(g: GeoBuilder, x: number, z: number) {
  g.box(x, 0.22, z, 0.5, 0.06, 0.34, IRON_D);
  g.box(x - 0.24, 0.22, z, 0.04, 0.16, 0.34, IRON); g.box(x + 0.24, 0.22, z, 0.04, 0.16, 0.34, IRON);
}
function rivetsRow(g: GeoBuilder, x0: number, x1: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) g.box(n > 1 ? x0 + ((x1 - x0) * i) / (n - 1) : x0, y, z, 0.05, 0.05, 0.03, BRASS);
}
function flywheel(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.42, 0.08, IRON_D, 12, 'x');
  g.cyl(0, 0, 0, 0.32, 0.1, DARK, 12, 'x');
  g.box(0, -0.32, 0, 0.06, 0.64, 0.07, IRON);
  g.box(0, 0, -0.32, 0.06, 0.07, 0.64, IRON, { rotX: Math.PI / 2 });
  g.cyl(0, 0, 0, 0.08, 0.16, BRASS, 6, 'x');
  return g.build();
}

// ── конвейерные ленты ──
export function beltFrame(kind: 'S' | 'L' | 'R'): THREE.BufferGeometry {
  const g = new GeoBuilder();
  const side = (x: number, z: number, len: number, rotY = 0) => g.box(x, 0.06, z, 0.08, 0.2, len, IRON, { rotY });
  for (const [x, z] of [[-0.4, -0.38], [0.4, -0.38], [-0.4, 0.38], [0.4, 0.38]]) g.box(x, -0.3, z, 0.07, 0.38, 0.07, IRON_D);
  if (kind === 'S') { side(-0.46, 0, 1); side(0.46, 0, 1); }
  else {
    const s = kind === 'L' ? -1 : 1; // откуда входит лента (-x / +x)
    side(-s * 0.46, 0, 1);            // внешний борт
    g.box(0, 0.06, -0.46, 1, 0.2, 0.08, IRON);
    g.box(s * 0.46, 0.06, 0.46, 0.08, 0.2, 0.08, IRON);
  }
  g.box(0, -0.02, 0, 0.84, 0.08, 0.98, IRON_D);
  g.cyl(0, 0.12, -0.46, 0.06, 0.86, DARK, 6, 'x'); g.cyl(0, 0.12, 0.46, 0.06, 0.86, DARK, 6, 'x');
  return g.build();
}

export const BUILDINGS: Record<string, BDef> = {};
const def = (d: BDef) => { const r = REDO[d.id]; BUILDINGS[d.id] = r ? { ...d, ...r } : d; }; // переделанные модели — src/data/redo

def({
  id: 'belt', name: 'Конвейер', desc: 'Перевозит предметы. Зажмите ЛКМ и тяните, чтобы проложить линию. Сам поворачивает и сливает потоки.',
  cat: 'logistics', kind: 'belt', size: [1, 1], height: 0.3, price: 8, craft: [['wood', 2]], belt: 1.6,
  model: () => beltFrame('S'),
});
def({
  id: 'splitter', name: 'Разделитель', desc: 'Делит поток поровну: вперёд, влево и вправо — по очереди. Пустые выходы пропускает.',
  cat: 'logistics', kind: 'splitter', size: [1, 1], height: 0.7, price: 40, craft: [['wood', 4], ['iron_ingot', 1]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, -0.3, 0, 0.9, 0.42, 0.9, IRON_D, { taper: 0.95 });
    g.box(0, 0.12, 0, 0.9, 0.1, 0.9, IRON);
    g.box(0, 0.22, 0, 0.5, 0.36, 0.5, BRASS_D, { taper: 0.8 });
    for (const [x, z, r] of [[0, 0.45, 0], [0.45, 0, Math.PI / 2], [-0.45, 0, Math.PI / 2]]) g.box(x, 0.15, z, 0.3, 0.16, 0.06, DARK, { rotY: r });
    g.box(0, 0.58, 0, 0.08, 0.12, 0.08, BRASS);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.62, 0.12, 0.06, BRASS); g.box(0, 0, 0, 0.06, 0.12, 0.62, BRASS); return g.build(); }, at: [0, 0.5, 0], axis: 'y', speed: 4 },
});
def({
  id: 'sorter', name: 'Сортировщик', desc: 'Пропускает вперёд только выбранный предмет (F — выбрать фильтр), остальное отправляет влево/вправо. Нужен, чтобы отводить шлак.',
  cat: 'logistics', kind: 'sorter', size: [1, 1], height: 0.8, price: 60, craft: [['wood', 4], ['iron_ingot', 2]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, -0.3, 0, 0.9, 0.42, 0.9, IRON_D, { taper: 0.95 });
    g.box(0, 0.12, 0, 0.9, 0.1, 0.9, IRON);
    g.box(0, 0.22, 0, 0.56, 0.3, 0.56, 0x3f6a9a, { taper: 0.85 });
    g.box(0, 0.52, 0, 0.3, 0.2, 0.3, BRASS);
    g.box(0, 0.25, 0.3, 0.3, 0.16, 0.06, 0x5fcf7a); g.box(0.3, 0.25, 0, 0.06, 0.16, 0.3, 0xef5a4a); g.box(-0.3, 0.25, 0, 0.06, 0.16, 0.3, 0xef5a4a);
    g.box(0, 0.72, 0, 0.06, 0.14, 0.06, IRON_L);
    return g.build();
  },
});
def({
  id: 'crate', name: 'Деревянный ящик', desc: 'Склад на 800 предметов. Материалы из ящиков рядом (12 клеток) идут на стройку. Может выдавать содержимое на конвейер.',
  cat: 'logistics', kind: 'crate', size: [1, 1], height: 0.9, price: 45, craft: [['wood', 10]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.9, 0.86, 0.9, PLANK);
    for (const y of [0.04, 0.42, 0.78]) { g.box(0, y, 0.452, 0.92, 0.07, 0.02, WOOD); g.box(0, y, -0.452, 0.92, 0.07, 0.02, WOOD); g.box(0.452, y, 0, 0.02, 0.07, 0.92, WOOD); g.box(-0.452, y, 0, 0.02, 0.07, 0.92, WOOD); }
    g.box(0, 0.06, 0.455, 0.07, 0.76, 0.02, WOOD, { rotZ: 0.82 });
    g.box(0, 0.06, -0.455, 0.07, 0.76, 0.02, WOOD, { rotZ: -0.82 });
    for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) g.box(x, 0, z, 0.08, 0.88, 0.08, IRON_D);
    g.box(0, 0.86, 0, 0.84, 0.04, 0.84, WOOD_D);
    chute(g, 0, 0.5);
    return g.build();
  },
});
def({
  id: 'pipe', name: 'Паропровод', desc: 'Соединяет котлы с паровыми машинами. Машины, котлы и трубы, касающиеся друг друга, образуют одну паровую сеть.',
  cat: 'power', kind: 'pipe', size: [1, 1], height: 0.8, price: 18, craft: [['copper_ingot', 1]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.12, 0.5, 0.12, IRON_D); g.box(0, 0, 0, 0.32, 0.06, 0.32, IRON_D);
    g.cyl(0, 0.44, 0, 0.2, 0.32, COPPER, 8, 'y');
    g.cyl(0, 0.42, 0, 0.22, 0.05, BRASS, 8, 'y'); g.cyl(0, 0.75, 0, 0.22, 0.05, BRASS, 8, 'y');
    g.box(0, 0.8, 0, 0.06, 0.12, 0.06, BRASS);
    return g.build();
  },
});

def({
  id: 'furnace', name: 'Каменная печь', desc: 'Плавит руду в слитки, обжигает кирпич, пережигает дрова в уголь. Топливо: дрова, уголь, доски, смола.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 1.9, price: 160, craft: [['stone', 24]], power: 'fuel', outI: 1,
  smoke: [[-0.5, 2.7, -0.5]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.25, 1.9, STONE_D);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
      const o = row % 2 ? 0.22 : 0;
      for (const side of [0, 1, 2, 3]) {
        const t = -0.66 + i * 0.44 + o;
        if (t > 0.72) continue;
        const sh = [STONE, STONE_L, STONE_D][(row * 7 + i * 3 + side) % 3];
        const y = 0.25 + row * 0.26;
        if (side === 0) g.box(t, y, 0.86, 0.42, 0.25, 0.16, sh); else if (side === 1) g.box(t, y, -0.86, 0.42, 0.25, 0.16, sh);
        else if (side === 2) g.box(0.86, y, t, 0.16, 0.25, 0.42, sh); else g.box(-0.86, y, t, 0.16, 0.25, 0.42, sh);
      }
    }
    g.box(0, 0.25, 0, 1.6, 1.05, 1.6, STONE_D);
    g.box(0, 1.29, 0, 1.86, 0.14, 1.86, STONE_L);
    g.box(0, 1.43, 0, 1.5, 0.45, 1.5, STONE, { taper: 0.62 });
    g.box(-0.5, 1.4, -0.5, 0.5, 1.3, 0.5, BRICK, { taper: 0.9 });
    g.box(-0.5, 2.62, -0.5, 0.56, 0.12, 0.56, BRICK_D);
    // устье топки
    g.box(0, 0.3, 0.92, 0.82, 0.62, 0.06, DARK);
    g.box(0, 0.92, 0.94, 0.94, 0.14, 0.1, STONE_L, { taper: 0.9 });
    g.box(-0.48, 0.3, 0.93, 0.12, 0.66, 0.1, STONE_L); g.box(0.48, 0.3, 0.93, 0.12, 0.66, 0.1, STONE_L);
    g.box(0, 0.3, 0.95, 0.7, 0.08, 0.06, IRON_D);
    for (let i = 0; i < 4; i++) g.box(-0.24 + i * 0.16, 0.55, 0.96, 0.04, 0.36, 0.04, IRON_D);
    chute(g, 0.5, 1.15);
    g.box(-0.5, 0.25, 1.06, 0.6, 0.24, 0.2, IRON_D); // приёмник топлива
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.32, 0.9, 0.7, 0.5, 0.04, FIRE); g.box(0, 0.32, 0.6, 0.6, 0.2, 0.5, 0xffc04a); return g.build(); },
});

def({
  id: 'sawmill', name: 'Паровая лесопилка', desc: 'Распиливает брёвна на доски. Работает от пара.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 1.4, price: 260, craft: [['wood', 20], ['iron_ingot', 4]], power: 'steam', steam: 1.5, outI: 1,
  model: () => {
    const g = new GeoBuilder();
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) g.box(x, 0, z, 0.14, 0.8, 0.14, WOOD_D);
    g.box(0, 0.8, 0, 1.9, 0.12, 1.9, PLANK);
    for (let i = 0; i < 6; i++) g.box(-0.8 + i * 0.32, 0.92, 0, 0.02, 0.01, 1.86, WOOD);
    g.box(0, 0.92, 0, 0.06, 0.04, 1.9, IRON_D);
    g.box(0, 0.12, 0, 1.7, 0.08, 1.7, WOOD_D);
    // паровой цилиндр
    g.cyl(-0.65, 0.95, -0.55, 0.22, 0.6, COPPER, 8, 'y');
    g.cyl(-0.65, 1.55, -0.55, 0.26, 0.06, BRASS, 8, 'y');
    g.box(-0.65, 0.2, -0.55, 0.12, 0.6, 0.12, IRON);
    g.box(0.75, 0.92, -0.6, 0.3, 0.25, 0.5, IRON_D);
    chute(g, 0.5, 1.15);
    return g.build();
  },
  // бревно подаётся на пилу и откатывается за следующим
  anims: [{ geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.18, 0.7, WOOD, 7, 'z'); g.cyl(0, 0, 0.36, 0.15, 0.02, PLANK, 7, 'z'); return g.build(); }, at: [0, 1.14, 0.62], axis: 'z', speed: 0, move: [0, 0, -0.55], moveSpeed: 1.1 }],
  spin: {
    geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.42, 0.03, IRON_L, 16, 'x'); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.box(0, Math.sin(a) * 0.44 - 0.03, Math.cos(a) * 0.44 - 0.03, 0.035, 0.07, 0.07, 0xe6ecf2); } g.cyl(0, 0, 0, 0.08, 0.06, BRASS, 6, 'x'); return g.build(); },
    at: [0, 0.98, 0.1], axis: 'x', speed: 14,
  },
});

def({
  id: 'press', name: 'Паровой пресс', desc: 'Раскатывает слитки в пластины. Может прессовать камень в блоки без топлива.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 2.4, price: 520, craft: [['iron_ingot', 16], ['stone', 10]], power: 'steam', steam: 2, outI: 1,
  smoke: [[0.55, 2.5, -0.55]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.35, 1.9, IRON_D);
    g.box(0, 0.35, 0.1, 1.0, 0.4, 1.0, IRON);              // наковальня
    g.box(0, 0.75, 0.1, 0.8, 0.08, 0.8, IRON_L);
    for (const x of [-0.7, 0.7]) { g.box(x, 0.35, 0.1, 0.28, 1.9, 0.28, IRON); rivetsRow(g, x, x, 0.6, 0.25, 1); }
    g.box(0, 2.0, 0.1, 1.9, 0.36, 0.5, IRON_D);              // траверса
    rivetsRow(g, -0.8, 0.8, 2.18, 0.36, 7);
    g.cyl(0, 1.55, 0.1, 0.24, 0.5, COPPER, 8, 'y');          // цилиндр
    g.cyl(0.55, 0.35, -0.55, 0.12, 2.15, IRON_D, 6, 'y');    // выхлоп
    g.box(0, 0.83, 0.1, 0.5, 0.03, 0.5, 0xd8d0c0);           // заготовка на наковальне
    g.box(-0.7, 2.36, 0.1, 0.18, 0.14, 0.18, BRASS);
    g.box(-0.62, 0.35, -0.6, 0.4, 0.5, 0.4, COPPER);
    chute(g, 0.5, 1.15);
    return g.build();
  },
  spin: { geo: flywheel, at: [-1.02, 0.95, -0.4], axis: 'x', speed: 5 },
  anims: [
    // шток и плита-пуансон: опускаются на заготовку и поднимаются
    { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.7, 0.16, 0.7, IRON_D); g.box(0, 0.16, 0, 0.12, 0.5, 0.12, IRON_L); rivetsRow(g, -0.28, 0.28, 0.06, 0.36, 4); return g.build(); }, at: [0, 1.1, 0.1], axis: 'y', speed: 0, move: [0, -0.26, 0], moveSpeed: 3.2 },
  ],
});

def({
  id: 'lathe', name: 'Токарный станок', desc: 'Точит прутья, шестерни и трубы. Сердце механического производства.',
  cat: 'production', kind: 'machine', size: [2, 2], height: 1.5, price: 560, craft: [['iron_ingot', 14], ['copper_ingot', 4]], power: 'steam', steam: 2, outI: 1,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.1, 1.2, STONE_D);                    // плита
    for (const x of [-0.75, 0.75]) g.box(x, 0.1, 0, 0.34, 0.62, 0.9, IRON_D, { taper: 0.88 });  // тумбы
    g.box(0, 0.2, 0, 1.2, 0.06, 0.7, DARK);                   // поддон для стружки
    g.box(0, 0.7, 0, 1.9, 0.14, 0.7, IRON);                   // станина
    for (const z of [-0.2, 0.2]) g.box(0.15, 0.84, z, 1.4, 0.05, 0.1, IRON_L);                   // направляющие
    g.box(-0.62, 0.84, 0, 0.56, 0.52, 0.64, IRON_D);          // передняя бабка
    g.box(-0.62, 1.36, 0, 0.6, 0.06, 0.68, IRON);
    rivetsRow(g, -0.84, -0.4, 1.2, 0.33, 4);
    g.cyl(-0.62, 1.1, -0.42, 0.2, 0.12, BRASS, 10, 'z');      // шкив на бабке
    g.box(0.68, 0.84, 0, 0.3, 0.34, 0.4, IRON_D);             // задняя бабка
    g.cyl(0.46, 1.08, 0, 0.05, 0.3, IRON_L, 6, 'x');
    g.cyl(0.9, 1.08, 0, 0.1, 0.06, BRASS, 8, 'x');            // маховичок

    // привод от трансмиссии: стойка сзади, верхний вал со шкивом и ремень к бабке
    g.box(-0.62, 0.1, -0.5, 0.16, 2.2, 0.16, IRON_D);
    g.box(-0.62, 0.1, -0.5, 0.36, 0.1, 0.36, IRON);
    g.box(-0.62, 2.2, -0.36, 0.2, 0.14, 0.5, IRON);           // кронштейн
    g.cyl(-0.62, 2.18, -0.3, 0.05, 0.9, IRON_L, 6, 'x');      // вал
    g.cyl(-0.62, 2.18, -0.3, 0.17, 0.12, BRASS, 10, 'z', 0);
    g.box(-0.62, 1.1, -0.44, 0.07, 1.08, 0.03, DARK, { rotX: 0.11 });   // ремень
    g.box(-0.62, 1.1, -0.39, 0.07, 1.08, 0.03, DARK, { rotX: 0.2 });
    chute(g, 0.5, 1.15);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.2, 0.18, IRON_L, 8, 'x'); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.box(0.12, Math.sin(a) * 0.18 - 0.04, Math.cos(a) * 0.18 - 0.04, 0.08, 0.08, 0.08, IRON_D); } g.cyl(0.32, 0, 0, 0.07, 0.4, 0xc8a070, 6, 'x'); return g.build(); }, at: [-0.28, 1.08, 0], axis: 'x', speed: 16 },
  anims: [
    // суппорт с резцом ходит вдоль заготовки
    { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.34, 0.12, 0.56, IRON_D); g.box(0, 0.12, 0.12, 0.08, 0.1, 0.28, IRON_L); g.box(0, 0.12, 0.02, 0.05, 0.04, 0.08, 0x3a3634); g.cyl(0, 0.06, 0.36, 0.08, 0.05, BRASS, 8, 'z'); return g.build(); }, at: [-0.02, 0.89, 0], axis: 'y', speed: 0, move: [0.34, 0, 0], moveSpeed: 0.9 },
  ],
});

def({
  id: 'assembler', name: 'Сборочный стенд', desc: 'Собирает сложные изделия из нескольких деталей: рамы, механизмы, котловые узлы.',
  cat: 'production', kind: 'machine', size: [3, 3], height: 2.6, price: 1400, craft: [['iron_plate', 10], ['gear', 4], ['iron_rod', 8]], power: 'steam', steam: 4, outI: 1,
  smoke: [[1.1, 3.1, -1.1]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.9, 0.2, 2.9, IRON_D);
    for (let i = 0; i < 5; i++) g.box(-1.16 + i * 0.58, 0.2, 0, 0.5, 0.02, 2.8, i % 2 ? STONE_D : STONE);
    g.box(0, 0.22, 0.2, 1.6, 0.75, 1.0, WOOD_D);              // верстак
    g.box(0, 0.97, 0.2, 1.8, 0.1, 1.2, PLANK);
    g.box(-0.4, 1.07, 0.3, 0.4, 0.2, 0.3, IRON); g.box(0.35, 1.07, 0.1, 0.5, 0.08, 0.4, IRON_L);
    for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) g.box(x, 0.2, z, 0.16, 2.3, 0.16, IRON);
    g.box(0, 2.5, -1.3, 2.8, 0.16, 0.16, IRON_D); g.box(0, 2.5, 1.3, 2.8, 0.16, 0.16, IRON_D);
    g.box(-1.3, 2.5, 0, 0.16, 0.16, 2.6, IRON_D); g.box(1.3, 2.5, 0, 0.16, 0.16, 2.6, IRON_D);

    g.cyl(1.1, 0.2, -1.1, 0.34, 1.0, COPPER, 8, 'y');         // паровая машина
    g.cyl(1.1, 1.2, -1.1, 0.38, 0.08, BRASS, 8, 'y');
    g.cyl(1.1, 1.28, -1.1, 0.1, 1.8, IRON_D, 6, 'y');
    g.box(-1.0, 0.2, -1.0, 0.8, 1.1, 0.5, WOOD);              // стеллаж
    for (let i = 0; i < 3; i++) g.box(-1.0, 0.45 + i * 0.32, -0.92, 0.7, 0.05, 0.32, PLANK);
    g.box(-1.15, 0.52, -0.85, 0.14, 0.14, 0.14, BRASS); g.box(-0.85, 0.84, -0.86, 0.2, 0.08, 0.16, IRON_L);
    chute(g, 0, 1.65);
    return g.build();
  },
  spin: { geo: flywheel, at: [0.62, 0.75, -1.1], axis: 'x', speed: 5 },
  anims: [
    // мост крана ездит над верстаком; тележка с крюком на нём
    { geo: () => { const g = new GeoBuilder(); g.box(0, 2.42, 0, 0.3, 0.3, 2.6, IRON); g.box(0, 2.1, 0.2, 0.24, 0.32, 0.24, BRASS_D); g.box(0, 1.5, 0.2, 0.03, 0.6, 0.03, DARK); g.box(0, 1.42, 0.2, 0.14, 0.1, 0.06, IRON_L); g.box(0, 1.3, 0.2, 0.3, 0.12, 0.22, IRON_D); return g.build(); }, at: [-0.5, 0, 0], axis: 'y', speed: 0, move: [1.3, 0, 0], moveSpeed: 0.7 },
  ],
});

def({
  id: 'drill', name: 'Паровой бур', desc: 'Ставится на залежь и сам добывает руду (уголь, железо, медь, олово, камень, глину). Чем больше клеток залежи под буром — тем быстрее.',
  cat: 'mining', kind: 'drill', size: [2, 2], height: 3.2, price: 480, craft: [['iron_ingot', 12], ['stone', 10], ['gear', 2]], power: 'steam', steam: 2.5, outI: 1,
  smoke: [[0.6, 3.3, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.3, 1.95, IRON_D);
    rivetsRow(g, -0.85, 0.85, 0.2, 0.98, 6);
    for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) {
      g.box(x * 0.98, 0.3, z * 0.98, 0.16, 2.4, 0.16, IRON, { rotX: -z * 0.12, rotZ: x * 0.12 });
    }
    g.box(0, 1.25, 0, 1.6, 0.1, 1.6, IRON_D, { taper: 0.9 });
    g.box(0, 2.55, 0, 1.2, 0.5, 1.2, BRASS_D);               // редуктор
    g.box(0, 3.05, 0, 0.9, 0.12, 0.9, BRASS);
    rivetsRow(g, -0.5, 0.5, 2.8, 0.61, 5);
    g.cyl(-0.62, 0.3, 0.55, 0.22, 0.9, COPPER, 8, 'y');       // паровой цилиндр
    g.cyl(-0.62, 1.2, 0.55, 0.26, 0.06, BRASS, 8, 'y');
    g.cyl(0.6, 0.3, -0.6, 0.1, 2.9, IRON_D, 6, 'y');          // выхлоп
    g.box(0, 0.3, 0, 0.7, 0.18, 0.7, DARK);                   // скважина
    chute(g, 0.5, 1.15);
    return g.build();
  },
  spin: {
    geo: () => { const g = new GeoBuilder(); g.cyl(0, -2.4, 0, 0.11, 2.6, IRON_L, 6, 'y'); g.cone(0, -2.75, 0, 0.26, -0.4, 0x5a6068, 6); g.box(0, -2.2, 0, 0.5, 0.1, 0.08, IRON_D); g.box(0, -1.4, 0, 0.08, 0.1, 0.5, IRON_D); for (let i = 0; i < 4; i++) g.box(0, -2.3 + i * 0.25, 0, 0.36, 0.05, 0.05, IRON_D, { rotY: i * 0.8 }); g.box(0, 0, 0, 0.5, 0.18, 0.5, BRASS); return g.build(); },
    at: [0, 2.35, 0], axis: 'y', speed: 6, move: [0, -0.18, 0], moveSpeed: 2.4,
  },
});

def({
  id: 'boiler', name: 'Паровой котёл', desc: 'Сжигает топливо и даёт 8 пар/с в свою паровую сеть. Топливо расходуется пропорционально нагрузке.',
  cat: 'power', kind: 'boiler', size: [2, 2], height: 2.3, price: 420, craft: [['stone', 15], ['iron_ingot', 10], ['copper_ingot', 6]], power: 'fuel', steam: 8,
  smoke: [[0.5, 3.4, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    for (let row = 0; row < 3; row++) g.box(0, row * 0.26, 0, 1.92 - row * 0.02, 0.26, 1.92 - row * 0.02, row % 2 ? BRICK_D : BRICK);
    g.box(0, 0.78, 0, 1.8, 0.06, 1.8, STONE_D);
    g.cyl(0, 1.38, -0.05, 0.62, 1.7, COPPER, 10, 'z');
    for (const z of [-0.7, -0.15, 0.4]) g.cyl(0, 1.38, z, 0.65, 0.08, BRASS, 10, 'z');
    g.cyl(0, 1.38, 0.81, 0.55, 0.04, BRASS_D, 10, 'z');
    g.cyl(0.25, 2.0, 0.3, 0.12, 0.3, BRASS, 6, 'y');          // паровой купол
    g.box(-0.35, 2.0, 0.6, 0.06, 0.24, 0.06, IRON_D);
    g.cyl(-0.35, 2.28, 0.6, 0.14, 0.04, RED, 8, 'z');          // вентиль
    g.cyl(0.42, 1.55, 0.86, 0.13, 0.05, 0xe8e2d4, 10, 'z');    // манометр
    g.cyl(0.42, 1.55, 0.83, 0.15, 0.04, BRASS, 10, 'z');
    g.cyl(0.5, 1.9, -0.6, 0.16, 1.5, DARK, 6, 'y');            // труба
    g.cyl(0.5, 3.35, -0.6, 0.22, 0.08, IRON_D, 6, 'y');
    g.box(0, 0.12, 0.95, 0.7, 0.46, 0.05, DARK);               // топка
    g.box(0, 0.12, 0.98, 0.6, 0.06, 0.05, IRON_D);
    for (let i = 0; i < 4; i++) g.box(-0.24 + i * 0.16, 0.18, 0.99, 0.04, 0.36, 0.03, IRON_D);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.14, 0.93, 0.6, 0.4, 0.04, FIRE); return g.build(); },
  anims: [
    // стрелка манометра дрожит у рабочего давления
    { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.018, 0.1, 0.012, RED); return g.build(); }, at: [0.42, 1.55, 0.885], axis: 'z', speed: 1.7, rock: 0.35 },
    // клапан на куполе подпрыгивает, стравливая пар
    { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.05, 0.12, BRASS_D, 6, 'y'); g.cyl(0, 0.12, 0, 0.09, 0.03, BRASS, 8, 'y'); return g.build(); }, at: [0.25, 2.3, 0.3], axis: 'y', speed: 0, move: [0, 0.06, 0], moveSpeed: 9 },
  ],
});

def({
  id: 'sell', name: 'Сбытовой пункт', desc: 'Скупает любые товары по местной цене — с конвейера или из рук. В городах платят больше.',
  cat: 'trade', kind: 'sell', size: [2, 2], height: 2.4, price: 60, craft: [['wood', 15]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.3, 1.95, WOOD_D);
    for (let i = 0; i < 6; i++) g.box(-0.8 + i * 0.32, 0.3, 0, 0.3, 0.04, 1.9, i % 2 ? PLANK : 0xa67c4a);
    g.box(0, 0.34, -0.55, 1.6, 0.85, 0.7, PLANK);               // прилавок
    g.box(0, 1.19, -0.55, 1.7, 0.08, 0.8, WOOD);
    for (const x of [-0.85, 0.85]) for (const z of [-0.85, 0.75]) g.box(x, 0.34, z, 0.1, 1.8, 0.1, WOOD_D);
    for (let i = 0; i < 6; i++) g.box(-0.8 + i * 0.32, 2.12, 0, 0.32, 0.08, 1.9, i % 2 ? CLOTH : RED, { rotX: 0.18 });
    g.box(0, 2.3, -0.18, 1.96, 0.08, 0.08, WOOD);
    // вывеска с монетой
    g.box(0, 1.55, -0.92, 0.9, 0.5, 0.06, WOOD);
    g.cyl(0, 1.8, -0.88, 0.18, 0.04, BRASS, 10, 'z');
    g.box(0, 1.72, -0.85, 0.04, 0.16, 0.02, BRASS_D);
    // приёмная воронка
    g.box(0.45, 0.34, 0.45, 0.6, 0.5, 0.6, IRON_D, { taper: 1.3 });
    g.box(0.45, 0.84, 0.45, 0.8, 0.06, 0.8, IRON);
    g.box(-0.45, 0.34, 0.45, 0.4, 0.3, 0.4, PLANK); g.box(-0.45, 0.64, 0.45, 0.3, 0.2, 0.3, 0xa67c4a);
    g.box(-0.7, 1.27, -0.55, 0.16, 0.1, 0.16, BRASS); g.box(-0.5, 1.27, -0.5, 0.14, 0.08, 0.14, BRASS_D);
    return g.build();
  },
});

def({
  id: 'lab', name: 'Лаборатория', desc: 'Изучает образцы вашей продукции и даёт очки науки для исследований (клавиша N). Работает без пара.',
  cat: 'production', kind: 'lab', size: [2, 2], height: 2.2, price: 220, craft: [['stone', 10], ['wood', 10], ['iron_ingot', 2]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.2, 1.95, STONE_D);
    g.box(0, 0.2, -0.3, 1.8, 0.8, 1.1, WOOD_D);
    g.box(0, 1.0, -0.3, 1.9, 0.08, 1.2, PLANK);
    for (let i = 0; i < 5; i++) g.cyl(-0.7 + i * 0.32, 1.08, -0.55, 0.07, 0.3 + (i % 2) * 0.12, [0x8fe0f0, 0x9cf07a, 0xf0b05a, 0xe07ac0, 0x8fe0f0][i], 6, 'y');
    g.cyl(0.45, 1.08, -0.1, 0.18, 0.12, BRASS, 8, 'y'); g.cyl(0.45, 1.2, -0.1, 0.06, 0.5, IRON_L, 6, 'y');
    g.box(-0.4, 1.08, 0.05, 0.5, 0.04, 0.36, CLOTH);
    g.box(0, 0.2, -0.88, 1.9, 1.9, 0.12, PLANK);                 // стена со стеллажом
    for (let i = 0; i < 3; i++) g.box(0, 1.25 + i * 0.32, -0.76, 1.7, 0.05, 0.22, WOOD);
    for (let i = 0; i < 9; i++) g.box(-0.75 + i * 0.19, 1.3 + (i % 3) * 0.32, -0.76, 0.12, 0.22, 0.16, [RED, 0x3f6a9a, 0x4f8a3f, BRASS_D][i % 4]);
    g.box(0, 2.1, -0.4, 2.0, 0.08, 1.1, WOOD_D, { rotX: -0.2 });
    g.box(0.75, 0.2, 0.55, 0.3, 0.6, 0.3, IRON_D); g.cyl(0.75, 0.8, 0.55, 0.12, 0.4, COPPER, 6, 'y');
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.cyl(0.45, 1.75, -0.1, 0.07, 0.14, 0x9cf0ff, 6, 'y'); return g.build(); },
  // прибор: коромысло с грузиками крутится, пока идёт опыт
  anims: [{ geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.42, 0.04, 0.05, BRASS); g.cyl(-0.2, -0.06, 0, 0.04, 0.08, COPPER, 6, 'y'); g.cyl(0.2, -0.06, 0, 0.04, 0.08, IRON_L, 6, 'y'); return g.build(); }, at: [0.45, 1.68, -0.1], axis: 'y', speed: 2.2 }],
});

def({
  id: 'lamp', name: 'Фонарь', desc: 'Освещает завод ночью. Зажигается сам с наступлением темноты.',
  cat: 'logistics', kind: 'lamp', size: [1, 1], height: 2.6, price: 20, craft: [['wood', 3], ['coal', 1]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.4, 0.2, 0.4, STONE_D, { taper: 0.8 });
    g.box(0, 0.2, 0, 0.14, 2.0, 0.14, WOOD_D, { taper: 0.85 });
    g.box(0.18, 2.1, 0, 0.5, 0.08, 0.08, IRON_D);
    g.box(0.38, 1.98, 0, 0.04, 0.12, 0.04, IRON_D);
    g.box(0.38, 1.5, 0, 0.32, 0.06, 0.32, BRASS_D);
    for (const [x, z] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) g.box(0.38 + x, 1.56, z, 0.04, 0.36, 0.04, BRASS);
    g.box(0.38, 1.92, 0, 0.34, 0.08, 0.34, BRASS_D, { taper: 0.6 });
    g.box(0.38, 1.56, 0, 0.22, 0.34, 0.22, 0x6a5a3a);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.38, 1.57, 0, 0.24, 0.32, 0.24, 0xffd27a); return g.build(); },
});

def({
  id: 'floor', name: 'Перекрытие', desc: 'Плита второго (и выше) этажа на стальных опорах. Этаж выбирается клавишами PgUp/PgDn. На перекрытия ставятся любые машины, кроме буров.',
  cat: 'struct', kind: 'floor', size: [1, 1], height: 0.2, price: 12, craft: [['stone_brick', 1], ['iron_ingot', 1]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, -0.2, 0, 1, 0.2, 1, STONE);
    g.box(0, -0.3, 0, 0.96, 0.1, 0.96, IRON_D);
    g.box(-0.47, -0.02, 0, 0.06, 0.04, 1, STONE_D); g.box(0, -0.02, -0.47, 1, 0.04, 0.06, STONE_L);
    return g.build();
  },
});
def({
  id: 'stairs', name: 'Лестница', desc: 'Поднимает игрока на этаж выше (вход — сзади, выход — спереди).',
  cat: 'struct', kind: 'stairs', size: [1, 2], height: 3, price: 25, craft: [['wood', 6], ['iron_ingot', 1]],
  model: () => {
    const g = new GeoBuilder();
    // марш поднимается от заднего края (z = −1, y = 0) к переднему (z = +1, y = 3); в игре растягивается по высоте этажа
    const ang = Math.atan2(2, 3), len = Math.hypot(2, 3);
    for (const x of [-0.44, 0.44]) g.box(x, -0.12, -1.02, 0.07, len + 0.1, 0.3, WOOD_D, { rotX: ang });      // косоуры
    for (let i = 0; i < 10; i++) {                                                                        // ступени
      const z = -0.9 + i * 0.2, y = (i + 1) * 0.3;
      g.box(0, y - 0.07, z, 0.84, 0.07, 0.25, PLANK);
      g.box(0, y - 0.3, z + 0.1, 0.8, 0.24, 0.03, WOOD, { shade: 0.85 });                                  // подступёнок
    }
    g.box(0, 2.93, 0.95, 0.9, 0.07, 0.12, PLANK);                                                          // верхняя площадка
    for (const x of [-0.44, 0.44]) {
      g.box(x, 0, 0.9, 0.1, 2.9, 0.1, WOOD_D);                                                             // опоры
      g.box(x, 0, 0, 0.09, 1.45, 0.09, WOOD_D);
      for (let i = 0; i < 5; i++) { const z = -0.95 + i * 0.47; g.box(x, (z + 1) * 1.5 + 0.05, z, 0.05, 0.95, 0.05, IRON_D); } // балясины
      g.box(x, 0.98, -1.0, 0.07, len + 0.06, 0.07, IRON, { rotX: ang });                                   // перила
      g.box(x, 0, -0.98, 0.12, 0.1, 0.12, IRON_D);
    }
    g.box(0, 1.3, 0, 0.82, 0.08, 0.08, WOOD_D); g.box(0, 2.7, 0.9, 0.82, 0.1, 0.08, WOOD_D);               // поперечины
    return g.build();
  },
});
def({
  id: 'lift_up', name: 'Подъёмник ↑', desc: 'Конвейерный лифт: принимает предметы с ленты на своём этаже и выдаёт их вперёд этажом выше.',
  cat: 'struct', kind: 'lift', size: [1, 1], height: 3, price: 60, craft: [['iron_ingot', 4], ['plank', 4]], outI: 0,
  model: () => {
    const g = new GeoBuilder();
    for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) g.box(x, 0, z, 0.1, 3.1, 0.1, IRON);
    for (let i = 0; i < 6; i++) g.box(0, 0.25 + i * 0.5, 0, 0.94, 0.05, 0.94, IRON_D, { taper: 1 });
    g.box(0, 0, 0, 0.8, 0.3, 0.8, IRON_D);
    g.box(0, 0.3, 0, 0.5, 2.6, 0.5, 0x3a3a40);
    for (let i = 0; i < 8; i++) g.box(0, 0.45 + i * 0.32, 0.26, 0.42, 0.06, 0.06, BRASS);
    g.box(0, 3.0, 0, 0.96, 0.16, 0.96, BRASS_D);
    g.box(0, 2.85, 0.48, 0.5, 0.2, 0.2, IRON_D);
    return g.build();
  },
});
def({ ...BUILDINGS.lift_up, id: 'lift_down', name: 'Подъёмник ↓', desc: 'Конвейерный лифт вниз: принимает предметы на этаже выше и выдаёт вперёд на своём этаже.', model: tintFn(BUILDINGS.lift_up.model, [1.1, 0.95, 0.85]) });

def({
  id: 'hut', name: 'Барак рабочих', desc: 'Нанимайте до 4 рабочих: лесорубы и шахтёры сами добывают ресурсы вокруг (24 клетки) и складывают сюда, операторы ускоряют ближайшие машины на 25%. Рабочим платится зарплата.',
  cat: 'production', kind: 'hut', size: [3, 2], height: 2.6, price: 350, craft: [['wood', 30], ['stone', 10]], outI: 1,
  smoke: [[1.0, 2.9, -0.5]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.95, 0.25, 1.95, STONE_D);                   // цоколь
    g.box(0, 0.25, -0.05, 2.6, 1.45, 1.55, PLANK);                // сруб
    for (let i = 0; i < 5; i++) for (const z of [0.73, -0.83]) g.box(0, 0.46 + i * 0.27, z, 2.62, 0.035, 0.02, WOOD);
    for (const x of [-1.3, 1.3]) for (const z of [-0.82, 0.72]) g.box(x, 0.25, z, 0.16, 1.5, 0.16, WOOD_D);
    g.box(0, 1.6, -0.05, 2.74, 0.14, 1.7, WOOD_D);                // обвязка
    g.box(0, 1.74, -0.05, 2.62, 0.72, 1.56, PLANK, { taper: 1, taperZ: 0.02 });            // фронтоны
    g.box(0, 1.72, -0.05, 3.0, 0.86, 2.1, BRICK_D, { taper: 1, taperZ: 0.015 });            // двускатная крыша
    g.box(0, 2.54, -0.05, 3.04, 0.09, 0.2, BRICK);                 // конёк
    for (const z of [-1.1, 1.0]) g.box(0, 1.69, z, 3.02, 0.07, 0.08, WOOD_D);
    g.box(-0.6, 0.25, 0.74, 0.62, 1.2, 0.06, WOOD_D);             // дверь
    g.box(-0.6, 0.25, 0.76, 0.2, 1.1, 0.03, WOOD);
    g.box(-0.6, 1.45, 0.75, 0.78, 0.09, 0.08, WOOD_D);
    g.box(-0.38, 0.82, 0.79, 0.06, 0.06, 0.04, BRASS);
    g.box(-0.6, 0.13, 1.0, 0.8, 0.12, 0.4, STONE);                 // ступенька
    g.box(0.6, 0.82, 0.74, 0.62, 0.54, 0.05, 0x8fd0e8);            // окно
    g.box(0.6, 0.76, 0.76, 0.76, 0.07, 0.1, WOOD_D); g.box(0.6, 1.36, 0.76, 0.72, 0.06, 0.06, WOOD_D);
    g.box(0.6, 0.82, 0.77, 0.05, 0.54, 0.03, WOOD_D); g.box(0.6, 1.07, 0.77, 0.62, 0.05, 0.03, WOOD_D);
    for (const x of [0.2, 1.0]) g.box(x, 0.82, 0.76, 0.16, 0.54, 0.04, 0x3f6a4a);          // ставни
    for (const x of [-1.33, 1.33]) g.box(x, 0.9, -0.05, 0.05, 0.4, 0.5, 0x8fd0e8);          // боковые окна
    g.box(1.0, 1.75, -0.5, 0.34, 1.25, 0.34, BRICK);               // труба
    g.box(1.0, 3.0, -0.5, 0.44, 0.1, 0.44, STONE_D);
    g.box(-1.2, 0.25, 0.86, 0.42, 0.46, 0.3, PLANK);               // ящик с инструментом
    g.box(-1.2, 0.71, 0.86, 0.46, 0.05, 0.34, WOOD_D);
    g.box(-1.3, 0.25, 0.98, 0.05, 1.0, 0.05, WOOD, { rotX: -0.12 }); g.box(-1.3, 1.2, 0.86, 0.26, 0.06, 0.05, IRON_D);   // кирка у стены
    g.box(1.25, 0.25, 0.9, 0.3, 0.42, 0.3, WOOD);                  // бочка
    g.box(1.25, 0.35, 0.9, 0.32, 0.04, 0.32, IRON_D); g.box(1.25, 0.55, 0.9, 0.32, 0.04, 0.32, IRON_D);
    chute(g, 0, 1.15);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.6, 0.85, 0.7, 0.56, 0.46, 0.04, 0xffd27a); return g.build(); },
});

def({
  id: 'town_market', name: 'Торговая контора', desc: 'Городской рынок: платит полную цену, а за товары, которые нужны городу, — в 1.6 раза больше. Принимает товары с конвейера и из рук. Здесь же берут контракты.',
  cat: 'trade', kind: 'sell', size: [3, 3], height: 3.6, price: 0, craft: [], hidden: true,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, -0.3, 0, 3, 0.5, 3, STONE_D);
    for (let i = 0; i < 6; i++) g.box(-1.25 + i * 0.5, 0.2, 0, 0.48, 0.04, 2.9, i % 2 ? STONE : STONE_L);
    for (const x of [-1.35, 1.35]) for (const z of [-1.35, 1.35]) { g.box(x, 0.2, z, 0.24, 2.6, 0.24, STONE_L); g.box(x, 0.2, z, 0.34, 0.2, 0.34, STONE_D); }
    g.box(0, 2.8, 0, 3.1, 0.3, 3.1, STONE_L);
    g.box(0, 3.1, 0, 2.9, 0.6, 2.9, 0x2e5a62, { taper: 0.55 });
    g.box(0, 3.7, 0, 0.5, 0.5, 0.5, BRASS, { taper: 0.6 });
    g.box(0, 0.2, -0.9, 2.4, 1.1, 0.8, PLANK);                    // прилавок
    g.box(0, 1.3, -0.9, 2.5, 0.08, 0.9, WOOD);
    for (let i = 0; i < 4; i++) g.box(-0.9 + i * 0.6, 1.38, -0.9, 0.35, 0.25, 0.3, [BRASS, RED, 0x3f6a9a, 0x4f8a3f][i]);
    g.box(0, 2.25, 1.52, 1.8, 0.5, 0.08, WOOD);                    // вывеска
    g.cyl(0, 2.5, 1.58, 0.2, 0.05, BRASS, 10, 'z');
    g.box(0.9, 0.2, 0.9, 0.9, 0.6, 0.9, IRON_D, { taper: 1.25 });  // приёмник
    g.box(0.9, 0.8, 0.9, 1.1, 0.06, 1.1, IRON);
    for (const x of [-0.9, -0.5]) g.box(x, 0.2, 0.9, 0.36, 0.36, 0.36, PLANK);
    return g.build();
  },
});

def({
  id: 'level', name: 'Выравнивание земли', desc: 'Зажмите ЛКМ и протяните прямоугольник (до 12×12): земля выровняется по высоте первой клетки. Деревья и камни сначала уберите. $2 за клетку.',
  cat: 'struct', kind: 'level', size: [1, 1], height: 0.1, price: 2, craft: [],
  model: () => { const g = new GeoBuilder(); g.box(0, -0.05, 0, 0.98, 0.1, 0.98, 0x8a6a42); return g.build(); },
});

function tintFn(base: () => THREE.BufferGeometry, k: [number, number, number]) { return () => { const g = base(), c = g.getAttribute('color'); for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.min(1, c.getX(i) * k[0]), Math.min(1, c.getY(i) * k[1]), Math.min(1, c.getZ(i) * k[2])); return g; }; }

/** Улучшенная версия постройки (Mk II): другой цвет, выше скорость. */
function tint(base: () => THREE.BufferGeometry, k: [number, number, number]) {
  return () => {
    const g = base(), c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++) c.setXYZ(i, Math.min(1, c.getX(i) * k[0]), Math.min(1, c.getY(i) * k[1]), Math.min(1, c.getZ(i) * k[2]));
    return g;
  };
}
const MK2: [number, number, number] = [0.86, 0.98, 1.16];
function mk2(id: string, base: string, extra: Partial<BDef>) {
  const b = BUILDINGS[base];
  def({ ...b, ...extra, id, machine: base, model: extra.model ?? tint(b.model, MK2),
    spin: 'spin' in extra ? extra.spin : b.spin ? { ...b.spin, geo: tint(b.spin.geo, MK2) } : undefined,
    anims: 'anims' in extra ? extra.anims : b.anims?.map((a) => ({ ...a, geo: tint(a.geo, MK2) })) });
}
mk2('belt2', 'belt', { name: 'Конвейер Mk II', desc: 'Скоростная лента: 2.6 клетки/с.', belt: 2.6, price: 30, craft: [['plank', 2], ['iron_plate', 1]] });
mk2('boiler2', 'boiler', { model: M2.doubleBoiler, height: 3.0, smoke: [[0.55, 3.9, -0.65]], spin: undefined, anims: undefined, name: 'Котёл Mk II', desc: 'Высокое давление: 16 пар/с.', steam: 16, price: 2600, craft: [['brick', 30], ['boiler_unit', 2], ['iron_plate', 10]] });
mk2('drill2', 'drill', { name: 'Бур Mk II', desc: 'Ударный бур: добывает вдвое быстрее, пар 4/с.', speed: 2, steam: 4, price: 2400, craft: [['frame', 2], ['mechanism', 1], ['iron_plate', 8]] });
mk2('furnace2', 'furnace', { model: M2.brickFurnace, glow: M2.brickFurnaceGlow, height: 2.2, smoke: [[-0.5, 3.75, -0.5]], name: 'Кирпичная печь', desc: 'Печь Mk II: на 70% быстрее.', speed: 1.7, price: 1200, craft: [['brick', 30], ['iron_plate', 6]] });

// ───────────── ЭПОХА ЭЛЕКТРИЧЕСТВА ─────────────
const E_BLUE = 0x3f6fae, E_DARK = 0x2e3a4a, GLASS_G = 0x7fd8a8, INS = 0xe8e2d4;
def({
  id: 'steam_gen', name: 'Паровой генератор', desc: 'Турбина на паре из паровой сети (6 пар/с) крутит динамо-машину: до 60 кВт в электросеть. Подключите к котлу паропроводом, к машинам — столбами.',
  cat: 'power', kind: 'gen', size: [2, 2], height: 2.2, price: 1800, craft: [['coil', 4], ['iron_plate', 8], ['copper_pipe', 4]], power: 'steam', steam: 6, kw: 60,
  smoke: [[-0.6, 2.5, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.3, 1.95, IRON_D);
    g.cyl(-0.45, 0.95, 0, 0.5, 1.0, COPPER, 10, 'x');            // турбина
    for (const x of [-0.85, -0.45, -0.05]) g.cyl(x, 0.95, 0, 0.53, 0.06, BRASS, 10, 'x');
    g.cyl(0.55, 0.95, 0, 0.58, 0.8, E_BLUE, 12, 'x');            // динамо
    for (const x of [0.3, 0.55, 0.8]) g.cyl(x, 0.95, 0, 0.6, 0.08, COPPER, 12, 'x');
    g.box(0.55, 0.3, 0, 0.9, 0.18, 1.0, IRON_D);
    for (const z of [-0.3, 0, 0.3]) { g.box(0.6, 1.55, z, 0.08, 0.3, 0.08, INS); g.box(0.6, 1.85, z, 0.12, 0.06, 0.12, INS); }
    g.cyl(-0.6, 0.3, -0.6, 0.1, 2.2, IRON_D, 6, 'y');
    g.box(-0.85, 0.3, 0.6, 0.3, 0.6, 0.3, COPPER);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.16, 0.25, IRON_L, 8, 'x'); for (let i = 0; i < 4; i++) g.box(0, 0, 0, 0.06, 0.08, 0.5, IRON, { rotX: i * Math.PI / 4 }); return g.build(); }, at: [1.05, 0.95, 0], axis: 'x', speed: 18 },
});
def({
  id: 'windmill', name: 'Ветряк', desc: 'Бесплатная энергия: до 25 кВт в зависимости от ветра (меняется со временем). На высоте ветер сильнее.',
  cat: 'power', kind: 'wind', size: [2, 2], height: 7, price: 1500, craft: [['iron_plate', 10], ['coil', 2], ['plank', 12]], kw: 25,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.7, 0.3, 1.7, STONE_D);
    g.box(0, 0.3, 0, 1.3, 0.12, 1.3, STONE);
    // решётчатая башня: четыре сходящиеся стойки, пояса и раскосы
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(x * 0.5, 0.4, z * 0.5, 0.13, 6.05, 0.13, IRON, { rotX: -z * 0.058, rotZ: x * 0.058 });
    for (let i = 0; i < 6; i++) {
      const y = 0.9 + i * 1.0, k = 0.5 - (y - 0.4) * 0.058, w = k * 2 + 0.12;
      for (const sgn of [-1, 1]) { g.box(0, y, sgn * k, w, 0.07, 0.07, IRON_D); g.box(sgn * k, y, 0, 0.07, 0.07, w, IRON_D); }
      if (i < 5) { const k2 = 0.5 - (y + 0.5 - 0.4) * 0.058; for (const sgn of [-1, 1]) { g.box(0, y + 0.02, sgn * k2, 0.05, 1.1, 0.05, IRON_D, { rotZ: (i % 2 ? 1 : -1) * 0.62 }); g.box(sgn * k2, y + 0.02, 0, 0.05, 1.1, 0.05, IRON_D, { rotX: (i % 2 ? 1 : -1) * 0.62 }); } }
    }
    g.box(0, 6.35, 0, 0.7, 0.12, 0.7, IRON_D);                      // площадка
    g.box(0, 6.47, -0.05, 0.56, 0.52, 1.1, E_DARK);                 // гондола
    g.box(0, 6.99, -0.05, 0.6, 0.06, 1.14, IRON);
    g.cyl(0, 6.75, 0.55, 0.14, 0.16, IRON_L, 8, 'z');
    g.box(0, 6.72, -1.0, 0.05, 0.1, 0.9, IRON);                     // балка хвоста
    g.box(0, 6.45, -1.6, 0.05, 0.75, 0.7, CLOTH, { taperZ: 0.5 });  // флюгер
    for (const x of [-0.29, 0.29]) g.box(x, 6.62, 0.1, 0.03, 0.14, 0.3, BRASS);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.2, 0.3, BRASS, 8, 'z'); g.cone(0, 0, 0.15, 0.2, 0.26, BRASS_D, 8); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), rz = a - Math.PI / 2; g.box(ca * 0.12, sa * 0.12, 0.06, 0.1, 2.9, 0.07, WOOD_D, { rotZ: rz }); g.box(ca * 0.7 - sa * 0.3, sa * 0.7 + ca * 0.3, 0.09, 0.52, 2.2, 0.03, CLOTH, { rotZ: rz }); for (let k = 0; k < 4; k++) { const r = 0.9 + k * 0.6; g.box(ca * r - sa * 0.3, sa * r + ca * 0.3, 0.075, 0.56, 0.05, 0.05, WOOD, { rotZ: rz }); } } return g.build(); }, at: [0, 6.75, 0.62], axis: 'z', speed: 2 },
});
def({
  id: 'battery', name: 'Аккумулятор', desc: 'Хранит 6000 кДж: заряжается излишками сети и отдаёт энергию, когда генераторам не хватает мощности (до 40 кВт).',
  cat: 'power', kind: 'battery', size: [2, 2], height: 1.6, price: 2400, craft: [['battery_cell', 12], ['copper_wire', 10], ['iron_plate', 6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.2, 1.9, IRON_D);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.box(-0.6 + i * 0.6, 0.2, -0.6 + j * 0.6, 0.46, 0.9, 0.46, GLASS_G); g.box(-0.6 + i * 0.6, 1.1, -0.6 + j * 0.6, 0.5, 0.08, 0.5, E_DARK); g.box(-0.6 + i * 0.6 + 0.12, 1.18, -0.6 + j * 0.6, 0.08, 0.1, 0.08, COPPER); }
    g.box(0, 1.3, 0, 1.7, 0.05, 0.1, COPPER); g.box(0, 1.3, 0, 0.1, 0.05, 1.7, COPPER);
    for (const x of [-0.95, 0.95]) g.box(x, 0.2, 0, 0.06, 1.2, 1.9, IRON);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.95, 0.9, 0.7, 0.04, 0.2, 0.2, 0x7fffa0); return g.build(); },
});
def({
  id: 'pole', name: 'Столб ЛЭП', desc: 'Соединяет электросеть: провод до других столбов на 9 клеток, питает постройки в радиусе 3 клеток. Электропостройки, касающиеся друг друга, тоже соединяются.',
  cat: 'power', kind: 'pole', size: [1, 1], height: 4.2, price: 30, craft: [['wood', 4], ['copper_wire', 2], ['insulator', 1]], reach: 9,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.26, 4.1, 0.26, WOOD_D, { taper: 0.75 });
    g.box(0, 3.6, 0, 1.2, 0.12, 0.14, WOOD);
    for (const x of [-0.5, 0, 0.5]) { g.box(x, 3.72, 0, 0.08, 0.2, 0.08, INS); g.box(x, 3.9, 0, 0.14, 0.06, 0.14, INS); }
    return g.build();
  },
});
def({
  id: 'pole_hv', name: 'Мачта высокого напряжения', desc: 'Стальная мачта: провод до 22 клеток. Питает постройки в радиусе 2 клеток.',
  cat: 'power', kind: 'pole', size: [1, 1], height: 8.5, price: 250, craft: [['iron_plate', 6], ['iron_rod', 6], ['insulator', 3], ['copper_wire', 6]], reach: 22,
  model: () => {
    const g = new GeoBuilder();
    for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) g.box(x, 0, z, 0.08, 8.2, 0.08, IRON, { rotX: -z * 0.08, rotZ: x * 0.08 });
    for (let i = 0; i < 8; i++) { const k = 1 - i * 0.09; g.box(0, 0.5 + i, 0, 0.75 * k, 0.05, 0.05, IRON_D, { rotZ: i % 2 ? 0.6 : -0.6 }); g.box(0, 0.5 + i, 0, 0.05, 0.05, 0.75 * k, IRON_D, { rotX: i % 2 ? 0.6 : -0.6 }); }
    g.box(0, 7.6, 0, 2.2, 0.12, 0.14, IRON_D);
    for (const x of [-0.95, 0, 0.95]) { g.box(x, 7.1, 0, 0.1, 0.5, 0.1, INS); }
    return g.build();
  },
});
def({
  id: 'elamp', name: 'Электрофонарь', desc: 'Яркий фонарь на 1 кВт. Горит ночью, если есть ток.',
  cat: 'power', kind: 'lamp', size: [1, 1], height: 3.2, price: 60, craft: [['bulb', 1], ['iron_rod', 2], ['copper_wire', 1]], power: 'elec', kw: 1,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.36, 0.16, 0.36, IRON_D);
    g.cyl(0, 0.16, 0, 0.06, 2.8, IRON_D, 6, 'y');
    g.box(0.25, 2.9, 0, 0.6, 0.06, 0.06, IRON_D);
    g.cone(0.5, 2.6, 0, 0.32, 0.3, IRON, 8, 0, 0.08);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.5, 2.5, 0, 0.24, 0.12, 0.24, 0xfff2c0); return g.build(); },
});

/** Mk III на электромоторе: тонировка «сталь+синий». */
const MK3: [number, number, number] = [0.78, 0.9, 1.3];
function mk3(id: string, base: string, extra: Partial<BDef>) {
  const b = BUILDINGS[base];
  def({ ...b, id, machine: b.machine ?? base, power: 'elec', steam: undefined, smoke: undefined, model: tint(b.model, MK3), glow: b.glow, spin: b.spin ? { ...b.spin, geo: tint(b.spin.geo, MK3), speed: b.spin.speed * 1.6 } : undefined, anims: b.anims?.map((a) => ({ ...a, geo: tint(a.geo, MK3), speed: a.speed * 1.6, moveSpeed: (a.moveSpeed ?? 2) * 1.6 })), slots: 3, ...extra });
}
mk3('arc_furnace', 'furnace', { model: M2.arcFurnace, glow: M2.arcGlow, anims: [M2.arcElectrodes], height: 2.4, name: 'Дуговая печь', desc: 'Электропечь Mk III: плавит в 2.5 раза быстрее, без топлива. 45 кВт.', kw: 45, speed: 2.5, price: 4500, craft: [['motor', 1], ['brick', 30], ['coil', 4], ['iron_plate', 8]] });
mk3('e_press', 'press', { model: M2.hydroPress, glow: M2.hydroGlow, anims: [M2.hydroRam], spin: undefined, height: 2.85, name: 'Электропресс', desc: 'Пресс Mk III: в 2.2 раза быстрее. 30 кВт.', kw: 30, speed: 2.2, price: 4200, craft: [['motor', 2], ['frame', 2], ['iron_plate', 6]] });
mk3('e_lathe', 'lathe', { model: M2.cncLathe, glow: M2.cncGlow, height: 1.8, name: 'Электростанок', desc: 'Токарный станок Mk III: в 2.2 раза быстрее. 30 кВт.', kw: 30, speed: 2.2, price: 4200, craft: [['motor', 2], ['frame', 1], ['iron_plate', 6], ['copper_wire', 6]] });
mk3('e_assembler', 'assembler', { model: M2.robotCell, glow: M2.robotGlow, anims: M2.robotArms, spin: undefined, height: 2.0, name: 'Электросборщик', desc: 'Сборочный стенд Mk III: в 2 раза быстрее. 60 кВт.', kw: 60, speed: 2, price: 7500, craft: [['motor', 3], ['frame', 3], ['relay', 2], ['iron_plate', 10]] });
mk3('e_drill', 'drill', { model: M2.rigDrill, glow: M2.rigGlow, height: 3.6, name: 'Электробур', desc: 'Бур Mk III: в 3 раза быстрее парового. 50 кВт.', kw: 50, speed: 3, price: 6000, craft: [['motor', 2], ['frame', 2], ['mechanism', 1], ['iron_plate', 8]] });
mk3('belt3', 'belt', { name: 'Конвейер Mk III', desc: 'Лента на электромоторах: 4 клетки/с. Электричество не нужно — моторы питаются от общей шины.', belt: 4, price: 60, craft: [['iron_plate', 1], ['copper_wire', 1], ['plank', 1]], power: undefined, kw: undefined });

// ───────────── ЛОГИКА ─────────────
function logicBox(top: number, face: (g: GeoBuilder) => void) {
  return () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.8, 0.15, 0.8, IRON_D);
    g.box(0, 0.15, 0, 0.62, 0.62, 0.62, top);
    g.box(0, 0.77, 0, 0.66, 0.06, 0.66, E_DARK);
    face(g);
    return g.build();
  };
}
const lampGlow = () => { const g = new GeoBuilder(); g.box(0, 0.83, 0, 0.18, 0.12, 0.18, 0x7fff90); return g.build(); };
def({ id: 'lever', name: 'Рычаг', desc: 'Ручной переключатель: F — включить/выключить. Источник сигнала.', cat: 'logic', kind: 'logic', logic: 'lever', size: [1, 1], height: 1.1, price: 40, craft: [['relay', 1], ['iron_rod', 1]],
  model: logicBox(0x6a6f78, (g) => { g.box(0, 0.83, 0, 0.12, 0.5, 0.12, RED, { rotX: 0.5 }); g.box(0, 0.5, 0.32, 0.3, 0.2, 0.04, BRASS); }), glow: lampGlow });
def({ id: 'gate', name: 'Логический вентиль', desc: 'И / ИЛИ / НЕ / ИСКЛ. ИЛИ над двумя входами (A и B). Режим — в окне (F).', cat: 'logic', kind: 'logic', logic: 'gate', size: [1, 1], height: 1, price: 80, craft: [['relay', 2], ['copper_wire', 2]],
  model: logicBox(0x3f6fae, (g) => { g.box(-0.15, 0.4, 0.32, 0.12, 0.12, 0.04, BRASS); g.box(0.15, 0.4, 0.32, 0.12, 0.12, 0.04, BRASS); g.box(0, 0.6, 0.32, 0.4, 0.06, 0.04, INS); }), glow: lampGlow });
def({ id: 'sensor', name: 'Датчик склада', desc: 'Смотрит в постройку перед собой (ящик, машину, барак) и включается, когда количество выбранного предмета больше/меньше порога.', cat: 'logic', kind: 'logic', logic: 'sensor', size: [1, 1], height: 1, price: 70, craft: [['relay', 1], ['copper_wire', 2], ['iron_plate', 1]],
  model: logicBox(0x4f8a5f, (g) => { g.cyl(0, 0.46, 0.32, 0.14, 0.08, BRASS, 8, 'z'); g.cyl(0, 0.46, 0.36, 0.08, 0.04, 0x2a2a30, 8, 'z'); }), glow: lampGlow });
def({ id: 'beltsensor', name: 'Датчик ленты', desc: 'Смотрит на конвейер перед собой: включается, пока на нём есть предметы (или выбранный предмет).', cat: 'logic', kind: 'logic', logic: 'beltsensor', size: [1, 1], height: 1, price: 60, craft: [['relay', 1], ['copper_wire', 1]],
  model: logicBox(0x8a6a3a, (g) => { g.box(0, 0.4, 0.32, 0.3, 0.1, 0.04, 0xff5a3c); }), glow: lampGlow });
def({ id: 'timer', name: 'Таймер', desc: 'Периодический сигнал: включён N секунд каждые M секунд.', cat: 'logic', kind: 'logic', logic: 'timer', size: [1, 1], height: 1, price: 70, craft: [['relay', 1], ['gear', 1]],
  model: logicBox(0x8a4a6a, (g) => { g.cyl(0, 0.46, 0.32, 0.2, 0.04, INS, 12, 'z'); g.box(0, 0.46, 0.35, 0.03, 0.14, 0.02, 0x222222); }), glow: lampGlow });
def({ id: 'counter', name: 'Счётчик', desc: 'Считает включения входа A; когда счёт достигает N — включается. Вход B сбрасывает счёт.', cat: 'logic', kind: 'logic', logic: 'counter', size: [1, 1], height: 1, price: 90, craft: [['relay', 2], ['gear', 1]],
  model: logicBox(0x5a5a8a, (g) => { for (let i = 0; i < 3; i++) g.box(-0.16 + i * 0.16, 0.38, 0.32, 0.12, 0.18, 0.04, INS); }), glow: lampGlow });
def({ id: 'controller', name: 'Программируемый контроллер', desc: 'До 4 входов (A–D) и программа из визуальных блоков: «ЕСЛИ A ВКЛ И B ВЫКЛ ТО ВКЛ». Правила проверяются сверху вниз.', cat: 'logic', kind: 'logic', logic: 'controller', size: [1, 1], height: 1.3, price: 400, craft: [['relay', 6], ['copper_wire', 8], ['iron_plate', 2]],
  model: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.85, 0.15, 0.85, IRON_D); g.box(0, 0.15, -0.05, 0.75, 1.0, 0.6, E_DARK); g.box(0, 0.5, 0.26, 0.6, 0.5, 0.04, 0x1a3a2a); for (let i = 0; i < 4; i++) g.box(-0.24 + i * 0.16, 0.3, 0.27, 0.08, 0.08, 0.04, [RED, 0x5fcf7a, 0x58a8f0, BRASS][i]); g.box(0, 1.15, -0.05, 0.8, 0.06, 0.65, IRON); return g.build(); },
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.6, 0.27, 0.5, 0.3, 0.03, 0x7fff90); return g.build(); } });
def({ id: 'link', name: 'Сигнальный провод', desc: 'Инструмент: ЛКМ по источнику сигнала (рычаг, датчик, вентиль, таймер, счётчик), затем ЛКМ по цели. Цель — любая машина, лента, генератор, лампа (вкл/выкл) или вход вентиля. ПКМ по цели — убрать её связи.', cat: 'logic', kind: 'link', size: [1, 1], height: 0.1, price: 0, craft: [],
  model: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.3, 0.05, 0.3, RED); return g.build(); } });

// ───────────── НЕФТЬ, ХИМИЯ, ЭКОЛОГИЯ ─────────────
const STEEL_P = 0x8a929c, OIL_BLACK = 0x2a2a30, YEL = 0xd8b030;
def({
  id: 'fpipe', name: 'Трубопровод', desc: 'Соединяет насосы, цистерны и машины с жидкостями. В одной сети течёт только одна жидкость — разные сети не соединяйте. Вход жидкости у машины — сзади (синяя стрелка), выход — спереди.',
  cat: 'fluids', kind: 'fpipe', size: [1, 1], height: 0.8, price: 15, craft: [['iron_plate', 1]], tankCap: 50,
  model: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.14, 0.4, 0.14, IRON_D); g.box(0, 0, 0, 0.34, 0.06, 0.34, IRON_D); g.cyl(0, 0.38, 0, 0.2, 0.36, STEEL_P, 8, 'y'); g.cyl(0, 0.36, 0, 0.23, 0.05, IRON_D, 8, 'y'); g.cyl(0, 0.72, 0, 0.23, 0.05, IRON_D, 8, 'y'); return g.build(); },
});
def({
  id: 'tank', name: 'Цистерна', desc: 'Хранит 4000 л жидкости. Часть трубопроводной сети.',
  cat: 'fluids', kind: 'tank', size: [2, 2], height: 3, price: 600, craft: [['iron_plate', 16], ['iron_rod', 4]], tankCap: 4000,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.2, 1.9, STONE_D);
    for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) g.box(x, 0.2, z, 0.12, 0.6, 0.12, IRON_D);
    g.cyl(0, 0.6, 0, 0.92, 2.1, STEEL_P, 14, 'y');
    for (const y of [0.9, 1.6, 2.3]) g.cyl(0, y, 0, 0.95, 0.08, IRON_D, 14, 'y');
    g.cone(0, 2.7, 0, 0.92, 0.35, IRON, 14);
    g.box(0.9, 0.6, 0, 0.05, 2.2, 0.3, IRON_D); for (let i = 0; i < 7; i++) g.box(0.95, 0.75 + i * 0.3, 0, 0.04, 0.04, 0.3, IRON);
    g.box(-0.6, 1.2, 0.72, 0.5, 0.3, 0.05, YEL);
    return g.build();
  },
});
def({
  id: 'water_pump', name: 'Водяной насос', desc: 'Ставится у воды (хотя бы одна клетка рядом — вода). Качает 60 л/с в трубопровод перед собой. 10 кВт.',
  cat: 'fluids', kind: 'pump', size: [2, 2], height: 1.8, price: 900, craft: [['motor', 1], ['iron_plate', 6], ['copper_pipe', 2]], power: 'elec', kw: 10, pump: ['water', 60], outI: 1,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.3, 1.9, STONE_D);
    g.cyl(-0.3, 0.3, -0.3, 0.55, 0.9, 0x3f6fae, 10, 'y'); g.cyl(-0.3, 1.2, -0.3, 0.6, 0.08, IRON_D, 10, 'y');
    g.box(0.5, 0.3, 0.2, 0.6, 0.7, 0.8, E_BLUE);
    g.cyl(-0.3, -0.6, -0.3, 0.16, 0.9, STEEL_P, 8, 'y');
    g.cyl(0.5, 0.6, 0.75, 0.16, 0.6, STEEL_P, 8, 'z');
    g.box(0.5, 1.0, 0.2, 0.4, 0.3, 0.4, COPPER);
    return g.build();
  },
  spin: { geo: flywheel, at: [-1.0, 0.75, 0.2], axis: 'x', speed: 6 },
});
def({
  id: 'oil_rig', name: 'Нефтевышка', desc: 'Качалка на нефтяной залежи (тёмные маслянистые пятна в пустыне и на солончаках): до 24 л/с нефти, зависит от клеток залежи. 30 кВт.',
  cat: 'fluids', kind: 'pump', size: [2, 2], height: 3.4, price: 3500, craft: [['motor', 2], ['frame', 2], ['iron_plate', 10], ['copper_pipe', 4]], power: 'elec', kw: 30, pump: ['crude', 24], outI: 1, smog: 0.3,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.2, 1.95, STONE_D);                      // бетонная плита
    g.box(0, 0.2, 0, 1.8, 0.1, 0.5, IRON_D);                        // рама
    // стойка балансира (A-образная): две пары сходящихся ног
    for (const z of [-0.26, 0.26]) for (const sx of [-1, 1]) g.box(0.1 + sx * 0.42, 0.3, z, 0.12, 2.3, 0.12, IRON, { rotZ: sx * 0.18 });
    for (const z of [-0.26, 0.26]) g.box(0.1, 1.3, z, 0.6, 0.08, 0.08, IRON_D);
    g.box(0.1, 2.5, 0, 0.3, 0.16, 0.74, IRON_D);                    // опорная подушка
    g.cyl(0.1, 2.72, 0, 0.09, 0.8, BRASS, 8, 'z', 0);               // ось качания
    // устье скважины
    g.cyl(-0.72, 0.2, 0, 0.16, 0.5, STEEL_P, 8, 'y'); g.cyl(-0.72, 0.7, 0, 0.21, 0.08, IRON_D, 8, 'y');
    g.cyl(-0.72, 0.78, 0, 0.07, 0.5, IRON_L, 6, 'y');               // полированный шток
    g.cyl(-0.72, 0.5, 0.3, 0.07, 0.5, STEEL_P, 6, 'z'); g.box(-0.72, 0.4, 0.62, 0.22, 0.22, 0.14, YEL);   // задвижка
    g.cyl(-0.9, 0.52, 0, 0.06, 0.06, RED, 8, 'x');
    // двигатель и редуктор
    g.box(0.68, 0.3, 0, 0.5, 0.62, 0.66, E_DARK); g.box(0.68, 0.92, 0, 0.54, 0.06, 0.7, IRON);
    for (let i = 0; i < 4; i++) g.box(0.94, 0.4 + i * 0.12, 0, 0.02, 0.05, 0.5, IRON_D);
    g.cyl(0.68, 0.62, 0.42, 0.24, 0.1, IRON_D, 10, 'z', 0); g.cyl(0.68, 0.62, 0.46, 0.09, 0.06, BRASS, 8, 'z', 0);   // кривошип
    g.box(-0.2, 0.3, -0.75, 0.5, 0.4, 0.3, E_DARK); g.box(-0.2, 0.7, -0.75, 0.3, 0.26, 0.2, YEL);        // щит управления
    for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) g.box(x, 0.2, z, 0.08, 0.7, 0.08, YEL);     // ограждение
    for (const z of [-0.9, 0.9]) g.box(0, 0.78, z, 1.88, 0.06, 0.06, YEL);
    g.box(0.9, 0.78, 0, 0.06, 0.06, 1.88, YEL);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.box(-0.05, -0.02, 0, 2.3, 0.24, 0.22, YEL); g.box(-0.05, 0.22, 0, 2.3, 0.04, 0.26, IRON_D); g.box(-1.28, -0.5, 0, 0.3, 0.9, 0.3, OIL_BLACK, { taper: 0.75 }); g.box(-1.42, -0.5, 0, 0.06, 0.9, 0.32, YEL); g.box(1.0, -0.3, 0, 0.5, 0.34, 0.36, IRON_D); g.box(0.86, -1.9, 0.3, 0.06, 1.9, 0.06, IRON_L); g.box(0, -0.12, 0, 0.3, 0.14, 0.4, IRON_D); return g.build(); }, at: [0.1, 2.72, 0], axis: 'z', speed: 1.6, rock: 0.26 },
});
def({
  id: 'refinery', name: 'Нефтеперерабатывающий завод', desc: 'Перегоняет нефть (вход сзади) в топливо или смазку (выход жидкости спереди) и гудрон (на конвейер). 60 кВт.',
  cat: 'fluids', kind: 'machine', size: [3, 3], height: 5, price: 9000, craft: [['frame', 4], ['motor', 2], ['iron_plate', 20], ['copper_pipe', 8]], power: 'elec', kw: 60, outI: 1, smog: 1.2,
  smoke: [[1.0, 5.4, -1.0]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.95, 0.25, 2.95, STONE_D);
    g.box(0, 0.25, 0, 2.8, 0.06, 2.8, STONE);
    // ректификационная колонна с площадками обслуживания и лестницей
    g.cyl(-0.65, 0.3, -0.55, 0.58, 0.2, IRON_D, 12, 'y');
    g.cyl(-0.65, 0.5, -0.55, 0.52, 3.9, STEEL_P, 12, 'y');
    g.cone(-0.65, 4.4, -0.55, 0.52, 0.34, STEEL_P, 12, Math.PI / 12, 0.14);
    g.cyl(-0.65, 4.74, -0.55, 0.1, 0.3, IRON_L, 8, 'y');
    for (let i = 0; i < 5; i++) g.cyl(-0.65, 0.95 + i * 0.74, -0.55, 0.56, 0.07, IRON_D, 12, 'y');
    for (const y of [1.9, 3.4]) { g.cyl(-0.65, y, -0.55, 0.84, 0.05, IRON_D, 12, 'y'); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.box(-0.65 + Math.cos(a) * 0.8, y + 0.05, -0.55 + Math.sin(a) * 0.8, 0.04, 0.4, 0.04, YEL); } g.cyl(-0.65, y + 0.45, -0.55, 0.82, 0.04, YEL, 12, 'y'); }
    g.box(-0.65, 0.3, 0.06, 0.26, 4.0, 0.04, IRON);                                            // лестница
    for (let i = 0; i < 13; i++) g.box(-0.65, 0.5 + i * 0.3, 0.08, 0.3, 0.04, 0.05, IRON_L);
    // вторая колонна и теплообменник
    g.cyl(0.62, 0.3, -0.7, 0.4, 2.7, 0xb8b0a0, 10, 'y'); g.cone(0.62, 3.0, -0.7, 0.4, 0.26, 0xb8b0a0, 10, Math.PI / 10, 0.1);
    for (let i = 0; i < 3; i++) g.cyl(0.62, 0.9 + i * 0.8, -0.7, 0.43, 0.06, IRON_D, 10, 'y');
    g.cyl(0, 2.6, -0.62, 0.1, 1.3, COPPER, 8, 'x'); g.cyl(0, 1.4, -0.62, 0.08, 1.3, COPPER, 8, 'x');   // перемычки
    g.cyl(0.62, 3.26, -0.7, 0.07, 0.5, COPPER, 6, 'y'); g.cyl(0.9, 3.7, -0.85, 0.07, 0.66, COPPER, 6, 'x');
    // факельная труба на растяжках
    g.cyl(1.1, 0.3, -1.1, 0.14, 4.9, OIL_BLACK, 8, 'y'); g.cyl(1.1, 5.0, -1.1, 0.2, 0.25, IRON_D, 8, 'y');
    g.box(1.1, 0.3, -1.1, 0.5, 0.2, 0.5, IRON_D);
    // насосная и печь подогрева
    g.box(0.75, 0.3, 0.65, 1.3, 1.0, 1.2, E_DARK); g.box(0.75, 1.3, 0.65, 1.36, 0.08, 1.26, IRON);
    for (let i = 0; i < 5; i++) g.box(0.75, 0.45 + i * 0.16, 1.26, 0.9, 0.06, 0.02, IRON_D);
    g.box(1.2, 1.38, 0.3, 0.26, 0.9, 0.26, BRICK_D); g.box(1.2, 2.28, 0.3, 0.34, 0.08, 0.34, IRON_D);
    g.box(0.35, 0.75, 1.27, 0.26, 0.3, 0.03, YEL); g.cyl(0.9, 1.1, 1.27, 0.1, 0.04, INS, 8, 'z');      // щиток, манометр
    // горизонтальная ёмкость продукта
    g.cyl(-0.75, 0.75, 0.85, 0.38, 1.3, STEEL_P, 10, 'x'); for (const x of [-1.2, -0.3]) { g.box(x, 0.3, 0.85, 0.12, 0.3, 0.6, IRON_D); g.cyl(x, 0.75, 0.85, 0.4, 0.06, IRON_D, 10, 'x'); }
    g.cyl(-0.75, 1.13, 0.85, 0.08, 0.3, COPPER, 6, 'y'); g.cyl(-0.72, 1.4, 0.4, 0.07, 0.9, COPPER, 6, 'z');
    // трубная эстакада вдоль фасада
    for (const x of [-1.3, -0.1]) g.box(x, 0.3, 1.32, 0.08, 1.5, 0.08, IRON);
    g.box(-0.7, 1.74, 1.32, 1.4, 0.06, 0.14, IRON); g.cyl(-0.7, 1.86, 1.28, 0.06, 1.4, YEL, 6, 'x'); g.cyl(-0.7, 1.86, 1.38, 0.06, 1.4, COPPER, 6, 'x');
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.cyl(1.0, 5.25, -1.0, 0.1, 0.25, 0xff8a3a, 6, 'y'); return g.build(); },
});
def({
  id: 'chem', name: 'Химический завод', desc: 'Пластик, сера, кислота, резина, печатные платы, фильтры. Жидкость входит сзади, выходит спереди; предметы — как у обычных машин. 40 кВт.',
  cat: 'fluids', kind: 'machine', size: [2, 2], height: 2.8, price: 6000, craft: [['frame', 2], ['motor', 1], ['copper_pipe', 6], ['iron_plate', 10]], power: 'elec', kw: 40, outI: 1, smog: 0.8,
  smoke: [[-0.6, 3.0, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.25, 1.95, STONE_D);
    g.cyl(-0.45, 0.25, 0.2, 0.42, 1.6, 0xa8d0b8, 10, 'y'); g.cone(-0.45, 1.85, 0.2, 0.42, 0.3, STEEL_P, 10);
    g.cyl(0.5, 0.25, 0.3, 0.32, 1.2, 0xd8c070, 10, 'y'); g.cone(0.5, 1.45, 0.3, 0.32, 0.25, STEEL_P, 10);
    g.cyl(-0.6, 0.25, -0.6, 0.12, 2.6, IRON_D, 6, 'y');
    g.box(0.45, 0.25, -0.55, 0.8, 0.8, 0.6, E_DARK);
    g.cyl(0, 1.2, 0.25, 0.08, 1.0, COPPER, 6, 'x');
    return g.build();
  },
});
def({
  id: 'diesel_gen', name: 'Дизельный генератор', desc: 'Сжигает топливо из трубопровода (2 л/с, вход сзади) и даёт 120 кВт. Сильно дымит.',
  cat: 'power', kind: 'gen', size: [2, 2], height: 1.8, price: 5000, craft: [['motor', 2], ['frame', 1], ['iron_plate', 8], ['copper_wire', 10]], kw: 120, fuelFluid: ['fuel', 2], smog: 1.5,
  smoke: [[0.6, 2.2, -0.6], [0.3, 2.2, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.95, 0.25, 1.95, IRON_D);
    g.box(-0.3, 0.25, 0, 1.1, 0.95, 1.5, 0x8a3a2a);
    for (let i = 0; i < 5; i++) g.box(-0.3, 0.4 + i * 0.16, 0.76, 1.0, 0.06, 0.02, IRON_D);
    g.cyl(0.55, 0.75, 0, 0.45, 0.6, E_BLUE, 12, 'x');
    for (const x of [0.6, 0.3]) g.cyl(x, 1.2, -0.6, 0.08, 0.9, IRON_D, 6, 'y');
    g.box(-0.3, 1.2, 0, 0.9, 0.12, 1.2, IRON_D);
    return g.build();
  },
});
def({
  id: 'scrubber', name: 'Очиститель воздуха', desc: 'Вытягивает загрязнение из своего района (3 ед/с), расходуя угольные фильтры (1 на 30 с). 20 кВт.',
  cat: 'power', kind: 'scrubber', size: [2, 2], height: 3, price: 4000, craft: [['motor', 1], ['iron_plate', 10], ['filter', 6]], power: 'elec', kw: 20,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.9, 0.2, 1.9, STONE_D);
    g.box(0, 0.2, 0, 1.6, 2.0, 1.6, 0x6a8a7a, { taper: 0.85 });
    for (let i = 0; i < 6; i++) g.box(0, 0.4 + i * 0.3, 0.75, 1.3, 0.06, 0.04, IRON_D);
    g.cyl(0, 2.2, 0, 0.6, 0.6, STEEL_P, 10, 'y');
    g.cyl(0, 2.75, 0, 0.66, 0.06, IRON_D, 10, 'y');
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); for (let i = 0; i < 4; i++) g.box(0, 0, 0, 1.0, 0.04, 0.16, IRON_L, { rotY: i * Math.PI / 4 }); g.cyl(0, -0.02, 0, 0.1, 0.08, IRON_D, 6, 'y'); return g.build(); }, at: [0, 2.85, 0], axis: 'y', speed: 8 },
});
// дым и выбросы существующих машин (ед./с при работе)

// ═════ оборона (этап 4) ═════
const YEL_STRIPE = 0xd8b030;
const turretBase = (g: GeoBuilder, col: number) => {
  g.box(0, 0, 0, 0.94, 0.16, 0.94, STONE_D);
  g.box(0, 0.16, 0, 0.78, 0.5, 0.78, col, { taper: 0.82 });
  for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) g.box(x, 0.16, z, 0.1, 0.42, 0.1, IRON_D);
  g.cyl(0, 0.66, 0, 0.34, 0.12, IRON_D, 10, 'y');
};
def({
  id: 'wall_wood', name: 'Частокол', desc: 'Заострённые брёвна. Существа не могут пройти и начинают ломать стену — выигрывайте время для турелей.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.2, price: 12, craft: [['wood', 3]], hp: 160,
  model: () => {
    const g = new GeoBuilder();
    for (const x of [-0.33, 0, 0.33]) { const h = 1.9 + ((x * 10) % 3) * 0.06; g.box(x, 0, 0, 0.3, h, 0.3, WOOD, { taper: 0.95 }); g.cone(x, h, 0, 0.17, 0.34, WOOD_D, 4, Math.PI / 4); }
    for (const y of [0.5, 1.35]) g.box(0, y, 0.15, 1.0, 0.1, 0.06, WOOD_D);
    for (const y of [0.5, 1.35]) g.box(0, y, -0.15, 1.0, 0.1, 0.06, WOOD_D);
    return g.build();
  },
});
def({
  id: 'wall_gate', name: 'Ворота', desc: 'Проход в стене: игрок и рабочие проходят свободно, существа — нет.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.4, price: 30, craft: [['plank', 6], ['iron_rod', 2]], hp: 260, gate: true,
  model: () => {
    const g = new GeoBuilder();
    for (const x of [-0.44, 0.44]) { g.box(x, 0, 0, 0.14, 2.4, 0.3, WOOD_D); g.cone(x, 2.4, 0, 0.11, 0.2, WOOD_D, 4, Math.PI / 4); }
    g.box(0, 2.08, 0, 0.98, 0.14, 0.24, WOOD_D);
    for (const x of [-0.22, 0.22]) {
      g.box(x, 0.08, 0.02, 0.36, 1.8, 0.08, PLANK);
      for (const y of [0.35, 1.45]) g.box(x, y, 0.07, 0.38, 0.08, 0.03, IRON_D);
      g.box(x, 0.4, 0.07, 0.05, 1.0, 0.03, WOOD, { rotZ: x > 0 ? 0.42 : -0.42 });
    }
    g.box(0.05, 0.95, 0.09, 0.05, 0.16, 0.04, BRASS);
    return g.build();
  },
});
def({
  id: 'wall_stone', name: 'Каменная стена', desc: 'Тёсаный камень на растворе. Втрое прочнее частокола.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.4, price: 40, craft: [['stone_brick', 4]], hp: 480,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.0, 0.3, 0.62, STONE_D);
    for (let r = 0; r < 4; r++) {
      const y = 0.3 + r * 0.46;
      const cuts = r % 2 ? [[-0.5, -0.25], [-0.25, 0.25], [0.25, 0.5]] : [[-0.5, 0], [0, 0.5]];
      cuts.forEach(([a, b], k) => g.box((a + b) / 2, y, 0, b - a - 0.04, 0.42, 0.52, (r + k) % 2 ? STONE : STONE_L, { shade: 0.94 + ((r * 3 + k * 5) % 3) * 0.05 }));
    }
    for (const x of [-0.3, 0.3]) g.box(x, 2.14, 0, 0.32, 0.3, 0.56, STONE);
    return g.build();
  },
});
def({
  id: 'wall_steel', name: 'Стальная стена', desc: 'Клёпаные стальные листы на каркасе. Самая прочная стена.', cat: 'defense', kind: 'wall', size: [1, 1], height: 2.6, price: 160, craft: [['iron_plate', 4], ['iron_rod', 2]], hp: 1100,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.0, 0.2, 0.5, IRON_D);
    g.box(0, 0.2, 0, 0.98, 2.2, 0.32, IRON);
    for (const z of [0.17, -0.17]) { for (const y of [0.5, 1.3, 2.1]) rivetsRow(g, -0.4, 0.4, y, z, 5); g.box(0, 1.2, z, 0.98, 0.06, 0.03, IRON_D); }
    for (const x of [-0.47, 0.47]) g.box(x, 0.2, 0, 0.08, 2.35, 0.4, IRON_D);
    g.box(0, 2.4, 0, 1.0, 0.16, 0.42, IRON_D); g.box(0, 2.56, 0, 0.8, 0.06, 0.2, YEL_STRIPE);
    return g.build();
  },
});
def({
  id: 'turret_steam', name: 'Паровая турель', desc: 'Сама находит существ и стреляет пулями (до 18 м). Пули подавайте конвейером или вручную; нужен пар.', cat: 'defense', kind: 'turret', size: [1, 1], height: 1.9, price: 900, craft: [['iron_plate', 6], ['copper_pipe', 3], ['gear', 2]], power: 'steam', steam: 1, hp: 320,
  turret: { ammo: 'bullet', range: 18, dmg: 22, cd: 1.1 },
  model: () => { const g = new GeoBuilder(); turretBase(g, BRASS_D); g.cyl(0.3, 0.16, 0.3, 0.1, 0.4, COPPER, 8, 'y'); return g.build(); },
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.52, 0.38, 0.6, BRASS); g.box(0, 0.38, -0.05, 0.4, 0.1, 0.4, BRASS_D); g.cyl(0, 0.2, 0.55, 0.07, 0.75, IRON_D, 8, 'z'); g.cyl(0, 0.2, 0.92, 0.09, 0.08, IRON, 8, 'z'); g.cyl(-0.22, 0.12, -0.1, 0.1, 0.3, COPPER, 8, 'y'); g.box(0.27, 0.12, 0.05, 0.04, 0.12, 0.2, IRON_D); g.cyl(0, 0.2, 0.05, 0.12, 0.12, IRON_D, 8, 'x'); return g.build(); }, at: [0, 0.78, 0], axis: 'y', speed: 0 },
});
def({
  id: 'turret_elec', name: 'Пулемётная турель', desc: 'Электропривод, быстрая стрельба патронами, дальность 26 м. 6 кВт.', cat: 'defense', kind: 'turret', size: [1, 1], height: 2, price: 2800, craft: [['iron_plate', 8], ['motor', 1], ['gear', 2]], power: 'elec', kw: 6, hp: 520,
  turret: { ammo: 'cartridge', range: 26, dmg: 30, cd: 0.35 },
  model: () => { const g = new GeoBuilder(); turretBase(g, E_DARK); g.box(0.3, 0.2, 0.3, 0.16, 0.24, 0.12, YEL_STRIPE); return g.build(); },
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.56, 0.4, 0.62, E_DARK); g.box(0, 0.4, -0.08, 0.44, 0.08, 0.4, IRON); for (const x of [-0.09, 0.09]) g.cyl(x, 0.2, 0.62, 0.05, 0.8, IRON_D, 6, 'z'); g.box(0, 0.08, 0.36, 0.3, 0.26, 0.18, IRON_D); g.box(0.3, 0.1, -0.05, 0.08, 0.22, 0.34, YEL_STRIPE); return g.build(); }, at: [0, 0.78, 0], axis: 'y', speed: 0 },
});
def({
  id: 'tesla', name: 'Катушка Теслы', desc: 'Молния бьёт до 3 существ в радиусе 12 м. Не нужны патроны, но потребляет 40 кВт.', cat: 'defense', kind: 'turret', size: [1, 1], height: 3.2, price: 5000, craft: [['coil', 6], ['insulator', 4], ['copper_plate', 6], ['frame', 1]], power: 'elec', kw: 40, hp: 420,
  turret: { range: 12, dmg: 26, cd: 1.4, chain: 3 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.94, 0.2, 0.94, STONE_D);
    g.cyl(0, 0.2, 0, 0.36, 0.3, E_DARK, 10, 'y');
    for (let i = 0; i < 5; i++) g.cyl(0, 0.5 + i * 0.32, 0, 0.2 - i * 0.012, 0.16, INS, 10, 'y');
    for (let i = 0; i < 5; i++) g.cyl(0, 0.66 + i * 0.32, 0, 0.13, 0.16, COPPER, 10, 'y');
    g.cyl(0, 2.3, 0, 0.12, 0.3, COPPER, 8, 'y');
    for (const [x, z] of [[-0.38, 0], [0.38, 0], [0, 0.38], [0, -0.38]]) g.box(x, 0.2, z, 0.08, 0.5, 0.08, IRON_D);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.cyl(0, 2.6, 0, 0.42, 0.5, 0x9fe8ff, 12, 'y'); g.cyl(0, 2.66, 0, 0.5, 0.38, 0xd8f6ff, 12, 'y'); return g.build(); },
});


// ═════ транспорт (этап 5) ═════
const RAIL_C = 0x8a8e96, TIE = 0x6b4426;
/** «Рука» рельса от центра клетки к соседу (по +z), для автосоединения как у труб. */
export function railArm(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (const x of [-0.26, 0.26]) { g.box(x, 0.1, 0.25, 0.07, 0.09, 0.52, RAIL_C); g.box(x, 0.17, 0.25, 0.1, 0.03, 0.52, 0xb8bcc4); }
  g.box(0, 0.02, 0.38, 0.82, 0.08, 0.16, TIE);
  return g.build();
}
def({
  id: 'rail', name: 'Рельсы', desc: 'Железная дорога. Протягивается как конвейер; сама соединяется со соседними рельсами и станциями (повороты и развилки).', cat: 'transport', kind: 'rail', size: [1, 1], height: 0.2, price: 30, craft: [['rail_part', 1]], hp: 80,
  model: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.98, 0.04, 0.98, 0x7a6a56); g.box(0, 0.02, 0, 0.82, 0.08, 0.16, TIE); g.box(0, 0.02, 0, 0.16, 0.08, 0.82, TIE); for (let i = 0; i < 6; i++) g.box((i - 2.5) * 0.16, 0.04, (i % 2 - 0.5) * 0.3, 0.08, 0.04, 0.08, 0x5a5650); return g.build(); },
});
def({
  id: 'station', name: 'Станция', desc: 'Остановка поезда на путях (рельс проходит сквозь станцию). Склад на 800 предметов; режим «Погрузка» — поезд забирает груз, «Разгрузка» — оставляет. Конвейеры подключаются сбоку.', cat: 'transport', kind: 'station', size: [1, 1], height: 2.6, price: 600, craft: [['plank', 12], ['iron_plate', 4], ['rail_part', 1]], hp: 220,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.98, 0.04, 0.98, 0x7a6a56);
    g.box(0.62, 0, 0, 0.36, 0.45, 0.98, STONE);                         // платформа
    g.box(0.62, 0.45, 0, 0.38, 0.05, 1.0, STONE_D);
    for (const z of [-0.42, 0.42]) g.box(0.66, 0.45, z, 0.08, 1.9, 0.08, WOOD_D);
    g.box(0.45, 2.3, 0, 0.9, 0.1, 1.15, 0x8a3a2a, { rotZ: -0.18 });    // навес
    g.box(0.68, 1.55, 0, 0.04, 0.38, 0.62, CLOTH); g.box(0.66, 1.62, 0, 0.05, 0.2, 0.5, 0x2c4a6a); // вывеска
    g.box(0.74, 0.5, -0.25, 0.22, 0.3, 0.22, PLANK);                    // ящики
    g.box(0.74, 0.5, 0.2, 0.2, 0.22, 0.24, PLANK, { shade: 0.85 });
    return g.build();
  },
});
def({
  id: 'locomotive', name: 'Паровоз', desc: 'Ставится на рельсы. Сам ездит по кругу между всеми станциями своей сети с двумя вагонами (по 400 предметов). Содержание — $3/мин.', cat: 'transport', kind: 'vehicle', vehicle: 'train', size: [1, 1], height: 2, price: 4000, craft: [['boiler_unit', 2], ['frame', 3], ['iron_plate', 10], ['gear', 4]],
  model: () => trainModel('loco'),
});
def({
  id: 'steamcar', name: 'Паромобиль', desc: 'Личный транспорт на угле: ~13 м/с. F — сесть/выйти, W/S — газ/тормоз, A/D — руль. Топливо (уголь, дрова) берётся из инвентаря.', cat: 'transport', kind: 'vehicle', vehicle: 'steamcar', size: [2, 3], height: 2, price: 1200, craft: [['plank', 10], ['iron_plate', 6], ['boiler_unit', 1], ['gear', 2]],
  model: () => carModel('steamcar'),
});
def({
  id: 'jeep', name: 'Джип', desc: 'Внедорожник: ~22 м/с. Топливо — канистры из инвентаря (1 канистра = 90 с езды).', cat: 'transport', kind: 'vehicle', vehicle: 'jeep', size: [2, 3], height: 2, price: 5000, craft: [['motor', 2], ['iron_plate', 10], ['rubber', 4], ['frame', 1]],
  model: () => carModel('jeep'),
});
def({
  id: 'truck', name: 'Грузовик', desc: 'Сам ездит по кругу между всеми автобазами в радиусе 500 м, кузов на 300 предметов. Ездит напрямик (по бездорожью и вброд). Содержание — $2/мин.', cat: 'transport', kind: 'vehicle', vehicle: 'truck', size: [2, 3], height: 2.4, price: 6000, craft: [['motor', 2], ['iron_plate', 12], ['rubber', 6], ['frame', 2]],
  model: () => carModel('truck'),
});
def({
  id: 'truck_depot', name: 'Автобаза', desc: 'Остановка грузовиков. Склад на 1000 предметов, режим «Погрузка»/«Разгрузка», конвейеры с любой стороны. Грузовики объезжают все базы в радиусе 500 м.', cat: 'transport', kind: 'depot', size: [2, 2], height: 2.2, price: 1500, craft: [['brick', 20], ['iron_plate', 6], ['plank', 10]], hp: 300,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.12, 1.96, STONE_D);
    for (let i = 0; i < 5; i++) g.box(-0.6 + i * 0.3, 0.12, 0.6, 0.12, 0.01, 0.5, 0xd8b030);  // разметка
    g.box(-0.55, 0.12, -0.35, 0.8, 1.6, 1.1, BRICK);                     // будка
    g.box(-0.55, 1.72, -0.35, 0.95, 0.12, 1.25, IRON_D);
    g.box(-0.14, 0.12, -0.35, 0.02, 0.9, 0.5, 0x2a2826);                 // ворота
    g.box(-0.55, 0.9, 0.24, 0.5, 0.35, 0.03, 0x8fd0e8);
    for (const x of [0.35, 0.75]) g.box(x, 0.12, -0.6, 0.32, 0.4, 0.5, PLANK, { shade: x > 0.5 ? 0.85 : 1 });
    g.box(0.85, 0.12, 0.85, 0.08, 1.8, 0.08, IRON); g.box(0.85, 1.92, 0.85, 0.5, 0.3, 0.05, 0xd8b030);
    return g.build();
  },
});
def({
  id: 'drone_port', name: 'Дронопорт', desc: 'Два дрона. Режим «Поставщик» отдаёт предметы, «Заказчик» запрашивает выбранный предмет у поставщиков в радиусе 150 м. 10 кВт.', cat: 'transport', kind: 'droneport', size: [1, 1], height: 1, price: 4000, craft: [['circuit', 4], ['motor', 2], ['plastic', 6], ['iron_plate', 4]], power: 'elec', kw: 10, hp: 200,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.98, 0.5, 0.98, E_DARK, { taper: 0.92 });
    g.box(0, 0.5, 0, 0.96, 0.06, 0.96, 0xd8b030);
    g.box(0, 0.56, 0, 0.7, 0.02, 0.7, 0x2a2826);
    for (let i = 0; i < 4; i++) g.box(0, 0.58, 0, 0.5 - i * 0.1, 0.01, 0.06, 0xe8e2d4, { rotY: i * 0.785 });
    for (const [x, z] of [[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]]) g.box(x, 0.56, z, 0.06, 0.12, 0.06, 0x5fcf7a);
    return g.build();
  },
});
def({
  id: 'pneumo', name: 'Пневмостанция', desc: 'Отправляет предметы по подземной пневмотрубе на станции-приёмники того же канала (1–9) в радиусе 300 м. 4 кВт.', cat: 'transport', kind: 'pneumo', size: [1, 1], height: 1.6, price: 2500, craft: [['copper_pipe', 8], ['motor', 1], ['iron_plate', 4]], power: 'elec', kw: 4, hp: 160,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.9, 0.9, 0.9, BRASS_D, { taper: 0.9 });
    g.cyl(0, 0.9, 0, 0.22, 0.6, COPPER, 10, 'y');
    g.cyl(0, 1.5, 0, 0.27, 0.08, BRASS, 10, 'y');
    g.cyl(0, 0.5, 0.42, 0.16, 0.12, 0x2a2826, 10, 'z');                 // окно приёма
    g.cyl(0.32, 0.65, 0.4, 0.06, 0.04, 0xe8e2d4, 8, 'z');                // манометр
    rivetsRow(g, -0.38, 0.38, 0.82, 0.46, 5);
    return g.build();
  },
});
def({
  id: 'lightning_rod', name: 'Громоотвод', desc: 'Притягивает молнии в грозу: постройки в радиусе 14 клеток не пострадают.', cat: 'transport', kind: 'rod', size: [1, 1], height: 6.4, price: 300, craft: [['copper_wire', 6], ['iron_rod', 4]], hp: 300,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.6, 0.2, 0.6, STONE_D);
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) g.box(x * 0.9, 0.2, z * 0.9, 0.06, 5.2, 0.06, IRON, { rotX: -z * 0.06, rotZ: x * 0.06 });
    for (let i = 0; i < 6; i++) g.box(0, 0.6 + i * 0.85, 0, 0.36 - i * 0.04, 0.04, 0.04, IRON_D);
    g.cyl(0, 5.3, 0, 0.04, 1.0, COPPER, 6, 'y'); g.cone(0, 6.3, 0, 0.06, 0.12, COPPER, 6);
    g.box(0, 5.4, 0, 0.3, 0.05, 0.05, COPPER);
    return g.build();
  },
});

const WHITE_G = 0xf2efe6;
/** Модели машин (общие для превью в меню и для мира). Подвижные части (руль, маховик, шток, антенна, заслонка) — отдельно: carParts. */
type CarKind = 'steamcar' | 'jeep' | 'truck';
const OLIVE = 0x566f3c, OLIVE_D = 0x435830, TRUCK_RED = 0xb23a28, TRUCK_RED_D = 0x8f2c1e, GLASSC = 0x9fd8ec, LAMP = 0xfff2b0, TAIL = 0xd23a2a, RUBBER = 0x1b1a1a, SEAT = 0x8a3a2a;
export interface CarPart { id: 'steer' | 'fly' | 'rod' | 'ant' | 'cap'; at: [number, number, number]; tilt?: number; draw: (g: GeoBuilder, x: number, y: number, z: number) => void }
const steerWheel = (r: number, col: number) => (g: GeoBuilder, x: number, y: number, z: number) => {
  g.cyl(x, y, z, r, 0.035, col, 12, 'y'); g.cyl(x, y - 0.01, z, r * 0.3, 0.06, BRASS, 8, 'y');
  g.box(x, y + 0.005, z, r * 1.9, 0.025, 0.04, col); g.box(x, y + 0.005, z, 0.04, 0.025, r * 1.9, col);
};
/** Подвижные части: at — точка крепления в координатах кузова. */
export function carParts(kind: CarKind): CarPart[] {
  if (kind === 'steamcar') return [
    { id: 'steer', at: [0, 1.5, -0.1], tilt: 0.5, draw: steerWheel(0.2, IRON_D) },
    { id: 'fly', at: [0.74, 0.98, 0.2], draw: (g, x, y, z) => {                    // маховик справа
      g.cyl(x, y, z, 0.3, 0.07, IRON_D, 12, 'x'); g.cyl(x, y, z, 0.26, 0.08, BRASS, 12, 'x'); g.cyl(x, y, z, 0.07, 0.12, IRON, 8, 'x');
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.box(x, y - Math.cos(a) * 0.25, z - Math.sin(a) * 0.25, 0.09, 0.5, 0.05, IRON, { rotX: a }); }
      g.box(x + 0.05, y + 0.17, z, 0.06, 0.06, 0.06, IRON);                         // палец кривошипа
    } },
    { id: 'rod', at: [0.8, 0.98, 0.62], draw: (g, x, y, z) => { g.cyl(x, y, z, 0.035, 0.62, IRON, 6, 'z'); g.box(x, y - 0.05, z + 0.3, 0.09, 0.1, 0.1, BRASS); } },
  ];
  if (kind === 'jeep') return [
    { id: 'steer', at: [-0.3, 1.5, 0.12], tilt: 0.6, draw: steerWheel(0.18, DARK) },
    { id: 'ant', at: [0.66, 1.12, -1.2], draw: (g, x, y, z) => { g.box(x, y, z, 0.025, 1.25, 0.025, DARK); g.box(x, y + 1.25, z, 0.05, 0.05, 0.05, 0xd23a2a); } },
  ];
  return [
    { id: 'steer', at: [-0.42, 1.78, 1.52], tilt: 0.35, draw: steerWheel(0.22, DARK) },
    { id: 'cap', at: [0.78, 2.62, 0.72], draw: (g, x, y, z) => { g.box(x, y, z + 0.07, 0.17, 0.02, 0.17, IRON_D); } },
  ];
}
export function carModel(kind: CarKind, withWheels = true, withParts = true): THREE.BufferGeometry {
  const g = new GeoBuilder();
  if (kind === 'steamcar') {
    // рама и рессоры
    for (const x of [-0.5, 0.5]) { g.box(x, 0.42, 0, 0.1, 0.1, 2.75, IRON_D); for (const z of [-0.85, 0.85]) { g.box(x, 0.3, z, 0.07, 0.04, 0.7, IRON); g.box(x, 0.26, z, 0.07, 0.04, 0.5, IRON_D); } }
    for (const z of [-1.3, -0.85, 0.85, 1.3]) g.box(0, 0.44, z, 1.1, 0.07, 0.09, IRON_D);
    for (const z of [-0.85, 0.85]) g.cyl(0, 0.42, z, 0.05, 1.5, IRON, 6, 'x');            // оси
    // деревянный кузов с филёнками
    g.box(0, 0.52, -0.42, 1.28, 0.1, 1.9, WOOD_D);
    g.box(0, 0.62, -0.5, 1.26, 0.46, 1.7, PLANK);
    for (const x of [-0.635, 0.635]) { g.box(x, 0.66, -0.5, 0.03, 0.38, 1.5, WOOD, { shade: 0.9 }); g.box(x, 1.06, -0.5, 0.05, 0.05, 1.74, BRASS_D); for (const z of [-1.1, -0.5, 0.1]) g.box(x * 1.02, 0.84, z, 0.02, 0.05, 0.05, BRASS); }
    g.box(0, 0.62, -1.37, 1.26, 0.5, 0.05, WOOD, { shade: 0.9 }); g.box(0, 1.1, -1.37, 1.3, 0.05, 0.07, BRASS_D);
    g.box(0, 0.52, 0.42, 1.0, 0.06, 0.4, WOOD_D);                                          // подножка-пол
    for (const x of [-0.78, 0.78]) { g.box(x, 0.5, -0.1, 0.26, 0.04, 0.7, WOOD_D); g.box(x * 0.92, 0.42, -0.1, 0.04, 0.1, 0.05, IRON_D); } // боковые подножки
    // диван
    g.box(0, 1.06, -0.62, 1.14, 0.17, 0.72, SEAT, { shade: 1.05 }); g.box(0, 1.2, -0.62, 1.06, 0.05, 0.6, SEAT, { shade: 1.15 });
    g.box(0, 1.2, -1.02, 1.14, 0.56, 0.14, SEAT); g.box(0, 1.74, -1.02, 1.18, 0.07, 0.17, WOOD_D);
    for (const x of [-0.36, 0, 0.36]) for (const y of [1.36, 1.56]) g.box(x, y, -0.945, 0.05, 0.05, 0.02, BRASS);   // пуговицы обивки
    for (const x of [-0.6, 0.6]) { g.box(x, 1.2, -0.62, 0.06, 0.26, 0.7, WOOD_D); g.box(x, 1.46, -0.62, 0.08, 0.04, 0.74, BRASS_D); }
    // угольный ящик и сундук сзади
    g.box(0, 0.62, -1.62, 1.0, 0.42, 0.44, WOOD_D); g.box(0, 1.04, -1.62, 1.04, 0.05, 0.48, IRON_D);
    for (const x of [-0.3, 0.3]) g.box(x, 0.62, -1.845, 0.07, 0.44, 0.02, 0x6a4428);
    g.box(0, 0.85, -1.85, 0.12, 0.08, 0.03, BRASS);
    // котёл: бочка с бандажами, топка, дымовая коробка
    g.cyl(0, 1.0, 0.86, 0.36, 1.0, BRASS, 12, 'z');
    for (const z of [0.44, 0.86, 1.28]) g.cyl(0, 1.0, z, 0.375, 0.05, BRASS_D, 12, 'z');
    g.cyl(0, 1.0, 1.4, 0.33, 0.1, DARK, 12, 'z'); g.cyl(0, 1.0, 1.46, 0.2, 0.04, IRON_D, 10, 'z'); g.box(0, 0.98, 1.49, 0.06, 0.06, 0.03, BRASS);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(Math.cos(a) * 0.28, 0.985 + Math.sin(a) * 0.28, 1.455, 0.03, 0.03, 0.02, BRASS); }  // заклёпки
    g.box(0, 0.56, 0.86, 0.6, 0.12, 0.8, IRON_D);                                          // ложемент
    g.box(0, 0.62, 0.36, 0.56, 0.5, 0.08, DARK); g.box(0, 0.72, 0.31, 0.26, 0.2, 0.03, 0xff7a2a, { shade: 1.3 }); g.box(0, 0.7, 0.3, 0.3, 0.03, 0.03, IRON); // топка с огнём
    // труба, сухопарник, свисток, манометр
    g.cyl(0, 1.3, 1.12, 0.1, 0.78, DARK, 10, 'y'); g.cone(0, 2.08, 1.12, 0.1, 0.16, DARK, 10, 0, 0.17); g.cyl(0, 2.24, 1.12, 0.175, 0.04, BRASS_D, 10, 'y'); g.cyl(0, 1.32, 1.12, 0.125, 0.05, BRASS_D, 10, 'y');
    g.cyl(0, 1.34, 0.62, 0.15, 0.16, BRASS, 10, 'y'); g.cone(0, 1.5, 0.62, 0.15, 0.1, BRASS, 10, 0, 0.05); g.cyl(0, 1.6, 0.62, 0.03, 0.14, IRON, 6, 'y'); g.cyl(0, 1.74, 0.62, 0.05, 0.07, BRASS_D, 8, 'y');
    g.cyl(-0.3, 1.34, 0.5, 0.09, 0.04, WHITE_G, 10, 'z'); g.cyl(-0.3, 1.34, 0.48, 0.105, 0.03, BRASS_D, 10, 'z'); g.box(-0.3, 1.33, 0.525, 0.012, 0.06, 0.01, 0xc0392b, { rotZ: 0.6 });
    g.cyl(-0.3, 1.18, 0.5, 0.02, 0.16, COPPER, 6, 'y');
    // паровой цилиндр справа и трубки
    g.cyl(0.8, 0.98, 1.06, 0.1, 0.4, IRON_D, 10, 'z'); g.cyl(0.8, 0.98, 1.27, 0.115, 0.03, BRASS, 10, 'z'); g.cyl(0.8, 0.98, 0.85, 0.115, 0.03, BRASS, 10, 'z');
    g.box(0.58, 0.98, 1.06, 0.36, 0.05, 0.05, COPPER); g.box(0.62, 0.9, 0.2, 0.2, 0.16, 0.14, IRON_D);    // паропровод, подшипник маховика
    // рулевая колонка, рычаги
    g.box(0, 0.6, 0.18, 0.05, 1.0, 0.05, IRON_D, { rotX: -0.5 });
    g.box(0.42, 0.58, 0.2, 0.04, 0.62, 0.04, IRON); g.box(0.42, 1.2, 0.2, 0.07, 0.09, 0.07, 0xc0392b);    // рычаг хода
    g.box(-0.46, 0.58, 0.24, 0.04, 0.46, 0.04, IRON); g.box(-0.46, 1.04, 0.24, 0.06, 0.07, 0.06, BRASS);  // тормоз
    // фонари на кронштейнах, клаксон
    for (const x of [-0.56, 0.56]) { g.box(x, 0.95, 1.2, 0.04, 0.3, 0.04, IRON_D); g.box(x, 1.22, 1.24, 0.17, 0.22, 0.17, BRASS_D); g.box(x, 1.25, 1.33, 0.12, 0.15, 0.02, LAMP, { shade: 1.4 }); g.cone(x, 1.44, 1.24, 0.1, 0.08, BRASS, 4, Math.PI / 4); }
    g.cone(-0.72, 1.3, 0.3, 0.02, 0.26, BRASS, 8, 0, 0.1); g.box(-0.72, 1.24, 0.3, 0.1, 0.1, 0.1, RUBBER);
    // крылья над колёсами
    for (const [x, z] of wheelPos(kind)) { g.box(x, 0.9, z, 0.26, 0.04, 0.72, IRON_D); g.box(x, 0.74, z + 0.42, 0.26, 0.04, 0.3, IRON_D, { rotX: -0.75 }); g.box(x, 0.9, z - 0.36, 0.26, 0.04, 0.3, IRON_D, { rotX: 0.75 }); }
  } else if (kind === 'jeep') {
    // рама, мосты, бамперы
    for (const x of [-0.45, 0.45]) g.box(x, 0.4, 0, 0.12, 0.12, 2.9, IRON_D);
    for (const z of [-0.95, 0.95]) { g.cyl(0, 0.45, z, 0.07, 1.6, IRON_D, 6, 'x'); g.box(0, 0.36, z, 0.3, 0.2, 0.3, IRON_D); }
    g.box(0, 0.5, 1.58, 1.6, 0.16, 0.12, IRON); for (const x of [-0.45, 0.45]) g.box(x, 0.5, 1.66, 0.1, 0.24, 0.08, IRON_D);
    g.cyl(0, 0.62, 1.62, 0.09, 0.4, IRON_D, 8, 'x'); g.box(0, 0.5, 1.66, 0.06, 0.1, 0.06, 0xd9a03a);             // лебёдка и крюк
    g.box(0, 0.5, -1.5, 1.6, 0.14, 0.1, IRON);
    // кузов-корыто
    g.box(0, 0.54, -0.25, 1.52, 0.12, 2.45, OLIVE_D);
    g.box(0, 0.66, -0.3, 1.52, 0.46, 2.3, OLIVE);
    for (const x of [-0.765, 0.765]) { g.box(x, 0.7, -0.75, 0.02, 0.36, 1.1, OLIVE_D); g.box(x, 0.86, 0.1, 0.03, 0.26, 0.5, 0x2a2a26); }  // борт и проём двери
    g.box(0, 1.12, -0.3, 1.56, 0.05, 2.32, OLIVE_D);                                                            // кромка борта
    g.box(0, 1.0, -0.3, 1.4, 0.14, 2.2, 0x33302c);                                                              // пол салона
    // капот с жалюзи, решётка, фары
    g.box(0, 0.66, 1.12, 1.3, 0.48, 0.9, OLIVE, { taper: 0.94 }); g.box(0, 1.14, 1.1, 1.24, 0.05, 0.86, OLIVE, { shade: 1.08 });
    for (const x of [-0.63, 0.63]) for (let i = 0; i < 4; i++) g.box(x, 0.84, 0.82 + i * 0.16, 0.02, 0.16, 0.04, OLIVE_D);
    g.box(0, 0.7, 1.575, 0.9, 0.42, 0.04, 0x2a2a26); for (let i = 0; i < 7; i++) g.box(-0.36 + i * 0.12, 0.72, 1.6, 0.05, 0.38, 0.03, OLIVE);
    for (const x of [-0.56, 0.56]) { g.cyl(x, 0.94, 1.56, 0.13, 0.1, OLIVE_D, 10, 'z'); g.cyl(x, 0.94, 1.62, 0.1, 0.03, LAMP, 10, 'z'); g.box(x, 0.72, 1.6, 0.1, 0.07, 0.03, 0xffa23a); }
    for (const x of [-0.82, 0.82]) { g.box(x, 0.86, 0.98, 0.34, 0.05, 0.86, OLIVE_D); g.box(x, 0.7, 1.44, 0.34, 0.05, 0.3, OLIVE_D, { rotX: -0.8 }); g.box(x, 0.86, -0.95, 0.34, 0.05, 0.8, OLIVE_D); }  // крылья
    // лобовое стекло в раме
    g.box(0, 1.16, 0.6, 1.44, 0.6, 0.04, GLASSC, { rotX: -0.22 });
    for (const x of [-0.72, 0, 0.72]) g.box(x, 1.16, 0.61, 0.05, 0.64, 0.06, OLIVE_D, { rotX: -0.22 });
    g.box(0, 1.74, 0.475, 1.5, 0.05, 0.07, OLIVE_D);
    for (const x of [-0.84, 0.84]) { g.box(x * 0.96, 1.36, 0.62, 0.14, 0.03, 0.03, IRON_D); g.box(x, 1.3, 0.62, 0.03, 0.16, 0.12, IRON_D); }   // зеркала
    // приборная панель, сиденья
    g.box(0, 1.14, 0.5, 1.36, 0.22, 0.1, 0x2a2a26); for (const x of [-0.42, -0.2]) g.cyl(x, 1.27, 0.445, 0.05, 0.02, WHITE_G, 8, 'z');
    for (const x of [-0.33, 0.33]) { g.box(x, 1.12, -0.32, 0.5, 0.14, 0.52, 0x4a3a26); g.box(x, 1.26, -0.6, 0.5, 0.52, 0.12, 0x4a3a26); g.box(x, 1.78, -0.6, 0.3, 0.14, 0.1, 0x3a2c1c); }
    g.box(0, 1.12, -1.05, 1.2, 0.14, 0.42, 0x4a3a26); g.box(0, 1.26, -1.3, 1.2, 0.36, 0.1, 0x4a3a26);
    g.box(0.02, 1.0, 0.0, 0.05, 0.36, 0.05, DARK); g.box(0.02, 1.36, 0.0, 0.07, 0.07, 0.07, DARK);              // рычаг КПП
    // дуга безопасности
    for (const x of [-0.7, 0.7]) g.box(x, 1.17, -0.78, 0.07, 0.86, 0.07, DARK); g.box(0, 2.0, -0.78, 1.47, 0.07, 0.07, DARK);
    for (const x of [-0.7, 0.7]) g.box(x, 1.17, -1.38, 0.06, 0.9, 0.06, DARK, { rotX: 0.62 });
    // запаска, канистра, лопата, фонари, номер, выхлоп
    g.cyl(0, 1.0, -1.52, 0.34, 0.2, RUBBER, 12, 'z'); g.cyl(0, 1.0, -1.63, 0.17, 0.03, OLIVE_D, 8, 'z');
    g.box(-0.84, 0.7, -0.5, 0.14, 0.4, 0.3, 0x8a3a2a); g.box(-0.84, 1.1, -0.5, 0.06, 0.05, 0.1, DARK);
    g.box(0.8, 0.98, -0.2, 0.03, 0.05, 0.9, WOOD); g.box(0.8, 0.94, 0.3, 0.03, 0.13, 0.22, IRON);
    for (const x of [-0.62, 0.62]) g.box(x, 0.8, -1.46, 0.14, 0.1, 0.03, TAIL);
    g.box(0.3, 0.62, -1.56, 0.3, 0.14, 0.02, WHITE_G);
    g.cyl(-0.5, 0.36, -1.35, 0.045, 0.5, IRON_D, 6, 'z');
  } else {
    // рама, баки, брызговики
    for (const x of [-0.5, 0.5]) g.box(x, 0.46, -0.1, 0.14, 0.16, 4.2, IRON_D);
    for (const z of [-1.0, 1.3]) { g.cyl(0, 0.5, z, 0.08, 1.9, IRON_D, 6, 'x'); g.box(0, 0.4, z, 0.34, 0.24, 0.34, IRON_D); }
    g.cyl(-0.86, 0.62, 0.3, 0.2, 0.7, IRON, 10, 'z'); for (const z of [0.1, 0.5]) g.cyl(-0.86, 0.62, z, 0.21, 0.04, IRON_D, 10, 'z');   // топливный бак
    g.box(0.84, 0.44, 0.3, 0.3, 0.3, 0.6, IRON_D); g.box(0.99, 0.5, 0.3, 0.02, 0.18, 0.4, IRON);                                    // ящик инструментов
    for (const x of [-0.95, 0.95]) g.box(x, 0.24, -1.62, 0.3, 0.42, 0.03, RUBBER);
    // кабина
    g.box(0, 0.62, 1.38, 1.84, 0.62, 1.3, TRUCK_RED);
    g.box(0, 1.24, 1.3, 1.84, 0.72, 1.12, TRUCK_RED, { taper: 0.96 });
    g.box(0, 1.96, 1.3, 1.8, 0.1, 1.16, TRUCK_RED_D, { taper: 0.94 });                                    // крыша
    g.box(0, 2.06, 1.72, 1.2, 0.07, 0.18, TRUCK_RED_D); for (const x of [-0.45, -0.15, 0.15, 0.45]) g.box(x, 2.08, 1.82, 0.1, 0.05, 0.03, 0xffa23a);   // габаритные огни
    g.box(0, 1.3, 1.87, 1.56, 0.58, 0.03, GLASSC); g.box(0, 1.3, 1.885, 0.05, 0.58, 0.03, TRUCK_RED_D); g.box(0, 1.26, 1.88, 1.62, 0.05, 0.04, TRUCK_RED_D);
    for (const x of [-0.925, 0.925]) { g.box(x, 1.32, 1.3, 0.02, 0.5, 0.74, GLASSC); g.box(x * 1.005, 0.7, 1.3, 0.02, 0.56, 0.86, TRUCK_RED_D); g.box(x * 1.02, 1.08, 1.02, 0.03, 0.05, 0.12, IRON); }  // окна, двери, ручки
    for (const x of [-1.06, 1.06]) { g.box(x * 0.94, 1.5, 1.74, 0.2, 0.03, 0.03, IRON_D); g.box(x, 1.36, 1.74, 0.04, 0.3, 0.16, IRON_D); }   // зеркала
    for (const x of [-0.98, 0.98]) g.box(x, 0.42, 1.3, 0.16, 0.05, 0.6, IRON_D);                           // подножки
    // решётка, фары, бампер
    g.box(0, 0.72, 2.04, 1.1, 0.5, 0.04, 0x2a2a26); for (let i = 0; i < 5; i++) g.box(0, 0.76 + i * 0.09, 2.065, 1.04, 0.04, 0.03, IRON);
    g.box(0, 1.14, 2.05, 0.3, 0.07, 0.03, BRASS);
    for (const x of [-0.72, 0.72]) { g.box(x, 0.8, 2.04, 0.3, 0.26, 0.05, TRUCK_RED_D); g.cyl(x, 0.93, 2.08, 0.1, 0.03, LAMP, 10, 'z'); g.box(x, 0.72, 2.07, 0.14, 0.06, 0.03, 0xffa23a); }
    g.box(0, 0.44, 2.1, 1.96, 0.2, 0.14, IRON); for (const x of [-0.6, 0.6]) g.box(x, 0.5, 2.18, 0.1, 0.1, 0.06, LAMP);
    for (const x of [-0.96, 0.96]) { g.box(x, 1.02, 1.3, 0.3, 0.05, 1.0, TRUCK_RED_D); g.box(x, 0.84, 1.82, 0.3, 0.05, 0.34, TRUCK_RED_D, { rotX: -0.8 }); }   // крылья
    // выхлопная труба с кожухом
    g.cyl(0.78, 0.7, 0.72, 0.07, 1.92, IRON_D, 8, 'y'); g.cyl(0.78, 1.3, 0.72, 0.1, 0.8, IRON, 8, 'y'); for (let i = 0; i < 4; i++) g.box(0.885, 1.4 + i * 0.17, 0.72, 0.01, 0.09, 0.09, DARK);
    // платформа: настил, рёбра, борта со стойками
    g.box(0, 0.64, -0.62, 1.96, 0.1, 2.8, WOOD_D);
    for (let i = 0; i < 6; i++) g.box(-0.8 + i * 0.32, 0.74, -0.62, 0.3, 0.02, 2.76, i % 2 ? PLANK : WOOD);
    for (const z of [-1.9, -1.2, -0.5, 0.2]) g.box(0, 0.56, z, 1.98, 0.08, 0.1, IRON_D);
    for (const x of [-0.96, 0.96]) { for (const y of [0.78, 1.02, 1.26]) g.box(x, y, -0.62, 0.05, 0.2, 2.76, PLANK, { shade: y > 1 ? 1.05 : 0.95 }); for (const z of [-1.95, -1.05, -0.15, 0.72]) g.box(x * 1.03, 0.74, z, 0.06, 0.8, 0.08, IRON_D); }
    for (const y of [0.78, 1.02, 1.26]) g.box(0, y, -2.0, 1.92, 0.2, 0.05, PLANK);
    g.box(0, 0.76, 0.74, 1.92, 1.0, 0.06, PLANK, { shade: 0.9 }); g.box(0, 1.76, 0.74, 1.96, 0.06, 0.1, IRON_D);   // передний борт
    for (const x of [-0.7, 0.7]) g.box(x, 0.9, -2.035, 0.2, 0.12, 0.03, TAIL); g.box(0, 0.56, -2.03, 0.36, 0.14, 0.02, WHITE_G);
    // груз: ящики и бочка (всегда в кузове — видно, что это грузовик)
    g.box(-0.45, 0.76, -0.1, 0.7, 0.6, 0.7, WOOD); g.box(-0.45, 0.76, -0.1, 0.74, 0.07, 0.74, WOOD_D); g.box(-0.45, 1.3, -0.1, 0.74, 0.07, 0.74, WOOD_D);
    g.box(0.42, 0.76, -0.2, 0.6, 0.45, 0.6, PLANK); g.box(0.42, 1.21, -0.2, 0.5, 0.4, 0.5, WOOD, { rotY: 0.3 });
    g.cyl(-0.4, 0.76, -1.3, 0.3, 0.7, 0x4a6a8a, 10, 'y'); for (const y of [0.9, 1.3]) g.cyl(-0.4, y, -1.3, 0.31, 0.04, IRON, 10, 'y');
  }
  if (withParts) for (const p of carParts(kind)) p.draw(g, ...p.at);
  if (withWheels) for (const [x, z] of wheelPos(kind)) wheel(g, x, z, kind);
  return g.build();
}
export function wheelPos(kind: string): [number, number][] {
  return kind === 'truck' ? [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.0], [0.95, -1.0]] : kind === 'jeep' ? [[-0.8, 0.95], [0.8, 0.95], [-0.8, -0.95], [0.8, -0.95]] : [[-0.7, 0.85], [0.7, 0.85], [-0.7, -0.85], [0.7, -0.85]];
}
export const wheelR = (kind: string) => (kind === 'steamcar' ? 0.42 : kind === 'truck' ? 0.5 : 0.45);
export function wheel(g: GeoBuilder, x: number, z: number, kind: string, y = -1) {
  const r = wheelR(kind), yy = y < 0 ? r : y, out = x >= 0 ? 1 : -1;
  if (kind === 'steamcar') {
    // каретное колесо: железный обод, деревянный венец, 8 спиц, латунная ступица
    g.cyl(x, yy, z, r, 0.09, IRON_D, 14, 'x'); g.cyl(x, yy, z, r - 0.035, 0.11, WOOD_D, 14, 'x'); g.cyl(x, yy, z, r - 0.1, 0.12, 0x1c1814, 14, 'x');
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4, L = (r - 0.05) * 2; g.box(x, yy - Math.cos(a) * L / 2, z - Math.sin(a) * L / 2, 0.06, L, 0.05, WOOD, { rotX: a }); }
    g.cyl(x, yy, z, 0.1, 0.2, BRASS, 8, 'x'); g.cyl(x + out * 0.11, yy, z, 0.05, 0.05, BRASS_D, 6, 'x');
    return;
  }
  const w = kind === 'truck' ? 0.3 : 0.26, rim = kind === 'truck' ? TRUCK_RED_D : OLIVE_D;
  g.cyl(x, yy, z, r, w, RUBBER, 14, 'x'); g.cyl(x, yy, z, r - 0.05, w + 0.02, 0x262424, 14, 'x');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.box(x, yy + Math.cos(a) * (r - 0.015), z + Math.sin(a) * (r - 0.015), w + 0.01, 0.045, 0.07, 0x121111, { rotX: a }); }  // протектор
  g.cyl(x + out * (w / 2 - 0.02), yy, z, r * 0.58, 0.06, rim, 10, 'x'); g.cyl(x + out * (w / 2 + 0.01), yy, z, r * 0.24, 0.05, IRON, 8, 'x');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.box(x + out * (w / 2 + 0.015), yy + Math.cos(a) * r * 0.4 - 0.02, z + Math.sin(a) * r * 0.4, 0.03, 0.04, 0.04, IRON); }       // гайки
}
export function trainModel(kind: 'loco' | 'wagon'): THREE.BufferGeometry {
  const g = new GeoBuilder();
  if (kind === 'loco') {
    g.box(0, 0.35, 0, 1.0, 0.16, 2.2, IRON_D);
    g.cyl(0, 1.0, 0.25, 0.42, 1.5, DARK, 12, 'z');                         // котёл
    for (const z of [-0.3, 0.3, 0.8]) g.cyl(0, 1.0, z, 0.44, 0.05, BRASS, 12, 'z');
    g.cyl(0, 1.0, 1.01, 0.3, 0.04, IRON_D, 10, 'z'); g.box(0, 0.9, 1.04, 0.12, 0.12, 0.04, 0xfff2b0);
    g.cyl(0, 1.38, 0.75, 0.12, 0.55, DARK, 8, 'y'); g.cone(0, 1.93, 0.75, 0.2, 0.18, DARK, 8, 0, 0.16);
    g.cyl(0, 1.4, 0.15, 0.13, 0.2, BRASS, 8, 'y');
    g.box(0, 0.51, -0.75, 1.0, 1.0, 0.7, 0x8a3a2a);                          // будка
    g.box(0, 1.51, -0.75, 1.1, 0.08, 0.85, DARK);
    for (const x of [-0.5, 0.5]) g.box(x, 1.05, -0.75, 0.02, 0.3, 0.35, 0x8fd0e8);
    g.box(0, 0.25, 1.2, 0.9, 0.3, 0.2, 0xb8402c, { taperZ: 0.4 });            // скотосбрасыватель
    for (const z of [-0.6, 0.1, 0.7]) for (const x of [-0.45, 0.45]) { g.cyl(x, 0.3, z, 0.27, 0.08, 0xb8402c, 10, 'x'); g.cyl(x, 0.3, z, 0.08, 0.1, IRON, 6, 'x'); }
  } else {
    g.box(0, 0.35, 0, 1.0, 0.14, 2.0, IRON_D);
    g.box(0, 0.49, 0, 1.0, 0.75, 1.9, 0x6a4a2a);
    for (const x of [-0.505, 0.505]) for (const z of [-0.6, 0, 0.6]) g.box(x, 0.5, z, 0.02, 0.72, 0.06, IRON_D);
    g.box(0, 1.24, 0, 1.06, 0.06, 1.96, IRON_D);
    for (const z of [-0.6, 0.6]) for (const x of [-0.45, 0.45]) { g.cyl(x, 0.28, z, 0.22, 0.08, DARK, 10, 'x'); g.cyl(x, 0.28, z, 0.07, 0.1, IRON, 6, 'x'); }
  }
  return g.build();
}


// ═════ современность (этап 6) ═════
const HT = 0xd8dde4, HT_D = 0x6a7480, NEON = 0x5fd8ff, URAN = 0x78ff5a;
def({
  id: 'fab', name: 'Фабрика микросхем', desc: 'Чистая комната: процессоры, манипуляторы, солнечные элементы, топливные стержни, сверхпроводники. 120 кВт.', cat: 'production', kind: 'machine', size: [3, 3], height: 3.2, price: 30000, craft: [['frame', 6], ['circuit', 20], ['motor', 4], ['steel_ingot', 20]], power: 'elec', kw: 120, outI: 1, smog: 0.3,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.2, 2.96, STONE_D);
    g.box(0, 0.2, -0.2, 2.6, 2.2, 2.3, HT);
    g.box(0, 2.4, -0.2, 2.7, 0.14, 2.4, HT_D);
    for (let i = 0; i < 4; i++) g.box(-0.9 + i * 0.6, 1.2, 0.96, 0.4, 0.9, 0.04, 0x8fd0e8);     // окна
    g.box(0, 0.2, 1.0, 2.6, 0.08, 0.04, NEON);
    for (const x of [-0.8, 0.8]) { g.cyl(x, 2.54, -0.6, 0.32, 0.5, HT_D, 10, 'y'); g.cyl(x, 2.6, -0.6, 0.26, 0.5, 0x3a4048, 8, 'y'); }  // вентиляция
    g.box(1.2, 0.2, 1.15, 0.4, 0.9, 0.3, 0xd8b030);
    chute(g, 0, 1.47);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.22, 1.03, 2.6, 0.08, 0.04, NEON); for (let i = 0; i < 4; i++) g.box(-0.9 + i * 0.6, 1.2, 0.99, 0.36, 0.86, 0.02, 0xbfefff); return g.build(); },
});
def({
  id: 'solar', name: 'Солнечная панель', desc: 'До 60 кВт днём; облака и дождь снижают выработку, ночью — ноль. Хорошо дружит с аккумуляторами.', cat: 'power', kind: 'wind', solar: true, size: [2, 2], height: 1.4, price: 6000, craft: [['solar_cell', 8], ['steel_ingot', 4], ['copper_wire', 4]], kw: 60,
  model: () => {
    const g = new GeoBuilder();
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.box(x, 0, z, 0.1, 0.8 + (z > 0 ? 0.35 : 0), 0.1, HT_D);
    g.box(0, 1.0, 0, 1.92, 0.06, 1.92, 0x22325a, { rotX: -0.28 });
    for (let i = -2; i <= 2; i++) g.box(i * 0.38, 1.07, 0, 0.02, 0.02, 1.9, 0x9ab0d8, { rotX: -0.28 });
    for (let j = -2; j <= 2; j++) g.box(0, 1.07 + j * 0.1, j * 0.36, 1.9, 0.02, 0.02, 0x9ab0d8, { rotX: -0.28 });
    return g.build();
  },
});
def({
  id: 'reactor', name: 'Атомный реактор', desc: '800 кВт. Топливные стержни (5 мин каждый) загружаются вручную или конвейером; вода для охлаждения — трубой сзади (20 л/с). Без воды реактор перегревается и ВЗРЫВАЕТСЯ. Отходы выходят спереди.', cat: 'power', kind: 'gen', nuclear: true, size: [3, 3], height: 4.6, price: 80000, craft: [['steel_ingot', 60], ['frame', 10], ['processor', 10], ['copper_pipe', 20]], kw: 800, fuelFluid: ['water', 20], outI: 1, hp: 600,
  smoke: [[-0.9, 4.8, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 2.96, STONE_D);
    g.cyl(0.3, 0.3, -0.2, 1.15, 2.4, HT, 16, 'y');                       // защитная оболочка
    g.cone(0.3, 2.7, -0.2, 1.15, 0.9, HT, 16, 0, 0.3);
    g.cyl(0.3, 0.8, -0.2, 1.18, 0.1, HT_D, 16, 'y'); g.cyl(0.3, 1.9, -0.2, 1.18, 0.1, HT_D, 16, 'y');
    g.box(0.3, 0.3, 0.95, 0.6, 1.0, 0.12, HT_D);                         // шлюз
    g.box(0.3, 1.0, 1.02, 0.3, 0.3, 0.04, 0xd8b030); g.box(0.3, 1.08, 1.05, 0.12, 0.12, 0.02, 0x2a2826);
    g.cyl(-0.9, 0.3, -0.6, 0.45, 4.2, HT_D, 12, 'y', 0.2);               // градирня-труба
    g.cyl(-0.9, 4.0, -0.6, 0.5, 0.16, 0xb8402c, 12, 'y');
    for (let i = 0; i < 3; i++) g.cyl(-0.9, 1.0 + i * 1.0, -0.6, 0.47, 0.06, 0xb8402c, 12, 'y');
    g.cyl(-0.9, 1.4, 0.6, 0.12, 1.6, COPPER, 8, 'z');
    g.box(1.1, 0.3, 1.05, 0.5, 0.6, 0.5, E_DARK); g.box(1.1, 0.9, 1.05, 0.3, 0.3, 0.04, URAN);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.cyl(0.3, 2.62, -0.2, 0.32, 0.1, URAN, 12, 'y'); g.box(1.1, 0.9, 1.08, 0.3, 0.3, 0.02, URAN); return g.build(); },
});
def({
  id: 'teleporter', name: 'Телепорт', desc: 'Встаньте на площадку и нажмите F — выберите другой телепорт. Мгновенно в любую точку сети. 50 кВт.', cat: 'transport', kind: 'teleport', size: [2, 2], height: 2.8, price: 60000, craft: [['superconductor', 20], ['processor', 10], ['steel_ingot', 20], ['coil', 10]], power: 'elec', kw: 50, hp: 400,
  model: () => {
    const g = new GeoBuilder();
    g.cyl(0, 0, 0, 0.98, 0.25, HT_D, 16, 'y');
    g.cyl(0, 0.25, 0, 0.85, 0.06, 0x2a3040, 16, 'y');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.box(Math.cos(a) * 0.85, 0.25, Math.sin(a) * 0.85, 0.16, 2.3, 0.16, HT, { rotY: -a }); g.box(Math.cos(a) * 0.72, 2.4, Math.sin(a) * 0.72, 0.18, 0.18, 0.4, HT_D, { rotY: -a + Math.PI / 2 }); }
    g.cyl(0, 2.5, 0, 0.6, 0.12, HT_D, 16, 'y');
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.cyl(0, 0.3, 0, 0.7, 0.03, NEON, 16, 'y'); g.cyl(0, 2.44, 0, 0.5, 0.06, NEON, 16, 'y'); for (let k = 0; k < 4; k++) g.cyl(0, 0.5 + k * 0.45, 0, 0.62 - k * 0.04, 0.02, 0x9fe8ff, 16, 'y'); return g.build(); },
});
def({
  id: 'megaproject', name: 'Ускоритель «Оверклок»', desc: 'ФИНАЛ ИГРЫ. Строится в пять стадий: подавайте нужные товары конвейерами с любой стороны. Можно построить только один.', cat: 'production', kind: 'mega', size: [7, 7], height: 4, price: 500000, craft: [['steel_ingot', 200], ['frame', 50], ['stone_brick', 400]], hp: 5000, power: 'elec', kw: 200,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 6.96, 0.4, 6.96, STONE_D);
    g.box(0, 0.4, 0, 6.6, 0.12, 6.6, STONE);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(Math.cos(a) * 2.9, 0.52, Math.sin(a) * 2.9, 0.5, 0.5, 0.5, HT_D); }
    for (const [x, z] of [[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]]) { g.box(x, 0.4, z, 0.4, 3.5, 0.4, 0xd8b030); g.box(x, 3.9, z, 0.5, 0.2, 0.5, 0x2a2826); }
    g.box(0, 0.52, 3.35, 2.2, 0.6, 0.25, 0xd8b030);
    return g.build();
  },
});

const SMOG: Record<string, number> = { boiler: 0.5, boiler2: 0.8, furnace: 0.35, furnace2: 0.45, drill: 0.25, drill2: 0.35, press: 0.1, lathe: 0.08, assembler: 0.12, sawmill: 0.08, hut: 0.05, arc_furnace: 0.12, e_press: 0.05, e_lathe: 0.04, e_assembler: 0.06, e_drill: 0.15, steam_gen: 0.05, reactor: 0.05 };
for (const [id, v] of Object.entries(SMOG)) if (BUILDINGS[id]) BUILDINGS[id].smog = v;

export const DIRS: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export const DIR_NAMES = ['юг', 'восток', 'север', 'запад'];

// ═════ Заводские комплексы: большое ядро + модули вплотную. Ядро работает только в полном составе. ═════
const CONC = 0x9a968f, CONC_D = 0x77746e, SHEET = 0x7f8b96, SHEET_D = 0x5c6670, SHEET_L = 0xa9b4be, HAZ = 0xe0b020, PIPE_C = 0xb86a3a, GLASS_F = 0x8fd0e8, TEAL = 0x3f8f8a, TEAL_D = 0x2f6f6b;
/** Цех: бетонный цоколь, стены из профлиста с окнами, двускатная/пилообразная крыша. */
function hall(g: GeoBuilder, x: number, z: number, w: number, d: number, h: number, wall = SHEET, roof = SHEET_D) {
  g.box(x, 0, z, w + 0.1, 0.3, d + 0.1, CONC_D);
  g.box(x, 0.3, z, w, h, d, wall);
  for (let i = 0; i < Math.round(w / 0.5); i++) g.box(x - w / 2 + 0.25 + i * 0.5, 0.3, z + d / 2 + 0.01, 0.04, h, 0.02, SHEET_L);       // рёбра профлиста
  const n = Math.max(1, Math.round(w / 1.3));
  for (let i = 0; i < n; i++) { const wx = x - w / 2 + (w / n) * (i + 0.5); g.box(wx, 0.3 + h * 0.52, z + d / 2 + 0.02, (w / n) * 0.62, h * 0.26, 0.03, GLASS_F); g.box(wx, 0.3 + h * 0.52, z + d / 2 + 0.04, 0.04, h * 0.26, 0.02, SHEET_D); }
  g.box(x, 0.3 + h, z, w + 0.16, 0.1, d + 0.16, roof);
  const teeth = Math.max(1, Math.round(d / 1.5));
  for (let i = 0; i < teeth; i++) { const tz = z - d / 2 + (d / teeth) * (i + 0.5); g.box(x, 0.4 + h, tz, w, 0.5, (d / teeth) * 0.9, roof, { taperZ: 0.25, shade: 1.08 }); }
}
function stack(g: GeoBuilder, x: number, z: number, r: number, h: number, col = BRICK, y = 0) {
  g.cyl(x, y, z, r * 1.25, 0.4, CONC_D, 10, 'y'); g.cone(x, y + 0.4, z, r * 1.1, h, col, 10, 0, r * 0.72);
  for (const k of [0.35, 0.7]) g.cyl(x, y + 0.4 + h * k, z, r * (1.1 - 0.38 * k) + 0.02, 0.08, IRON_D, 10, 'y');
  g.cyl(x, y + 0.4 + h, z, r * 0.8, 0.12, DARK, 10, 'y');
}
function tankV(g: GeoBuilder, x: number, z: number, r: number, h: number, col = SHEET_L, y = 0.3) {
  g.cyl(x, y, z, r, h, col, 12, 'y'); g.cone(x, y + h, z, r, r * 0.45, col, 12, 0, r * 0.25);
  for (const k of [0.15, 0.5, 0.85]) g.cyl(x, y + h * k, z, r + 0.02, 0.06, SHEET_D, 12, 'y');
  g.box(x + r + 0.04, y, z, 0.06, h + 0.2, 0.2, IRON_D); for (let i = 0; i < Math.floor(h / 0.3); i++) g.box(x + r + 0.08, y + 0.15 + i * 0.3, z, 0.04, 0.03, 0.26, IRON);  // лестница
}
function pipeRun(g: GeoBuilder, x0: number, x1: number, y: number, z: number, r = 0.09, col = PIPE_C) {
  g.cyl((x0 + x1) / 2, y, z, r, Math.abs(x1 - x0), col, 8, 'x');
  for (const x of [x0, x1]) g.cyl(x, y, z, r + 0.04, 0.06, IRON_D, 8, 'x');
  for (let x = Math.min(x0, x1) + 0.4; x < Math.max(x0, x1); x += 1.2) g.box(x, 0.3, z, 0.08, y - 0.3, 0.08, IRON_D);
}
function hazard(g: GeoBuilder, x: number, z: number, w: number, d: number) { for (let i = 0; i < Math.round(w / 0.4); i++) g.box(x - w / 2 + 0.2 + i * 0.4, 0.3, z, 0.2, 0.02, d, i % 2 ? HAZ : DARK); }
/** Стыковочный фланец на краю модуля — видно, какой стороной модуль «смотрит» наружу. */
function dock(g: GeoBuilder, x: number, z: number, rotY = 0) { g.box(x, 0.3, z, 0.9, 0.7, 0.16, IRON_D, { rotY }); g.box(x, 0.45, z, 0.6, 0.4, 0.2, HAZ, { rotY }); }
const fanGeo = (r: number, col = IRON_L) => () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, r * 0.22, 0.14, DARK, 8, 'y'); for (let i = 0; i < 4; i++) g.box(0, 0.03, 0, r * 2, 0.04, r * 0.34, col, { rotY: (i * Math.PI) / 4 }); return g.build(); };
const wheelGeo = (r: number, axis: 'x' | 'z', col = IRON_D) => () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, r, 0.16, col, 12, axis); g.cyl(0, 0, 0, r * 0.3, 0.24, BRASS, 8, axis); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; if (axis === 'x') g.box(0.09, -Math.cos(a) * r, -Math.sin(a) * r, 0.04, r * 2, 0.12, IRON, { rotX: a }); else g.box(0, -r, 0.09, 0.12, r * 2, 0.04, IRON, { rotZ: a }); } return g.build(); };

// ── 1. Металлургический комбинат ──
def({
  id: 'blast_furnace', name: 'Доменная печь', desc: 'Ядро металлургического комбината. Плавит чугун, сталь и балки большими партиями. Работает только вместе с воздуходувкой, коксовой батареей и литейным двором — ставьте их вплотную. 180 кВт.',
  cat: 'plants', kind: 'machine', size: [5, 5], height: 9, price: 60000, craft: [['steel_ingot', 60], ['stone_brick', 200], ['frame', 12], ['copper_pipe', 30]], power: 'elec', kw: 180, outI: 2, smog: 1.2, hp: 400,
  plant: ['bf_blower', 'bf_coke', 'bf_cast'], smoke: [[0, 9.4, -0.3], [1.9, 6.4, -1.9]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 4.96, 0.4, 4.96, CONC_D); hazard(g, 0, 2.3, 4.8, 0.3);
    // домна: расширяющийся кожух, пояса, колошник
    g.cone(0, 0.4, -0.3, 1.5, 2.2, BRICK_D, 12, 0, 1.75); g.cone(0, 2.6, -0.3, 1.75, 3.6, IRON_D, 12, 0, 1.15); g.cyl(0, 6.2, -0.3, 1.15, 1.0, IRON, 12, 'y'); g.cone(0, 7.2, -0.3, 1.15, 0.9, IRON_D, 12, 0, 0.5); g.cyl(0, 8.1, -0.3, 0.5, 1.0, DARK, 10, 'y');
    for (const y of [1.2, 2.6, 3.8, 5.0, 6.2, 7.2]) g.cyl(0, y, -0.3, 1.2 + (y < 2.6 ? 0.5 : y < 6.2 ? 0.62 - (y - 2.6) * 0.15 : 0), 0.12, BRASS_D, 12, 'y');
    // кольцевой воздухопровод с фурмами
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(Math.cos(a) * 1.95, 1.6, -0.3 + Math.sin(a) * 1.95, 0.5, 0.3, 0.3, PIPE_C, { rotY: -a }); g.box(Math.cos(a) * 1.7, 1.35, -0.3 + Math.sin(a) * 1.7, 0.16, 0.5, 0.16, IRON_D); }
    // площадки и лестницы
    for (const y of [2.9, 5.2]) { g.box(0, y, -0.3, 3.9, 0.08, 3.9, IRON_D); for (const [x, z] of [[-1.9, -2.2], [1.9, -2.2], [-1.9, 1.6], [1.9, 1.6]]) g.box(x, 0.4, z, 0.14, y - 0.4, 0.14, IRON); for (const x of [-1.9, 1.9]) railing(g, x, -2.2, x, 1.6, y + 0.08); }
    // наклонный скиповый подъёмник сзади и газоотвод
    g.box(1.9, 0.4, -1.9, 0.6, 7.6, 0.3, IRON, { rotX: 0.0, rotZ: 0.22 }); g.cyl(1.9, 0.4, -1.9, 0.34, 6.0, IRON_D, 10, 'y'); g.box(1.0, 7.4, -1.0, 2.2, 0.3, 0.3, PIPE_C, { rotY: 0.78 });
    // лётка и жёлоб к выходу
    g.box(0, 0.4, 1.5, 0.9, 0.5, 1.9, BRICK_D); g.box(0, 0.86, 1.5, 0.5, 0.06, 1.9, FIRE, { shade: 1.3 }); g.box(0, 0.5, 0.9, 0.8, 1.0, 0.3, DARK);
    chute(g, 0, 2.47);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.88, 1.5, 0.46, 0.06, 1.9, 0xffb040, { shade: 1.6 }); g.box(0, 0.6, 1.07, 0.6, 0.7, 0.04, 0xff7a2a, { shade: 1.5 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(Math.cos(a) * 1.72, 1.4, -0.3 + Math.sin(a) * 1.72, 0.1, 0.1, 0.1, 0xffa23a, { shade: 1.6 }); } return g.build(); },
});
def({
  id: 'bf_blower', name: 'Воздуходувка', desc: 'Модуль доменной печи: нагнетает горячий воздух. Ставится вплотную к домне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [3, 3], height: 4, price: 12000, craft: [['steel_ingot', 16], ['motor', 4], ['copper_pipe', 12]], moduleOf: 'blast_furnace', hp: 200,
  spin: { geo: wheelGeo(1.0, 'x'), at: [-1.2, 1.5, 0.2], axis: 'x', speed: 5 },
  model: () => {
    const g = new GeoBuilder();
    hall(g, 0.3, -0.3, 2.2, 2.2, 1.9, BRICK, SHEET_D);
    g.box(-1.2, 0, 0.2, 0.5, 0.5, 1.6, CONC_D); g.box(-1.2, 0.5, 0.2, 0.3, 1.0, 0.3, IRON_D);                 // станина маховика
    for (const x of [-0.2, 0.8]) { g.cyl(x, 2.3, -0.3, 0.42, 1.4, COPPER, 10, 'y'); g.cone(x, 3.7, -0.3, 0.42, 0.3, COPPER, 10, 0, 0.15); for (const y of [2.6, 3.2]) g.cyl(x, y, -0.3, 0.45, 0.06, BRASS_D, 10, 'y'); }   // воздухонагреватели
    pipeRun(g, -0.2, 1.4, 1.2, 1.0, 0.14); dock(g, 0.3, 1.42);
    return g.build();
  },
});
def({
  id: 'bf_coke', name: 'Коксовая батарея', desc: 'Модуль доменной печи: готовит топливо для плавки. Ставится вплотную к домне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [4, 3], height: 5, price: 14000, craft: [['stone_brick', 120], ['steel_ingot', 10], ['copper_pipe', 10]], moduleOf: 'blast_furnace', hp: 250, smoke: [[-1.4, 5.2, -0.9]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 3.96, 0.3, 2.96, CONC_D);
    g.box(0.2, 0.3, -0.1, 3.2, 1.7, 2.2, BRICK); g.box(0.2, 2.0, -0.1, 3.3, 0.14, 2.3, IRON_D);
    for (let i = 0; i < 7; i++) { g.box(-1.15 + i * 0.45, 0.4, 1.02, 0.3, 1.3, 0.05, DARK); g.box(-1.15 + i * 0.45, 0.45, 1.05, 0.22, 0.3, 0.03, FIRE, { shade: 0.8 }); g.box(-1.15 + i * 0.45, 2.14, -0.1, 0.2, 0.1, 0.2, IRON); }   // камеры и люки
    g.box(0.2, 2.14, 0.6, 3.2, 0.06, 0.12, IRON); g.box(0.2, 2.14, -0.8, 3.2, 0.06, 0.12, IRON); g.box(0.9, 2.2, -0.1, 0.7, 0.6, 1.5, HAZ);     // загрузочный вагон на рельсах
    stack(g, -1.4, -0.9, 0.36, 4.4);
    dock(g, 0.2, 1.42);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); for (let i = 0; i < 7; i++) g.box(-1.15 + i * 0.45, 0.45, 1.07, 0.2, 0.28, 0.02, 0xff8a2a, { shade: 1.5 }); return g.build(); },
});
def({
  id: 'bf_cast', name: 'Литейный двор', desc: 'Модуль доменной печи: разливает металл по формам. Ставится вплотную к домне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [3, 4], height: 4.2, price: 12000, craft: [['steel_ingot', 20], ['frame', 6], ['stone_brick', 40]], moduleOf: 'blast_furnace', hp: 220,
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, -0.9, 0, 0.08, 0.9, 0.08, IRON_D); g.cyl(0, -1.5, 0, 0.4, 0.6, IRON_D, 8, 'y'); g.cyl(0, -0.95, 0, 0.36, 0.06, 0xffa23a, 8, 'y'); return g.build(); }, at: [0, 3.5, 0], axis: 'x', speed: 1.6, rock: 0.22 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 3.96, CONC_D);
    for (const x of [-1.3, 1.3]) for (const z of [-1.7, 1.7]) g.box(x, 0.3, z, 0.18, 3.4, 0.18, IRON_D);                          // колонны крана
    for (const x of [-1.3, 1.3]) g.box(x, 3.6, 0, 0.2, 0.16, 3.7, IRON); g.box(0, 3.7, 0, 2.8, 0.2, 0.4, HAZ);                    // балки и мост крана
    g.box(0, 3.9, 0, 3.0, 0.08, 3.9, SHEET_D);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { g.box(-0.5 + c * 1.0, 0.3, -1.1 + r * 0.9, 0.7, 0.16, 0.6, IRON_D); g.box(-0.5 + c * 1.0, 0.42, -1.1 + r * 0.9, 0.52, 0.06, 0.42, FIRE, { shade: 0.75 }); }   // изложницы
    dock(g, 0, 1.92);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) g.box(-0.5 + c * 1.0, 0.44, -1.1 + r * 0.9, 0.5, 0.06, 0.4, 0xffb040, { shade: 1.6 }); return g.build(); },
});

// ── 2. Машиностроительный завод ──
def({
  id: 'assembly_plant', name: 'Главный сборочный цех', desc: 'Ядро машиностроительного завода. Собирает подшипники, двигатели, шасси и станки. Нужны кузнечный цех, сварочный пост и покрасочная камера вплотную. 220 кВт.',
  cat: 'plants', kind: 'machine', size: [6, 4], height: 5, price: 90000, craft: [['steel_beam', 40], ['frame', 20], ['motor', 12], ['circuit', 20]], power: 'elec', kw: 220, outI: 2, smog: 0.4, hp: 400,
  plant: ['ap_forge', 'ap_weld', 'ap_paint'],
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.16, 0.9, 0.16, HAZ); g.box(0, 0.9, 0.25, 0.14, 0.14, 0.7, HAZ); g.box(0, 0.6, 0.6, 0.1, 0.34, 0.1, IRON_D); return g.build(); }, at: [0, 4.1, 0.4], axis: 'y', speed: 1.2, rock: 0.9 },
  model: () => {
    const g = new GeoBuilder();
    hall(g, 0, -0.5, 5.6, 2.7, 2.6, SHEET, SHEET_D);
    g.box(0, 0, 1.5, 5.96, 0.3, 1.0, CONC_D); hazard(g, 0, 1.2, 5.6, 0.2);
    // открытая сборочная линия перед цехом: рольганг, изделия, порталы
    g.box(0, 0.3, 1.5, 5.4, 0.3, 0.7, IRON_D); for (let i = 0; i < 12; i++) g.cyl(-2.5 + i * 0.45, 0.62, 1.5, 0.07, 0.7, IRON_L, 6, 'z');
    // порталы сборки: два рельса вдоль линии (передний — на стойках, задний — на кронштейнах стены цеха)
    for (const z of [0.95, 1.95]) { g.box(0.8, 2.5, z, 3.95, 0.16, 0.12, HAZ); g.box(0.8, 2.66, z, 3.95, 0.03, 0.16, IRON_D); }
    for (const x of [-1.15, 0.15, 1.45, 2.75]) { g.box(x, 0.3, 1.95, 0.12, 2.2, 0.12, HAZ); g.box(x, 0.3, 1.95, 0.24, 0.06, 0.24, IRON_D); g.box(x, 2.35, 0.9, 0.1, 0.15, 0.14, IRON_D); }
    for (const x of [-1.15, 2.75]) g.box(x, 0.3, 1.02, 0.5, 0.04, 0.2, IRON_D);
    g.box(0, 2.9, -0.5, 1.2, 1.3, 1.2, SHEET_D); g.box(0, 4.1, -0.5, 1.4, 0.1, 1.4, IRON_D);            // башня крана
    for (const x of [-2.2, 2.2]) g.cyl(x, 2.9, -1.2, 0.3, 0.9, SHEET_D, 8, 'y');
    chute(g, -0.5, 1.97);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); for (const x of [2.1, 0.8, -0.5]) g.box(x, 2.45, 1.95, 0.4, 0.05, 0.08, 0xfff2b0, { shade: 1.6 }); return g.build(); },
});
def({
  id: 'ap_forge', name: 'Кузнечный цех', desc: 'Модуль сборочного цеха: паровой молот куёт заготовки. Ставится вплотную к цеху или к другому его модулю.',
  cat: 'plants', kind: 'module', size: [3, 3], height: 4.4, price: 16000, craft: [['steel_beam', 12], ['stone_brick', 60], ['motor', 2]], moduleOf: 'assembly_plant', hp: 250, smoke: [[0.9, 4.6, -0.9]],
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, -1.0, 0, 0.5, 1.0, 0.5, IRON_D); g.box(0, -1.2, 0, 0.62, 0.22, 0.62, IRON); return g.build(); }, at: [-0.3, 2.6, 0.3], axis: 'x', speed: 6, rock: 0.13 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 2.96, CONC_D);
    g.box(-0.3, 0.3, 0.3, 1.0, 0.5, 1.0, IRON_D); g.box(-0.3, 0.8, 0.3, 0.6, 0.12, 0.6, FIRE, { shade: 0.8 });           // наковальня с заготовкой
    for (const x of [-0.85, 0.25]) g.box(x, 0.3, 0.3, 0.2, 3.0, 0.5, IRON); g.box(-0.3, 3.1, 0.3, 1.5, 0.5, 0.7, IRON_D); g.cyl(-0.3, 3.6, 0.3, 0.26, 0.6, BRASS, 8, 'y');   // станина молота
    g.box(0.9, 0.3, -0.9, 1.0, 1.4, 1.0, BRICK); g.box(0.9, 0.5, -0.38, 0.5, 0.6, 0.05, DARK); stack(g, 0.9, -0.9, 0.24, 2.6, BRICK, 1.5);   // горн
    dock(g, 0, 1.42);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(-0.3, 0.83, 0.3, 0.56, 0.1, 0.56, 0xffb040, { shade: 1.6 }); g.box(0.9, 0.55, -0.36, 0.44, 0.5, 0.03, 0xff7a2a, { shade: 1.5 }); return g.build(); },
});
def({
  id: 'ap_weld', name: 'Сварочный пост', desc: 'Модуль сборочного цеха: роботы сваривают рамы. Ставится вплотную к цеху или к другому его модулю.',
  cat: 'plants', kind: 'module', size: [3, 2], height: 3, price: 18000, craft: [['steel_beam', 8], ['motor', 6], ['circuit', 10]], moduleOf: 'assembly_plant', hp: 180,
  spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.2, 0.3, HAZ, 8, 'y'); g.box(0, 0.3, 0, 0.16, 0.9, 0.16, HAZ); g.box(0, 1.1, 0.3, 0.14, 0.14, 0.8, HAZ); g.box(0, 0.8, 0.66, 0.08, 0.4, 0.08, IRON_D); return g.build(); }, at: [-0.7, 0.5, -0.2], axis: 'y', speed: 2, rock: 0.7 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 1.96, CONC_D); hazard(g, 0, 0.8, 2.8, 0.2);
    g.box(-0.7, 0.3, -0.2, 0.6, 0.2, 0.6, IRON_D); g.box(0.6, 0.3, 0.1, 1.2, 0.5, 0.9, IRON_D); g.box(0.6, 0.8, 0.1, 1.0, 0.3, 0.6, 0x4a6a8a);   // стол с рамой
    for (const x of [-1.35, 1.35]) g.box(x, 0.3, -0.85, 0.12, 2.3, 0.12, IRON); g.box(0, 2.5, -0.85, 2.82, 0.14, 0.14, IRON); g.box(0, 0.3, -0.9, 2.7, 2.0, 0.05, 0x3a2a1a);   // защитный экран
    for (const x of [1.1, 1.3]) g.cyl(x, 0.3, -0.5, 0.11, 1.0, x > 1.2 ? 0x3a6ab0 : 0xb03a3a, 8, 'y');                                                    // баллоны
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.2, 1.12, 0.1, 0.12, 0.12, 0.12, 0xbfe8ff, { shade: 2 }); return g.build(); },
});
def({
  id: 'ap_paint', name: 'Покрасочная камера', desc: 'Модуль сборочного цеха: красит и сушит готовые изделия. Ставится вплотную к цеху или к другому его модулю.',
  cat: 'plants', kind: 'module', size: [3, 3], height: 3.6, price: 15000, craft: [['steel_beam', 10], ['plastic', 30], ['motor', 3]], moduleOf: 'assembly_plant', hp: 180,
  spin: { geo: fanGeo(0.5), at: [0, 3.05, -0.4], axis: 'y', speed: 9 },
  model: () => {
    const g = new GeoBuilder();
    hall(g, 0, -0.2, 2.6, 2.3, 2.1, 0xd8dde4, TEAL_D);
    g.box(0, 0.3, 0.98, 1.2, 1.6, 0.05, TEAL); g.box(0, 1.0, 1.01, 0.5, 0.4, 0.03, GLASS_F);                                   // ворота камеры
    g.cyl(0, 2.5, -0.4, 0.6, 0.5, SHEET_D, 10, 'y');                                                                              // вытяжка
    for (const [x, c] of [[-1.0, 0xd23a2a], [-0.6, 0xe0b020], [0.6, 0x3a6ab0], [1.0, 0x4a9a4a]] as [number, number][]) g.cyl(x, 0.3, 1.25, 0.14, 0.4, c, 8, 'y');   // бочки с краской
    return g.build();
  },
});

// ── 3. Химический комбинат ──
def({
  id: 'chem_plant', name: 'Реакторная колонна', desc: 'Ядро химического комбината. Делает полимер, удобрения и композит. Нужны теплообменник, ректификатор и насосная станция вплотную. 200 кВт.',
  cat: 'plants', kind: 'machine', size: [5, 5], height: 10, price: 110000, craft: [['steel_beam', 30], ['copper_pipe', 80], ['plastic', 40], ['circuit', 30]], power: 'elec', kw: 200, outI: 2, smog: 0.9, hp: 400,
  plant: ['cp_heat', 'cp_rect', 'cp_pump'], smoke: [[1.8, 10.2, -1.8]],
  spin: { geo: fanGeo(0.7), at: [-1.6, 3.35, 1.3], axis: 'y', speed: 7 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 4.96, 0.4, 4.96, CONC_D); hazard(g, 0, 2.3, 4.8, 0.3);
    tankV(g, 0, -0.4, 1.1, 6.6, 0xd8dde4, 0.4); for (const y of [2.2, 4.2, 6.2]) { g.box(0, y, -0.4, 3.0, 0.08, 3.0, IRON_D); for (const sx of [-1.45, 1.45]) railing(g, sx, -1.85, sx, 1.05, y + 0.08); }
    for (const [x, z] of [[-1.5, -1.9], [1.5, -1.9], [-1.5, 1.1], [1.5, 1.1]]) g.box(x, 0.4, z, 0.14, 6.0, 0.14, IRON);
    stack(g, 1.8, -1.8, 0.3, 9.2, IRON_D);                                                                                       // факельная труба
    tankV(g, -1.6, 1.3, 0.62, 2.2, TEAL, 0.4); g.cyl(-1.6, 2.9, 1.3, 0.75, 0.4, SHEET_D, 10, 'y');                                // градирня с вентилятором
    tankV(g, 1.6, 1.2, 0.55, 1.8, 0xe0b020, 0.4);
    pipeRun(g, -1.6, 1.6, 1.4, 0.6, 0.12); pipeRun(g, -1.0, 1.9, 3.0, -1.6, 0.1, TEAL); g.cyl(1.05, 0.4, 0.3, 0.1, 5.0, PIPE_C, 8, 'y');
    chute(g, 0, 2.47);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); for (const y of [2.6, 4.6]) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; g.box(Math.cos(a) * 1.12, y, -0.4 + Math.sin(a) * 1.12, 0.14, 0.2, 0.14, 0x78ffd0, { shade: 1.8 }); } return g.build(); },
});
def({
  id: 'cp_heat', name: 'Теплообменник', desc: 'Модуль химкомбината: греет и охлаждает потоки. Ставится вплотную к колонне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [3, 2], height: 3, price: 20000, craft: [['steel_beam', 8], ['copper_pipe', 40], ['copper_wire', 30]], moduleOf: 'chem_plant', hp: 180,
  spin: { geo: fanGeo(0.42), at: [0.9, 2.3, 0], axis: 'y', speed: 10 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 1.96, CONC_D);
    for (const [y, z] of [[0.9, -0.4], [0.9, 0.4], [1.6, 0]]) { g.cyl(-0.4, y, z, 0.3, 1.8, COPPER, 10, 'x'); for (const x of [-1.3, 0.5]) g.cyl(x, y, z, 0.34, 0.08, IRON_D, 10, 'x'); }
    for (const x of [-1.1, 0.3]) g.box(x, 0.3, 0, 0.14, 0.5, 1.2, IRON_D);
    g.box(0.9, 0.3, 0, 0.9, 1.7, 0.9, SHEET); g.cyl(0.9, 2.0, 0, 0.5, 0.3, SHEET_D, 10, 'y');
    return g.build();
  },
});
def({
  id: 'cp_rect', name: 'Ректификатор', desc: 'Модуль химкомбината: разделяет смеси на фракции. Ставится вплотную к колонне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [3, 3], height: 8, price: 24000, craft: [['steel_beam', 14], ['copper_pipe', 50], ['plastic', 20]], moduleOf: 'chem_plant', hp: 220,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 2.96, CONC_D);
    tankV(g, -0.5, -0.4, 0.5, 6.6, 0xd8dde4); tankV(g, 0.7, -0.5, 0.36, 4.6, SHEET_L); tankV(g, 0.6, 0.7, 0.42, 2.0, TEAL);
    for (const y of [2.4, 4.6]) { g.box(-0.5, y, -0.4, 1.8, 0.07, 1.8, IRON_D); for (const sx of [-0.85, 0.85]) railing(g, -0.5 + sx, -1.25, -0.5 + sx, 0.45, y + 0.07); }
    g.box(-0.3, 5.2, -0.45, 1.0, 0.14, 0.14, PIPE_C); g.box(0.1, 3.0, 0.1, 0.12, 0.12, 1.0, PIPE_C); dock(g, -0.4, 1.42);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); for (const y of [1.5, 3.4, 5.4]) g.box(-0.5, y, 0.11, 0.16, 0.22, 0.04, 0x78ffd0, { shade: 1.8 }); return g.build(); },
});
def({
  id: 'cp_pump', name: 'Насосная станция', desc: 'Модуль химкомбината: гонит сырьё по контурам. Ставится вплотную к колонне или к другому её модулю.',
  cat: 'plants', kind: 'module', size: [2, 3], height: 2.6, price: 16000, craft: [['steel_beam', 6], ['motor', 8], ['copper_pipe', 30]], moduleOf: 'chem_plant', hp: 160,
  spin: { geo: wheelGeo(0.42, 'z', TEAL_D), at: [0, 1.0, 0.75], axis: 'z', speed: 8 },
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.3, 2.96, CONC_D);
    hall(g, 0, -0.7, 1.6, 1.3, 1.5, TEAL, TEAL_D);
    g.box(0, 0.3, 0.6, 1.0, 0.3, 1.2, IRON_D); g.cyl(0, 1.0, 0.45, 0.4, 0.5, TEAL_D, 10, 'z'); g.cyl(0, 1.0, 1.05, 0.26, 0.5, IRON, 8, 'z');   // насос и мотор
    g.cyl(0.55, 0.3, 0.45, 0.1, 1.5, PIPE_C, 8, 'y'); g.cyl(-0.55, 0.3, 0.45, 0.1, 1.1, PIPE_C, 8, 'y');
    return g.build();
  },
});

// ═════════════ ЭНЕРГОБЛОКИ v2: новые модели котла, турбины, дизеля и реактора + модули-усилители ═════════════
const RIVET = 0x3a3634, GAUGE = 0xf0eadc, STEAM_W = 0xd8d4cc;
/** Заклёпки по кольцу горизонтального барабана (ось z). */
function rivetsZ(g: GeoBuilder, x: number, y: number, z: number, r: number, n = 10) { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.box(x + Math.cos(a) * r, y + Math.sin(a) * r - 0.02, z, 0.04, 0.04, 0.04, RIVET); } }
/** Манометр: корпус, белая шкала, стрелка. */
function gauge(g: GeoBuilder, x: number, y: number, z: number, r = 0.12) { g.cyl(x, y, z, r, 0.05, BRASS, 10, 'z'); g.cyl(x, y, z + 0.02, r * 0.8, 0.03, GAUGE, 10, 'z'); g.box(x + r * 0.25, y - 0.01, z + 0.04, r * 0.6, 0.02, 0.01, RED, { rotZ: 0.6 }); }
/** Колесо-маховик на оси x (для spin). */
const flywheelX = (r: number, col = IRON_D) => () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, r, 0.1, col, 14, 'x'); g.cyl(0, 0, 0, r * 0.82, 0.12, DARK, 14, 'x'); for (let i = 0; i < 6; i++) g.box(0, -0.03, 0, 0.08, 0.06, r * 1.7, col, { rotX: (i * Math.PI) / 6 }); g.cyl(0, 0, 0, r * 0.2, 0.18, BRASS, 8, 'x'); return g.build(); };

function boilerV2(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  // кирпичная топка с чугунной обвязкой
  g.box(0, 0, 0, 1.96, 0.12, 1.96, STONE_D);
  for (let row = 0; row < 4; row++) g.box(0, 0.12 + row * 0.2, 0.05, 1.84 - row * 0.02, 0.2, 1.7, row % 2 ? BRICK_D : BRICK);
  for (const x of [-0.92, 0.92]) for (const z of [-0.8, 0.9]) g.box(x, 0.12, z, 0.1, 0.82, 0.1, IRON_D);
  g.box(0, 0.94, 0.05, 1.9, 0.06, 1.76, IRON_D);
  // дверца топки, поддувало, ручка
  g.box(0, 0.2, 0.91, 0.72, 0.52, 0.04, DARK); g.box(0, 0.2, 0.93, 0.78, 0.04, 0.03, IRON); g.box(0, 0.7, 0.93, 0.78, 0.04, 0.03, IRON);
  g.box(0.3, 0.42, 0.95, 0.14, 0.04, 0.04, BRASS);
  // барабан котла с бандажами и заклёпками
  g.cyl(0, 1.42, 0.0, 0.58, 1.72, COPPER, 14, 'z');
  for (const z of [-0.7, -0.2, 0.3, 0.75]) { g.cyl(0, 1.42, z, 0.61, 0.07, BRASS_D, 14, 'z'); rivetsZ(g, 0, 1.42, z, 0.62); }
  g.cyl(0, 1.42, 0.87, 0.5, 0.04, BRASS, 14, 'z');
  for (const x of [-0.6, 0.6]) g.box(x, 0.94, 0.0, 0.14, 0.5, 1.2, IRON_D); // опоры барабана
  // сухопарник, предохранительный клапан, свисток
  g.cyl(0.18, 1.95, -0.1, 0.17, 0.32, BRASS, 10, 'y'); g.cone(0.18, 2.27, -0.1, 0.17, 0.1, BRASS_D, 10, 0, 0.08);
  g.cyl(-0.28, 1.95, 0.35, 0.05, 0.3, IRON_D, 6, 'y'); g.box(-0.28, 2.18, 0.35, 0.36, 0.04, 0.05, IRON_D); g.cyl(-0.12, 2.12, 0.35, 0.07, 0.08, RED, 8, 'y');
  g.cyl(0.42, 1.95, 0.45, 0.04, 0.25, BRASS, 6, 'y'); g.cyl(0.42, 2.2, 0.45, 0.06, 0.16, BRASS_D, 8, 'y');
  // водомерное стекло и манометры на торце
  gauge(g, -0.25, 1.62, 0.9); gauge(g, 0.22, 1.66, 0.9, 0.1);
  g.box(0.42, 1.12, 0.9, 0.06, 0.42, 0.04, IRON_D); g.box(0.42, 1.16, 0.93, 0.03, 0.34, 0.02, GLASS_F);
  // дымовая труба сзади слева
  g.cyl(-0.55, 0.94, -0.65, 0.2, 2.4, IRON_D, 10, 'y'); g.cyl(-0.55, 3.2, -0.65, 0.26, 0.14, DARK, 10, 'y');
  for (const y of [1.4, 2.2]) g.cyl(-0.55, y, -0.65, 0.22, 0.05, BRASS_D, 10, 'y');
  // питательный насос сбоку (его маховик крутится)
  g.box(0.86, 0.12, -0.45, 0.2, 0.55, 0.5, IRON_D); g.cyl(0.86, 0.95, -0.45, 0.09, 0.5, IRON, 8, 'y');
  pipeRun(g, 0.6, 0.95, 1.2, -0.45, 0.05);
  // угольный бункер у топки
  g.box(-0.72, 0.12, 0.55, 0.42, 0.4, 0.5, WOOD_D); g.box(-0.72, 0.5, 0.55, 0.36, 0.06, 0.44, DARK);
  return g.build();
}
Object.assign(BUILDINGS.boiler, {
  model: boilerV2, height: 2.4,
  smoke: [[-0.55, 3.45, -0.65]],
  glow: () => { const g = new GeoBuilder(); g.box(0, 0.24, 0.94, 0.62, 0.42, 0.02, FIRE, { shade: 1.4 }); g.box(0, 0.13, 0.95, 0.5, 0.06, 0.02, 0xffc860, { shade: 1.6 }); return g.build(); },
  spin: { geo: flywheelX(0.3), at: [0.97, 0.62, -0.45], axis: 'x', speed: 5 },
} as Partial<BDef>);
Object.assign(BUILDINGS.boiler2, { model: tint(boilerV2, MK2), height: 2.4, smoke: BUILDINGS.boiler.smoke, glow: BUILDINGS.boiler.glow, spin: { ...BUILDINGS.boiler.spin!, geo: tint(BUILDINGS.boiler.spin!.geo, MK2), speed: 8 } } as Partial<BDef>);

Object.assign(BUILDINGS.steam_gen, {
  height: 2.5, smoke: [[-0.55, 2.0, -0.75]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.22, 1.9, CONC_D); g.box(0, 0.22, 0, 1.8, 0.1, 1.2, IRON_D);
    // турбина: расширяющийся кожух с фланцами
    g.cyl(-0.55, 0.9, 0, 0.42, 0.7, SHEET_L, 12, 'x'); g.cyl(-0.12, 0.9, 0, 0.5, 0.3, SHEET_L, 12, 'x');
    for (const x of [-0.9, -0.55, -0.24, 0.02]) g.cyl(x, 0.9, 0, x > -0.3 ? 0.53 : 0.45, 0.05, BRASS_D, 12, 'x');
    g.box(-0.35, 0.32, 0, 0.9, 0.2, 0.6, IRON_D);
    // впуск пара сзади + стопорный клапан
    g.cyl(-0.7, 1.3, -0.45, 0.09, 0.5, PIPE_C, 8, 'y'); pipeRun(g, -0.7, -0.7, 1.8, -0.7, 0.09); g.cyl(-0.7, 1.8, -0.45, 0.14, 0.1, RED, 8, 'z');
    g.cyl(-0.7, 1.4, -0.75, 0.09, 0.5, PIPE_C, 8, 'z');
    // генератор: синий корпус с рёбрами охлаждения и клеммами
    g.cyl(0.5, 0.9, 0, 0.58, 0.82, E_BLUE, 14, 'x');
    for (let i = 0; i < 6; i++) g.cyl(0.18 + i * 0.13, 0.9, 0, 0.62, 0.03, E_DARK, 14, 'x');
    g.box(0.5, 0.3, 0, 0.84, 0.2, 1.1, IRON_D);
    g.box(0.5, 1.45, 0.25, 0.4, 0.22, 0.3, E_DARK);
    for (const x of [0.38, 0.5, 0.62]) { g.cyl(x, 1.67, 0.25, 0.04, 0.16, INS, 6, 'y'); g.cyl(x, 1.83, 0.25, 0.06, 0.04, INS, 6, 'y'); }
    // регулятор Уатта: стойка (шары крутятся отдельно)
    g.cyl(-0.12, 1.38, 0, 0.05, 0.6, BRASS, 6, 'y');
    // пульт с приборами спереди
    g.box(0.1, 0.32, 0.72, 0.7, 0.75, 0.14, E_DARK); gauge(g, -0.05, 0.85, 0.8, 0.09); gauge(g, 0.25, 0.85, 0.8, 0.09);
    g.box(0.1, 0.5, 0.8, 0.5, 0.12, 0.02, IRON_L);
    // поручни
    for (const x of [-0.95, 0.95]) { g.box(x, 0.32, 0.85, 0.04, 0.6, 0.04, HAZ); }
    g.box(0, 0.9, 0.85, 1.9, 0.04, 0.04, HAZ);
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.1, 0.66, 0.8, 0.12, 0.08, 0.02, GLASS_G, { shade: 1.6 }); g.box(0.35, 0.66, 0.8, 0.08, 0.08, 0.02, 0xffc860, { shade: 1.6 }); return g.build(); },
  spin: { geo: () => { const g = new GeoBuilder(); for (const s of [-1, 1]) { g.box(s * 0.12, 0.05, 0, 0.26, 0.03, 0.03, BRASS_D, { rotZ: s * 0.6 }); g.cyl(s * 0.24, -0.02, 0, 0.08, 0.16, BRASS, 8, 'y'); } g.cyl(0, 0.1, 0, 0.05, 0.08, IRON_D, 6, 'y'); return g.build(); }, at: [-0.12, 1.85, 0], axis: 'y', speed: 7 },
} as Partial<BDef>);

Object.assign(BUILDINGS.diesel_gen, {
  height: 2.1, smoke: [[0.55, 2.35, -0.55], [0.25, 2.35, -0.55]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.18, 1.96, IRON_D); hazard(g, 0, 0.9, 1.9, 0.12);
    // рама и блок цилиндров (V-образный)
    g.box(-0.1, 0.18, -0.05, 1.3, 0.35, 1.0, DARK);
    for (const s of [-1, 1]) { g.box(-0.1, 0.53, -0.05 + s * 0.24, 1.2, 0.4, 0.36, 0x6a3a2a, { rotX: s * 0.35 }); for (let i = 0; i < 4; i++) g.box(-0.52 + i * 0.28, 0.9, -0.05 + s * 0.33, 0.2, 0.12, 0.22, IRON_L, { rotX: s * 0.35 }); }
    g.box(-0.1, 0.55, -0.05, 1.1, 0.25, 0.18, IRON);
    // выпускные коллекторы → трубы
    for (const x of [0.25, 0.55]) { g.cyl(x, 0.9, -0.55, 0.08, 1.35, IRON_D, 8, 'y'); g.cyl(x, 2.18, -0.55, 0.1, 0.1, DARK, 8, 'y'); }
    pipeRun(g, -0.6, 0.6, 0.95, -0.42, 0.07, IRON_D);
    // радиатор спереди (вентилятор крутится отдельно)
    g.box(0, 0.18, 0.78, 1.5, 1.1, 0.24, SHEET_D);
    for (let i = 0; i < 9; i++) g.box(-0.6 + i * 0.15, 0.3, 0.91, 0.04, 0.86, 0.02, DARK);
    g.cyl(0, 0.75, 0.92, 0.42, 0.03, IRON_D, 14, 'z');
    // генератор сбоку и щит
    g.cyl(-0.75, 0.62, -0.05, 0.36, 0.42, E_BLUE, 12, 'x'); for (const x of [-0.85, -0.65]) g.cyl(x, 0.62, -0.05, 0.38, 0.03, E_DARK, 12, 'x');
    g.box(0.8, 0.18, -0.15, 0.3, 0.85, 0.5, E_DARK); gauge(g, 0.8, 0.8, 0.12, 0.08); g.box(0.8, 0.5, 0.11, 0.18, 0.08, 0.02, IRON_L);
    // топливный бак сзади
    g.cyl(-0.4, 0.4, -0.8, 0.2, 0.9, RED, 10, 'x'); g.cyl(-0.4, 0.6, -0.8, 0.06, 0.08, BRASS, 6, 'y');
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.8, 0.66, 0.12, 0.06, 0.06, 0.02, 0x7fff6a, { shade: 1.6 }); g.box(0.8, 0.38, 0.12, 0.06, 0.06, 0.02, 0xffa040, { shade: 1.6 }); return g.build(); },
  spin: { geo: () => { const g = new GeoBuilder(); for (let i = 0; i < 5; i++) g.box(0, -0.03, 0, 0.12, 0.06, 0.72, IRON_L, { rotZ: (i * Math.PI * 2) / 5, rotY: 0 }); g.cyl(0, 0, 0, 0.09, 0.08, DARK, 8, 'z'); return g.build(); }, at: [0, 0.75, 0.97], axis: 'z', speed: 14 },
} as Partial<BDef>);

Object.assign(BUILDINGS.reactor, {
  height: 5,
  smoke: [[-0.95, 5.0, -0.95]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 2.96, 0.3, 2.96, CONC_D); hazard(g, 0, 1.38, 2.9, 0.16);
    // защитная оболочка: бетонный цилиндр + купол
    g.cyl(0.25, 0.3, -0.2, 1.08, 1.9, CONC, 16, 'y');
    for (const y of [0.7, 1.3, 1.9]) g.cyl(0.25, y, -0.2, 1.1, 0.07, CONC_D, 16, 'y');
    g.cone(0.25, 2.2, -0.2, 1.08, 0.55, CONC, 16, 0, 0.62); g.cone(0.25, 2.75, -0.2, 0.62, 0.22, CONC_D, 16, 0, 0.2);
    // приводы регулирующих стержней на крыше
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.cyl(0.25 + Math.cos(a) * 0.28, 2.95, -0.2 + Math.sin(a) * 0.28, 0.06, 0.45, IRON_L, 6, 'y'); g.box(0.25 + Math.cos(a) * 0.28, 3.4, -0.2 + Math.sin(a) * 0.28, 0.1, 0.06, 0.1, HAZ); }
    // главные циркуляционные трубы к парогенератору
    tankV(g, -0.95, 0.8, 0.32, 1.8, SHEET_L);
    pipeRun(g, -0.95, -0.3, 1.2, 0.8, 0.12, IRON_L); pipeRun(g, -0.95, -0.3, 1.6, 0.6, 0.1, PIPE_C);
    // вентиляционная труба (дым/пар)
    g.cyl(-0.95, 0.3, -0.95, 0.24, 4.3, CONC_D, 10, 'y'); for (const y of [1.5, 2.7, 3.9]) g.cyl(-0.95, y, -0.95, 0.27, 0.12, RED, 10, 'y');
    // шлюз отходов спереди и смотровое окно
    g.box(1.1, 0.3, 1.2, 0.6, 0.9, 0.2, IRON_D); g.box(1.1, 0.35, 1.32, 0.42, 0.6, 0.04, HAZ); g.box(1.1, 0.95, 1.31, 0.3, 0.3, 0.03, DARK);
    g.box(0.25, 0.9, 0.86, 0.5, 0.36, 0.06, IRON_D);
    // вход воды сзади
    g.cyl(0.6, 0.6, -1.3, 0.14, 0.5, PIPE_C, 8, 'z'); g.cyl(0.6, 0.6, -1.5, 0.2, 0.08, BRASS_D, 8, 'z');
    return g.build();
  },
  glow: () => { const g = new GeoBuilder(); g.box(0.25, 0.96, 0.9, 0.38, 0.24, 0.02, NEON, { shade: 1.5 }); g.box(1.1, 1.0, 1.33, 0.22, 0.2, 0.02, URAN, { shade: 1.5 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.box(0.25 + Math.cos(a) * 0.28, 3.47, -0.2 + Math.sin(a) * 0.28, 0.06, 0.04, 0.06, URAN, { shade: 1.6 }); } return g.build(); },
  spin: { geo: () => { const g = new GeoBuilder(); for (let i = 0; i < 4; i++) g.box(0, 0, 0, 0.06, 0.04, 0.5, IRON_L, { rotY: (i * Math.PI) / 4 }); g.cyl(0, -0.02, 0, 0.08, 0.08, DARK, 8, 'y'); return g.build(); }, at: [0.25, 2.97, -0.2], axis: 'y', speed: 2 },
} as Partial<BDef>);

// ── модули-усилители (необязательные, ставятся вплотную) ──
def({
  id: 'pw_econ', name: 'Экономайзер', desc: 'Модуль котла: подогревает питательную воду уходящими газами — котёл даёт на 35% больше пара на том же топливе. Ставится вплотную к котлу.',
  cat: 'power', kind: 'module', size: [1, 2], height: 2.2, price: 1600, craft: [['copper_pipe', 8], ['iron_plate', 6], ['brick', 10]], boostFor: ['boiler', 'boiler2'], boost: 1.35,
  smoke: [[0, 2.4, -0.6]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.96, 0.15, 1.96, STONE_D); g.box(0, 0.15, 0, 0.8, 1.3, 1.6, BRICK);
    g.box(0, 1.45, 0, 0.86, 0.08, 1.7, IRON_D);
    for (let i = 0; i < 5; i++) g.cyl(0, 0.4 + i * 0.2, 0.82, 0.05, 0.7, COPPER, 6, 'x');
    g.cyl(0, 1.5, 0.3, 0.12, 1.3, PIPE_C, 8, 'z'); g.cyl(0, 1.53, -0.6, 0.16, 0.8, IRON_D, 8, 'y');
    gauge(g, 0.2, 1.0, 0.82, 0.08);
    return g.build();
  },
  spin: { geo: flywheelX(0.22), at: [0.47, 0.7, -0.4], axis: 'x', speed: 6 },
});
def({
  id: 'pw_cond', name: 'Конденсатор', desc: 'Модуль парового генератора: охлаждает отработанный пар, турбина выдаёт на 35% больше электричества. Ставится вплотную к генератору.',
  cat: 'power', kind: 'module', size: [2, 1], height: 1.6, price: 3200, craft: [['copper_pipe', 10], ['iron_plate', 8], ['motor', 1]], boostFor: ['steam_gen'], boost: 1.35,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.15, 0.96, CONC_D);
    g.cyl(-0.2, 0.7, 0, 0.38, 1.3, SHEET_L, 12, 'x'); for (const x of [-0.75, -0.2, 0.35]) g.cyl(x, 0.7, 0, 0.41, 0.05, BRASS_D, 12, 'x');
    for (let i = 0; i < 8; i++) g.box(-0.75 + i * 0.16, 1.06, 0, 0.03, 0.12, 0.7, IRON_L);
    for (const x of [-0.7, 0.3]) g.box(x, 0.15, 0, 0.12, 0.25, 0.6, IRON_D);
    g.box(0.72, 0.15, 0, 0.4, 0.45, 0.5, E_BLUE); pipeRun(g, 0.45, 0.72, 0.5, 0.2, 0.06);
    gauge(g, -0.2, 0.75, 0.4, 0.08);
    return g.build();
  },
  spin: { geo: flywheelX(0.2, E_DARK), at: [0.94, 0.4, 0], axis: 'x', speed: 10 },
});
def({
  id: 'pw_turbo', name: 'Турбонаддув', desc: 'Модуль дизельного генератора: турбина на выхлопе нагнетает воздух — +40% мощности. Ставится вплотную к генератору.',
  cat: 'power', kind: 'module', size: [1, 1], height: 1.3, price: 4500, craft: [['motor', 1], ['steel_ingot', 4], ['iron_plate', 4]], boostFor: ['diesel_gen'], boost: 1.4,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.96, 0.15, 0.96, IRON_D);
    g.cyl(0, 0.15, 0, 0.12, 0.45, IRON_D, 8, 'y');
    g.cyl(0, 0.75, 0, 0.32, 0.26, IRON_L, 14, 'z'); g.cyl(0, 0.75, -0.18, 0.2, 0.14, DARK, 10, 'z');
    g.cyl(0.32, 0.75, 0, 0.11, 0.4, IRON_L, 8, 'x'); g.cyl(0, 1.05, 0, 0.1, 0.25, IRON_D, 8, 'y');
    g.box(0, 0.15, 0.32, 0.8, 0.3, 0.18, SHEET_D); for (let i = 0; i < 5; i++) g.box(-0.3 + i * 0.15, 0.2, 0.42, 0.03, 0.2, 0.02, DARK);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); for (let i = 0; i < 7; i++) g.box(0, -0.02, 0, 0.04, 0.04, 0.34, BRASS, { rotZ: (i * Math.PI) / 7 }); g.cyl(0, 0, 0, 0.06, 0.06, DARK, 8, 'z'); return g.build(); }, at: [0, 0.75, 0.15], axis: 'z', speed: 30 },
});
def({
  id: 'pw_tower', name: 'Градирня', desc: 'Модуль атомного реактора: охлаждает контур — реактор безопасно работает на 25% мощнее. Ставится вплотную к реактору.',
  cat: 'power', kind: 'module', size: [2, 2], height: 4.2, price: 30000, craft: [['steel_ingot', 20], ['stone_brick', 60], ['motor', 2]], boostFor: ['reactor'], boost: 1.25,
  smoke: [[0, 4.4, 0]],
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 1.96, 0.2, 1.96, CONC_D);
    for (let i = 0; i < 6; i++) g.cyl(Math.cos(i) * 0.7, 0.2, Math.sin(i) * 0.7, 0.05, 0.5, CONC_D, 6, 'y');
    g.cone(0, 0.7, 0, 0.95, 1.6, CONC, 18, 0, 0.62); g.cone(0, 2.3, 0, 0.62, 1.7, CONC, 18, 0, 0.8);
    for (const y of [1.4, 2.3, 3.2]) g.cyl(0, y, 0, y === 2.3 ? 0.64 : y < 2 ? 0.8 : 0.72, 0.05, CONC_D, 18, 'y');
    g.cyl(0, 3.98, 0, 0.8, 0.06, RED, 18, "y"); g.cyl(0, 3.9, 0, 0.74, 0.16, DARK, 18, "y");
    pipeRun(g, -0.9, -0.3, 0.45, 0.85, 0.08, PIPE_C);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.08, 0.04, 1.2, IRON_L, { rotY: (i * Math.PI) / 3 }); return g.build(); }, at: [0, 2.6, 0], axis: 'y', speed: 3 },
});
def({
  id: 'pw_gear', name: 'Редуктор ветряка', desc: 'Модуль ветряка: мультипликатор с маховиком — +30% выработки. Ставится вплотную к ветряку.',
  cat: 'power', kind: 'module', size: [1, 1], height: 1.0, price: 2200, craft: [['gear', 8], ['iron_plate', 4], ['coil', 1]], boostFor: ['windmill'], boost: 1.3,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.96, 0.15, 0.96, STONE_D); g.box(0, 0.15, -0.1, 0.6, 0.45, 0.5, IRON_D); g.box(0, 0.6, -0.1, 0.5, 0.06, 0.4, IRON);
    g.cyl(0, 0.38, 0.25, 0.08, 0.3, BRASS, 8, 'z'); g.box(0.3, 0.15, 0.2, 0.2, 0.3, 0.3, E_BLUE);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.3, 0.06, BRASS, 12, 'z'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.box(Math.cos(a) * 0.32, Math.sin(a) * 0.32 - 0.03, 0, 0.06, 0.06, 0.06, BRASS_D); } return g.build(); }, at: [0, 0.38, 0.42], axis: 'z', speed: 5 },
});
def({
  id: 'pw_tracker', name: 'Поворотный трекер', desc: 'Модуль солнечной панели: следит за солнцем и поворачивает зеркало — +30% выработки. Ставится вплотную к панели.',
  cat: 'power', kind: 'module', size: [1, 1], height: 1.4, price: 5000, craft: [['solar_cell', 2], ['motor', 1], ['steel_ingot', 2]], boostFor: ['solar'], boost: 1.3,
  model: () => {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.8, 0.12, 0.8, CONC_D); g.cyl(0, 0.12, 0, 0.07, 0.8, IRON_L, 8, 'y'); g.box(0, 0.12, 0.2, 0.2, 0.22, 0.14, E_DARK);
    return g.build();
  },
  spin: { geo: () => { const g = new GeoBuilder(); g.box(0, 0, 0, 0.9, 0.04, 0.7, E_DARK); g.box(0, 0.04, 0, 0.84, 0.01, 0.64, 0x2a4a8a); for (let i = 0; i < 3; i++) g.box(-0.28 + i * 0.28, 0.05, 0, 0.01, 0.01, 0.62, IRON_L); return g.build(); }, at: [0, 0.98, 0], axis: 'x', speed: 0.5, rock: 0.45 },
});

// ═════════════ УГОЛЬНАЯ ЭЛЕКТРОСТАНЦИЯ: большой цех, внутрь можно зайти ═════════════
// План 10×7 (перед — +z): сзади котельная (сплошная), впереди машинный зал с проходами и воротами.
const CP_WALK = [
  '##########',
  '##########',
  '#........#',
  '#.######.#',
  '#.######.#',
  '#.......##',
  '####..####',
];
def({
  id: 'coal_plant', name: 'Угольная электростанция', desc: 'Большая станция: котельная на угле и машинный зал с турбиной — до 400 кВт. Мощность выставляется в пульте (от 5 до 100%), расход угля — по мощности. Внутрь можно зайти через ворота спереди.',
  cat: 'power', kind: 'gen', size: [10, 7], height: 4.6, price: 26000, craft: [['brick', 120], ['iron_plate', 40], ['copper_pipe', 20], ['coil', 12], ['frame', 4]],
  kw: 400, coal: 2.4, smog: 2.2, hp: 500, walk: CP_WALK,
  smoke: [[-3.6, 9.6, -2.6], [3.6, 9.6, -2.6]],
  model: () => {
    const g = new GeoBuilder();
    // фундамент и пол зала
    g.box(0, 0, 0, 9.98, 0.15, 6.98, CONC_D);
    g.box(0, 0.15, 1.0, 8.0, 0.02, 4.9, CONC);
    for (let x = -3.5; x <= 3.5; x += 1) g.box(x, 0.17, 1.0, 0.03, 0.005, 4.9, CONC_D);
    // ── котельная (сзади, кирпич, крыша, угольный бункер) ──
    g.box(0, 0.15, -2.5, 9.9, 5.2, 1.96, BRICK);
    for (let x = -4; x <= 4; x += 2) g.box(x, 0.15, -2.5, 0.25, 5.25, 2.02, BRICK_D);
    g.box(0, 5.35, -2.5, 10.1, 0.18, 2.2, SHEET_D);
    for (let x = -3; x <= 3; x += 2) { g.box(x, 3.1, -3.52, 0.9, 1.3, 0.05, DARK); g.box(x, 3.15, -3.54, 0.8, 1.2, 0.03, GLASS_F); }
    g.box(-1.0, 5.53, -2.6, 2.6, 1.2, 1.5, HAZ); g.cone(-1.0, 5.53, -2.6, 0.6, -0.01, DARK, 4); g.box(-1.0, 6.73, -2.6, 2.7, 0.1, 1.6, IRON_D);
    // фасад котельной в зал: три топки, барабаны котлов, паропроводы
    for (const x of [-2.8, 0, 2.8]) {
      g.box(x, 0.15, -1.45, 1.6, 1.5, 0.12, IRON_D); g.box(x, 0.3, -1.38, 0.9, 0.8, 0.05, DARK); g.box(x, 1.25, -1.36, 1.0, 0.05, 0.04, BRASS);
      g.cyl(x, 2.6, -1.25, 0.45, 1.5, COPPER, 12, 'x'); for (const dx of [-0.6, 0, 0.6]) g.cyl(x + dx, 2.6, -1.25, 0.48, 0.06, BRASS_D, 12, 'x');
      gauge(g, x + 0.5, 1.75, -1.37, 0.11);
      g.cyl(x, 3.05, -1.25, 0.08, 1.1, PIPE_C, 8, 'y');
    }
    pipeRun(g, -2.8, 2.8, 4.15, -1.25, 0.14, PIPE_C);
    g.cyl(0, 4.15, -0.4, 0.14, 1.7, PIPE_C, 8, 'z'); g.cyl(0, 2.6, 0.45, 0.12, 3.1, PIPE_C, 8, 'y'); // магистраль к турбине
    // ── стены машинного зала (окна, ворота) ──
    for (const s of [-1, 1]) {
      g.box(s * 4.75, 0.15, 1.0, 0.45, 4.1, 5.0, SHEET);
      for (let z = -0.8; z <= 2.8; z += 1.2) { g.box(s * 4.99, 1.6, z, 0.04, 1.6, 0.8, DARK); g.box(s * 5.0, 1.65, z, 0.03, 1.5, 0.7, GLASS_F); }
      for (let z = -1.4; z <= 3.4; z += 1.2) g.box(s * 4.75, 0.15, z, 0.5, 4.15, 0.12, SHEET_D);
    }
    for (const s of [-1, 1]) { g.box(s * 3.0, 0.15, 3.25, 4.0, 4.1, 0.45, SHEET); g.box(s * 3.0, 1.6, 3.49, 2.6, 1.0, 0.03, GLASS_F); }
    g.box(0, 2.8, 3.25, 2.0, 1.45, 0.45, SHEET_D); hazard(g, 0, 3.3, 2.0, 0.3);       // перемычка над воротами
    g.box(0, 2.55, 3.45, 2.1, 0.25, 0.08, HAZ);
    for (const s of [-1, 1]) g.box(s * 1.05, 0.15, 3.3, 0.12, 2.5, 0.55, IRON_D);
    // кровля зала — открытые фермы (чтобы сверху было видно внутрь)
    for (let z = -1.2; z <= 3.3; z += 1.1) { g.box(0, 4.15, z, 9.9, 0.16, 0.16, IRON_D); for (let x = -4; x <= 4; x += 1) g.box(x, 4.3, z, 0.06, 0.35, 0.06, IRON_D, { rotZ: (x % 2 ? 0.6 : -0.6) }); g.box(0, 4.6, z, 9.9, 0.1, 0.1, IRON_D); }
    for (const x of [-4.5, 4.5]) g.box(x, 4.6, 1.0, 0.18, 0.12, 5.0, IRON_D);
    // мостовой кран над турбиной
    for (const x of [-4.4, 4.4]) g.box(x, 3.7, 1.0, 0.2, 0.18, 4.9, HAZ);
    g.box(-3.9, 3.65, 1.0, 0.3, 0.25, 4.9, HAZ); g.box(-3.9, 3.35, 2.6, 0.5, 0.3, 0.5, DARK); g.cyl(-3.9, 2.6, 2.6, 0.02, 0.75, IRON_L, 4, 'y'); g.box(-3.9, 2.45, 2.6, 0.2, 0.15, 0.15, IRON_D);
    // ── турбоагрегат по центру зала ──
    g.box(0, 0.15, 0.5, 6.0, 0.55, 1.9, CONC); hazard(g, 0, 1.55, 6.0, 0.18); hazard(g, 0, -0.55, 6.0, 0.18);
    g.cyl(-2.1, 1.45, 0.5, 0.62, 1.6, SHEET_L, 14, 'x'); g.cyl(-0.9, 1.45, 0.5, 0.8, 0.9, SHEET_L, 14, 'x');
    for (const x of [-2.8, -2.1, -1.4, -0.9, -0.45]) g.cyl(x, 1.45, 0.5, x > -1.2 ? 0.83 : 0.65, 0.06, BRASS_D, 14, 'x');
    g.box(-1.5, 0.7, 0.5, 2.6, 0.3, 1.2, IRON_D);
    g.cyl(1.7, 1.45, 0.5, 0.85, 1.9, E_BLUE, 16, 'x'); for (let i = 0; i < 8; i++) g.cyl(0.85 + i * 0.24, 1.45, 0.5, 0.9, 0.04, E_DARK, 16, 'x');
    g.cyl(2.85, 1.45, 0.5, 0.45, 0.35, E_DARK, 12, 'x'); g.box(1.7, 0.7, 0.5, 2.0, 0.3, 1.5, IRON_D);
    g.box(1.7, 2.25, 0.5, 0.8, 0.35, 0.6, E_DARK); for (const z of [0.3, 0.5, 0.7]) { g.cyl(1.7, 2.6, z, 0.05, 0.25, INS, 6, 'y'); g.cyl(1.7, 2.85, z, 0.08, 0.05, INS, 6, 'y'); }
    // шины от генератора к трансформатору в углу
    g.cyl(1.7, 2.9, 0.5, 0.04, 2.0, BRASS, 6, 'x'); g.box(3.6, 0.15, -0.9, 0.9, 1.6, 0.9, E_DARK); for (let i = 0; i < 4; i++) g.box(3.6, 0.4 + i * 0.3, -0.44, 0.8, 0.05, 0.05, IRON_L);
    // ── пульт управления (справа у стены) ──
    g.box(3.55, 0.15, 2.05, 0.9, 0.85, 0.8, E_DARK); g.box(3.55, 1.0, 1.85, 0.9, 0.5, 0.12, E_DARK, { rotX: -0.3 });
    gauge(g, 3.3, 0.75, 2.47, 0.09); gauge(g, 3.75, 0.75, 2.47, 0.09);
    for (let i = 0; i < 5; i++) g.box(3.2 + i * 0.17, 0.98, 2.3, 0.08, 0.04, 0.08, i % 2 ? RED : 0x3f9f5a);
    // ограждения проходов
    for (const z of [-0.6, 1.6]) for (let x = -3.4; x <= 3.4; x += 0.85) g.box(x, 0.17, z, 0.05, 0.9, 0.05, HAZ);
    for (const z of [-0.6, 1.6]) g.box(0, 1.0, z, 6.8, 0.05, 0.05, HAZ);
    // ── дымовые трубы ──
    for (const x of [-3.6, 3.6]) { g.cyl(x, 5.35, -2.6, 0.5, 4.1, CONC, 12, 'y'); for (const y of [6.6, 8.0, 9.2]) g.cyl(x, y, -2.6, 0.53, 0.18, y > 9 ? RED : CONC_D, 12, 'y'); g.cyl(x, 9.4, -2.6, 0.42, 0.06, DARK, 12, 'y'); }
    return g.build();
  },
  glow: () => {
    const g = new GeoBuilder();
    for (const x of [-2.8, 0, 2.8]) { g.box(x, 0.34, -1.35, 0.8, 0.7, 0.02, FIRE, { shade: 1.5 }); g.box(x, 0.32, -1.34, 0.6, 0.12, 0.02, 0xffd070, { shade: 1.7 }); }
    g.box(3.55, 1.14, 1.79, 0.75, 0.36, 0.02, 0x7fe8a8, { shade: 1.4 });
    for (const x of [-3, -1, 1, 3]) g.box(x, 3.17, -3.55, 0.7, 1.1, 0.02, 0xffd590, { shade: 1.2 });
    return g.build();
  },
  spin: { geo: flywheelX(0.75, IRON_L), at: [0.12, 1.45, 0.5], axis: 'x', speed: 9 },
});

// ───────── дополнения (src/data/ext/*) ─────────
import { PACKS } from './ext';
for (const p of PACKS) for (const d of p.buildings ?? []) def(d);
for (const p of PACKS) p.afterBuildings?.(BUILDINGS, def);

// ───────── переделанные модели (src/data/redo) — последними: поверх старых Object.assign выше ─────────
for (const [id, r] of Object.entries(REDO)) if (BUILDINGS[id]) Object.assign(BUILDINGS[id], r);
