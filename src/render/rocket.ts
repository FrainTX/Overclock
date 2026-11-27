// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Старт ракеты со стартового стола (космическая программа ЦУП): ракета-носитель поднимается с ускорением,
// под ней факел и столб дыма; через ~16 с улетает за облака и убирается.
import * as THREE from 'three';
import { GeoBuilder } from './geo';
import type { SmokeFx } from './smoke';

const WHITE = 0xeef2f6, DARK = 0x23262b, RED = 0xb8402c, STEEL = 0x7d858f, GOLD = 0xc9973a;

/** Двухступенчатая ракета высотой ~11 м (ось y, низ — на столе). */
function rocketGeo() {
  const g = new GeoBuilder();
  // первая ступень и боковые блоки
  g.cyl(0, 0.6, 0, 0.55, 5.2, WHITE, 18, 'y');
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; g.cyl(Math.cos(a) * 0.72, 0.6, Math.sin(a) * 0.72, 0.28, 3.6, WHITE, 12, 'y'); g.cyl(Math.cos(a) * 0.72, 4.2, Math.sin(a) * 0.72, 0.2, 0.5, WHITE, 12, 'y'); }
  for (const y of [1.6, 3.4, 5.4]) g.cyl(0, y, 0, 0.56, 0.12, DARK, 18, 'y');
  // вторая ступень, переходник, головной обтекатель
  g.cyl(0, 5.8, 0, 0.42, 2.4, WHITE, 18, 'y');
  g.cyl(0, 8.2, 0, 0.5, 1.4, WHITE, 18, 'y');
  g.cyl(0, 9.6, 0, 0.38, 0.5, WHITE, 18, 'y'); g.cyl(0, 10.1, 0, 0.26, 0.45, WHITE, 16, 'y'); g.cyl(0, 10.55, 0, 0.13, 0.35, RED, 12, 'y');
  g.box(0, 7.0, 0.43, 0.5, 0.9, 0.02, RED);                              // эмблема
  // стабилизаторы и сопла
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; g.box(Math.cos(a) * 1.05, 0.6, Math.sin(a) * 1.05, 0.06, 1.1, 0.5, DARK, { rotY: -a }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, r = i < 4 ? 0.72 : 0; g.cyl(Math.cos(a) * r, 0.2, Math.sin(a) * r, 0.2, 0.42, STEEL, 10, 'y'); }
  g.cyl(0, 0.55, 0, 0.5, 0.06, GOLD, 18, 'y');
  return g.build();
}

interface Flight { root: THREE.Group; flame: THREE.Mesh; x: number; y0: number; z: number; t: number; puffT: number }

export class RocketFx {
  private geo = rocketGeo();
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  private flameGeo = new THREE.ConeGeometry(0.75, 4.5, 14, 1, true);
  private flameMat = new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private light = new THREE.PointLight(0xffa040, 0, 90, 1.6);
  private list: Flight[] = [];
  constructor(private scene: THREE.Scene, private smoke: SmokeFx) { scene.add(this.light); }
  get active() { return this.list.length > 0; }

  launch(x: number, y: number, z: number) {
    const root = new THREE.Group(), body = new THREE.Mesh(this.geo, this.mat);
    body.castShadow = true; root.add(body);
    const flame = new THREE.Mesh(this.flameGeo, this.flameMat); flame.rotation.x = Math.PI; flame.position.y = -2.0; root.add(flame);
    root.position.set(x, y, z); this.scene.add(root);
    this.list.push({ root, flame, x, y0: y, z, t: 0, puffT: 0 });
  }
  update(dt: number) {
    let lit = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; f.t += dt;
      // 2 с — зажигание на столе, дальше подъём с ускорением 2.6 м/с² и лёгким креном
      const tt = Math.max(0, f.t - 2), h = 1.3 * tt * tt;
      f.root.position.set(f.x + tt * tt * 0.12, f.y0 + h, f.z);
      f.root.rotation.z = -Math.min(0.35, tt * 0.025);
      const fl = 0.85 + Math.sin(f.t * 47) * 0.12 + Math.sin(f.t * 23) * 0.08;
      f.flame.scale.set(fl, (f.t < 2 ? 0.5 + f.t * 0.3 : 1.1 + tt * 0.06) * fl, fl);
      f.puffT -= dt;
      if (f.puffT <= 0) {
        f.puffT = f.t < 4 ? 0.04 : 0.08;
        const p = f.root.position;
        // у стола — клубы во все стороны, в полёте — шлейф
        if (f.t < 5) for (let k = 0; k < 3; k++) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 4; this.smoke.puff('light', f.x + Math.cos(a) * r, f.y0 + 0.4, f.z + Math.sin(a) * r, 2.6, Math.cos(a) * 3, Math.sin(a) * 3); }
        this.smoke.puff('light', p.x, p.y - 2.5, p.z, 1.8);
        if (Math.random() < 0.5) this.smoke.puff('fire', p.x, p.y - 1.8, p.z, 0.9);
      }
      lit = Math.max(lit, f.t < 14 ? 1 : 0);
      if (lit) this.light.position.set(f.root.position.x, f.root.position.y - 3, f.root.position.z);
      if (f.t > 22) { this.scene.remove(f.root); this.list.splice(i, 1); }
    }
    this.light.intensity = lit ? 60 + Math.random() * 25 : 0;
  }
  dispose() {
    for (const f of this.list) this.scene.remove(f.root);
    this.list = []; this.scene.remove(this.light);
    this.geo.dispose(); this.mat.dispose(); this.flameGeo.dispose(); this.flameMat.dispose();
  }
}
