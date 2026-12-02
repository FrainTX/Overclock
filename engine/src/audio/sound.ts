// N1ks Engine · звук. AudioContext (запускается жестом игрока — так требуют браузеры), шины громкости
// (общая → эффекты; музыка подключается к общей мимо эффектов), банк сэмплов по манифесту, звук в мире
// (затухание с расстоянием и панорама относительно слушателя), зацикленные звуки с плавным входом и выходом.
// Игра наследует SoundEngine и добавляет своё: синтез, музыку, звуки шагов.

export interface SoundOptions {
  /** Папка со звуками (URL). */
  base: string;
  /** Манифест: имя звука → файлы-варианты (при проигрывании выбирается случайный). */
  samples: Record<string, string[]>;
  /** Звуки без случайного разброса высоты. По умолчанию разброс ±8% у всех. */
  steady?: (name: string) => boolean;
  /** Дальше этого расстояния звук в мире не играет, м. По умолчанию 40. */
  maxDist?: number;
  /** Затухание: громкость × 1 / (1 + d² × rolloff). По умолчанию 0.012. */
  rolloff?: number;
}

export interface LoopCtl { set: (vol: number, rate?: number) => void; stop: () => void }

export class SoundEngine {
  protected ctx: AudioContext | null = null;
  protected master!: GainNode;
  /** Шина звуковых эффектов (музыка идёт мимо неё). */
  protected sfx!: GainNode;
  /** Секунда белого шума — для синтеза (ветер, шипение, удары). */
  protected noiseBuf!: AudioBuffer;
  protected bufs = new Map<string, AudioBuffer[]>();
  /** Именованные шины громкости (интерфейс, окружение, голоса…) — все идут в общую. */
  protected buses = new Map<string, GainNode>();
  protected listener = { x: 0, z: 0, yaw: 0 };
  private loading: Promise<unknown> = Promise.resolve();

  constructor(protected sound: SoundOptions) {}

  /** Запущен ли звук (был жест игрока). */
  get started() { return !!this.ctx; }
  /** Загружен ли сэмпл. */
  has(name: string) { return !!this.bufs.get(name)?.length; }

  /** Вызывать из обработчика жеста игрока (клик, клавиша). Повторный вызов только возобновляет звук. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, len);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.loadSamples();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Громкость шин: общая и эффекты (0..1+). */
  setBusVolumes(master: number, sfx: number) {
    if (!this.ctx) return;
    this.master.gain.value = master; this.sfx.gain.value = sfx;
  }

  /** Шина по имени ('sfx' — шина эффектов; остальные создаются при первом обращении и идут в общую). */
  bus(name = 'sfx'): GainNode {
    if (name === 'sfx' || !this.ctx) return this.sfx;
    let b = this.buses.get(name);
    if (!b) { b = this.ctx.createGain(); b.connect(this.master); this.buses.set(name, b); }
    return b;
  }
  /** Громкость именованной шины (плавно, без щелчков). */
  setBus(name: string, v: number) {
    if (!this.ctx) return;
    const g = this.bus(name).gain;
    g.setTargetAtTime(Math.max(0, v), this.ctx.currentTime, 0.03);
  }

  /** Дождаться загрузки сэмплов (не дольше ms). */
  ready(ms = 2500) { return Promise.race([this.loading, new Promise((r) => setTimeout(r, ms))]); }

  /** Положение и направление слушателя (камеры). */
  setListener(x: number, z: number, yaw: number) { this.listener = { x, z, yaw }; }

  /** Громкость и панорама точки мира для слушателя; null — слишком далеко. */
  spatial(pos: { x: number; z: number }): { gain: number; pan: number } | null {
    const dx = pos.x - this.listener.x, dz = pos.z - this.listener.z, d = Math.hypot(dx, dz);
    if (d > (this.sound.maxDist ?? 40)) return null;
    const gain = 1 / (1 + d * d * (this.sound.rolloff ?? 0.012));
    const ang = Math.atan2(dx, dz) - this.listener.yaw - Math.PI;
    const pan = Math.max(-1, Math.min(1, -Math.sin(ang) * Math.min(1, d / 4)));
    return { gain, pan };
  }

  /** Сыграть сэмпл. pos — точка мира (затухание и панорама). false — сэмпл не загружен. */
  play(name: string, vol = 1, pos?: { x: number; z: number }, rate = 1, out = 'sfx'): boolean {
    const arr = this.bufs.get(name);
    if (!this.ctx || !arr?.length) return false;
    let g = vol, pan = 0;
    if (pos) { const s = this.spatial(pos); if (!s) return true; g *= s.gain; pan = s.pan; }
    const src = this.ctx.createBufferSource(), gn = this.ctx.createGain(), pn = this.ctx.createStereoPanner();
    src.buffer = arr[Math.floor(Math.random() * arr.length)];
    src.playbackRate.value = this.sound.steady?.(name) ? rate : rate * (0.92 + Math.random() * 0.16);
    gn.gain.value = g; pn.pan.value = pan;
    src.connect(gn).connect(pn).connect(this.bus(out)); src.start();
    return true;
  }

  /** Зациклить сэмпл; возвращает остановку с затуханием. */
  loop(name: string, vol = 1, fadeIn = 0.3, out = 'sfx'): (fade?: number) => void {
    const arr = this.bufs.get(name);
    if (!this.ctx || !arr?.length) return () => {};
    const ctx = this.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = arr[0]; src.loop = true;
    g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(vol, ctx.currentTime + fadeIn);
    src.connect(g).connect(this.bus(out)); src.start();
    return (fade = 0.4) => { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); src.stop(t + fade + 0.05); };
  }

  /** Управляемый цикл: громкость и скорость меняются на ходу (двигатели, дождь). */
  loopCtl(name: string, out = 'sfx'): LoopCtl {
    const arr = this.bufs.get(name);
    if (!this.ctx || !arr?.length) return { set: () => {}, stop: () => {} };
    const ctx = this.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = arr[0]; src.loop = true; g.gain.value = 0;
    src.connect(g).connect(this.bus(out)); src.start();
    let stopped = false;
    return {
      set: (vol, rate = 1) => { if (stopped) return; const t = ctx.currentTime; g.gain.setTargetAtTime(Math.max(0, vol), t, 0.08); src.playbackRate.setTargetAtTime(Math.max(0.2, rate), t, 0.1); },
      stop: () => { if (stopped) return; stopped = true; const t = ctx.currentTime; g.gain.setTargetAtTime(0, t, 0.1); src.stop(t + 0.6); },
    };
  }

  private loadSamples() {
    const jobs: Promise<unknown>[] = [];
    for (const [name, files] of Object.entries(this.sound.samples)) for (const f of files) {
      jobs.push(fetch(this.sound.base + f).then((r) => r.arrayBuffer()).then((a) => this.ctx!.decodeAudioData(a)).then((b) => {
        const arr = this.bufs.get(name) ?? []; arr.push(b); this.bufs.set(name, arr);
      }).catch(() => { /* нет файла — игра может синтезировать звук сама */ }));
    }
    this.loading = Promise.all(jobs);
  }
}
