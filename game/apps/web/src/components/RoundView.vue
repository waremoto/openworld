<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useMatchStore } from '../stores/match.ts';
import { prefersReducedMotion, surfaceFailed, surfaceMode } from '../lib/settings.ts';
import type { SurfaceApi } from '../lib/surface.ts';
import CountryPicker from './CountryPicker.vue';
import GlobeSurface from './GlobeSurface.vue';
import IntroCard from './IntroCard.vue';
import MapSurface from './MapSurface.vue';
import NoSurface from './NoSurface.vue';
import ResultView from './ResultView.vue';
import TrackView from './TrackView.vue';

const store = useMatchStore();
const surface = ref<SurfaceApi>();
const ready = ref(false);
const flying = ref(false);
const reduced = prefersReducedMotion();

const needsMap = computed(() => store.inputKind !== 'country');
const titles: Record<string, string> = { classic: 'Classic Pin Drop', country: 'Country Rush', orbit: 'Orbit Drop' };
const showClue = computed(() => store.phase !== 'result' && store.phase !== 'intro');

/** Gets the surface ready for a round: clear the last reveal and pin, then draw the track if the round has one. */
function prepare(): void {
  const s = surface.value;
  if (!s || !ready.value) return;
  s.clearReveal();
  s.clearPin();
  s.setTrack(store.track);
}
watch([() => store.round, ready], async () => {
  await nextTick();
  prepare();
});

watch(
  () => store.phase,
  async (phase) => {
    if (phase !== 'result' || !store.result) return;
    const a = store.result.answer;
    if (!surface.value || a.kind !== 'place') return;
    const mine = store.myRow?.guess;
    flying.value = true;
    await surface.value.reveal({
      guess: mine?.kind === 'pin' ? { lat: mine.lat, lon: mine.lon } : null,
      answer: { lat: a.lat, lon: a.lon },
      path: a.path,
      reduced,
    });
    flying.value = false;
  },
);

function onFailed(reason: string): void {
  ready.value = false;
  surfaceFailed(surfaceMode.value, reason);
}
</script>

<template>
  <NoSurface v-if="needsMap && surfaceMode === 'none'" @back="store.reset()" />
  <div v-else class="screen round" :data-phase="store.phase" :data-game="store.minigameId">
    <template v-if="needsMap">
      <GlobeSurface v-if="surfaceMode === 'globe'" ref="surface" key="g" mode="play" :locked="store.phase !== 'round'" @pin="store.setPin($event)" @ready="ready = true" @failed="onFailed" />
      <MapSurface v-else ref="surface" key="m" mode="play" :locked="store.phase !== 'round'" @pin="store.setPin($event)" @ready="ready = true" @failed="onFailed" />
    </template>

    <div class="hud">
      <span class="chip">{{ titles[store.minigameId] ?? 'OPENWORLD' }}</span>
      <span class="chip" data-testid="round-counter">Round <b>{{ store.round }}</b> / {{ store.totalRounds }}</span>
    </div>

    <template v-if="showClue">
      <div v-if="store.clueKind === 'image'" class="panel clue-card">
        <img :key="store.imageUrl" :src="store.imageUrl" alt="Where in the world is this?" data-testid="clue-image" />
      </div>
      <TrackView v-else-if="store.clueKind === 'track'" :prompt="store.prompt" :ahead-min="store.aheadMin" />
      <CountryPicker v-if="store.inputKind === 'country'" :model-value="store.country" :locked="store.phase !== 'round'" @update:model-value="store.setCountry($event)" />
      <div v-else-if="store.clueKind === 'image'" class="chip" style="position: absolute; right: 12px; top: 56px; z-index: 3">{{ store.prompt }}</div>
      <div class="dock">
        <button class="btn" data-testid="guess-button" :disabled="!store.canGuess" @click="store.submitGuess()">{{ store.phase === 'waiting' ? 'Waiting…' : 'Guess' }}</button>
      </div>
    </template>

    <ResultView
      v-if="store.phase === 'result' && store.result"
      :result="store.result"
      :player-id="store.playerId"
      :round="store.round"
      :total-rounds="store.totalRounds"
      :is-last="store.isLastRound"
      :ended="store.ended"
      :flying="flying"
      @skip="surface?.skip()"
      @next="store.next()"
    />
    <IntroCard v-if="store.phase === 'intro'" :game="store.minigameId" />
  </div>
</template>
