// N1ks Engine · освобождение ресурсов видеокарты (Three.js).
// disposeDeep(obj) — убрать объект из сцены и освободить его геометрии, материалы и текстуры.
// sweepScene(scene) — «уборка» при выходе из мира: всё, что осталось в сцене, освобождается, даже если система
// забыла сделать это сама. Материалы и текстуры, помеченные markShared(), не трогаются (они общие для миров).
// gpuMemory(renderer) — сколько геометрий/текстур/программ держит видеокарта (для отчётов и тестов утечек).
import * as THREE from 'three';

const SHARED = new WeakSet<object>();
/** Пометить материал/текстуру/геометрию как общий ресурс (переживает смену мира). Возвращает его же. */
export function markShared<T extends object>(x: T): T { SHARED.add(x); return x; }
export const isShared = (x: object) => SHARED.has(x);

export interface DisposeStats { objects: number; geometries: number; materials: number; textures: number }

/** Освободить объект и всё под ним. Каждый ресурс освобождается один раз, общие (markShared) пропускаются. */
export function disposeDeep(root: THREE.Object3D, stats: DisposeStats = { objects: 0, geometries: 0, materials: 0, textures: 0 }, seen = new Set<object>()) {
  root.removeFromParent();
  root.traverse((o) => {
    stats.objects++;
    const m = o as THREE.Mesh;
    if (m.geometry && !seen.has(m.geometry) && !SHARED.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); stats.geometries++; }
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) disposeMaterial(mat, stats, seen);
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    if ((o as THREE.Light).isLight && (o as THREE.DirectionalLight).shadow?.map) { (o as THREE.DirectionalLight).shadow.map!.dispose(); (o as THREE.DirectionalLight).shadow.map = null; }
  });
  return stats;
}

export function disposeMaterial(mat: THREE.Material, stats?: DisposeStats, seen = new Set<object>()) {
  if (seen.has(mat) || SHARED.has(mat)) return;
  seen.add(mat);
  for (const v of Object.values(mat)) {
    if (v && (v as THREE.Texture).isTexture && !seen.has(v) && !SHARED.has(v)) { seen.add(v); (v as THREE.Texture).dispose(); if (stats) stats.textures++; }
  }
  mat.dispose();
  if (stats) stats.materials++;
}

/** Убрать и освободить всё, что осталось в сцене. Возвращает, сколько чего было подобрано. */
export function sweepScene(scene: THREE.Scene) {
  const stats: DisposeStats = { objects: 0, geometries: 0, materials: 0, textures: 0 };
  const seen = new Set<object>();
  for (const o of [...scene.children]) disposeDeep(o, stats, seen);
  const env = scene.environment, bg = scene.background;
  if (env && !SHARED.has(env)) { env.dispose(); stats.textures++; }
  if (bg && (bg as THREE.Texture).isTexture && !SHARED.has(bg)) { (bg as THREE.Texture).dispose(); stats.textures++; }
  scene.environment = null; scene.background = null;
  return stats;
}

/** Что сейчас держит видеокарта. */
export function gpuMemory(renderer: THREE.WebGLRenderer) {
  return { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 };
}
