// N1ks Engine · сеть. JsonSocket — живое соединение WebSocket с сообщениями-объектами { t: 'тип', ... }:
// ожидание приветствия с таймаутом, очередь сообщений до того, как игра начнёт слушать, причина отключения
// (сообщение «kick» от сервера). Api — запросы к HTTP API с понятными ошибками.

export type Msg = { t: string; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface SocketOptions {
  /** Тип сообщения-приветствия: соединение считается установленным, когда оно пришло. По умолчанию 'hello'. */
  hello?: string;
  /** Тип сообщения, которым сервер объясняет отключение ({ t: 'kick', why }). По умолчанию 'kick'. */
  kick?: string;
  /** Сколько ждать приветствия, мс. По умолчанию 15000. */
  timeoutMs?: number;
  /** Тексты ошибок для игрока. */
  texts?: { timeout?: string; failed?: string; lost?: string };
}

export class JsonSocket {
  private ws!: WebSocket;
  private queue: Msg[] = [];
  private handler: ((m: Msg) => void) | null = null;
  /** Соединение закрыто (нами или сервером). */
  closed = false;
  /** Причина от сервера, если он нас отключил. */
  kickWhy: string | null = null;
  /** Соединение потеряно после установки. */
  onClose: (why: string) => void = () => {};

  /** Подключиться и дождаться приветствия. Возвращает сокет и само приветствие. */
  static open<H extends Msg = Msg>(url: string, o: SocketOptions = {}): Promise<{ s: JsonSocket; hello: H }> {
    const helloT = o.hello ?? 'hello', kickT = o.kick ?? 'kick';
    const tx = { timeout: 'Сервер не ответил. Попробуйте ещё раз.', failed: 'Не удалось подключиться', lost: 'Связь с сервером потеряна', ...o.texts };
    const s = new JsonSocket();
    return new Promise((ok, bad) => {
      const ws = new WebSocket(url);
      s.ws = ws;
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; ws.close(); bad(new Error(tx.timeout)); } }, o.timeoutMs ?? 15000);
      ws.onmessage = (ev) => {
        let m: Msg; try { m = JSON.parse(ev.data); } catch { return; }
        if (!done && m.t === helloT) { done = true; clearTimeout(to); ok({ s, hello: m as H }); return; }
        if (m.t === kickT) { s.kickWhy = m.why; return; }
        if (s.handler) s.handler(m); else s.queue.push(m);
      };
      ws.onclose = () => {
        if (!done) { done = true; clearTimeout(to); bad(new Error(s.kickWhy ?? tx.failed)); return; }
        if (!s.closed) { s.closed = true; s.onClose(s.kickWhy ?? tx.lost); }
      };
    });
  }

  /** Начать получать сообщения (накопленные до этого — сразу по порядку). */
  listen(fn: (m: Msg) => void) { this.handler = fn; const q = this.queue; this.queue = []; for (const m of q) fn(m); }
  /** Отправить, если соединение открыто. false — не отправлено. */
  send(m: Msg) { if (this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; }
  /** Сколько байт ждёт отправки (если много — сеть не успевает, стоит реже слать). */
  get buffered() { return this.ws.bufferedAmount; }
  close() { this.closed = true; try { this.ws.close(); } catch { /* уже закрыто */ } }
}

export interface ApiOptions {
  /** Адрес API без завершающей «/». */
  base: string;
  /** Заголовки к каждому запросу (токен, версия протокола). */
  headers?: () => Record<string, string>;
  /** Вызывается при каждом ответе (например, 401 — выйти из аккаунта). */
  onStatus?: (status: number, path: string) => void;
  /** Текст, когда сервер недоступен. */
  offline?: string;
}

/** JSON-клиент HTTP API: ошибки сервера ({ error }) превращаются в Error с этим текстом. */
export function createApi(o: ApiOptions) {
  return async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    let r: Response;
    try {
      r = await fetch(o.base + path, { method, headers: { 'content-type': 'application/json', ...o.headers?.() }, body: body ? JSON.stringify(body) : undefined });
    } catch { throw new Error(o.offline ?? 'Сервер недоступен. Проверьте интернет.'); }
    const j = await r.json().catch(() => ({ error: 'Сервер ответил ошибкой ' + r.status }));
    o.onStatus?.(r.status, path);
    if (!r.ok) throw new Error(j.error ?? 'Ошибка ' + r.status);
    return j as T;
  };
}
