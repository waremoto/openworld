<script setup lang="ts">
import { computed } from 'vue';
import type { ServerMessage } from '@openworld/proto';
import ResultMap from './ResultMap.vue';

type RoundResult = Extract<ServerMessage, { t: 'round_result' }>;

const props = defineProps<{ result: RoundResult; playerId: string; round: number; totalRounds: number; isLast: boolean; ended: boolean }>();
defineEmits<{ next: [] }>();

const mine = computed(() => props.result.results.find((r) => r.playerId === props.playerId));
const guess = computed(() => (mine.value?.guess?.kind === 'pin' ? { lat: mine.value.guess.lat, lon: mine.value.guess.lon } : null));
const rows = computed(() =>
  props.result.results.map((r) => {
    const player = props.result.players.find((p) => p.id === r.playerId);
    return { id: r.playerId, name: player?.name ?? 'Player', aiTag: player?.aiTag ?? false, score: r.score, total: r.total, you: r.playerId === props.playerId };
  }),
);
const distance = computed(() => (mine.value?.distanceKm == null ? null : Math.round(mine.value.distanceKm)));
</script>

<template>
  <div class="screen result" data-testid="result-view">
    <div class="hud">
      <span>Result</span>
      <span>Round <b>{{ round }}</b> / {{ totalRounds }}</span>
    </div>
    <div class="summary">
      <div class="points" data-testid="result-points">{{ mine?.score ?? 0 }} <small>POINTS</small></div>
      <div class="answer">
        <span v-if="distance !== null">{{ distance.toLocaleString('en') }} km away · </span>It was in
        <b data-testid="answer-country">{{ result.answer.countryName }}</b>
      </div>
    </div>
    <div class="panel map-wrap">
      <ResultMap :answer="result.answer" :guess="guess" />
    </div>
    <table class="rows">
      <tbody>
        <tr v-for="row in rows" :key="row.id" data-testid="result-row">
          <td>
            {{ row.name }}<span v-if="row.you"> (you)</span>
            <span v-if="row.aiTag" class="ai-tag" data-testid="ai-tag" title="This player is an AI bot">AI</span>
          </td>
          <td class="num">+{{ row.score }}</td>
          <td class="num">{{ row.total }}</td>
        </tr>
      </tbody>
    </table>
    <div class="credit">{{ result.answer.attribution }} · {{ result.answer.licence }}</div>
    <button class="btn" data-testid="next-round" @click="$emit('next')">{{ isLast ? 'See total' : 'Next round' }}</button>
  </div>
</template>
