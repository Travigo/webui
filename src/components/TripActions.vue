<template>
  <div v-if="legs.length" class="font-bold" :class="single ? 'journey-actions mt-3 grid grid-cols-3 gap-1.5 text-xs sm:flex sm:flex-wrap sm:gap-2 sm:text-sm' : 'my-2 flex flex-wrap items-center gap-2 text-sm'">
    <button type="button" :aria-pressed="active" :disabled="trip.busy || trip.loading"
      :title="single ? description : undefined"
      :aria-description="single ? description : undefined"
      class="disabled:opacity-60"
      :class="{ 'inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-blue px-3 text-white': !single }"
      @click="toggle"
    >
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ actionIcon }}</span>
      {{ active ? 'Undo trip' : 'I’m on it' }}
    </button>
    <router-link :to="alternativeRoute(legs, 0, search)"
      :class="{ 'inline-flex min-h-11 items-center rounded-xl bg-(--ui-subtle) px-3 text-(--ui-text)': !single }"
    >
      <span v-if="single" class="material-symbols-outlined text-[18px]" aria-hidden="true">alt_route</span>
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
const actionIcon = computed(() => {
  if (props.single) return active.value ? 'undo' : 'check_circle'
  return active.value ? 'notifications_off' : 'notifications_active'
})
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

<style scoped>
.journey-actions > :deep(:is(button, a)) {
  display: inline-flex;
  min-height: 2.75rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.375rem 0.125rem;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-control-radius);
  color: var(--ui-accent);
  transition: background-color var(--motion-feedback);
}

.journey-actions > :deep(:is(button, a):hover),
.journey-actions > :deep([aria-expanded="true"]),
.journey-actions > button:first-child {
  background: var(--ui-subtle);
}

.journey-actions > button[aria-pressed="true"] {
  background: var(--ui-accent);
  color: var(--ui-on-primary);
}

@media (min-width: 640px) {
  .journey-actions > :deep(:is(button, a)) {
    flex-direction: row;
    gap: 0.375rem;
    padding-inline: 0.875rem;
  }
}
</style>
