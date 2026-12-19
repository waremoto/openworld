import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OrbitsResponseSchema } from '@openworld/proto';
import { startServer } from '../src/index.ts';
import { loadOrbits } from '../src/orbits.ts';

describe('element sets for the home screen', () => {
  it('GET /api/orbits serves valid home satellites, and none of them is in the Orbit Drop pool', async () => {
    const server = await startServer();
    try {
      const res = await fetch(`${server.url}/api/orbits`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/json');
      const body = OrbitsResponseSchema.parse(await res.json());
      expect(body.satellites.length).toBeGreaterThanOrEqual(10);
      const { drop } = loadOrbits();
      const text = JSON.stringify(body);
      for (const s of drop) {
        for (const secret of [s.name, s.line1, s.line2, String(s.catalogNumber), s.id]) expect(text, `${s.name}: ${secret}`).not.toContain(secret);
      }
    } finally {
      await server.close();
    }
  });

  it('does not serve the data file itself', async () => {
    const server = await startServer();
    try {
      for (const path of ['/data/orbits.json', '/orbits.json', '/api/orbits.json', '/api/drop']) {
        expect((await fetch(`${server.url}${path}`)).status, path).toBe(404);
      }
    } finally {
      await server.close();
    }
  });

  it('refuses a data file whose home satellites are also in the Orbit Drop pool', () => {
    const line1 = '1 25544U 98067A   26347.83891784  .00004977  00000+0  95561-4 0  9996';
    const line2 = '2 25544  51.6312 130.9590 0007120 126.1271 234.0378 15.49864811599600';
    const sat = { id: 'x', name: 'ISS', catalogNumber: 25544, line1, line2 };
    const dir = mkdtempSync(join(tmpdir(), 'orbits-'));
    const file = join(dir, 'orbits.json');
    writeFileSync(file, JSON.stringify({ attribution: 'a', drop: [sat], home: [{ ...sat, id: 'y' }] }));
    expect(() => loadOrbits(file)).toThrow(/also in the Orbit Drop pool/);
  });
});
