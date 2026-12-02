// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Звук сцены меню, синтезом в реальном времени (без файлов): костёр — низкий гул пламени, шипение,
// треск угольков пачками и громкие «щелчки» синхронно с выбросом искр; ветер — полосовой шум с порывами.
export class CampfireAmbience {
  private nodes: AudioNode[] = [];
  private srcs: AudioBufferSourceNode[] = [];
  private timer = 0;
  private out: GainNode;
  private rumbleG: GainNode; private hissG: GainNode; private windG: GainNode; private windF: BiquadFilterNode; private whistleG: GainNode; private whistleF: BiquadFilterNode;
  private cluster = 0.3;
  private wind = 0.5; private gust = 0;
  /** Панорама костра (-1..1): где он на экране. */
  pan = 0.15;

  constructor(private ctx: AudioContext, dest: AudioNode, private noise: AudioBuffer) {
    const c = ctx;
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(dest);
    const loopNoise = (rate = 1) => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random()); this.srcs.push(s); return s; };
    const chain = (...n: AudioNode[]) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); this.nodes.push(...n); return n[n.length - 1]; };
    // гул пламени
    const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 240; rf.Q.value = 0.6;
    this.rumbleG = c.createGain(); this.rumbleG.gain.value = 0.2;
    chain(loopNoise(0.7), rf, this.rumbleG, this.out);
    // шипение
    const hf = c.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2200; hf.Q.value = 0.5;
    this.hissG = c.createGain(); this.hissG.gain.value = 0.015;
    chain(loopNoise(1), hf, this.hissG, this.out);
    // ветер: широкая полоса + тонкий свист в порывах
    this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 380; this.windF.Q.value = 0.9;
    this.windG = c.createGain(); this.windG.gain.value = 0;
    const wp = c.createStereoPanner(); wp.pan.value = -0.3;
    chain(loopNoise(0.5), this.windF, this.windG, wp, this.out);
    this.whistleF = c.createBiquadFilter(); this.whistleF.type = 'bandpass'; this.whistleF.frequency.value = 1600; this.whistleF.Q.value = 9;
    this.whistleG = c.createGain(); this.whistleG.gain.value = 0;
    chain(loopNoise(0.8), this.whistleF, this.whistleG, this.out);
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  /** Плавно включить/выключить (громкость — шиной). */
  fade(on: boolean, sec = 1.5) {
    const t = this.ctx.currentTime, g = this.out.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on ? 2.2 : 0, t + sec);
  }
  /** Ветер: сила и порыв (0..2). */
  setWind(k: number, gust: number) { this.wind = k; this.gust = gust; }

  /** Одиночный треск угля. */
  private crackle(amp: number, f: number, decay: number, when = 0) {
    const c = this.ctx, t = c.currentTime + 0.01 + when;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.7 + Math.random() * 0.9;
    const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = f; bf.Q.value = 1.2 + Math.random() * 2.5;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.0007); g.gain.setTargetAtTime(0, t + 0.0009, decay);
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, this.pan + (Math.random() - 0.5) * 0.35));
    s.connect(bf).connect(g).connect(p).connect(this.out);
    s.start(t, Math.random() * 0.9); s.stop(t + decay * 8 + 0.02);
  }
  /** Громкий щелчок (выброс искр) и россыпь мелкого треска после него. */
  pop(k: number) {
    this.crackle(0.35 + k * 0.4, 900 + Math.random() * 900, 0.012 + k * 0.012);
    const n = 3 + Math.floor(Math.random() * 6 * k);
    for (let i = 0; i < n; i++) this.crackle(0.04 + Math.random() * 0.12, 2000 + Math.random() * 4000, 0.003 + Math.random() * 0.006, 0.03 + Math.random() * 0.35);
  }

  private tick() {
    const c = this.ctx, t = c.currentTime;
    // плотность треска «гуляет»: то тихо потрескивает, то пачка
    this.cluster = Math.max(0.05, Math.min(1, this.cluster + (Math.random() - 0.5) * 0.12));
    if (Math.random() < 0.06 + this.cluster * 0.32) {
      const r = Math.random();
      this.crackle(0.03 + r * r * r * 0.3, 1400 + Math.random() * 4600, 0.0025 + Math.random() * 0.008);
    }
    if (Math.random() < 0.04) {
      this.rumbleG.gain.setTargetAtTime(0.13 + Math.random() * 0.14, t, 0.25);
      this.hissG.gain.setTargetAtTime(0.008 + Math.random() * 0.016, t, 0.3);
    }
    if (Math.random() < 0.05) {
      const w = this.wind, gu = this.gust;
      this.windG.gain.setTargetAtTime((0.04 + gu * 0.1) * w, t, 0.6);
      this.windF.frequency.setTargetAtTime(260 + Math.random() * 300 + gu * 260, t, 0.8);
      this.whistleG.gain.setTargetAtTime(Math.max(0, gu - 0.6) * 0.012 * w, t, 0.5);
      this.whistleF.frequency.setTargetAtTime(1300 + Math.random() * 900, t, 0.7);
    }
  }

  dispose() {
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    for (const s of this.srcs) { try { s.stop(t + 0.05); } catch { /* уже остановлен */ } }
    setTimeout(() => { for (const n of this.nodes) n.disconnect(); this.out.disconnect(); }, 200);
  }
}

/** Ветер в игре: широкая полоса шума с порывами и тонкий свист в сильный ветер. Громкость — от силы ветра. */
export class WindAmbience {
  private srcs: AudioBufferSourceNode[] = [];
  private nodes: AudioNode[] = [];
  private out: GainNode; private g: GainNode; private f: BiquadFilterNode; private wg: GainNode; private wf: BiquadFilterNode;
  private timer = 0; private k = 0; private gust = 0;
  constructor(private ctx: AudioContext, dest: AudioNode, noise: AudioBuffer) {
    const c = ctx;
    this.out = c.createGain(); this.out.gain.value = 1; this.out.connect(dest);
    const src = (rate: number) => { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random()); this.srcs.push(s); return s; };
    this.f = c.createBiquadFilter(); this.f.type = 'bandpass'; this.f.frequency.value = 350; this.f.Q.value = 0.8;
    this.g = c.createGain(); this.g.gain.value = 0;
    const p = c.createStereoPanner(); p.pan.value = 0;
    src(0.5).connect(this.f); this.f.connect(this.g); this.g.connect(p); p.connect(this.out);
    this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 1500; this.wf.Q.value = 10;
    this.wg = c.createGain(); this.wg.gain.value = 0;
    src(0.8).connect(this.wf); this.wf.connect(this.wg); this.wg.connect(this.out);
    this.nodes.push(this.f, this.g, p, this.wf, this.wg);
    this.timer = window.setInterval(() => {
      const t = c.currentTime, k = this.k, gu = this.gust;
      this.g.gain.setTargetAtTime((0.05 + gu * 0.12) * k, t, 0.7);
      this.f.frequency.setTargetAtTime(240 + Math.random() * 320 + gu * 300, t, 0.9);
      p.pan.setTargetAtTime((Math.random() - 0.5) * 0.6, t, 1.5);
      this.wg.gain.setTargetAtTime(Math.max(0, k - 0.9) * 0.02 * (0.5 + gu), t, 0.6);
      this.wf.frequency.setTargetAtTime(1200 + Math.random() * 1100, t, 0.8);
    }, 400);
  }
  /** k — сила 0..2, gust — порыв 0..2. */
  setWind(k: number, gust: number) { this.k = k; this.gust = gust; }
  dispose() {
    clearInterval(this.timer);
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.3);
    setTimeout(() => { for (const s of this.srcs) { try { s.stop(); } catch { /* */ } } for (const n of this.nodes) n.disconnect(); this.out.disconnect(); }, 1500);
  }
}
