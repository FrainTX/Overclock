// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Детерминированная генерация мира по seed: высоты, биомы, залежи, объекты.
// Не зависит от рендера — эту же логику будет использовать сервер.
import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import { mulberry32, hash2, lerp, smoothstep } from '../core/util';

export const WATER_LEVEL = 0;
export const CHUNK = 32;

export const enum Biome { Meadow, Forest, Mountain, Desert, Salt }
export const BIOME_NAMES = ['Луга', 'Лес', 'Горы', 'Пустыня', 'Солончак'];

// Индексы тайлов в атласе земли (4x4)
export const enum Tile {
  Grass, ForestGrass, Sand, Salt, Rock, Snow, Dirt, Gravel,
  Coal, Iron, Copper, DryGrass, DesertSand, Mud, Clay, Tin,
  Oil, Uranium,
}

export type OreId = 'coal' | 'iron' | 'copper' | 'stone' | 'tin' | 'clay' | 'oil' | 'uranium';
export type NodeType =
  | 'oak' | 'pine' | 'birch' | 'bush' | 'cactus' | 'deadbush' | 'rock'
  | 'ore_coal' | 'ore_iron' | 'ore_copper' | 'ore_tin' | 'salt_crystal' | 'flower' | 'grass';

export interface CellInfo { biome: Biome; tile: Tile; ore: OreId | null; node: NodeType | null; tint: number }

export class WorldGen {
  readonly seed: number;
  /** Версия генератора: 1 — старые миры (рельеф не трогаем), 2 — с 0.12: острые хребты, обрывы, уступы. */
  readonly ver: number;
  private nH: NoiseFunction2D; private nM: NoiseFunction2D; private nR: NoiseFunction2D;
  private nRiver: NoiseFunction2D; private nT: NoiseFunction2D; private nW: NoiseFunction2D;
  private nD: NoiseFunction2D; private nO: NoiseFunction2D[];

  constructor(seed: number, ver = 1) {
    this.seed = seed; this.ver = ver;
    const r = mulberry32(seed);
    const mk = () => createNoise2D(r);
    this.nH = mk(); this.nM = mk(); this.nR = mk(); this.nRiver = mk();
    this.nT = mk(); this.nW = mk(); this.nD = mk();
    this.nO = [mk(), mk(), mk(), mk(), mk(), mk(), mk()];
    this.nO.push(createNoise2D(mulberry32(seed ^ 0x7e57)));  // уран (отдельный поток, чтобы не сдвинуть старые руды)
  }

  private fbm(n: NoiseFunction2D, x: number, z: number, oct: number): number {
    let a = 1, f = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) { s += n(x * f, z * f) * a; t += a; a *= 0.5; f *= 2; }
    return s / t;
  }

  mountain(x: number, z: number): number {
    return smoothstep(0.2, 0.6, this.nM(x * 0.0011, z * 0.0011));
  }
  temperature(x: number, z: number): number { return this.nT(x * 0.0007, z * 0.0007); }
  moisture(x: number, z: number): number { return this.nW(x * 0.0009 + 31.7, z * 0.0009 - 12.3); }
  private desertness(x: number, z: number): number { return smoothstep(0.2, 0.36, this.temperature(x, z)); }

  /** Высота рельефа в мировой точке (без правок игрока). */
  height(x: number, z: number): number {
    const cont = this.fbm(this.nH, x * 0.003, z * 0.003, 4);
    let h = 5 + cont * 9 + this.nD(x * 0.03, z * 0.03) * 0.6;
    const mm = this.mountain(x, z);
    const d = this.desertness(x, z) * (1 - mm);
    if (d > 0) {
      const dunes = Math.abs(this.nD(x * 0.012, z * 0.02)) * 2.2;
      const salt = smoothstep(-0.25, -0.4, this.moisture(x, z));
      const flat = lerp(3.2 + cont * 3 + dunes, 2.4, salt);
      h = lerp(h, flat, d);
    }
    if (mm > 0) {
      if (this.ver >= 2) h += this.peaks(x, z, mm);
      else { const ridge = 1 - Math.abs(this.fbm(this.nR, x * 0.005, z * 0.005, 4)); h += mm * (ridge * ridge * 58 + 5); }
    }
    // реки
    const wx = this.nD(x * 0.004, z * 0.004) * 0.06;
    const rv = Math.abs(this.nRiver(x * 0.0009 + wx, z * 0.0009 - wx));
    const rm = (1 - smoothstep(0.0, 0.07, rv)) * (1 - mm * 0.85);
    if (rm > 0) h = lerp(h, -2.6, rm * rm * (3 - 2 * rm) > 0.999 ? 1 : rm);
    return h;
  }

  /**
   * Горы v2: гребневой мультифрактал по деформированным координатам — извилистые острые хребты и пики
   * до ~100 м, между ними долины; на склонах уступы с обрывами (террасы), к подножию — пологие предгорья.
   */
  private peaks(x: number, z: number, mm: number): number {
    const wx = x + this.nR(x * 0.0018 + 17.3, z * 0.0018) * 80, wz = z + this.nR(x * 0.0018, z * 0.0018 - 41.7) * 80;
    let sum = 0, amp = 1, f = 0.0031, w = 1, norm = 0;
    for (let i = 0; i < 5; i++) {
      let n = 1 - Math.abs(this.nR(wx * f + i * 13.1, wz * f - i * 7.7));
      n *= n; n *= w; w = Math.min(1, n * 1.5);
      sum += n * amp; norm += amp; amp *= 0.42; f *= 2.1;
    }
    const r = sum / norm;
    const dome = this.fbm(this.nM, x * 0.0045 + 5.1, z * 0.0045 - 3.3, 3) * 0.5 + 0.5;  // массив: плечи гор, не только гребни
    const core = smoothstep(0.25, 0.85, mm);                     // в глубине массива — выше и круче
    let m = mm * 7 + core * (Math.pow(r, 1.15) * 82 + dome * dome * 34);
    const T = 7.5, t = m / T, fl = Math.floor(t);
    const terr = (fl + smoothstep(0.45, 0.92, t - fl)) * T;      // уступ: ровная полка и крутой подъём
    m = lerp(m, terr, 0.35 * core * smoothstep(10, 26, m));
    return m;
  }

  private oreAt(x: number, z: number): OreId | null {
    const s = 0.011;
    if (this.nO[0](x * s, z * s) > 0.66) return 'coal';
    if (this.nO[1](x * s + 50, z * s) > 0.69) return 'iron';
    if (this.nO[2](x * s, z * s + 90) > 0.71) return 'copper';
    if (this.nO[4](x * s - 70, z * s + 20) > 0.74) return 'tin';
    if (this.nO[3](x * s * 1.3, z * s * 1.3) > 0.74) return 'stone';
    if (this.nO[5](x * s * 1.5, z * s * 1.5) > 0.76) return 'clay';
    if (this.nO[6](x * s * 0.8, z * s * 0.8) > 0.72) return 'oil';
    if (this.nO[7](x * s * 1.2, z * s * 1.2) > 0.7) return 'uranium';
    return null;
  }

  /** Информация о клетке (целые мировые координаты клетки). h — высота центра, slope — перепад. */
  cell(cx: number, cz: number, h: number, slope: number): CellInfo {
    const x = cx + 0.5, z = cz + 0.5;
    const j = (hash2(cx, cz, this.seed) - 0.5) * 0.06; // дизеринг границ биомов
    const mm = this.mountain(x, z);
    const temp = this.temperature(x, z) + j;
    const moist = this.moisture(x, z) + j;
    const r = hash2(cx, cz, this.seed ^ 0x9e3779b9);
    const r2 = hash2(cx, cz, this.seed ^ 0x51ed270b);
    const tint = 0.9 + this.nD(x * 0.05, z * 0.05) * 0.07 + r2 * 0.08;

    let biome: Biome;
    if (mm > 0.42 && h > 20 + j * 60) biome = Biome.Mountain;
    else if (temp > 0.28) biome = moist < -0.32 ? Biome.Salt : Biome.Desert;
    else biome = moist > 0.05 ? Biome.Forest : Biome.Meadow;

    let tile: Tile;
    let node: NodeType | null = null;
    let ore: OreId | null = null;

    const underwater = h < WATER_LEVEL + 0.15;
    const shore = h < WATER_LEVEL + 1.0 + j * 6;

    if (underwater) {
      tile = biome === Biome.Mountain ? Tile.Gravel : h < -1.2 ? Tile.Mud : Tile.Sand;
      return { biome, tile, ore, node, tint };
    }

    switch (biome) {
      case Biome.Mountain:
        tile = slope > 0.9 || h > 34 ? Tile.Rock : Tile.Gravel; // снег на вершинах рисует шейдер земли (без «лесенки» по клеткам)
        if (slope < 1.1) {
          if (r < 0.012) node = 'rock';
          else if (r < 0.02 && h < 40) node = 'pine';
        }
        break;
      case Biome.Desert:
        tile = slope > 1.0 ? Tile.Rock : r2 < 0.12 ? Tile.DryGrass : Tile.DesertSand;
        if (r < 0.004) node = 'cactus';
        else if (r < 0.009) node = 'deadbush';
        else if (r < 0.012) node = 'rock';
        break;
      case Biome.Salt:
        tile = Tile.Salt;
        if (r < 0.006) node = 'salt_crystal';
        else if (r < 0.008) node = 'rock';
        break;
      case Biome.Forest:
        tile = slope > 1.2 ? Tile.Rock : Tile.ForestGrass;
        if (slope < 1.0) {
          if (r < 0.045) node = temp < -0.15 ? 'pine' : r2 < 0.25 ? 'birch' : 'oak';
          else if (r < 0.058) node = 'pine';
          else if (r < 0.066) node = 'bush';
          else if (r < 0.07) node = 'rock';
          else if (r < 0.16) node = 'grass';
        }
        break;
      default:
        tile = slope > 1.2 ? Tile.Rock : Tile.Grass;
        if (slope < 1.0) {
          if (r < 0.003) node = r2 < 0.5 ? 'oak' : 'birch';
          else if (r < 0.007) node = 'bush';
          else if (r < 0.009) node = 'rock';
          else if (r < 0.03) node = 'flower';
          else if (r < 0.2) node = 'grass';
        }
    }

    if (shore && biome !== Biome.Mountain && biome !== Biome.Salt) {
      tile = Tile.Sand;
      node = r < 0.004 ? 'rock' : null;
      return { biome, tile, ore, node, tint };
    }

    // залежи руд — заметные пятна на земле с выходами породы
    if (slope < 1.3 && !(biome === Biome.Mountain && h > 56 + j * 80)) { // на снежных вершинах залежей нет (как раньше)
      ore = this.oreAt(x, z);
      if (ore === 'clay' && biome !== Biome.Meadow && biome !== Biome.Forest) ore = null;
      if (ore === 'oil' && biome !== Biome.Desert && biome !== Biome.Salt) ore = null;
      if (ore === 'uranium' && biome !== Biome.Mountain) ore = null;
      if (ore) {
        node = null;
        switch (ore) {
          case 'coal': tile = Tile.Coal; if (r < 0.09) node = 'ore_coal'; break;
          case 'iron': tile = Tile.Iron; if (r < 0.09) node = 'ore_iron'; break;
          case 'copper': tile = Tile.Copper; if (r < 0.09) node = 'ore_copper'; break;
          case 'tin': tile = Tile.Tin; if (r < 0.09) node = 'ore_tin'; break;
          case 'stone': tile = Tile.Gravel; if (r < 0.1) node = 'rock'; break;
          case 'clay': tile = Tile.Clay; break;
          case 'oil': tile = Tile.Oil; break;
          case 'uranium': tile = Tile.Uranium; break;
        }
      }
    }
    return { biome, tile, ore, node, tint };
  }

  /** Точка появления: ровный луг/лес у начала координат. */
  findSpawn(): { x: number; z: number } {
    for (let rad = 0; rad < 4000; rad += 24) {
      const steps = Math.max(1, Math.floor((rad * 6.28) / 24));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = Math.round(Math.cos(a) * rad), z = Math.round(Math.sin(a) * rad);
        const h = this.height(x, z);
        if (h < 2.5 || h > 14) continue;
        if (this.mountain(x, z) > 0 || this.temperature(x, z) > 0.2) continue;
        const s = Math.abs(this.height(x + 4, z) - h) + Math.abs(this.height(x, z + 4) - h);
        if (s < 1.2) return { x: x + 0.5, z: z + 0.5 };
      }
    }
    return { x: 0.5, z: 0.5 };
  }
}
