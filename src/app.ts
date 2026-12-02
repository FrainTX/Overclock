// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Точка входа: «нажмите, чтобы начать» → интро N1ks Studio → меню → игра.
import { createRenderer } from '@n1ks/engine';
import { loadTrees } from './world/treeModels';
import './ui/styles.css';
import { playIntro } from './ui/intro/director';
import { cipherEl } from './ui/cipher';
import { MenuScene } from './menu3d/scene';
import { Menu, PauseMenu } from './ui/menu';
import { el } from './ui/hud';
import { installNativeGuards } from './ui/native';
import { applyUiPrefs } from './ui/prefs';
installNativeGuards();
applyUiPrefs();
import { Game } from './game/game';
import { audio } from './audio/audio';
import type { WorldSave } from './save/db';
import { MpSession } from './net/mp';
import { settings, curGfx, gfxOf } from './core/settings';
import { uiAlert } from './ui/native';
import { BUILDINGS } from './data/buildings';
import { RESEARCH } from './data/research';
(window as unknown as { __B: typeof BUILDINGS }).__B = BUILDINGS; // для отладочных сценариев
(window as unknown as { __R: typeof RESEARCH }).__R = RESEARCH;
(window as unknown as { __audio: typeof audio }).__audio = audio;
(window as unknown as { __settings: typeof settings }).__settings = settings; // отладочные сценарии: качество графики
(window as unknown as { __gfxOf: typeof gfxOf }).__gfxOf = gfxOf;

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui')!;

// N1ks Engine: отрисовщик студии (sRGB, тени PCF). MSAA задаётся при создании контекста — смена после перезапуска.
const renderer = createRenderer(canvas, { antialias: curGfx().aa, clearColor: 0x0b0908 });

let game: Game | null = null;
const backdrop = new MenuScene(renderer); // живой фон меню: ночной костёр с друзьями, на движке игры
(window as unknown as { __menuScene: MenuScene }).__menuScene = backdrop;
const menu = new Menu(ui, (w) => void startGame(w), (id) => void startMp(id));
menu.setVisible(false);
backdrop.onHeat = (k) => menu.setHeat(k);
const pause = new PauseMenu(ui, {
  resume: () => game?.setPaused(false),
  exit: () => void exitGame(),
  settingsChanged: () => game?.refreshSettings(),
  quests: () => game?.showQuests(),
});

/** Общий мир: подключаемся к комнате, получаем состояние от сервера (или свежее — от хоста) и запускаем игру. */
async function startMp(id: string) {
  menu.setVisible(false);
  const loading = el('div', 'loading', '<div class="spinner"></div><span>Подключение к общему миру…</span>');
  ui.append(loading);
  let r: Awaited<ReturnType<typeof MpSession.open>>;
  try { r = await MpSession.open(id, settings.look); }
  catch (e) { loading.remove(); menu.setVisible(true); void menu.mp(); void uiAlert((e as Error).message); return; }
  loading.remove();
  await startGame(r.hello.world, () => {
    game!.attachMp(r.s, r.hello);
    game!.mp!.onLost = (why) => { void exitGame().then(() => { void menu.mp(); void uiAlert(why); }); };
  });
}

async function startGame(w: WorldSave, then?: () => void) {
  menu.setVisible(false);
  audio.theme(false, 1.2);
  const loading = el('div', 'loading', '<div class="spinner"></div><span>Генерация мира…</span>');
  ui.append(loading);
  await new Promise((r) => setTimeout(r, 60)); // дать отрисоваться экрану загрузки
  await loadTrees(); // деревья из Blender (один раз; при ошибке — старые)
  backdrop.stop(true); // сцена меню освобождает видеопамять до создания мира
  game = new Game(renderer, ui, w);
  game.onPause = (p) => pause.show(p);
  then?.();
  canvas.classList.add('on');
  (window as unknown as { __game: Game | null }).__game = game;
  setTimeout(() => { loading.remove(); }, 250);
}
// для тестов: выход и вход в мир без кликов по меню
(window as unknown as { __app: unknown }).__app = { start: (w: WorldSave) => startGame(w), exit: () => exitGame() };
async function exitGame() {
  if (!game) return;
  pause.show(false);
  await game.dispose();
  game = null;
  (window as unknown as { __game: Game | null }).__game = null;
  canvas.classList.remove('on');
  renderer.clear();
  backdrop.start(); audio.theme(settings.menuScene.music);
  menu.setVisible(true);
}
window.addEventListener('beforeunload', () => { void game?.save(); });

// Стартовый экран нужен, чтобы браузер разрешил звук (требуется жест пользователя).
const params = new URLSearchParams(location.search);
const splash = el('div', 'splash', '<div class="splash-in"><div class="splash-mark"><i></i></div><div class="splash-logo">N1ks Studio</div><button class="btn primary splash-btn">Запустить игру</button><small>Нажмите, чтобы включить звук и начать</small></div>');
splash.querySelector('.splash-in')!.append(Object.assign(document.createElement('div'), { className: 'splash-ver', textContent: `v${__APP_VERSION__} ` }));
splash.querySelector('.splash-ver')!.append(cipherEl());
ui.append(splash);
const go = async () => {
  audio.unlock();
  splash.classList.add('out'); setTimeout(() => splash.remove(), 400);
  await audio.ready(2500); // сэмплы интро должны быть загружены до первого удара
  const reveal = () => { backdrop.start(); menu.setVisible(true); audio.theme(settings.menuScene.music, 2.5); };
  if (!params.has('nointro')) await playIntro(document.body, reveal); else reveal();
};
splash.querySelector('button')!.addEventListener('click', () => void go());
if (params.has('nointro')) void go();
