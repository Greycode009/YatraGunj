import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const pkg = (name: string) => fileURLToPath(new URL(`../../packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Use the shared packages' TypeScript source directly: edits show up
      // instantly (hot reload) and no CommonJS/ESM mixing in the browser.
      '@autoride/types': pkg('types'),
      '@autoride/i18n': pkg('i18n'),
      '@autoride/api-client': pkg('api-client'),
    },
  },
  server: { port: 5173 },
  // Keep MapLibre out of dev pre-bundling: it loads its web worker from a file
  // next to itself, which pre-bundling would leave behind (see src/lib/map-style.ts).
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // The live-map chunk is ~1 MB (MapLibre) but is lazy-loaded only on /map.
  build: { chunkSizeWarningLimit: 1200 },
});
