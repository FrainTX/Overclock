// N1ks Engine · ввод. Зажатые клавиши (по физическому коду — раскладка не важна), действия с переназначением,
// сброс «залипших» клавиш при потере фокуса, захват указателя с «сырой» мышью, геймпад с мёртвой зоной.
// Все подписки — в Scope: при выходе из мира снимаются сами.
import type { Scope } from '../core/scope';

export interface InputOptions {
  /** Принимать ли нажатие в «зажатые» (например, не на паузе). По умолчанию — все, кроме повторов. */
  accept?: (e: KeyboardEvent) => boolean;
  /** Привязки действий: действие → код клавиши (KeyW, ShiftLeft…). Читается при каждом вызове. */
  bindings?: () => Record<string, string>;
  /** Вызывается, когда всё зажатое сброшено (окно потеряло фокус, вкладка скрыта). */
  onRelease?: () => void;
}

type LockEl = HTMLElement & { requestPointerLock(o?: { unadjustedMovement?: boolean }): Promise<void> | void };

export class Input {
  /** Зажатые клавиши (KeyboardEvent.code). */
  readonly held = new Set<string>();

  constructor(private life: Scope, private o: InputOptions = {}) {
    life.listen(window, 'keydown', (e: KeyboardEvent) => {
      if (e.repeat || e.code === 'Escape') return;
      if (this.o.accept && !this.o.accept(e)) return;
      this.held.add(e.code);
    });
    life.listen(window, 'keyup', (e: KeyboardEvent) => { this.held.delete(e.code); });
    // меню браузера или другое окно «съели» отпускание — сбрасываем, иначе клавиши залипают
    life.listen(window, 'blur', () => this.release());
    life.listen(document, 'visibilitychange', () => { if (document.hidden) this.release(); });
  }

  /** Зажата ли клавиша. */
  down(code: string) { return this.held.has(code); }
  /** Зажата ли клавиша действия (по привязкам). */
  action(name: string) { const b = this.o.bindings?.()[name]; return !!b && this.held.has(b); }
  /** Ось из двух действий: −1, 0, 1. */
  axis(neg: string, pos: string) { return (this.action(pos) ? 1 : 0) - (this.action(neg) ? 1 : 0); }
  /** Сбросить всё зажатое. */
  release() { this.held.clear(); this.o.onRelease?.(); }

  /** Захвачен ли указатель. */
  get locked() { return !!document.pointerLockElement; }

  /**
   * Захватить указатель. Сначала с «сырыми» данными мыши (без ускорения ОС — меньше рывков камеры),
   * если браузер не умеет — обычный захват.
   */
  lockPointer(el: HTMLElement) {
    const cv = el as LockEl;
    const plain = () => { try { const q = cv.requestPointerLock(); (q as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* нет поддержки */ } };
    try {
      const p = cv.requestPointerLock({ unadjustedMovement: true });
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(plain);
    } catch { plain(); }
  }

  unlockPointer() { if (document.pointerLockElement) document.exitPointerLock(); }
}

export interface PadState {
  /** Левый стик (ходьба) и правый (камера), −1..1, с мёртвой зоной. */
  lx: number; ly: number; rx: number; ry: number;
  /** Курки 0..1. */
  lt: number; rt: number;
  /** Кнопки по стандартной раскладке (0 — A/крест, 1 — B/круг, 2 — X/квадрат, 3 — Y/треугольник, 9 — Start…). */
  buttons: boolean[];
}

/** Мёртвая зона с плавным выходом: малые отклонения стика — 0, дальше — от 0 до 1 без скачка. */
export function deadzone(v: number, dz = 0.15) {
  const a = Math.abs(v);
  return a < dz ? 0 : Math.sign(v) * Math.min(1, (a - dz) / (1 - dz));
}

/** Прочитать геймпад (первый подключённый со стандартной раскладкой). null — нет геймпада. */
export function readGamepad(dz = 0.15): PadState | null {
  const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p || !p.connected) continue;
    const ax = p.axes, b = p.buttons;
    return {
      lx: deadzone(ax[0] ?? 0, dz), ly: deadzone(ax[1] ?? 0, dz), rx: deadzone(ax[2] ?? 0, dz), ry: deadzone(ax[3] ?? 0, dz),
      lt: b[6]?.value ?? 0, rt: b[7]?.value ?? 0,
      buttons: b.map((x) => x.pressed),
    };
  }
  return null;
}
