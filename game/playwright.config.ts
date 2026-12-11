import { defineConfig } from '@playwright/test';

/** Ports are off the dev defaults so the tests never collide with a server you are running. */
const SERVER_PORT = 18787;
const WEB_PORT = 15173;
const server = `http://127.0.0.1:${SERVER_PORT}`;
const web = `http://127.0.0.1:${WEB_PORT}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: 'list',
  use: { baseURL: web, headless: true, viewport: { width: 1280, height: 800 } },
  webServer: [
    {
      command: 'npm run dev -w apps/server',
      url: `${server}/health`,
      env: { PORT: String(SERVER_PORT), BOT_SPEED: '0.02', AI_TAG: 'visible' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run dev -w apps/web',
      url: web,
      env: { OW_SERVER: server, OW_WEB_PORT: String(WEB_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
