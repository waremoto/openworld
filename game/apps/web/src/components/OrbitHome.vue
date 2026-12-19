<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { fetchSatellites } from '../lib/orbits.ts';
import type { HomeSatellite } from '../lib/orbits.ts';
import { surfaceFailed, surfaceMode } from '../lib/settings.ts';
import GlobeSurface from './GlobeSurface.vue';
import MapSurface from './MapSurface.vue';

/** The home screen's background: the turning planet with its day and night line and satellites on real orbits. */
const satellites = ref<HomeSatellite[] | null>(null);
onMounted(async () => {
  try {
    satellites.value = await fetchSatellites();
  } catch {
    satellites.value = [];
  }
});
</script>

<template>
  <template v-if="satellites">
    <GlobeSurface v-if="surfaceMode === 'globe'" :key="'g'" mode="home" :locked="true" :satellites="satellites" @failed="surfaceFailed('globe', $event)" />
    <MapSurface v-else-if="surfaceMode === 'map'" :key="'m'" mode="home" :locked="true" :satellites="satellites" @failed="surfaceFailed('map', $event)" />
  </template>
</template>
