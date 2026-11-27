// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// OVERCLOCK — настольная версия (Electron). Игра — та же веб-сборка (dist), отдаётся по своему протоколу app://,
// чтобы работали fetch звуков, IndexedDB/localStorage (сохранения) и модули — как на обычном сайте.
const { app, BrowserWindow, protocol, net, shell, Menu, screen } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

const DIST = path.join(__dirname, 'game');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);
// звук без предварительного клика (игра всё равно показывает стартовый экран)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('OVERCLOCK');

if (!app.requestSingleInstanceLock()) app.quit();

/** Окно: размер и полноэкранный режим запоминаются между запусками. */
const statePath = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return {}; } }
function saveState(win) {
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(statePath(), JSON.stringify({ ...b, max: win.isMaximized(), full: win.isFullScreen() }));
  } catch { /* не страшно */ }
}

let win = null;
function createWindow() {
  const st = loadState(), area = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    width: st.width ?? Math.min(1600, area.width), height: st.height ?? Math.min(900, area.height), x: st.x, y: st.y,
    minWidth: 1024, minHeight: 640,
    backgroundColor: '#0b0908', title: 'OVERCLOCK', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, backgroundThrottling: false },
  });
  Menu.setApplicationMenu(null);
  if (st.max) win.maximize();
  if (st.full) win.setFullScreen(true);
  win.once('ready-to-show', () => win.show());
  win.on('close', () => saveState(win));
  // F11 — полный экран; Ctrl+Shift+I — инструменты разработчика (для отчётов об ошибках)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
  // внешние ссылки — в системный браузер, внутри окна только игра
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.loadURL('app://overclock/index.html');
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (!p || p === '/') p = '/index.html';
    const file = path.normalize(path.join(DIST, p));
    if (!file.startsWith(DIST)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
