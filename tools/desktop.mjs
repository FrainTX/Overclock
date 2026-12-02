// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Сборка настольных версий: node tools/desktop.mjs [win] [linux]
// 1) vite build → dist; 2) desktop/app = игра + оболочка Electron; 3) electron-builder:
//    Windows — установщик NSIS (.exe), Linux — AppImage и пакет Arch (.pkg.tar.zst).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const want = process.argv.slice(2).filter((a) => a === 'win' || a === 'linux');
const sh = (c) => execSync(c, { cwd: root, stdio: 'inherit' });

sh('npx vite build');
const app = path.join(root, 'desktop', 'app');
fs.rmSync(app, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
fs.cpSync(path.join(root, 'dist'), path.join(app, 'game'), { recursive: true });
fs.copyFileSync(path.join(root, 'desktop', 'main.cjs'), path.join(app, 'main.cjs'));
fs.copyFileSync(path.join(root, 'desktop', 'build', 'icon-512.png'), path.join(app, 'icon.png'));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({
  name: 'overclock', productName: 'OVERCLOCK', version: pkg.version, description: pkg.description,
  author: pkg.author, homepage: 'https://overclock.guloxy.com', desktopName: 'overclock.desktop', main: 'main.cjs', license: 'UNLICENSED',
}, null, 2));

const electronVersion = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/electron/package.json'), 'utf8')).version;
const config = {
  appId: 'com.n1ks.overclock', productName: 'OVERCLOCK', copyright: '© 2026 N1ks Studio', electronVersion,
  directories: { app: 'desktop/app', output: 'release', buildResources: 'desktop/build' },
  files: ['**/*'], asar: true, compression: 'maximum',
  afterPack: 'desktop/after-pack.cjs',
  win: { target: [{ target: 'nsis', arch: ['x64'] }], icon: 'desktop/build/icon.ico', signAndEditExecutable: false, artifactName: 'OVERCLOCK-Setup-${version}.${ext}' },
  nsis: {
    oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true, createStartMenuShortcut: true,
    shortcutName: 'OVERCLOCK', installerIcon: 'desktop/build/icon.ico', uninstallerIcon: 'desktop/build/icon.ico', installerLanguages: ['ru_RU'], language: '1049',
    uninstallDisplayName: 'OVERCLOCK', deleteAppDataOnUninstall: false,
  },
  linux: {
    target: [{ target: 'AppImage', arch: ['x64'] }, { target: 'pacman', arch: ['x64'] }], icon: 'desktop/build', category: 'Game', executableName: 'overclock', syncDesktopName: true,
    synopsis: 'Индустриальный тайкун: от пара до термояда', description: 'Индустриальный тайкун от N1ks Studio: заводы, конвейеры и железные дороги от эпохи пара до атома',
    maintainer: 'N1ks Studio <studio@n1ks.example>', vendor: 'N1ks Studio', desktop: { entry: { Name: 'OVERCLOCK', Comment: 'Индустриальный тайкун', StartupWMClass: 'OVERCLOCK' } },
  },
  appImage: { artifactName: 'OVERCLOCK-${version}-x86_64.${ext}' },
  pacman: { artifactName: 'overclock-${version}-1-x86_64.pacman', depends: ['gtk3', 'nss', 'alsa-lib', 'libxss', 'libxtst'] },
};
fs.writeFileSync(path.join(root, 'desktop', 'electron-builder.json'), JSON.stringify(config, null, 2));
const plats = (want.length ? want : ['linux', 'win']).map((p) => `--${p}`).join(' ');
sh(`npx electron-builder ${plats} --config desktop/electron-builder.json --publish never`);
// пакет Arch: fpm пишет xz — перепаковываем в zstd (.pkg.tar.zst, стандарт pacman)
const rel = path.join(root, 'release');
for (const f of fs.readdirSync(rel)) if (f.endsWith('.pacman')) {
  const out = f.replace(/\.pacman$/, '.pkg.tar.zst');
  // распаковка → однострочный pkgdesc (fpm склеивает synopsis и description через перевод строки) → новый .MTREE → zstd
  const tmp = path.join(rel, 'pkg-tmp'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp);
  sh(`bsdtar -xpf "release/${f}" -C "${tmp}"`);
  const pi = path.join(tmp, '.PKGINFO');
  fs.writeFileSync(pi, fs.readFileSync(pi, 'utf8').replace(/^pkgdesc = .*\n(?:[ \t].*\n)*/m, 'pkgdesc = OVERCLOCK — индустриальный тайкун от N1ks Studio: от пара до термояда\n'));
  const items = fs.readdirSync(tmp).filter((x) => x !== '.MTREE').join(' ');
  execSync(`LANG=C bsdtar -czf .MTREE --format=mtree --options='!all,use-set,type,uid,gid,mode,time,size,md5,sha256,link' ${items}`, { cwd: tmp, stdio: 'inherit' });
  execSync(`LANG=C bsdtar -cf - .MTREE ${items} | zstd -19 -T0 -q -f -o "${path.join(rel, out)}"`, { cwd: tmp, stdio: 'inherit', shell: '/bin/bash' });
  fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(path.join(rel, f));
}
console.log('\nГотово:'); for (const f of fs.readdirSync(path.join(root, 'release'))) if (/\.(exe|AppImage|zst)$/.test(f)) console.log(' ', f, (fs.statSync(path.join(root, 'release', f)).size / 1048576).toFixed(1), 'МБ');
