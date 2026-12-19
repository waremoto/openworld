/** Which guess surface a device gets: the Cesium globe, the light MapLibre globe, or a plain message. */
export type SurfaceChoice = 'auto' | 'globe' | 'light';
export type SurfaceMode = 'globe' | 'map' | 'none';

export interface Env {
  webgl2: boolean;
  webgl: boolean;
  cores: number;
  /** Device memory in GB when the browser says; undefined when it does not. */
  memoryGb?: number;
  saveData: boolean;
}

/** A device is weak when it is short of cores or memory, or the user asked to save data. */
export function isWeak(env: Env): boolean {
  return env.cores <= 2 || (env.memoryGb !== undefined && env.memoryGb <= 2) || env.saveData;
}

export function chooseSurface(choice: SurfaceChoice, env: Env): SurfaceMode {
  if (!env.webgl && !env.webgl2) return 'none';
  if (choice === 'light') return 'map';
  if (choice === 'globe') return env.webgl2 ? 'globe' : 'map';
  return !isWeak(env) && env.webgl2 ? 'globe' : 'map';
}

/** Reads the browser. A canvas that cannot give a WebGL context means the device can run neither surface. */
export function detectEnv(win: Window & typeof globalThis = window): Env {
  const probe = (kind: 'webgl2' | 'webgl'): boolean => {
    try {
      return !!win.document.createElement('canvas').getContext(kind);
    } catch {
      return false;
    }
  };
  const nav = win.navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return {
    webgl2: probe('webgl2'),
    webgl: probe('webgl'),
    cores: nav.hardwareConcurrency || 4,
    memoryGb: nav.deviceMemory,
    saveData: nav.connection?.saveData === true,
  };
}
