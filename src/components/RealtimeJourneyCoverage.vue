<template>
  <section class="rounded-xl border border-slate-100 bg-slate-50 p-4">
    <div class="mb-3">
      <h2 class="text-sm font-bold text-slate-950">Live tracking</h2>
      <p class="mt-1 text-sm text-slate-500">Share of scheduled journeys seen with realtime information.</p>
    </div>

    <p v-if="loading" class="text-sm text-slate-500">Loading live tracking coverage…</p>
    <p v-else-if="error" class="text-sm text-slate-500">Live tracking coverage is unavailable.</p>
    <div v-else-if="coverage" class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span class="text-2xl font-bold text-slate-950">{{ percentage }}</span>
      <span class="text-sm text-slate-600">
        {{ formatCount(coverage.trackedJourneys) }} of {{ formatCount(coverage.scheduledJourneys) }} journeys
      </span>
      <span class="w-full text-xs text-slate-500">Service date {{ coverage.date }}</span>
    </div>
  </section>
</template>

<script>
import axios from 'axios'
import API from '@/API'

export default {
  name: 'RealtimeJourneyCoverage',
  props: {
    serviceId: { type: String, default: '' },
    operatorId: { type: String, default: '' }
  },
  data() {
    return {
      coverage: null,
      loading: true,
      error: false
    }
  },
  computed: {
    percentage() {
      if (!this.coverage || this.coverage.scheduledJourneys === 0) {
        return '—'
      }
      return `${Number(this.coverage.percentage).toFixed(1)}%`
    }
  },
  watch: {
    serviceId() { this.getCoverage() },
    operatorId() { this.getCoverage() }
  },
  methods: {
    formatCount(count) {
      return Number(count || 0).toLocaleString()
    },
    async getCoverage() {
      const params = this.serviceId
        ? { serviceid: this.serviceId }
        : { operatorid: this.operatorId }
      if (!this.serviceId && !this.operatorId) {
        this.loading = false
        this.error = true
        return
      }

      this.loading = true
      this.error = false
      try {
        const response = await axios.get(`${API.URL}/stats/realtimejourneys/coverage`, { params })
        this.coverage = response.data
      } catch (error) {
        console.log(error)
        this.coverage = null
        this.error = true
      } finally {
        this.loading = false
      }
    }
  },
  mounted() {
    this.getCoverage()
  }
}
</script>
