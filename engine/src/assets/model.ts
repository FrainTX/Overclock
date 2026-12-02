// N1ks Engine · модели из Blender. Blender → Файл → Экспорт → glTF 2.0 (.glb): «Применить модификаторы»,
// +Y вверх, материалы Principled BSDF (цвет, металл, шероховатость, нормали, свечение) переносятся как есть,
// анимации — в animations. Модель грузится один раз (кэш), каждый вызов даёт копию; геометрии и
// материалы общие (markShared) — уборка мира их не освобождает. Тени включаются сразу.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { markShared } from '../render/dispose';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export interface ModelOptions { shadows?: boolean; scale?: number }

/** Загрузить .glb (из Blender) и вернуть готовую к сцене копию. */
export async function loadModel(url: string, o: ModelOptions = {}): Promise<{ root: THREE.Group; animations: THREE.AnimationClip[] }> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => {
      g.scene.traverse((x) => {
        const m = x as THREE.Mesh;
        if (!m.isMesh) return;
        markShared(m.geometry);
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          markShared(mat);
          for (const v of Object.values(mat)) if (v && (v as THREE.Texture).isTexture) markShared(v as THREE.Texture);
        }
      });
      return g;
    });
    cache.set(url, p);
  }
  const g = await p;
  const root = g.scene.clone(true) as THREE.Group;
  if (o.scale) root.scale.setScalar(o.scale);
  const sh = o.shadows ?? true;
  root.traverse((x) => { if ((x as THREE.Mesh).isMesh) { x.castShadow = sh; x.receiveShadow = sh; } });
  return { root, animations: g.animations };
}

/** Забыть модель (например, после замены файла при разработке). */
export function forgetModel(url: string) { cache.delete(url); }
