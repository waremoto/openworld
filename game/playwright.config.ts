import { defineConfig } from '@playwright/test';

/** Ports are off the dev defaults so the tests never collide with a server you are running. */
const SERVER_PORT = 18787;
const WEB_PORT = 15173;
const server = `http://127.0.0.1:${SERVER_PORT}`;
const web = `http://127.0.0.1:${WEB_PORT}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: web,
    headless: true,
    viewport: { width: 1280, height: 800 },
    // Headless Chromium draws WebGL in software (SwiftShader) when no GPU is there.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: [
    {
      command: 'npm run dev -w apps/server',
      url: `${server}/health`,
      env: { PORT: String(SERVER_PORT), BOT_SPEED: '0.02', AI_TAG: 'visible' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // The production build, so what the network check sees is what players get: Cesium in its own lazy chunk.
      command: 'npm run build -w apps/web && npm run preview -w apps/web',
      url: web,
      env: { OW_SERVER: server, OW_WEB_PORT: String(WEB_PORT) },
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
