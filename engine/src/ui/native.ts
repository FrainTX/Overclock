// N1ks Engine · интерфейс без браузерных плашек.
// Защита от «браузерных плашек»: всё, что браузер мог бы показать поверх игры, либо подавляется,
// либо заменяется собственным оформлением игры.
//  • title-подсказки → свой тултип;  • alert/confirm → свои модальные окна;  • <select> → свой выпадающий список;
//  • контекстное меню, перетаскивание картинок, выделение текста, автозаполнение, проверка орфографии — выключены;
//  • горячие клавиши браузера (поиск, печать, сохранение, масштаб, F1/F3/F7 и т.д.) — перехвачены;
//  • масштаб Ctrl+колесо, автопрокрутка средней кнопкой — выключены;
//  • предложение перевести страницу — запрещено мета-тегом.
// Не подавляются (это интерфейс самого браузера/ОС, сайт не может их скрыть): выбор файла при «Импорте»,
// панель загрузок при «Экспорте», плашка полноэкранного режима F11, закрытие вкладки Ctrl+W.

const isText = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || (t instanceof HTMLInputElement && ['text', 'search'].includes(t.type)) || t instanceof HTMLTextAreaElement);

let tip: HTMLDivElement | null = null;
let tipOwner: Element | null = null;

function moveTip(x: number, y: number) {
  if (!tip) return;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let l = x + 14, t = y + 18;
  if (l + w > window.innerWidth - 6) l = x - w - 10;
  if (t + h > window.innerHeight - 6) t = y - h - 10;
  tip.style.left = Math.max(6, l) + 'px'; tip.style.top = Math.max(6, t) + 'px';
}
function hideTip() { tip?.classList.remove('show'); tipOwner = null; }

/** Перенести атрибут title в data-tip, чтобы браузер не показывал свою жёлтую подсказку. */
function stripTitles(root: ParentNode) {
  if (root instanceof Element && root.hasAttribute('title')) { root.setAttribute('data-tip', root.getAttribute('title')!); root.removeAttribute('title'); }
  root.querySelectorAll?.('[title]').forEach((e) => { e.setAttribute('data-tip', e.getAttribute('title')!); e.removeAttribute('title'); });
}
function tameInputs(root: ParentNode) {
  const list: Element[] = root instanceof HTMLInputElement || root instanceof HTMLTextAreaElement ? [root] : [];
  root.querySelectorAll?.('input, textarea').forEach((e) => list.push(e));
  for (const e of list) {
    e.setAttribute('autocomplete', 'off'); e.setAttribute('spellcheck', 'false');
    e.setAttribute('autocorrect', 'off'); e.setAttribute('autocapitalize', 'off');
    if (e instanceof HTMLInputElement && e.type === 'checkbox') e.classList.add('chk');
  }
}

/** Браузерные сочетания, которые открывают свои окна/панели — гасим. */
function blockedKey(e: KeyboardEvent): boolean {
  const c = e.code;
  if (['F1', 'F3', 'F6', 'F7', 'F10', 'ContextMenu', 'BrowserSearch', 'Tab'].includes(c)) return true;
  if (c === 'AltLeft' || c === 'AltRight') return true; // строка меню Firefox / фокус меню Windows
  if (e.ctrlKey || e.metaKey) {
    if (e.shiftKey && ['KeyI', 'KeyJ', 'KeyC'].includes(c)) return false; // инструменты разработчика не трогаем
    if (['KeyS', 'KeyP', 'KeyF', 'KeyG', 'KeyD', 'KeyU', 'KeyO', 'KeyH', 'KeyJ', 'KeyK', 'KeyE', 'KeyB', 'KeyA', 'KeyM', 'KeyY',
      'Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(c)) {
      // в полях ввода оставляем копирование/вставку/выделение
      if (isText(e.target) && ['KeyA'].includes(c)) return false;
      return true;
    }
  }
  if (!isText(e.target) && ['Space', 'Backspace', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'Slash', 'Quote'].includes(c)) return true; // прокрутка / быстрый поиск Firefox
  return false;
}

export function installNativeGuards() {
  const meta = document.createElement('meta'); meta.name = 'google'; meta.content = 'notranslate'; document.head.append(meta);
  document.documentElement.setAttribute('translate', 'no'); document.documentElement.classList.add('notranslate');

  tip = document.createElement('div'); tip.className = 'ntip'; document.body.append(tip);

  const opt = { capture: true } as const;
  window.addEventListener('contextmenu', (e) => { if (!isText(e.target)) e.preventDefault(); }, opt);
  window.addEventListener('dragstart', (e) => e.preventDefault(), opt);
  window.addEventListener('selectstart', (e) => { if (!isText(e.target) && !(e.target instanceof Node && (e.target.parentElement?.closest('.w-main')))) e.preventDefault(); }, opt);
  window.addEventListener('keydown', (e) => { if (blockedKey(e)) e.preventDefault(); }, opt);
  window.addEventListener('keyup', (e) => { if (e.code === 'AltLeft' || e.code === 'AltRight' || e.code === 'F10') e.preventDefault(); }, opt);
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { capture: true, passive: false });
  window.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }, opt); // автопрокрутка
  window.addEventListener('auxclick', (e) => e.preventDefault(), opt);
  window.addEventListener('gesturestart', (e) => e.preventDefault(), opt);
  window.addEventListener('dragover', (e) => e.preventDefault(), opt); // брошенный файл не открывается вместо игры
  window.addEventListener('drop', (e) => e.preventDefault(), opt);

  // свои подсказки вместо title
  window.addEventListener('mouseover', (e) => {
    const t = e.target instanceof Element ? e.target.closest('[title],[data-tip]') : null;
    if (t?.hasAttribute('title')) stripTitles(t);
    if (!t) { hideTip(); return; }
    if (t !== tipOwner) { tipOwner = t; tip!.textContent = t.getAttribute('data-tip') ?? ''; tip!.classList.toggle('show', !!tip!.textContent); }
    moveTip(e.clientX, e.clientY);
  }, opt);
  window.addEventListener('mousemove', (e) => { if (tipOwner) { if (!tipOwner.isConnected) hideTip(); else moveTip(e.clientX, e.clientY); } }, { passive: true });
  window.addEventListener('mousedown', hideTip, opt);

  stripTitles(document.body); tameInputs(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes' && m.target instanceof Element) { stripTitles(m.target); continue; }
      m.addedNodes.forEach((n) => { if (n instanceof Element) { stripTitles(n); tameInputs(n); upgradeSelects(n); } });
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

  // на всякий случай: сторонний код, вызвавший alert/confirm, получит игровые окна (confirm — асинхронно нельзя, поэтому «нет»)
  window.alert = (msg?: unknown) => { void uiAlert(String(msg ?? '')); };
}

// ───────────── модальные окна ─────────────
function modal(text: string, buttons: { label: string; cls: string; value: boolean }[]): Promise<boolean> {
  return new Promise((resolve) => {
    const back = document.createElement('div'); back.className = 'nmodal-back';
    const box = document.createElement('div'); box.className = 'nmodal';
    const p = document.createElement('p'); p.textContent = text; box.append(p);
    const row = document.createElement('div'); row.className = 'nmodal-btns';
    const done = (v: boolean) => { window.removeEventListener('keydown', key, true); back.remove(); resolve(v); };
    for (const b of buttons) { const el = document.createElement('button'); el.className = 'btn ' + b.cls; el.textContent = b.label; el.onclick = () => done(b.value); row.append(el); }
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); done(false); }
      else if (e.code === 'Enter') { e.stopPropagation(); e.preventDefault(); done(buttons[buttons.length - 1].value); }
    };
    window.addEventListener('keydown', key, true);
    back.onmousedown = (e) => { if (e.target === back) done(false); };
    box.append(row); back.append(box); document.body.append(back);
    (row.lastElementChild as HTMLButtonElement | null)?.focus();
  });
}
export const uiAlert = (text: string) => modal(text, [{ label: 'Понятно', cls: 'primary', value: true }]).then(() => {});
/** Выбор из списка: вернёт value выбранного или null (Esc, клик мимо, «Отмена»). */
export function uiChoose<T>(text: string, items: { label: string; value: T }[]): Promise<T | null> {
  return new Promise((resolve) => {
    const back = document.createElement('div'); back.className = 'nmodal-back';
    const box = document.createElement('div'); box.className = 'nmodal nmodal-list';
    const p = document.createElement('p'); p.textContent = text; box.append(p);
    const list = document.createElement('div'); list.className = 'nmodal-items';
    const done = (v: T | null) => { window.removeEventListener('keydown', key, true); back.remove(); resolve(v); };
    for (const it of items) { const b = document.createElement('button'); b.className = 'btn small'; b.textContent = it.label; b.onclick = () => done(it.value); list.append(b); }
    const row = document.createElement('div'); row.className = 'nmodal-btns';
    const cancel = document.createElement('button'); cancel.className = 'btn ghost'; cancel.textContent = 'Отмена'; cancel.onclick = () => done(null); row.append(cancel);
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); done(null); } };
    window.addEventListener('keydown', key, true);
    back.onmousedown = (e) => { if (e.target === back) done(null); };
    box.append(list, row); back.append(box); document.body.append(back);
    (list.firstElementChild as HTMLButtonElement | null)?.focus();
  });
}
export const uiConfirm = (text: string, yes = 'Да', danger = false) => modal(text, [{ label: 'Отмена', cls: 'ghost', value: false }, { label: yes, cls: danger ? 'danger' : 'primary', value: true }]);

// ───────────── свой выпадающий список вместо <select> ─────────────
/** Заменяет нативные <select> внутри root на игровой список. Сам <select> остаётся скрытым — value/onchange работают как раньше. */
export function upgradeSelects(root: ParentNode) {
  const list: HTMLSelectElement[] = root instanceof HTMLSelectElement ? [root] : Array.from(root.querySelectorAll?.('select') ?? []);
  for (const sel of list) {
    if (sel.dataset.upgraded) continue;
    sel.dataset.upgraded = '1'; sel.style.display = 'none';
    const wrap = document.createElement('div'); wrap.className = 'nsel';
    const head = document.createElement('button'); head.type = 'button'; head.className = 'nsel-head';
    const menu = document.createElement('div'); menu.className = 'nsel-menu';
    const sync = () => { head.textContent = sel.selectedOptions[0]?.textContent ?? ''; menu.querySelectorAll('.nsel-opt').forEach((o) => o.classList.toggle('sel', (o as HTMLElement).dataset.v === sel.value)); };
    for (const o of Array.from(sel.options)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'nsel-opt'; b.dataset.v = o.value; b.textContent = o.textContent;
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); sel.value = o.value; sel.dispatchEvent(new Event('change')); sync(); close(); };
      menu.append(b);
    }
    const outside = (e: MouseEvent) => { if (!wrap.contains(e.target as Node)) close(); };
    const onScroll = (e: Event) => { if (!menu.contains(e.target as Node)) close(); };
    const close = () => {
      wrap.classList.remove('open', 'up'); document.removeEventListener('mousedown', outside, true);
      window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', close);
      menu.style.cssText = '';
    };
    // список всплывает поверх всего (не обрезается прокруткой панели); если внизу мало места — раскрывается вверх
    const place = () => {
      // предки могут быть с CSS zoom: координаты fixed-элемента внутри них тоже умножаются — делим на масштаб
      const r = head.getBoundingClientRect(), z = r.width / (head.offsetWidth || r.width) || 1;
      const below = innerHeight - r.bottom - 8, above = r.top - 8;
      const want = Math.min(menu.scrollHeight * z, 340 * z), up = below < want && above > below;
      wrap.classList.toggle('up', up);
      menu.style.cssText = `position:fixed;left:${r.left / z}px;width:${r.width / z}px;${up ? `bottom:${(innerHeight - r.top + 4) / z}px` : `top:${(r.bottom + 4) / z}px`};max-height:${Math.max(120, Math.min(340, (up ? above : below) / z))}px;overflow:auto;z-index:400`;
    };
    head.onclick = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (wrap.classList.toggle('open')) { place(); document.addEventListener('mousedown', outside, true); window.addEventListener('scroll', onScroll, true); window.addEventListener('resize', close); }
      else close();
    };
    wrap.append(head, menu);
    sel.after(wrap);
    // value может выставляться после вставки в DOM
    queueMicrotask(sync); sync();
  }
}
