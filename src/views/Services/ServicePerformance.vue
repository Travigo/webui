<template>
  <div class="min-w-0 p-4 sm:p-6">
    <div class="flex flex-wrap items-center justify-between gap-1">
      <h2 class="ui-section-title">{{ showRuns ? 'Recent runs' : 'Final stop punctuality' }}</h2>
      <p v-if="data" class="ui-meta flex items-center gap-1.5">
        <span aria-hidden="true" class="material-symbols-outlined text-[16px]">calendar_today</span>
        {{ dateLabel(data.from) }} – {{ dateLabel(data.to, true) }}
      </p>
    </div>

    <div v-if="failed" class="ui-body mt-4 flex flex-wrap items-center gap-3" role="alert">
      Performance data is unavailable.
      <button type="button" class="ui-subtle px-4 py-2 font-bold text-brand-blue" @click="load">Try again</button>
    </div>
    <p v-else-if="!data" class="ui-body mt-4" role="status">Loading performance data…</p>

    <template v-else-if="showRuns">
      <p v-if="!data.recentRuns?.length" class="ui-body mt-3">No runs recorded for this period.</p>
      <template v-else>
        <p class="ui-body mt-2">Service dates with scheduled and reported final stop times in {{ zone }}. Forecasts may change.</p>
        <ul class="mt-4 divide-y divide-(--ui-divider)">
          <li v-for="run in data.recentRuns" :key="run.runId" class="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-3 sm:grid-cols-[7rem_1fr_1fr_auto]">
            <span class="ui-row-title">{{ dateLabel(run.serviceDate) }}</span>
            <template v-if="run.terminalArrival">
              <span class="ui-row-title text-right tabular-nums sm:text-left">
                {{ timeLabel(run.terminalArrival.scheduledAt, run.serviceDate) }}
                <span class="font-normal text-(--ui-muted)">→</span>
                {{ timeLabel(run.terminalArrival.actualAt, run.serviceDate) }}
              </span>
              <span class="ui-meta">{{ evidenceLabel(run.terminalArrival) }}</span>
              <span class="text-right text-sm font-bold" :class="delayClass(run.terminalArrival.delaySeconds)">
                {{ delayLabel(run.terminalArrival.delaySeconds) }}
              </span>
            </template>
            <span v-else class="ui-body text-right sm:col-span-3">No final stop time</span>
          </li>
        </ul>
      </template>
    </template>

    <p v-else-if="!active" class="ui-body mt-3">No final stop times are available for this period.</p>
    <template v-else>
      <div v-if="available.length > 1" class="mt-4 grid grid-cols-2 gap-2 sm:flex" role="group" aria-label="Timing source">
        <button
          v-for="item in available" :key="item.key" type="button"
          class="min-h-10 rounded-xl border px-2 text-xs font-bold sm:px-4 sm:text-sm"
          :class="item === active ? 'border-brand-blue bg-brand-blue/10 text-brand-blue' : 'border-(--ui-border) text-(--ui-muted) hover:bg-(--ui-subtle)'"
          :aria-pressed="item === active"
          @click="selected = item.key"
        >{{ item.label }}</button>
      </div>
      <p class="ui-body mt-3"><strong v-if="available.length === 1" class="text-(--ui-text)">{{ active.label }}.</strong> {{ active.description }}</p>

      <div class="mt-5 grid items-center gap-6 tabular-nums md:grid-cols-[minmax(14rem,1fr)_2fr] md:gap-9">
        <div class="ui-subtle grid grid-cols-[2fr_3fr] gap-2 p-3 sm:p-4 md:grid-cols-1 md:gap-5 md:p-5">
          <div>
            <p class="ui-meta">Sample size</p>
            <p class="mt-1 text-lg font-extrabold tracking-tight text-(--ui-text) sm:text-2xl">{{ summary.sampleCount.toLocaleString() }}</p>
          </div>
          <div>
            <p class="ui-meta">Average delay</p>
            <p class="mt-1 text-lg font-extrabold tracking-tight sm:text-2xl" :class="delayClass(summary.averageDelaySeconds)">
              {{ delayLabel(summary.averageDelaySeconds) }}
            </p>
          </div>
        </div>
        <div class="space-y-4">
          <div v-for="minutes in [2, 5, 10]" :key="minutes">
            <div class="mb-1.5 flex items-baseline justify-between gap-1">
              <span class="ui-row-title">Within {{ minutes }} min</span>
              <span class="flex items-baseline gap-2">
                <span class="ui-meta">{{ threshold(minutes).count.toLocaleString() }}</span>
                <strong class="min-w-14 text-right text-(--ui-text)">{{ threshold(minutes).percentage.toFixed(1) }}%</strong>
              </span>
            </div>
            <div class="h-2.5 overflow-hidden rounded-full bg-(--ui-subtle)">
              <div class="h-full rounded-full bg-brand-blue" :style="{ width: threshold(minutes).percentage + '%' }"></div>
            </div>
          </div>
        </div>
      </div>
      <p class="ui-body mt-5 border-t border-(--ui-divider) pt-3">
        Early arrivals count towards all three thresholds.
      </p>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import axios from 'axios'
import { DateTime } from 'luxon'
import API from '@/API'

const props = defineProps({
  serviceId: { type: String, required: true },
  showRuns: Boolean
})

const evidence = [
  { key: 'terminalArrival', type: 'provider_actual', label: 'Confirmed', description: 'The provider reported the actual arrival time.' },
  { key: 'observedAtStop', type: 'observed_at_stop', label: 'At stop', description: 'The first time the vehicle was reported at the stop may be later than its arrival.' },
  { key: 'gpsEstimate', type: 'gps_estimate', label: 'GPS estimate', description: 'The vehicle was first seen within 30 metres of the stop. It may have passed without stopping.' },
  { key: 'forecast', type: 'forecast', label: 'Forecast', description: 'The last predicted arrival time is compared with the timetable. Arrival was not confirmed.' }
]
const data = ref(null)
const failed = ref(false)
const selected = ref('')
const available = computed(() => evidence.filter(item => data.value?.[item.key]?.sampleCount > 0))
const active = computed(() => available.value.find(item => item.key === selected.value) || available.value[0])
const summary = computed(() => data.value[active.value.key])
const threshold = minutes => summary.value[`within${minutes}Minutes`]
const zone = DateTime.local().zoneName

function evidenceLabel(arrival) {
  return evidence.find(item => item.type === arrival.evidenceClass)?.label || arrival.source || 'Unknown source'
}

function dateLabel(date, year = false) {
  return DateTime.fromISO(date).toFormat(year ? 'd LLL yyyy' : 'd LLL')
}

function timeLabel(timestamp, serviceDate) {
  const time = DateTime.fromISO(timestamp)
  const days = time.startOf('day').diff(DateTime.fromISO(serviceDate), 'days').days
  const suffix = days ? ` (${days > 0 ? '+' : ''}${days}d)` : ''
  return time.toFormat('HH:mm') + suffix
}

function delayLabel(seconds) {
  if (seconds == null) return '—'
  const amount = Math.round(Math.abs(seconds))
  if (!amount) return 'On time'
  const minutes = Math.floor(amount / 60)
  const remainder = amount % 60
  const duration = [minutes && `${minutes}m`, remainder && `${remainder}s`].filter(Boolean).join(' ')
  return `${duration} ${seconds < 0 ? 'early' : 'late'}`
}

function delayClass(seconds) {
  return seconds == null ? 'text-(--ui-muted)' : seconds > 0 ? 'ui-time-delayed' : 'ui-time-live'
}

const request = new AbortController()
async function load() {
  failed.value = false
  try {
    const response = await axios.get(`${API.URL}/stats/realtimejourneys/performance`, {
      params: { serviceid: props.serviceId },
      signal: request.signal
    })
    if (!response.data?.terminalArrival) throw new Error('Missing punctuality data')
    data.value = response.data
  } catch {
    if (!request.signal.aborted) failed.value = true
  }
}
load()
onBeforeUnmount(() => request.abort())
</script>
