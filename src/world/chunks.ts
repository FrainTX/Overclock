// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Стриминг чанков бесконечного мира: меш рельефа + инстансы природных объектов.
import * as THREE from 'three';
import { CHUNK, WorldGen, WATER_LEVEL, type NodeType, type CellInfo, type OreId, Biome, Tile } from './gen';

export const ORE_IDS: (OreId | null)[] = [null, 'coal', 'iron', 'copper', 'stone', 'tin', 'clay', 'oil', 'uranium'];
/** Какой предмет даёт залежь при бурении. */
export const ORE_ITEM: Record<OreId, string> = { coal: 'coal', iron: 'iron_ore', copper: 'copper_ore', stone: 'stone', tin: 'tin_ore', clay: 'clay', oil: 'oil', uranium: 'uranium_ore' };
import { tileUV, makeTerrainAtlas, makeDetailTex, TILE_COLORS } from '../render/textures';
const TC = TILE_COLORS();
import { NODES } from '../data/nodes';
import { hash2 } from '../core/util';
import { terrainShader, windShader } from '../render/terrainmat';
/** Тайл → материал земли в шейдере: 0 трава, 1 лес, 2 сухая трава, 3 песок, 4 пустыня, 5 почва, 6 камень, 7 соль; −1 — руда (атлас). */
const GROUND: number[] = [];
{ const m: [number, number][] = [[Tile.Grass, 0], [Tile.ForestGrass, 1], [Tile.DryGrass, 2], [Tile.Sand, 3], [Tile.DesertSand, 4], [Tile.Dirt, 5], [Tile.Mud, 5], [Tile.Clay, 5], [Tile.Rock, 6], [Tile.Gravel, 6], [Tile.Snow, 6], [Tile.Salt, 7]];
  for (let i = 0; i < 32; i++) GROUND[i] = -1; for (const [t, k] of m) GROUND[t] = k; }
/** Цвет самородков на земле залежи (sRGB) и «особенность»: 0 — обычная, 128 — нефть (лужа), 255 — уран (светится). */
const ORE_COL: Record<number, [number, number, number, number]> = {
  [Tile.Coal]: [26, 26, 30, 0], [Tile.Iron]: [176, 92, 54, 0], [Tile.Copper]: [206, 118, 52, 60], [Tile.Tin]: [200, 208, 216, 0],
  [Tile.Oil]: [16, 14, 18, 128], [Tile.Uranium]: [104, 236, 76, 255],
};
const LEAFY = new Set<NodeType>(['oak', 'pine', 'birch', 'bush', 'grass', 'flower', 'deadbush']);

export interface WorldNode {
  type: NodeType; x: number; y: number; z: number; rot: number; scale: number;
  hp: number; key: string; alive: boolean; mesh: THREE.InstancedMesh; index: number; shake: number;
}

export class Chunk {
  heights = new Float32Array((CHUNK + 1) * (CHUNK + 1));
  biomes = new Uint8Array(CHUNK * CHUNK);
  ores = new Uint8Array(CHUNK * CHUNK);
  nodeMap = new Map<string, WorldNode>();
  group = new THREE.Group();
  nodes: WorldNode[] = [];
  solid: WorldNode[] = [];
  terrain: THREE.Mesh | null = null;
  baseCol: Float32Array | null = null;
  props: { im: THREE.InstancedMesh; base: Float32Array; leafy: boolean; shadow: boolean }[] = [];
  /** Уровень загрязнения, с которым чанк сейчас окрашен (0..1). */
  polF = 0;
  /** Тайлы клеток с кольцом соседей ((CHUNK+2)², индекс (z+1)*(CHUNK+2)+x+1) — для травы и переходов земли. */
  tiles: Uint8Array | null = null;
  constructor(public cx: number, public cz: number) {}
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _e = new THREE.Euler(), _col = new THREE.Color();

export class ChunkManager {
  chunks = new Map<string, Chunk>();
  /** «Память» карты: изображение 32×32 для каждого увиденного чанка. */
  readonly mapImages = new Map<string, ImageData>();
  /** Разведанные чанки (туман карты сохраняется между сессиями). */
  readonly explored = new Set<string>();
  private mapQ: string[] = [];
  /** Восстановить картинки карты для ранее разведанных чанков (понемногу, без построения мешей). */
  restoreMap(keys: string[]) { for (const k of keys) { this.explored.add(k); if (!this.mapImages.has(k)) this.mapQ.push(k); } }
  /** Разведана ли точка мира. */
  seen(x: number, z: number) { return this.explored.has(ChunkManager.key(Math.floor(x / CHUNK), Math.floor(z / CHUNK))); }
  private mapOnly(key: string) {
    const [cx, cz] = key.split(',').map(Number);
    const n = CHUNK + 1, ox = cx * CHUNK, oz = cz * CHUNK, gen = this.gen, hs = new Float32Array(n * n);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) hs[z * n + x] = this.edits.get((ox + x) + ',' + (oz + z)) ?? gen.height(ox + x, oz + z);
    const img = new ImageData(CHUNK, CHUNK);
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const h00 = hs[z * n + x], h10 = hs[z * n + x + 1], h01 = hs[(z + 1) * n + x], h11 = hs[(z + 1) * n + x + 1];
      const hc = (h00 + h10 + h01 + h11) / 4, slope = Math.max(h00, h10, h01, h11) - Math.min(h00, h10, h01, h11);
      const info = gen.cell(ox + x, oz + z, hc, slope);
      const shade = Math.max(0.6, Math.min(1.3, 1 + (h10 + h11 - h00 - h01) * 0.18 + (h01 + h11 - h00 - h10) * -0.1));
      let [r, g, b] = TC[info.tile];
      if (hc < WATER_LEVEL) { const d = Math.max(0.45, 1 + hc * 0.12); r = 58 * d; g = 132 * d; b = 196 * d; }
      else { r *= shade; g *= shade; b *= shade; }
      const o = (z * CHUNK + x) * 4;
      img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    this.mapImages.set(key, img);
  }
  private queue: [number, number][] = [];
  private terrainMat: THREE.MeshLambertMaterial;
  readonly propMat: THREE.MeshLambertMaterial;
  /** Листва и трава — с ветром (персонаж и камни — на propMat без него). */
  readonly leafMat: THREE.MeshLambertMaterial;
  readonly rockMat: THREE.MeshLambertMaterial;
  private nodeGeo = new Map<NodeType, THREE.BufferGeometry>();
  radius = 6;
  /** Правки рельефа игроком: вершина 'x,z' → высота. */
  readonly edits = new Map<string, number>();
  /** Перекрасить чанк под загрязнение f (0 — чисто, 1 — сильно): трава желтеет, листва буреет. */
  tint(c: Chunk, f: number) {
    c.polF = f;
    if (c.terrain && c.baseCol) {
      const a = c.terrain.geometry.getAttribute('color') as THREE.BufferAttribute, b = c.baseCol, arr = a.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) { arr[i] = b[i] * (1 + 0.05 * f); arr[i + 1] = b[i + 1] * (1 - 0.18 * f); arr[i + 2] = b[i + 2] * (1 - 0.45 * f); }
      a.needsUpdate = true;
    }
    for (const p of c.props) {
      const arr = p.im.instanceColor!.array as Float32Array, b = p.base, k = p.leafy ? f : f * 0.4;
      for (let i = 0; i < arr.length; i += 3) { arr[i] = b[i] * (1 + 0.15 * k); arr[i + 1] = b[i + 1] * (1 - 0.3 * k); arr[i + 2] = b[i + 2] * (1 - 0.5 * k); }
      p.im.instanceColor!.needsUpdate = true;
    }
  }
  /** Сколько живых деревьев в чанке (поглощают загрязнение). */
  trees(c: Chunk) { let n = 0; for (const nd of c.nodes) if (nd.alive && (nd.type === 'oak' || nd.type === 'pine' || nd.type === 'birch')) n++; return n; }

  /** Задать высоты вершин и перестроить затронутые чанки. */
  setHeights(pts: [number, number, number][]) {
    const dirty = new Set<string>();
    for (const [x, z, h] of pts) {
      this.edits.set(x + ',' + z, h);
      // вершина на границе принадлежит нескольким чанкам
      for (const dx of [0, -1]) for (const dz of [0, -1]) dirty.add(ChunkManager.key(Math.floor((x + dx) / CHUNK), Math.floor((z + dz) / CHUNK)));
    }
    for (const k of dirty) {
      const c = this.chunks.get(k);
      if (!c) continue;
      this.dispose(c); this.chunks.delete(k);
      this.build(c.cx, c.cz);
    }
  }
  /** Клетки, где не ставятся природные объекты (города). */
  exclude: (x: number, z: number) => boolean = () => false;
  shadows = true;
  /** Детализация земли (скалы на склонах, снег, рельеф): 0..2 — как у материалов построек. */
  detail = 2;
  setDetail(q: number) { if (q === this.detail) return; this.detail = q; this.terrainMat.needsUpdate = true; }
  /** Включена густая трава (GrassField) — старые пучки-кубики не ставим. */
  fieldGrass = false;
  /** Густота декоративной травы и цветов 0..1 (на ресурсы не влияет). */
  grass = 1;
  private lastC = { x: 1e9, z: 1e9 };

  constructor(private scene: THREE.Scene, readonly gen: WorldGen, readonly removed: Set<string>) {
    this.terrainMat = new THREE.MeshLambertMaterial({ map: makeTerrainAtlas(), vertexColors: true });
    terrainShader(this.terrainMat, () => this.detail);
    this.propMat = new THREE.MeshLambertMaterial({ map: makeDetailTex(), vertexColors: true, side: THREE.DoubleSide });
    // природа: листва с ветром и пятнами, камни с зерном и трещинами (без пиксельной текстуры); персонаж — на propMat
    this.leafMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); windShader(this.leafMat, true);
    this.rockMat = new THREE.MeshLambertMaterial({ vertexColors: true }); windShader(this.rockMat, false);
    for (const t of Object.keys(NODES) as NodeType[]) this.nodeGeo.set(t, NODES[t].build());
  }

  static key(cx: number, cz: number) { return cx + ',' + cz; }
  get pending() { return this.queue.length; }

  /** Высота рельефа с интерполяцией по треугольникам клетки (совпадает с мешем). */
  heightAt(x: number, z: number): number {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunks.get(ChunkManager.key(cx, cz));
    if (!c) return this.edits.get(Math.round(x) + ',' + Math.round(z)) ?? this.gen.height(x, z);
    const lx = x - cx * CHUNK, lz = z - cz * CHUNK;
    const ix = Math.min(CHUNK - 1, Math.floor(lx)), iz = Math.min(CHUNK - 1, Math.floor(lz));
    const fx = lx - ix, fz = lz - iz, n = CHUNK + 1;
    const h00 = c.heights[iz * n + ix], h10 = c.heights[iz * n + ix + 1];
    const h01 = c.heights[(iz + 1) * n + ix], h11 = c.heights[(iz + 1) * n + ix + 1];
    return fz > fx ? h00 + (h11 - h01) * fx + (h01 - h00) * fz : h00 + (h10 - h00) * fx + (h11 - h10) * fz;
  }
  biomeAt(x: number, z: number): Biome {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    const c = this.chunks.get(ChunkManager.key(cx, cz));
    if (!c) return Biome.Meadow;
    return c.biomes[Math.floor(z - cz * CHUNK) * CHUNK + Math.floor(x - cx * CHUNK)] as Biome;
  }

  update(px: number, pz: number, budgetMs = 5) {
    for (let i = 0; i < 4 && this.mapQ.length; i++) { const k = this.mapQ.pop()!; if (!this.mapImages.has(k)) this.mapOnly(k); }
    const ccx = Math.floor(px / CHUNK), ccz = Math.floor(pz / CHUNK);
    if (ccx !== this.lastC.x || ccz !== this.lastC.z) {
      this.lastC = { x: ccx, z: ccz };
      this.requeue(ccx, ccz);
    }
    // бюджет кадра: следующий чанк начинаем, только если он (по скользящему среднему) успеет уложиться —
    // раньше проверка шла только до начала постройки, и при 4 мс из 5 запускалась ещё одна на 5–8 мс
    const t0 = performance.now(); let built = 0;
    while (this.queue.length) {
      const el = performance.now() - t0;
      if (built > 0 && el + this.buildEma > budgetMs) break;
      const [cx, cz] = this.queue.shift()!;
      if (this.chunks.has(ChunkManager.key(cx, cz))) continue;
      const a = performance.now(); this.build(cx, cz); built++;
      this.buildEma = this.buildEma * 0.8 + (performance.now() - a) * 0.2;
    }
  }
  /** Среднее время постройки одного чанка (мс). */
  private buildEma = 4;
  /** Синхронно построить чанки вокруг точки (для старта). */
  buildAround(px: number, pz: number, r: number) {
    const ccx = Math.floor(px / CHUNK), ccz = Math.floor(pz / CHUNK);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++)
      if (!this.chunks.has(ChunkManager.key(ccx + dx, ccz + dz))) this.build(ccx + dx, ccz + dz);
  }
  setRadius(r: number) { this.radius = r; this.lastC = { x: 1e9, z: 1e9 }; }
  /** Тени от деревьев/камней — без пересборки чанков. */
  setPropShadows(on: boolean) { this.shadows = on; for (const c of this.chunks.values()) for (const p of c.props) p.im.castShadow = on && p.shadow; }
  /** Анизотропная фильтрация текстур земли и моделей. */
  setAniso(n: number) { for (const m of [this.terrainMat, this.propMat, this.leafMat]) if (m.map && m.map.anisotropy !== n) { m.map.anisotropy = n; m.map.needsUpdate = true; } }
  /** Пересобрать все загруженные чанки (после смены густоты травы). */
  rebuildAll() {
    for (const [k, c] of this.chunks) { this.dispose(c); this.chunks.delete(k); }
    this.lastC = { x: 1e9, z: 1e9 };
  }

  private requeue(ccx: number, ccz: number) {
    const r = this.radius;
    for (const [k, c] of this.chunks) {
      if (Math.abs(c.cx - ccx) > r + 1 || Math.abs(c.cz - ccz) > r + 1) { this.dispose(c); this.chunks.delete(k); }
    }
    this.queue = [];
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > (r + 0.5) * (r + 0.5)) continue;
      if (!this.chunks.has(ChunkManager.key(ccx + dx, ccz + dz))) this.queue.push([ccx + dx, ccz + dz]);
    }
    this.queue.sort((a, b) => (a[0] - ccx) ** 2 + (a[1] - ccz) ** 2 - ((b[0] - ccx) ** 2 + (b[1] - ccz) ** 2));
  }

  private dispose(c: Chunk) {
    this.scene.remove(c.group);
    c.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }

  private build(cx: number, cz: number) {
    const c = new Chunk(cx, cz);
    const n = CHUNK + 1, ox = cx * CHUNK, oz = cz * CHUNK, gen = this.gen;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) c.heights[z * n + x] = this.edits.get((ox + x) + ',' + (oz + z)) ?? gen.height(ox + x, oz + z);

    // высоты с кольцом соседних клеток: нормали и тайлы на краях чанка
    const N = n + 2, hh = new Float32Array(N * N);
    for (let z = -1; z <= n; z++) for (let x = -1; x <= n; x++) {
      hh[(z + 1) * N + x + 1] = x >= 0 && z >= 0 && x < n && z < n ? c.heights[z * n + x] : this.edits.get((ox + x) + ',' + (oz + z)) ?? gen.height(ox + x, oz + z);
    }
    // тайлы клеток чанка и кольца вокруг (для плавных переходов материалов земли)
    const T = CHUNK + 2, tiles = new Uint8Array(T * T);
    for (let z = -1; z <= CHUNK; z++) for (let x = -1; x <= CHUNK; x++) {
      if (x >= 0 && z >= 0 && x < CHUNK && z < CHUNK) continue;
      const a = hh[(z + 1) * N + x + 1], b = hh[(z + 1) * N + x + 2], c2 = hh[(z + 2) * N + x + 1], d = hh[(z + 2) * N + x + 2];
      tiles[(z + 1) * T + x + 1] = gen.cell(ox + x, oz + z, (a + b + c2 + d) / 4, Math.max(a, b, c2, d) - Math.min(a, b, c2, d)).tile;
    }
    const pos = new Float32Array(CHUNK * CHUNK * 18), col = new Float32Array(CHUNK * CHUNK * 18), uv = new Float32Array(CHUNK * CHUNK * 12);
    const byType = new Map<NodeType, WorldNode[]>();
    let p = 0, u = 0;
    const img = new ImageData(CHUNK, CHUNK);
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const h00 = c.heights[z * n + x], h10 = c.heights[z * n + x + 1], h01 = c.heights[(z + 1) * n + x], h11 = c.heights[(z + 1) * n + x + 1];
      const hc = (h00 + h10 + h01 + h11) / 4;
      const slope = Math.max(h00, h10, h01, h11) - Math.min(h00, h10, h01, h11);
      const info: CellInfo = gen.cell(ox + x, oz + z, hc, slope);
      tiles[(z + 1) * T + x + 1] = info.tile;
      if (hc < WATER_LEVEL + 0.1) tiles[(z + 1) * T + x + 1] = Tile.Mud; // под водой травы нет
      c.biomes[z * CHUNK + x] = info.biome;
      c.ores[z * CHUNK + x] = info.ore ? ORE_IDS.indexOf(info.ore) : 0;
      { // цвет клетки для карты: тайл + отмывка рельефа
        const shade = Math.max(0.6, Math.min(1.3, 1 + (h10 + h11 - h00 - h01) * 0.18 + (h01 + h11 - h00 - h10) * -0.1));
        let [r, g, b] = TC[info.tile];
        if (hc < WATER_LEVEL) { const d = Math.max(0.45, 1 + hc * 0.12); r = 58 * d; g = 132 * d; b = 196 * d; }
        else if (hc > 54 && slope < 2.5) { r = 236; g = 242; b = 248; } // снежные шапки на карте
        else { r *= shade; g *= shade; b *= shade; }
        const o = (z * CHUNK + x) * 4;
        img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255;
      }
      const [u0, v0, u1, v1] = tileUV(info.tile);
      // затемнение под водой
      const k = info.tint * (hc < WATER_LEVEL ? Math.max(0.55, 1 + hc * 0.12) : 1);
      const X = ox + x, Z = oz + z;
      // tri1: (0,0) (0,1) (1,1); tri2: (0,0) (1,1) (1,0)
      pos.set([X, h00, Z, X, h01, Z + 1, X + 1, h11, Z + 1, X, h00, Z, X + 1, h11, Z + 1, X + 1, h10, Z], p);
      if (info.tile === Tile.Rock && hc > WATER_LEVEL + 2) {
        // пакет «Мир» (горы): полосы породы по высоте — тёплые/холодные слои, тёмные прожилки, светлые пологие уступы.
        // Только цвет вершин: рельеф и сохранения не меняются.
        const sN = Math.sin(hc * 1.55 + hash2(X >> 3, Z >> 3, 0x51a7) * 1.2) + 0.35 * Math.sin(hc * 4.1), ledge = slope < 0.55 ? 1.09 : slope > 2.2 ? 0.9 : 1;
        const band = Math.abs(Math.sin(hc * 0.62)) < 0.12 ? 0.82 : 1;
        const kr = k * ledge * band * (1 + 0.15 * sN), kg = k * ledge * band * (1 + 0.08 * sN), kb = k * ledge * band * (1 - 0.05 * sN);
        for (let i = 0; i < 18; i += 3) { col[p + i] = kr; col[p + i + 1] = kg; col[p + i + 2] = kb; }
      } else for (let i = 0; i < 18; i++) col[p + i] = k;
      uv.set([u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0], u);
      p += 18; u += 12;

      if (info.node && !this.exclude(ox + x, oz + z)) {
        const key = (ox + x) + ',' + (oz + z);
        if (!this.removed.has(key)) {
          const def = NODES[info.node];
          if ((def.hp === 0 && this.grass < 1 && hash2(ox + x, oz + z, 0x6a55) >= this.grass) || (info.node === 'grass' && this.fieldGrass)) { /* декор отключён густотой / вместо пучков — густая трава */ } else {
          const r1 = hash2(ox + x, oz + z, gen.seed ^ 0xabc), r2 = hash2(ox + x, oz + z, gen.seed ^ 0xdef), r3 = hash2(ox + x, oz + z, gen.seed ^ 0x123);
          const node: WorldNode = {
            type: info.node, x: X + 0.25 + r1 * 0.5, z: Z + 0.25 + r2 * 0.5, y: 0, rot: r3 * Math.PI * 2,
            scale: def.scale[0] + (def.scale[1] - def.scale[0]) * r1, hp: def.hp, key, alive: true,
            mesh: null as unknown as THREE.InstancedMesh, index: 0, shake: 0,
          };
          node.y = this.triH(h00, h10, h01, h11, node.x - X, node.z - Z) - 0.06;
          let arr = byType.get(info.node);
          if (!arr) byType.set(info.node, (arr = []));
          arr.push(node);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    // гладкие нормали по сетке высот (центральные разности; соседние чанки дают на шве ту же нормаль)
    {
      const nrm = new Float32Array(pos.length);
      for (let i = 0; i < pos.length; i += 3) {
        const lx = Math.round(pos[i] - ox) + 1, lz = Math.round(pos[i + 2] - oz) + 1;
        let nx = hh[lz * N + lx - 1] - hh[lz * N + lx + 1], ny = 2, nz = hh[(lz - 1) * N + lx] - hh[(lz + 1) * N + lx];
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        nrm[i] = nx; nrm[i + 1] = ny; nrm[i + 2] = nz;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    }
    // веса «материалов земли» в вершинах: среднее по 4 клеткам вокруг угла — плавные переходы трава/песок/камень
    {
      const w = new Uint8Array(pos.length / 3 * 8);
      for (let i = 0, v = 0; i < pos.length; i += 3, v++) {
        const lx = Math.round(pos[i] - ox), lz = Math.round(pos[i + 2] - oz);
        const acc = [0, 0, 0, 0, 0, 0, 0, 0];
        for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const k = GROUND[tiles[(lz + dz + 1) * T + lx + dx + 1]]; if (k >= 0) acc[k] += 1; }
        for (let j = 0; j < 8; j++) w[v * 8 + j] = Math.round(acc[j] * 63.75);
      }
      const w0 = new Uint8Array(w.length / 2), w1 = new Uint8Array(w.length / 2);
      for (let v = 0; v < w.length / 8; v++) for (let j = 0; j < 4; j++) { w0[v * 4 + j] = w[v * 8 + j]; w1[v * 4 + j] = w[v * 8 + 4 + j]; }
      g.setAttribute('gw0', new THREE.BufferAttribute(w0, 4, true));
      g.setAttribute('gw1', new THREE.BufferAttribute(w1, 4, true));
      // цвет руды в вершине (среднее по рудным клеткам вокруг угла) — самородки на земле залежи
      const oc = new Uint8Array(pos.length / 3 * 4);
      for (let i = 0, v = 0; i < pos.length; i += 3, v++) {
        const lx = Math.round(pos[i] - ox), lz = Math.round(pos[i + 2] - oz);
        let r = 0, gg = 0, b = 0, a = 0, n2 = 0;
        for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const o = ORE_COL[tiles[(lz + dz + 1) * T + lx + dx + 1]]; if (o) { r += o[0]; gg += o[1]; b += o[2]; a += o[3]; n2++; } }
        if (n2) { oc[v * 4] = r / n2; oc[v * 4 + 1] = gg / n2; oc[v * 4 + 2] = b / n2; oc[v * 4 + 3] = a / n2; }
      }
      g.setAttribute('oreC', new THREE.BufferAttribute(oc, 4, true));
    }
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.terrainMat);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    c.group.add(mesh);
    c.terrain = mesh; c.baseCol = col.slice(); c.tiles = tiles;

    for (const [type, arr] of byType) {
      const def = NODES[type];
      const leafy = LEAFY.has(type);
      const im = new THREE.InstancedMesh(this.nodeGeo.get(type)!, leafy ? this.leafMat : this.rockMat, arr.length);
      im.castShadow = this.shadows && def.shadow;
      im.receiveShadow = true;
      arr.forEach((nd, i) => {
        nd.mesh = im; nd.index = i;
        this.writeMatrix(nd);
        const t = 0.88 + hash2(i, cx * 31 + cz, 7) * 0.24;
        im.setColorAt(i, _col.setRGB(t, t * (0.96 + hash2(i, cz, 9) * 0.08), t));
        c.nodes.push(nd);
        c.nodeMap.set(nd.key, nd);
        if (def.radius > 0) c.solid.push(nd);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      c.group.add(im);
      c.props.push({ im, base: (im.instanceColor!.array as Float32Array).slice(), leafy: ['oak', 'pine', 'birch', 'bush', 'grass', 'flower', 'cactus'].includes(type), shadow: def.shadow });
    }
    this.chunks.set(ChunkManager.key(cx, cz), c);
    this.mapImages.set(ChunkManager.key(cx, cz), img);
    this.explored.add(ChunkManager.key(cx, cz));
    this.scene.add(c.group);
  }

  private triH(h00: number, h10: number, h01: number, h11: number, fx: number, fz: number) {
    return fz > fx ? h00 + (h11 - h01) * fx + (h01 - h00) * fz : h00 + (h10 - h00) * fx + (h11 - h10) * fz;
  }

  writeMatrix(nd: WorldNode, tiltX = 0, tiltZ = 0, sc = 1) {
    _p.set(nd.x, nd.y, nd.z);
    _q.setFromEuler(_e.set(tiltX, nd.rot, tiltZ, 'YXZ'));
    const s = nd.alive ? nd.scale * sc : 0;
    _s.set(s, s, s);
    nd.mesh.setMatrixAt(nd.index, _m.compose(_p, _q, _s));
    nd.mesh.instanceMatrix.needsUpdate = true;
  }

  private chunkOf(x: number, z: number) { return this.chunks.get(ChunkManager.key(Math.floor(x / CHUNK), Math.floor(z / CHUNK))); }
  /** Руда (id предмета) под клеткой. */
  oreAt(x: number, z: number): string | null {
    const c = this.chunkOf(x, z);
    let o: OreId | null;
    if (c) o = ORE_IDS[c.ores[(Math.floor(z) - c.cz * CHUNK) * CHUNK + (Math.floor(x) - c.cx * CHUNK)]];
    else { const h = this.gen.height(x + 0.5, z + 0.5); o = this.gen.cell(Math.floor(x), Math.floor(z), h, 0).ore; }
    return o ? ORE_ITEM[o] : null;
  }
  /** Живой объект мира в клетке. */
  nodeAt(x: number, z: number): WorldNode | null {
    const n = this.chunkOf(x, z)?.nodeMap.get(Math.floor(x) + ',' + Math.floor(z));
    return n && n.alive ? n : null;
  }

  removeNode(nd: WorldNode) {
    nd.alive = false;
    this.removed.add(nd.key);
    this.writeMatrix(nd);
    const c = this.chunks.get(ChunkManager.key(Math.floor(nd.x / CHUNK), Math.floor(nd.z / CHUNK)));
    if (c) { const i = c.solid.indexOf(nd); if (i >= 0) c.solid.splice(i, 1); }
  }

  /** Перебор чанков 3x3 вокруг точки. */
  forNear(x: number, z: number, fn: (c: Chunk) => void) {
    const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const c = this.chunks.get(ChunkManager.key(cx + dx, cz + dz));
      if (c) fn(c);
    }
  }

  disposeAll() {
    for (const c of this.chunks.values()) this.dispose(c);
    this.chunks.clear();
    this.terrainMat.map?.dispose(); this.terrainMat.dispose();
    this.propMat.map?.dispose(); this.propMat.dispose(); this.leafMat.dispose(); this.rockMat.dispose();
    for (const g of this.nodeGeo.values()) g.dispose();
  }
}
