// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Небо, солнце/луна, звёзды, смена дня и ночи, вода.
import * as THREE from 'three';
import { makeDiscTex, makeWaterTex } from './textures';
import { clamp, mulberry32 } from '../core/util';
import { WATER_LEVEL } from '../world/gen';

/** Гладкое небо: градиент, дымка у горизонта, ореол и диск солнца, луна, облака (гуще в пасмурную погоду). */
const SKY_FRAG = /* glsl */`
uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 moonDir; uniform vec3 sunCol;
uniform float night; uniform float overcast; uniform float time; uniform float uSmooth; uniform float uPost;
varying vec3 vP;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += n2(p) * a; p = p * 2.02 + 3.7; a *= 0.5; } return v; }
void main() {
  vec3 d = normalize(vP);
  float h = clamp(d.y, 0.0, 1.0);
  if (uSmooth < 0.5) { float hs = floor(pow(h, 0.55) * 14.0) / 14.0; gl_FragColor = vec4(mix(hor, top, hs), 1.0); return; }
  vec3 col = mix(hor, top, pow(h, 0.5));
  col = mix(col, hor * 1.04, exp(-h * 9.0) * 0.5);                       // светлая дымка у горизонта
  if (d.y < 0.0) col = mix(hor, hor * 0.72, clamp(-d.y * 3.0, 0.0, 1.0));
  float sd = max(dot(d, sunDir), 0.0), day = 1.0 - night;
  col += sunCol * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.45) * day;      // ореол
  col += sunCol * smoothstep(0.99955, 0.99975, sd) * 3.0 * day;            // диск
  float md = max(dot(d, moonDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * (smoothstep(0.99965, 0.99978, md) * 1.2 + pow(md, 60.0) * 0.12) * night;
  // облака: плоскость над головой, плывут; гуще и темнее в пасмурную погоду
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.12) * 0.9 + vec2(time * 0.006, time * 0.002);
    float c = fbm(uv * 1.3);
    float cover = mix(0.56, 0.3, overcast);
    float cl = smoothstep(cover, cover + 0.22, c) * smoothstep(0.0, 0.18, d.y);
    vec3 lit = mix(vec3(1.0), sunCol, 0.35) * (0.82 + 0.3 * pow(sd, 3.0));
    vec3 cc = mix(lit, hor * 0.85, 0.25 + overcast * 0.45) * mix(1.0, 0.16, night) * (0.86 + 0.18 * (c - cover));
    col = mix(col, cc, cl * (0.8 + overcast * 0.2));
  }
  // под кино-тонами (ACES) небо бледнеет: заранее насыщеннее и глубже
  if (uPost > 0.5) { float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, 1.35) * 0.86; }
  col += (h21(gl_FragCoord.xy) - 0.5) / 255.0;                             // без полос градиента
  gl_FragColor = vec4(col, 1.0);
}
`;

/** Вода: волны (рельеф по шуму, бегущий), отражение неба и блики солнца, глубокий сине-зелёный цвет. */
function makeWaterMaterial(U: { uTime: { value: number } }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x1f6488, roughness: 0.14, metalness: 0.0, transparent: true, opacity: 0.88 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform float uTime;
float wh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wh(i), wh(i + vec2(1, 0)), u.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), u.x), u.y); }
float waves(vec2 p) { return wn(p * 0.35 + vec2(uTime * 0.12, uTime * 0.05)) * 0.6 + wn(p * 0.9 - vec2(uTime * 0.1, -uTime * 0.16)) * 0.3 + wn(p * 2.3 + vec2(uTime * 0.3, uTime * 0.21)) * 0.1; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float e = 0.15, h0 = waves(vWP.xz); vec3 g = vec3(waves(vWP.xz + vec2(e, 0.0)) - h0, 0.0, waves(vWP.xz + vec2(0.0, e)) - h0) / e;
  vec3 wn = normalize(vec3(-g.x * 0.35, 1.0, -g.z * 0.35));
  normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= 0.85 + 0.3 * waves(vWP.xz * 0.5);`);
  };
  m.customProgramCacheKey = () => 'oc-water';
  return m;
}

interface Key { t: number; top: number; hor: number; sun: number; sunI: number; amb: number }
// t: 0 = полночь, 0.25 = рассвет, 0.5 = полдень, 0.75 = закат
const KEYS: Key[] = [
  { t: 0.0, top: 0x070b1c, hor: 0x141c38, sun: 0x8fa8ff, sunI: 0.28, amb: 0.34 },
  { t: 0.2, top: 0x0c1230, hor: 0x2a2a52, sun: 0x8fa8ff, sunI: 0.28, amb: 0.36 },
  { t: 0.26, top: 0x3a5a9a, hor: 0xff9a5c, sun: 0xffb070, sunI: 1.3, amb: 0.6 },
  { t: 0.34, top: 0x3f8fe0, hor: 0xbfe0f6, sun: 0xfff0d8, sunI: 2.3, amb: 0.95 },
  { t: 0.5, top: 0x2f86e6, hor: 0xb4dcf8, sun: 0xfffaf0, sunI: 2.7, amb: 1.05 },
  { t: 0.66, top: 0x3f8fe0, hor: 0xbfe0f6, sun: 0xfff0d8, sunI: 2.3, amb: 0.95 },
  { t: 0.74, top: 0x44528f, hor: 0xff8a4c, sun: 0xff9a5c, sunI: 1.3, amb: 0.6 },
  { t: 0.8, top: 0x0c1230, hor: 0x33284f, sun: 0x8fa8ff, sunI: 0.28, amb: 0.36 },
  { t: 1.0, top: 0x070b1c, hor: 0x141c38, sun: 0x8fa8ff, sunI: 0.28, amb: 0.34 },
];

export class Sky {
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xbfdfff, 0x6a5a48, 1);
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private stars: THREE.Points;
  private sunSprite: THREE.Sprite;
  private moonSprite: THREE.Sprite;
  private water: THREE.Mesh;
  private waterTex: THREE.Texture;
  private waterMat: THREE.MeshStandardMaterial;
  private waterU = { uTime: { value: 0 } };
  /** Отражения в воде (та же карта, что у металла построек). */
  setWaterEnv(tex: THREE.Texture, k: number) { if (this.waterMat.envMap !== tex) { this.waterMat.envMap = tex; this.waterMat.needsUpdate = true; } this.waterMat.envMapIntensity = k; }
  readonly fog = new THREE.Fog(0xb4dcf8, 80, 200);
  private cTop = new THREE.Color(); private cHor = new THREE.Color(); private cA = new THREE.Color(); private cB = new THREE.Color();
  /** 0..1 — насколько сейчас темно (для фонарей, существ). */
  night = 0;

  constructor(private scene: THREE.Scene) {
    scene.fog = this.fog;
    this.domeMat = new THREE.ShaderMaterial({
      uniforms: {
        top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, moonDir: { value: new THREE.Vector3(0, -1, 0) },
        sunCol: { value: new THREE.Color() }, night: { value: 0 }, overcast: { value: 0 }, time: { value: 0 }, uSmooth: { value: 1 }, uPost: { value: 0 },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), this.domeMat);
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    scene.add(this.dome);

    const rnd = mulberry32(42), sp: number[] = [];
    for (let i = 0; i < 700; i++) {
      const a = rnd() * Math.PI * 2, y = rnd() * 0.95 + 0.03, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    scene.add(this.stars);

    const mk = (tex: THREE.Texture, size: number) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, transparent: true }));
      s.scale.setScalar(size); s.renderOrder = -8; scene.add(s); return s;
    };
    this.sunSprite = mk(makeDiscTex([255, 236, 150]), 110);
    this.moonSprite = mk(makeDiscTex([226, 232, 246], true), 70);

    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06;
    const sc = this.sun.shadow.camera;
    sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
    scene.add(this.sun, this.sun.target, this.hemi);

    this.waterTex = makeWaterTex();
    this.waterTex.repeat.set(300, 300);
    this.waterMat = makeWaterMaterial(this.waterU);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), this.waterMat);
    this.water.position.y = WATER_LEVEL - 0.08;
    this.water.receiveShadow = true;
    scene.add(this.water);
  }

  setShadows(size: number) {
    this.sun.castShadow = size > 0;
    if (size > 0 && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
  }
  private fogFar = 200;
  /** Небо: 1 — гладкое с облаками и ореолом солнца, 0 — прежнее ступенчатое (простая графика). */
  setSmooth(on: boolean) { this.domeMat.uniforms.uSmooth.value = on ? 1 : 0; }
  /** Включена постобработка с тональной компрессией — небо компенсирует бледность. */
  setPost(on: boolean) { this.domeMat.uniforms.uPost.value = on ? 1 : 0; }
  /** 0..1 — смог в точке игрока: бурый туман ближе. */
  smog = 0;
  /** Погода: облачность 0..1, густота тумана 0..1, песок 0..1, вспышка молнии 0..1. */
  overcast = 0; fogAmt = 0; sand = 0; flash = 0;
  setShadowDist(d: number) {
    const sc = this.sun.shadow.camera;
    if (sc.right === d) return;
    sc.left = -d; sc.right = d; sc.top = d; sc.bottom = -d; sc.far = Math.max(400, d * 4); sc.updateProjectionMatrix();
  }
  setFog(far: number) { this.fogFar = far; this.fog.near = far * 0.45; this.fog.far = far; }

  /** t — время суток 0..1; focus — позиция игрока; time — секунды (анимация воды). */
  update(t: number, focus: THREE.Vector3, cam: THREE.Vector3, time: number) {
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = clamp((t - a.t) / (b.t - a.t), 0, 1);
    this.cTop.copy(this.cA.setHex(a.top)).lerp(this.cB.setHex(b.top), f);
    this.cHor.copy(this.cA.setHex(a.hor)).lerp(this.cB.setHex(b.hor), f);
    if (this.smog > 0.01) { this.cTop.lerp(this.cB.setHex(0x8a8a6a), this.smog * 0.45); this.cHor.lerp(this.cB.setHex(0xa8946a), this.smog * 0.6); }
    if (this.overcast > 0.01) { this.cTop.lerp(this.cB.setHex(0x5a626c), this.overcast * 0.7); this.cHor.lerp(this.cB.setHex(0x8a929c), this.overcast * 0.55); }
    if (this.sand > 0.01) { this.cTop.lerp(this.cB.setHex(0xb08a58), this.sand * 0.6); this.cHor.lerp(this.cB.setHex(0xd0a870), this.sand * 0.75); }
    if (this.flash > 0.01) { this.cTop.lerp(this.cB.setHex(0xe8eeff), this.flash * 0.8); this.cHor.lerp(this.cB.setHex(0xf0f4ff), this.flash * 0.8); }
    this.domeMat.uniforms.top.value.copy(this.cTop);
    this.domeMat.uniforms.hor.value.copy(this.cHor);
    this.domeMat.uniforms.night.value = this.night; this.domeMat.uniforms.overcast.value = Math.max(this.overcast, this.smog * 0.5, this.sand * 0.6);
    this.domeMat.uniforms.time.value = time; this.domeMat.uniforms.sunCol.value.copy(this.sun.color);
    this.fog.color.copy(this.cHor).lerp(this.cA.setHex(0x8a7a52), this.smog * 0.65);
    this.fog.far = this.fogFar * (1 - 0.55 * this.smog) * (1 - 0.72 * this.fogAmt); this.fog.near = this.fog.far * Math.max(0.02, 0.45 - 0.35 * this.smog - 0.4 * this.fogAmt);
    this.sun.color.copy(this.cA.setHex(a.sun)).lerp(this.cB.setHex(b.sun), f);
    this.sun.intensity = (a.sunI + (b.sunI - a.sunI) * f) * (1 - 0.65 * this.overcast) + this.flash * 2.5;
    this.hemi.intensity = (a.amb + (b.amb - a.amb) * f) * (1 - 0.2 * this.overcast) + this.flash * 1.5;
    this.hemi.color.copy(this.cHor).lerp(this.cA.setHex(0xffffff), 0.4);

    const ang = (t - 0.25) * Math.PI * 2; // 0.25 → восход
    const sx = Math.cos(ang), sy = Math.sin(ang);
    const day = sy > -0.08;
    this.night = clamp((0.12 - sy) / 0.3, 0, 1);
    // направление света: солнце днём, луна ночью
    const lx = day ? sx : -sx, ly = Math.max(0.18, day ? sy : -sy);
    this.sun.position.set(focus.x + lx * 160, focus.y + ly * 160, focus.z + 70);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();

    this.dome.position.copy(cam); this.stars.position.copy(cam);
    this.sunSprite.position.set(cam.x + sx * 780, cam.y + sy * 780, cam.z + 330);
    this.moonSprite.position.set(cam.x - sx * 780, cam.y - sy * 780, cam.z + 330);
    // гладкое небо рисует солнце, ореол и облака само; пиксельный диск солнца — только в «простом» режиме
    this.domeMat.uniforms.sunDir.value.set(sx * 780, sy * 780, 330).normalize();
    this.domeMat.uniforms.moonDir.value.set(-sx * 780, -sy * 780, 330).normalize();
    this.sunSprite.visible = this.domeMat.uniforms.uSmooth.value < 0.5;
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * 0.9;
    this.stars.rotation.y = t * 0.6;

    this.water.position.x = Math.round(cam.x / 8) * 8; this.water.position.z = Math.round(cam.z / 8) * 8;
    // пиксельная анимация воды: сдвиг шагами в 1 пиксель
    this.waterU.uTime.value = time;
  }

  dispose() {
    this.scene.remove(this.dome, this.stars, this.sunSprite, this.moonSprite, this.sun, this.sun.target, this.hemi, this.water);
    this.dome.geometry.dispose(); this.domeMat.dispose(); this.stars.geometry.dispose();
    this.water.geometry.dispose(); this.waterTex.dispose(); this.waterMat.dispose();
    (this.stars.material as THREE.Material).dispose();
    for (const s of [this.sunSprite, this.moonSprite]) { s.material.map?.dispose(); s.material.dispose(); }
    // карта теней солнца (на ультре — две большие текстуры): three сам её не освобождает,
    // без этого каждый новый мир оставлял ~100 МБ видеопамяти, и после пары переходов FPS падал до 2
    this.sun.shadow.dispose(); this.sun.shadow.map = null;
    this.scene.fog = null;
  }
}
