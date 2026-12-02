// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Деревья из Blender (tools/blender/trees.py): дуб, берёза, сосна, куст — по несколько вариантов.
// Файл public/models/trees.bin: [u32 длина JSON][JSON-оглавление][массивы]; листва — карточки из атласа foliage.png.
// Если файл не загрузился, мир строится со старыми деревьями из кода (src/data/nodes.ts).
import * as THREE from 'three';
import { windShader } from '../render/terrainmat';

export type TreeKind = 'oak' | 'birch' | 'pine' | 'bush';
export const TREE_KINDS: readonly TreeKind[] = ['oak', 'birch', 'pine', 'bush'];
interface Entry { v: number; bark: number; leaf: number; i32: boolean; pos: number; nrm: number; uv: number; col: number; idx: number; h: number; r: number }

const BASE = import.meta.env.BASE_URL + 'models/';
const variants = new Map<TreeKind, THREE.BufferGeometry[]>();
let tex: THREE.Texture | null = null;
let loading: Promise<boolean> | null = null;

function geometry(buf: ArrayBuffer, at: number, e: Entry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, at + e.pos, e.v * 3), 3));
  const n8 = new Int8Array(buf, at + e.nrm, e.v * 4), n = new Float32Array(e.v * 3);
  for (let i = 0; i < e.v; i++) { n[i * 3] = n8[i * 4] / 127; n[i * 3 + 1] = n8[i * 4 + 1] / 127; n[i * 3 + 2] = n8[i * 4 + 2] / 127; }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, at + e.uv, e.v * 2), 2, true));
  const c4 = new Uint8Array(buf, at + e.col, e.v * 4), c3 = new Uint8Array(e.v * 3);
  for (let i = 0; i < e.v; i++) { c3[i * 3] = c4[i * 4]; c3[i * 3 + 1] = c4[i * 4 + 1]; c3[i * 3 + 2] = c4[i * 4 + 2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c3, 3, true));
  const cnt = e.bark + e.leaf;
  g.setIndex(new THREE.BufferAttribute(e.i32 ? new Uint32Array(buf, at + e.idx, cnt) : new Uint16Array(buf, at + e.idx, cnt), 1));
  g.addGroup(0, e.bark, 0); g.addGroup(e.bark, e.leaf, 1);
  g.computeBoundingSphere();
  return g;
}

/** Загрузить модели деревьев (один раз). true — готово, false — остаёмся на старых. */
export function loadTrees(): Promise<boolean> {
  return (loading ??= (async () => {
    if (new URLSearchParams(location.search).has('oldtrees')) return false;   // сравнение со старыми деревьями
    try {
      const [buf, t] = await Promise.all([
        fetch(BASE + 'trees.bin').then((r) => { if (!r.ok) throw new Error('trees.bin ' + r.status); return r.arrayBuffer(); }),
        new THREE.TextureLoader().loadAsync(BASE + 'foliage.png'),
      ]);
      const hl = new DataView(buf).getUint32(0, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as Record<TreeKind, Entry[]>;
      const at = 4 + hl;
      for (const k of TREE_KINDS) if (head[k]?.length) variants.set(k, head[k].map((e) => geometry(buf, at, e)));
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = true;
      tex = t;
      return variants.size > 0;
    } catch (err) { console.warn('[trees] модели не загрузились, остаются старые деревья:', err); return false; }
  })());
}

export const treeVariants = (k: string): THREE.BufferGeometry[] | undefined => variants.get(k as TreeKind);

/** Номер варианта дерева по координатам — один и тот же у всех игроков и после перезагрузки. */
export function treeVariant(x: number, z: number, n: number) {
  let h = Math.imul(Math.round(x * 4) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 4) | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) % n;
}

/** Материалы: кора и листва (атлас с прозрачностью). Обе качаются от ветра вместе, на обе ложится снег. */
export function treeMaterials(): [THREE.MeshLambertMaterial, THREE.MeshLambertMaterial] {
  const bark = new THREE.MeshLambertMaterial({ vertexColors: true });
  windShader(bark, true);
  bark.customProgramCacheKey = () => 'oc-tree-bark';
  const leaf = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex, alphaTest: 0.42, side: THREE.DoubleSide });
  windShader(leaf, true);
  const base = leaf.onBeforeCompile;
  leaf.onBeforeCompile = (sh, r) => {
    base.call(leaf, sh, r);
    // нормали карточек направлены от центра кроны — обратная сторона не должна темнеть
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/normal\s*\*=\s*faceDirection;|normal\s*=\s*normal\s*\*\s*faceDirection;/g, ''))
      // пятнистость «старой» листвы не нужна — рисунок уже в текстуре, оставляем лёгкую
      .replace('diffuseColor.rgb *= 0.72 + 0.42 * nn(vNp * 3.2) * (0.7 + 0.3 * nn(vNp * 9.0)) + 0.08 * smoothstep(0.6, 0.9, vNp.y * 0.0 + nn(vNp * 1.3));', 'diffuseColor.rgb *= 0.9 + 0.2 * nn(vNp * 1.6);');
  };
  leaf.customProgramCacheKey = () => 'oc-tree-leaf';
  return [bark, leaf];
}
