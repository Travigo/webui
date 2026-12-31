<template>
  <article class="ui-panel text-sm wrap-anywhere">
    <div class="divide-y divide-(--ui-divider) px-4 sm:px-5">
      <div v-for="(leg, index) in entry.legs" :key="index" class="py-4">
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <span class="flex min-w-0 items-center gap-1.5 rounded-lg bg-(--ui-subtle) px-2 py-1 font-bold">
            <span class="material-symbols-outlined brand-blue text-lg" aria-hidden="true">{{ icons[leg.transportType] || 'route' }}</span>
            {{ leg.serviceName || leg.transportType || 'Service' }}
          </span>
          <span v-if="(leg.operatorName || leg.operatorRef) !== leg.serviceName" class="text-(--ui-muted)">{{ leg.operatorName || leg.operatorRef }}</span>
          <span v-if="leg.cancelled" class="ui-time-cancelled ml-auto font-semibold">Cancellation reported</span>
          <span v-else-if="leg.arrival" class="ml-auto text-xs font-semibold" :class="arrivalClass(leg)">
            {{ evidence(leg.arrival.evidence) }} · {{ difference(leg, 'arrival') }}
          </span>
          <span v-else-if="finished" class="ml-auto text-xs text-(--ui-muted)">Arrival time unavailable</span>
        </div>
        <component :is="leg.scheduleFingerprint ? RouterLink : 'div'"
          :to="leg.scheduleFingerprint ? journeyLink(leg) : undefined"
          class="group flex items-center gap-2" :aria-label="leg.scheduleFingerprint ? 'View journey from ' + origin(leg) + ' to ' + destination(leg) : undefined">
          <div class="min-w-0 flex-1 space-y-2 text-base font-bold">
            <div v-for="(stop, i) in [origin(leg), destination(leg)]" :key="i" class="stop flex items-start gap-3">
              <span class="w-12 shrink-0 text-sm leading-6 font-semibold tabular-nums">
                <span class="sr-only">Scheduled </span>{{ clock(i ? leg.scheduledArrival : leg.scheduledDeparture) }}
              </span>
              <span class="marker" aria-hidden="true"></span>
              <span :class="{ 'group-hover:underline': leg.scheduleFingerprint }">{{ stop }}</span>
            </div>
          </div>
          <span v-if="leg.scheduleFingerprint" aria-hidden="true" class="material-symbols-outlined brand-blue text-xl">chevron_right</span>
        </component>
      </div>
    </div>

    <footer class="flex flex-wrap items-center justify-between gap-x-2 border-t border-(--ui-divider) px-3 py-1 sm:px-5">
      <button class="group flex min-h-11 items-center gap-1 font-semibold" :aria-expanded="expanded" @click="expanded = !expanded">
        <span class="group-hover:underline">Details</span>
        <span class="material-symbols-outlined text-lg transition-transform duration-(--motion-sheet)" :class="{ 'rotate-180': expanded }" aria-hidden="true">expand_more</span>
      </button>
      <span v-if="entry.completed" class="ui-time-live flex items-center gap-1 font-bold">
        <span class="material-symbols-outlined" aria-hidden="true">check_circle</span> Travelled
      </span>
      <button v-else-if="finished" class="ui-button-secondary" :disabled="loading" @click="$emit('complete')">Mark as travelled</button>
      <span v-else class="brand-blue font-bold">Saved</span>
    </footer>

    <Transition name="ui-expand">
      <div v-if="expanded">
        <div class="space-y-3 rounded-b-(--ui-panel-radius) bg-(--ui-subtle) p-4 sm:px-5">
          <p class="text-xs text-(--ui-muted)">Saved {{ new Date(entry.savedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' }) }} · All times in your time zone</p>
          <div v-for="(leg, index) in entry.legs" :key="index" class="space-y-1">
            <h3 class="font-bold">{{ [leg.transportType, leg.serviceName, leg.serviceDate].filter(Boolean).join(' · ') }}</h3>
            <p>Scheduled {{ clock(leg.scheduledDeparture) }} → {{ clock(leg.scheduledArrival) }}<template v-if="leg.distanceMetres"> · ~{{ (leg.distanceMetres / 1000).toFixed(1) }} km</template></p>
            <template v-for="key in ['departure', 'arrival']" :key="key">
              <p v-if="leg[key]">{{ key === 'arrival' ? 'Arrival' : 'Departure' }} {{ clock(leg[key].at) }} · {{ evidence(leg[key].evidence) }} · {{ difference(leg, key) }}</p>
            </template>
            <p v-if="leg.vehicleRef">Vehicle {{ leg.vehicleRef }}</p>
            <p v-for="(train, i) in leg.trains" :key="i">
              {{ [train.class && 'Class ' + train.class, train.unit && 'Unit ' + train.unit].filter(Boolean).join(' · ') }}
            </p>
          </div>
          <div class="flex flex-wrap justify-between gap-x-4">
            <button v-if="entry.completed && finished" class="min-h-11 font-semibold hover:underline" :disabled="loading" @click="$emit('complete')">Mark as saved</button>
            <button class="ui-time-cancelled min-h-11 hover:underline" :disabled="loading" @click="$emit('remove')">Remove trip</button>
          </div>
        </div>
      </div>
    </Transition>
  </article>
</template>

<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

defineProps({ entry: Object, loading: Boolean, finished: Boolean })
defineEmits(['complete', 'remove'])
const expanded = ref(false)
const icons = { Rail: 'train', Bus: 'directions_bus', Coach: 'airport_shuttle', Tram: 'tram', Metro: 'subway', Ferry: 'directions_boat', Air: 'flight', Taxi: 'local_taxi' }
const origin = leg => leg.originName || `Stop ${leg.board + 1}`
const destination = leg => leg.destinationName || `Stop ${leg.alight + 1}`
const clock = at => Date.parse(at) > 0 ? new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'
const evidence = type => ({ provider_actual: 'Confirmed', observed_at_stop: 'Observed at stop', gps_estimate: 'GPS estimate', forecast: 'Forecast' })[type] || 'Unverified'

function journeyLink(leg) {
  return { name: 'journeys/view', params: { id: leg.journeyRef }, query: { date: leg.serviceDate, schedule: leg.scheduleFingerprint, board: leg.board, alight: leg.alight } }
}

function arrivalClass(leg) {
  if (!['provider_actual', 'observed_at_stop'].includes(leg.arrival.evidence)) return 'text-(--ui-muted)'
  return minutes(leg, 'arrival') > 0 ? 'ui-time-delayed' : 'ui-time-live'
}

function minutes(leg, key) {
  const scheduled = key === 'arrival' ? leg.scheduledArrival : leg.scheduledDeparture
  return Math.round((Date.parse(leg[key].at) - Date.parse(scheduled)) / 60000)
}

function difference(leg, key) {
  const mins = minutes(leg, key)
  return mins ? Math.abs(mins) + (mins > 0 ? ' min late' : ' min early') : 'On time'
}
</script>

<style scoped>
.marker {
  position: relative;
  flex: none;
  align-self: stretch;
  width: 10px;
}
.marker::before {
  content: '';
  position: absolute;
  top: 7px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--brand-blue);
  border-radius: 50%;
}
.stop:first-child .marker::before {
  background: var(--brand-blue);
}
.stop:first-child .marker::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 12px;
  bottom: calc(-0.5rem - 7px);
  width: 2px;
  background: var(--brand-blue);
}
</style>
