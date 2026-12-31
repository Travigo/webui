<template>
  <div class="p-4 sm:p-5">
    <Notice v-if="error" type="error" role="alert">
      Couldn’t load services. <button type="button" class="font-bold underline" @click="getServices">Try again</button>
    </Notice>
    <LoadingState
      v-else-if="services === null"
      title="Loading services"
      subtitle="Fetching services for this operator."
      compact
      bare
      :rows="3"
      :show-tabs="false"
    />

    <div v-else-if="services.length === 0" class="ui-body py-3 text-center">
      No services are listed for this operator.
    </div>

    <div v-else class="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100 bg-white">
      <router-link
        v-for="service in services"
        v-bind:key="service.PrimaryIdentifier"
        :to="{'name': 'services/view', params: {'id': service.PrimaryIdentifier}}"
        class="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 transition hover:bg-slate-50"
      >
        <ServiceIcon
          class="h-11 min-w-11 rounded-xl text-sm shadow-sm"
          style="line-height: 44px"
          :service="service"
          :short="service.BrandDisplayMode=='short'"
        />
        <div class="min-w-0">
          <h2 class="ui-row-title wrap-anywhere">
            {{ service.PrimaryName || service.ServiceName || 'Unnamed service' }}
          </h2>
          <p class="mt-1 flex items-center gap-1 text-xs font-semibold text-slate-500">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ transportIcon(service.TransportType) }}</span>
            {{ service.TransportType || 'Service' }}
          </p>
        </div>
        <span class="material-symbols-outlined text-lg text-slate-400" aria-hidden="true">chevron_right</span>
      </router-link>
    </div>
  </div>
</template>

<script>
import Notice from '@/components/Notice.vue'
import ServiceIcon from '@/components/ServiceIcon.vue'
import LoadingState from '@/components/LoadingState.vue'
import axios from 'axios'
import API from '@/API'

export default {
  data () {
    return {
      services: null,
      error: false
    }
  },
  components: {
    LoadingState,
    Notice,
    ServiceIcon
  },
  props: {
    operator: {},
  },
  methods: {
    transportIcon(type) {
      return {
        Rail: 'train',
        Bus: 'directions_bus',
        Coach: 'airport_shuttle',
        Tram: 'tram',
        Metro: 'subway',
        Ferry: 'directions_boat',
        Air: 'flight'
      }[type] || 'route'
    },
    getServices() {
      this.error = false
      axios
      .get(`${API.URL}/core/operators/${this.operator.PrimaryIdentifier}/services`, { params: { view: 'web' } })
      .then(response => {
        this.services = response.data || []
      })
      .catch(() => {
        this.error = true
      })
    },
  },
  mounted () {
    this.getServices()
  }
}
</script>
