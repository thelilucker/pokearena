import { defineConfig } from 'vite';

// Caminhos relativos: a mesma versão serve no GitHub Pages (numa subpasta) e no aplicativo portátil.
export default defineConfig({ base: './' });
