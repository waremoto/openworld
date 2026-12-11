<script setup lang="ts">
import type { ServerMessage } from '@openworld/proto';

type Standing = Extract<ServerMessage, { t: 'match_end' }>['standings'][number];
defineProps<{ total: number; standings: Standing[]; playerId: string }>();
defineEmits<{ again: [] }>();
</script>

<template>
  <div class="screen final" data-testid="final-view">
    <div class="hud"><span>Match complete</span></div>
    <div class="total" data-testid="final-total">{{ total }}</div>
    <div class="answer">points out of 25000</div>
    <table class="rows">
      <tbody>
        <tr v-for="(s, i) in standings" :key="s.id" data-testid="final-row">
          <td>{{ i + 1 }}. {{ s.name }}<span v-if="s.id === playerId"> (you)</span><span v-if="s.aiTag" class="ai-tag" data-testid="ai-tag">AI</span></td>
          <td class="num">{{ s.total }}</td>
        </tr>
      </tbody>
    </table>
    <button class="btn" data-testid="play-again" @click="$emit('again')">Play again</button>
  </div>
</template>
