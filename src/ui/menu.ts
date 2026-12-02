// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
import './ds.css';
import './theme-ny.css';
import { titleEl, setTitleHeat } from './title';
import { newsPanel, loadNews, unseenCount, coverEl } from './news';
// Главное меню: список миров, создание мира (seed + сложность), настройки, пауза.
import { uiAlert, uiConfirm, uiChoose } from './native';
import { downloadJSON } from '@n1ks/engine';
import { lookLocked } from '../core/achievements';
import { cipherEl } from './cipher';
import { el } from './hud';
import { audio } from '../audio/audio';
import { settings, saveSettings, ACTIONS, PRESETS, PRESET_ORDER, gfxOf, curGfx, autoState, keyName, type Preset, type Gfx } from '../core/settings';
import { listWorlds, putWorld, deleteWorld, newId, worldStore, DIFFICULTIES, type WorldSave, type Difficulty } from '../save/db';
import { strSeed, fmtTime } from '../core/util';
import { CUSTOM_DEFAULT, CUSTOM_SLIDERS, customSummary, type CustomCfg } from '../core/rules';
import * as MP from '../net/mp';
import { modsPanel } from './modsPanel';
import { applyUiPrefs } from './prefs';
import { TIME_NAMES, WX_NAMES, ATMOS_DEFAULTS, type TimeMode, type WxMode, type CoverMode } from '../game/atmos';
import { MENU_SCENE_DEFAULTS } from '../core/settings';
import * as THREE from 'three';
import { Character, DEFAULT_LOOK, LOOK_OPTIONS, LOOK_TOGGLES, normLook } from '../render/character';

const SWATCH: Record<'suit' | 'accent' | 'skin' | 'hair', number[]> = {
  suit: [0x3f6a9a, 0x5a4a3a, 0x3f6a4a, 0x8a3a32, 0x4a4a52, 0x6a4a8a, 0xb8862e, 0x2e5a62],
  accent: [0xd9a03a, 0xc0392b, 0x2e86c1, 0x27ae60, 0xe8e2d4, 0x8e44ad, 0x34495e, 0xe67e22],
  skin: [0xf2c9a0, 0xe8b48c, 0xc98e66, 0x9a6a46, 0x6e4a32, 0x4a3224],
  hair: [0x2a1a12, 0x4a3222, 0x8a5a2a, 0xd9b26a, 0xb84a2a, 0x9aa2ac, 0xe8e2d4],
};

/** Экран «Инженер»: кастомизация с 3D-превью. */
function lookPanel(onBack: () => void): HTMLElement {
  const p = el('div', 'panel look');
  p.append(el('div', 'panel-head', '<h2>Инженер</h2><span>Внешний вид виден и другим игрокам в мультиплеере</span>'));
  const wrap = el('div', 'look-body');
  const cv = el('canvas'); cv.width = 280; cv.height = 360; cv.className = 'look-cv';
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: false });
  r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.4));
  const dl = new THREE.DirectionalLight(0xffe8d0, 2.4); dl.position.set(2, 4, 3); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 280 / 360, 0.1, 50); cam.position.set(0, 1.2, 5.4); cam.lookAt(0, 0.95, 0);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const ch = new Character(mat, settings.look);
  scene.add(ch.root);
  let raf = 0, last = performance.now(), ang = 0.5;
  const loop = (now: number) => {
    if (!cv.isConnected) { cancelAnimationFrame(raf); ch.dispose(); mat.dispose(); r.dispose(); return; }
    raf = requestAnimationFrame(loop);
    const dt = (now - last) / 1000; last = now; ang += dt * 0.6;
    // превью по очереди показывает стойку, шаг, бег и удар
    const ph = (now / 1000) % 14;
    const sp = ph < 5 ? 0 : ph < 8.5 ? 4.6 : ph < 12 ? 8.2 : 0;
    if (ph > 12.3 && ph < 12.3 + dt * 1.5) ch.hit();
    ch.root.rotation.y = ang; ch.update(Math.min(dt, 0.05), sp, false, false); r.render(scene, cam);
  };
  raf = requestAnimationFrame(loop);
  const ctl = el('div', 'look-ctl');
  const apply = () => { ch.build(settings.look); saveSettings(settings); };
  const names = { suit: 'Комбинезон', accent: 'Акцент (шлем, манжеты)', skin: 'Кожа', hair: 'Волосы' } as const;
  for (const k of Object.keys(SWATCH) as (keyof typeof SWATCH)[]) {
    const row = el('div', 'sw-row', `<span>${names[k]}</span>`);
    const sw = el('div', 'sw');
    for (const c of SWATCH[k]) {
      const b = el('button', 'swc' + (settings.look[k] === c ? ' sel' : ''));
      b.style.background = '#' + c.toString(16).padStart(6, '0');
      b.onclick = () => { audio.click(); settings.look[k] = c; sw.querySelectorAll('.swc').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); apply(); };
      sw.append(b);
    }
    row.append(sw); ctl.append(row);
  }
  // аксессуары: выбор одного варианта в каждой группе + переключатели
  const L = settings.look as unknown as Record<string, unknown>;
  const groups: [keyof typeof LOOK_OPTIONS, string][] = [['outfit', 'Костюм эпохи'], ['hat', 'Головной убор'], ['face', 'Лицо'], ['hairStyle', 'Причёска'], ['beard', 'Борода и усы'], ['back', 'На спине']];
  const cur = normLook(settings.look) as unknown as Record<string, unknown>;
  for (const [k, title] of groups) {
    const row = el('div', 'sw-row', `<span>${title}</span>`);
    const chips = el('div', 'chips');
    for (const [v, label] of LOOK_OPTIONS[k]) {
      const lock = lookLocked(k === 'hairStyle' ? 'hair' : k, v);
      const b = el('button', 'chip' + (cur[k] === v ? ' sel' : '') + (lock ? ' locked' : '')); b.textContent = (lock ? '🔒 ' : '') + label;
      if (lock) b.title = `Откроется за достижение «${lock}»`;
      b.onclick = () => { if (lock) { audio.deny(); return; } audio.click(); L[k] = v; chips.querySelectorAll('.chip').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); apply(); };
      chips.append(b);
    }
    row.append(chips); ctl.append(row);
  }
  {
    const row = el('div', 'sw-row', '<span>Снаряжение</span>');
    const chips = el('div', 'chips');
    for (const [k, label] of LOOK_TOGGLES) {
      const b = el('button', 'chip' + (cur[k] ? ' sel' : '')); b.textContent = label;
      b.onclick = () => { audio.click(); L[k] = !normLook(settings.look)[k]; b.classList.toggle('sel', !!L[k]); apply(); };
      chips.append(b);
    }
    row.append(chips); ctl.append(row);
  }
  ctl.append(el('p', 'panel-note', 'Костюмы эпох и редкая косметика за достижения появятся по мере прогресса.'));
  wrap.append(cv, ctl);
  const foot = el('div', 'panel-foot');
  foot.append(btn('Сбросить', 'ghost', () => { settings.look = { ...DEFAULT_LOOK }; apply(); p.replaceWith(lookPanel(onBack)); }), btn('Готово', 'primary', onBack));
  p.append(wrap, foot);
  return p;
}

/** Ползунки: заливка до значения (CSS-переменная --p). Обновляется на любом вводе. */
export function fillRanges(root: ParentNode) {
  for (const r of root.querySelectorAll<HTMLInputElement>('input[type=range]')) {
    const upd = () => r.style.setProperty('--p', ((+r.value - +r.min) / ((+r.max - +r.min) || 1)) * 100 + '%');
    upd(); if (!r.dataset.fill) { r.dataset.fill = '1'; r.addEventListener('input', upd); }
  }
}
function btn(text: string, cls = '', fn?: () => void): HTMLButtonElement {
  const b = el('button', 'btn ' + cls);
  b.textContent = text;
  b.onmouseenter = () => audio.hover();
  if (fn) b.onclick = () => { if (text === 'Назад' || text === 'Готово') audio.back(); else if (cls.includes('primary')) audio.confirm(); else audio.click(); fn(); };
  return b;
}

/** Панель настроек — используется и в меню, и в паузе. Вкладки: графика, экран и камера, звук, управление. */
let setTab = 'gfx';
export function settingsPanel(onChange: () => void, onBack: () => void): HTMLElement {
  const p = el('div', 'panel settings');
  p.append(el('div', 'panel-head', '<h2>Настройки</h2>'));
  const tabs = el('div', 'tabs set-tabs'), body = el('div', 'set-body');
  const TABS: [string, string][] = [['gfx', 'Графика'], ['screen', 'Экран'], ['atmos', 'Время и погода'], ['sound', 'Звук'], ['keys', 'Управление'], ['ui', 'Интерфейс'], ['menu', 'Сцена меню']];
  const commit = () => { saveSettings(settings); applyUiPrefs(); onChange(); };
  let box: HTMLElement = body;
  const group = (title: string) => { box.append(el('h3', '', title)); };
  const row = (label: string, ctl: HTMLElement, note = '') => {
    const r = el('div', 'row');
    const l = el('span', 'row-label'); l.textContent = label;
    if (note) { const n = el('small'); n.textContent = note; l.append(n); }
    r.append(l, ctl); box.append(r); return r;
  };
  /** Ползунок с подписью значения справа. */
  const slider = (label: string, note: string, min: number, max: number, step: number, get: () => number, set: (v: number) => void, fmt: (v: number) => string) => {
    const w = el('div', 'set-slider'), r = el('input') as HTMLInputElement, v = el('span', 'set-val');
    r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(get());
    v.textContent = fmt(get());
    r.oninput = () => { set(+r.value); v.textContent = fmt(+r.value); commit(); };
    w.append(r, v); row(label, w, note); return r;
  };
  const toggle = (label: string, note: string, get: () => boolean, set: (v: boolean) => void, text = '') => {
    const t = el('label', 'toggle', `<input type="checkbox" ${get() ? 'checked' : ''}><span></span>`);
    const sp = t.querySelector('span')!, word = (on: boolean) => { sp.textContent = text ? text : on ? 'Вкл' : 'Выкл'; t.classList.toggle('on', on); };
    word(get());
    (t.querySelector('input') as HTMLInputElement).onchange = (e) => { const v = (e.target as HTMLInputElement).checked; set(v); word(v); audio.toggle(); commit(); };
    row(label, t, note);
  };
  /** Ряд кнопок-вариантов. */
  const seg = <T extends string | number>(label: string, note: string, opts: [T, string][], get: () => T, set: (v: T) => void) => {
    const g = el('div', 'seg');
    for (const [v, n] of opts) {
      const b = el('button', 'seg-b' + (get() === v ? ' sel' : '')); b.textContent = n;
      b.onclick = (e) => { e.preventDefault(); audio.click(); set(v); g.querySelectorAll('.seg-b').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); commit(); };
      g.append(b);
    }
    row(label, g, note);
  };
  const pct = (v: number) => Math.round(v * 100) + '%';
  /** Выпадающий список (игровой, поверх <select>). */
  const pick = <T extends string>(label: string, note: string, opts: [T, string][], get: () => T, set: (v: T) => void) => {
    const sel = el('select') as HTMLSelectElement;
    for (const [v, n] of opts) { const o = el('option') as HTMLOptionElement; o.value = v; o.textContent = n; sel.append(o); }
    sel.value = get();
    sel.onchange = () => { audio.click(); set(sel.value as T); commit(); };
    row(label, sel, note);
  };

  /** Изменение отдельного параметра графики переводит пресет в «Свою». */
  const gset = <K extends keyof Gfx>(k: K, v: Gfx[K]) => {
    if (settings.preset !== 'custom') { settings.gfx = { ...curGfx() }; settings.preset = 'custom'; markPreset(); }
    settings.gfx[k] = v;
  };
  const gget = <K extends keyof Gfx>(k: K) => curGfx()[k];
  let markPreset = () => {};

  const render = () => {
    body.replaceChildren(); box = body;
    tabs.querySelectorAll('.tab').forEach((t) => t.classList.toggle('sel', (t as HTMLElement).dataset.t === setTab));
    if (setTab === 'gfx') {
      const pre = el('div', 'seg seg-wide');
      const PRE: [Preset, string][] = [['auto', 'Авто'], ...PRESET_ORDER.map((k) => [k, PRESETS[k].name] as [Preset, string]), ['custom', 'Своя']];
      for (const [v, n] of PRE) {
        const b = el('button', 'seg-b'); b.textContent = n; b.dataset.p = v;
        b.onclick = () => {
          audio.click();
          if (v === 'custom') settings.gfx = { ...curGfx() };
          else if (v !== 'auto') settings.gfx = gfxOf(v);
          settings.preset = v; commit(); render();
        };
        pre.append(b);
      }
      markPreset = () => pre.querySelectorAll('.seg-b').forEach((x) => x.classList.toggle('sel', (x as HTMLElement).dataset.p === settings.preset));
      markPreset();
      box.append(pre);
      const hint = el('div', 'set-hint');
      hint.textContent = settings.preset === 'auto' ? `Автоподбор сейчас держит «${PRESETS[autoState.level].name}» и меняет уровень по частоте кадров. Любой ползунок ниже переключит на «Свою».`
        : settings.preset === 'custom' ? 'Свои настройки: каждый параметр задан вручную.' : 'Выберите пресет или подстройте любой параметр ниже — пресет станет «Своим».';
      box.append(hint);
      if (settings.preset === 'auto') seg('Целевая частота кадров', 'Ниже — автоподбор понижает графику, заметно выше — повышает', [[30, '30'], [45, '45'], [60, '60']], () => settings.autoFps, (v) => { settings.autoFps = v; });

      group('Дальность');
      slider('Дальность прорисовки', 'Сколько мира видно вокруг. Сильнее всего влияет на FPS', 3, 16, 1, () => gget('radius'), (v) => gset('radius', v), (v) => `${v} · ${v * 32} м`);
      slider('Туман', 'Где начинается дымка на горизонте', 0.6, 1.6, 0.05, () => gget('fog'), (v) => gset('fog', v), (v) => v < 0.8 ? 'густой' : v > 1.25 ? 'дальний' : pct(v));

      group('Чёткость');
      const dpr = window.devicePixelRatio || 1;
      slider('Разрешение рендера', 'Ниже 100% — быстрее и мягче, выше — суперсэмплинг (сглаживает края, но тяжело)', 40, 200, 5, () => gget('res'), (v) => gset('res', v),
        (v) => { const k = Math.min(3, dpr * v / 100); return `${v}% · ${Math.round(innerWidth * k)}×${Math.round(innerHeight * k)}`; });
      seg('Анизотропная фильтрация', 'Чёткость земли под углом и вдали', [[1, 'Выкл'], [2, '2×'], [4, '4×'], [8, '8×'], [16, '16×']], () => gget('aniso'), (v) => gset('aniso', v));
      seg('Материалы', 'Фактуры построек и земли: кладка, металл, дерево, скалы; «С рельефом» — швы и камни объёмные', [[0, 'Простые'], [1, 'Фактуры'], [2, 'С рельефом']], () => gget('detail'), (v) => gset('detail', v));
      seg('Постобработка', 'Кино: мягкие тона, свечение огня и фонарей, цветокоррекция. «+ AO» — тени в углах и стыках (тяжело)', [[0, 'Выкл'], [1, 'Кино'], [2, 'Кино + AO']], () => gget('post'), (v) => gset('post', v));
      toggle('Сглаживание MSAA', 'Убирает «лесенки» на краях. Применится после перезапуска игры', () => gget('aa'), (v) => gset('aa', v));

      group('Тени');
      seg('Качество теней', 'Размер карты теней', [[0, 'Выкл'], [512, 'Низк.'], [1024, 'Сред.'], [2048, 'Выс.'], [4096, 'Ультра']], () => gget('shadow'), (v) => gset('shadow', v));
      slider('Дальность теней', 'Чем дальше — тем крупнее и размытее тень вблизи', 30, 160, 5, () => gget('shadowDist'), (v) => gset('shadowDist', v), (v) => `${v} м`);
      seg('Края теней', '', [['hard', 'Резкие'], ['pcf', 'Обычные'], ['soft', 'Мягкие']], () => gget('shadowSoft'), (v) => gset('shadowSoft', v));
      toggle('Тени от деревьев и камней', 'Много деревьев — много теней; выключите в лесу, если тормозит', () => gget('propShadows'), (v) => gset('propShadows', v));

      group('Мир и эффекты');
      slider('Трава и цветы', 'Только украшения: ресурсы не пропадают', 0, 1, 0.05, () => gget('grass'), (v) => gset('grass', v), (v) => v === 0 ? 'нет' : pct(v));
      slider('Частицы', 'Пыль, щепки, искры, брызги', 0, 2, 0.1, () => gget('particles'), (v) => gset('particles', v), (v) => v === 0 ? 'нет' : pct(v));
      slider('Осадки', 'Сколько капель дождя и снежинок рисовать', 0, 1, 0.05, () => gget('precip'), (v) => gset('precip', v), (v) => v === 0 ? 'нет' : pct(v));
      slider('Огни ночью', 'Сколько ближайших фонарей и печей освещают мир', 0, 8, 1, () => gget('lights'), (v) => gset('lights', v), (v) => v === 0 ? 'нет' : String(v));
      const reset = btn('Вернуть «Авто»', 'ghost', () => { settings.preset = 'auto'; settings.autoFps = 50; commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else if (setTab === 'screen') {
      group('Камера');
      slider('Поле зрения (FOV)', '', 50, 100, 1, () => settings.fov, (v) => { settings.fov = v; }, (v) => `${v}°`);
      toggle('Шире обзор на бегу', 'Лёгкое расширение FOV при беге', () => settings.sprintFov, (v) => { settings.sprintFov = v; });
      slider('Тряска камеры', 'Взрывы, приземления, удары', 0, 1.5, 0.05, () => settings.shake, (v) => { settings.shake = v; }, (v) => v === 0 ? 'нет' : pct(v));
      group('Изображение');
      slider('Яркость', '', 0.5, 1.6, 0.05, () => settings.bright, (v) => { settings.bright = v; }, pct);
      slider('Контраст', '', 0.6, 1.5, 0.05, () => settings.contrast, (v) => { settings.contrast = v; }, pct);
      slider('Насыщенность', '0% — чёрно-белая картинка', 0, 2, 0.05, () => settings.sat, (v) => { settings.sat = v; }, pct);
      seg('Ограничение FPS', 'Меньше нагрев и шум ноутбука', [[0, 'Нет'], [30, '30'], [60, '60'], [90, '90'], [120, '120'], [144, '144']], () => settings.fpsCap, (v) => { settings.fpsCap = v; });
      const reset = btn('Сбросить экран', 'ghost', () => { Object.assign(settings, { fov: 62, sprintFov: true, shake: 1, bright: 1, contrast: 1, sat: 1, fpsCap: 0 }); commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else if (setTab === 'atmos') {
      const A = settings.atmos;
      box.append(el('div', 'set-hint', 'Это ваша картинка и звук: игровые часы и погода мира (солнечные панели, ветряки, дождь, молнии) идут своим ходом и в мультиплеере общие для всех. Другие игроки видят своё.'));
      group('Время суток');
      seg('Время суток', '«Динамическое» — как в мире: утро, день, закат и ночь сменяют друг друга', TIME_NAMES, () => A.time, (v: TimeMode) => { A.time = v; });
      group('Погода');
      pick('Погода', 'Можно сочетать с любым временем суток', WX_NAMES, () => A.weather, (v: WxMode) => { A.weather = v; });
      slider('Сила осадков', 'Сколько снега и дождя при выбранной погоде', 0.25, 1.5, 0.05, () => A.precip, (v) => { A.precip = v; }, pct);
      seg('Снежный покров', '«Авто» — снег копится, пока идёт снегопад, и тает без него', [['auto', 'Авто'], ['on', 'Всегда'], ['off', 'Выключен']] as [CoverMode, string][], () => A.cover, (v: CoverMode) => { A.cover = v; });
      toggle('Быстрые переходы', 'Сразу к выбранной погоде и времени (обычно — плавно, за десятки секунд)', () => A.quick, (v) => { A.quick = v; });
      const reset = btn('Как в мире', 'ghost', () => { settings.atmos = { ...ATMOS_DEFAULTS }; commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else if (setTab === 'sound') {
      group('Громкость');
      slider('Общая', 'Всё сразу', 0, 1, 0.05, () => settings.volume, (v) => { settings.volume = v; }, pct);
      slider('Музыка', 'Музыка меню и игры', 0, 1, 0.05, () => settings.music, (v) => { settings.music = v; }, pct);
      slider('Эффекты', 'Машины, стройка, удары, взрывы', 0, 1, 0.05, () => settings.sfx, (v) => { settings.sfx = v; }, pct);
      slider('Интерфейс', 'Кнопки, вкладки, окна', 0, 1, 0.05, () => settings.volUi, (v) => { settings.volUi = v; }, pct);
      slider('Окружение', 'Ветер, дождь, гроза', 0, 1, 0.05, () => settings.volAmb, (v) => { settings.volAmb = v; }, pct);
      slider('Персонажи', 'Шаги, прыжки, голоса, еда', 0, 1, 0.05, () => settings.volChars, (v) => { settings.volChars = v; }, pct);
      slider('Интро', 'Музыка и звуки заставки', 0, 1, 0.05, () => settings.volIntro, (v) => { settings.volIntro = v; }, pct);
      slider('Сцена меню', 'Треск костра и ветер в главном меню (вместе с «Окружением»)', 0, 1, 0.05, () => settings.volScene, (v) => { settings.volScene = v; }, pct);
      const reset = btn('Громкость по умолчанию', 'ghost', () => { Object.assign(settings, { volume: 0.7, music: 0.5, sfx: 1, volUi: 0.8, volAmb: 0.8, volChars: 1, volIntro: 0.9, volScene: 0.8 }); commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else if (setTab === 'ui') {
      group('Размеры');
      slider('Масштаб меню', 'Главное меню, настройки, окна', 0.8, 1.3, 0.05, () => settings.menuZoom, (v) => { settings.menuZoom = v; }, pct);
      slider('Масштаб интерфейса в игре', 'Панель предметов, полоски, подсказки', 0.75, 1.5, 0.05, () => settings.uiScale, (v) => { settings.uiScale = v; }, pct);
      seg('Размер текста', 'Описания, подсказки, тексты новостей', [[0, 'Обычный'], [1, 'Крупный'], [2, 'Очень крупный']], () => settings.textSize, (v) => { settings.textSize = v; });
      group('Движение и эффекты');
      seg('Оформление', '«Авто» — новогоднее с 1 декабря по 20 января, в остальное время обычное', [['auto', 'Авто'], ['ny', 'Новогоднее'], ['classic', 'Обычное']], () => settings.theme, (v) => { settings.theme = v; });
      seg('Анимации интерфейса', '«Сниженные» — без бликов, покачиваний и повторяющихся движений', [['auto', 'Как в системе'], ['full', 'Полные'], ['reduced', 'Сниженные'], ['off', 'Выключены']], () => settings.motion, (v) => { settings.motion = v; });
      toggle('Облегчённые эффекты', 'Без размытия «стекла» и свечений — легче для слабых видеокарт и глаз', () => settings.lowFx, (v) => { settings.lowFx = v; });
      toggle('Счётчик FPS', 'Маленький счётчик в углу экрана', () => settings.showFps, (v) => { settings.showFps = v; }, 'Показывать');
      group('Язык');
      pick('Язык', 'Другие языки появятся позже', [['ru', 'Русский']], () => settings.lang, (v) => { settings.lang = v; });
      const reset = btn('Сбросить интерфейс', 'ghost', () => { Object.assign(settings, { menuZoom: 1, uiScale: 1, textSize: 0, motion: 'auto', lowFx: false, showFps: false, theme: 'auto' }); commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else if (setTab === 'menu') {
      const M = settings.menuScene;
      box.append(el('div', 'set-hint', 'Сцена у костра за главным меню. Её графика — из вкладки «Графика», как у игры.'));
      group('Атмосфера');
      seg('Время', '', [['night', 'Ночь'], ['twilight', 'Сумерки']], () => M.time, (v) => { M.time = v; });
      seg('Погода', '', [['clear', 'Ясно'], ['snow', 'Снег'], ['heavy', 'Снегопад'], ['blizzard', 'Метель']], () => M.weather, (v) => { M.weather = v; });
      toggle('Северное сияние', '', () => M.aurora, (v) => { M.aurora = v; });
      slider('Сила костра', 'Пламя, искры и свет', 0.3, 1.5, 0.05, () => M.fire, (v) => { M.fire = v; }, pct);
      slider('Ветер', 'Снег, дым, пламя, ели', 0, 1.5, 0.05, () => M.wind, (v) => { M.wind = v; }, pct);
      toggle('Покачивание камеры', 'Медленный «вдох» камеры и отклик на мышь', () => M.motion, (v) => { M.motion = v; });
      group('Звук');
      toggle('Треск костра и ветер', 'Громкость — во вкладке «Звук»', () => M.sound, (v) => { M.sound = v; });
      toggle('Музыка в меню', '', () => M.music, (v) => { M.music = v; });
      const reset = btn('Сцена по умолчанию', 'ghost', () => { settings.menuScene = { ...MENU_SCENE_DEFAULTS }; commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    } else {
      group('Мышь');
      slider('Чувствительность мыши', '', 0.3, 2.5, 0.05, () => settings.sens, (v) => { settings.sens = v; }, (v) => v.toFixed(2) + '×');
      toggle('Инвертировать ось Y', '', () => settings.invertY, (v) => { settings.invertY = v; });
      toggle('Камера (ПКМ)', 'Захватывает курсор, пока зажата ПКМ. Браузер при этом показывает свою плашку «Esc — показать курсор»', () => settings.camLock, (v) => { settings.camLock = v; }, 'Бесконечный поворот');
      group('Геймпад');
      slider('Чувствительность стика камеры', 'Правый стик', 0.3, 2.5, 0.05, () => settings.padSens, (v) => { settings.padSens = v; }, (v) => v.toFixed(2) + '×');
      group('Клавиши');
      const keys = el('div', 'keys');
      for (const [id, label] of ACTIONS) {
        const k = el('div', 'key-row');
        const l = el('span'); l.textContent = label;
        const b = el('button', 'key');
        b.textContent = keyName(settings.keys[id]);
        b.onclick = () => {
          b.textContent = '…'; b.classList.add('wait');
          const h = (e: KeyboardEvent) => {
            e.preventDefault(); e.stopPropagation();
            window.removeEventListener('keydown', h, true);
            if (e.code !== 'Escape') settings.keys[id] = e.code;
            b.textContent = keyName(settings.keys[id]); b.classList.remove('wait');
            commit();
          };
          window.addEventListener('keydown', h, true);
        };
        k.append(l, b); keys.append(k);
      }
      box.append(keys);
      const reset = btn('Клавиши по умолчанию', 'ghost', () => { settings.keys = Object.fromEntries(ACTIONS.map(([id, , d]) => [id, d])); commit(); render(); });
      reset.classList.add('set-reset'); box.append(reset);
    }
  };
  for (const [id, n] of TABS) {
    const t = el('button', 'tab'); t.textContent = n; t.dataset.t = id;
    t.onclick = () => { audio.click(); setTab = id; render(); body.scrollTop = 0; };
    tabs.append(t);
  }
  render();
  const foot = el('div', 'panel-foot');
  foot.append(btn('Назад', 'ghost', onBack));
  p.append(tabs, body, foot);
  // ползунки: заливка до значения после каждой перерисовки вкладки
  new MutationObserver(() => fillRanges(body)).observe(body, { childList: true });
  queueMicrotask(() => fillRanges(body));
  return p;
}

export class Menu {
  root = el('div', 'menu');
  private body = el('div', 'menu-body');

  constructor(parent: HTMLElement, private onPlay: (w: WorldSave) => void, private onPlayMp: (worldId: string) => void = () => {}) {
    const foot = el('div', 'menu-foot', `<span class="mf-studio"><i class="mf-dia"></i>N1ks Studio<em>·</em><i class="mf-hex"></i>Сделано на N1ks Engine</span><span class="mf-ver">v${__APP_VERSION__} · <q></q> · ранний доступ</span>`);
    foot.querySelector('q')!.replaceWith(cipherEl());
    this.root.append(this.body, foot);
    parent.append(this.root);
    window.addEventListener('keydown', this.onKey);
    this.home();
  }

  private show(...nodes: HTMLElement[]) {
    this.body.classList.remove('home');
    for (const n of nodes) n.classList.add('enter');
    audio.open();
    this.body.replaceChildren(...nodes);
    fillRanges(this.body);
  }

  /** Главное меню 0.23: слева — логотип и пункты (мышь и клавиатура), справа внизу — свежая новость; за ними — сцена у костра. */
  private ttl: HTMLElement | null = null;
  private newsBadge: HTMLElement | null = null;
  home() {
    this.ttl = titleEl();
    const nav = el('nav', 'hm-nav'); nav.setAttribute('aria-label', 'Главное меню');
    const item = (title: string, sub: string, fn: () => void, cls = '') => {
      const b = el('button', 'hm-item ' + cls, `<span class="hm-t">${title}</span><span class="hm-s">${sub}</span>`);
      b.onmouseenter = () => { audio.hover(); nav.querySelectorAll('.kb').forEach((x) => x.classList.remove('kb')); };
      b.onclick = () => { audio.click(); fn(); };
      nav.append(b);
      return b;
    };
    // «Продолжить» — последний мир (если есть)
    const cont = item('Продолжить', '', () => {}, 'cont hidden');
    void listWorlds().then((ws) => { const w = ws[0]; if (!w) return; cont.classList.remove('hidden'); cont.querySelector('.hm-s')!.textContent = `${w.name} · ${fmtTime(w.playtime)}`; cont.onclick = () => { audio.confirm(); this.onPlay(w); }; });
    item('Играть', 'Миры и новая игра', () => void this.worlds(), 'main');
    item('Мультиплеер', 'Общий завод с друзьями', () => void this.mp());
    const nb = item('Новости', 'Обновления и события', () => this.news());
    this.newsBadge = el('span', 'hm-badge hidden'); nb.querySelector('.hm-t')!.append(this.newsBadge);
    item('Инженер', 'Внешность и снаряжение', () => this.show(lookPanel(() => this.home())));
    item('Моды', 'Установить, включить, создать свой', () => this.show(modsPanel(() => this.home())));
    item('Настройки', 'Графика, звук, управление, сцена', () => this.show(settingsPanel(() => audio.applyVolume(), () => this.home())));
    if (/Electron/i.test(navigator.userAgent)) item('Выход', 'Закрыть игру', () => window.close(), 'quiet');
    const left = el('div', 'hm-left'); left.append(this.ttl, nav);
    // свежая новость справа внизу
    const teaser = el('button', 'hm-teaser hidden');
    void loadNews().then((s) => {
      this.updateBadge(s.items);
      const it = s.items[0]; if (!it || !teaser.isConnected) return;
      const txt = el('div');
      const k = el('div', 'hm-teaser-k'); k.textContent = 'Новости';
      const n = unseenCount(s.items); if (n) k.append(el('i', 'dot'), el('em', '', n === 1 ? 'новое' : `${n} новых`));
      const b = el('b'); b.textContent = it.title; const sp = el('span'); sp.textContent = it.summary;
      txt.append(k, b, sp);
      teaser.replaceChildren(coverEl(it), txt); teaser.classList.remove('hidden');
      teaser.onmouseenter = () => audio.hover();
      teaser.onclick = () => { audio.open(); this.news(it.id); };
    });
    this.body.classList.add('home');
    this.body.replaceChildren(left, teaser);
  }
  private updateBadge(items: { id: string }[]) {
    const n = unseenCount(items as Parameters<typeof unseenCount>[0]);
    if (this.newsBadge) { this.newsBadge.textContent = String(n); this.newsBadge.classList.toggle('hidden', !n); }
  }
  news(openId?: string) { this.show(newsPanel(() => this.home(), () => void loadNews().then((s) => this.updateBadge(s.items)), openId)); }
  /** Огонь сцены меню подсвечивает логотип. */
  setHeat(k: number) { if (this.ttl?.isConnected) setTitleHeat(this.ttl, k); }
  /** Клавиатура на главной: ↑/↓ — пункт, Enter — выбрать; Esc на странице — назад на главную. */
  private onKey = (e: KeyboardEvent) => {
    if (this.root.classList.contains('hidden') || document.querySelector('.nmodal-back')) return;
    if ((e.target as HTMLElement)?.matches?.('input, textarea')) return;
    if (!this.body.classList.contains('home')) {
      if (e.code === 'Escape' && !document.querySelector('.key.wait')) { e.preventDefault(); audio.back(); this.home(); }
      return;
    }
    const items = [...this.body.querySelectorAll<HTMLButtonElement>('.hm-item:not(.hidden)')];
    if (!items.length) return;
    let i = items.findIndex((x) => x.classList.contains('kb') || x === document.activeElement);
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      i = i < 0 ? 0 : (i + (e.code === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((x) => x.classList.remove('kb')); items[i].classList.add('kb'); items[i].focus({ preventScroll: true }); audio.hover();
    } else if ((e.code === 'Enter' || e.code === 'Space') && i >= 0 && document.activeElement !== items[i]) { e.preventDefault(); items[i].click(); }
  };

  async worlds() {
    const p = el('div', 'panel worlds');
    p.append(el('div', 'panel-head', '<h2>Миры</h2>'));
    const list = el('div', 'world-list');
    let worlds: WorldSave[] = [];
    try { worlds = await listWorlds(); } catch { list.append(el('p', 'panel-note', 'Хранилище браузера недоступно — миры не сохранятся.')); }
    if (!worlds.length) list.append(el('p', 'panel-note', 'Пока нет ни одного мира. Создайте первый!'));
    for (const w of worlds) {
      const card = el('div', 'world');
      const info = el('div', 'world-info');
      const name = el('b'); name.textContent = w.name;
      const meta = el('span');
      if (w.difficulty === 'custom') meta.title = customSummary(w.custom);
      meta.textContent = `${DIFFICULTIES[w.difficulty].name} · наиграно ${fmtTime(w.playtime)} · ${new Date(w.played).toLocaleDateString('ru-RU')}`;
      info.append(name, meta);
      const acts = el('div', 'world-acts');
      acts.append(
        btn('Играть', 'primary small', () => this.onPlay(w)),
        btn('Экспорт', 'small', () => downloadJSON(`overclock-${w.name.replace(/[^\wа-яё-]+/gi, '_')}.json`, w)),
        btn('Копии', 'small', async () => {
          // N1ks Engine: резервные копии мира (последние 5, не чаще раза в 10 минут игры)
          const bs = await worldStore.backups(w.id);
          if (!bs.length) { void uiAlert(`У мира «${w.name}» пока нет резервных копий. Они появляются сами: не чаще раза в 10 минут, хранятся последние 5.`); return; }
          const key = await uiChoose(`Резервные копии мира «${w.name}». Выберите, к какой вернуть мир:`, bs.map((b) => ({ label: `${new Date(b.t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} · наиграно ${fmtTime(b.v.playtime)}`, value: b.key })));
          if (key === null) return;
          if (!(await uiConfirm('Вернуть мир к этой копии? Текущее состояние тоже сохранится в копиях — передумать можно.', 'Вернуть'))) return;
          await worldStore.restore(w.id, key); void this.worlds();
        }),
        btn('Удалить', 'danger small', () => {
          void uiConfirm(`Удалить мир «${w.name}»? Это действие необратимо.`, 'Удалить', true).then((ok) => { if (ok) void deleteWorld(w.id).then(() => this.worlds()); });
        }),
      );
      card.append(info, acts); list.append(card);
    }
    const imp = el('input'); imp.type = 'file'; imp.accept = '.json,application/json'; imp.hidden = true;
    imp.onchange = async () => {
      const f = imp.files?.[0];
      if (!f) return;
      try {
        const w = JSON.parse(await f.text()) as WorldSave;
        if (typeof w.seed !== 'number' || typeof w.name !== 'string') throw new Error('bad');
        w.id = newId(); w.played = Date.now();
        await putWorld(w); void this.worlds();
      } catch { void uiAlert('Не удалось прочитать файл сохранения.'); }
      imp.value = '';
    };
    const foot = el('div', 'panel-foot');
    foot.append(btn('Назад', 'ghost', () => this.home()), btn('Импорт', '', () => imp.click()), btn('Создать мир', 'primary', () => this.create()), imp);
    p.append(list, foot);
    this.show(p);
  }

  create(mp = false) {
    const p = el('div', 'panel create');
    p.append(el('div', 'panel-head', mp ? '<h2>Новый общий мир</h2><span>Друзья заходят по коду мира, деньги и исследования общие, инвентарь у каждого свой</span>' : '<h2>Новый мир</h2>'));
    const name = el('input'); name.type = 'text'; name.maxLength = 32; name.value = mp ? 'Общий завод' : 'Мой завод';
    const seed = el('input'); seed.type = 'text'; seed.maxLength = 32; seed.placeholder = 'случайный';
    const f1 = el('label', 'field'); f1.append(el('span', '', 'Название'), name);
    const f2 = el('label', 'field'); f2.append(el('span', '', 'Ключ генерации (seed)'), seed);
    const fields = el('div', 'fields'); fields.append(f1, f2);
    let diff: Difficulty = 'normal';
    const dl = el('div', 'diffs');
    // «Своя»: ползунки показываются под списком режимов, когда выбрана
    const custom: CustomCfg = { ...CUSTOM_DEFAULT };
    const cbox = el('div', 'custom-box hidden');
    for (const [k, name, lo, hi, step, hint] of CUSTOM_SLIDERS) {
      const row = el('label', 'crow'), val = el('b');
      const r = el('input') as HTMLInputElement; r.type = 'range'; r.min = String(lo); r.max = String(hi); r.step = String(step); r.value = String(custom[k]);
      const show = () => { const v = +r.value; val.textContent = k === 'creatures' && v === 0 ? 'нет' : `×${+v.toFixed(2)}`; };
      r.oninput = () => { (custom[k] as number) = +r.value; show(); };
      show();
      row.append(el('span', '', `${name}<small>${hint}</small>`), r, val);
      cbox.append(row);
    }
    for (const [k, name] of [['hunger', 'Голод'], ['wear', 'Износ машин'], ['depletion', 'Истощение залежей']] as [keyof CustomCfg, string][]) {
      const row = el('label', 'crow chk'), c = el('input') as HTMLInputElement; c.type = 'checkbox'; c.checked = custom[k] as boolean;
      c.onchange = () => { (custom[k] as boolean) = c.checked; audio.click(); };
      row.append(el('span', '', name), c);
      cbox.append(row);
    }
    for (const id of ['sandbox', 'peaceful', 'normal', 'hard', 'hardcore', 'custom'] as Difficulty[]) {
      const d = el('button', 'diff' + (id === diff ? ' sel' : '') + ' d-' + id);
      const b = el('b'); b.textContent = DIFFICULTIES[id].name;
      const s = el('span'); s.textContent = DIFFICULTIES[id].desc;
      d.append(b, s);
      d.onclick = () => { audio.click(); diff = id; dl.querySelectorAll('.diff').forEach((x) => x.classList.remove('sel')); d.classList.add('sel'); cbox.classList.toggle('hidden', id !== 'custom'); };
      dl.append(d);
    }
    const foot = el('div', 'panel-foot');
    foot.append(btn('Назад', 'ghost', () => void (mp ? this.mp() : this.worlds())), btn('Создать и играть', 'primary', async () => {
      const seedText = seed.value.trim() || Math.random().toString(36).slice(2, 10);
      if (mp) {
        try { const w = await MP.createWorld({ name: name.value.trim() || 'Общий завод', seed: strSeed(seedText), seedText, difficulty: diff, ...(diff === 'custom' ? { custom } : {}) }); this.onPlayMp(w.id); }
        catch (e) { void uiAlert((e as Error).message); }
        return;
      }
      const w: WorldSave = {
        id: newId(), name: name.value.trim() || 'Мой завод', seed: strSeed(seedText), seedText, difficulty: diff, ...(diff === 'custom' ? { custom: { ...custom } } : {}),
        created: Date.now(), played: Date.now(), playtime: 0, version: 2, state: null, // 2 — генератор гор 0.12
      };
      try { await putWorld(w); } catch { /* играем без сохранения */ }
      this.onPlay(w);
    }));
    p.append(fields, el('h3', '', 'Сложность'), dl, cbox, foot);
    this.show(p);
  }

  /** Мультиплеер: вход в аккаунт или список общих миров. */
  async mp() {
    const acc = MP.account();
    if (!acc) { this.show(this.authPanel()); return; }
    const p = el('div', 'panel worlds mp');
    const head = el('div', 'panel-head', `<h2>Мультиплеер</h2><span></span>`);
    head.querySelector('span')!.textContent = `Вы вошли как ${acc.name}`;
    const list = el('div', 'world-list', '<p class="panel-note">Загрузка…</p>');
    p.append(head, list);
    const code = el('input') as HTMLInputElement; code.type = 'text'; code.maxLength = 6; code.placeholder = 'КОД МИРА'; code.className = 'mp-code';
    const joinBtn = btn('Войти по коду', '', async () => {
      const c = code.value.trim().toUpperCase();
      if (c.length < 6) { audio.deny(); code.focus(); return; }
      try { const w = await MP.joinCode(c); this.onPlayMp(w.id); } catch (e) { void uiAlert((e as Error).message); }
    });
    code.onkeydown = (e) => { if (e.key === 'Enter') joinBtn.click(); };
    const join = el('div', 'mp-join'); join.append(code, joinBtn);
    const foot = el('div', 'panel-foot');
    foot.append(btn('Назад', 'ghost', () => this.home()), btn('Выйти из аккаунта', 'ghost small', async () => { await MP.logout(); void this.mp(); }), join, btn('Создать общий мир', 'primary', () => this.create(true)));
    p.append(foot);
    this.show(p);
    let ws: MP.MpWorld[] = [];
    try { ws = await MP.myWorlds(); } catch (e) {
      list.replaceChildren(el('p', 'panel-note', '')); list.firstElementChild!.textContent = (e as Error).message;
      if (!MP.account()) void this.mp();
      return;
    }
    list.replaceChildren();
    if (!ws.length) list.append(el('p', 'panel-note', 'Пока нет общих миров. Создайте свой и отправьте друзьям код — или введите код друга внизу.'));
    for (const w of ws) {
      const card = el('div', 'world');
      const info = el('div', 'world-info');
      const nm = el('b'); nm.textContent = w.name;
      const meta = el('span');
      meta.textContent = `Код ${w.code} · ${DIFFICULTIES[w.difficulty as Difficulty]?.name ?? w.difficulty} · хозяин ${w.owner} · участников ${w.members}` + (w.online.length ? ` · сейчас играют: ${w.online.join(', ')}` : ' · сейчас никого — мир стоит');
      info.append(nm, meta);
      const acts = el('div', 'world-acts');
      acts.append(
        btn('Играть', 'primary small', () => this.onPlayMp(w.id)),
        btn('Код', 'small', () => { void navigator.clipboard?.writeText(w.code).catch(() => {}); void uiAlert(`Код мира «${w.name}»: ${w.code}\nДрузья вводят его в разделе «Мультиплеер».`); }),
        btn(w.mine ? 'Удалить' : 'Покинуть', 'danger small', () => {
          void uiConfirm(w.mine ? `Удалить общий мир «${w.name}» для всех участников? Это необратимо.` : `Покинуть мир «${w.name}»? Вернуться можно по коду.`, w.mine ? 'Удалить' : 'Покинуть', true)
            .then(async (ok) => { if (!ok) return; try { await MP.leaveWorld(w.id); } catch (e) { void uiAlert((e as Error).message); } void this.mp(); });
        }),
      );
      card.append(info, acts); list.append(card);
    }
  }
  private authPanel(): HTMLElement {
    const p = el('div', 'panel create mp-auth');
    let reg = false;
    const head = el('div', 'panel-head');
    const name = el('input') as HTMLInputElement; name.type = 'text'; name.maxLength = 20; name.autocomplete = 'username';
    const pass = el('input') as HTMLInputElement; pass.type = 'password'; pass.maxLength = 64; pass.autocomplete = 'current-password';
    const f1 = el('label', 'field'); f1.append(el('span', '', 'Имя игрока'), name);
    const f2 = el('label', 'field'); f2.append(el('span', '', 'Пароль'), pass);
    const fields = el('div', 'fields'); fields.append(f1, f2);
    const err = el('p', 'panel-note mp-err');
    const go = btn('', 'primary', async () => {
      err.textContent = '';
      try { await (reg ? MP.register : MP.login)(name.value.trim(), pass.value); void this.mp(); }
      catch (e) { err.textContent = (e as Error).message; audio.deny(); }
    });
    const sw = btn('', 'ghost', () => { reg = !reg; draw(); });
    const draw = () => {
      head.innerHTML = reg ? '<h2>Регистрация</h2><span>Имя видят другие игроки. Почта не нужна — просто запомните пароль.</span>' : '<h2>Вход</h2><span>Аккаунт нужен, чтобы играть вместе и хранить общие миры на сервере</span>';
      go.textContent = reg ? 'Создать аккаунт' : 'Войти';
      sw.textContent = reg ? 'У меня уже есть аккаунт' : 'Регистрация';
      pass.autocomplete = reg ? 'new-password' : 'current-password';
    };
    draw();
    pass.onkeydown = (e) => { if (e.key === 'Enter') go.click(); };
    const foot = el('div', 'panel-foot');
    foot.append(btn('Назад', 'ghost', () => this.home()), sw, go);
    p.append(head, fields, err, foot);
    setTimeout(() => name.focus(), 50);
    return p;
  }

  setVisible(v: boolean) { this.root.classList.toggle('hidden', !v); if (v) this.home(); }
}

/** Меню паузы поверх игры. */
export class PauseMenu {
  root = el('div', 'pause hidden');
  constructor(parent: HTMLElement, private h: { resume: () => void; exit: () => void; settingsChanged: () => void; quests?: () => void }) {
    parent.append(this.root);
  }
  show(v: boolean) { this.root.classList.toggle('hidden', !v); if (v) this.main(); }
  private main() {
    const p = el('div', 'panel pause-panel');
    p.append(el('div', 'panel-head', '<h2>Пауза</h2>'),
      btn('Продолжить', 'primary', this.h.resume),
      btn('Настройки', '', () => this.root.replaceChildren(settingsPanel(this.h.settingsChanged, () => this.main()))),
      ...(this.h.quests ? [btn('Показать обучение', 'ghost', () => { this.h.quests!(); this.h.resume(); })] : []),
      btn('Сохранить и выйти в меню', '', this.h.exit));
    this.root.replaceChildren(p);
  }
}
