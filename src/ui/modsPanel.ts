// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Меню «Моды»: установка из файла (.json или .js), включение, удаление, ошибки загрузки, перезапуск.
// Моды применяются при запуске игры (их содержимое должно попасть в таблицы до сборки), поэтому после изменений —
// «Перезапустить игру». Если мод ломает запуск — «Запустить без модов» (адрес с ?safe).
import { el } from './hud';
import { audio } from '../audio/audio';
import { uiAlert, uiConfirm } from './native';
import { listMods, saveMods, parseMeta, MOD_ID_RE, type ModRecord } from '../mods/store';
import { modInfo, safeMode } from '../mods/loader';
import { MOD_API_VERSION } from '../mods/api';

const DOCS = 'https://overclock.guloxy.com/mods.html';
const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function modsPanel(onBack: () => void): HTMLElement {
  const p = el('div', 'panel mods-panel');
  const render = () => {
    const mods = listMods(), info = modInfo();
    const head = el('div', 'panel-head', `<h2>Моды</h2><span>API v${MOD_API_VERSION} · установлено ${mods.length}${safeMode() ? ' · <b class="bad">запуск без модов</b>' : ''}</span>`);
    const list = el('div', 'mod-list');
    if (!mods.length) list.append(el('p', 'panel-note', 'Модов пока нет. Установите мод из файла (.json — только новые предметы, рецепты, постройки и исследования; .js — мод с кодом) или скачайте пример ниже.'));
    for (const m of mods) {
      const li = info.find((i) => i.id === m.id);
      const st = safeMode() ? '<i class="st off">не загружен (без модов)</i>' : !m.enabled ? '<i class="st off">выключен</i>' : !li ? '<i class="st wait">загрузится после перезапуска</i>' : li.ok ? `<i class="st ok">работает · ${Object.entries(li.counts ?? {}).filter(([, n]) => n).map(([k, n]) => `${({ items: 'предметов', recipes: 'рецептов', buildings: 'построек', research: 'исследований', wiki: 'статей' } as Record<string, string>)[k]} ${n}`).join(', ') || 'только код'}</i>` : `<i class="st bad">ошибка: ${esc(li.error ?? '')}</i>`;
      const card = el('div', 'mod-card' + (m.enabled ? '' : ' off'), `<div class="mod-ico">${m.type === 'js' ? 'JS' : '{ }'}</div><div class="mod-info"><b>${esc(m.name)} <small>v${esc(m.version)}</small></b><span>${esc(m.author || 'автор не указан')} · <code>${esc(m.id)}</code></span><p>${esc(m.desc || '')}</p>${st}</div>`);
      const acts = el('div', 'mod-acts');
      const tog = el('button', 'btn small' + (m.enabled ? '' : ' primary'), m.enabled ? 'Выключить' : 'Включить');
      tog.onclick = () => { audio.toggle(); const all = listMods(); const x = all.find((q) => q.id === m.id); if (x) x.enabled = !x.enabled; saveMods(all); render(); };
      const ex = el('button', 'btn small ghost', 'Скачать');
      ex.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([m.code], { type: m.type === 'js' ? 'text/javascript' : 'application/json' })); a.download = `${m.id}.${m.type}`; a.click(); };
      const del = el('button', 'btn small ghost danger', 'Удалить');
      del.onclick = async () => { if (!(await uiConfirm(`Удалить мод «${m.name}»? Постройки и предметы мода исчезнут из миров при следующем запуске.`))) return; saveMods(listMods().filter((q) => q.id !== m.id)); audio.click(); render(); };
      acts.append(tog, ex, del); card.append(acts); list.append(card);
    }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,.js,.mjs'; inp.multiple = true; inp.style.display = 'none';
    inp.onchange = async () => {
      const done: string[] = [], bad: string[] = [];
      for (const f of [...(inp.files ?? [])]) {
        try {
          const code = await f.text(), type: 'json' | 'js' = /\.json$/i.test(f.name) ? 'json' : 'js';
          const meta = parseMeta(code, type);
          const id = String(meta.id ?? f.name.replace(/\.(json|m?js)$/i, '')).toLowerCase();
          if (!MOD_ID_RE.test(id)) throw new Error(`id мода «${id}»: латиница в нижнем регистре, цифры, _ и -, 2–32 символа`);
          if (code.length > 2_000_000) throw new Error('мод больше 2 МБ');
          if (type === 'js' && !/export\s+default|export\s*\{[^}]*default/.test(code)) throw new Error('в JS-моде нет export default function (api)');
          const all = listMods(), rec: ModRecord = { id, name: String(meta.name ?? id), version: String(meta.version ?? '1.0'), author: String(meta.author ?? ''), desc: String(meta.desc ?? ''), type, code, enabled: true, installed: Date.now() };
          const i = all.findIndex((q) => q.id === id); if (i >= 0) all[i] = rec; else all.push(rec);
          saveMods(all); done.push(rec.name);
        } catch (e) { bad.push(`${f.name}: ${(e as Error).message}`); }
      }
      inp.value = ''; render();
      if (bad.length) void uiAlert('Не установлено:\n' + bad.join('\n')); else if (done.length) { audio.confirm(); }
    };
    const tools = el('div', 'mod-tools');
    const add = el('button', 'btn primary', '＋ Установить из файла'); add.onclick = () => inp.click();
    const re = el('button', 'btn', 'Перезапустить игру'); re.onclick = () => { location.search = ''; location.reload(); };
    const safe = el('button', 'btn ghost', safeMode() ? 'Запустить с модами' : 'Запустить без модов'); safe.onclick = () => { location.search = safeMode() ? '' : '?safe'; };
    const docs = el('button', 'btn ghost', 'Документация для авторов'); docs.onclick = () => window.open(DOCS, '_blank');
    tools.append(add, docs, inp);
    const ex = el('div', 'mod-ex', `<span>Примеры: </span><a href="mods/example-steel-pack.json" download>JSON: «Сталь и бетон»</a><a href="mods/example-windmill.js" download>JS: «Мельница»</a><a href="mods/overclock-mod.d.ts" download>типы API (.d.ts)</a>`);
    const warn = el('p', 'panel-note', 'Моды меняют игру по-настоящему: JS-моды выполняют свой код. Ставьте только моды авторов, которым доверяете. В мультиплеере у всех игроков должны быть одинаковые моды. Изменения вступают в силу после перезапуска игры.');
    const back = el('button', 'btn ghost', 'Назад'); back.onclick = () => { audio.back(); onBack(); };
    const foot = el('div', 'panel-foot'); re.classList.add('primary'); foot.append(back, safe, re);
    p.replaceChildren(head, list, tools, ex, warn, foot);
  };
  render();
  return p;
}
