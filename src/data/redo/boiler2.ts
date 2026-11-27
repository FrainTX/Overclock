// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Котёл Mk II — водотрубный котёл высокого давления: обшитая топка, один большой барабан на сёдлах,
// отдельно стоящая дымовая труба с боровом, вентилятор поддува и питательный паровой насос с маховиком.
// Клетка 2×2 (x, z ∈ −1…1), фасад топки — +z.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, pad, bolts, pipe, elbow, handwheel, gauge, plate, ladder } from './kit';

const CZ = -0.2;                // центр обшивки по z
const DY = 1.86, DR = 0.38;     // ось и радиус барабана

function boiler2() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.1, C.CONC);
  // ── топка: кирпичный цоколь, стальная обшивка с поясами и стыками
  g.box(0, 0.1, CZ, 1.3, 0.3, 1.36, C.BRICK);
  for (let i = 0; i < 5; i++) g.box(-0.52 + i * 0.26, 0.1, CZ + 0.685, 0.02, 0.3, 0.01, C.BRICK_D);
  g.box(0, 0.4, CZ, 1.22, 1.0, 1.3, C.STEEL);
  for (const y of [0.4, 0.9, 1.36]) g.box(0, y, CZ, 1.26, 0.05, 1.34, C.STEEL_D);
  for (const x of [-0.3, 0.3]) for (const s of [-1, 1]) g.box(x, 0.45, CZ + s * 0.655, 0.03, 0.9, 0.01, C.STEEL_D);
  for (const z of [-0.6, 0.2]) for (const s of [-1, 1]) g.box(s * 0.615, 0.45, z, 0.01, 0.9, 0.03, C.STEEL_D);
  g.box(0, 1.41, CZ, 1.26, 0.05, 1.34, C.STEEL_D);
  // ── фасад: две топочные дверцы (смотровые щели светятся), зольник, колосниковая ручка
  const FZ = CZ + 0.65;
  for (const x of [-0.27, 0.27]) {
    g.box(x, 0.42, FZ, 0.44, 0.44, 0.05, C.IRON);
    g.box(x, 0.45, FZ + 0.04, 0.38, 0.38, 0.03, C.DARK);
    g.box(x, 0.56, FZ + 0.06, 0.3, 0.16, 0.01, C.SOOT);                                    // смотровая щель
    for (let i = 0; i < 4; i++) g.box(x - 0.1 + i * 0.067, 0.56, FZ + 0.075, 0.02, 0.16, 0.015, C.IRON);
    g.box(x + Math.sign(x) * 0.2, 0.47, FZ + 0.06, 0.04, 0.08, 0.04, C.STEEL_D); g.box(x + Math.sign(x) * 0.2, 0.73, FZ + 0.06, 0.04, 0.08, 0.04, C.STEEL_D);   // петли
    g.box(x - Math.sign(x) * 0.15, 0.64, FZ + 0.09, 0.04, 0.03, 0.06, C.BRASS);             // защёлка
  }
  g.box(0, 0.14, FZ + 0.03, 0.8, 0.2, 0.03, C.DARK); for (let i = 0; i < 6; i++) g.box(-0.3 + i * 0.12, 0.16, FZ + 0.05, 0.03, 0.16, 0.02, C.IRON);
  plate(g, 0, 1.05, FZ + 0.01, 0.42, 0.14, C.BRASS);
  // уголь у фасада и лопата
  g.box(-0.62, 0.1, 0.72, 0.5, 0.12, 0.4, C.STEEL_D); g.box(-0.62, 0.22, 0.72, 0.46, 0.04, 0.36, C.STEEL_D, { taper: 1.1 });
  for (let i = 0; i < 6; i++) g.blob(-0.76 + (i % 3) * 0.13, 0.24 + Math.floor(i / 3) * 0.05, 0.64 + Math.floor(i / 3) * 0.12, 0.07, C.SOOT, i + 3, 0.25, 0.7, 0.15);
  g.box(0.5, 0.1, 0.78, 0.14, 0.02, 0.18, C.STEEL_D); beam(g, [0.5, 0.12, 0.8], [0.5, 0.78, 0.47], 0.03, C.WOOD_D);
  // ── барабан: сёдла на обшивке, бандажи с заклёпками, днища с лючками
  for (const z of [-0.75, 0.3]) { g.box(0, 1.46, z, 0.62, 0.2, 0.12, C.STEEL_D); bolts(g, -0.24, 1.5, z + 0.065, 0.24, 1.5, z + 0.065, 2); }
  g.cyl(0, DY, CZ, DR, 1.5, C.COPPER, 20, 'z');
  for (const z of [-0.86, -0.45, 0.05, 0.46]) { g.cyl(0, DY, z, DR + 0.025, 0.06, C.BRASS, 20, 'z'); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; g.box(Math.cos(a) * (DR + 0.03), DY + Math.sin(a) * (DR + 0.03), z, 0.025, 0.025, 0.07, C.STEEL_L); } }
  for (const s of [-1, 1]) { const ez = CZ + s * 0.77; g.cyl(0, DY, ez, DR - 0.03, 0.05, C.BRASS_D, 20, 'z'); g.cyl(0, DY, ez + s * 0.03, DR - 0.14, 0.04, C.COPPER, 16, 'z'); }
  g.box(0, DY - 0.02, CZ - 0.8, 0.18, 0.14, 0.03, C.STEEL_D); for (const x of [-0.07, 0.07]) g.box(x, DY - 0.02, CZ - 0.82, 0.03, 0.03, 0.02, C.STEEL_L);   // лаз сзади
  // стояки «барабан → топка» (опускные трубы)
  for (const x of [-0.26, 0.26]) for (const z of [-0.45, 0.05]) g.cyl(x, 1.46, z, 0.045, 0.2, C.STEEL_D, 8, 'y');
  // водомерное стекло и манометр на переднем днище
  const EZ = CZ + 0.8;
  g.box(-0.2, 1.66, EZ, 0.07, 0.38, 0.05, C.BRASS); g.box(-0.2, 1.7, EZ + 0.03, 0.035, 0.3, 0.02, C.GLASS); g.box(-0.2, 1.84, EZ + 0.04, 0.03, 0.02, 0.01, C.BLUE);
  gauge(g, 0.17, 1.98, EZ, 0.11);
  // ── верх барабана: сухопарник с главной задвижкой, два рычажных предохранительных клапана
  const TOP = DY + DR;
  g.cyl(-0.05, TOP - 0.04, -0.62, 0.15, 0.22, C.COPPER, 14, 'y'); g.cyl(-0.05, TOP + 0.18, -0.62, 0.18, 0.04, C.BRASS, 14, 'y');
  g.box(-0.05, TOP + 0.22, -0.62, 0.16, 0.16, 0.16, C.STEEL_D); handwheel(g, -0.05, TOP + 0.48, -0.62, 0.1, C.RED, 'z');
  g.cyl(-0.05, TOP + 0.38, -0.62, 0.02, 0.1, C.STEEL, 6, 'y');
  for (const z of [-0.05, 0.25]) {
    g.cyl(0.1, TOP - 0.03, z, 0.06, 0.16, C.BRASS, 10, 'y'); g.cyl(0.1, TOP + 0.13, z, 0.08, 0.03, C.BRASS_D, 10, 'y');
    g.box(0.24, TOP + 0.17, z, 0.34, 0.025, 0.025, C.STEEL); g.box(0.38, TOP + 0.09, z, 0.07, 0.1, 0.07, C.DARK);   // рычаг с грузом
  }
  // главный паропровод: задвижка → влево → вниз вдоль обшивки → фланец в основании
  const PX = -0.7, PZ = -0.62;
  pipe(g, [-0.05, TOP + 0.3, PZ], [PX, TOP + 0.3, PZ], 0.06, C.STEEL); elbow(g, PX, TOP + 0.3, PZ, 0.06, C.STEEL);
  pipe(g, [PX, TOP + 0.3, PZ], [PX, 0.16, PZ], 0.06, C.STEEL);
  g.box(PX, 0.1, PZ, 0.2, 0.08, 0.2, C.STEEL_D); bolts(g, PX - 0.06, 0.14, PZ + 0.105, PX + 0.06, 0.14, PZ + 0.105, 2);
  for (const y of [0.7, 1.2]) g.box(PX + 0.05, y, PZ, 0.1, 0.05, 0.05, C.STEEL_D);                                  // хомуты к обшивке
  // ── вентилятор поддува (слева): задняя плита на обшивке, обод из сегментов, решётка; ротор — анимация
  const FY = 0.78, FZc = -0.05;
  g.box(-0.635, FY, FZc, 0.05, 0.6, 0.6, C.STEEL_D, { cy: true });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.box(-0.76, FY + Math.sin(a) * 0.29, FZc + Math.cos(a) * 0.29, 0.22, 0.05, 0.12, C.GREEN_D, { cy: true, rotX: Math.PI / 2 - a }); }
  for (const a of [0, Math.PI / 2]) g.box(-0.875, FY, FZc, 0.025, 0.58, 0.025, C.STEEL_D, { cy: true, rotX: a });
  g.cyl(-0.875, FY, FZc, 0.06, 0.03, C.STEEL_D, 10, 'x');
  for (const z of [FZc - 0.22, FZc + 0.22]) g.box(-0.76, 0.1, z, 0.2, FY - 0.36, 0.06, C.STEEL_D);                  // лапы
  // ── дымовая труба (сзади справа) и боров от топки
  const SX = 0.78, SZ = -0.8;
  g.box(SX, 0.1, SZ, 0.4, 0.2, 0.36, C.CONC_D);
  g.cyl(SX, 0.3, SZ, 0.16, 3.4, C.SOOT, 12, 'y');
  for (const y of [1.1, 1.9, 2.7]) g.cyl(SX, y, SZ, 0.18, 0.05, C.STEEL_D, 12, 'y');
  g.cyl(SX, 3.7, SZ, 0.21, 0.08, C.STEEL_D, 12, 'y');
  g.box(0.66, 1.0, SZ, 0.12, 0.3, 0.26, C.STEEL_D);                                                                   // боров
  ladder(g, SX + 0.17, SZ, 0.3, 3.2, Math.PI / 2);
  // ── питательный насос (справа): станина, паровой цилиндр, направляющие; ползун и маховик — анимации
  const PX2 = 0.78;
  g.box(PX2, 0.1, -0.28, 0.3, 0.24, 0.56, C.IRON);
  g.cyl(PX2, 0.48, -0.42, 0.12, 0.3, C.GREEN_D, 12, 'z'); for (const z of [-0.57, -0.27]) g.cyl(PX2, 0.48, z, 0.14, 0.03, C.BRASS, 12, 'z');
  for (const y of [0.42, 0.54]) g.box(PX2, y, -0.12, 0.03, 0.025, 0.3, C.STEEL_L);                                  // направляющие ползуна
  g.box(PX2 - 0.1, 0.1, 0.24, 0.1, 0.42, 0.12, C.IRON); g.box(PX2 - 0.1, 0.48, 0.24, 0.14, 0.06, 0.14, C.BRASS_D);   // подшипник
  g.cyl(PX2 + 0.02, 0.51, 0.24, 0.03, 0.3, C.STEEL, 8, 'x');                                                           // вал
  // питательная линия: из насоса вверх и в барабан
  pipe(g, [PX2, 0.62, -0.42], [PX2, DY, -0.42], 0.045, C.COPPER); elbow(g, PX2, DY, -0.42, 0.045, C.COPPER);
  pipe(g, [PX2, DY, -0.42], [DR - 0.02, DY, -0.42], 0.045, C.COPPER);
  handwheel(g, PX2, 1.2, -0.36, 0.07, C.RED, 'z');
  return g.build();
}

/** Светятся смотровые щели топки. */
const boiler2Glow = () => { const g = new GeoBuilder(); for (const x of [-0.27, 0.27]) g.box(x, 0.57, CZ + 0.715, 0.28, 0.14, 0.005, 0xff7a2a); g.box(0, 0.17, CZ + 0.685, 0.76, 0.12, 0.005, 0xd8501c); return g.build(); };
/** Ротор вентилятора: ступица и 6 лопастей, ось x. */
const fanRotor = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.07, 0.12, C.STEEL_L, 10, 'x'); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.03, 0.5, 0.09, C.STEEL, { cy: true, rotX: (i * Math.PI) / 3 + 0.3 }); return g.build(); };
/** Ползун со штоком (ход по z к маховику). */
const crosshead = () => { const g = new GeoBuilder(); g.cyl(0, 0, -0.16, 0.025, 0.22, C.STEEL_L, 8, 'z'); g.box(0, -0.06, 0, 0.08, 0.12, 0.1, C.BRASS_D); return g.build(); };
/** Маховик насоса со спицами и кривошипным пальцем (ось x). */
const pumpFlywheel = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.22, 0.05, C.STEEL_D, 18, 'x'); g.cyl(0, 0, 0, 0.17, 0.06, C.DARK, 18, 'x'); for (let i = 0; i < 3; i++) g.box(0, 0, 0, 0.04, 0.36, 0.04, C.STEEL, { cy: true, rotX: (i * Math.PI) / 3 }); g.cyl(0, 0, 0, 0.05, 0.08, C.BRASS, 8, 'x'); g.cyl(-0.05, 0, -0.12, 0.025, 0.06, C.BRASS, 6, 'x'); return g.build(); };

export const BOILER2: Record<string, Partial<BDef>> = {
  boiler2: {
    model: boiler2, glow: boiler2Glow, height: 2.6, smoke: [[0.78, 3.85, -0.8]], spin: undefined,
    anims: [
      { geo: crosshead, at: [0.78, 0.48, -0.12], axis: 'z', speed: 0, move: [0, 0, 0.12], moveSpeed: 3 },
      { geo: pumpFlywheel, at: [0.93, 0.51, 0.24], axis: 'x', speed: 3 },
      { geo: fanRotor, at: [-0.79, 0.78, -0.05], axis: 'x', speed: 14 },
    ],
  },
};
