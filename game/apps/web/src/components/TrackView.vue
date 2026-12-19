<script setup lang="ts">
defineProps<{ prompt: string; aheadMin: number }>();
</script>

<template>
  <div class="panel prompt-card" data-testid="track-prompt">
    {{ prompt }}
    <small>The yellow line is where it has been. It stopped at the bright dot. Pin where it will be in {{ aheadMin }} minutes.</small>
  </div>
</template>
