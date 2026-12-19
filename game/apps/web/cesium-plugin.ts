import { createReadStream, cpSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import type { Plugin } from 'vite';

/** The folders of Cesium's build the engine loads at run time (web workers, WASM, textures, earth-orientation data). */
const FOLDERS = ['Workers', 'ThirdParty', 'Assets'];
const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.xml': 'application/xml',
  '.css': 'text/css',
};

/**
 * Serves Cesium's run-time files from `/cesium/` in dev and preview, and copies them into the build's `cesium/` folder.
 * The page sets `CESIUM_BASE_URL` to that folder; nothing is fetched from Cesium's own servers.
 */
export function cesiumAssets(): Plugin {
  const root = join(dirname(createRequire(import.meta.url).resolve('cesium/package.json')), 'Build', 'Cesium');
  const serve = (req: { url?: string }, res: import('node:http').ServerResponse, next: () => void): void => {
    const rel = normalize(decodeURIComponent((req.url ?? '').split('?')[0]!)).replace(/^[/\\]+/, '');
    const file = join(root, rel);
    if (!FOLDERS.some((f) => rel.startsWith(`${f}/`) || rel.startsWith(`${f}\\`)) || !file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) return next();
    res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
    createReadStream(file).pipe(res);
  };
  let outDir = 'dist';
  let base = process.cwd();
  return {
    name: 'openworld-cesium-assets',
    configResolved(config) {
      outDir = config.build.outDir;
      base = config.root;
    },
    configureServer(server) {
      server.middlewares.use('/cesium', serve);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/cesium', serve);
    },
    closeBundle() {
      for (const folder of FOLDERS) cpSync(join(root, folder), join(base, outDir, 'cesium', folder), { recursive: true });
    },
  };
}
