// Dipakai saat membangun di Linux/macOS (tanpa wine): pasang ikon & info versi ke METHA Penagihan.exe.
// Di Windows (GitHub Actions) electron-builder sudah melakukannya sendiri.
const path = require('path'), fs = require('fs');
exports.default = async function (ctx) {
  if (process.platform === 'win32' || ctx.electronPlatformName !== 'win32') return;
  const ResEdit = require('resedit');
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const ver = ctx.packager.appInfo.version;
  const pe = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(pe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const gid = groups.length ? groups[0].id : 1, lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, lang, ico.icons.map(i => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] || ResEdit.Resource.VersionInfo.createEmpty();
  const [a, b, c] = ver.split('.').map(n => parseInt(n, 10) || 0);
  vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'METHA Penagihan', ProductName: 'METHA Penagihan', CompanyName: 'CV. METHA',
    LegalCopyright: 'CV. METHA', OriginalFilename: 'METHA Penagihan.exe', InternalName: 'METHA Penagihan', FileVersion: ver, ProductVersion: ver,
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log('  • ikon & info versi dipasang ke', path.basename(exe));
};
