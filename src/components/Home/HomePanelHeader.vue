<template>
  <div class="flex min-h-[calc(2.75rem+1px)] items-center justify-between gap-2 border-b border-(--ui-divider) px-3 sm:px-5">
    <h3 :id="headingId" class="ui-row-title min-w-0">{{ title }}</h3>
    <slot />
  </div>
</template>

<script>
export default {
  name: 'HomePanelHeader',
  props: {
    headingId: { type: String, default: undefined },
    title: { type: String, required: true }
  }
}
</script>
