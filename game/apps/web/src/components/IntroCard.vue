<script setup lang="ts">
const GAMES: Record<string, { name: string; line: string }> = {
  classic: { name: 'Classic', line: 'Look. Drop a pin.' },
  country: { name: 'Country Rush', line: 'Name the country, fast.' },
  orbit: { name: 'Orbit Drop', line: 'Follow the track. Pin where it will be.' },
};
defineProps<{ game: string }>();
</script>

<template>
  <div class="intro" data-testid="intro-card" role="status">
    <div class="card">
      <h2>{{ GAMES[game]?.name ?? game }}</h2>
      <p>{{ GAMES[game]?.line }}</p>
    </div>
  </div>
</template>
