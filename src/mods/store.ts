// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Установленные моды: хранятся в браузере (localStorage), без зависимостей от игры.
export interface ModRecord {
  /** уникальный id мода (латиница, цифры, _ и -) */ id: string;
  name: string; version: string; author: string; desc: string;
  type: 'json' | 'js';
  /** текст мода: JSON или ES-модуль с export default function (api) */ code: string;
  enabled: boolean;
  installed: number;
}
const KEY = 'overclock.mods.v1';
export function listMods(): ModRecord[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
export function saveMods(list: ModRecord[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* хранилище недоступно */ } }
/** Мета из текста мода: JSON — поля верхнего уровня; JS — комментарий-шапка // @mod {...} или export const meta = {...}. */
export function parseMeta(code: string, type: 'json' | 'js'): Partial<ModRecord> {
  if (type === 'json') { const j = JSON.parse(code); return { id: j.id, name: j.name, version: j.version, author: j.author, desc: j.description ?? j.desc }; }
  const m = /@mod\s+(\{[^\n]*\})/.exec(code) ?? /export\s+const\s+meta\s*=\s*(\{[\s\S]*?\});/.exec(code);
  if (!m) return {};
  try { const j = JSON.parse(m[1].replace(/(\w+)\s*:/g, '"$1":').replace(/'/g, '"').replace(/,\s*}/g, '}')); return { id: j.id, name: j.name, version: j.version, author: j.author, desc: j.description ?? j.desc }; } catch { return {}; }
}
export const MOD_ID_RE = /^[a-z][a-z0-9_-]{1,31}$/;
