<template>
  <section class="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
    <div class="mb-3">
      <h2 class="text-sm font-bold text-slate-950 dark:text-slate-100">Live tracking</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Share of scheduled journeys seen with realtime information over the previous three full days.</p>
    </div>

    <p v-if="loading" class="text-sm text-slate-500 dark:text-slate-400">Loading live tracking coverage…</p>
    <p v-else-if="error" class="text-sm text-slate-500 dark:text-slate-400">Live tracking coverage is unavailable.</p>
    <div v-else-if="coverage">
      <p v-if="coverage.scheduledJourneys === 0" class="text-sm text-slate-500 dark:text-slate-400">No scheduled journeys during this period.</p>
      <p v-else-if="coverage.percentage == null" class="text-sm text-slate-500 dark:text-slate-400">Tracking data is incomplete for this period.</p>
      <div v-else class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span class="text-2xl font-bold text-slate-950 dark:text-slate-100">{{ percentage }}</span>
        <span class="text-sm text-slate-600 dark:text-slate-300">
          {{ formatCount(coverage.trackedJourneys) }} of {{ formatCount(coverage.scheduledJourneys) }} journeys
        </span>
      </div>
      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ coverage.startDate }} to {{ coverage.date }} UTC</p>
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
      request: null,
      loading: true,
      error: false
    }
  },
  computed: {
    percentage() {
      if (this.coverage?.percentage == null) {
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
      this.request?.abort()
      this.coverage = null
      const params = this.serviceId
        ? { serviceid: this.serviceId }
        : { operatorid: this.operatorId }
      if (!this.serviceId && !this.operatorId) {
        this.loading = false
        this.error = true
        return
      }

      params.period = 'previous3days'
      const request = new AbortController()
      this.request = request
      this.loading = true
      this.error = false
      try {
        const response = await axios.get(`${API.URL}/stats/realtimejourneys/coverage`, { params, signal: request.signal })
        if (!request.signal.aborted) {
          // Older API versions ignore period and return today alone.
          if (response.data.startDate) {
            this.coverage = response.data
          } else {
            this.error = true
          }
        }
      } catch (error) {
        if (!request.signal.aborted) {
          console.log(error)
          this.error = true
        }
      } finally {
        if (this.request === request) {
          this.request = null
          this.loading = false
        }
      }
    }
  },
  mounted() {
    this.getCoverage()
  },
  beforeUnmount() {
    this.request?.abort()
  }
}
</script>
