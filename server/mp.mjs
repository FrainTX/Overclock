// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// OVERCLOCK — сервер мультиплеера (N1ks Studio).
// Аккаунты (логин + пароль), общие миры с кодом приглашения, сохранения на сервере.
// Мир считается только у игроков: первый вошедший — «хост», он ведёт симуляцию.
// Пока в мире нет ни одного игрока, в нём ничего не происходит — сервер лишь хранит сохранение.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = +(process.env.MP_PORT ?? 8586);
const PROTO = '4', MIN_APP = '0.12.0';
const HOST = process.env.MP_HOST ?? '127.0.0.1';
const DATA = process.env.MP_DATA ?? path.resolve('mp-data');
fs.mkdirSync(path.join(DATA, 'worlds'), { recursive: true });

// ───────── хранилище ─────────
const usersFile = path.join(DATA, 'users.json');
/** @type {{ users: Record<string, {id:string,name:string,salt:string,hash:string,created:number,worlds:string[]}>, tokens: Record<string, {uid:string,t:number}> }} */
const db = fs.existsSync(usersFile) ? JSON.parse(fs.readFileSync(usersFile, 'utf8')) : { users: {}, tokens: {} };
let dbDirty = false;
const saveDb = () => { dbDirty = true; };
setInterval(flushDb, 3000).unref();
function flushDb() {
  if (!dbDirty) return; dbDirty = false;
  const tmp = usersFile + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, usersFile);
}
const worldFile = (id) => path.join(DATA, 'worlds', id.replace(/[^a-z0-9]/gi, '') + '.json');
/** Открытые миры держим в памяти. */
const worlds = new Map();
function loadWorld(id) {
  if (worlds.has(id)) return worlds.get(id);
  const f = worldFile(id);
  if (!fs.existsSync(f)) return null;
  const w = JSON.parse(fs.readFileSync(f, 'utf8'));
  worlds.set(id, w); return w;
}
function writeWorld(w) {
  const f = worldFile(w.id), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(w)); fs.renameSync(tmp, f);
}
/** Ползунки режима «Своя»: только известные поля, числа в разумных пределах (точная проверка — в игре). */
function cleanCustom(c) {
  if (!c || typeof c !== 'object') return undefined;
  const o = {};
  for (const k of ['prices', 'ores', 'creatures', 'accidents', 'science', 'daySpeed']) if (Number.isFinite(c[k])) o[k] = Math.min(5, Math.max(0, +c[k]));
  for (const k of ['hunger', 'wear', 'depletion']) if (typeof c[k] === 'boolean') o[k] = c[k];
  return o;
}
const userByName = (name) => Object.values(db.users).find((u) => u.name.toLowerCase() === name.toLowerCase());

// ───────── пароли и токены ─────────
const hashPass = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');
function newToken(uid) { const t = crypto.randomBytes(24).toString('hex'); db.tokens[t] = { uid, t: Date.now() }; saveDb(); return t; }
function auth(req) {
  const h = req.headers.authorization ?? '';
  const t = h.startsWith('Bearer ') ? h.slice(7) : null;
  const rec = t && db.tokens[t];
  return rec ? db.users[rec.uid] ?? null : null;
}
/** Одноразовые билеты для входа в WebSocket: токен аккаунта в адрес не попадает. */
const tickets = new Map();
setInterval(() => { const n = Date.now(); for (const [k, v] of tickets) if (v.exp < n) tickets.delete(k); }, 30e3).unref();
function useTicket(t) { const v = t && tickets.get(t); if (!v) return null; tickets.delete(t); return v.exp >= Date.now() ? db.users[v.uid] ?? null : null; }
const NAME_RE = /^[A-Za-zА-Яа-яЁё0-9_\- ]{3,20}$/;
const hits = new Map(); // простая защита от перебора: ip → [время]
function limited(ip, max, win) {
  const now = Date.now(), a = (hits.get(ip) ?? []).filter((t) => now - t < win);
  a.push(now); hits.set(ip, a); return a.length > max;
}

// ───────── HTTP API ─────────
function send(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, x-oc-proto', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise((ok, bad) => {
    let s = ''; req.on('data', (c) => { s += c; if (s.length > 1e5) { bad(new Error('big')); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } });
  });
}
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = [...crypto.randomBytes(6)].map((b) => CODE_ABC[b % CODE_ABC.length]).join(''); } while (fs.existsSync(worldFile(c))); return c; };
function worldInfo(w, u) {
  const room = rooms.get(w.id);
  return {
    id: w.id, code: w.id, name: w.name, difficulty: w.difficulty, seedText: w.seedText, owner: db.users[w.owner]?.name ?? '?', mine: w.owner === u.id,
    created: w.created, played: w.played, members: w.members.length,
    online: room ? [...room.peers.values()].map((p) => p.name) : [],
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/^\/mp/, '');
  const ip = String(req.headers['x-real-ip'] ?? req.socket.remoteAddress);
  if (req.method === 'OPTIONS') return send(res, 204, {});
  try {
    if (p === '/api/ping') return send(res, 200, { ok: true, online: [...rooms.values()].reduce((a, r) => a + r.peers.size, 0) });
    if (p === '/api/register' && req.method === 'POST') {
      if (limited('r' + ip, 8, 3600e3)) return send(res, 429, { error: 'Слишком много регистраций, попробуйте позже' });
      const { name = '', pass = '' } = await body(req);
      const n = String(name).trim();
      if (!NAME_RE.test(n)) return send(res, 400, { error: 'Имя: 3–20 символов, буквы, цифры, пробел, _ и -' });
      if (String(pass).length < 6) return send(res, 400, { error: 'Пароль — не короче 6 символов' });
      if (userByName(n)) return send(res, 409, { error: 'Такое имя уже занято' });
      const id = crypto.randomBytes(8).toString('hex'), salt = crypto.randomBytes(16).toString('hex');
      db.users[id] = { id, name: n, salt, hash: hashPass(String(pass), salt), created: Date.now(), worlds: [] };
      saveDb();
      return send(res, 200, { token: newToken(id), name: n, id });
    }
    if (p === '/api/login' && req.method === 'POST') {
      if (limited('l' + ip, 20, 600e3)) return send(res, 429, { error: 'Слишком много попыток, подождите 10 минут' });
      const { name = '', pass = '' } = await body(req);
      const u = userByName(String(name).trim());
      if (!u || !crypto.timingSafeEqual(Buffer.from(hashPass(String(pass), u.salt), 'hex'), Buffer.from(u.hash, 'hex'))) return send(res, 401, { error: 'Неверное имя или пароль' });
      return send(res, 200, { token: newToken(u.id), name: u.name, id: u.id });
    }
    const u = auth(req);
    if (!u) return send(res, 401, { error: 'Нужно войти в аккаунт' });
    if (p === '/api/ticket' && req.method === 'POST') {
      // в мир пускаем только клиентов с тем же протоколом: другая версия игры строит другой мир и портит сохранение
      if (String(req.headers['x-oc-proto'] ?? '') !== PROTO) return send(res, 426, { error: `Версия игры устарела. Обновите OVERCLOCK до ${MIN_APP} на overclock.guloxy.com — браузер: обновите страницу (Ctrl+F5), ПК: скачайте новый установщик.` });
      const tk = crypto.randomBytes(18).toString('hex'); tickets.set(tk, { uid: u.id, exp: Date.now() + 30e3 });
      return send(res, 200, { ticket: tk });
    }
    if (p === '/api/me') return send(res, 200, { name: u.name, id: u.id });
    if (p === '/api/logout' && req.method === 'POST') {
      const t = (req.headers.authorization ?? '').slice(7); delete db.tokens[t]; saveDb(); return send(res, 200, { ok: true });
    }
    if (p === '/api/worlds' && req.method === 'GET') {
      const list = u.worlds.map(loadWorld).filter(Boolean).map((w) => worldInfo(w, u)).sort((a, b) => b.played - a.played);
      return send(res, 200, { worlds: list });
    }
    if (p === '/api/worlds' && req.method === 'POST') {
      if (u.worlds.filter((id) => loadWorld(id)?.owner === u.id).length >= 10) return send(res, 400, { error: 'Не больше 10 своих миров' });
      const b = await body(req);
      const id = newCode();
      const diffs = ['peaceful', 'normal', 'hard', 'hardcore', 'sandbox', 'custom'];
      const w = {
        id, name: String(b.name ?? 'Общий завод').slice(0, 32) || 'Общий завод', seed: Number(b.seed) | 0, seedText: String(b.seedText ?? '').slice(0, 32),
        difficulty: diffs.includes(b.difficulty) ? b.difficulty : 'normal', gen: 2, custom: b.difficulty === 'custom' ? cleanCustom(b.custom) : undefined, owner: u.id, members: [u.id],
        created: Date.now(), played: Date.now(), playtime: 0, state: null, players: {},
      };
      worlds.set(id, w); writeWorld(w);
      u.worlds.push(id); saveDb();
      return send(res, 200, { world: worldInfo(w, u) });
    }
    if (p === '/api/join' && req.method === 'POST') {
      if (limited('j' + ip, 30, 600e3)) return send(res, 429, { error: 'Слишком много попыток' });
      const { code = '' } = await body(req);
      const w = loadWorld(String(code).trim().toUpperCase());
      if (!w) return send(res, 404, { error: 'Мир с таким кодом не найден' });
      if (!w.members.includes(u.id)) { w.members.push(u.id); writeWorld(w); }
      if (!u.worlds.includes(w.id)) { u.worlds.push(w.id); saveDb(); }
      return send(res, 200, { world: worldInfo(w, u) });
    }
    const m = p.match(/^\/api\/worlds\/([A-Z0-9]+)$/);
    if (m && req.method === 'DELETE') {
      const w = loadWorld(m[1]);
      if (!w) return send(res, 404, { error: 'Нет такого мира' });
      u.worlds = u.worlds.filter((x) => x !== w.id); saveDb();
      if (w.owner === u.id) {
        if (rooms.has(w.id)) return send(res, 409, { error: 'В мире сейчас играют — удалить нельзя' });
        for (const mid of w.members) { const mu = db.users[mid]; if (mu) mu.worlds = mu.worlds.filter((x) => x !== w.id); }
        worlds.delete(w.id); fs.rmSync(worldFile(w.id), { force: true });
      } else { w.members = w.members.filter((x) => x !== u.id); writeWorld(w); }
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) {
    console.error(e);
    return send(res, 400, { error: 'Ошибка запроса' });
  }
});

// ───────── комнаты (живые миры) ─────────
/** @type {Map<string, {w:any, peers: Map<string, any>, host: string|null, waiting: any[], saveT: number}>} */
const rooms = new Map();
const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024, perMessageDeflate: { threshold: 2048 } });
server.on('upgrade', (req, sock, head) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.replace(/^\/mp/, '') !== '/ws') return sock.destroy();
  const u = useTicket(url.searchParams.get('ticket')), w = loadWorld(url.searchParams.get('world') ?? '');
  if (!u || !w || !w.members.includes(u.id)) { sock.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return sock.destroy(); }
  wss.handleUpgrade(req, sock, head, (ws) => join(ws, u, w, url.searchParams.get('look')));
});

const out = (ws, msg) => { if (ws.readyState === 1) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); };
function bcast(room, msg, except) { const s = JSON.stringify(msg); for (const p of room.peers.values()) if (p.id !== except) out(p.ws, s); }

/** Состояние мира для конкретного игрока: общее + его личное (инвентарь, место, здоровье). */
function stateFor(w, uid, shared) {
  const st = shared ?? w.state;
  if (!st) return null;
  const me = w.players[uid];
  return { ...st, ...(me ?? { player: null, inv: null, hp: 100, hunger: 100 }) };
}
function personal(st) { return { player: st.player, inv: st.inv, hp: st.hp, hunger: st.hunger }; }
function stripPersonal(st) { const s = { ...st }; delete s.player; delete s.inv; delete s.hp; delete s.hunger; return s; }

function join(ws, u, w, lookRaw) {
  let room = rooms.get(w.id);
  if (!room) { room = { w, peers: new Map(), host: null, waiting: [], saveT: Date.now() }; rooms.set(w.id, room); }
  // второй вход тем же аккаунтом вытесняет первый
  const old = room.peers.get(u.id);
  if (old) { out(old.ws, { t: 'kick', why: 'Вы вошли в этот мир с другого устройства' }); old.replaced = true; old.ws.close(); room.peers.delete(u.id); if (room.host === u.id) room.host = null; }
  let look = null; try { look = lookRaw ? JSON.parse(lookRaw) : null; } catch { /* без внешности */ }
  const peer = { id: u.id, name: u.name, ws, look, pos: null, alive: true, missed: 0 };
  room.peers.set(u.id, peer);
  const hello = (shared) => {
    const isHost = room.host === u.id;
    out(ws, {
      t: 'hello', you: { id: u.id, name: u.name }, host: isHost, hostId: room.host,
      players: [...room.peers.values()].filter((p) => p.id !== u.id).map((p) => ({ id: p.id, name: p.name, look: p.look, pos: p.pos })),
      world: { id: w.id, name: w.name, seed: w.seed, seedText: w.seedText, difficulty: w.difficulty, custom: w.custom, created: w.created, played: w.played, playtime: w.playtime, version: w.gen ?? 1, state: stateFor(w, u.id, shared) },
    });
    bcast(room, { t: 'join', id: u.id, name: u.name, look }, u.id);
  };
  if (!room.host) { room.host = u.id; hello(null); }
  else {
    // свежее состояние просим у хоста, чтобы новичок увидел мир как есть сейчас
    const hp = room.peers.get(room.host);
    room.waiting.push({ uid: u.id, hello, t: setTimeout(() => { room.waiting = room.waiting.filter((x) => x.uid !== u.id); if (room.peers.get(u.id) === peer) hello(null); }, 5000) });
    out(hp.ws, { t: 'need' });
  }
  console.log(`[${w.id}] + ${u.name} (${room.peers.size} в мире, хост ${room.peers.get(room.host)?.name})`);

  ws.on('message', (data) => {
    let m; try { m = JSON.parse(String(data)); } catch { return; }
    if (room.peers.get(u.id) !== peer) return;
    switch (m.t) {
      case 'pos': peer.pos = m.p; bcast(room, { t: 'pos', id: u.id, p: m.p }, u.id); break;
      case 'op': bcast(room, { t: 'op', from: u.id, op: m.op }, u.id); break;
      case 'chat': {
        const text = String(m.text ?? '').slice(0, 200).trim();
        if (text) bcast(room, { t: 'chat', id: u.id, name: u.name, text });
        break;
      }
      case 'sync': if (room.host === u.id) bcast(room, { t: 'sync', k: m.k, d: m.d }, u.id); break;
      case 'me': if (m.d) { w.players[u.id] = personal(m.d); } break;
      case 'save':
        if (room.host !== u.id || !m.state) break;
        w.state = stripPersonal(m.state); if (m.mine) w.players[u.id] = personal(m.mine);
        w.played = Date.now(); w.playtime = (w.playtime ?? 0) + (Number(m.dt) || 0);
        writeWorld(w);
        if (room.waiting.length) {
          const wait = room.waiting; room.waiting = [];
          for (const x of wait) { clearTimeout(x.t); if (room.peers.has(x.uid)) x.hello(w.state); }
        }
        break;
      case 'vis': {
        // хост свернул вкладку — браузер почти останавливает её, мир передаём тому, кто играет
        peer.hidden = !m.v;
        if (room.host === u.id && peer.hidden) {
          const next = [...room.peers.values()].find((p) => !p.hidden && p.id !== u.id);
          if (next) setHost(room, next, peer);
        }
        break;
      }
      case 'look': peer.look = m.look; bcast(room, { t: 'look', id: u.id, look: m.look }, u.id); break;
    }
  });
  ws.on('close', (code, why) => {
    if (process.env.MP_DEBUG) console.log('close', u.name, code, String(why));
    if (room.peers.get(u.id) !== peer) return;
    room.peers.delete(u.id);
    bcast(room, { t: 'leave', id: u.id, name: u.name });
    if (room.host === u.id) {
      room.host = null;
      const all = [...room.peers.values()], next = all.find((p) => !p.hidden) ?? all[0];
      if (next) setHost(room, next, null);
    }
    console.log(`[${w.id}] − ${u.name} (${room.peers.size} в мире)`);
    if (!room.peers.size) { writeWorld(w); rooms.delete(w.id); worlds.delete(w.id); }
  });
  ws.on('pong', () => { peer.alive = true; });
  ws.on('error', () => {});
}

function setHost(room, next, prev) {
  room.host = next.id;
  if (prev) out(prev.ws, { t: 'unhost' });
  out(next.ws, { t: 'host' });
  bcast(room, { t: 'hostis', id: next.id, name: next.name }, next.id);
}

// живы ли соединения
setInterval(() => {
  for (const room of rooms.values()) for (const p of room.peers.values()) {
    // большой мир грузится у клиента десятки секунд — рвём связь только после трёх пропущенных ответов подряд
    if (!p.alive && ++p.missed >= 3) { p.ws.terminate(); continue; }
    if (p.alive) p.missed = 0;
    p.alive = false; try { p.ws.ping(); } catch { /* закроется */ }
  }
}, 20000).unref();

process.on('SIGTERM', () => { flushDb(); for (const r of rooms.values()) writeWorld(r.w); process.exit(0); });
server.listen(PORT, HOST, () => console.log(`OVERCLOCK MP: http://${HOST}:${PORT}  данные: ${DATA}`));
