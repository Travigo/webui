<template>
  <section class="px-4 py-6 text-center sm:px-5 sm:py-8">
    <span class="ui-icon" aria-hidden="true">
      <span class="material-symbols-outlined text-[23px]">{{ icon }}</span>
    </span>
    <h2 class="ui-section-title mt-3">{{ title }}</h2>
    <p v-if="message" class="ui-body mx-auto mt-1 max-w-md">{{ message }}</p>
    <div v-if="$slots.default" class="mt-4 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineProps({
  icon: { type: String, required: true },
  title: { type: String, required: true },
  message: String
})
</script>
