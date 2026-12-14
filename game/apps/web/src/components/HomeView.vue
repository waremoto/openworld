<script setup lang="ts">
import { computed } from 'vue';
import { setSurfaceChoice, surfaceChoice, surfaceMode } from '../lib/settings.ts';
import type { SurfaceChoice } from '../lib/capability.ts';
import OrbitHome from './OrbitHome.vue';

defineEmits<{ play: [options: { bots: number; playlist: string[] }]; credits: [] }>();
const five = (game: string): string[] => Array.from({ length: 5 }, () => game);
const mode = computed(() => surfaceMode.value);
</script>

<template>
  <div class="screen home" data-testid="home-view">
    <OrbitHome />
    <div class="corner">
      <label class="chip" for="surface-setting">Map
        <select id="surface-setting" data-testid="surface-setting" :value="surfaceChoice" @change="setSurfaceChoice(($event.target as HTMLSelectElement).value as SurfaceChoice)">
          <option value="auto">Auto</option>
          <option value="globe">3D globe</option>
          <option value="light">Light map</option>
        </select>
      </label>
      <button class="btn small ghost" data-testid="open-credits" @click="$emit('credits')">Credits</button>
    </div>
    <div class="veil">
      <h1>OPENWORLD</h1>
      <p class="tagline">A party game played on a live planet. Look, pin, descend.</p>
      <p v-if="mode === 'none'" class="error" data-testid="no-webgl">No WebGL here: the planet cannot be drawn on this device.</p>
      <div class="actions">
        <button class="btn" data-testid="play-classic" @click="$emit('play', { bots: 0, playlist: five('classic') })">Play Classic</button>
        <button class="btn" data-testid="play-orbit" @click="$emit('play', { bots: 0, playlist: five('orbit') })">Play Orbit Drop</button>
        <button class="btn ghost" data-testid="play-country" @click="$emit('play', { bots: 0, playlist: five('country') })">Play Country Rush</button>
        <button class="btn ghost" data-testid="play-bot" @click="$emit('play', { bots: 1, playlist: five('classic') })">Play vs bot</button>
      </div>
    </div>
  </div>
</template>
