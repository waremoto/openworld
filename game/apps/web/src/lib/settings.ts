import { computed, ref } from 'vue';
import { chooseSurface, detectEnv } from './capability.ts';
import type { Env, SurfaceChoice, SurfaceMode } from './capability.ts';

const KEY = 'ow.surface';

/** The player's choice of guess surface: the page address wins (`?surface=light`), then what settings saved. */
export function readSurfaceChoice(search = globalThis.location?.search ?? '', storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): SurfaceChoice {
  const asked = new URLSearchParams(search).get('surface');
  if (asked === 'light' || asked === 'globe' || asked === 'auto') return asked;
  const saved = storage?.getItem(KEY);
  return saved === 'light' || saved === 'globe' ? saved : 'auto';
}

export function saveSurfaceChoice(choice: SurfaceChoice, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  storage?.setItem(KEY, choice);
}

/** Reduced motion: the system setting, or `?motion=reduced` for a person who wants it on this page only. */
export function prefersReducedMotion(search = globalThis.location?.search ?? '', win: Pick<Window, 'matchMedia'> | undefined = globalThis.window): boolean {
  const asked = new URLSearchParams(search).get('motion');
  if (asked === 'reduced') return true;
  if (asked === 'full') return false;
  return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

// ---- the app's live settings: one place every screen reads -----------------------------------------------------------

export const surfaceChoice = ref<SurfaceChoice>('auto');
/** Set when the chosen surface failed to start on this device, so the next lighter one is used. */
const failed = ref<SurfaceMode[]>([]);
let env: Env | undefined;

export function startSettings(): void {
  surfaceChoice.value = readSurfaceChoice();
  failed.value = [];
  env = detectEnv();
}

/** The guess surface in use: the chosen one, unless it failed to start, then the next lighter one, then none. */
export const surfaceMode = computed<SurfaceMode>(() => {
  const wanted = chooseSurface(surfaceChoice.value, env ?? (env = detectEnv()));
  if (wanted === 'globe' && failed.value.includes('globe')) return failed.value.includes('map') ? 'none' : 'map';
  if (wanted === 'map' && failed.value.includes('map')) return 'none';
  return wanted;
});

export function surfaceFailed(mode: SurfaceMode, reason = ''): void {
  console.warn(`the ${mode} surface could not start${reason ? `: ${reason}` : ''}`);
  if (!failed.value.includes(mode)) failed.value = [...failed.value, mode];
}

export function setSurfaceChoice(choice: SurfaceChoice): void {
  surfaceChoice.value = choice;
  failed.value = [];
  saveSurfaceChoice(choice);
}
