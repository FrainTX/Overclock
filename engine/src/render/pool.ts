// N1ks Engine · пул экземпляров: тысячи одинаковых объектов (лент, машин, предметов) — один вызов отрисовки.
import * as THREE from 'three';

/** Место объекта в пуле. index меняется, когда соседа удаляют (на его место переезжает последний). */
export interface InstanceHandle { pool: InstancePool; index: number }

const _m2 = new THREE.Matrix4();

/** Пул экземпляров одной геометрии (InstancedMesh). Растёт сам (×2), удаление — перестановкой последнего.
 * Каждый экземпляр несёт число-состояние (атрибут iState) — шейдер может по нему оживлять объект. */
export class InstancePool {
  mesh: THREE.InstancedMesh;
  owners: InstanceHandle[] = [];
  /** Состояние инстанса для шейдера построек (1 — работает: вибрация, свечение). */
  private st: Float32Array;
  constructor(private scene: THREE.Scene, private geo: THREE.BufferGeometry, private mat: THREE.Material, private shadow = true, cap = 16) {
    this.st = new Float32Array(cap);
    this.mesh = this.make(cap);
  }
  private make(cap: number) {
    if (this.st.length < cap) { const n = new Float32Array(cap); n.set(this.st); this.st = n; }
    this.geo.setAttribute('iState', new THREE.InstancedBufferAttribute(this.st, 1));
    const m = new THREE.InstancedMesh(this.geo, this.mat, cap);
    m.count = 0; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }
  add(mat: THREE.Matrix4): InstanceHandle {
    if (this.owners.length >= this.mesh.instanceMatrix.count) {
      const old = this.mesh, n = this.make(old.instanceMatrix.count * 2);
      (n.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      this.scene.remove(old); old.dispose();
      this.mesh = n;
    }
    const h: InstanceHandle = { pool: this, index: this.owners.length };
    this.owners.push(h);
    this.mesh.setMatrixAt(h.index, mat);
    this.mesh.count = this.owners.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.setState(h, 0);
    return h;
  }
  set(h: InstanceHandle, mat: THREE.Matrix4) { this.mesh.setMatrixAt(h.index, mat); this.mesh.instanceMatrix.needsUpdate = true; }
  setState(h: InstanceHandle, v: number) {
    if (this.st[h.index] === v) return;
    this.st[h.index] = v; (this.geo.getAttribute('iState') as THREE.InstancedBufferAttribute).needsUpdate = true;
  }
  remove(h: InstanceHandle) {
    const last = this.owners.length - 1;
    if (h.index !== last) {
      this.mesh.getMatrixAt(last, _m2);
      this.mesh.setMatrixAt(h.index, _m2);
      this.st[h.index] = this.st[last]; (this.geo.getAttribute('iState') as THREE.InstancedBufferAttribute).needsUpdate = true;
      this.owners[h.index] = this.owners[last];
      this.owners[h.index].index = h.index;
    }
    this.owners.pop();
    this.mesh.count = this.owners.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  setShadow(on: boolean) { this.shadow = on; this.mesh.castShadow = on; }
  /** Сменить материал (качество графики). */
  setMat(m: THREE.Material) { this.mat = m; this.mesh.material = m; }
  get material() { return this.mat; }
  dispose() { this.scene.remove(this.mesh); this.mesh.dispose(); this.geo.dispose(); }
}

