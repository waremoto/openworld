<script setup lang="ts">
defineEmits<{ back: [] }>();
</script>

<template>
  <div class="screen plain" data-testid="no-surface">
    <div class="panel">
      <h2>This device cannot draw the planet</h2>
      <p>OPENWORLD needs WebGL, and this browser did not give it one. Neither the 3D globe nor the light map can run here.</p>
      <p>Try another browser, switch on hardware acceleration, or open the game on another device.</p>
      <button class="btn" data-testid="no-surface-back" @click="$emit('back')">Back</button>
    </div>
  </div>
</template>
