// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Производство I: дробилка, карьерный экскаватор, бетономешалка, ферма, теплица, мельница, кухня.
import type { BDef } from '../buildings';
import { C, GeoBuilder, beam, strip, conveyor, lattice, pad, bolts, ringBolts, hazard, railing, ladder, catwalk, pipe, elbow, gauge, motor, gearbox, cabinet, chute, plate, stack } from './kit';

/** Щековая дробилка: станина, приёмная воронка, корпус щёк, маховик (крутится справа), паровой цилиндр, транспортёр к лотку. */
function crusher() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.16);
  g.box(0, 0.16, -0.1, 1.5, 0.3, 1.3, C.STEEL_D);
  g.box(0, 0.46, -0.1, 1.1, 1.0, 1.0, C.STEEL, { taper: 0.9 });                         // корпус щёк
  for (const s of [-1, 1]) { g.box(s * 0.56, 0.46, -0.1, 0.06, 1.0, 1.04, C.STEEL_D); bolts(g, s * 0.6, 0.6, -0.5, s * 0.6, 1.3, -0.5, 4, 'x'); }
  // воронка сверху (вход), рёбра
  g.box(0, 1.46, -0.1, 0.9, 0.12, 0.8, C.STEEL_D);
  g.box(0, 1.58, -0.1, 0.9, 0.7, 0.8, C.STEEL, { taper: 1.5 });
  for (const s of [-1, 1]) g.box(s * 0.55, 1.6, -0.1, 0.04, 0.6, 0.9, C.STEEL_D, { rotZ: -s * 0.28 });
  // вал маховика, подшипник справа
  g.box(0.7, 0.46, 0, 0.2, 0.32, 0.3, C.STEEL_D); g.cyl(0.85, 0.75, 0, 0.06, 0.25, C.CHROME, 8, 'x');
  // паровой привод сзади слева
  g.cyl(-0.6, 0.16, -0.6, 0.18, 0.7, C.COPPER, 12, 'y'); ringBolts(g, -0.6, 0.86, -0.6, 0.16, 8);
  g.cyl(-0.6, 0.86, -0.6, 0.06, 0.55, C.SOOT, 8, 'y');
  // ленточный транспортёр из-под щёк к лотку
  conveyor(g, [0.3, 0.5, 0.42], [0.5, 0.3, 0.98], 0.3);
  hazard(g, 0, 0.17, 0.97, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
const crusherWheel = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.5, 0.1, C.STEEL_D, 20, 'x'); g.cyl(0, 0, 0, 0.4, 0.12, C.DARK, 20, 'x'); for (let i = 0; i < 6; i++) g.box(0, -0.03, 0, 0.07, 0.06, 0.82, C.STEEL, { rotX: (i * Math.PI) / 6 }); g.cyl(0, 0, 0, 0.09, 0.16, C.BRASS, 8, 'x'); return g.build(); };

/** Роторный экскаватор: гусеничная тележка, поворотная платформа, кабина, стрела, роторное колесо (крутится), конвейер. */
function quarry() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 2.96, 0.1, 2.96, 0x8a7a5a);
  for (let i = 0; i < 5; i++) g.blob(-1.1 + i * 0.5, 0.1, 1.15 - (i % 2) * 0.2, 0.22, C.STONE, 40 + i, 0.3, 0.6, 0.15, true);   // порода
  for (const s of [-1, 1]) {                                                             // гусеницы
    g.box(s * 0.85, 0.1, -0.35, 0.5, 0.42, 1.9, C.DARK);
    for (let i = 0; i < 9; i++) g.box(s * 0.85, 0.1, -1.25 + i * 0.225, 0.54, 0.06, 0.12, C.STEEL_D);
    for (const z of [-1.1, 0.4]) g.cyl(s * 0.85, 0.31, z, 0.2, 0.56, C.STEEL, 12, 'x');
  }
  g.box(0, 0.52, -0.35, 1.3, 0.2, 1.5, C.STEEL_D);
  g.cyl(0, 0.72, -0.35, 0.7, 0.14, C.STEEL, 16, 'y');                                   // поворотный круг
  g.box(0, 0.86, -0.55, 1.5, 0.7, 1.3, C.YEL);                                           // платформа с машинным отделением
  g.box(0, 1.56, -0.55, 1.54, 0.06, 1.34, C.STEEL_D);
  g.box(-0.5, 1.62, -0.2, 0.5, 0.55, 0.55, C.YEL); g.box(-0.5, 1.72, 0.08, 0.44, 0.32, 0.02, C.GLASS); g.box(-0.24, 1.72, -0.2, 0.02, 0.32, 0.45, C.GLASS);   // кабина
  stack(g, 0.55, -1.0, 1.62, 0.5, 0.08, C.SOOT, true);
  // стрела к ротору (колесо впереди на высоте 1.25)
  for (const s of [-1, 1]) beam(g, [s * 0.45, 1.2, -0.2], [s * 0.3, 1.25, 0.32], 0.1, C.YEL);   // рукояти к оси ротора
  g.cyl(0, 1.25, 0.32, 0.06, 0.7, C.CHROME, 8, 'x');
  // конвейер от ротора к лотку
  conveyor(g, [0, 0.62, 0.9], [0, 0.3, 1.45], 0.32);
  railing(g, 0.75, -1.2, 0.75, 0.1, 1.56);
  chute(g, 0, 1.65);
  return g.build();
}
const bucketWheel = () => {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.95, 0.14, C.YEL, 24, 'z'); g.cyl(0, 0, 0, 0.82, 0.16, C.DARK, 24, 'z'); g.cyl(0, 0, 0, 0.18, 0.4, C.STEEL, 10, 'z');
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(Math.cos(a) * 0.98, Math.sin(a) * 0.98 - 0.13, 0, 0.3, 0.26, 0.36, C.STEEL, { rotZ: a, taper: 1.3 }); g.box(0, -0.04, 0, 1.7, 0.07, 0.08, C.YEL, { rotZ: a }); }
  return g.build();
};

/** Бетономешалка: рама, наклонный барабан (крутится вдоль X), загрузочный ковш, бункер цемента, мотор, водяной бак. */
function mixer() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.14);
  for (const x of [-0.7, 0.7]) { beam(g, [x, 0.14, -0.4], [x, 1.0, 0.0], 0.1, C.STEEL_D); beam(g, [x, 0.14, 0.4], [x, 1.0, 0.0], 0.1, C.STEEL_D); g.cyl(x, 1.0, 0, 0.12, 0.14, C.STEEL, 10, 'x'); }
  gearbox(g, -0.86, 0.14, 0.55, 0.3, 0.4, 0.3, C.STEEL_D); motor(g, -0.86, 0.74, 0.55, 0.11, 0.26, 'z', C.BLUE_D);
  // бункер цемента на ногах сзади
  for (const [x, z] of [[0.35, -0.65], [0.85, -0.65], [0.35, -0.95], [0.85, -0.95]]) g.box(x, 0.14, z, 0.05, 1.5, 0.05, C.STEEL_D);
  g.box(0.6, 1.64, -0.8, 0.55, 0.6, 0.38, C.CREAM); g.cone(0.6, 1.64, -0.8, 0.1, -0.4, C.CREAM, 8, 0.4, 0.3);
  plate(g, 0.6, 1.9, -0.6, 0.3, 0.12, C.STEEL_L);
  g.cyl(-0.6, 0.14, -0.7, 0.22, 0.8, C.BLUE, 12, 'y'); g.cyl(-0.6, 0.94, -0.7, 0.24, 0.05, C.STEEL_D, 12, 'y');   // бак воды
  pipe(g, [-0.6, 0.85, -0.47], [-0.6, 0.85, -0.1], 0.03, C.STEEL_L);
  hazard(g, 0, 0.15, 0.97, 1.9);
  chute(g, 0.5, 1.15);
  return g.build();
}
const mixerDrum = () => { const g = new GeoBuilder(); g.cyl(0, 0, 0, 0.5, 1.0, C.ORANGE_SAFE, 16, 'x'); g.cone(0.5, 0, 0, 0.5, 0.0, C.ORANGE_SAFE, 16); for (const x of [-0.35, 0, 0.35]) g.cyl(x, 0, 0, 0.53, 0.05, C.STEEL_D, 16, 'x'); for (let i = 0; i < 4; i++) g.box(0, -0.02, 0, 1.0, 0.04, 0.06, C.STEEL, { rotX: (i * Math.PI) / 4 }); return g.build(); };

/** Ферма: участок с бороздами и всходами, плетень, пугало, бочка-поливалка. */
function farm() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 2.96, 0.08, 2.96, 0x6a4a2a);
  for (let r = 0; r < 6; r++) {
    const z = -1.15 + r * 0.42;
    g.box(0, 0.08, z, 2.5, 0.1, 0.24, 0x5a3e22, { taper: 0.8 });                          // гряда
    for (let i = 0; i < 8; i++) { const x = -1.1 + i * 0.31, h = 0.22 + ((r * 3 + i) % 4) * 0.05; g.blob(x, 0.24, z, 0.09, (r + i) % 3 ? 0x4f8a2a : 0x6a9a30, r * 10 + i, 0.4, h * 3, 0.2); g.box(x, 0.16, z, 0.02, h * 0.6, 0.02, 0x3f7a2a); }
  }
  // плетень по краю
  for (let i = 0; i < 12; i++) { const t = -1.42 + i * 0.258; for (const [x, z] of [[t, -1.45], [t, 1.45], [-1.45, t], [1.45, t]]) g.box(x, 0.08, z, 0.05, 0.5, 0.05, C.WOOD_D); }
  for (const y of [0.25, 0.45]) { g.box(0, y, -1.45, 2.9, 0.04, 0.03, C.WOOD); g.box(-1.45, y, 0, 0.03, 0.04, 2.9, C.WOOD); g.box(1.45, y, 0, 0.03, 0.04, 2.9, C.WOOD); }
  for (const s of [-1, 1]) g.box(s * 0.85, 0.25, 1.45, 1.2, 0.04, 0.03, C.WOOD);   // проход посередине фасада
  // пугало
  g.box(1.05, 0.08, -1.05, 0.05, 0.75, 0.05, C.WOOD_D); g.box(1.05, 0.62, -1.05, 0.45, 0.04, 0.04, C.WOOD_D);
  g.box(1.05, 0.48, -1.05, 0.2, 0.24, 0.1, 0x6a5a8a); g.blob(1.05, 0.82, -1.05, 0.08, 0xd8c090, 9, 0.1); g.cone(1.05, 0.86, -1.05, 0.14, 0.08, 0xc8a050, 8);
  g.cyl(-1.1, 0.08, -1.1, 0.16, 0.4, C.WOOD, 10, 'y'); for (const y of [0.15, 0.38]) g.cyl(-1.1, y, -1.1, 0.17, 0.03, C.STEEL_D, 10, 'y');
  chute(g, 0, 1.65);
  return g.build();
}

/** Теплица: каркас, стеклянные стены и двускатная крыша, грядки с растениями, форточки, фонари досветки. */
function greenhouse() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 2.96, 0.2, 2.96, C.CONC);
  for (const s of [-1, 1]) g.box(s * 0.75, 0.2, 0, 0.9, 0.3, 2.6, 0x5a3e22);                 // гряды
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.blob(s * 0.75 + ((i % 2) - 0.5) * 0.4, 0.62, -1.0 + i * 0.4, 0.18, i % 2 ? 0x4f8a2a : 0x6a9a30, i + (s > 0 ? 10 : 0), 0.35, 1.3, 0.2);
  // каркас: стойки, балки, стропила
  for (const x of [-1.42, -0.47, 0.47, 1.42]) for (const z of [-1.42, 1.42]) g.box(x, 0.2, z, 0.05, 1.6, 0.05, C.STEEL_L);
  for (const z of [-1.42, -0.47, 0.47, 1.42]) for (const x of [-1.42, 1.42]) g.box(x, 0.2, z, 0.05, 1.6, 0.05, C.STEEL_L);
  for (const s of [-1, 1]) { g.box(0, 1.8, s * 1.42, 2.9, 0.05, 0.05, C.STEEL_L); g.box(s * 1.42, 1.8, 0, 0.05, 0.05, 2.9, C.STEEL_L); }
  for (const s of [-1, 1]) { g.box(s * 1.45, 0.2, 0, 0.02, 1.6, 2.88, C.GLASS); g.box(0, 0.2, s * 1.45, 2.88, 1.6, 0.02, C.GLASS); }
  for (const z of [-1.42, -0.47, 0.47, 1.42]) for (const s of [-1, 1]) beam(g, [s * 1.42, 1.85, z], [0, 2.5, z], 0.05, C.STEEL_L);
  g.box(0, 2.48, 0, 0.08, 0.06, 2.9, C.STEEL_L);
  for (const s of [-1, 1]) { g.box(0, 1.85, s * 1.44, 2.86, 0.66, 0.02, C.GLASS, { taper: 0, taperZ: 1 }); g.box(0, 1.85, s * 1.44, 0.04, 0.64, 0.04, C.STEEL_L); }   // фронтоны
  for (const s of [-1, 1]) strip(g, [s * 1.45, 1.9, 0], [0, 2.56, 0], 2.9, 0.02, C.GLASS);        // скаты лежат на стропилах
  strip(g, [0.32, 2.43, 0.6], [0.9, 2.3, 0.6], 0.5, 0.025, C.GLASS); for (const z of [0.36, 0.84]) beam(g, [0.88, 2.17, z], [0.88, 2.3, z], 0.025, C.STEEL_L);   // открытая форточка на упоре
  for (const z of [-0.8, 0, 0.8]) g.box(0, 1.6, z, 1.6, 0.04, 0.08, C.STEEL_D);              // фонари досветки
  g.box(0, 0.2, 1.46, 0.7, 1.4, 0.03, C.STEEL_L); g.box(0, 0.25, 1.48, 0.6, 1.3, 0.02, C.GLASS);   // дверь
  chute(g, 0, 1.65);
  return g.build();
}
const greenhouseGlow = () => { const g = new GeoBuilder(); for (const z of [-0.8, 0, 0.8]) g.box(0, 1.58, z, 1.5, 0.02, 0.06, 0xffb8f0); return g.build(); };

/** Мельница-башня: каменный цоколь, деревянная башня, шатёр, галерея, мешки у входа (крылья — свои, крутятся). */
function mill() {
  const g = new GeoBuilder();
  g.box(0, 0, 0, 1.96, 0.16, 1.96, C.STONE_D);
  g.box(0, 0.16, 0, 1.7, 0.8, 1.7, C.STONE, { taper: 0.96 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(-0.6 + i * 0.4, 0.2 + (i % 2) * 0.35, s * 0.86, 0.36, 0.3, 0.04, C.STONE_L);
  g.box(0, 0.96, 0, 1.6, 1.9, 1.6, C.WOOD, { taper: 0.72 });                                   // башня
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) g.box(-0.56 + i * 0.16, 1.0, s * 0.7, 0.02, 1.7, 0.03, C.WOOD_D, { taper: 0.7 });
  catwalk(g, 0, 1.6, 0, 1.75, 1.75); railing(g, -0.86, 0.86, 0.86, 0.86, 1.6);
  g.box(0, 2.86, 0, 1.25, 0.1, 1.25, C.WOOD_D);
  g.box(0, 2.96, 0, 1.2, 0.8, 1.3, C.TIMBER, { taper: 0.35 });                                  // шатёр
  g.box(0, 2.8, 0.6, 0.24, 0.24, 0.3, C.TIMBER); g.cyl(0, 2.8, 0.85, 0.08, 0.4, C.STEEL_D, 8, 'z');
  beam(g, [0, 3.1, -0.6], [0, 0.4, -1.3], 0.08, C.TIMBER);                                      // хвост-водило
  g.box(0, 0.16, 0.86, 0.5, 0.7, 0.06, C.WOOD_D); g.box(0, 0.86, 0.88, 0.6, 0.06, 0.1, C.STONE_L);   // дверь
  for (let i = 0; i < 3; i++) g.blob(0.5 + (i % 2) * 0.12, 0.3 + (i > 1 ? 0.18 : 0), 1.05, 0.16, C.CREAM, i, 0.15, 1.1, 0.12, true);   // мешки муки
  chute(g, 0.5, 1.15);
  return g.build();
}
const millSails = () => {
  const g = new GeoBuilder();
  g.cyl(0, 0, 0, 0.14, 0.22, C.STEEL_D, 10, 'z');
  // одно крыло вдоль +Y (мах, решётка, парусина), остальные — поворот на 90° вокруг оси
  const parts: [number, number, number, number, number, number][] = [[0, 0, 0.08, 1.85, 0.06, C.TIMBER], [0.19, 0.42, 0.3, 1.38, 0.012, C.CREAM]];
  for (let k = 0; k < 6; k++) parts.push([0.12, 0.45 + k * 0.26, 0.36, 0.03, 0.025, C.WOOD_D]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, c = Math.cos(a), sn = Math.sin(a);
    for (const [bx, by, w, h, d, col] of parts) g.box(bx * c - by * sn, bx * sn + by * c, 0.03, w, h, d, col, { rotZ: a });
  }
  return g.build();
};

/** Кухня: кирпичная плита с котлами, вытяжной зонт и труба, разделочный стол, полки, мешки и бочка. */
function kitchen() {
  const g = new GeoBuilder();
  pad(g, 1.96, 1.96, 0.14, C.STONE_D);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.box(-0.72 + i * 0.48, 0.14, -0.72 + j * 0.48, 0.46, 0.02, 0.46, (i + j) % 2 ? C.STONE : C.STONE_L);
  // плита: кирпич, чугунная поверхность, топка, два котла
  g.box(0, 0.16, -0.5, 1.5, 0.8, 0.7, C.BRICK); g.box(0, 0.96, -0.5, 1.56, 0.06, 0.76, C.IRON);
  g.box(-0.3, 0.2, -0.14, 0.4, 0.3, 0.02, C.DARK); for (let i = 0; i < 4; i++) g.box(-0.42 + i * 0.08, 0.22, -0.13, 0.025, 0.26, 0.02, C.IRON);
  for (const x of [-0.4, 0.35]) { g.cyl(x, 1.02, -0.5, 0.24, 0.34, C.STEEL_L, 14, 'y'); g.cyl(x, 1.36, -0.5, 0.26, 0.03, C.STEEL_D, 14, 'y'); g.box(x + 0.27, 1.25, -0.5, 0.08, 0.04, 0.04, C.STEEL_D); }
  // зонт и труба к точке дыма
  g.box(0, 1.9, -0.55, 1.6, 0.06, 0.85, C.STEEL); g.box(0, 1.96, -0.55, 1.2, 0.3, 0.6, C.STEEL, { taper: 0.5 });
  for (const s of [-1, 1]) g.box(s * 0.78, 0.96, -0.85, 0.04, 0.95, 0.04, C.STEEL_D);
  g.cyl(0.6, 2.2, -0.6, 0.11, 0.38, C.STEEL_D, 8, 'y');
  // стол с досками и ножами, полки с посудой
  g.box(0.2, 0.16, 0.6, 1.2, 0.72, 0.5, C.WOOD_D); g.box(0.2, 0.88, 0.6, 1.28, 0.06, 0.56, C.PLANK);
  g.box(0.0, 0.94, 0.6, 0.36, 0.03, 0.24, C.WOOD); g.box(0.45, 0.95, 0.6, 0.22, 0.01, 0.04, C.CHROME);
  for (let i = 0; i < 3; i++) g.blob(0.55 + i * 0.12, 0.99, 0.5, 0.05, [0xd84a3a, 0xe8c040, 0x6aa040][i], i, 0.2);
  g.box(-0.88, 0.5, 0.2, 0.18, 0.04, 0.9, C.WOOD); g.box(-0.88, 1.0, 0.2, 0.18, 0.04, 0.9, C.WOOD);
  for (let i = 0; i < 4; i++) g.cyl(-0.88, 1.04, -0.1 + i * 0.2, 0.06, 0.1, C.STEEL_L, 8, 'y');
  g.cyl(0.8, 0.16, 0.0, 0.18, 0.5, C.WOOD, 10, 'y'); for (const y of [0.24, 0.56]) g.cyl(0.8, y, 0.0, 0.19, 0.03, C.STEEL_D, 10, 'y');
  chute(g, 0.5, 1.15);
  return g.build();
}
const kitchenGlow = () => { const g = new GeoBuilder(); g.box(-0.3, 0.22, -0.145, 0.36, 0.26, 0.02, C.FIRE); for (const x of [-0.4, 0.35]) g.cyl(x, 1.33, -0.5, 0.2, 0.02, 0xffe0a0, 12, 'y'); return g.build(); };

export const PROD1: Record<string, Partial<BDef>> = {
  crusher: { model: crusher, spin: { geo: crusherWheel, at: [0.95, 0.75, 0], axis: 'x', speed: 6 }, smoke: [[-0.6, 1.45, -0.6]] },
  quarry: { model: quarry, spin: { geo: bucketWheel, at: [0, 1.25, 0.32], axis: 'z', speed: 1.2 } },
  mixer: { model: mixer, spin: { geo: mixerDrum, at: [0, 1.0, 0], axis: 'x', speed: 2.5 } },
  farm: { model: farm }, greenhouse: { model: greenhouse, glow: greenhouseGlow },
  mill: { model: mill, spin: { geo: millSails, at: [0, 2.8, 1.05], axis: 'z', speed: 1.3 } },
  kitchen: { model: kitchen, glow: kitchenGlow, smoke: [[0.6, 2.62, -0.6]] },
};
void lattice; void ladder; void elbow; void gauge; void cabinet; void C;
