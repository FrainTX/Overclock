import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };

// base './' — сборку можно положить в любую папку на сервере.
export default defineConfig({
  base: './',
  // N1ks Engine — движок студии (engine/), игра подключает его как пакет
  resolve: { alias: { '@n1ks/engine': fileURLToPath(new URL('./engine/src/index.ts', import.meta.url)) } },
  build: { chunkSizeWarningLimit: 1200, target: 'es2022' },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
