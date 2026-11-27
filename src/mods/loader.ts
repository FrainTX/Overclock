// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Загрузчик модов: запускается ДО игры (src/main.ts), складывает содержимое модов в globalThis.__OVERCLOCK_MODS,
// откуда его берёт data/ext/index.ts. Ошибка мода не ломает игру: мод пропускается, ошибка видна в «Модах».
// Безопасный запуск без модов: адрес с ?safe (или кнопка «Запустить без модов» в меню модов).
import { listMods } from './store';
import { makeApi, applyJson, type ModHooks } from './api';
import type { ExtPack } from '../data/ext/types';

export interface ModLoadInfo { id: string; name: string; ok: boolean; error?: string; counts?: Record<string, number> }
interface G { __OVERCLOCK_MODS?: ExtPack[]; __OVERCLOCK_MOD_INFO?: ModLoadInfo[]; __OVERCLOCK_HOOKS?: ModHooks; __OVERCLOCK_SAFE?: boolean }

export async function loadMods(): Promise<void> {
  const g = globalThis as unknown as G;
  const packs: ExtPack[] = [], info: ModLoadInfo[] = [], hooks: ModHooks = { start: [], tick: [] };
  g.__OVERCLOCK_MODS = packs; g.__OVERCLOCK_MOD_INFO = info; g.__OVERCLOCK_HOOKS = hooks;
  const safe = new URLSearchParams(location.search).has('safe');
  g.__OVERCLOCK_SAFE = safe;
  if (safe) return;
  let chapter = false;
  for (const m of listMods()) {
    if (!m.enabled) continue;
    const { api, pack, counts } = makeApi(m.id, hooks, __APP_VERSION__);
    try {
      if (m.type === 'json') applyJson(api, JSON.parse(m.code));
      else {
        const url = URL.createObjectURL(new Blob([m.code], { type: 'text/javascript' }));
        try {
          const mod = await import(/* @vite-ignore */ url) as { default?: (a: typeof api) => unknown; init?: (a: typeof api) => unknown };
          const fn = mod.default ?? mod.init;
          if (typeof fn !== 'function') throw new Error('Мод должен экспортировать функцию: export default function (api) { … }');
          await fn(api);
        } finally { URL.revokeObjectURL(url); }
      }
      if (counts.wiki && !chapter) { pack.chapters = [{ id: 'mods', name: 'Моды', color: '#9a7cf0', note: 'Статьи установленных модов' }]; chapter = true; }
      packs.push(pack);
      info.push({ id: m.id, name: m.name, ok: true, counts });
    } catch (e) {
      // убираем хуки сломанного мода
      hooks.start = hooks.start.filter(([id]) => id !== m.id); hooks.tick = hooks.tick.filter(([id]) => id !== m.id);
      info.push({ id: m.id, name: m.name, ok: false, error: (e as Error)?.message ?? String(e) });
      console.warn('[моды] не загружен', m.id, e);
    }
  }
}
/** Итоги загрузки (для меню модов). */
export const modInfo = (): ModLoadInfo[] => (globalThis as unknown as G).__OVERCLOCK_MOD_INFO ?? [];
export const modHooks = (): ModHooks => (globalThis as unknown as G).__OVERCLOCK_HOOKS ?? { start: [], tick: [] };
export const safeMode = () => !!(globalThis as unknown as G).__OVERCLOCK_SAFE;
