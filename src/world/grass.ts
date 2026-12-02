// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Густая трава вокруг игрока: пучки травинок на чанках рядом с камерой (одна инстансная сетка на чанк),
// гуще на лугах, реже в лесу и на сухой траве; не растёт под постройками, на дорогах и под водой.
// Колышется на ветру (WIND_U), вдали плавно уменьшается до нуля.
import * as THREE from 'three';
import { CHUNK, Tile } from './gen';
import type { ChunkManager, Chunk } from './chunks';
import { hash2 } from '../core/util';
import { WIND_U } from '../render/terrainmat';

const T = CHUNK + 2;
/** Густота по тайлу (пучков на клетку) и оттенок. */
const DENS: Partial<Record<number, [number, number, number, number]>> = {
  [Tile.Grass]: [3.2, 1, 1, 1], [Tile.ForestGrass]: [1.6, 0.7, 0.85, 0.6], [Tile.DryGrass]: [2.2, 1.45, 1.2, 0.7], [Tile.Sand]: [0.12, 1.3, 1.15, 0.8],
};

/** Пучок из 5 изогнутых травинок: низ тёмный, кончики светлее; нормали вверх — трава освещена как земля. */
function clumpGeo(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], nrm: number[] = [], idx: number[] = [];
  let rs = 7;
  const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  for (let b = 0; b < 5; b++) {
    const a = rnd() * Math.PI * 2, h = 0.17 + rnd() * 0.22, w = 0.022 + rnd() * 0.014, lean = 0.06 + rnd() * 0.16;
    const ox = (rnd() - 0.5) * 0.3, oz = (rnd() - 0.5) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
    const base = pos.length / 3;
    for (let i = 0; i <= 3; i++) {
      const t = i / 3, ww = w * (1 - t * 0.85), y = h * t, f = lean * t * t;
      for (const side of [-1, 1]) {
        pos.push(ox + ca * ww * side + sa * f, y, oz - sa * ww * side + ca * f);
        const k = 0.35 + 0.65 * t;
        col.push(0.09 * k + 0.025, 0.16 * k + 0.03, 0.035 * k + 0.008);
        nrm.push(0, 1, 0);
      }
    }
    for (let i = 0; i < 3; i++) { const v = base + i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

export class GrassField {
  private geo = clumpGeo();
  private mat: THREE.MeshLambertMaterial;
  private meshes = new Map<string, THREE.InstancedMesh>();
  private fadeU = { uFade: { value: new THREE.Vector3() }, uFar: { value: 40 } };
  /** Радиус в чанках вокруг игрока (0 — травы нет). */
  private radius = 0;
  /** Клетка занята (постройка, дорога): там травы нет. */
  blocked: (x: number, z: number) => boolean = () => false;
  private dirty = new Set<string>();

  constructor(private scene: THREE.Scene, private chunks: ChunkManager) {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const U = this.fadeU;
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = WIND_U.uTime; sh.uniforms.uWind = WIND_U.uWind; sh.uniforms.uCover = WIND_U.uCover; sh.uniforms.uFade = U.uFade; sh.uniforms.uFar = U.uFar;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; uniform float uCover; uniform vec3 uFade; uniform float uFar;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 wp = instanceMatrix[3].xyz;
  float d = distance(wp.xz, uFade.xz);
  transformed *= 1.0 - smoothstep(uFar * 0.7, uFar, d);       // вдали трава уходит в землю
  transformed *= 1.0 - smoothstep(0.25, 0.85, uCover);         // под снегом трава скрывается
  float k = transformed.y * transformed.y * 3.2;
  float ph = wp.x * 0.35 + wp.z * 0.27;
  float gust = sin(uTime * 0.9 + wp.x * 0.05 + wp.z * 0.03) * 0.5 + 0.5;
  transformed.x += (sin(uTime * 2.1 + ph) * 0.6 + gust * 0.8) * k * uWind * 0.5;
  transformed.z += cos(uTime * 1.7 + ph * 1.3) * k * uWind * 0.3;
}`);
      // обе стороны травинки освещены одинаково (нормаль вверх не переворачиваем)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
    };
    this.mat.customProgramCacheKey = () => 'oc-grass';
  }

  setLevel(level: number) {
    const r = level >= 2 ? 2 : level >= 1 ? 1 : 0;
    if (r === this.radius) return;
    this.radius = r; this.fadeU.uFar.value = r >= 2 ? 52 : 30;
    if (!r) this.clear();
  }
  /** Перестроить траву чанка (поставили/снесли постройку). */
  refreshAt(x: number, z: number) { this.dirty.add(Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK)); }

  update(px: number, pz: number) {
    this.fadeU.uFade.value.set(px, 0, pz);
    if (!this.radius) return;
    const ccx = Math.floor(px / CHUNK), ccz = Math.floor(pz / CHUNK), r = this.radius;
    for (const [k, m] of this.meshes) {
      const [x, z] = k.split(',').map(Number);
      const gone = !this.chunks.chunks.has(k);
      if (gone || Math.abs(x - ccx) > r + 1 || Math.abs(z - ccz) > r + 1 || this.dirty.has(k)) { this.drop(k, m); }
    }
    this.dirty.clear();
    let built = 0;
    for (let dz = -r; dz <= r && built < 2; dz++) for (let dx = -r; dx <= r && built < 2; dx++) {
      const k = (ccx + dx) + ',' + (ccz + dz);
      if (this.meshes.has(k)) continue;
      const c = this.chunks.chunks.get(k);
      if (!c || !c.tiles) continue;
      this.build(k, c); built++;
    }
  }
  private drop(k: string, m: THREE.InstancedMesh) { this.scene.remove(m); m.dispose(); this.meshes.delete(k); }
  private clear() { for (const [k, m] of this.meshes) this.drop(k, m); }

  private build(k: string, c: Chunk) {
    const ox = c.cx * CHUNK, oz = c.cz * CHUNK, tiles = c.tiles!;
    const pts: number[] = [];
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const d = DENS[tiles[(z + 1) * T + x + 1]];
      if (!d) continue;
      const wx = ox + x, wz = oz + z;
      if (this.blocked(wx, wz)) continue;
      const n = Math.floor(d[0] + hash2(wx, wz, 0x6a11));
      for (let i = 0; i < n; i++) {
        const fx = wx + hash2(wx, wz, 11 + i * 7), fz = wz + hash2(wx, wz, 29 + i * 13);
        pts.push(fx, fz, i, d[1], d[2], d[3]);
      }
    }
    const cnt = pts.length / 6;
    const m = new THREE.InstancedMesh(this.geo, this.mat, Math.max(1, cnt));
    m.count = cnt; m.receiveShadow = true; m.castShadow = false;
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), ax = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < cnt; i++) {
      const x = pts[i * 6], z = pts[i * 6 + 1], h = hash2(Math.floor(x * 7), Math.floor(z * 7), 5);
      p.set(x, this.chunks.heightAt(x, z) - 0.02, z);
      q.setFromAxisAngle(ax, h * 6.283);
      const sc = 0.75 + h * 0.6; s.set(sc, sc * (0.8 + hash2(Math.floor(x * 5), Math.floor(z * 5), 9) * 0.6), sc);
      m.setMatrixAt(i, mm.compose(p, q, s));
      const v = 0.82 + hash2(Math.floor(x * 3), Math.floor(z * 3), 3) * 0.36;
      col.setRGB(pts[i * 6 + 3] * v, pts[i * 6 + 4] * v, pts[i * 6 + 5] * v);
      m.setColorAt(i, col);
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    this.scene.add(m); this.meshes.set(k, m);
  }
  dispose() { this.clear(); this.geo.dispose(); this.mat.dispose(); }
}
