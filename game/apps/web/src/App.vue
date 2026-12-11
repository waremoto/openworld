<script setup lang="ts">
import { useMatchStore } from './stores/match.ts';
import FinalView from './components/FinalView.vue';
import HomeView from './components/HomeView.vue';
import ResultView from './components/ResultView.vue';
import RoundView from './components/RoundView.vue';

const store = useMatchStore();
</script>

<template>
  <HomeView v-if="store.phase === 'home'" @play="store.play($event)" />
  <div v-else-if="store.phase === 'connecting'" class="screen home" data-testid="connecting"><p>Connecting…</p></div>
  <RoundView v-else-if="store.phase === 'round' || store.phase === 'waiting'" />
  <ResultView
    v-else-if="store.phase === 'result' && store.result"
    :result="store.result"
    :player-id="store.playerId"
    :round="store.round"
    :total-rounds="store.totalRounds"
    :is-last="store.isLastRound"
    :ended="store.ended"
    @next="store.next()"
  />
  <FinalView v-else-if="store.phase === 'final'" :total="store.myTotal" :standings="store.standings" :player-id="store.playerId" @again="store.reset()" />
  <div v-else class="screen home">
    <p class="error" data-testid="error">{{ store.error || 'Something went wrong.' }}</p>
    <button class="btn" @click="store.reset()">Back</button>
  </div>
</template>
