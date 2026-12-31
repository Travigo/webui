<template>
  <div class="ui-page ui-page-stack">
    <PageHeader eyebrow="Account" title="Journey history" subtitle="Trips saved with “I’m on it”." icon="history">
      <template v-if="entries.length">
        <dl class="ui-subtle grid grid-cols-3 divide-x divide-(--ui-border) py-3 text-center tabular-nums sm:py-4">
          <div v-for="stat in stats" :key="stat.label" class="min-w-0 px-1">
            <dt class="flex items-center justify-center gap-1.5 text-xs font-semibold text-(--ui-muted) sm:text-sm">
              <span aria-hidden="true" class="material-symbols-outlined hidden text-[18px] text-(--ui-accent) sm:inline-block">{{ stat.icon }}</span>
              {{ stat.label }}
            </dt>
            <dd class="mt-1 text-lg font-bold tracking-tight wrap-anywhere sm:text-2xl">
              {{ stat.value }} <span v-if="stat.value !== '—'" class="text-xs font-medium tracking-normal text-(--ui-muted) sm:text-sm">{{ stat.unit }}</span>
            </dd>
          </div>
        </dl>
        <details class="ui-disclosure group text-sm text-(--ui-muted)">
          <summary class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-(--ui-accent)">
            {{ totals.trips ? 'Travel breakdown' : 'How to count your trips' }}
            <span aria-hidden="true" class="material-symbols-outlined text-xl transition-transform duration-(--motion-sheet) group-open:rotate-180">expand_more</span>
          </summary>
          <div class="space-y-2 wrap-anywhere">
            <p>After a trip ends, select “Mark as travelled” to include it in your totals. Filters don’t change these totals.</p>
            <p>Distance uses published lengths or straight-line estimates where available. Delay adds up late minutes across {{ totals.samples }} confirmed or observed {{ totals.samples === 1 ? "arrival" : "arrivals" }}.</p>
            <p v-if="totals.modes"><b>Transport</b> · {{ totals.modes }}</p>
            <p v-if="totals.operators"><b>Operators</b> · {{ totals.operators }}</p>
            <p v-if="totals.classes"><b>Train classes</b> · {{ totals.classes }}</p>
          </div>
        </details>
      </template>
    </PageHeader>

    <p v-if="auth.isLoading.value || (loading && !entries.length)" class="ui-panel ui-body p-5 text-center" role="status">Loading journey history…</p>
    <SignInPrompt v-else-if="!user" title="Sign in to view your trips" message="See your saved journeys, distance travelled and delays." />
    <Notice v-else-if="failed && !entries.length" type="error" role="alert">
      Couldn’t load journey history. <button class="font-bold underline" @click="load()">Try again</button>
    </Notice>
    <EmptyState v-else-if="!entries.length" class="ui-panel" icon="route" title="Your first trip starts here"
      message="Select “I’m on it” on a journey to save it here and get travel alerts.">
      <router-link class="ui-button-primary" :to="{ name: 'journeyplanner/home' }">Plan a journey</router-link>
    </EmptyState>

    <template v-else>
      <div class="grid items-center gap-2 sm:grid-cols-2">
        <ListFilter v-model="query" label="Search journey history" placeholder="Search your trips" />
        <TabBar v-model="filter" :tabs="tabs" :persist="false" />
      </div>
      <p class="px-1 text-xs text-(--ui-muted)" role="status">
        {{ count }} of {{ entries.length }} {{ more ? 'loaded' : '' }} {{ entries.length === 1 ? 'trip' : 'trips' }} · Scheduled times in your time zone
        <span v-if="more">· Search and totals cover loaded trips only</span>
      </p>
      <p v-if="failed" role="alert" class="ui-time-cancelled">Couldn’t update history. Please try again.</p>
      <EmptyState v-if="!count" class="ui-panel" icon="search_off" title="No matching trips">
        <button class="ui-button-secondary" @click="query = ''; filter = 'all'">Show all trips</button>
      </EmptyState>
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
      <details class="ui-disclosure group px-1 text-sm text-(--ui-muted)">
        <summary class="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold">
          Manage history
          <span aria-hidden="true" class="material-symbols-outlined text-xl transition-transform duration-(--motion-sheet) group-open:rotate-180">expand_more</span>
        </summary>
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
import EmptyState from '@/components/EmptyState.vue'
import Notice from '@/components/Notice.vue'
import ListFilter from '@/components/ListFilter.vue'
import PageHeader from '@/components/PageHeader.vue'
import SignInPrompt from '@/components/SignInPrompt.vue'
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
