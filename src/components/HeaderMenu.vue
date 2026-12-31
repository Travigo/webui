<template>
  <div ref="menu" class="relative" @keydown.esc="close">
    <button
      ref="trigger"
      type="button"
      class="flex size-11 items-center justify-center rounded-full text-(--ui-muted) transition-colors duration-(--motion-feedback) hover:bg-(--ui-subtle) hover:text-(--ui-accent)"
      :title="label"
      :aria-label="label"
      :aria-expanded="open"
      @click="open = !open"
    >
      <slot name="trigger" />
    </button>

    <Transition name="ui-menu">
      <div
        v-if="open"
        class="ui-panel absolute right-0 top-full z-50 mt-1 max-h-[calc(100dvh-9rem)] max-w-[calc(100vw-2rem)] overflow-y-auto p-1.5"
        @click="close"
      >
        <slot />
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

defineProps({ label: { type: String, required: true } })
const open = ref(false)
const menu = ref(null)
const trigger = ref(null)

function close() {
  if (!open.value) return
  open.value = false
  trigger.value.focus()
}

function closeOutside(event) {
  if (!menu.value.contains(event.target)) open.value = false
}

onMounted(() => {
  document.addEventListener('click', closeOutside, true)
  document.addEventListener('focusin', closeOutside)
})
onUnmounted(() => {
  document.removeEventListener('click', closeOutside, true)
  document.removeEventListener('focusin', closeOutside)
})
</script>
