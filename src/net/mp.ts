// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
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

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const a = account();
  let r: Response;
  try {
    r = await fetch(MP_BASE + '/api' + path, {
      method, headers: { 'content-type': 'application/json', 'x-oc-proto': MP_PROTO, ...(a ? { authorization: 'Bearer ' + a.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error('Сервер мультиплеера недоступен. Проверьте интернет.'); }
  const j = await r.json().catch(() => ({ error: 'Сервер ответил ошибкой ' + r.status }));
  if (r.status === 401 && a && !path.startsWith('/log')) setAccount(null);
  if (!r.ok) throw new Error(j.error ?? 'Ошибка ' + r.status);
  return j as T;
}
export async function register(name: string, pass: string) { const a = await api<Account>('/register', 'POST', { name, pass }); setAccount(a); return a; }
export async function login(name: string, pass: string) { const a = await api<Account>('/login', 'POST', { name, pass }); setAccount(a); return a; }
export async function logout() { try { await api('/logout', 'POST'); } catch { /* всё равно выходим */ } setAccount(null); }
export const myWorlds = () => api<{ worlds: MpWorld[] }>('/worlds').then((r) => r.worlds);
export const createWorld = (w: { name: string; seed: number; seedText: string; difficulty: string; custom?: unknown }) => api<{ world: MpWorld }>('/worlds', 'POST', w).then((r) => r.world);
export const joinCode = (code: string) => api<{ world: MpWorld }>('/join', 'POST', { code }).then((r) => r.world);
export const leaveWorld = (id: string) => api('/worlds/' + id, 'DELETE');

export interface Peer { id: string; name: string; look: unknown; pos?: unknown }
export interface Hello { you: { id: string; name: string }; host: boolean; hostId: string; players: Peer[]; world: WorldSave & { state: any } }
type Msg = { t: string; [k: string]: any };

/** Живое соединение с миром. Сообщения до подключения игры копятся в очереди. */
export class MpSession {
  private ws!: WebSocket;
  private queue: Msg[] = [];
  private handler: ((m: Msg) => void) | null = null;
  closed = false;
  onClose: (why: string) => void = () => {};
  static async open(worldId: string, look: unknown): Promise<{ s: MpSession; hello: Hello }> {
    if (!account()) throw new Error('Нужно войти в аккаунт');
    // в адрес сокета идёт не токен, а одноразовый билет на 30 секунд
    const { ticket } = await api<{ ticket: string }>('/ticket', 'POST');
    const s = new MpSession();
    const url = MP_BASE.replace(/^http/, 'ws') + '/ws?ticket=' + encodeURIComponent(ticket) + '&world=' + encodeURIComponent(worldId) + '&look=' + encodeURIComponent(JSON.stringify(look));
    return new Promise((ok, bad) => {
      const ws = new WebSocket(url);
      s.ws = ws;
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; ws.close(); bad(new Error('Сервер не ответил. Попробуйте ещё раз.')); } }, 15000);
      ws.onmessage = (ev) => {
        let m: Msg; try { m = JSON.parse(ev.data); } catch { return; }
        if (!done && m.t === 'hello') { done = true; clearTimeout(to); ok({ s, hello: m as unknown as Hello }); return; }
        if (m.t === 'kick') { s.kickWhy = m.why; return; }
        if (s.handler) s.handler(m); else s.queue.push(m);
      };
      ws.onclose = () => {
        if (!done) { done = true; clearTimeout(to); bad(new Error('Не удалось подключиться к миру')); return; }
        if (!s.closed) { s.closed = true; s.onClose(s.kickWhy ?? 'Связь с сервером потеряна'); }
      };
    });
  }
  kickWhy: string | null = null;
  listen(fn: (m: Msg) => void) { this.handler = fn; const q = this.queue; this.queue = []; for (const m of q) fn(m); }
  send(m: Msg) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; try { this.ws.close(); } catch { /* уже закрыто */ } }
}
