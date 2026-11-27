// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Превью построек для меню строительства (отдельный маленький рендерер, кэш data-URL).
import * as THREE from 'three';
import type { BDef } from '../data/buildings';
import { beltFrame } from '../data/buildings';

const cache = new Map<string, string>();
let r: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene, cam: THREE.PerspectiveCamera, mat: THREE.MeshLambertMaterial;

export function thumb(def: BDef): string {
  const hit = cache.get(def.id);
  if (hit) return hit;
  if (!r) {
    const cv = document.createElement('canvas');
    r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false, preserveDrawingBuffer: true });
    r.setSize(96, 96, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.3));
    const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 4); scene.add(d);
    cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  }
  const parts: THREE.BufferGeometry[] = [def.kind === 'belt' ? beltFrame('S') : def.model()];
  if (def.spin) { const g = def.spin.geo(); g.translate(...def.spin.at); parts.push(g); }
  const grp = new THREE.Group();
  for (const g of parts) grp.add(new THREE.Mesh(g, mat));
  scene.add(grp);
  const box = new THREE.Box3().setFromObject(grp), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const rad = Math.max(size.x, size.y, size.z) * 0.95 + 0.2;
  cam.position.set(c.x + rad * 1.55, c.y + rad * 1.25, c.z + rad * 1.9);
  cam.lookAt(c);
  r.render(scene, cam);
  const url = r.domElement.toDataURL();
  scene.remove(grp);
  for (const g of parts) g.dispose();
  cache.set(def.id, url);
  return url;
}
