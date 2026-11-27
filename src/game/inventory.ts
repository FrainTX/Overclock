// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Инвентарь: только слоты (веса нет). Первые 9 слотов — хотбар.
import { ITEMS } from '../data/items';
import type { Slot } from '../save/db';

export const HOTBAR = 9;
export const BASE_SLOTS = 18;   // 9 хотбар + 9 карманов; рюкзак добавит слоты

export class Inventory {
  slots: (Slot | null)[];
  onChange: () => void = () => {};

  constructor(saved?: (Slot | null)[]) {
    this.slots = Array.from({ length: Math.max(BASE_SLOTS, saved?.length ?? 0) }, (_, i) => {
      const s = saved?.[i];
      return s && ITEMS[s.id] ? { id: s.id, n: s.n } : null;
    });
  }

  resize(n: number) { while (this.slots.length < n) this.slots.push(null); this.onChange(); }
  count(id: string): number {
    let n = 0;
    for (const s of this.slots) if (s?.id === id) n += s.n;
    return n;
  }

  /** Добавить предметы. Возвращает, сколько НЕ поместилось (ограничение — только слоты). */
  add(id: string, n: number): number {
    const def = ITEMS[id];
    let left = n;
    for (const s of this.slots) {
      if (left <= 0) break;
      if (s?.id === id && s.n < def.stack) { const k = Math.min(left, def.stack - s.n); s.n += k; left -= k; }
    }
    for (let i = 0; i < this.slots.length && left > 0; i++) {
      if (!this.slots[i]) { const k = Math.min(left, def.stack); this.slots[i] = { id, n: k }; left -= k; }
    }
    if (left < n) this.onChange();
    return left;
  }
  /** Убрать n предметов id (с конца). Возвращает, сколько убрано. */
  removeId(id: string, n: number): number {
    let left = n;
    for (let i = this.slots.length - 1; i >= 0 && left > 0; i--) {
      const s = this.slots[i];
      if (s?.id !== id) continue;
      const k = Math.min(left, s.n); s.n -= k; left -= k;
      if (s.n <= 0) this.slots[i] = null;
    }
    if (left < n) this.onChange();
    return n - left;
  }
  removeAt(i: number, n = 1) {
    const s = this.slots[i];
    if (!s) return;
    s.n -= n;
    if (s.n <= 0) this.slots[i] = null;
    this.onChange();
  }
  swap(a: number, b: number) {
    if (a === b) return;
    const A = this.slots[a], B = this.slots[b];
    if (A && B && A.id === B.id) {
      const k = Math.min(A.n, ITEMS[A.id].stack - B.n);
      B.n += k; A.n -= k;
      if (A.n <= 0) this.slots[a] = null;
    } else { this.slots[a] = B; this.slots[b] = A; }
    this.onChange();
  }
}
