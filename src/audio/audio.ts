// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Звук: Web Audio. CC0-сэмплы из открытых источников + синтез как запасной вариант.
import { CampfireAmbience, WindAmbience } from './ambience';
import { settings } from '../core/settings';
import { SoundEngine } from '@n1ks/engine';

// CC0-сэмплы (public/sfx, источники — LICENSE.txt): имя → файлы. Для рубки и добычи — ровно один звук.
const SAMPLES: Record<string, string[]> = {
  chop: ['chop.wav'], mine: ['mine.wav'], treefall: ['treefall.wav'],
  pickup: ['pickup1.ogg', 'pickup2.ogg'], coin: ['coin1.ogg', 'coin2.ogg'], place: ['place1.ogg', 'place2.ogg'],
  placemetal: ['placemetal1.ogg', 'placemetal2.ogg'], remove: ['remove1.ogg', 'remove2.ogg'], click: ['click1.ogg', 'click2.ogg'],
  research: ['research1.ogg'], quest: ['quest1.ogg'], splash: ['splash1.ogg', 'splash2.ogg'],
  machine: ['machine1.ogg', 'machine2.ogg', 'machine3.ogg'], explosion: ['explosion1.ogg'],
  // интро
  i_clank: ['intro_clank.wav'], i_engine: ['intro_engine.wav'], i_wind: ['intro_wind.wav'], i_spark: ['intro_spark.wav'], i_sparkhit: ['intro_sparkhit.wav'],
  i_swish: ['intro_swish1.wav', 'intro_swish2.wav'], i_ratchet: ['intro_ratchet.wav'], i_clunk: ['intro_clunk.wav'], i_type: ['intro_type.wav'],
  // интерфейс
  ui_hover: ['ui_hover.ogg'], ui_click: ['ui_click.ogg'], ui_back: ['ui_back.ogg'], ui_open: ['ui_open.ogg'], ui_close: ['ui_close.ogg'],
  ui_confirm: ['ui_confirm.ogg'], ui_error: ['ui_error.ogg'], ui_toggle: ['ui_toggle.ogg'],
  // этап 5
  rain: ['rain_loop.wav'], thunder: ['thunder.wav'], eng_steam: ['engine_steam.ogg'], eng_motor: ['engine_motor.ogg'], rolling: ['rolling.ogg'], drone: ['drone.ogg'], pneumo: ['pneumo.ogg'],
  // этап 4
  shot: ['shot1.ogg', 'shot2.ogg'], hurt: ['hurt1.ogg', 'hurt2.ogg'], hit: ['hit3.ogg', 'hurt1.ogg'], zap: ['zap1.ogg', 'zap2.ogg'], fire: ['fire1.ogg', 'fire2.ogg'],
  repair: ['repair1.ogg', 'repair2.ogg'], break: ['break1.ogg'], wrench: ['wrench1.ogg'],
  c_hurt: ['creaturehurt01.ogg', 'creaturehurt02.ogg'], c_die: ['creaturedie01.ogg'], c_roar: ['creatureroar01.ogg', 'creatureroar02.ogg', 'creatureroar03.ogg'],
  c_misc: ['creaturemisc01.ogg', 'creaturemisc03.ogg', 'creaturemisc05.ogg', 'creaturemisc07.ogg'], c_monster: ['creaturemonster01.ogg', 'creaturemonster02.ogg', 'creaturemonster03.ogg'],
  c_slime: ['creatureslime01.ogg', 'creatureslime02.ogg', 'creatureslime03.ogg'],
  // персонаж (шаги по поверхностям, одежда, прыжки, вода, еда, ранец)
  step_grass: ['step_grass1.wav', 'step_grass2.wav', 'step_grass3.wav', 'step_grass4.wav', 'step_grass5.wav'],
  step_sand: ['step_sand1.wav', 'step_sand2.wav', 'step_sand3.wav', 'step_sand4.wav'],
  step_stone: ['step_stone1.wav', 'step_stone2.wav', 'step_stone3.wav', 'step_stone4.wav'],
  step_metal: ['step_metal1.wav', 'step_metal2.wav', 'step_metal3.wav'], step_wood: ['step_wood1.wav', 'step_wood2.wav', 'step_wood3.wav'],
  cloth: ['cloth1.wav', 'cloth2.wav', 'cloth3.wav', 'cloth4.wav'], gear: ['gear1.wav', 'gear2.wav'], equip: ['equip1.wav', 'equip2.wav', 'equip3.wav'],
  land: ['land1.wav', 'land2.wav'], land_hard: ['land_hard.wav'], eat: ['eat1.wav', 'eat2.wav', 'eat3.wav', 'eat4.wav'],
  splash_in: ['splash_in.wav'], swim: ['swim1.wav', 'swim2.wav'], jet: ['jet_loop.wav'], whoosh: ['whoosh.wav'], grunt: ['grunt1.wav', 'grunt2.wav', 'grunt3.wav'],
  swing: ['intro_swish1.wav', 'intro_swish2.wav'],
  // интро: кинематографичные слои (Freesound, CC0)
  i_cimpact: ['cine_impact.mp3'], i_chit: ['cine_hit.mp3'], i_cwhoosh: ['cine_whoosh.mp3'], i_criser: ['cine_riser.mp3'], i_cbright: ['cine_bright.mp3'], i_cstab: ['cine_stab.mp3'],
  // машины
  car_door: ['car_door1.wav', 'car_door2.wav'], car_start: ['car_start.wav'], horn_jeep: ['horn_jeep.wav'], horn_truck: ['horn_truck.wav'], eng_jeep: ['eng_jeep.wav'], eng_truck: ['eng_truck.wav'],
  i_bong: ['intro_bong.wav'], i_steam: ['intro_steam.wav'], i_boom: ['intro_boom.wav'], i_whistle: ['intro_whistle.wav'], i_slam: ['intro_slam.wav'],
};
/** Звуки без случайного разброса высоты (один «правильный» звук). */
const STEADY = new Set(['chop', 'mine', 'treefall']);
/** Шина звука по имени: интерфейс, интро, персонажи, окружение; остальное — эффекты. */
const busOf = (n: string) => n.startsWith('ui_') || n === 'click' ? 'ui' : n.startsWith('i_') ? 'intro'
  : /^(step_|land|splash|swim|grunt|hurt|eat|cloth|jump|swing)/.test(n) ? 'chars' : /^(rain|thunder|wind)/.test(n) ? 'amb' : 'sfx';

class AudioSys extends SoundEngine {
  // N1ks Engine (SoundEngine): AudioContext, шины, банк сэмплов, звук в мире, циклы. Здесь — звуки OVERCLOCK.
  constructor() {
    super({ base: import.meta.env.BASE_URL + 'sfx/', samples: SAMPLES, steady: (n) => STEADY.has(n) || n.startsWith('i_') || n.startsWith('ui_') });
  }

  /** Вызывать из обработчика жеста пользователя. */
  override unlock() {
    const first = !this.started;
    super.unlock();
    if (first && this.ctx) this.music.start(this.ctx, this.master);
    this.applyVolume();
  }
  readonly music = new Music();
  applyVolume() {
    if (!this.ctx) return;
    this.setBusVolumes(settings.volume, settings.sfx);
    this.setBus('ui', settings.volUi); this.setBus('amb', settings.volAmb); this.setBus('chars', settings.volChars);
    this.setBus('intro', settings.volIntro); this.setBus('scene', settings.volScene * settings.volAmb);
    this.music.setVolume(settings.music);
    for (const [f, st] of this.streams) if (st.on) st.g.gain.value = this.streamVol(f) * st.vol;
  }
  /** Громкость дорожки: музыка интро — по настройке «Интро», остальные — «Музыка». */
  private streamVol(file: string) { return file.startsWith('intro') ? settings.volIntro : settings.music; }
  override play(name: string, vol = 1, pos?: { x: number; z: number }, rate = 1, out = busOf(name)) { return super.play(name, vol, pos, rate, out); }
  override loopCtl(name: string, out = busOf(name)) { return super.loopCtl(name, out); }

  // ── сцена меню: костёр и ветер ──
  private fire: CampfireAmbience | null = null;
  /** Звук костра в меню: включить/выключить с затуханием. */
  campfire(on: boolean) {
    if (!this.ctx) return;
    if (on && !this.fire) { this.fire = new CampfireAmbience(this.ctx, this.bus('scene'), this.noiseBuf); this.applyVolume(); }
    if (!this.fire) return;
    this.fire.fade(on, on ? 2.5 : 1.2);
    if (!on) { const f = this.fire; this.fire = null; setTimeout(() => f.dispose(), 1400); }
  }
  campfirePop(k: number) { this.fire?.pop(k); }
  /** Ветер в игре (шина «Окружение»). */
  wind(): WindAmbience | null { return this.ctx ? new WindAmbience(this.ctx, this.bus('amb'), this.noiseBuf) : null; }
  campfireWind(k: number, gust: number) { this.fire?.setWind(k, gust); }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0, out = 'sfx') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus(out)); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', delay = 0, sweep = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  click() { if (!this.play('ui_click', 0.5, undefined, 1) && !this.play('click', 0.35)) this.tone(660, 0.05, 'square', 0.06, 0, 0, 'ui'); }
  private hoverT = 0;
  hover() { const n = performance.now(); if (n - this.hoverT < 45) return; this.hoverT = n; if (!this.play('ui_hover', 0.22, undefined, 1)) this.tone(440, 0.03, 'square', 0.025, 0, 0, 'ui'); }
  back() { if (!this.play('ui_back', 0.5, undefined, 1)) this.click(); }
  open() { if (!this.play('ui_open', 0.3, undefined, 1)) this.click(); }
  close() { if (!this.play('ui_close', 0.3, undefined, 1)) this.click(); }
  confirm() { if (!this.play('ui_confirm', 0.5, undefined, 1)) this.click(); }
  toggle() { if (!this.play('ui_toggle', 0.4, undefined, 1)) this.click(); }

  // ── музыкальная тема меню (CC0-трек, потоковое воспроизведение) ──
  private themeEl: HTMLAudioElement | null = null;
  private themeGain: GainNode | null = null;
  private themeOn = false;
  /** Включить/выключить тему меню с плавным переходом; в игре звучит генеративная музыка. */
  /** Музыкальная дорожка из файла (music/…): плавное включение и выключение, громкость — от настройки «Музыка». */
  private streams = new Map<string, { el: HTMLAudioElement; g: GainNode; on: boolean; vol: number }>();
  track(file: string, on: boolean, fade = 1.6, vol = 0.7, loop = true) {
    if (!this.ctx) return;
    let s = this.streams.get(file);
    if (on && !s) {
      const el = new Audio(import.meta.env.BASE_URL + 'music/' + file); el.loop = loop; el.preload = 'auto';
      const g = this.ctx.createGain(); g.gain.value = 0;
      try { this.ctx.createMediaElementSource(el).connect(g).connect(this.master); } catch { return; }
      s = { el, g, on: false, vol }; this.streams.set(file, s);
    }
    if (!s) return;
    s.on = on; s.vol = vol;
    const t = this.ctx.currentTime, gg = s.g.gain;
    gg.cancelScheduledValues(t); gg.setValueAtTime(gg.value, t); gg.linearRampToValueAtTime(on ? this.streamVol(file) * vol : 0, t + fade);
    if (on) { if (s.el.paused) void s.el.play().catch(() => {}); }
    else { const el = s.el, st = s; setTimeout(() => { if (!st.on) el.pause(); }, fade * 1000 + 100); }
  }
  /** Тема главного меню (зимняя, «Snow Theme», CC0). */
  theme(on: boolean, fade = 1.6) {
    if (!this.ctx) return;
    this.themeOn = on;
    this.track('menu_snow.ogg', on, fade, 0.75);
    this.music.duck(on, fade);
  }
  /** Шаг: surface — 'grass' | 'sand' | 'stone' | 'wood' | 'metal' | 'water'; power 0..1 (бег громче). */
  step(surface: string | boolean = 'grass', power = 0.5) {
    const sf = surface === true ? 'water' : surface === false ? 'grass' : surface;
    if (sf === 'water') { if (!this.play('splash', 0.1 + power * 0.08, undefined, 1.3)) this.noise(0.14, 0.1, 900, 0.8); return; }
    const vol = sf === 'metal' ? 0.5 : sf === 'stone' ? 0.3 : sf === 'sand' ? 0.34 : 0.3;
    if (!this.play('step_' + sf, vol * (0.55 + power * 0.6), undefined, 0.94 + power * 0.12)) this.noise(0.07, 0.07, 300 + Math.random() * 200, 0.7, 'lowpass');
    if (Math.random() < 0.18 + power * 0.25) this.play('gear', 0.05 + power * 0.07);          // позвякивание снаряжения
  }
  /** Приземление: power 0..1.4. */
  land(surface: string, power: number) {
    if (surface === 'water') { this.play('splash_in', 0.3 + power * 0.3); return; }
    this.play(power > 0.95 ? 'land_hard' : 'land', 0.25 + power * 0.4);
    this.play('step_' + surface, 0.35 + power * 0.3, undefined, 0.8);
    this.play('gear', 0.12 + power * 0.12);
    if (power > 1.1) this.play('grunt', 0.3);
  }
  splashIn(power = 1) { if (!this.play('splash_in', 0.35 + power * 0.3)) this.play('splash', 0.5); }
  swimStroke() { if (!this.play('swim', 0.22)) this.play('splash', 0.12, undefined, 1.3); }
  /** Взмах: инструмент или рука. */
  swing(heavy = true) { this.play('swing', heavy ? 0.3 : 0.16, undefined, heavy ? 1 : 1.35); }
  equip() { this.play('equip', 0.5); }
  cloth(vol = 0.25) { this.play('cloth', vol); }
  grunt(vol = 0.35) { this.play('grunt', vol); }
  chop() { if (!this.play('chop', 0.8)) { this.noise(0.09, 0.3, 1100, 1.2); this.tone(150, 0.09, 'triangle', 0.22, -70); } }
  mine() { if (!this.play('mine', 0.8)) { this.noise(0.06, 0.3, 3200, 2.5); this.tone(820 + Math.random() * 160, 0.07, 'square', 0.06, -300); } }
  rustle() { this.noise(0.14, 0.16, 2400, 0.7); }
  breakNode(stone = false) { if (!(stone ? this.play('mine', 1, undefined, 0.75) : this.play('treefall', 0.75))) { this.noise(0.3, 0.3, 500, 0.6, 'lowpass'); this.tone(90, 0.25, 'sine', 0.3, -40); } }
  pickup() { if (!this.play('pickup', 0.45)) { this.tone(620, 0.07, 'square', 0.06); this.tone(930, 0.1, 'square', 0.06, 0, 0.06); } }
  /** гул стартующей ракеты (тише издалека) */
  rocket(dist = 0) { const k = Math.max(0.08, 1 - dist / 500); this.noise(6, 0.45 * k, 140, 0.6, 'lowpass'); this.noise(3.5, 0.25 * k, 420, 0.8, 'bandpass', 0.2); this.tone(48, 5, 'sawtooth', 0.06 * k); }
  /** зуммер табло сигнализации пульта: два тона */
  buzzer() { this.tone(880, 0.16, 'square', 0.05); this.tone(660, 0.16, 'square', 0.05, 0, 0.18); }
  deny() { if (!this.play('ui_error', 0.45, undefined, 1)) this.tone(160, 0.14, 'sawtooth', 0.08, -50, 0, 'ui'); }
  eat() { if (!this.play('eat', 0.6)) { this.noise(0.08, 0.2, 1500, 1.5); this.noise(0.08, 0.2, 1200, 1.5, 'bandpass', 0.14); } }
  place(metal = false) { if (!this.play(metal ? 'placemetal' : 'place', 0.55)) { this.noise(0.12, 0.3, 700, 0.8, 'lowpass'); this.tone(220, 0.12, 'square', 0.08, -60); } }
  remove() { if (!this.play('remove', 0.6)) this.breakNode(); }
  research() { if (!this.play('research', 0.6)) this.chord(); }
  quest() { if (!this.play('quest', 0.55)) this.chord(); }
  machine(pos: { x: number; z: number }) { this.play('machine', 0.35, pos); }
  coin() { if (!this.play('coin', 0.5)) { this.tone(988, 0.08, 'square', 0.05); this.tone(1319, 0.22, 'square', 0.05, 0, 0.08); } }
  jump() { if (!this.play('cloth', 0.3, undefined, 1.15)) this.noise(0.1, 0.06, 500, 0.6, 'lowpass'); this.play('whoosh', 0.07, undefined, 1.6); }

  chord(delay = 0) { for (const [f, d] of [[110, 0], [164.8, 0.04], [220, 0.08], [329.6, 0.12], [440, 0.16]]) this.tone(f, 2.6, 'sawtooth', 0.035, 0, delay + d); this.tone(55, 2.8, 'sine', 0.3, 0, delay); }
}

/** Генеративная фоновая музыка: мягкие аккорды + редкие ноты «музыкальной шкатулки». */
class Music {
  private gain: GainNode | null = null;
  private timer = 0;
  private step = 0;
  start(ctx: AudioContext, out: AudioNode) {
    if (this.gain) return;
    this.gain = ctx.createGain(); this.gain.gain.value = settings.music * 0.5;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.gain.connect(lp).connect(out);
    // прогрессия в ре-миноре: Dm – Bb – F – C / Am
    const prog = [[62, 65, 69], [58, 62, 65], [53, 57, 60], [55, 60, 64], [57, 60, 64], [58, 62, 65], [53, 57, 62], [57, 61, 64]];
    const scale = [62, 64, 65, 67, 69, 72, 74, 77];
    const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
    const tick = () => {
      if (!this.gain) return;
      const t = ctx.currentTime + 0.05, ch = prog[this.step % prog.length];
      for (const m of ch) for (const det of [-4, 4]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = hz(m - 12); o.detune.value = det;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 6.2);
        o.connect(g).connect(this.gain); o.start(t); o.stop(t + 6.3);
      }
      const b = ctx.createOscillator(), bg = ctx.createGain();
      b.type = 'sine'; b.frequency.value = hz(ch[0] - 24);
      bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(0.09, t + 0.4); bg.gain.exponentialRampToValueAtTime(0.001, t + 5.5);
      b.connect(bg).connect(this.gain); b.start(t); b.stop(t + 5.6);
      for (let i = 0; i < 4; i++) {
        if (Math.random() < 0.45) continue;
        const n = ctx.createOscillator(), ng = ctx.createGain(), tt = t + i * 1.4 + Math.random() * 0.2;
        n.type = 'sine'; n.frequency.value = hz(scale[Math.floor(Math.random() * scale.length)] + 12);
        ng.gain.setValueAtTime(0.05, tt); ng.gain.exponentialRampToValueAtTime(0.0005, tt + 1.8);
        n.connect(ng).connect(this.gain); n.start(tt); n.stop(tt + 1.9);
      }
      this.step++;
      this.timer = window.setTimeout(tick, 5600);
    };
    tick();
  }
  private ducked = false;
  setVolume(v: number) { if (this.gain) this.gain.gain.value = this.ducked ? 0 : v * 0.5; }
  /** Приглушить генеративную музыку, пока играет тема меню. */
  duck(on: boolean, fade = 1.5) {
    this.ducked = on;
    if (!this.gain) return;
    const c = this.gain.context, t = c.currentTime, g = this.gain.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 0 : settings.music * 0.5, t + fade);
  }
}
export const audio = new AudioSys();
