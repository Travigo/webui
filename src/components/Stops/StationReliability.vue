<template>
  <details class="ui-panel px-4 py-3 text-sm text-(--ui-text)" @toggle="open">
    <summary class="cursor-pointer font-bold">Station reliability</summary>
    <p v-if="loading" class="mt-3" role="status">Checking recorded calls…</p>
    <div v-else-if="error" class="mt-3">Reliability unavailable. <button class="font-bold underline" @click="load">Try again</button></div>
    <div v-else-if="data" class="mt-3 space-y-3">
      <p class="text-xs text-(--ui-muted)">Six completed service days from {{ data.from }} · {{ data.timezone }}. Based on recorded calls against the original timetable. Missing calls don’t count.</p>
      <div class="flex flex-wrap gap-2">
        <select v-model="event" aria-label="Call type" class="min-h-11 rounded-lg border border-(--ui-border) bg-(--ui-panel) px-2">
          <option value="departure">Departures</option><option value="arrival">Arrivals</option>
        </select>
        <select v-model="day" aria-label="Day of week" class="min-h-11 rounded-lg border border-(--ui-border) bg-(--ui-panel) px-2">
          <option value="">All days</option><option v-for="d in days" :key="d">{{ d }}</option>
        </select>
      </div>
      <p class="text-xs text-(--ui-muted)">{{ event === 'departure' ? 'On time means up to one minute early or five minutes late.' : 'On time means no more than five minutes late.' }} Estimates and forecasts are shown separately.</p>
      <div v-if="sources.length" class="flex flex-wrap gap-2">
        <button v-for="s in sources" :key="s.key" type="button" class="min-h-11 rounded-lg px-3 py-2 text-left" :class="selected === s.key ? 'bg-brand-blue text-white' : 'bg-(--ui-subtle)'" :aria-pressed="selected === s.key" @click="source = s.key">
          <span class="block text-xs">{{ s.name }}</span><strong>{{ s.percent }}%</strong> · {{ s.samples }} calls
        </button>
      </div>
      <p v-else>No {{ event }} observations for this selection.</p>
      <div v-if="hours.length" class="grid gap-1 text-xs tabular-nums">
        <div v-for="h in hours" :key="h.hour" class="flex items-center gap-3">
          <span>{{ String(h.hour).padStart(2, '0') }}:00</span>
          <div class="h-2 flex-1 overflow-hidden rounded-full bg-(--ui-subtle)"><div class="h-full rounded-full bg-brand-blue" :style="{ width: h.percent + '%' }"></div></div>
          <span class="w-28 text-right">{{ h.percent }}% · {{ h.samples }} calls</span>
        </div>
      </div>
    </div>
  </details>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import axios from 'axios'
import API from '@/API'
const props = defineProps({ stop: { type: String, required: true } })
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const labels = { provider_actual: 'Confirmed', observed_at_stop: 'Observed at stop', gps_estimate: 'GPS estimate', forecast: 'Forecast' }
const event = ref('departure'), day = ref(''), source = ref('')
const data = ref(null), loading = ref(false), error = ref(false)
const controller = new AbortController()
onUnmounted(() => controller.abort())
function open(e) { if (e.target.open && !loading.value && !data.value) load() }
async function load() {
  loading.value = true
  error.value = false
  try {
    const response = await axios.get(API.URL + '/stats/stations/reliability', { params: { stop: props.stop }, signal: controller.signal, timeout: 12000 })
    data.value = response.data
    if (!data.value.buckets.some(b => b.event === 'departure')) event.value = 'arrival'
  } catch { error.value = true } finally { loading.value = false }
}
const rows = computed(() => data.value.buckets.filter(b => b.event === event.value && (!day.value || b.day === day.value)))
function totals(list) {
  const samples = list.reduce((sum, b) => sum + b.samples, 0)
  const count = list.reduce((sum, b) => sum + b.onTime, 0)
  return { samples, percent: samples ? Math.round(count * 100 / samples) : 0 }
}
const sources = computed(() => Object.entries(labels).map(([key, name]) => ({ key, name, ...totals(rows.value.filter(b => b.evidence === key)) })).filter(s => s.samples))
const selected = computed(() => sources.value.find(s => s.key === source.value)?.key || sources.value[0]?.key)
const hours = computed(() => Array.from({ length: 24 }, (_, hour) => ({ hour, ...totals(rows.value.filter(b => b.hour === hour && b.evidence === selected.value)) })).filter(h => h.samples))
</script>
