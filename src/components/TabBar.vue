<template>
  <div
    class="ui-tab-bar grid"
    :style="gridStyle"
  >
    <span v-if="selectedIndex >= 0" class="ui-tab-bar__indicator-track" aria-hidden="true">
      <span class="ui-tab-bar__indicator block">
        <span class="ui-tab-bar__selected block h-full" />
      </span>
    </span>
    <button
      type="button"
      v-for="tab in tabs"
      v-bind:key="tab.id"
      class="relative flex h-11 items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-slate-500 transition-colors duration-(--motion-feedback) sm:text-sm dark:text-slate-400"
      :class="{'text-brand-blue dark:text-brand-blue-light': modelValue === tab.id}"
      :aria-pressed="modelValue === tab.id"
      @click="selectTab(tab.id)"
    >
      <span v-if="tab.icon" class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ tab.icon }}</span>
      <span>{{ tab.name }}</span>
    </button>
  </div>
</template>

<script>
export default {
  name: 'TabBar',
  props: {
    tabs: {
      type: Array,
      required: true
    },
    modelValue: {
      type: String,
      required: true
    },
    storageKey: {
      type: String,
      default: ''
    },
    persist: {
      type: Boolean,
      default: true
    }
  },
  emits: ['update:modelValue'],
  computed: {
    selectedIndex() {
      return this.tabs.findIndex(tab => tab.id === this.modelValue)
    },
    gridStyle() {
      return {
        gridTemplateColumns: `repeat(${this.tabs.length}, minmax(0, 1fr))`,
        '--tab-count': this.tabs.length,
        '--tab-index': this.selectedIndex
      }
    },
    resolvedStorageKey() {
      if (!this.persist) {
        return ''
      }

      return this.storageKey || `travigo_tab_bar_${this.tabs.map(tab => tab.id).join('_')}`
    }
  },
  methods: {
    selectTab(tabId) {
      if (this.resolvedStorageKey) {
        sessionStorage.setItem(this.resolvedStorageKey, tabId)
      }

      this.$emit('update:modelValue', tabId)
    }
  },
  mounted() {
    if (!this.resolvedStorageKey) {
      return
    }

    const savedTab = sessionStorage.getItem(this.resolvedStorageKey)
    const isKnownTab = this.tabs.some(tab => tab.id === savedTab)

    if (isKnownTab && savedTab !== this.modelValue) {
      this.$emit('update:modelValue', savedTab)
    }
  }
}
</script>
