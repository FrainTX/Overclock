// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// electron-builder afterPack: ставим иконку и сведения о версии в OVERCLOCK.exe без wine (чистый JS, resedit).
const fs = require('node:fs');
const path = require('node:path');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const exePath = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'build', 'icon.ico')));
  const groups = res.entries.filter((e) => e.type === 14);
  const g = groups[0];
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g ? g.id : 1, g ? g.lang : 1033, ico.icons.map((i) => i.data));
  const v = ctx.packager.appInfo.version.split('.').map(Number);
  const vis = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const vi = vis[0] ?? ResEdit.Resource.VersionInfo.createEmpty();
  const lang = vi.getAllLanguagesForStringValues()[0] ?? { lang: 1033, codepage: 1200 };
  vi.setFileVersion(v[0], v[1], v[2], 0, lang.lang); vi.setProductVersion(v[0], v[1], v[2], 0, lang.lang);
  vi.setStringValues(lang, { ProductName: 'OVERCLOCK', FileDescription: 'OVERCLOCK', CompanyName: 'N1ks Studio', LegalCopyright: '© 2026 N1ks Studio', OriginalFilename: 'OVERCLOCK.exe', InternalName: 'OVERCLOCK', FileVersion: ctx.packager.appInfo.version, ProductVersion: ctx.packager.appInfo.version });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • afterPack: иконка и версия записаны в', path.basename(exePath));
};
