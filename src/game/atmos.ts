// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Видимая атмосфера: время суток и погода, которые видит и слышит игрок. Игровые часы и погода мира
// (солнечные панели, ветряки, дождь тушит пожары, молнии) идут своим ходом и в мультиплеере общие —
// а здесь каждый игрок может зафиксировать картинку: «всегда закат», «лёгкий снег», «без снежного покрова».
// «Динамическое» — показывать то, что происходит в мире. Все переходы плавные.
import type { WType } from './weather';

export type TimeMode = 'dynamic' | 'dawn' | 'morning' | 'day' | 'sunset' | 'evening' | 'night';
export type WxMode = 'dynamic' | 'clear' | 'partly' | 'overcast' | 'snow1' | 'snow2' | 'snow3' | 'blizzard' | 'winter' | 'fog' | 'rain1' | 'rain2';
export type CoverMode = 'auto' | 'on' | 'off';
export interface AtmosOpts { time: TimeMode; weather: WxMode; cover: CoverMode; precip: number; quick: boolean }
export const ATMOS_DEFAULTS: AtmosOpts = { time: 'dynamic', weather: 'dynamic', cover: 'auto', precip: 1, quick: false };

export const TIME_NAMES: [TimeMode, string][] = [['dynamic', 'Динамическое'], ['dawn', 'Рассвет'], ['morning', 'Утро'], ['day', 'День'], ['sunset', 'Закат'], ['evening', 'Вечер'], ['night', 'Ночь']];
export const WX_NAMES: [WxMode, string][] = [
  ['dynamic', 'Динамическая (как в мире)'], ['clear', 'Ясно'], ['partly', 'Переменная облачность'], ['overcast', 'Пасмурно'],
  ['snow1', 'Лёгкий снег'], ['snow2', 'Умеренный снег'], ['snow3', 'Сильный снегопад'], ['blizzard', 'Метель'], ['winter', 'Ясная зимняя погода'],
  ['fog', 'Туман'], ['rain1', 'Лёгкий дождь'], ['rain2', 'Сильный дождь'],
];
/** Время суток (0 — полночь, 0.25 — восход, 0.5 — полдень, 0.75 — закат). */
const TIME_OF: Record<Exclude<TimeMode, 'dynamic'>, number> = { dawn: 0.262, morning: 0.32, day: 0.47, sunset: 0.737, evening: 0.79, night: 0.97 };

/** Видимые параметры погоды. cover — цель снежного покрова (null — не меняет). */
export interface Vis { overcast: number; fog: number; rain: number; snow: number; sand: number; wind: number; cover: number | null; flash: boolean }
const V = (o: Partial<Vis>): Vis => ({ overcast: 0, fog: 0, rain: 0, snow: 0, sand: 0, wind: 0.8, cover: null, flash: false, ...o });
const VIS: Record<Exclude<WxMode, 'dynamic'>, Vis> = {
  clear: V({ overcast: 0, wind: 0.7, cover: 0 }),
  partly: V({ overcast: 0.32, fog: 0.05, wind: 0.95 }),
  overcast: V({ overcast: 0.85, fog: 0.22, wind: 1.05 }),
  snow1: V({ overcast: 0.5, fog: 0.15, snow: 0.3, wind: 0.8, cover: 0.55 }),
  snow2: V({ overcast: 0.68, fog: 0.28, snow: 0.6, wind: 1.0, cover: 0.85 }),
  snow3: V({ overcast: 0.86, fog: 0.45, snow: 0.95, wind: 1.25, cover: 1 }),
  blizzard: V({ overcast: 1, fog: 0.72, snow: 1, wind: 2.4, cover: 1 }),
  winter: V({ overcast: 0.06, fog: 0.08, wind: 0.5, cover: 1 }),
  fog: V({ overcast: 0.5, fog: 0.88, wind: 0.4 }),
  rain1: V({ overcast: 0.62, fog: 0.2, rain: 0.4, wind: 0.95, cover: 0 }),
  rain2: V({ overcast: 0.95, fog: 0.42, rain: 1, wind: 1.45, cover: 0, flash: true }),
};
/** Погода мира → видимые параметры. */
function fromSim(type: WType, cur: { overcast: number; fog: number; precip: number; tint: number; wind: number }): Vis {
  return V({
    overcast: cur.overcast, fog: cur.fog, wind: cur.wind,
    rain: type === 'rain' || type === 'storm' ? cur.precip : 0,
    snow: type === 'snow' ? cur.precip : 0,
    sand: cur.tint, cover: type === 'snow' ? 0.8 : type === 'rain' || type === 'storm' ? 0 : null, flash: true,
  });
}

/** Ночь 0..1 по времени суток — та же формула, что у неба (игровая логика берёт её от игровых часов). */
export function nightAt(t: number) { const sy = Math.sin((t - 0.25) * Math.PI * 2); return Math.max(0, Math.min(1, (0.12 - sy) / 0.3)); }

export class Atmos {
  /** Показываемое время суток. */
  t = -1;
  readonly vis: Vis = V({});
  /** Снежный покров 0..1 (копится, пока идёт снег, тает без него). */
  cover = 0;
  /** Мокрые поверхности 0..1. */
  wet = 0;

  update(dt: number, o: AtmosOpts, simT: number, simType: WType, simCur: { overcast: number; fog: number; precip: number; tint: number; wind: number }) {
    // время: к цели по кратчайшему пути по кругу; «динамическое» догоняет часы мира и дальше идёт вместе с ними
    const target = o.time === 'dynamic' ? simT : TIME_OF[o.time];
    if (this.t < 0) this.t = target;
    let d = target - this.t; d -= Math.round(d);
    const rate = o.quick ? 0.5 : 0.07; // доля суток в секунду
    if (Math.abs(d) < rate * dt) this.t = target; else this.t += Math.sign(d) * rate * dt;
    this.t = ((this.t % 1) + 1) % 1;
    // погода
    const tg = o.weather === 'dynamic' ? fromSim(simType, simCur) : VIS[o.weather];
    const k = Math.min(1, dt * (o.quick ? 1.5 : 0.25));
    const v = this.vis;
    v.overcast += (tg.overcast - v.overcast) * k; v.fog += (tg.fog - v.fog) * k; v.wind += (tg.wind - v.wind) * k;
    v.rain += (tg.rain * o.precip - v.rain) * k; v.snow += (tg.snow * o.precip - v.snow) * k; v.sand += (tg.sand - v.sand) * k;
    v.flash = tg.flash;
    // снежный покров: копится за ~минуту снегопада, тает за несколько минут; «вкл/выкл» — сразу к цели
    const cTarget = o.cover === 'on' ? 1 : o.cover === 'off' ? 0 : tg.cover ?? this.cover;
    const cRate = o.cover !== 'auto' || o.quick ? 0.6 : cTarget > this.cover ? 0.018 * (0.4 + v.snow) : 0.006;
    this.cover += Math.max(-cRate * dt, Math.min(cRate * dt, cTarget - this.cover));
    // мокро: быстро в дождь, сохнет медленно; под снегом не блестит
    const wTarget = Math.min(1, v.rain * 1.4) * (1 - this.cover);
    this.wet += (wTarget - this.wet) * Math.min(1, dt * (wTarget > this.wet ? 0.1 : 0.015));
    return v;
  }
}
