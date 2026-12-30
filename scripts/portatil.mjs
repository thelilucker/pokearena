// Monta PokeArena-portatil.zip: o Electron oficial, a janela (portatil/) e o jogo (dist/).
//   npm run build && npm run portatil
// O GitHub faz o mesmo e publica a release quando recebe uma tag v* (.github/workflows/release.yml).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { unzipSync, zipSync } from 'fflate';
import { Data, NtExecutable, NtExecutableResource, Resource } from 'resedit';

// ao trocar a versão, copie a soma de SHASUMS256.txt, na página dela
const ELECTRON = '45.8.2', SHA256 = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3';
const OUT = 'PokeArena-portatil.zip', APP = 'PokeArena/resources/app/';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
if (!existsSync('dist/index.html')) throw new Error('Rode npm run build antes');

async function motor() {
  const file = `node_modules/.cache/electron-${ELECTRON}.zip`, good = (data) => createHash('sha256').update(data).digest('hex') === SHA256;
  if (existsSync(file)) { const data = readFileSync(file); if (good(data)) return data; }
  const res = await fetch(`https://github.com/electron/electron/releases/download/v${ELECTRON}/electron-v${ELECTRON}-win32-x64.zip`);
  if (!res.ok) throw new Error(`Electron: ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (!good(data)) throw new Error('Electron: o arquivo não confere');
  mkdirSync('node_modules/.cache', { recursive: true });
  writeFileSync(file, data);
  return data;
}

// nome, versão e ícone do programa
function brand(data) {
  const exe = NtExecutable.from(data), res = NtExecutableResource.from(exe), lang = 1033;
  const info = Resource.VersionInfo.fromEntries(res.entries)[0], v = [...version.split('.').map(Number), 0];
  info.setFileVersion(...v, lang);
  info.setProductVersion(...v, lang);
  info.setStringValues({ lang, codepage: 1200 }, {
    CompanyName: 'Projeto de fã', FileDescription: 'PokéArena', ProductName: 'PokéArena', InternalName: 'PokeArena',
    OriginalFilename: 'PokeArena.exe', LegalCopyright: 'Sem fins comerciais. Motor: Electron',
  });
  info.outputToResourceEntries(res.entries);
  const icon = Data.IconFile.from(readFileSync('portatil/jogo.ico'));
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, lang, icon.icons.map((i) => i.data));
  res.outputResource(exe);
  return new Uint8Array(exe.generate());
}

const files = {}, RENAME = { LICENSE: 'LICENCA-motor.txt', 'LICENSES.chromium.html': 'LICENCAS-chromium.html' };
for (const [name, data] of Object.entries(unzipSync(await motor()))) {
  if (name.endsWith('/') || name === 'resources/default_app.asar' || (name.startsWith('locales/') && !/(pt-BR|en-US)\.pak$/.test(name))) continue;
  if (name === 'electron.exe') files['PokeArena/PokeArena.exe'] = brand(data);
  else files[`PokeArena/${RENAME[name] || name}`] = data;
}
files['PokeArena/LEIA-ME.txt'] = readFileSync('portatil/LEIA-ME.txt');
files[`${APP}main.js`] = readFileSync('portatil/main.js');
files[`${APP}package.json`] = Buffer.from(JSON.stringify({ name: 'pokearena', productName: 'PokéArena', version, main: 'main.js', private: true }));
for (const f of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!f.isFile() || /\.woff$|^sw\.js$/.test(f.name)) continue;
  const path = `${f.parentPath}/${f.name}`.replaceAll('\\', '/'), data = readFileSync(path);
  files[`${APP}jogo/${path.slice(5)}`] = /\.(mp3|webp|png|woff2)$/.test(path) ? [data, { level: 0 }] : data;
}
const zip = zipSync(files, { level: 6 });
writeFileSync(OUT, zip);
console.log(`${OUT} ${version}: ${Object.keys(files).length} arquivos, ${Math.round(zip.length / 2 ** 20)} MB`);
