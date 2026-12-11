<script setup lang="ts">
import { useMatchStore } from '../stores/match.ts';
import GuessMap from './GuessMap.vue';

const store = useMatchStore();
</script>

<template>
  <div class="screen round">
    <div class="hud">
      <span>Classic Pin Drop</span>
      <span data-testid="round-counter">Round <b>{{ store.round }}</b> / {{ store.totalRounds }}</span>
    </div>
    <div class="stage">
      <div class="panel clue">
        <img :key="store.imageUrl" :src="store.imageUrl" alt="Where in the world is this?" data-testid="clue-image" />
      </div>
      <div class="guess-side">
        <div class="prompt">{{ store.prompt }}</div>
        <div class="panel map" data-testid="guess-map-panel">
          <GuessMap :locked="store.phase !== 'round'" @pin="store.setPin($event)" />
        </div>
        <button class="btn" data-testid="guess-button" :disabled="!store.canGuess" @click="store.submitGuess()">
          {{ store.phase === 'waiting' ? 'Waiting…' : 'Guess' }}
        </button>
      </div>
    </div>
  </div>
</template>
