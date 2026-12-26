<template>
  <div class="ui-page ui-page-stack mx-auto w-full max-w-4xl">
    <header class="overview relative isolate overflow-hidden rounded-2xl p-4 text-white sm:p-6">
      <svg aria-hidden="true" class="absolute top-0 right-0 -z-10 w-2/5 max-w-72 opacity-40" viewBox="0 0 288 120" fill="none" stroke-width="5">
        <path stroke="#96e6cf" d="M300 81H196Q186 81 178 73L96 -9"/>
        <path stroke="#ffa1c9" d="M301 25H228Q218 25 210 33L170 73Q162 81 152 81H98Q88 81 80 89L42 127"/>
        <g stroke="white" fill="#55568f">
          <circle cx="138" cy="33" r="7"/><circle cx="180" cy="63" r="10"/>
          <circle cx="246" cy="81" r="7"/><circle cx="113" cy="81" r="7"/><circle cx="263" cy="25" r="7"/>
        </g>
      </svg>
      <h1 class="text-2xl font-extrabold tracking-tight sm:text-3xl">Journey history</h1>
      <p class="mt-1 max-w-3/4 text-sm text-indigo-50">Trips saved with <span class="whitespace-nowrap">“I’m on it”</span></p>
      <template v-if="entries.length">
        <dl class="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-950/25 p-3 tabular-nums sm:p-4">
          <div v-for="stat in stats" :key="stat.label">
            <dt class="flex items-center gap-2 text-xs font-medium text-indigo-50 sm:text-sm">
              <span aria-hidden="true" class="material-symbols-outlined max-sm:hidden! text-[19px]!">{{ stat.icon }}</span>
              {{ stat.label }}
            </dt>
            <dd class="mt-1 text-lg font-bold tracking-tight sm:text-3xl">{{ stat.value }} <span class="text-xs font-medium sm:text-base">{{ stat.unit }}</span></dd>
          </div>
        </dl>
        <details class="mt-3 text-sm text-indigo-50">
          <summary class="cursor-pointer font-semibold">{{ totals.trips ? 'Travel breakdown' : 'How to count your trips' }}</summary>
          <div class="mt-2 space-y-1 wrap-anywhere">
            <p>After a trip ends, select “Mark as travelled” to include it in your totals. Filters don’t change these totals.</p>
            <p>Distance uses published lengths or straight-line estimates where available. Delay adds up late minutes across {{ totals.samples }} confirmed or observed {{ totals.samples === 1 ? "arrival" : "arrivals" }}.</p>
            <p v-if="totals.modes"><b>Transport</b> · {{ totals.modes }}</p>
            <p v-if="totals.operators"><b>Operators</b> · {{ totals.operators }}</p>
            <p v-if="totals.classes"><b>Train classes</b> · {{ totals.classes }}</p>
          </div>
        </details>
      </template>
    </header>

    <section v-if="!entries.length" class="ui-panel p-8 text-center">
      <p v-if="auth.isLoading.value || loading" role="status">Loading journey history…</p>
      <button v-else-if="!user" class="ui-button-secondary" @click="auth.loginWithRedirect({ appState: { target: '/account/history' } })">Log in to view your journeys</button>
      <p v-else-if="failed" role="alert">Couldn’t load journey history. <button class="font-bold underline" @click="load()">Try again</button></p>
      <template v-else>
        <span class="ui-icon material-symbols-outlined" aria-hidden="true">route</span>
        <h2 class="mt-3 text-lg font-bold">Your first trip starts here</h2>
        <p class="ui-body mt-1 mb-4">Select “I’m on it” on a journey to save it here and get travel alerts.</p>
        <router-link class="ui-button-secondary" :to="{ name: 'journeyplanner/home' }">Plan a journey</router-link>
      </template>
    </section>

    <template v-else>
      <div class="grid items-center gap-2 sm:grid-cols-2">
        <label class="ui-panel flex items-center gap-2 px-3 text-(--ui-muted)">
          <span class="material-symbols-outlined" aria-hidden="true">search</span>
          <input v-model="query" type="search" aria-label="Search journey history" placeholder="Search your trips"
            class="h-12 min-w-0 flex-1 border-0 bg-transparent px-0 text-base text-(--ui-text) sm:text-sm" />
        </label>
        <TabBar v-model="filter" :tabs="tabs" :persist="false" />
      </div>
      <p class="px-1 text-xs text-(--ui-muted)" role="status">
        {{ count }} of {{ entries.length }} {{ more ? 'loaded' : '' }} {{ entries.length === 1 ? 'trip' : 'trips' }} · Scheduled times in your time zone
        <span v-if="more">· Search and totals cover loaded trips only</span>
      </p>
      <p v-if="failed" role="alert" class="ui-time-cancelled">Couldn’t update history. Please try again.</p>
      <section v-if="!count" class="ui-panel p-6 text-center">
        <h2 class="mb-3 font-bold">No matching trips</h2>
        <button class="ui-button-secondary" @click="query = ''; filter = 'all'">Show all trips</button>
      </section>
      <section v-for="[day, trips] in groups" :key="day" class="min-w-0 space-y-2">
        <h2 class="flex items-center gap-3 px-1 text-sm font-bold">
          {{ dateLabel.format(new Date(day + 'T12:00:00')) }}
          <span class="h-px grow bg-(--ui-border)"></span>
        </h2>
        <HistoryTrip v-for="entry in trips" :key="entry.id" :entry="entry" :loading="loading"
          :finished="Date.parse(entry.legs.at(-1)?.scheduledArrival) <= now"
          @complete="complete(entry)" @remove="remove(entry.id)" />
      </section>
      <button v-if="more" class="ui-button-secondary" :disabled="loading" @click="load(true)">Load older trips</button>
      <details class="px-1 text-sm text-(--ui-muted)">
        <summary class="cursor-pointer py-3 font-semibold">Manage history</summary>
        <div class="flex flex-wrap gap-x-5 text-(--ui-time-cancelled)">
          <button class="min-h-11 hover:underline" :disabled="loading" @click="remove('all', true)">Remove trips saved over 90 days ago</button>
          <button class="min-h-11 hover:underline" :disabled="loading" @click="remove('all')">Clear history</button>
        </div>
      </details>
    </template>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import axios from 'axios'
import API from '@/API'
import { getApiAccessToken } from '@/auth'
import TabBar from '@/components/TabBar.vue'
import HistoryTrip from './HistoryTrip.vue'
import { trip } from '@/activeTrip'
import { travelTotals } from '@/trip.mjs'

const auth = useAuth0()
const user = computed(() => auth.isAuthenticated.value && auth.user.value?.sub)
const entries = ref([])
const loading = ref(false)
const failed = ref(false)
let generation = 0

const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 30000)
onUnmounted(() => clearInterval(timer))
const more = ref(false)
const totals = computed(() => travelTotals(entries.value))
const distance = computed(() => {
  const km = Number(totals.value.distance)
  return km ? '~' + km.toLocaleString('en-GB', { maximumFractionDigits: km >= 100 ? 0 : 1 }) : '—'
})
const stats = computed(() => [
  { label: 'Travelled', icon: 'check_circle', value: totals.value.trips, unit: totals.value.trips === 1 ? 'trip' : 'trips' },
  { label: 'Distance', icon: 'route', value: distance.value, unit: 'km' },
  { label: 'Total delay', icon: 'schedule', value: totals.value.samples ? totals.value.delay : '—', unit: 'min' }
])
const query = ref('')
const filter = ref('all')
const tabs = [{ id: 'all', name: 'All trips' }, { id: 'saved', name: 'Saved' }, { id: 'travelled', name: 'Travelled' }]
const dateLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' })
const groups = computed(() => {
  const search = query.value.trim().toLowerCase()
  const days = new Map()
  for (const entry of entries.value) {
    const status = entry.completed ? 'travelled' : 'saved'
    if (filter.value !== 'all' && filter.value !== status) continue
    if (search && !entry.legs.some(leg => [
      leg.originName, leg.destinationName, leg.transportType, leg.serviceName,
      leg.operatorName || leg.operatorRef, leg.vehicleRef, leg.serviceDate
    ].join(' ').toLowerCase().includes(search))) continue
    const day = entry.legs[0].serviceDate || entry.savedAt.slice(0, 10)
    if (!days.has(day)) days.set(day, [])
    days.get(day).push(entry)
  }
  return [...days].sort(([a], [b]) => b.localeCompare(a))
})
const count = computed(() => groups.value.reduce((sum, [, trips]) => sum + trips.length, 0))

async function request(method, path, params, apply) {
  const id = ++generation
  failed.value = false
  loading.value = !!user.value
  if (!user.value) return
  try {
    const token = await getApiAccessToken(auth)
    if (id !== generation) return
    const response = await axios({
      url: API.URL + '/core/journey_monitor/history' + path, method, params,
      headers: { Authorization: 'Bearer ' + token }, timeout: 12000
    })
    if (id === generation) apply(response.data)
  } catch {
    if (id === generation) failed.value = true
  } finally {
    if (id === generation) loading.value = false
  }
}
function load(append = false) {
  if (!append) entries.value = []
  const last = entries.value.at(-1)
  return request('get', '', last && { after: last.id, savedAt: last.savedAt }, page => {
    more.value = page.length === 50
    entries.value.push(...page)
  })
}
function complete(entry) {
  return request('put', '/' + entry.id + '/completed', { value: !entry.completed }, result => Object.assign(entry, result))
}
function remove(id, older = false) {
  const action = older ? 'Remove trips saved more than 90 days ago?' : id === 'all' ? 'Clear your entire history?' : 'Remove this trip from history?'
  if (!window.confirm(action + ' This cannot be undone. Active alerts will continue.')) return
  const params = older ? { before: new Date(Date.now() - 90 * 86400000).toISOString() } : {}
  return request('delete', '/' + id, params, () => load())
}
watch([user, () => trip.active?.historyId], () => load(), { immediate: true })
</script>

<style scoped>
.overview {
  background: linear-gradient(115deg, #37385f, #595b9b 65%, #696aad);
}
</style>
