// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Этап 5: погода. Ясно / облачно / дождь / гроза / туман; в пустыне — песчаная буря, в горах — снег.
// Влияет на небо и туман, ветер (ветряки), пожары (дождь тушит), загрязнение (дождь вымывает), молнии бьют в высокие постройки.
import * as THREE from 'three';
import { audio } from '../audio/audio';

export type WType = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'sand' | 'snow';
export const WEATHER_NAMES: Record<WType, string> = { clear: 'ясно', cloudy: 'облачно', rain: 'дождь', storm: 'гроза', fog: 'туман', sand: 'песчаная буря', snow: 'снег' };
interface WParams { overcast: number; fog: number; wind: number; precip: number; tint: number }
const P: Record<WType, WParams> = {
  clear: { overcast: 0, fog: 0, wind: 0.85, precip: 0, tint: 0 },
  cloudy: { overcast: 0.45, fog: 0.1, wind: 1, precip: 0, tint: 0 },
  rain: { overcast: 0.75, fog: 0.3, wind: 1.15, precip: 0.7, tint: 0 },
  storm: { overcast: 1, fog: 0.4, wind: 1.5, precip: 1, tint: 0 },
  fog: { overcast: 0.5, fog: 0.85, wind: 0.6, precip: 0, tint: 0 },
  sand: { overcast: 0.55, fog: 0.7, wind: 1.6, precip: 0.8, tint: 1 },
  snow: { overcast: 0.6, fog: 0.35, wind: 1.1, precip: 0.6, tint: 0 },
};
const N = 2600;

export class Weather {
  type: WType = 'clear';
  /** Плавно меняющиеся текущие параметры. */
  cur: WParams = { ...P.clear };
  private t = 0; private left = 300; private state: number;
  private drops: THREE.LineSegments; private pos: Float32Array; private vel: Float32Array;
  private rainLoop: ReturnType<typeof audio.loopCtl> | null = null;
  private thunderT = 10; flash = 0;
  /** Плотность осадков из настроек графики 0..1. */
  density = 1;
  /** Удар молнии: игра решает, во что попало. */
  onStrike: (x: number, z: number) => void = () => {};

  constructor(private scene: THREE.Scene, seed: number) {
    this.state = seed ^ 0x2545f491;
    this.pos = new Float32Array(N * 6); this.vel = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbcd0e8, transparent: true, opacity: 0.55, depthWrite: false }));
    this.drops.frustumCulled = false; this.drops.visible = false;
    scene.add(this.drops);
  }
  private rnd() {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Следующая погода с учётом биома под игроком: 0 обычный, 1 пустыня, 2 горы. */
  private next(zone: number): WType {
    const r = this.rnd();
    if (zone === 1) return r < 0.55 ? 'clear' : r < 0.75 ? 'cloudy' : 'sand';
    if (zone === 2) return r < 0.35 ? 'clear' : r < 0.55 ? 'cloudy' : r < 0.75 ? 'fog' : 'snow';
    return r < 0.38 ? 'clear' : r < 0.6 ? 'cloudy' : r < 0.78 ? 'rain' : r < 0.88 ? 'storm' : 'fog';
  }
  /** Мультиплеер: погоду задаёт ведущий игрок, своя не меняется. */
  follow = false;
  set(type: WType, dur = 240) { this.type = type; this.left = dur; }

  /** Видимые осадки (настройки игрока): дождь/песок рисуются отсюда, снег — снегопадом атмосферы. */
  vis: { rain: number; sand: number; wind: number } | null = null;
  update(dt: number, cam: THREE.Vector3, zone: number, night: number, paused: boolean) {
    if (!paused) {
      this.t += dt; this.left -= dt;
      if (this.left <= 0 && !this.follow) { this.type = this.next(zone); this.left = 180 + this.rnd() * 360; }
      // пустынная буря вне пустыни превращается в облачность, снег вне гор — в дождь
      if (this.type === 'sand' && zone !== 1) this.type = 'cloudy';
      if (this.type === 'snow' && zone !== 2) this.type = 'rain';
    }
    const tgt = P[this.type], k = Math.min(1, dt * 0.25);
    for (const key of Object.keys(tgt) as (keyof WParams)[]) this.cur[key] += (tgt[key] - this.cur[key]) * k;
    // молнии
    this.flash = Math.max(0, this.flash - dt * 4);
    if (!paused && this.type === 'storm' && this.cur.precip > 0.6) {
      this.thunderT -= dt;
      if (this.thunderT <= 0) {
        this.thunderT = 6 + this.rnd() * 14;
        this.flash = 1;
        const a = this.rnd() * Math.PI * 2, r = 15 + this.rnd() * 60;
        const x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r;
        setTimeout(() => audio.play('thunder', 0.5 + 0.5 * (1 - r / 80), undefined, 0.9 + this.rnd() * 0.2), 300 + r * 12);
        this.onStrike(x, z);
      }
    }
    // осадки: короткие штрихи вокруг камеры (видимые — по настройкам игрока)
    const vis = this.vis;
    const pr = vis ? Math.max(vis.rain, vis.sand) : this.cur.precip;
    const visSnow = vis ? false : this.type === 'snow';
    this.drops.visible = pr > 0.03;
    if (this.drops.visible) {
      const snow = visSnow, sand = vis ? vis.sand > vis.rain : this.type === 'sand';
      const mat = this.drops.material as THREE.LineBasicMaterial;
      mat.color.setHex(sand ? 0xd8b880 : snow ? 0xffffff : 0xbcd0e8);
      mat.opacity = (snow ? 0.9 : sand ? 0.5 : 0.5) * Math.min(1, pr * 1.3) * (1 - night * 0.4);
      const n = Math.floor(N * pr * this.density), fall = snow ? 2.2 : sand ? 1.5 : 22, len = snow ? 0.08 : sand ? 0.5 : 0.7;
      const wx = sand ? 14 : 2 + (vis ? vis.wind : this.cur.wind) * 2, R = 26;
      for (let i = 0; i < N; i++) {
        const o = i * 6;
        if (i >= n) { this.pos[o + 1] = this.pos[o + 4] = -9999; continue; }
        let x = this.pos[o], y = this.pos[o + 1], z = this.pos[o + 2];
        if (y < cam.y - 14 || y < -900 || Math.abs(x - cam.x) > R || Math.abs(z - cam.z) > R) {
          x = cam.x + (this.rnd() - 0.5) * 2 * R; z = cam.z + (this.rnd() - 0.5) * 2 * R; y = cam.y + this.rnd() * 22 - 4;
          this.vel[i] = fall * (0.8 + this.rnd() * 0.4);
        }
        const v = this.vel[i];
        y -= v * dt; x += wx * dt * (sand ? 1 : 0.3) + (snow ? Math.sin(this.t * 1.3 + i) * 0.4 * dt : 0); z += (snow ? Math.cos(this.t + i * 0.7) * 0.3 * dt : 0);
        this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
        this.pos[o + 3] = x - wx * 0.03 * (sand ? 1 : 0.3); this.pos[o + 4] = y + len; this.pos[o + 5] = z;
      }
      (this.drops.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    // звук дождя (и песка)
    const loud = vis ? pr : (this.type === 'rain' || this.type === 'storm' || this.type === 'sand') ? pr : 0;
    const sandy = vis ? vis.sand > vis.rain : this.type === 'sand';
    if (loud > 0.05 && !this.rainLoop) this.rainLoop = audio.loopCtl('rain');
    if (this.rainLoop) { this.rainLoop.set(loud * 0.45, sandy ? 0.7 : 1); if (loud <= 0.02) { this.rainLoop.stop(); this.rainLoop = null; } }
  }
  get name() { return WEATHER_NAMES[this.type]; }
  /** Множитель ветра для ветряков. */
  get wind() { return this.cur.wind; }
  /** Идёт ли дождь (тушит пожары, вымывает загрязнение). */
  get raining() { return (this.type === 'rain' || this.type === 'storm' || this.type === 'snow') && this.cur.precip > 0.3; }
  save() { return { type: this.type, left: Math.round(this.left), state: this.state }; }
  load(d?: { type: WType; left: number; state: number }) { if (!d) return; this.type = d.type; this.left = d.left; this.state = d.state; this.cur = { ...P[d.type] }; }
  dispose() { this.scene.remove(this.drops); this.drops.geometry.dispose(); this.rainLoop?.stop(); }
}
