<template>
  <div class="flex min-h-[calc(2.75rem+1px)] items-center justify-between gap-2 border-b border-(--ui-divider) px-3 sm:px-5">
    <h2 :id="headingId" class="ui-row-title flex min-w-0 items-center gap-2">
      <span class="material-symbols-outlined text-[20px] text-(--ui-accent)" aria-hidden="true">{{ icon }}</span>
      {{ title }}
    </h2>
    <slot />
  </div>
</template>

<script>
export default {
  name: 'HomePanelHeader',
  props: {
    icon: { type: String, required: true },
    headingId: { type: String, default: undefined },
    title: { type: String, required: true }
  }
}
</script>
