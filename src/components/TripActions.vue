<template>
  <div v-if="legs.length" class="font-bold" :class="single ? 'mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap' : 'my-2 flex flex-wrap items-center gap-2 text-sm'">
    <button type="button" :aria-pressed="signedIn ? active : undefined"
      :aria-haspopup="signedIn ? undefined : 'dialog'" :disabled="disabled"
      :title="description"
      :aria-description="description"
      class="disabled:cursor-not-allowed disabled:grayscale disabled:opacity-60"
      :class="[{ 'grayscale opacity-60': !signedIn }, single
        ? [journeyButton, active ? 'ui-button-secondary' : 'ui-button-primary']
        : 'inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-blue px-3 text-white']"
      @click="toggle"
    >
      <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ actionIcon }}</span>
      {{ active ? 'Undo trip' : 'I’m on it' }}
    </button>
    <router-link :to="alternativeRoute(legs, 0, search)"
      :class="single
        ? [journeyButton, 'ui-button-secondary']
        : 'inline-flex min-h-11 items-center rounded-xl bg-(--ui-subtle) px-3 text-(--ui-text)'"
    >
      <span v-if="single" class="material-symbols-outlined text-[18px]" aria-hidden="true">alt_route</span>
      <template v-if="single">Alternatives<span class="sr-only"> for this journey</span></template>
      <template v-else>Alternative departures</template>
    </router-link>
    <p v-if="trip.error" role="alert" class="col-span-full w-full text-xs text-red-600">{{ trip.error }}</p>
    <p v-else-if="!single && active" role="status" class="w-full text-xs text-(--ui-muted)">
      Monitoring {{ trip.active.legs.length }} {{ trip.active.legs.length === 1 ? 'leg' : 'legs' }}.
      <template v-if="trip.active.historyId">
        Undo stops alerts and removes this trip from <router-link class="underline" :to="{ name: 'account/history' }">journey history</router-link>.
      </template>
    </p>
    <p v-else-if="!single" class="w-full text-xs text-(--ui-muted)">“I’m on it” saves this trip to your history and enables alerts using your notification settings.</p>
  </div>
  <Modal
    v-if="legs.length && !signedIn"
    v-model:open="accountPromptOpen"
    size="sm"
    title="Track this trip"
    subtitle="You need a free Travigo account to save this trip to your history and get travel alerts."
  >
    <div class="flex flex-wrap gap-2">
      <button type="button" class="ui-button-primary grow" @click="signIn(true)">Create free account</button>
      <button type="button" class="ui-button-secondary grow" @click="signIn()">Sign in</button>
    </div>
  </Modal>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import Modal from './Modal.vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { alternativeRoute, matchesMonitoredTrip } from '@/trip.mjs'
import { trip, updateTrip } from '@/activeTrip'
const props = defineProps({ legs: { type: Array, required: true }, single: Boolean, search: Object })
const journeyButton = 'max-sm:px-2! max-[360px]:flex-col max-[360px]:gap-1! max-[360px]:py-1.5 max-[360px]:text-xs!'
const auth = useAuth0()
const route = useRoute()
const accountPromptOpen = ref(false)
const signedIn = computed(() => !auth.isLoading.value && auth.isAuthenticated.value)
const disabled = computed(() => auth.isLoading.value || trip.busy || trip.loading)
const active = computed(() => signedIn.value && matchesMonitoredTrip(trip.active?.legs, props.legs, props.single))
const actionIcon = computed(() => {
  if (props.single) return active.value ? 'undo' : 'check_circle'
  return active.value ? 'notifications_off' : 'notifications_active'
})
const description = computed(() => {
  if (!signedIn.value) return 'A free Travigo account is required to track this trip'
  if (!active.value) return 'Save to journey history and enable trip alerts'
  return trip.active.historyId ? 'Stop alerts and remove this trip from journey history' : 'Stop trip alerts'
})
function signIn(register = false) {
  return auth.loginWithRedirect({
    appState: { target: route.fullPath },
    authorizationParams: register ? { screen_hint: 'signup' } : {}
  })
}
async function toggle() {
  if (disabled.value) return
  if (!signedIn.value) {
    accountPromptOpen.value = true
    return
  }
  if (!active.value && trip.active && !window.confirm('Switch monitoring to this trip? Your previous trip will stay in history.')) return
  await updateTrip(auth, active.value ? 'delete' : 'put', active.value ? undefined : props.legs, props.search)
}
</script>
