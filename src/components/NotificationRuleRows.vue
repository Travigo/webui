<template>
  <ul class="divide-y divide-slate-200 dark:divide-slate-800">
    <li v-for="rule in rules" :key="rule.id" class="flex flex-wrap items-center gap-x-3 py-2 text-sm">
      <div class="min-w-0 flex-1 basis-44 [overflow-wrap:anywhere]">
        <p class="font-bold">{{ trigger(rule) }}</p>
        <p class="ui-meta"><span v-if="rule.serviceDate" class="font-bold text-brand-blue dark:text-brand-blue-light">Once · </span>{{ schedule(rule) }}</p>
        <p v-if="pending === rule.id" role="alert">{{ error || 'Remove this notification?' }}</p>
      </div>
      <div class="ml-auto flex gap-2">
        <button type="button" class="min-h-11 px-2 font-bold text-brand-blue dark:text-brand-blue-light" :disabled="busy"
          :aria-label="pending === rule.id ? 'Cancel' : 'Edit ' + trigger(rule)" @click="pending === rule.id ? pending = null : $emit('edit', rule)">
          {{ pending === rule.id ? 'Cancel' : 'Edit' }}
        </button>
        <button type="button" class="min-h-11 px-2 font-bold text-red-700 dark:text-red-300" :disabled="busy"
          :aria-label="(pending === rule.id ? 'Confirm removal of ' : 'Remove ') + trigger(rule)" @click="remove(rule)">
          {{ pending === rule.id ? (busy ? 'Removing…' : 'Confirm') : 'Remove' }}
        </button>
      </div>
    </li>
  </ul>
</template>

<script setup>
import { ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import subscriptions from '@/notificationSubscriptions'
import { DAY_PRESETS, JOURNEY_EVENTS, SERVICE_ALERT_TYPE_OPTIONS, sameSelection, serviceDateLabel } from '@/notificationRuleTypes'

const props = defineProps({ rules: Array, stops: Array })
const emit = defineEmits(['edit', 'removed', 'busy'])
const auth = useAuth0()
const pending = ref(null)
const error = ref('')
const busy = ref(false)

function trigger(rule) {
  const alerts = rule.values.serviceAlertTypes
  if (alerts) {
    if (!alerts.length || sameSelection(alerts, SERVICE_ALERT_TYPE_OPTIONS.map(option => option.value))) return 'All service alerts'
    return alerts.map(value => SERVICE_ALERT_TYPE_OPTIONS.find(option => option.value === value)?.label || value).join(', ')
  }
  return JOURNEY_EVENTS.find(event => event.value === rule.eventType)?.label || rule.eventType
}

function schedule(rule) {
  const days = rule.values.daysOfWeek
  const schedule = rule.serviceDate ? serviceDateLabel(rule.serviceDate) : DAY_PRESETS.find(preset => sameSelection(days, preset.values))?.label || days.map(day => day.slice(0, 3)).join(', ')
  const stops = rule.values.platformStopRefs?.map(value =>
    props.stops?.find(stop => stop.value === value)?.label ||
    rule.resolvedValues.platformStopRefs?.find(stop => stop.value === value)?.label || value)
  return [schedule, stops?.join(', ')].filter(Boolean).join(' · ')
}

async function remove(rule) {
  error.value = ''
  if (pending.value !== rule.id) {
    pending.value = rule.id
    return
  }
  busy.value = true
  emit('busy', true)
  try {
    await subscriptions.delete(auth, rule.id)
    emit('removed', rule.id)
    pending.value = null
  } catch {
    error.value = 'Could not remove. Try again.'
  } finally {
    busy.value = false
    emit('busy', false)
  }
}
</script>
