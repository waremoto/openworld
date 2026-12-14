<script setup lang="ts">
import { computed } from 'vue';
import type { ServerMessage } from '@openworld/proto';

type RoundResult = Extract<ServerMessage, { t: 'round_result' }>;

const props = defineProps<{ result: RoundResult; playerId: string; round: number; totalRounds: number; isLast: boolean; ended: boolean; flying?: boolean }>();
defineEmits<{ next: []; skip: [] }>();

const mine = computed(() => props.result.results.find((r) => r.playerId === props.playerId));
const rows = computed(() =>
  props.result.results.map((r) => {
    const player = props.result.players.find((p) => p.id === r.playerId);
    return { id: r.playerId, name: player?.name ?? 'Player', aiTag: player?.aiTag ?? false, score: r.score, total: r.total, you: r.playerId === props.playerId };
  }),
);
const distance = computed(() => (mine.value?.distanceKm == null ? null : Math.round(mine.value.distanceKm)));
const where = computed(() => {
  const a = props.result.answer;
  if (a.kind === 'place') return a.label ?? a.countryName ?? 'the answer';
  if (a.kind === 'country') return a.countryName;
  return 'the answer';
});
const isOrbit = computed(() => props.result.answer.kind === 'place' && props.result.answer.label !== undefined && props.result.answer.country === undefined);
</script>

<template>
  <div class="panel result-card" data-testid="result-view">
    <template v-if="flying">
      <div class="answer" data-testid="descending">Descending to the answer&hellip;</div>
      <button class="btn small ghost" data-testid="skip-descent" @click="$emit('skip')">Skip</button>
    </template>
    <template v-else>
      <div class="points" data-testid="result-points">{{ mine?.score ?? 0 }} <small>POINTS</small></div>
      <div class="answer">
        <span v-if="distance !== null" data-testid="result-distance">{{ distance.toLocaleString('en') }} km away &middot; </span>
        {{ isOrbit ? 'It was' : 'It was in' }} <b data-testid="answer-country">{{ where }}</b>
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
      <div class="credit" data-testid="result-credit">{{ result.answer.attribution }} &middot; {{ result.answer.licence }}</div>
      <button class="btn" data-testid="next-round" @click="$emit('next')">{{ isLast ? 'See total' : 'Next round' }}</button>
    </template>
  </div>
</template>
