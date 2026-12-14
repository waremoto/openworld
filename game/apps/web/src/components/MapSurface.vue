<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { LatLon } from '@openworld/core';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { mapStyle } from '../lib/mapStyle.ts';
import { DESCENT_SECONDS, arcPoints } from '../lib/surface.ts';
import type { Point, Reveal } from '../lib/surface.ts';
import { marksAt } from '../lib/orbits.ts';
import type { HomeSatellite } from '../lib/orbits.ts';
import { nightRing, subsolarPoint } from '../lib/sun.ts';

const props = defineProps<{ mode: 'home' | 'play'; locked: boolean; satellites?: HomeSatellite[] }>();
const emit = defineEmits<{ pin: [pin: Point]; ready: []; failed: [reason: string] }>();

/** The home screen runs the world this many times faster than the clock. */
const HOME_SPEED = 60;
const el = ref<HTMLDivElement>();
const state = ref<'loading' | 'ready'>('loading');
const descent = ref<'idle' | 'flying' | 'done'>('idle');
const centreText = ref('');
let map: MapLibreMap | undefined;
let lib: typeof import('maplibre-gl') | undefined;
let pin: Marker | undefined;
let answerPin: Marker | undefined;
let frame = 0;
let skipNow: (() => void) | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let gone = false;

const marker = (cls: string, at: Point): Marker => {
  const dot = document.createElement('div');
  dot.className = cls;
  return new lib!.Marker({ element: dot }).setLngLat([at.lon, at.lat]).addTo(map!);
};
const line = (coords: [number, number][]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: coords } });
const source = (id: string): GeoJSONSource | undefined => map?.getSource(id) as GeoJSONSource | undefined;
const empty = { type: 'FeatureCollection' as const, features: [] };

onMounted(async () => {
  try {
    lib = await import('maplibre-gl');
    // The build moves MapLibre's code into a chunk; its worker is a file of its own, found by this address instead.
    lib.setWorkerUrl(new URL(workerUrl, location.href).href);
    const sun = subsolarPoint(Date.now());
    map = new lib.Map({
      container: el.value!,
      style: { ...mapStyle, projection: { type: 'globe' } },
      center: [sun.lon, props.mode === 'home' ? 18 : 15],
      zoom: props.mode === 'home' ? 1.6 : 1.2,
      attributionControl: false,
      renderWorldCopies: false,
    });
    if (props.mode === 'play') map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      if (gone) return;
      for (const id of ['track', 'arc', 'path', 'night', 'sats']) map!.addSource(id, { type: 'geojson', data: empty });
      map!.addLayer({ id: 'night', type: 'fill', source: 'night', paint: { 'fill-color': '#05080F', 'fill-opacity': 0.55 } });
      map!.addLayer({ id: 'track', type: 'line', source: 'track', paint: { 'line-color': '#FFD60A', 'line-width': 4 } });
      map!.addLayer({ id: 'path', type: 'line', source: 'path', paint: { 'line-color': '#FFD60A', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
      map!.addLayer({ id: 'arc', type: 'line', source: 'arc', paint: { 'line-color': '#FF5A1F', 'line-width': 3.5 } });
      map!.addLayer({ id: 'sats', type: 'circle', source: 'sats', paint: { 'circle-radius': ['case', ['get', 'hot'], 6, 3.5], 'circle-color': ['case', ['get', 'hot'], '#FFD60A', '#00E5D6'] } });
      if (props.mode === 'home') startHome();
      state.value = 'ready';
      emit('ready');
    });
    map.on('click', (e) => {
      if (props.locked || props.mode !== 'play') return;
      const { lat, lng } = e.lngLat.wrap();
      pin?.remove();
      pin = marker('pin', { lat, lon: lng });
      emit('pin', { lat, lon: lng });
    });
    map.on('error', (e) => {
      if (state.value === 'loading') emit('failed', String(e.error?.message ?? 'map error'));
    });
  } catch (error) {
    emit('failed', (error as Error).message);
  }
});

function startHome(): void {
  const t0 = performance.now();
  const start = Date.now();
  const sats = props.satellites ?? [];
  const spin = (): void => {
    const c = map!.getCenter();
    map!.setCenter([c.lng + 0.08, c.lat]);
    frame = requestAnimationFrame(spin);
  };
  frame = requestAnimationFrame(spin);
  const tick = (): void => {
    const ms = start + (performance.now() - t0) * HOME_SPEED;
    source('night')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [nightRing(ms)] } });
    source('sats')?.setData({
      type: 'FeatureCollection',
      features: marksAt(sats, ms).map((m) => ({ type: 'Feature' as const, properties: { hot: m.highlight }, geometry: { type: 'Point' as const, coordinates: [m.lon, m.lat] } })),
    });
  };
  tick();
  timer = setInterval(tick, 500);
}

onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(frame);
  if (timer) clearInterval(timer);
  map?.remove();
});

const centre = (): Point | null => {
  const c = map?.getCenter();
  return c ? { lat: c.lat, lon: c.lng } : null;
};

defineExpose({
  clearPin() {
    pin?.remove();
    pin = undefined;
  },
  setTrack(points: readonly LatLon[] | null) {
    source('track')?.setData(points && points.length > 1 ? line(points.map(([lat, lon]) => [lon, lat])) : empty);
    const last = points?.at(-1);
    if (last) map?.jumpTo({ center: [last[1], last[0]], zoom: 1.5 });
  },
  reveal(r: Reveal): Promise<void> {
    descent.value = 'flying';
    answerPin?.remove();
    answerPin = marker('pin answer-pin', r.answer);
    if (r.path && r.path.length > 1) source('path')?.setData(line(r.path.map(([lat, lon]) => [lon, lat])));
    const arc = r.guess ? arcPoints(r.guess, r.answer) : [];
    const from = r.guess ?? r.answer;
    return new Promise<void>((resolve) => {
      const finish = (): void => {
        cancelAnimationFrame(frame);
        skipNow = undefined;
        map?.jumpTo({ center: [r.answer.lon, r.answer.lat], zoom: 3.4 });
        if (arc.length) source('arc')?.setData(line(arc));
        const c = centre();
        centreText.value = c ? `${c.lat.toFixed(4)},${c.lon.toFixed(4)}` : '';
        descent.value = 'done';
        resolve();
      };
      skipNow = finish;
      if (r.reduced) return finish();
      const t0 = performance.now();
      const step = (): void => {
        const t = Math.min(1, (performance.now() - t0) / (DESCENT_SECONDS * 1000));
        const e = t * t * (3 - 2 * t);
        const at = arc.length ? arc[Math.min(arc.length - 1, Math.round(e * (arc.length - 1)))]! : [from.lon, from.lat];
        map?.jumpTo({ center: [at[0], at[1]], zoom: 1.6 + 1.8 * e });
        if (arc.length) source('arc')?.setData(line(arc.slice(0, Math.max(2, Math.round(e * (arc.length - 1)) + 1))));
        if (t >= 1) finish();
        else frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
  },
  skip: () => skipNow?.(),
  clearReveal() {
    cancelAnimationFrame(frame);
    answerPin?.remove();
    answerPin = undefined;
    source('arc')?.setData(empty);
    source('path')?.setData(empty);
    descent.value = 'idle';
    centreText.value = '';
  },
  centre,
});
</script>

<template>
  <div class="surface-host" data-testid="surface" data-surface="map" :data-state="state" :data-descent="descent" :data-centre="centreText">
    <div ref="el" class="surface-canvas" data-testid="guess-map"></div>
  </div>
</template>
