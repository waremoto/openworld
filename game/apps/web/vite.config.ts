import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { cesiumAssets } from './cesium-plugin.ts';

/** The stand-in server; Vite forwards the WebSocket, the image route and the orbit route so the page stays on one origin. */
const server = process.env.OW_SERVER ?? 'http://127.0.0.1:8787';
const proxy = {
  '/ws': { target: server, ws: true, changeOrigin: true },
  '/media': { target: server, changeOrigin: true },
  '/api': { target: server, changeOrigin: true },
};

export default defineConfig({
  plugins: [vue(), cesiumAssets()],
  define: { CESIUM_BASE_URL: JSON.stringify('/cesium/') },
  // MapLibre starts its worker from its own module URL; pre-bundling moves that file and the worker fails to load.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  // The linked God's Eye View lives one level above game/.
  server: { host: '127.0.0.1', port: Number(process.env.OW_WEB_PORT ?? 5173), proxy, fs: { allow: ['../../../..'] } },
  preview: { host: '127.0.0.1', port: Number(process.env.OW_WEB_PORT ?? 5173), proxy },
  build: { chunkSizeWarningLimit: 6000 },
});
