import { test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const WORKSPACES = [
  'packages/core',
  'packages/proto',
  'apps/server',
  'apps/web',
  'apps/bots',
  'apps/ingest',
];

test('root package declares the six npm workspaces on Node 24', () => {
  const pkgPath = join(root, 'package.json');
  expect(existsSync(pkgPath), 'game/package.json exists').toBe(true);
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  for (const ws of WORKSPACES) {
    expect(pkg.workspaces ?? [], `workspace ${ws} is declared`).toContain(ws);
  }
  expect(pkg.engines?.node ?? '', 'engines.node targets Node 24').toMatch(/24/);
  expect(pkg.scripts?.test, 'a test script exists').toBeTruthy();
});

test('every workspace has a package.json named @openworld/<dir>', () => {
  for (const ws of WORKSPACES) {
    const p = join(root, ws, 'package.json');
    expect(existsSync(p), `${ws}/package.json exists`).toBe(true);
    const pkg = JSON.parse(readFileSync(p, 'utf8'));
    expect(pkg.name).toBe(`@openworld/${ws.split('/')[1]}`);
  }
});
