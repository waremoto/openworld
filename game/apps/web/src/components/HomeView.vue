<script setup lang="ts">
defineEmits<{ play: [options: { bots: number }] }>();
</script>

<template>
  <div class="screen home">
    <h1>OPENWORLD</h1>
    <p>Look. Drop a pin. Five rounds, 5000 points each.</p>
    <div class="actions">
      <button class="btn" data-testid="play-classic" @click="$emit('play', { bots: 0 })">Play Classic</button>
      <button class="btn ghost" data-testid="play-bot" @click="$emit('play', { bots: 1 })">Play vs bot</button>
    </div>
  </div>
</template>
