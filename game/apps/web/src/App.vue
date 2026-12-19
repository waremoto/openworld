<script setup lang="ts">
import { computed, ref } from 'vue';
import { useMatchStore } from './stores/match.ts';
import CreditsView from './components/CreditsView.vue';
import FinalView from './components/FinalView.vue';
import HomeView from './components/HomeView.vue';
import RoundView from './components/RoundView.vue';

const store = useMatchStore();
const showCredits = ref(false);
const inMatch = computed(() => ['intro', 'round', 'waiting', 'result'].includes(store.phase));
</script>

<template>
  <HomeView v-if="store.phase === 'home'" @play="store.play($event)" @credits="showCredits = true" />
  <div v-else-if="store.phase === 'connecting'" class="screen plain" data-testid="connecting"><p class="panel" style="padding: 16px">Connecting…</p></div>
  <RoundView v-else-if="inMatch" />
  <FinalView
    v-else-if="store.phase === 'final'"
    :total="store.myTotal"
    :max="5000 * store.totalRounds"
    :standings="store.standings"
    :player-id="store.playerId"
    @again="store.reset()"
  />
  <div v-else class="screen plain">
    <p class="error" data-testid="error">{{ store.error || 'Something went wrong.' }}</p>
    <button class="btn" @click="store.reset()">Back</button>
  </div>
  <CreditsView v-if="showCredits" @close="showCredits = false" />
</template>
