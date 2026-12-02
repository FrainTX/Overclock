// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Живой фон главного меню: ночь, заснеженная поляна в ельнике, наряженная ёлка, костёр и компания из четырёх
// инженеров (герой игрока и трое друзей). Настоящая сцена на N1ks Engine: тот же отрисовщик, что у игры,
// и те же настройки графики игрока (разрешение, тени, частицы, постобработка, сглаживание).
import * as THREE from 'three';
import { Loop, PostFX, fitView, pixelRatioFor, sweepScene, warmup } from '@n1ks/engine';
import { settings, curGfx, type Gfx, type MenuSceneOpts } from '../core/settings';
import { sharedBldMat, sharedCharMat, BLD_U } from '../render/bldmat';
import { TERRAIN_U } from '../render/terrainmat';
import { DEFAULT_LOOK, type Look } from '../render/character';
import { U, makeGround, makeSky, makeMountains, makeForest, Snowfall, natureMat, groundHeight } from './nature';
import { Campfire } from './fire';
import { XmasTree, logBench, stump, woodpile, kettle, thermos, lanternGeo } from './props';
import { Crew, type Seat } from './crew';
import { audio } from '../audio/audio';

const FRIENDS: Look[] = [
  { ...DEFAULT_LOOK, suit: 0x8a3a32, accent: 0xe8e2d4, skin: 0xf2c9a0, hair: 0xb84a2a, hat: 'none', face: 'none', hairStyle: 'ponytail', back: 'none', scarf: true, outfit: 'coat', kneepads: false, toolbelt: false },
  { ...DEFAULT_LOOK, suit: 0x3f6a4a, accent: 0xd9a03a, skin: 0xc98e66, hair: 0x2a1a12, hat: 'aviator', face: 'none', beard: 'beard', back: 'none', outfit: 'work', scarf: false },
  { ...DEFAULT_LOOK, suit: 0x6a4a8a, accent: 0x2e86c1, skin: 0xe8b48c, hair: 0xd9b26a, hat: 'cap', face: 'glasses', hairStyle: 'short', back: 'none', scarf: true, outfit: 'labcoat', kneepads: false },
];

/** Камера смотрит на костёр с этой стороны; FWD — от камеры вглубь (по земле), RIGHT — вправо по экрану. */
const CAM = new THREE.Vector3(-2.3, 1.75, 6.6);
const FWD = new THREE.Vector2(-CAM.x, -CAM.z).normalize();
const RIGHT = new THREE.Vector2(-FWD.y, FWD.x);

export class MenuScene {
  private scene: THREE.Scene | null = null;
  private camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 1200);
  private post: PostFX | null = null;
  private loop: Loop | null = null;
  private fire: Campfire | null = null;
  private tree: XmasTree | null = null;
  private crew: Crew | null = null;
  private snow: Snowfall | null = null;
  private moon = new THREE.DirectionalLight(0x9db4ff, 0.6);
  private hemi = new THREE.HemisphereLight(0x34477a, 0x0b0d16, 0.5);
  private lantern = new THREE.PointLight(0xffb060, 1.6, 5, 2);
  private gfxKey = ''; private lookKey = ''; private checkT = 0;
  private t = 0;
  private mouse = new THREE.Vector2(); private par = new THREE.Vector2();
  private running = false;
  private kettle: THREE.Mesh | null = null; private steamT = 0; private spout = new THREE.Vector3();
  private optsKey = '';
  /** Настройки сцены — из настроек игрока (сохраняются между запусками). */
  get opts(): MenuSceneOpts { return settings.menuScene; }
  /** Каждый кадр: сила огня (для подсветки логотипа). */
  onHeat: ((k: number) => void) | null = null;
  /** Отладка: своя камера [позиция, цель] (сценарии снимков). */
  debugCam: [number[], number[]] | null = null;

  constructor(private renderer: THREE.WebGLRenderer) {
    addEventListener('mousemove', (e) => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); });
  }

  // ───────── сборка ─────────
  private build() {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0b1428, 0.02);
    this.scene = scene;
    scene.add(makeSky(), makeMountains(), makeGround());
    scene.add(makeForest(CAM, 120));

    // свет: луна (холодный), небо, костёр (тёплый, с тенями), фонарь, ёлка
    this.moon.position.copy(U.uMoonDir.value).multiplyScalar(30);
    this.moon.target.position.set(0, 0, 0);
    const sc = this.moon.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 5; sc.far = 70;
    this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.03;
    scene.add(this.moon, this.moon.target, this.hemi);

    this.fire = new Campfire(scene);
    this.fire.onPop = (k) => { if (this.opts.sound) audio.campfirePop(k); };
    scene.add(this.fire.group);

    // расстановка — в осях камеры: lat — вправо по экрану, dep — вглубь за костёр
    const at = (lat: number, dep: number, y = 0) => new THREE.Vector3(RIGHT.x * lat + FWD.x * dep, y, RIGHT.y * lat + FWD.y * dep);
    const yawR = -Math.atan2(RIGHT.y, RIGHT.x); // поворот, при котором ось x предмета идёт вправо по экрану

    this.tree = new XmasTree();
    const tp = at(2.75, 3.1);
    this.tree.group.position.set(tp.x, groundHeight(tp.x, tp.z) - 0.05, tp.z);
    this.tree.group.rotation.y = 0.4;
    scene.add(this.tree.group);

    // скамейки, пни, поленница, предметы
    const nat = natureMat(0);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3, ry = 0, s = 1) => {
      const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };
    add(logBench(2.15, 4), nat, at(-0.05, 1.68), yawR);
    add(stump(), nat, at(-1.6, 0.5), 0.4);
    add(stump(), nat, at(1.62, 0.62), 0.5);
    add(stump(), nat, at(-1.35, 2.0), 1.2, 0.78);
    add(woodpile(), nat, at(-2.5, 1.7), yawR + 0.5);
    const q = sharedBldMat(2);
    this.kettle = add(kettle(), q, at(0.6, -0.42, 0.11), -0.6);
    add(thermos(), q, at(1.0, 1.68, 0.41));
    const lp = at(-1.35, 2.0);
    add(lanternGeo(), q, lp.clone().setY(0.36), 0.3);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.4, 0.9) }));
    flame.position.copy(lp).setY(0.46); flame.scale.set(1, 1.6, 1); scene.add(flame);
    this.lantern.position.copy(lp).setY(0.5); scene.add(this.lantern);

    // компания: полукругом за костром, лицом к зрителю
    const seats: Seat[] = [
      { pos: at(-0.55, 1.68, 0.42), role: 'tea', look: settings.look },
      { pos: at(0.45, 1.72, 0.42), role: 'coffee', look: FRIENDS[0] },
      { pos: at(-1.6, 0.5, 0.47), role: 'roast', look: FRIENDS[1] },
      { pos: at(1.62, 0.62, 0.47), role: 'talk', look: FRIENDS[2] },
    ];
    this.crew = new Crew(seats, sharedCharMat(), q, this.fire.smoke);
    scene.add(this.crew.group);
    this.lookKey = JSON.stringify(settings.look);

    this.snow = new Snowfall();
    scene.add(this.snow.points);

    this.post = new PostFX(this.renderer, scene, this.camera);
    this.gfxKey = '';
  }

  // ───────── настройки графики игрока ─────────
  private applyGfx(g: Gfx) {
    const r = this.renderer;
    r.setPixelRatio(pixelRatioFor(g.res));
    const shadowOn = g.shadow > 0;
    const type = g.shadowSoft === 'hard' ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (r.shadowMap.enabled !== shadowOn || r.shadowMap.type !== type) {
      r.shadowMap.enabled = shadowOn; r.shadowMap.type = type;
      this.scene?.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
    }
    this.fire!.setShadow(shadowOn ? Math.min(1024, g.shadow) : 0);
    this.fire!.light.shadow.radius = g.shadowSoft === 'soft' ? 3 : 1;
    // лунные тени — только на высоких настройках (вторая карта теней)
    const moonSh = shadowOn && g.shadow >= 2048;
    this.moon.castShadow = moonSh;
    if (moonSh && this.moon.shadow.mapSize.x !== 2048) { this.moon.shadow.mapSize.set(2048, 2048); this.moon.shadow.map?.dispose(); this.moon.shadow.map = null; }
    this.tree!.light.visible = g.lights >= 6;
    this.lantern.visible = g.lights >= 3;
    this.fire!.particles = g.particles;
    this.post!.setLevel(g.post ?? 0, g.aa);
    if ((g.post ?? 0) === 0) { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; }
    this.post!.setNight(0.3);
    this.resize();
  }

  private applyOpts() {
    const o = this.opts;
    U.uNight.value = o.time === 'night' ? 1 : 0.25;
    U.uAurora.value = o.aurora ? 1 : 0;
    U.uCloud.value = { clear: 0.12, snow: 0.45, heavy: 0.75, blizzard: 0.9 }[o.weather];
    this.fire!.power = o.fire;
    const fog = { clear: 0.016, snow: 0.022, heavy: 0.032, blizzard: 0.05 }[o.weather] * (o.time === 'night' ? 1 : 0.8);
    (this.scene!.fog as THREE.FogExp2).density = fog;
    (this.scene!.fog as THREE.FogExp2).color.set(o.time === 'night' ? 0x0b1428 : 0x2a2a48);
    this.moon.intensity = o.time === 'night' ? 0.6 : 0.9;
    this.hemi.intensity = o.time === 'night' ? 0.5 : 0.9;
  }

  private resize = () => {
    const w = innerWidth, h = innerHeight;
    fitView(this.renderer, this.camera, w, h, this.post);
    // смещение кадра: на широком экране костёр правее центра, слева — место под меню
    const shift = w / h > 1.2 ? Math.min(0.2, (w / h - 1.2) * 0.35 + 0.08) : 0;
    this.camera.setViewOffset(w, h, -w * shift, 0, w, h);
    this.camera.fov = w / h < 1 ? 52 : 36;
    this.camera.updateProjectionMatrix();
    const px = h * this.renderer.getPixelRatio() / Math.tan((this.camera.fov * Math.PI) / 360) * 0.5;
    this.fire?.setPx(px);
    this.snowPx = px;
  };
  private snowPx = 900;

  // ───────── кадр ─────────
  private frame = (dt: number) => {
    if (!this.scene) return;
    this.t += dt;
    const t = this.t, o = this.opts;
    U.uTime.value = t;
    // ветер: порывы раз в несколько секунд
    const gust = Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.53 + 1)) * 1.2;
    const wk = o.wind * ({ clear: 0.7, snow: 1, heavy: 1.3, blizzard: 2.6 }[o.weather]);
    U.uWind.value.set(0.9 * wk, 0.25 * wk); U.uGust.value = gust * wk;
    audio.campfireWind(wk, gust);
    this.fire!.update(dt, t);
    this.tree!.update(dt, t);
    this.crew!.update(dt, t);
    this.lantern.intensity = 1.5 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05;
    // чайник у огня закипел: пар из носика
    this.steamT -= dt;
    if (this.kettle && this.steamT <= 0) { this.steamT = 0.35 + Math.random() * 0.4; this.kettle.localToWorld(this.spout.set(0.21, 0.18, 0)); this.fire!.smoke.puff('steam', this.spout.x, this.spout.y, this.spout.z, 0.3); }
    // снег: плотность из погоды и настройки «Осадки»
    const g = curGfx();
    const dens = { clear: 0, snow: 0.35, heavy: 0.75, blizzard: 1 }[o.weather];
    this.snow!.set(9000 * dens * g.precip, this.camera.position.clone().add(new THREE.Vector3(2, 0, -6)), this.snowPx, o.weather === 'blizzard' ? 1.6 : 1);
    // камера: медленный «дыхательный» дрейф и параллакс от мыши
    this.par.lerp(this.mouse, Math.min(1, dt * 1.5));
    const m = o.motion ? 1 : 0;
    const sway = Math.sin(t * 0.07) * 0.3 * m - this.par.x * 0.4 * m;
    this.camera.position.set(CAM.x + RIGHT.x * sway, CAM.y + Math.sin(t * 0.11) * 0.06 * m + this.par.y * 0.12 * m, CAM.z + RIGHT.y * sway + Math.cos(t * 0.05) * 0.15 * m);
    this.camera.lookAt(FWD.x * 0.75 + Math.sin(t * 0.09) * 0.05 * m, 0.85, FWD.y * 0.75);
    if (this.debugCam) { this.camera.position.fromArray(this.debugCam[0]); this.camera.lookAt(new THREE.Vector3().fromArray(this.debugCam[1])); }
    // раз в полсекунды: не поменялись ли графика или внешность героя
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 0.5;
      const gk = JSON.stringify(g);
      if (gk !== this.gfxKey) { this.gfxKey = gk; this.applyGfx(g); }
      const ok = JSON.stringify(this.opts);
      if (ok !== this.optsKey) { this.optsKey = ok; this.optsChanged(); }
      const lk = JSON.stringify(settings.look);
      if (lk !== this.lookKey) { this.lookKey = lk; this.crew!.setLook(0, settings.look); }
    }
    this.onHeat?.(U.uFireK.value);
    this.post!.render();
  };

  // ───────── жизненный цикл ─────────
  start() {
    if (this.running) return;
    if (!this.scene) { this.build(); }
    this.running = true;
    // общие юниформы материалов могли остаться от мира (снег, мокрота) — в меню их нет
    BLD_U.uCover.value = BLD_U.uWet.value = TERRAIN_U.uCover.value = TERRAIN_U.uWet.value = 0;
    this.applyOpts(); this.optsKey = JSON.stringify(this.opts);
    this.gfxKey = JSON.stringify(curGfx()); this.applyGfx(curGfx());
    addEventListener('resize', this.resize);
    this.renderer.domElement.classList.add('on');
    if (!this.warmed) { this.warmed = true; warmup(this.renderer, this.scene!, this.camera); }
    this.loop = new Loop({ fpsCap: () => settings.fpsCap });
    this.loop.onFrame((dt) => this.frame(dt));
    this.loop.start();
    audio.campfire(this.opts.sound);
  }
  private warmed = false;
  /** Остановить; free — освободить видеопамять (перед входом в мир). */
  stop(free = false) {
    if (this.running) {
      this.running = false;
      this.loop?.dispose(); this.loop = null;
      removeEventListener('resize', this.resize);
      audio.campfire(false);
    }
    if (free && this.scene) this.free();
    // отрисовщик общий с игрой: вернуть его состояние по умолчанию
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.toneMappingExposure = 1;
  }
  /** Настройки сцены поменялись (экран настроек): применить. */
  private optsChanged() {
    this.applyOpts();
    audio.campfire(this.running && this.opts.sound);
    if (this.running) audio.theme(this.opts.music, 1.2);
  }
  private free() {
    this.crew?.dispose(); this.fire?.dispose(); this.tree?.dispose(); this.snow?.dispose(); this.post?.dispose();
    this.scene!.remove(this.moon, this.hemi, this.lantern, this.moon.target);
    sweepScene(this.scene!);
    this.moon.shadow.map?.dispose(); this.moon.shadow.map = null;
    this.scene = null; this.kettle = null; this.crew = this.fire = this.tree = this.snow = null; this.post = null; this.warmed = false;
    this.camera.clearViewOffset();
  }
}
