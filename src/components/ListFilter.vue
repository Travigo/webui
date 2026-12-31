<template>
  <label class="flex min-w-0 items-center gap-2 rounded-xl border border-(--ui-border) bg-(--ui-panel) px-3 text-(--ui-muted) focus-within:outline-2 focus-within:outline-brand-blue">
    <span class="material-symbols-outlined text-xl" aria-hidden="true">search</span>
    <input v-model="query" type="search" :aria-label="label" :placeholder="placeholder || label"
      class="h-12 min-w-0 flex-1 border-0 bg-transparent px-0 text-base text-(--ui-text) placeholder:text-(--ui-muted) focus:ring-0 focus:outline-none sm:text-sm" />
  </label>
</template>

<script setup>
defineProps({ label: { type: String, required: true }, placeholder: String })
const query = defineModel({ type: String, required: true })
</script>
