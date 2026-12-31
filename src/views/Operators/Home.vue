<template>
  <div class="ui-page ui-page-stack">
    <PageHeader title="Operators" subtitle="Find services and contact details by operator or region." icon="business" />

    <LoadingState v-if="loading" title="Loading operators" compact bare :show-tabs="false" />

    <Notice v-else-if="error || !operatorRegions" type="error" role="alert">
      Couldn’t load operators. <button type="button" class="font-bold underline" @click="getOperators">Try again</button>
    </Notice>

    <Panel v-else padded>
      <p v-if="!regions.length" class="ui-body py-3 text-center" role="status">
        No operators are available yet.
      </p>

      <div v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <section
          v-for="region in regions"
          :key="region.Name"
          class="py-4 first:pt-0 last:pb-0"
        >
          <div class="mb-2 flex items-center justify-between gap-3">
            <h2 class="ui-section-title">
              {{ region.Name }}
            </h2>
            <span class="shrink-0 text-xs font-bold text-slate-500 dark:text-slate-400">
              {{ region.Operators.length }} operator{{ region.Operators.length === 1 ? '' : 's' }}
            </span>
          </div>

          <div class="grid overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800 md:grid-cols-2">
            <router-link
              v-for="operator in region.Operators"
              v-bind:key="operator.PrimaryIdentifier"
              :to="{'name': 'operators/view', params: {'id': operator.PrimaryIdentifier}}"
              class="flex min-w-0 items-center gap-3 border-b border-slate-100 bg-white px-3 py-2.5 text-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60 md:odd:border-r"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light">
                <span class="material-symbols-outlined text-[20px]" aria-hidden="true">business</span>
              </span>
              <span class="min-w-0 flex-1 font-semibold text-(--ui-text) wrap-anywhere">
                {{ operator.PrimaryName }}
              </span>
              <span class="material-symbols-outlined shrink-0 text-[19px] text-(--ui-muted)" aria-hidden="true">chevron_right</span>
            </router-link>
          </div>
        </section>
      </div>
    </Panel>
  </div>
</template>

<script>
import LoadingState from '@/components/LoadingState.vue'
import Notice from '@/components/Notice.vue'
import PageHeader from '@/components/PageHeader.vue'
import Panel from '@/components/Panel.vue'
import axios from 'axios'
import API from '@/API'

export default {
  name: 'OperatorHome',
  data () {
    return {
      operatorRegions: null,
      loading: true,
      error: null
    }
  },
  components: { LoadingState, Notice, PageHeader, Panel },
  computed: {
    regions() {
      return Object.values(this.operatorRegions || {}).filter(region => region.Operators?.length)
    }
  },
  methods: {
    getOperators() {
      this.loading = true
      this.error = null
      axios
      .get(`${API.URL}/core/operators`, { params: { view: 'web' } })
      .then(response => {
        this.operatorRegions = response.data
      })
      .catch(error => {
        console.log(error)
        this.error = error
      })
      .finally(() => this.loading = false)
    },
  },
  mounted () {
    this.getOperators()
  }
}
</script>
