// Вшивает значок ХОД и сведения о программе в базовый node.exe (до сборки pkg)
const fs = require('fs'), R = require('resedit');
const [,, src, dst, ico] = process.argv;
const exe = R.NtExecutable.from(fs.readFileSync(src));
const res = R.NtExecutableResource.from(exe);
const icons = R.Data.IconFile.from(fs.readFileSync(ico)).icons.map(i => i.data);
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, icons);
const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0];
const lang = { lang: 1033, codepage: 1200 };
vi.setStringValues(lang, { FileDescription: 'ХОД — шахматная школа', ProductName: 'ХОД', CompanyName: 'ХОД', OriginalFilename: 'HOD.exe', InternalName: 'HOD', LegalCopyright: '', FileVersion: '5.6.6', ProductVersion: '5.6.6' });
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(dst, Buffer.from(exe.generate()));
console.log('ok');
