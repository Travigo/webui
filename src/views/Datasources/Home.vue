<template>
  <div class="ui-page ui-page-stack">
    <PageHeader title="Data sources" subtitle="Explore Travigo’s coverage by provider and region." icon="database" />

    <LoadingState v-if="loading" title="Loading data sources" compact bare :show-tabs="false" />
    <template v-else>
      <Notice v-if="!stats || !datasources" :type="stats || datasources ? 'warning' : 'error'" role="alert">
        <template v-if="!stats && !datasources">Data sources could not be loaded.</template>
        <template v-else-if="!stats">Coverage figures are unavailable. You can still browse providers.</template>
        <template v-else>The provider list could not be loaded.</template>
        <button type="button" class="ml-1 font-bold underline" @click="getData">Try again</button>
      </Notice>

      <section v-if="datasources" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          v-for="summary in summaryCards"
          v-bind:key="summary.label"
          class="ui-panel p-3 sm:p-4"
        >
          <div class="flex items-center gap-2">
            <span :class="summary.iconClass" class="material-symbols-outlined text-[22px]" aria-hidden="true">{{ summary.icon }}</span>
            <span class="text-xl font-bold tabular-nums">{{ summary.value }}</span>
          </div>
          <p class="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">{{ summary.label }}</p>
        </div>
      </section>

      <section v-if="stats" class="ui-panel overflow-clip">
        <div class="border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5">
          <h2 class="ui-section-title">Available data</h2>
        </div>

        <div class="divide-y divide-slate-100 dark:divide-slate-800">
          <article
            v-for="item in dataTypeRows"
            v-bind:key="item.key"
            class="relative grid grid-cols-[auto_minmax(0,1fr)_auto_1.125rem] items-center gap-2 px-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_5.5rem] sm:gap-3 sm:px-5"
            :class="{ 'hover:bg-(--ui-subtle)': item.route }"
          >
            <span :class="item.iconClass" class="flex size-9 items-center justify-center rounded-xl sm:size-10" aria-hidden="true">
              <span class="material-symbols-outlined text-[20px] sm:text-[22px]">{{ item.icon }}</span>
            </span>
            <div>
              <h3 class="ui-row-title">{{ item.label }}</h3>
              <p class="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">{{ item.description }}</p>
            </div>
            <span class="text-sm font-bold tabular-nums">{{ item.count }}</span>
            <router-link
              v-if="item.route"
              :to="item.route"
              class="inline-flex min-h-11 items-center justify-center rounded-xl text-xs font-bold text-(--ui-accent) after:absolute after:inset-0"
              :aria-label="`Browse ${item.label.toLowerCase()}`"
            >
              <span class="hidden sm:inline">Browse</span>
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
            </router-link>
          </article>
        </div>
      </section>

      <section v-if="datasources" class="ui-panel overflow-clip">
        <div class="space-y-3 border-b border-(--ui-divider) px-4 py-3 sm:px-5">
          <h2 class="ui-section-title">Providers by region</h2>
          <ListFilter v-model="query" label="Search providers and regions" placeholder="Provider or region" />
        </div>

        <div v-if="filteredGroups.length" class="divide-y divide-slate-100 dark:divide-slate-800">
          <section
            v-for="group in filteredGroups"
            v-bind:key="group.region"
            class="px-4 py-3 sm:px-5"
          >
            <div class="mb-2 flex items-center justify-between gap-3">
              <h3 class="min-w-0 truncate text-sm font-bold text-slate-950 dark:text-slate-100">{{ group.region }}</h3>
              <span class="shrink-0 text-xs font-bold text-slate-500 dark:text-slate-400">
                {{ group.datasources.length }} provider{{ group.datasources.length === 1 ? '' : 's' }}
              </span>
            </div>

            <div class="grid gap-2 md:grid-cols-2">
              <router-link
                v-for="datasource in visibleDatasources(group)"
                v-bind:key="datasource.key"
                :to="datasource.route"
                class="flex min-w-0 items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm transition hover:bg-brand-blue/10 dark:bg-slate-950/70 dark:hover:bg-brand-blue/100/10"
              >
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-blue shadow-sm dark:bg-slate-900 dark:text-brand-blue-light">
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">database</span>
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block font-semibold text-(--ui-text) wrap-anywhere">{{ datasource.providerName }}</span>
                  <span class="mt-0.5 block truncate text-xs font-medium text-slate-500 dark:text-slate-400">{{ datasource.datasetName }}</span>
                </span>
                <span class="material-symbols-outlined shrink-0 text-[19px] text-(--ui-muted)" aria-hidden="true">chevron_right</span>
              </router-link>
            </div>

            <button
              v-if="group.datasources.length > datasourcePreviewLimit"
              type="button"
              class="mt-2 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-bold text-brand-blue transition hover:bg-brand-blue/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue dark:text-brand-blue-light dark:hover:bg-brand-blue/100/10"
              :aria-expanded="isDatasourceGroupExpanded(group)"
              @click="toggleDatasourceGroup(group)"
            >
              <span>{{ isDatasourceGroupExpanded(group) ? 'Show fewer' : `Show all ${group.datasources.length} providers` }}</span>
              <span class="material-symbols-outlined text-[20px] transition-transform duration-(--motion-sheet)" :class="{ 'rotate-180': isDatasourceGroupExpanded(group) }" aria-hidden="true">expand_more</span>
            </button>
          </section>
        </div>

        <p v-else class="ui-body p-4 text-center" role="status">
          {{ query.trim() ? 'No matching providers or regions.' : 'No providers are available yet.' }}
        </p>
      </section>

      <section v-if="stats" class="grid items-start gap-4 lg:grid-cols-2">
        <Panel v-for="group in breakdowns" :key="group.title" :title="group.title" :subtitle="group.subtitle" :icon="group.icon">
          <dl v-if="group.items.length" class="divide-y divide-(--ui-divider)">
            <div v-for="item in group.items" :key="item.name" class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-5">
              <dt class="min-w-0 font-medium wrap-anywhere">{{ item.name }}</dt>
              <dd class="shrink-0 font-bold tabular-nums">{{ item.countLabel }}</dd>
            </div>
          </dl>
          <p v-else class="ui-body p-4">No figures available.</p>
        </Panel>
      </section>
    </template>
  </div>
</template>

<script>
import ListFilter from '@/components/ListFilter.vue'
import Notice from '@/components/Notice.vue'
import Panel from '@/components/Panel.vue'
import LoadingState from '@/components/LoadingState.vue'
import PageHeader from '@/components/PageHeader.vue'
import axios from 'axios'
import API from '@/API'
import Pretty from '@/pretty'

export default {
  name: 'DatasourcesHome',
  components: { ListFilter, LoadingState, Notice, PageHeader, Panel },
  data() {
    return {
      pretty: Pretty,
      stats: null,
      datasources: null,
      query: '',
      expandedDatasourceRegions: [],
      datasourcePreviewLimit: 6,
      loading: true
    }
  },
  computed: {
    statsByType() {
      return {
        realtimejourneys: this.stats?.realtimejourneys?.stats || {},
        stops: this.stats?.stops?.stats || {},
        services: this.stats?.services?.stats || {},
        servicealerts: this.stats?.servicealerts?.stats || {}
      }
    },
    summaryCards() {
      return [
        {
          label: 'Providers',
          value: this.formatNumber(this.providerCount, '0'),
          icon: 'business',
          iconClass: 'text-brand-blue'
        },
        {
          label: 'Datasets',
          value: this.formatNumber(this.datasetCount, '0'),
          icon: 'dataset',
          iconClass: 'text-purple-600'
        },
        {
          label: 'Countries',
          value: this.formatNumber(this.regionCount, '0'),
          icon: 'public',
          iconClass: 'text-green-600'
        },
        {
          label: 'Transport types',
          value: this.stats ? this.allTransportTypeItems.length : '—',
          icon: 'commute',
          iconClass: 'text-amber-600'
        }
      ]
    },
    dataTypeRows() {
      return [
        {
          key: 'stops',
          label: 'Stops and stations',
          description: 'Places to board or leave a service.',
          count: this.formatNumber(this.statsByType.stops.total, '--'),
          icon: 'location_on',
          iconClass: 'bg-green-50 text-green-600 dark:bg-green-500/10 dark:text-green-200',
          route: { name: 'map' }
        },
        {
          key: 'services',
          label: 'Services and routes',
          description: 'Services in the timetable.',
          count: this.formatNumber(this.statsByType.services.total, '--'),
          icon: 'route',
          iconClass: 'bg-purple-50 text-purple-600 dark:bg-purple-500/10 dark:text-purple-200',
          route: { name: 'operators/home' }
        },
        {
          key: 'realtimejourneys',
          label: 'Live journeys',
          description: 'Journeys being tracked now.',
          count: this.formatNumber(this.statsByType.realtimejourneys.current, '--'),
          icon: 'rss_feed',
          iconClass: 'bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light'
        },
        {
          key: 'servicealerts',
          label: 'Service alerts',
          description: 'Current and previous alerts.',
          count: this.formatNumber(this.statsByType.servicealerts.total, '--'),
          icon: 'warning',
          iconClass: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-200'
        }
      ]
    },
    datasourceItems() {
      return this.normaliseDatasourceResponse(this.datasources)
    },
    filteredGroups() {
      const search = this.query.trim().toLowerCase()
      if (!search) return this.datasourceRegionGroups
      return this.datasourceRegionGroups.map(group => ({
        region: group.region,
        datasources: group.region.toLowerCase().includes(search)
          ? group.datasources
          : group.datasources.filter(item => [item.providerName, item.providerId].some(value => value.toLowerCase().includes(search)))
      })).filter(group => group.datasources.length)
    },
    datasourceRegionGroups() {
      const regionMap = {}

      this.datasourceItems.forEach(datasource => {
        const region = this.datasourceRegion(datasource)
        const regionLabel = this.pretty.countryLabel(region)
        const providerId = this.datasourceProviderId(datasource)
        const providerName = this.datasourceProviderName(datasource)
        const datasetId = this.datasourceDatasetId(datasource)
        const datasetName = Array.isArray(datasource.Datasets)
          ? `${datasource.Datasets.length} dataset${datasource.Datasets.length === 1 ? '' : 's'}`
          : this.datasourceDatasetName(datasource)
        const key = `${regionLabel}-${providerId}-${datasetId || datasetName}`

        if (regionMap[regionLabel] === undefined) {
          regionMap[regionLabel] = []
        }

        regionMap[regionLabel].push({
          key,
          providerId,
          providerName,
          datasetName,
          route: { name: 'datasources/provider', params: { id: providerId } }
        })
      })

      return Object.entries(regionMap).map(([region, datasources]) => ({
          region,
          datasources: datasources.sort((first, second) => {
            const providerSort = first.providerName.localeCompare(second.providerName)

            return providerSort !== 0 ? providerSort : first.datasetName.localeCompare(second.datasetName)
          })
        }))
        .sort((first, second) => first.region.localeCompare(second.region))
    },
    providerCount() {
      return new Set(this.datasourceItems.map(datasource => this.datasourceProviderId(datasource) || this.datasourceProviderName(datasource)).filter(Boolean)).size ||
        this.mergedBreakdown('providers').length
    },
    datasetCount() {
      // Dataset identifiers are scoped to their provider. Older responses listed one dataset per row.
      if (!this.datasourceItems.length) return this.mergedBreakdown('datasets').length
      const flatIds = new Set()
      let count = 0
      for (const source of this.datasourceItems) {
        if (Array.isArray(source.Datasets)) count += source.Datasets.length
        else {
          const id = this.datasourceDatasetId(source)
          if (id) flatIds.add(`${this.datasourceProviderId(source) || this.datasourceProviderName(source)}/${id}`)
        }
      }
      return count + flatIds.size
    },
    regionCount() {
      return new Set(this.datasourceItems.map(datasource => this.datasourceRegion(datasource)).filter(Boolean)).size ||
        this.allCountryItems.length
    },
    breakdowns() {
      return [
        { title: 'Largest datasets', subtitle: 'Up to 12 datasets by number of indexed records.', icon: 'dataset', items: this.mergedBreakdown('datasets').slice(0, 12) },
        { title: 'Transport types', subtitle: 'Service and live journey records by mode.', icon: 'commute', items: this.allTransportTypeItems }
      ]
    },
    allCountryItems() {
      return this.mergedBreakdown('countries')
    },
    allTransportTypeItems() {
      return this.mergedBreakdown('transporttypes')
    }
  },
  methods: {
    isDatasourceGroupExpanded(group) {
      return this.expandedDatasourceRegions.includes(group.region)
    },
    visibleDatasources(group) {
      if (group.datasources.length <= this.datasourcePreviewLimit || this.isDatasourceGroupExpanded(group)) {
        return group.datasources
      }

      return group.datasources.slice(0, this.datasourcePreviewLimit)
    },
    toggleDatasourceGroup(group) {
      if (this.isDatasourceGroupExpanded(group)) {
        this.expandedDatasourceRegions = this.expandedDatasourceRegions.filter(region => region !== group.region)
        return
      }

      this.expandedDatasourceRegions = [...this.expandedDatasourceRegions, group.region]
    },
    formatNumber(value, fallback) {
      if (value === undefined || value === null) {
        return fallback
      }

      return value.toLocaleString('en', { useGrouping: true })
    },
    normaliseDatasourceResponse(responseData) {
      const resultSet = [
        responseData,
        responseData?.datasources,
        responseData?.Datasources,
        responseData?.data,
        responseData?.Data,
        responseData?.data?.datasources,
        responseData?.data?.Datasources,
        responseData?.Data?.datasources,
        responseData?.Data?.Datasources,
      ].find(result => Array.isArray(result))

      return resultSet || []
    },
    datasourceProviderId(datasource) {
      return datasource.Identifier || ''
    },
    datasourceProviderName(datasource) {
      return datasource.ProviderName ||
        datasource.Provider?.Name ||
        datasource.Provider?.PrimaryName ||
        datasource.Provider?.DisplayName ||
        this.datasourceProviderId(datasource) ||
        'Unknown provider'
    },
    datasourceRegion(datasource) {
      return datasource.Region ||
        datasource.Country ||
        datasource.CountryCode ||
        datasource.Provider?.Region ||
        datasource.Provider?.Country ||
        'Unknown region'
    },
    datasourceDatasetId(datasource) {
      return datasource.DatasetID ||
        datasource.DatasetId ||
        datasource.DatasetRef ||
        datasource.DatasetIdentifier ||
        datasource.Identifier ||
        datasource.Dataset?.Identifier ||
        datasource.Dataset?.ID ||
        datasource.Source ||
        ''
    },
    datasourceDatasetName(datasource) {
      return datasource.DatasetName ||
        datasource.Dataset?.Name ||
        datasource.Dataset?.PrimaryName ||
        this.datasourceDatasetId(datasource) ||
        datasource.Source ||
        'Dataset details'
    },
    mergedBreakdown(key) {
      const merged = {}

      Object.values(this.statsByType).forEach(stat => {
        Object.entries(stat?.[key] || {}).forEach(([name, count]) => {
          merged[name] = (merged[name] || 0) + count
        })
      })

      return Object.entries(merged)
        .map(([name, count]) => ({
          name,
          count,
          countLabel: this.formatNumber(count, count)
        }))
        .sort((first, second) => second.count - first.count)
    },
    async getData() {
      this.loading = true
      const [stats, providers] = await Promise.allSettled([
        axios.get(`${API.URL}/stats/calculated`, { params: { view: 'web' } }),
        axios.get(`${API.URL}/core/datasources/`, { params: { view: 'web' } })
      ])
      this.stats = stats.value?.data
      this.datasources = providers.value?.data
      this.loading = false
    }
  },
  mounted() {
    this.getData()
  }
}
</script>
