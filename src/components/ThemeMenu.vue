<template>
  <HeaderMenu label="Choose appearance">
    <template #trigger>
      <span class="material-symbols-outlined text-[22px]" aria-hidden="true">{{ selectedIcon }}</span>
    </template>

    <div class="w-48" role="group" aria-label="Appearance">
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        class="ui-menu-item"
        :aria-pressed="preference === option.value"
        @click="$emit('select', option.value)"
      >
        <span class="material-symbols-outlined" aria-hidden="true">{{ option.icon }}</span>
        {{ option.label }}
        <span v-if="preference === option.value" class="material-symbols-outlined ml-auto" aria-hidden="true">check</span>
      </button>
    </div>
  </HeaderMenu>
</template>

<script setup>
import { computed } from 'vue'
import HeaderMenu from '@/components/HeaderMenu.vue'

const props = defineProps({ preference: { type: String, required: true } })
defineEmits(['select'])

const options = [
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  { value: 'system', label: 'Follow system', icon: 'brightness_auto' }
]
const selectedIcon = computed(() => options.find(option => option.value === props.preference)?.icon)
</script>
