<template>
  <button
    :type="type"
    class="inline-flex size-11 shrink-0 items-center justify-center bg-(--ui-subtle) text-(--ui-accent) transition duration-(--motion-feedback) enabled:hover:bg-brand-blue/20 motion-safe:enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 sm:size-10"
    :class="shapeClass"
    :disabled="disabled"
    :aria-label="label"
  >
    <span
      aria-hidden="true"
      class="material-symbols-outlined"
      :class="{ 'animate-spin': spinning }"
      :style="{ fontSize: `${iconSize}px`, lineHeight: 1 }"
    >
      {{ icon }}
    </span>
    <slot />
  </button>
</template>

<script>
export default {
  name: 'IconButton',
  props: {
    icon: {
      type: String,
      required: true
    },
    label: {
      type: String,
      required: true
    },
    type: {
      type: String,
      default: 'button'
    },
    shape: {
      type: String,
      default: 'square',
      validator: value => ['circle', 'square'].includes(value)
    },
    disabled: {
      type: Boolean,
      default: false
    },
    spinning: {
      type: Boolean,
      default: false
    },
    iconSize: {
      type: Number,
      default: 23
    }
  },
  computed: {
    shapeClass() {
      return this.shape === 'circle' ? 'rounded-full' : 'rounded-xl'
    }
  }
}
</script>
