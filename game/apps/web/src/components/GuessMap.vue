<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { mapStyle } from '../lib/mapStyle.ts';

const props = defineProps<{ locked: boolean }>();
const emit = defineEmits<{ pin: [pin: { lat: number; lon: number }] }>();

const el = ref<HTMLDivElement>();
let map: MapLibreMap | undefined;
let marker: Marker | undefined;
let lib: typeof import('maplibre-gl') | undefined;

onMounted(async () => {
  lib = await import('maplibre-gl');
  map = new lib.Map({ container: el.value!, style: mapStyle, center: [10, 25], zoom: 1.2, attributionControl: false, renderWorldCopies: false });
  map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
  map.on('click', (e) => {
    if (props.locked) return;
    const { lat, lng } = e.lngLat.wrap();
    if (!marker) {
      const dot = document.createElement('div');
      dot.className = 'pin';
      marker = new lib!.Marker({ element: dot }).setLngLat([lng, lat]).addTo(map!);
    } else {
      marker.setLngLat([lng, lat]);
    }
    emit('pin', { lat, lon: lng });
  });
});

watch(
  () => props.locked,
  () => {},
);
onBeforeUnmount(() => map?.remove());
</script>

<template>
  <div ref="el" class="map" data-testid="guess-map"></div>
</template>
