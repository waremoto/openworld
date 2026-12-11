import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

/** The stand-in server; Vite forwards the WebSocket and the image route so the page stays on one origin. */
const server = process.env.OW_SERVER ?? 'http://127.0.0.1:8787';

export default defineConfig({
  plugins: [vue()],
  // MapLibre starts its worker from its own module URL; pre-bundling moves that file and the worker fails to load.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.OW_WEB_PORT ?? 5173),
    proxy: {
      '/ws': { target: server, ws: true, changeOrigin: true },
      '/media': { target: server, changeOrigin: true },
    },
  },
  preview: { host: '127.0.0.1', port: Number(process.env.OW_WEB_PORT ?? 5173) },
});
