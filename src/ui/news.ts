// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Новости игры: загружаются с сервера (news/news.json на сайте), кешируются, без сети показывается кеш или
// встроенный выпуск. Формат версионный и терпимый: неизвестные поля и блоки пропускаются, старые клиенты
// читают новые файлы. Текст строится через textContent — HTML из файла не исполняется.
import { el } from './hud';
import { audio } from '../audio/audio';

export type NewsCat = 'update' | 'event' | 'dev' | 'community';
export type Block = { p: string } | { h: string } | { ul: string[] } | { img: string; cap?: string };
export interface NewsItem {
  id: string; date: string; cat: NewsCat; title: string; summary: string;
  cover?: string; icon?: string; pinned?: boolean; body: Block[]; until?: string;
}
interface NewsFile { v: number; items: unknown[] }

const CATS: Record<NewsCat, string> = { update: 'Обновление', event: 'Событие', dev: 'Разработка', community: 'Сообщество' };
const KEY = 'overclock.news.v1', SEEN = 'overclock.news.seen';

/** Адрес файла новостей: на сайте игры — свой, в ПК-версии и локально — сайт overclock.guloxy.com. ?news=… переопределяет. */
export const NEWS_URL = (() => {
  const q = new URLSearchParams(location.search).get('news');
  if (q) return q;
  if (/^https?:$/.test(location.protocol) && (/overclock\.(guloxy\.com|n1ks\.dev)$/.test(location.hostname) || location.port === '8585')) return location.origin + '/news/news.json';
  return 'https://overclock.guloxy.com/news/news.json';
})();
/** Встроенная копия (без сети при первом запуске): та же, что на сервере на момент выхода версии. */
const LOCAL_URL = import.meta.env.BASE_URL + 'news/news.json';

/** Разбор файла с проверкой каждого поля: битые записи пропускаются, не роняя остальные. */
export function parseNews(raw: unknown, base: string): NewsItem[] {
  const f = raw as NewsFile;
  if (!f || typeof f !== 'object' || !Array.isArray(f.items)) return [];
  const out: NewsItem[] = [];
  const abs = (u: unknown) => { if (typeof u !== 'string' || !u) return undefined; try { const x = new URL(u, base); return /^(https?|app):$/.test(x.protocol) || x.protocol === location.protocol ? x.href : undefined; } catch { return undefined; } };
  for (const r of f.items as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || typeof r.title !== 'string') continue;
    const cat = (Object.keys(CATS) as NewsCat[]).includes(r.cat as NewsCat) ? (r.cat as NewsCat) : 'update';
    let body: Block[] = [];
    if (Array.isArray(r.body)) {
      for (const b of r.body as Record<string, unknown>[]) {
        if (typeof b?.p === 'string') body.push({ p: b.p });
        else if (typeof b?.h === 'string') body.push({ h: b.h });
        else if (Array.isArray(b?.ul)) body.push({ ul: (b.ul as unknown[]).filter((x): x is string => typeof x === 'string') });
        else if (typeof b?.img === 'string') { const u = abs(b.img); if (u) body.push({ img: u, cap: typeof b.cap === 'string' ? b.cap : undefined }); }
      }
    } else if (typeof r.body === 'string') body = r.body.split(/\n{2,}/).map((p) => ({ p: p.trim() })).filter((b) => b.p);
    if (r.until && typeof r.until === 'string' && Date.parse(r.until) < Date.now()) continue; // срок показа прошёл
    out.push({
      id: r.id, title: r.title, cat, body,
      date: typeof r.date === 'string' ? r.date : '',
      summary: typeof r.summary === 'string' ? r.summary : (body.find((b) => 'p' in b) as { p: string } | undefined)?.p ?? '',
      cover: abs(r.cover), icon: typeof r.icon === 'string' ? [...r.icon].slice(0, 4).join('') : undefined, pinned: r.pinned === true,
    });
  }
  return out.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.date.localeCompare(a.date));
}

export interface NewsState { items: NewsItem[]; source: 'net' | 'cache' | 'local'; online: boolean; at: number }
let current: NewsState | null = null;
let pending: Promise<NewsState> | null = null;

function readCache(): { at: number; raw: unknown; base: string } | null {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
async function fetchJson(url: string, ms: number) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { signal: ac.signal, cache: 'no-cache' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

/** Загрузить новости: сеть (до 6 с) → кеш → встроенный выпуск. Повторный вызов в течение 5 минут берёт готовое. */
export function loadNews(force = false): Promise<NewsState> {
  if (!force && current && Date.now() - current.at < 5 * 60e3) return Promise.resolve(current);
  if (pending) return pending;
  pending = (async (): Promise<NewsState> => {
    try {
      const raw = await fetchJson(NEWS_URL, 6000);
      const items = parseNews(raw, NEWS_URL);
      if (!items.length) throw new Error('пустой файл');
      try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), raw, base: NEWS_URL })); } catch { /* кеш необязателен */ }
      return (current = { items, source: 'net', online: true, at: Date.now() });
    } catch {
      const c = readCache();
      if (c) { const items = parseNews(c.raw, c.base); if (items.length) return (current = { items, source: 'cache', online: false, at: c.at }); }
      try { const raw = await fetchJson(LOCAL_URL, 3000); return (current = { items: parseNews(raw, new URL(LOCAL_URL, location.href).href), source: 'local', online: false, at: Date.now() }); }
      catch { return (current = { items: [], source: 'local', online: false, at: Date.now() }); }
    }
  })().finally(() => { pending = null; });
  return pending;
}

const seen = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(SEEN) ?? '[]')); } catch { return new Set(); } };
export function markSeen(id: string) { const s = seen(); s.add(id); try { localStorage.setItem(SEEN, JSON.stringify([...s].slice(-200))); } catch { /* */ } }
export const isNew = (it: NewsItem) => !seen().has(it.id);
export const unseenCount = (items: NewsItem[]) => items.slice(0, 12).filter(isNew).length;

const fmtDate = (d: string) => { const t = Date.parse(d); return isNaN(t) ? d : new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); };

/** Обложка: картинка; если её нет или она не загрузилась — градиент со значком. */
export function coverEl(it: NewsItem, cls = 'nw-cover'): HTMLElement {
  const c = el('div', cls);
  const gen = () => { c.classList.add('gen'); c.dataset.ic = it.icon ?? '◆'; c.style.backgroundImage = GEN[it.cat]; };
  if (it.cover) { const img = new Image(); img.onload = () => { c.style.backgroundImage = `url("${it.cover}")`; }; img.onerror = gen; img.src = it.cover; } else gen();
  return c;
}
const GEN: Record<NewsCat, string> = {
  update: 'radial-gradient(circle at 30% 30%, #ffb547 0, #b2471a 45%, #2a120a 100%)',
  event: 'radial-gradient(circle at 70% 30%, #9edcff 0, #3a5ea8 45%, #0e1430 100%)',
  dev: 'radial-gradient(circle at 30% 70%, #74e3b5 0, #1f6b5a 45%, #0a1a18 100%)',
  community: 'radial-gradient(circle at 50% 30%, #ff8fc6 0, #7a3aa0 45%, #1a0e24 100%)',
};

/** Встроенный текст: **жирный** и [ссылка](https://…). */
function rich(text: string): DocumentFragment {
  const f = document.createDocumentFragment();
  const re = /\*\*(.+?)\*\*|\[(.+?)\]\((https:\/\/[^\s)]+)\)/g;
  let i = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > i) f.append(text.slice(i, m.index));
    if (m[1]) { const b = el('b'); b.textContent = m[1]; f.append(b); }
    else { const a = el('a') as HTMLAnchorElement; a.textContent = m[2]; a.href = m[3]; a.target = '_blank'; a.rel = 'noopener'; f.append(a); }
    i = re.lastIndex;
  }
  if (i < text.length) f.append(text.slice(i));
  return f;
}

/** Страница новостей: список с фильтром по разделам → чтение выпуска. */
export function newsPanel(onBack: () => void, onSeen: () => void, openId?: string): HTMLElement {
  const p = el('div', 'panel news');
  let cat: NewsCat | 'all' = 'all';
  const head = el('div', 'panel-head', '<h2>Новости</h2><span>Обновления, события и дневники разработки OVERCLOCK</span>');
  const state = el('div', 'nw-state', '<i></i><span>Загрузка…</span>');
  const cats = el('div', 'seg nw-cats');
  const list = el('div', 'nw-list');
  const foot = el('div', 'panel-foot');
  const back = el('button', 'btn ghost'); back.textContent = 'Назад';
  const reload = el('button', 'btn small'); reload.textContent = 'Обновить';
  foot.append(back, reload);
  p.append(head, state, cats, list, foot);
  let items: NewsItem[] = [];
  let reading: NewsItem | null = null;

  const drawList = () => {
    reading = null;
    back.textContent = 'Назад'; reload.classList.remove('hidden');
    cats.classList.remove('hidden'); state.classList.remove('hidden');
    list.className = 'nw-list'; list.replaceChildren();
    const shown = items.filter((it) => cat === 'all' || it.cat === cat);
    if (!shown.length) list.append(el('p', 'panel-note', items.length ? 'В этом разделе пока пусто.' : 'Новостей пока нет — загляните позже.'));
    for (const it of shown) {
      const c = el('button', 'nw-card' + (it.pinned ? ' pinned' : ''));
      const meta = el('div', 'nw-meta');
      const ct = el('span', 'nw-cat'); ct.textContent = CATS[it.cat];
      const dt = el('span'); dt.textContent = fmtDate(it.date);
      meta.append(ct, dt);
      if (isNew(it)) meta.append(el('span', 'nw-new', 'новое'));
      const t = el('b'); t.textContent = it.title;
      const s = el('p'); s.textContent = it.summary;
      const txt = el('div'); txt.append(meta, t, s);
      c.append(coverEl(it), txt);
      c.onmouseenter = () => audio.hover();
      c.onclick = () => { audio.open(); read(it); };
      list.append(c);
    }
  };
  const read = (it: NewsItem) => {
    reading = it;
    markSeen(it.id); onSeen();
    back.textContent = 'К списку'; reload.classList.add('hidden');
    cats.classList.add('hidden'); state.classList.add('hidden');
    list.className = 'nw-read'; list.replaceChildren();
    const hero = coverEl(it, 'nw-hero');
    const meta = el('div', 'nw-meta');
    const ct = el('span', 'nw-cat'); ct.textContent = CATS[it.cat];
    const dt = el('span'); dt.textContent = fmtDate(it.date);
    meta.append(ct, dt);
    const h = el('h2'); h.textContent = it.title;
    const body = el('div', 'nw-body');
    for (const b of it.body) {
      if ('p' in b) { const x = el('p'); x.append(rich(b.p)); body.append(x); }
      else if ('h' in b) { const x = el('h4'); x.textContent = b.h; body.append(x); }
      else if ('ul' in b) { const ul = el('ul'); for (const li of b.ul) { const x = el('li'); x.append(rich(li)); ul.append(x); } body.append(ul); }
      else if ('img' in b) {
        const fig = el('div', 'nw-hero nw-fig'); fig.style.backgroundImage = `url("${b.img}")`; body.append(fig);
        if (b.cap) { const cap = el('p', 'panel-note'); cap.textContent = b.cap; body.append(cap); }
      }
    }
    list.append(hero, meta, h, body);
    list.scrollTop = 0;
  };
  back.onclick = () => { if (reading) { audio.back(); drawList(); } else { audio.back(); onBack(); } };
  const opts: [NewsCat | 'all', string][] = [['all', 'Все'], ['update', 'Обновления'], ['event', 'События'], ['dev', 'Разработка'], ['community', 'Сообщество']];
  for (const [v, n] of opts) {
    const b = el('button', 'seg-b' + (v === cat ? ' sel' : '')); b.textContent = n;
    b.onclick = () => { audio.click(); cat = v; cats.querySelectorAll('.seg-b').forEach((x) => x.classList.toggle('sel', x === b)); drawList(); };
    cats.append(b);
  }
  const load = async (force: boolean) => {
    state.classList.remove('off'); state.lastElementChild!.textContent = 'Загрузка…';
    const s = await loadNews(force);
    items = s.items;
    state.classList.toggle('off', !s.online);
    state.lastElementChild!.textContent = s.online ? 'Свежие новости с сервера' : s.source === 'cache'
      ? `Нет связи с сервером — показаны сохранённые новости от ${new Date(s.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
      : 'Нет связи с сервером — показаны новости из этой версии игры';
    const open = openId ? items.find((x) => x.id === openId) : null;
    openId = undefined;
    if (open) read(open); else if (!reading) drawList();
  };
  reload.onclick = () => { audio.click(); void load(true); };
  void load(false);
  return p;
}
