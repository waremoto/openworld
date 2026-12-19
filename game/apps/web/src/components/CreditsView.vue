<script setup lang="ts">
import { CREDITS } from '../lib/credits.ts';
defineEmits<{ close: [] }>();
</script>

<template>
  <div class="screen plain" data-testid="credits-view" style="position: absolute; inset: 0; z-index: 20; background: var(--ow-bg)">
    <div class="panel">
      <h2>Credits</h2>
      <p>OPENWORLD stands on open data and open source. Every photograph also carries its author and licence at the reveal.</p>
      <ul>
        <li v-for="c in CREDITS" :key="c.name" data-testid="credit-row">
          <a :href="c.url" target="_blank" rel="noreferrer noopener">{{ c.name }}</a> &mdash; {{ c.what }} ({{ c.licence }})
        </li>
      </ul>
      <button class="btn ghost" data-testid="credits-close" @click="$emit('close')">Close</button>
    </div>
  </div>
</template>
