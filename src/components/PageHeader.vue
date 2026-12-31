<template>
  <header :class="headerClass">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex min-w-0 items-start gap-3" :class="compact ? 'flex-1' : 'grow basis-48'">
        <span v-if="icon" class="ui-icon" aria-hidden="true">
          <span class="material-symbols-outlined text-[23px] leading-none">{{ icon }}</span>
        </span>

        <div class="min-w-0 self-center wrap-anywhere">
          <slot name="meta"></slot>

          <p v-if="eyebrow" class="ui-eyebrow">
            {{ eyebrow }}
          </p>

          <h1 :class="[titleClass, { 'mt-1': eyebrow }]">
            <slot name="title">{{ title }}</slot>
          </h1>

          <p v-if="subtitle || $slots.subtitle" class="ui-body mt-1">
            <slot name="subtitle">{{ subtitle }}</slot>
          </p>
        </div>
      </div>

      <div v-if="$slots.actions" class="flex max-w-full flex-wrap items-center gap-2">
        <slot name="actions"></slot>
      </div>
    </div>

    <div v-if="$slots.default" class="empty:hidden" :class="contentClass">
      <slot></slot>
    </div>
  </header>
</template>

<script>
export default {
  name: 'PageHeader',
  props: {
    title: {
      type: String,
      default: ''
    },
    subtitle: {
      type: String,
      default: ''
    },
    eyebrow: {
      type: String,
      default: ''
    },
    icon: {
      type: String,
      default: ''
    },
    variant: {
      type: String,
      default: 'panel',
      validator: value => ['tinted', 'panel', 'plain'].includes(value)
    },
    compact: {
      type: Boolean,
      default: false
    }
  },
  computed: {
    headerClass() {
      if (this.variant === 'panel' || this.variant === 'tinted') {
        return this.compact ? 'ui-panel p-3 sm:p-5' : 'ui-panel p-4 sm:p-5'
      }

      if (this.variant === 'plain') {
        return 'border-b border-slate-200 pb-3 dark:border-slate-800'
      }

      return 'ui-panel p-4 sm:p-5'
    },
    titleClass() {
      return this.compact
        ? 'text-xl font-extrabold leading-tight tracking-tight text-(--ui-text) sm:text-2xl'
        : 'ui-page-title'
    },
    contentClass() {
      return this.compact ? 'mt-2 space-y-2' : 'mt-3 space-y-3'
    }
  }
}
</script>
