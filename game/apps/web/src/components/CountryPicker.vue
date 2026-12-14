<script setup lang="ts">
import { COUNTRIES } from '@openworld/core';

defineProps<{ modelValue: string; locked: boolean }>();
defineEmits<{ 'update:modelValue': [code: string] }>();
const sorted = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));
</script>

<template>
  <div class="panel country-pick" data-testid="country-picker">
    <label for="country-select">Which country is this?</label>
    <select id="country-select" data-testid="country-select" :value="modelValue" :disabled="locked" @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)">
      <option value="">Choose a country</option>
      <option v-for="c in sorted" :key="c.code" :value="c.code">{{ c.name }}</option>
    </select>
  </div>
</template>
