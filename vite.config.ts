import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// base './' — сборку можно положить в любую папку на сервере.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1200, target: 'es2022' },
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
