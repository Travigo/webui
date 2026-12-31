<template>
  <div
    role="status"
    :aria-label="title"
    :class="containerClass"
  >
    <section
      v-if="!compact"
      class="ui-panel space-y-3 p-4"
    >
      <div class="flex items-start gap-3">
        <span class="ui-icon" aria-hidden="true">
          <span class="material-symbols-outlined animate-spin text-[23px]">progress_activity</span>
        </span>
        <div class="min-w-0 flex-1">
          <h1 class="ui-page-title">
            {{ title }}
          </h1>
          <p class="ui-body mt-1">
            {{ subtitle }}
          </p>
        </div>
      </div>
    </section>

    <section :class="bodyClass" aria-hidden="true" class="animate-pulse">
      <div
        v-if="showTabs"
        class="grid grid-cols-3 border-b border-slate-100 dark:border-slate-800"
      >
        <div class="h-14 border-r border-slate-100 p-4 dark:border-slate-800">
          <div class="h-4 rounded-full bg-slate-200 dark:bg-slate-700"></div>
        </div>
        <div class="h-14 border-r border-slate-100 p-4 dark:border-slate-800">
          <div class="h-4 rounded-full bg-slate-200 dark:bg-slate-700"></div>
        </div>
        <div class="h-14 p-4">
          <div class="h-4 rounded-full bg-slate-200 dark:bg-slate-700"></div>
        </div>
      </div>

      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        <div
          v-for="row in rows"
          v-bind:key="row"
          class="grid grid-cols-[3.25rem_1fr_auto] items-center gap-3 px-4 py-4 sm:grid-cols-[4rem_1fr_auto] sm:px-5"
        >
          <div class="h-13 w-13 rounded-xl bg-slate-200 dark:bg-slate-700 sm:h-16 sm:w-16 sm:rounded-xl"></div>

          <div class="min-w-0 space-y-2">
            <div class="h-4 w-2/3 rounded-full bg-slate-200 dark:bg-slate-700"></div>
            <div class="h-3 w-1/2 rounded-full bg-slate-100 dark:bg-slate-800"></div>
            <div class="flex gap-1.5">
              <div class="h-5 w-10 rounded-md bg-slate-100 dark:bg-slate-800"></div>
              <div class="h-5 w-14 rounded-md bg-slate-100 dark:bg-slate-800"></div>
            </div>
          </div>

          <div class="space-y-2 text-right">
            <div class="ml-auto h-4 w-12 rounded-full bg-slate-200 dark:bg-slate-700"></div>
            <div class="ml-auto h-3 w-16 rounded-full bg-slate-100 dark:bg-slate-800"></div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script>
export default {
  name: 'LoadingState',
  props: {
    title: {
      type: String,
      default: 'Loading'
    },
    subtitle: {
      type: String,
      default: 'Getting things ready.'
    },
    rows: {
      type: Number,
      default: 4
    },
    compact: {
      type: Boolean,
      default: false
    },
    showTabs: {
      type: Boolean,
      default: true
    },
    bare: {
      type: Boolean,
      default: false
    }
  },
  computed: {
    containerClass() {
      if (this.bare) {
        return ''
      }

      return this.compact ? 'px-4 py-4 sm:px-5' : 'ui-page ui-page-stack'
    },
    bodyClass() {
      if (this.bare) {
        return 'overflow-hidden'
      }

      return 'ui-panel'
    }
  }
}
</script>
