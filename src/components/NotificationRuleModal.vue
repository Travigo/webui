<template>
  <Modal v-model:open="open" :title="title" :subtitle="subject.entityName" icon="notifications_active"
    :close-disabled="busy" close-label="Close notifications" body-class="overflow-y-auto space-y-4 p-4">
    <p v-if="loading" role="status">Checking existing notifications…</p>
    <p v-else-if="failed" role="alert">
      Could not load notifications.
      <button class="ui-button-secondary" @click="$emit('retry')">Try again</button>
    </p>
    <NotificationRuleRows v-else-if="view === 'list'" :rules="rules" :stops="stops"
      @busy="busy = $event" @edit="edit" @removed="removed" />
    <fieldset v-else-if="view === 'form'" ref="form" class="min-w-0 scroll-mt-4 space-y-3 text-sm outline-none" tabindex="-1" :disabled="busy">
      <section v-if="journey">
        <div role="group" aria-label="Schedule" class="grid grid-cols-2 gap-1 rounded-xl bg-[var(--ui-subtle)] p-1">
          <button type="button" class="mode" :aria-pressed="once" @click="once = true">
            <span class="material-symbols-outlined" aria-hidden="true">event</span>
            {{ subject.runDate ? 'This run' : 'One date' }}
          </button>
          <button type="button" class="mode" :aria-pressed="!once" @click="once = false">
            <span class="material-symbols-outlined" aria-hidden="true">repeat</span>Repeat
          </button>
        </div>
        <label v-if="once && !subject.runDate" class="mt-2 flex flex-wrap items-center justify-between gap-2 font-semibold">
          Journey date
          <input v-model="date" type="date" class="min-h-11 rounded-lg border border-[var(--ui-border)] bg-transparent px-2">
        </label>
      </section>
      <section v-if="!once">
        <h3 v-if="!journey" class="font-bold">Days</h3>
        <div class="my-2 flex flex-wrap gap-2">
          <button v-for="preset in DAY_PRESETS" :key="preset.label" class="chip" :aria-pressed="sameSelection(days, preset.values)"
            @click="days = [...preset.values]">{{ preset.label }}</button>
        </div>
        <div class="grid grid-cols-7 gap-1">
          <button v-for="day in NOTIFICATION_DAYS_OF_WEEK" :key="day" class="chip px-0!" :aria-label="day" :aria-pressed="days.includes(day)"
            @click="days = days.includes(day) ? days.filter(value => value !== day) : [...days, day]">{{ day.slice(0, 2) }}</button>
        </div>
      </section>
      <section v-if="journey">
        <h3 class="mb-2 font-bold">Journey updates</h3>
        <p v-if="editing" class="ui-meta">Choose one journey update or a set of service alerts for this rule.</p>
        <div class="grid gap-2 sm:grid-cols-2">
          <label v-for="event in JOURNEY_EVENTS.slice(0, 4)" :key="event.value" class="choice event" :class="{ selected: events.includes(event.value) }">
            <input v-model="events" type="checkbox" :value="event.value" @change="chooseEvent(event.value)">
            {{ event.label }}
          </label>
        </div>
        <details :open="extraEventsSelected">
          <summary class="cursor-pointer pt-3 font-semibold">Tracking updates</summary>
          <label v-for="event in JOURNEY_EVENTS.slice(4)" :key="event.value" class="choice">
            <input v-model="events" type="checkbox" :value="event.value" @change="chooseEvent(event.value)">
            {{ event.label }}
          </label>
        </details>
      </section>

      <section v-if="platform">
        <h3 class="font-bold">At which stops?</h3>
        <p v-if="loadingStops" role="status">Loading stops…</p>
        <p v-else-if="!options.length" role="alert">Stops unavailable. <button class="underline" @click="loadStops">Try again</button></p>
        <template v-else>
          <div class="my-2 flex flex-wrap items-center gap-2">
            <button class="chip" :aria-pressed="allStops" @click="selectedStops = allStops ? [] : options.map(stop => stop.value)">All stops</button>
            <span class="ui-meta">{{ selectedStops.length }} selected</span>
          </div>
          <input v-if="options.length > 6" v-model="search" type="search" aria-label="Find a stop" placeholder="Find a stop"
            class="w-full rounded-lg border border-slate-300 p-2 dark:border-slate-700">
          <p v-if="!visibleStops.length" class="ui-meta py-2">No matching stops</p>
          <label v-for="stop in visibleStops" :key="stop.value" class="choice">
            <input v-model="selectedStops" type="checkbox" :value="stop.value">{{ stop.label }}
          </label>
          <button v-if="!search && options.length > 6" class="min-h-11 font-semibold underline"
            :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? 'Show fewer stops' : 'Show all ' + options.length + ' stops' }}</button>
          <div v-if="unavailable.length" role="alert">
            These stops are no longer available.
            <button v-for="id in unavailable" :key="id" class="chip" @click="selectedStops = selectedStops.filter(value => value !== id)">
              Remove {{ stopNames.get(id) || id }}
            </button>
          </div>
        </template>
      </section>

      <details :open="!journey || alerts.length > 0">
        <summary class="cursor-pointer py-2 font-semibold">Service alerts{{ alerts.length ? ' (' + alerts.length + ')' : '' }}</summary>
        <p v-if="once" class="ui-meta">Only alerts specifically linked to this run.</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button v-for="preset in presets" :key="preset.label" class="chip" :aria-pressed="sameSelection(alerts, preset.values)"
            @click="alerts = sameSelection(alerts, preset.values) ? [] : [...preset.values]; chooseAlerts()">{{ preset.label }}</button>
        </div>
        <details :open="customAlerts">
          <summary class="cursor-pointer py-2 font-semibold">Choose alert types ({{ alerts.length }})</summary>
          <div class="grid sm:grid-cols-2">
            <label v-for="alert in SERVICE_ALERT_TYPE_OPTIONS" :key="alert.value" class="choice">
              <input v-model="alerts" type="checkbox" :value="alert.value" @change="chooseAlerts">{{ alert.label }}
            </label>
          </div>
        </details>
      </details>
    </fieldset>
    <NotificationDelivery v-if="open" @ready="deliveryReady = $event" @registered="$emit('registered')" />
    <template #footer>
      <div v-if="view === 'form'" class="mb-2 text-sm" aria-live="polite">
        <p v-if="error" class="font-semibold text-red-700 dark:text-red-300">{{ error }}</p>
        <div v-if="selectedDate" class="flex flex-wrap items-center justify-between gap-x-2">
          <span class="font-semibold">{{ serviceDateLabel(selectedDate) }} only</span>
          <span v-if="!editing && pending.length" class="ui-meta">{{ pending.length }} rule{{ pending.length === 1 ? '' : 's' }}</span>
        </div>
        <p v-if="hint && (!selectedDate || drafts.length || !supportsDate)" class="ui-meta">{{ hint }}</p>
        <p v-else-if="!selectedDate && !editing" class="ui-meta">{{ pending.length }} new rule{{ pending.length === 1 ? '' : 's' }}{{ remaining == null ? '' : ' · ' + remaining + ' available' }}</p>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button class="ui-button-secondary" :disabled="busy" @click="back">{{ view === 'form' && manage && rules.length ? 'Back' : 'Close' }}</button>
        <button v-if="view === 'list' && !loading && !failed" class="ui-button-primary" :disabled="busy" @click="edit()">Add notification</button>
        <button v-if="view === 'form'" class="ui-button-primary" :disabled="busy || Boolean(hint)" @click="save">
          {{ busy ? 'Saving…' : editing ? 'Save changes' : 'Save notifications' }}
        </button>
      </div>
    </template>
  </Modal>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import axios from 'axios'
import API from '@/API'
import Modal from './Modal.vue'
import NotificationRuleRows from './NotificationRuleRows.vue'
import NotificationDelivery from './NotificationDelivery.vue'
import subscriptions from '@/notificationSubscriptions'
import {
  DAY_PRESETS, JOURNEY_EVENTS, NOTIFICATION_DAYS_OF_WEEK, PLATFORM_EVENT_TYPES,
  SERVICE_ALERT_TYPE_OPTIONS, draftRules, journeyStops, sameRule, sameSelection, serviceDateLabel
} from '@/notificationRuleTypes'

const props = defineProps({
  subject: Object, rules: Array, stops: Array, loading: Boolean, failed: Boolean, manage: Boolean
})
const emit = defineEmits(['saved', 'removed', 'retry', 'registered'])
const auth = useAuth0()
const open = ref(false)
const view = ref('list')
const busy = ref(false)
const editing = ref(null)
const form = ref(null)
const events = ref([])
const alerts = ref([])
const days = ref([])
const once = ref(false)
const date = ref('')
const supportsDate = ref(null)
const selectedStops = ref([])
const fetchedStops = ref([])
const loadingStops = ref(false)
const stopNames = new Map()
const deliveryReady = ref(false)
const remaining = ref(null)
const error = ref('')
const allAlerts = SERVICE_ALERT_TYPE_OPTIONS.map(option => option.value)
const presets = [
  { label: 'All alerts', values: allAlerts },
  { label: 'Major disruption', values: ['StopClosed', 'ServiceSuspended', 'ServicePartSuspended', 'SevereDelays', 'JourneyCancelled'] },
  { label: 'Closures only', values: ['StopClosed'] }
]
const title = computed(() => {
  if (view.value === 'list') return 'Notifications'
  if (view.value === 'saved') return 'Saved · Check delivery'
  return editing.value ? 'Edit notification' : 'Notify me'
})
const journey = computed(() => props.subject.entityType === 'Journey')
const platform = computed(() => events.value.some(event => PLATFORM_EVENT_TYPES.has(event)))
const options = computed(() => props.stops?.length ? props.stops : fetchedStops.value)
const search = ref('')
const expanded = ref(false)
const visibleStops = computed(() => {
  if (search.value) return options.value.filter(stop => stop.label.toLowerCase().includes(search.value.trim().toLowerCase()))
  if (expanded.value || options.value.length <= 6) return options.value
  return options.value.filter((stop, index) => index < 3 || index === options.value.length - 1 ||
    (!allStops.value && selectedStops.value.includes(stop.value)))
})
const unavailable = computed(() => selectedStops.value.filter(id => !options.value.some(stop => stop.value === id)))
const allStops = computed(() => sameSelection(selectedStops.value, options.value.map(stop => stop.value)))
const extraEventsSelected = computed(() => JOURNEY_EVENTS.slice(4).some(event => events.value.includes(event.value)))
const customAlerts = computed(() => alerts.value.length > 0 && !presets.some(preset => sameSelection(alerts.value, preset.values)))
const selectedDate = computed(() => once.value ? date.value : '')
const drafts = computed(() => draftRules(props.subject, events.value, alerts.value, selectedStops.value, days.value, selectedDate.value))
const pending = computed(() => drafts.value.filter(rule => !props.rules.some(existing => existing.id !== editing.value?.id && sameRule(existing, rule))))
const hint = computed(() => {
  if (once.value && !date.value) return 'Choose a journey date.'
  if (once.value && supportsDate.value === null) return 'Checking availability…'
  if (once.value && !supportsDate.value) return 'One-off notifications are unavailable. Try again later.'
  if (!drafts.value.length) return journey.value ? 'Choose a journey update or service alert.' : 'Choose at least one service alert.'
  if (!once.value && !days.value.length) return 'Select at least one day.'
  if (platform.value && (loadingStops.value || !selectedStops.value.length || unavailable.value.length)) return 'Choose stops on this journey.'
  if (!pending.value.length) return 'Already subscribed to these notifications.'
  if (!editing.value && remaining.value != null && pending.value.length > remaining.value) return 'Not enough rules available. Select fewer updates or remove a rule.'
  return ''
})

let session = 0
function show(rule = null) {
  const current = ++session
  open.value = true
  busy.value = false
  deliveryReady.value = false
  remaining.value = null
  supportsDate.value = null
  fetchedStops.value = []
  loadingStops.value = false
  view.value = 'list'
  if (!props.manage || (!props.loading && !props.failed && !props.rules.length)) edit(rule)
  subscriptions.quota(auth).then(quota => {
    if (current !== session) return
    supportsDate.value = quota.supportsServiceDate
    if (!busy.value && remaining.value == null) remaining.value = quota.remaining
  }).catch(() => {
    // Older APIs silently ignore serviceDate and would create a repeating rule.
    if (current === session) supportsDate.value = false
  })
}
defineExpose({ show })
onBeforeUnmount(() => { session++ })

watch([() => props.loading, () => props.failed], () => {
  if (open.value && view.value === 'list' && !props.loading && !props.failed && !props.rules.length) edit()
})
watch([() => props.subject.entityType, () => props.subject.entityIdentifier, () => props.subject.runDate], () => {
  open.value = false
  session++
  stopNames.clear()
})
watch(options, stops => {
  for (const stop of stops) stopNames.set(stop.value, stop.label)
}, { immediate: true })
watch([platform, open, selectedDate], ([enabled, visible]) => {
  if (visible && enabled && !props.stops?.length) loadStops()
})

async function loadStops() {
  const current = session
  const run = selectedDate.value
  loadingStops.value = true
  try {
    const { data } = await axios.get(`${API.URL}/core/journeys/${encodeURIComponent(props.subject.entityIdentifier)}`, { params: { view: 'web', date: run || undefined } })
    if (session === current && run === selectedDate.value) fetchedStops.value = journeyStops(data.Path)
  } catch {
    if (session === current && run === selectedDate.value) fetchedStops.value = []
  } finally {
    if (session === current && run === selectedDate.value) loadingStops.value = false
  }
}

function edit(rule = null) {
  search.value = ''
  expanded.value = false
  editing.value = rule
  date.value = rule?.serviceDate || props.subject.runDate || ''
  once.value = journey.value && (rule ? Boolean(rule.serviceDate) : Boolean(date.value))
  error.value = ''
  const values = rule?.values
  events.value = values?.realtimeJourneyEvent ? [values.realtimeJourneyEvent] : []
  alerts.value = values?.serviceAlertTypes ? [...(values.serviceAlertTypes.length ? values.serviceAlertTypes : allAlerts)] : []
  days.value = [...(values?.daysOfWeek || NOTIFICATION_DAYS_OF_WEEK)]
  selectedStops.value = [...(values?.platformStopRefs || [])]
  for (const stop of rule?.resolvedValues.platformStopRefs || []) stopNames.set(stop.value, stop.label)
  view.value = 'form'
  nextTick(() => {
    form.value?.focus({ preventScroll: true })
    form.value?.scrollIntoView({ block: 'start' })
  })
}
function chooseEvent(value) {
  if (editing.value && events.value.includes(value)) {
    events.value = [value]
    alerts.value = []
  }
}
function chooseAlerts() {
  if (editing.value && alerts.value.length) events.value = []
}
function removed(id) {
  emit('removed', id)
  if (remaining.value != null) remaining.value++
  if (props.rules.length === 1) open.value = false
}
function back() {
  if (view.value === 'form' && props.manage && props.rules.length) view.value = 'list'
  else open.value = false
}

async function save() {
  if (busy.value || hint.value) return
  const current = session
  busy.value = true
  error.value = ''
  let savedCount = 0
  try {
    for (const rule of pending.value) {
      // Preserve legacy wildcard subscriptions, including future alert types.
      if (rule.notificationType === 'service-alert' && editing.value?.values.serviceAlertTypes?.length === 0 &&
          sameSelection(alerts.value, allAlerts)) {
        rule.values.serviceAlertTypes = []
      }
      const saved = editing.value
        ? await subscriptions.update(auth, { ...rule, id: editing.value.id })
        : await subscriptions.create(auth, rule)
      if (current !== session) return
      emit('saved', saved)
      savedCount++
      if (!editing.value && remaining.value != null) remaining.value--
    }
    if (deliveryReady.value) {
      open.value = false
      window.dispatchEvent(new CustomEvent('travigo-toast', { detail: { message: 'Notifications saved.', type: 'success' } }))
    } else view.value = 'saved'
  } catch (failure) {
    if (current !== session) return
    error.value = (savedCount ? `${savedCount} saved. ` : '') + (failure.response?.status === 409
      ? 'Rule limit reached. Remove a notification to add more.' : failure.response?.data?.error || 'Could not save all changes. Try again.')
  } finally {
    if (current === session) busy.value = false
  }
}
</script>

<style scoped>
.mode {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: .375rem;
  min-height: 2.75rem;
  border-radius: .6rem;
  font-weight: 700;
  color: var(--ui-muted);
}
.mode span { font-size: 1.15rem; }
.mode[aria-pressed=true] {
  color: var(--ui-text);
  background: var(--ui-panel);
  box-shadow: var(--ui-shadow);
}
.event {
  border: 1px solid var(--ui-border);
  border-radius: .65rem;
  padding: 0 .75rem;
}
.event.selected {
  background: var(--ui-subtle);
  border-color: var(--brand-blue);
}

.choice { display: flex; align-items: center; gap: .6rem; min-height: 2.75rem; font-size: .875rem; font-weight: 500; }
.choice input { width: 1.15rem; height: 1.15rem; accent-color: var(--brand-blue); flex-shrink: 0; }
.chip { border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: .65rem; padding: 0 .65rem; min-height: 2.5rem; font-size: .825rem; font-weight: 600; }
.chip[aria-pressed=true] { color: white; background: var(--brand-blue); border-color: var(--brand-blue); }
</style>
