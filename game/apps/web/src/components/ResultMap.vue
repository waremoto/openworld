<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { mapStyle } from '../lib/mapStyle.ts';

const props = defineProps<{ answer: { lat: number; lon: number }; guess: { lat: number; lon: number } | null }>();

const el = ref<HTMLDivElement>();
const lineReady = ref(false);
let map: MapLibreMap | undefined;

onMounted(async () => {
  const lib = await import('maplibre-gl');
  const a: [number, number] = [props.answer.lon, props.answer.lat];
  map = new lib.Map({ container: el.value!, style: mapStyle, center: a, zoom: 2, attributionControl: false, renderWorldCopies: false });
  const pin = (lngLat: [number, number], cls: string) => {
    const dot = document.createElement('div');
    dot.className = cls;
    new lib.Marker({ element: dot }).setLngLat(lngLat).addTo(map!);
  };
  map.on('load', () => {
    pin(a, 'pin answer-pin');
    if (props.guess) {
      const g: [number, number] = [props.guess.lon, props.guess.lat];
      pin(g, 'pin');
      map!.addSource('guess-line', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [g, a] } } });
      map!.addLayer({ id: 'guess-line', type: 'line', source: 'guess-line', paint: { 'line-color': '#ff5a1f', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
      map!.fitBounds(new lib.LngLatBounds(g, a), { padding: 70, maxZoom: 6, duration: 0 });
    }
    lineReady.value = true;
  });
});
onBeforeUnmount(() => map?.remove());
</script>

<template>
  <div ref="el" class="map" data-testid="result-map" :data-line-ready="lineReady ? 'true' : 'false'" :data-has-line="guess ? 'true' : 'false'"></div>
</template>
