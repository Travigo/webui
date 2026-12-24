<template>
  <div v-if="legs.length" class="flex flex-wrap items-center font-bold" :class="single ? 'gap-1 text-xs sm:gap-2 sm:text-sm' : 'my-2 gap-2 text-sm'">
    <button type="button" :disabled="trip.busy || trip.loading" class="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-blue text-white disabled:opacity-60" :class="single ? 'px-2' : 'px-3'" @click="toggle">
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ active ? 'notifications_off' : 'notifications_active' }}</span>
      {{ active ? 'Stop monitoring' : 'I’m on it' }}
    </button>
    <router-link :to="alternativeRoute(legs, 0, search)" class="inline-flex min-h-11 items-center rounded-xl bg-(--ui-subtle) text-(--ui-text)" :class="single ? 'px-2' : 'px-3'">
      <template v-if="single">Alternatives<span class="sr-only"> for this journey</span></template>
      <template v-else>Alternative departures</template>
    </router-link>
    <slot />
    <p v-if="trip.error" role="alert" class="w-full text-xs text-red-600">{{ trip.error }}</p>
    <p v-else-if="active" role="status" class="w-full text-xs text-(--ui-muted)">Monitoring all {{ trip.active.legs.length }} {{ trip.active.legs.length === 1 ? 'leg' : 'legs' }}. Push alerts use your notification settings.</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useRoute } from 'vue-router'
import { alternativeRoute } from '@/trip.mjs'
import { trip, updateTrip } from '@/activeTrip'
const props = defineProps({ legs: { type: Array, required: true }, single: Boolean, search: Object })
const auth = useAuth0()
const route = useRoute()
const active = computed(() => {
  const saved = trip.active?.legs
  if (!saved) return false
  const matches = (a, b) => a.journeyRef === b.journeyRef && a.serviceDate === b.serviceDate
  if (props.single && saved.length > 1) return saved.some(leg => matches(leg, props.legs[0]))
  return saved.length === props.legs.length && saved.every((leg, i) => matches(leg, props.legs[i]) && leg.board === props.legs[i].board && leg.alight === props.legs[i].alight)
})
async function toggle() {
  if (!auth.isAuthenticated.value) return auth.loginWithRedirect({ appState: { target: route.fullPath } })
  if (!active.value && trip.active && !window.confirm('Replace the trip you’re currently monitoring?')) return
  await updateTrip(auth, active.value ? 'delete' : 'put', active.value ? undefined : props.legs, props.search)
}
</script>
