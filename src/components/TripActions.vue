<template>
  <div v-if="legs.length" class="font-bold" :class="single ? 'grid grid-cols-3 border-t border-(--ui-divider) pt-1 text-xs text-(--ui-muted)' : 'my-2 flex flex-wrap items-center gap-2 text-sm'">
    <button type="button" :aria-pressed="active" :disabled="trip.busy || trip.loading"
      :title="single ? description : undefined"
      :aria-description="single ? description : undefined"
      class="inline-flex min-h-11 items-center gap-1.5 disabled:opacity-60"
      :class="single ? 'flex-col justify-center rounded-lg text-brand-blue hover:bg-(--ui-subtle) sm:flex-row dark:text-brand-blue-light' : 'rounded-xl bg-brand-blue px-3 text-white'"
      @click="toggle"
    >
      <span class="material-symbols-outlined" :class="single ? 'text-[18px]!' : 'text-[18px]'" aria-hidden="true">{{ active ? 'notifications_off' : 'notifications_active' }}</span>
      {{ active ? 'Undo trip' : 'I’m on it' }}
    </button>
    <router-link :to="alternativeRoute(legs, 0, search)"
      class="inline-flex min-h-11 items-center"
      :class="single ? 'flex-col justify-center rounded-lg gap-1.5 hover:bg-(--ui-subtle) sm:flex-row' : 'rounded-xl bg-(--ui-subtle) px-3 text-(--ui-text)'"
    >
      <span v-if="single" class="material-symbols-outlined text-[18px]!" aria-hidden="true">alt_route</span>
      <template v-if="single">Alternatives<span class="sr-only"> for this journey</span></template>
      <template v-else>Alternative departures</template>
    </router-link>
    <slot />
    <p v-if="trip.error" role="alert" class="col-span-full w-full text-xs text-red-600">{{ trip.error }}</p>
    <p v-else-if="!single && active" role="status" class="w-full text-xs text-(--ui-muted)">
      Monitoring {{ trip.active.legs.length }} {{ trip.active.legs.length === 1 ? 'leg' : 'legs' }}.
      <template v-if="trip.active.historyId">
        Undo stops alerts and removes this trip from <router-link class="underline" :to="{ name: 'account/history' }">journey history</router-link>.
      </template>
    </p>
    <p v-else-if="!single" class="w-full text-xs text-(--ui-muted)">“I’m on it” saves this trip to your history and enables alerts using your notification settings.</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useRoute } from 'vue-router'
import { alternativeRoute, matchesMonitoredTrip } from '@/trip.mjs'
import { trip, updateTrip } from '@/activeTrip'
const props = defineProps({ legs: { type: Array, required: true }, single: Boolean, search: Object })
const auth = useAuth0()
const route = useRoute()
const active = computed(() => matchesMonitoredTrip(trip.active?.legs, props.legs, props.single))
const description = computed(() => {
  if (!active.value) return 'Save to journey history and enable trip alerts'
  return trip.active.historyId ? 'Stop alerts and remove this trip from journey history' : 'Stop trip alerts'
})
async function toggle() {
  if (!auth.isAuthenticated.value) return auth.loginWithRedirect({ appState: { target: route.fullPath } })
  if (!active.value && trip.active && !window.confirm('Switch monitoring to this trip? Your previous trip will stay in history.')) return
  await updateTrip(auth, active.value ? 'delete' : 'put', active.value ? undefined : props.legs, props.search)
}
</script>
