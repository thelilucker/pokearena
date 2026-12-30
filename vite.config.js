import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Assinatura do código: na partida online, os dois PCs precisam do mesmo jogo.
// Ignora o fim de linha, que muda entre o Windows e o servidor que publica o site.
function build() {
  const hash = createHash('sha1');
  const files = readdirSync('src', { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.js')).sort();
  for (const f of files) hash.update(f).update(readFileSync(`src/${f}`, 'utf8').replaceAll('\r', ''));
  return hash.digest('hex').slice(0, 10);
}

// Caminhos relativos: a mesma versão serve no GitHub Pages (numa subpasta) e no aplicativo portátil.
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(build()) } });
