<template>
  <Modal v-model:open="open" :title="title" :subtitle="subtitle" icon="tune" :close-label="`Close ${title.toLowerCase()}`">
    <div class="mb-2 flex items-center justify-between gap-3">
      <h3 class="ui-row-title">{{ group }}</h3>
      <span v-if="draft.length" class="text-xs font-bold text-(--ui-accent)">{{ draft.length }} selected</span>
    </div>
    <div class="grid gap-2 sm:grid-cols-2">
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        class="group flex min-h-14 items-center gap-2 rounded-xl border border-(--ui-border) px-3 py-2 text-left text-sm font-semibold text-(--ui-muted) transition-colors duration-(--motion-feedback) hover:bg-(--ui-subtle) aria-pressed:border-(--brand-blue) aria-pressed:bg-(--ui-subtle) aria-pressed:text-(--ui-accent)"
        :aria-pressed="draft.includes(option.id)"
        @click="toggle(option.id)"
      >
        <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-(--ui-subtle) transition-colors duration-(--motion-feedback) group-aria-pressed:bg-(--brand-blue) group-aria-pressed:text-(--ui-on-primary)">
          <span class="material-symbols-outlined text-[21px]" aria-hidden="true">{{ option.icon }}</span>
        </span>
        <span class="min-w-0 flex-1 leading-tight">
          {{ option.label }}
          <span v-if="option.count != null" class="ui-meta mt-0.5 block">{{ option.count }} mapped</span>
        </span>
        <span class="material-symbols-outlined text-xl" aria-hidden="true">{{ draft.includes(option.id) ? 'check_circle' : 'radio_button_unchecked' }}</span>
      </button>
    </div>
    <template #footer>
      <div class="flex items-center justify-between gap-3">
        <button type="button" class="min-h-11 rounded-xl px-3 text-sm font-bold text-(--ui-muted) hover:bg-(--ui-subtle)" @click="draft = []">Clear all</button>
        <button type="button" class="ui-button-primary" @click="apply">Apply filters</button>
      </div>
    </template>
  </Modal>
</template>

<script setup>
import { ref, watch } from 'vue'
import Modal from './Modal.vue'

const props = defineProps({
  title: { type: String, required: true },
  subtitle: String,
  group: { type: String, required: true },
  options: { type: Array, required: true },
  selected: { type: Array, required: true }
})
const emit = defineEmits(['apply'])
const open = defineModel('open', { type: Boolean, required: true })
const draft = ref([])

watch(open, value => {
  if (value) draft.value = [...props.selected]
}, { immediate: true })

function toggle(id) {
  draft.value = draft.value.includes(id) ? draft.value.filter(item => item !== id) : [...draft.value, id]
}

function apply() {
  emit('apply', draft.value)
  open.value = false
}
</script>
