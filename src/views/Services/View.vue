<template>
  <LoadingState
    v-if="loadingService"
    title="Loading service"
    subtitle="Fetching route and operator details."
    :show-tabs="false"
  />

  <div v-else-if="error && !service" class="ui-page ui-page-stack">
    <ErrorState
      :icon="serviceNotFound ? 'route' : 'error_outline'"
      :title="serviceNotFound ? 'Service not found' : 'Service unavailable'"
      :message="serviceNotFound ? 'This service does not exist, or is no longer available.' : 'Service details could not be loaded.'"
      retry
      :action-to="{ name: 'home' }"
      action-label="Search for another service"
      @retry="getService"
    />
  </div>

  <div v-else-if="service" class="ui-page ui-page-stack">
    <header class="ui-panel flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-5">
      <ServiceIcon
        v-if="service.BrandIcon || service.ServiceName"
        :key="serviceId"
        :service="service"
        :short="service.BrandDisplayMode === 'short' && !!service.BrandIcon"
        class="grid! min-h-14 max-w-[calc(100%-7rem)] items-center rounded-xl px-3 py-2 text-xl font-bold wrap-anywhere shadow-sm min-[390px]:max-w-1/3"
      />
      <div class="min-w-0 flex-1 wrap-anywhere max-[390px]:order-last max-[390px]:basis-full">
        <p class="ui-eyebrow flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ transportIcon }}</span>
          {{ serviceKindLabel }}
        </p>
        <h1 class="ui-page-title my-1 text-balance">{{ service.PrimaryName || serviceTitle }}</h1>
        <router-link v-if="operatorRoute" :to="operatorRoute" class="inline-flex items-center text-sm font-bold text-brand-blue hover:underline">
          {{ operatorName }}
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
        </router-link>
        <p v-else class="ui-body">{{ operatorName }}</p>
      </div>
      <EntityActionButtons class="ml-auto" entity-type="Service" :entity-name="service.PrimaryName || serviceTitle" :entity-identifier="serviceId" shape="square" />
    </header>

    <section class="ui-panel">
      <TabBar :tabs="tabs" :model-value="currentTab" :persist="false" @update:model-value="changeTab" />
      <ServicePerformance
        v-show="currentTab !== 'details'"
        :key="serviceId"
        :service-id="serviceId"
        :show-runs="currentTab === 'runs'"
      />
      <dl v-if="currentTab === 'details'" class="grid gap-5 p-4 text-sm sm:grid-cols-2 sm:p-6">
        <div v-if="service.ServiceName">
          <dt class="ui-meta">Service name</dt>
          <dd class="ui-row-title mt-1 [overflow-wrap:anywhere]">{{ service.ServiceName }}</dd>
        </div>
        <div v-if="publicName">
          <dt class="ui-meta">Route name</dt>
          <dd class="ui-row-title mt-1 [overflow-wrap:anywhere]">{{ publicName }}</dd>
        </div>
        <div>
          <dt class="ui-meta">Service identifier</dt>
          <dd class="ui-row-title mt-1 break-all">{{ serviceId }}</dd>
        </div>
        <div v-if="service.BrandDisplayMode">
          <dt class="ui-meta">Badge display</dt>
          <dd class="ui-row-title mt-1 capitalize">{{ service.BrandDisplayMode }}</dd>
        </div>
        <div v-if="service.BrandColour || service.SecondaryBrandColour">
          <dt class="ui-meta">Service colours</dt>
          <dd class="mt-2 flex flex-wrap gap-4">
            <span v-for="colour in brandColours" :key="colour" class="ui-row-title flex items-center gap-2">
              <span class="size-5 rounded-full border border-slate-400/40" :style="{ backgroundColor: colour }"></span>
              {{ colour }}
            </span>
          </dd>
        </div>
      </dl>
    </section>

    <RealtimeJourneyCoverage v-show="currentTab === 'performance'" :service-id="serviceId" />
    <DatasourceAttributes v-if="currentTab === 'details'" :datasources="utils.getDatasources(service)" />
  </div>
</template>

<script>
import EntityActionButtons from '@/components/EntityActionButtons.vue'
import ServiceIcon from '@/components/ServiceIcon.vue'
import DatasourceAttributes from '@/components/DatasourceAttributes.vue'
import LoadingState from '@/components/LoadingState.vue'
import ErrorState from '@/components/ErrorState.vue'
import TabBar from '@/components/TabBar.vue'
import ServicePerformance from './ServicePerformance.vue'
import RealtimeJourneyCoverage from '@/components/RealtimeJourneyCoverage.vue'
import axios from 'axios'
import API from '@/API'
import Utils from '@/utils'

export default {
  name: 'ServicesView',
  components: {
    EntityActionButtons,
    ServiceIcon,
    DatasourceAttributes,
    LoadingState,
    ErrorState,
    TabBar,
    ServicePerformance,
    RealtimeJourneyCoverage
  },
  data() {
    return {
      utils: Utils,
      request: null,
      tabs: [
        { id: 'details', name: 'Details' },
        { id: 'performance', name: 'Punctuality' },
        { id: 'runs', name: 'Recent runs' }
      ],
      service: undefined,
      operator: undefined,
      loadingService: true,
      error: undefined,
      serviceNotFound: false
    }
  },
  computed: {
    serviceTitle() {
      return this.service?.ServiceName || this.service?.PrimaryName || 'Service'
    },
    publicName() {
      const name = this.service?.PrimaryName
      return name && name !== this.serviceTitle ? name : ''
    },
    brandColours() {
      return [...new Set([this.service.BrandColour, this.service.SecondaryBrandColour].filter(Boolean)
        .map(colour => /^(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(colour) ? '#' + colour : colour))]
    },
    serviceId() {
      return this.service.PrimaryIdentifier || this.$route.params.id
    },
    currentTab() {
      return this.tabs.find(tab => tab.id === this.$route.query.tab)?.id || this.tabs[0].id
    },
    serviceKindLabel() {
      const type = this.service?.TransportType
      return type ? `${type} service` : 'Public transport service'
    },
    operatorId() {
      return this.service?.Operator?.PrimaryIdentifier || this.service?.OperatorRef || ''
    },
    operatorName() {
      return this.service?.Operator?.PrimaryName ||
        this.operator?.PrimaryName ||
        this.service?.OperatorName ||
        'Operator details unavailable'
    },
    operatorRoute() {
      return this.operatorId ? { name: 'operators/view', params: { id: this.operatorId } } : null
    },
    transportIcon() {
      return {
        Rail: 'train',
        Bus: 'directions_bus',
        Coach: 'airport_shuttle',
        Tram: 'tram',
        Metro: 'subway',
        Ferry: 'directions_boat',
        Air: 'flight'
      }[this.service?.TransportType] || 'route'
    }
  },
  watch: {
    '$route.params.id'() {
      if (this.$route.name === 'services/view') this.getService()
    }
  },
  mounted() {
    this.getService()
  },
  beforeUnmount() {
    this.request?.abort()
  },
  methods: {
    changeTab(tab) {
      this.$router.push({ query: { ...this.$route.query, tab } })
    },
    async getService() {
      this.request?.abort()
      const request = new AbortController()
      this.request = request
      this.service = undefined
      this.operator = undefined
      this.loadingService = true
      this.error = undefined
      this.serviceNotFound = false
      const options = { params: { view: 'web' }, signal: request.signal }
      try {
        const response = await axios.get(`${API.URL}/core/services/${this.$route.params.id}`, options)
        if (request.signal.aborted) return
        this.service = response.data
      } catch (error) {
        if (request.signal.aborted) return
        this.error = error
        this.serviceNotFound = error.response?.status === 404
      } finally {
        if (!request.signal.aborted) this.loadingService = false
      }
      if (this.operatorId && !this.service.Operator?.PrimaryName) {
        try {
          const response = await axios.get(`${API.URL}/core/operators/${this.operatorId}`, options)
          if (!request.signal.aborted) this.operator = response.data
        } catch {
          // The service can still display its own operator name.
        }
      }
    }
  }
}
</script>
