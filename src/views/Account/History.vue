<template>
  <div class="ui-page ui-page-stack">
    <PageHeader eyebrow="Account" title="Journey history" icon="history" variant="panel"
      subtitle="Trips saved with “I’m on it”. Mark trips you took to include them in your totals." />
    <p v-if="auth.isLoading.value || (loading && !entries.length)" role="status">Loading journey history…</p>
    <button v-else-if="!user" class="font-bold underline" @click="auth.loginWithRedirect({ appState: { target: '/account/history' } })">Log in to view your journeys</button>
    <p v-else-if="failed && !entries.length" role="alert">Couldn’t load journey history. <button class="font-bold underline" @click="load()">Try again</button></p>
    <p v-else-if="!entries.length" class="ui-panel p-4">You haven’t saved any trips yet.</p>
    <section v-else class="ui-panel space-y-2 p-4 text-sm">
      <h2 class="font-bold">Travel totals · {{ totals.trips }} completed trips</h2>
      <p v-if="totals.trips">{{ totals.distance }} km estimated · {{ totals.delay }} min late across {{ totals.samples }} observed arrivals</p>
      <p v-if="totals.modes">{{ totals.modes }}</p>
      <p v-if="totals.operators">{{ totals.operators }}</p>
      <p v-if="totals.classes">Train classes · {{ totals.classes }}</p>
      <p class="text-xs text-(--ui-muted)">Totals cover loaded trips. Distances use published leg lengths or straight-line estimates where available. Delay excludes early arrivals and estimates.</p>
      <div class="flex flex-wrap gap-x-4">
        <button class="min-h-11 underline" :disabled="loading" @click="remove('all', true)">Remove trips older than 90 days</button>
        <button class="min-h-11 underline" :disabled="loading" @click="remove('all')">Clear history</button>
      </div>
    </section>
    <p v-if="failed && entries.length" role="alert">Couldn’t update history. Please try again.</p>
    <article v-for="entry in entries" :key="entry.id" class="ui-panel divide-y divide-(--ui-border) px-4">
      <div class="flex flex-wrap items-center gap-x-4 text-sm">
        <strong class="mr-auto">{{ entry.completed ? 'Completed' : 'Saved' }} · {{ new Date(entry.savedAt).toLocaleDateString() }}</strong>
        <button v-if="finished(entry)" class="min-h-11 font-bold underline" :disabled="loading" @click="complete(entry)">{{ entry.completed ? 'Mark as saved' : 'Mark as travelled' }}</button>
        <button class="min-h-11 underline" :disabled="loading" @click="remove(entry.id)">Remove</button>
      </div>
      <div v-for="(leg, index) in entry.legs" :key="index" class="py-3 wrap-anywhere">
        <p class="text-xs font-semibold text-(--ui-muted)">{{ [leg.serviceDate, leg.transportType, leg.serviceName, leg.operatorName || leg.operatorRef].filter(Boolean).join(' · ') }}</p>
        <router-link v-if="leg.scheduleFingerprint" class="font-bold text-(--ui-text) hover:underline"
          :to="{ name: 'journeys/view', params: { id: leg.journeyRef }, query: { date: leg.serviceDate, schedule: leg.scheduleFingerprint, board: leg.board, alight: leg.alight } }">
          {{ leg.originName || `Stop ${leg.board + 1}` }} → {{ leg.destinationName || `Stop ${leg.alight + 1}` }}
        </router-link>
        <p v-else class="font-bold">{{ leg.originName }} → {{ leg.destinationName }}</p>
        <p v-if="leg.cancelled" class="text-sm font-semibold text-amber-700 dark:text-amber-300">Cancellation reported</p>
        <p v-if="Date.parse(leg.scheduledDeparture) > 0" class="text-sm">Scheduled {{ clock(leg.scheduledDeparture) }} → {{ clock(leg.scheduledArrival) }} · device time</p>
        <p v-for="key in ['departure', 'arrival']" :key="key" class="text-sm text-(--ui-muted)">
          <template v-if="leg[key]">{{ key === 'arrival' ? 'Arrival' : 'Departure' }} {{ clock(leg[key].at) }} · {{ evidence(leg[key].evidence) }} · {{ difference(leg, key) }}</template>
        </p>
        <p v-if="finished(entry) && !leg.arrival && !leg.cancelled" class="text-xs text-(--ui-muted)">Arrival time unavailable</p>
        <p v-if="leg.vehicleRef" class="text-sm">Vehicle {{ leg.vehicleRef }}</p>
        <p v-for="(train, i) in leg.trains" :key="i" class="text-sm">
          {{ [train.class && 'Class ' + train.class, train.unit && 'Unit ' + train.unit].filter(Boolean).join(' · ') }}
        </p>
      </div>
    </article>
    <button v-if="more && entries.length" class="ui-button-secondary" :disabled="loading" @click="load(true)">Load older trips</button>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import axios from 'axios'
import API from '@/API'
import { getApiAccessToken } from '@/auth'
import PageHeader from '@/components/PageHeader.vue'
import { trip } from '@/activeTrip'
import { travelTotals } from '@/trip.mjs'

const auth = useAuth0()
const user = computed(() => auth.isAuthenticated.value && auth.user.value?.sub)
const entries = ref([])
const loading = ref(false)
const failed = ref(false)
let generation = 0

const more = ref(false)
const totals = computed(() => travelTotals(entries.value))
const finished = entry => Date.parse(entry.legs.at(-1)?.scheduledArrival) <= Date.now()
const clock = at => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const evidence = type => ({ provider_actual: 'Confirmed', observed_at_stop: 'Observed at stop', gps_estimate: 'GPS estimate', forecast: 'Forecast' })[type] || 'Unverified'

function difference(leg, key) {
  const scheduled = key === 'arrival' ? leg.scheduledArrival : leg.scheduledDeparture
  const mins = Math.round((Date.parse(leg[key].at) - Date.parse(scheduled)) / 60000)
  return mins ? Math.abs(mins) + (mins > 0 ? ' min late' : ' min early') : 'On time'
}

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
