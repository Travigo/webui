<template>
  <section
    v-if="datasources.length > 0"
    class="ui-panel p-3 sm:p-5"
  >
    <div class="flex items-start gap-3">
      <span class="ui-icon" aria-hidden="true">
        <span class="material-symbols-outlined text-[21px]">database</span>
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-sm font-bold text-slate-950 dark:text-slate-100">Data provided by</h2>
        <div class="mt-2 flex flex-wrap gap-2">
          <router-link
            v-for="datasource in uniqueDatasources"
            v-bind:key="datasource.key"
            :to="{'name': 'datasources/provider', params: {'id': datasource.ProviderID}}"
            class="inline-flex min-h-8 min-w-0 items-center gap-1 rounded-full wrap-anywhere bg-slate-50 px-2.5 py-1 text-xs font-bold text-brand-blue transition hover:bg-brand-blue/10 dark:bg-slate-800 dark:text-brand-blue-light dark:hover:bg-brand-blue/100/10"
          >
            {{ datasource.ProviderName }}
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">chevron_right</span>
          </router-link>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
export default {
  name: 'DatasourceAttributes',
  props: {
    datasources: {
      type: Array,
      default: () => []
    }
  },
  computed: {
    uniqueDatasources() {
      const seen = new Set()

      return this.datasources
        .filter(datasource => datasource?.ProviderID && datasource?.ProviderName)
        .filter(datasource => {
          const key = datasource.ProviderID

          if (seen.has(key)) {
            return false
          }

          seen.add(key)
          return true
        })
        .map(datasource => ({
          ...datasource,
          key: `${datasource.ProviderID}-${datasource.DatasetID || datasource.ProviderName}`
        }))
    }
  }
}
</script>
