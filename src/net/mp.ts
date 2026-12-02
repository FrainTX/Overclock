// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
import { createApi, JsonSocket, type Msg } from '@n1ks/engine';
// Мультиплеер: аккаунт (логин + пароль), список общих миров и соединение с комнатой.
import type { WorldSave } from '../save/db';

/** Адрес сервера: на сайте игры — свой, в ПК-версии и локально — сайт overclock.guloxy.com. ?mp=… переопределяет. */
export const MP_BASE = (() => {
  const q = new URLSearchParams(location.search).get('mp');
  // переопределение адреса — только для локальной разработки и только на локальный сервер
  const local = /^(127\.0\.0\.1|localhost)$/;
  if (q && local.test(location.hostname)) { try { if (local.test(new URL(q).hostname)) return q.replace(/\/$/, ''); } catch { /* неверный адрес */ } }
  if (/^https?:$/.test(location.protocol) && (/overclock\.(guloxy\.com|n1ks\.dev)$/.test(location.hostname) || location.port === '8585')) return location.origin + '/mp';
  return 'https://overclock.guloxy.com/mp';
})();
const KEY = 'overclock.mp.v1';
/** Версия протокола: сервер пускает в миры только клиентов с той же версией. */
export const MP_PROTO = '4';
export interface Account { token: string; name: string; id: string }
export function account(): Account | null { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } }
function setAccount(a: Account | null) { try { if (a) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); } catch { /* приватный режим */ } }

export interface MpWorld { id: string; code: string; name: string; difficulty: string; seedText: string; owner: string; mine: boolean; created: number; played: number; members: number; online: string[] }

// N1ks Engine: JSON-клиент API (ошибки сервера → понятный текст; 401 — выход из аккаунта)
const api = createApi({
  base: MP_BASE + '/api',
  headers: () => { const a = account(); return { 'x-oc-proto': MP_PROTO, ...(a ? { authorization: 'Bearer ' + a.token } : {}) }; },
  onStatus: (st, path) => { if (st === 401 && account() && !path.startsWith('/log')) setAccount(null); },
  offline: 'Сервер мультиплеера недоступен. Проверьте интернет.',
});
export async function register(name: string, pass: string) { const a = await api<Account>('/register', 'POST', { name, pass }); setAccount(a); return a; }
export async function login(name: string, pass: string) { const a = await api<Account>('/login', 'POST', { name, pass }); setAccount(a); return a; }
export async function logout() { try { await api('/logout', 'POST'); } catch { /* всё равно выходим */ } setAccount(null); }
export const myWorlds = () => api<{ worlds: MpWorld[] }>('/worlds').then((r) => r.worlds);
export const createWorld = (w: { name: string; seed: number; seedText: string; difficulty: string; custom?: unknown }) => api<{ world: MpWorld }>('/worlds', 'POST', w).then((r) => r.world);
export const joinCode = (code: string) => api<{ world: MpWorld }>('/join', 'POST', { code }).then((r) => r.world);
export const leaveWorld = (id: string) => api('/worlds/' + id, 'DELETE');

export interface Peer { id: string; name: string; look: unknown; pos?: unknown }
export interface Hello { you: { id: string; name: string }; host: boolean; hostId: string; players: Peer[]; world: WorldSave & { state: any } }
/** Живое соединение с миром (N1ks Engine JsonSocket): приветствие, очередь до подключения игры, причина отключения. */
export type MpSession = JsonSocket;
export const MpSession = {
  async open(worldId: string, look: unknown): Promise<{ s: MpSession; hello: Hello }> {
    if (!account()) throw new Error('Нужно войти в аккаунт');
    // в адрес сокета идёт не токен, а одноразовый билет на 30 секунд
    const { ticket } = await api<{ ticket: string }>('/ticket', 'POST');
    const url = MP_BASE.replace(/^http/, 'ws') + '/ws?ticket=' + encodeURIComponent(ticket) + '&world=' + encodeURIComponent(worldId) + '&look=' + encodeURIComponent(JSON.stringify(look));
    return JsonSocket.open<Hello & Msg>(url, { texts: { failed: 'Не удалось подключиться к миру' } });
  },
};
