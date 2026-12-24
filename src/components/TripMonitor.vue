<template>
  <details v-if="trip.active" class="ui-panel my-2 px-3 py-2 text-sm text-(--ui-text)" :open="!!warning">
    <summary class="cursor-pointer font-bold" :class="{ 'text-amber-700 dark:text-amber-300': warning }">
      {{ warning || 'Monitoring your trip' }} · {{ legs.length }} {{ legs.length === 1 ? 'leg' : 'legs' }}
    </summary>
    <p v-if="trip.error" role="alert" class="mt-2 text-amber-700">Refresh failed. Showing the last known times.</p>
    <ol class="divide-y divide-(--ui-border)">
      <li v-for="(leg, i) in legs" :key="i" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <router-link :to="{ name: 'journeys/view', params: { id: leg.journeyRef }, query: { date: leg.serviceDate, from: leg.origin, to: leg.destination, board: leg.board, alight: leg.alight } }" class="min-w-0">
          <p class="font-semibold wrap-anywhere">{{ leg.originName || leg.origin }} → {{ leg.destinationName || leg.destination }}</p>
          <strong v-if="leg.departure">{{ i + 1 }} · {{ clock(leg.departure) }} → {{ clock(leg.arrival) }}</strong>
          <span v-if="leg.platform"> · Platform {{ leg.platform }}</span>
          <p v-if="leg.departure" class="text-xs text-(--ui-muted)">{{ evidence(leg) }}</p>
          <p v-if="issue(leg)" class="font-bold text-amber-700 dark:text-amber-300">{{ issue(leg) }}</p>
        </router-link>
        <router-link :to="alternativeRoute(legs, i, trip.active.search)" class="py-2 text-xs font-bold underline">Alternatives</router-link>
      </li>
    </ol>
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-(--ui-muted)">
      <span>Monitoring until {{ clock(trip.active.expiresAt) }}</span>
      <button type="button" class="min-h-11 font-bold underline" :disabled="trip.busy" @click="updateTrip(auth, 'delete')">Stop monitoring</button>
    </div>
  </details>
</template>

<script setup>
import { computed, onUnmounted, watch, ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { trip, resetTrip, updateTrip } from '@/activeTrip'
import { alternativeRoute, liveInfo } from '@/trip.mjs'
const auth = useAuth0()
const user = computed(() => auth.isAuthenticated.value && auth.user.value?.sub)
const legs = computed(() => trip.active?.legs || [])
const now = ref(Date.now())
const clock = value => value.slice(11, 16)
function evidence(leg) {
  if (!leg.reliability && !(Date.parse(leg.updatedAt) > 0)) return 'Timetable'
  return liveInfo({
    ModificationDateTime: leg.updatedAt,
    VehicleLocationObservedAt: leg.updatedAt,
    Reliability: leg.reliability,
    TimeoutDurationMinutes: leg.timeoutDurationMinutes
  }, now.value).label
}
function issue(leg) {
  if (leg.cancelled) return 'Service cancelled or route changed'
  if (leg.missedConnection) return 'Connection at risk'
  const delay = Math.round((Date.parse(leg.arrival) - Date.parse(leg.scheduledArrival)) / 60000)
  return delay >= 2 ? delay + ' min late' : ''
}
const warning = computed(() => trip.active?.unavailable ? 'Timetable changed · times unavailable' : legs.value.map(issue).find(Boolean))
watch(user, value => { resetTrip(); if (value) updateTrip(auth) }, { immediate: true })
function refresh() {
  now.value = Date.now()
  // The background worker may have extended the expiry during a delay.
  if (user.value && !document.hidden && (trip.active || trip.error)) updateTrip(auth)
}
const timer = setInterval(refresh, 45000)
document.addEventListener('visibilitychange', refresh)
onUnmounted(() => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) })
</script>
