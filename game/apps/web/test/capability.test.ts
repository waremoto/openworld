import { describe, expect, it } from 'vitest';
import { chooseSurface, detectEnv, isWeak } from '../src/lib/capability.ts';
import type { Env } from '../src/lib/capability.ts';
import { prefersReducedMotion, readSurfaceChoice, saveSurfaceChoice } from '../src/lib/settings.ts';

const strong: Env = { webgl2: true, webgl: true, cores: 8, memoryGb: 8, saveData: false };

describe('which guess surface a device gets', () => {
  it('auto: the Cesium globe on a strong device, the light map on a weak one', () => {
    expect(chooseSurface('auto', strong)).toBe('globe');
    expect(chooseSurface('auto', { ...strong, cores: 2 })).toBe('map');
    expect(chooseSurface('auto', { ...strong, memoryGb: 2 })).toBe('map');
    expect(chooseSurface('auto', { ...strong, saveData: true })).toBe('map');
    expect(isWeak(strong)).toBe(false);
  });

  it('settings win on a capable device: light on a strong one, globe on a weak one', () => {
    expect(chooseSurface('light', strong)).toBe('map');
    expect(chooseSurface('globe', { ...strong, cores: 2 })).toBe('globe');
  });

  it('without WebGL 2 the globe falls back to the light map, and without any WebGL there is none', () => {
    expect(chooseSurface('globe', { ...strong, webgl2: false })).toBe('map');
    expect(chooseSurface('auto', { ...strong, webgl2: false })).toBe('map');
    expect(chooseSurface('auto', { ...strong, webgl2: false, webgl: false })).toBe('none');
    expect(chooseSurface('light', { webgl2: false, webgl: false, cores: 8, saveData: false })).toBe('none');
  });

  it('reads a browser with no canvas context as having neither', () => {
    const win = { document: { createElement: () => ({ getContext: () => null }) }, navigator: { hardwareConcurrency: 4 } } as unknown as Window & typeof globalThis;
    expect(detectEnv(win)).toMatchObject({ webgl2: false, webgl: false, cores: 4, saveData: false });
    expect(chooseSurface('auto', detectEnv(win))).toBe('none');
  });
});

describe('settings', () => {
  const store = (initial: Record<string, string> = {}) => {
    const data = { ...initial };
    return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v), data };
  };

  it('the page address wins over what was saved, and a saved choice survives a reload', () => {
    expect(readSurfaceChoice('?surface=light', store({ 'ow.surface': 'globe' }))).toBe('light');
    expect(readSurfaceChoice('', store({ 'ow.surface': 'light' }))).toBe('light');
    expect(readSurfaceChoice('', store())).toBe('auto');
    expect(readSurfaceChoice('?surface=bogus', store())).toBe('auto');
    const s = store();
    saveSurfaceChoice('light', s);
    expect(readSurfaceChoice('', s)).toBe('light');
  });

  it('reduced motion follows the system setting unless the page address says otherwise', () => {
    const win = (matches: boolean) => ({ matchMedia: () => ({ matches }) }) as unknown as Pick<Window, 'matchMedia'>;
    expect(prefersReducedMotion('', win(true))).toBe(true);
    expect(prefersReducedMotion('', win(false))).toBe(false);
    expect(prefersReducedMotion('?motion=reduced', win(false))).toBe(true);
    expect(prefersReducedMotion('?motion=full', win(true))).toBe(false);
  });
});
