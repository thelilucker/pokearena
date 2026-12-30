import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const filesIn = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(dir.length + 1)).sort();

// Assinatura do código: na partida online, os dois PCs precisam do mesmo jogo.
// Ignora o fim de linha, que muda entre o Windows e o servidor que publica o site.
function build() {
  const hash = createHash('sha1');
  for (const f of filesIn('src').filter((f) => f.endsWith('.js'))) hash.update(f).update(readFileSync(`src/${f}`, 'utf8').replaceAll('\r', ''));
  return hash.digest('hex').slice(0, 10);
}

// arquivos.json: tudo o que o botão Baixar guarda para jogar sem internet.
// Fontes .woff ficam de fora: os navegadores que rodam o jogo usam as .woff2.
function offlineList() {
  let out = 'dist';
  return {
    name: 'lista-offline',
    apply: 'build',
    configResolved(config) { out = config.build.outDir.replaceAll('\\', '/'); },
    closeBundle() {
      const all = createHash('sha1'), files = filesIn(out).filter((f) => !/(\.woff|\.txt|^sw\.js|^arquivos\.json)$/.test(f)).map((f) => {
        const data = readFileSync(`${out}/${f}`), hash = createHash('sha1').update(data).digest('hex').slice(0, 10);
        all.update(f).update(hash);
        return [f, data.length, hash];
      });
      writeFileSync(`${out}/arquivos.json`, JSON.stringify({ v: all.digest('hex').slice(0, 10), files }));
    },
  };
}

// Caminhos relativos: a mesma versão serve no GitHub Pages (numa subpasta) e no aplicativo portátil.
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(build()) }, plugins: [offlineList()] });
