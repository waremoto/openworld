<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { LatLon } from '@openworld/core';
import type { Descent, Globe } from '@openworld/gev-kit/globe';
import { BASEMAP_BASE, CESIUM_BASE, DESCENT_SECONDS } from '../lib/surface.ts';
import type { Point, Reveal } from '../lib/surface.ts';
import { marksAt, orbitLine } from '../lib/orbits.ts';
import type { HomeSatellite } from '../lib/orbits.ts';
import { subsolarPoint } from '../lib/sun.ts';

const props = defineProps<{ mode: 'home' | 'play'; locked: boolean; satellites?: HomeSatellite[] }>();
const emit = defineEmits<{ pin: [pin: Point]; ready: []; failed: [reason: string] }>();

/** On the home screen the world runs this many times faster than the clock, so the day line and the satellites visibly move. */
const HOME_SPEED = 60;

const stage = ref<HTMLDivElement>();
const credit = ref<HTMLDivElement>();
const state = ref<'loading' | 'ready'>('loading');
const descent = ref<'idle' | 'flying' | 'done'>('idle');
const centreText = ref('');
let globe: Globe | undefined;
let current: Descent | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let gone = false;

const toPoint = (p: { lat: number; lon: number } | null): Point | null => (p ? { lat: p.lat, lon: p.lon } : null);

onMounted(async () => {
  try {
    const { createGlobe } = await import('@openworld/gev-kit/globe');
    const made = await createGlobe({
      container: stage.value!,
      creditContainer: credit.value!,
      cesiumBase: CESIUM_BASE,
      basemapBase: BASEMAP_BASE,
      clockMultiplier: props.mode === 'home' ? HOME_SPEED : 1,
    });
    if (gone) return made.destroy();
    globe = made;
    const sun = subsolarPoint(Date.now());
    globe.onPick((p) => {
      if (props.locked || props.mode !== 'play') return;
      globe!.setPin(p);
      emit('pin', { lat: p.lat, lon: p.lon });
    });
    if (props.mode === 'home') startHome(sun.lon);
    else globe.jumpTo({ lat: 15, lon: sun.lon }, 17_500);
    state.value = 'ready';
    emit('ready');
  } catch (error) {
    emit('failed', (error as Error).message);
  }
});

function startHome(lon: number): void {
  const g = globe!;
  g.jumpTo({ lat: 18, lon }, 19_500);
  g.spin(4);
  const t0 = performance.now();
  const start = Date.now();
  const sats = props.satellites ?? [];
  const lineFor = sats.find((s) => /ZARYA/i.test(s.name)) ?? sats[0];
  if (lineFor) g.setOrbitLine(orbitLine(lineFor, start));
  const tick = (): void => g.setSatellites(marksAt(sats, start + (performance.now() - t0) * HOME_SPEED));
  tick();
  timer = setInterval(tick, 200);
}

onBeforeUnmount(() => {
  gone = true;
  if (timer) clearInterval(timer);
  globe?.destroy();
});

defineExpose({
  clearPin: () => globe?.setPin(null),
  setTrack(points: readonly LatLon[] | null) {
    globe?.setTrack(points);
    const last = points?.at(-1);
    if (last) globe?.jumpTo({ lat: last[0], lon: last[1] }, 14_000);
  },
  async reveal(r: Reveal) {
    if (!globe) return;
    descent.value = 'flying';
    globe.setAnswer(r.answer, r.path);
    current = globe.descend(r.guess, r.answer, { seconds: DESCENT_SECONDS, reduced: r.reduced });
    await current.done;
    const c = toPoint(globe.centre());
    centreText.value = c ? `${c.lat.toFixed(4)},${c.lon.toFixed(4)}` : '';
    descent.value = 'done';
  },
  skip: () => current?.skip(),
  clearReveal() {
    globe?.clearReveal();
    descent.value = 'idle';
    centreText.value = '';
  },
  centre: () => toPoint(globe?.centre() ?? null),
});
</script>

<template>
  <div class="surface-host" data-testid="surface" data-surface="globe" :data-state="state" :data-descent="descent" :data-centre="centreText">
    <div ref="stage" class="surface-canvas" data-testid="guess-map"></div>
    <div ref="credit" class="cesium-credit"></div>
  </div>
</template>
