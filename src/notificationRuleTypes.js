const SERVICE_ALERT_CREATED = 'ServiceAlertCreated'
const REALTIME_JOURNEY_PLATFORM_SET = 'RealtimeJourneyPlatformSet'
const REALTIME_JOURNEY_PLATFORM_CHANGED = 'RealtimeJourneyPlatformChanged'

export const NOTIFICATION_DAYS_OF_WEEK = Object.freeze([
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
])

export const PLATFORM_EVENT_TYPES = new Set([
  REALTIME_JOURNEY_PLATFORM_SET,
  REALTIME_JOURNEY_PLATFORM_CHANGED
])

export const SERVICE_ALERT_TYPE_OPTIONS = [
  { value: 'Information', label: 'Service update' },
  { value: 'Warning', label: 'Service warning' },
  { value: 'AccessibilityIssue', label: 'Accessibility issue' },
  { value: 'StopClosed', label: 'Stop closed' },
  { value: 'ServiceSuspended', label: 'Service suspended' },
  { value: 'ServicePartSuspended', label: 'Service part suspended' },
  { value: 'SevereDelays', label: 'Severe delays' },
  { value: 'Delays', label: 'Delays' },
  { value: 'MinorDelays', label: 'Minor delays' },
  { value: 'Planned', label: 'Planned notice' },
  { value: 'JourneyDelayed', label: 'Journey delayed' },
  { value: 'JourneyPartiallyCancelled', label: 'Journey partially cancelled' },
  { value: 'JourneyCancelled', label: 'Journey cancelled' }
]

export const JOURNEY_EVENTS = [
  { value: 'RealtimeJourneyCancelled', label: 'Journey cancelled' },
  { value: REALTIME_JOURNEY_PLATFORM_SET, label: 'Platform announced' },
  { value: REALTIME_JOURNEY_PLATFORM_CHANGED, label: 'Platform changed' },
  { value: 'RealtimeJourneyOverlayCreated', label: 'Journey replaced' },
  { value: 'RealtimeJourneyCreated', label: 'Live journey updates start' },
  { value: 'RealtimeJourneyActivelyTracked', label: 'Vehicle tracking starts' },
  { value: 'RealtimeJourneyLocationTextChanged', label: 'Reported location changes' },
  { value: 'RealtimeJourneyNextStopChanged', label: 'Next stop changes' }
]

export const DAY_PRESETS = [
  { label: 'Every day', values: NOTIFICATION_DAYS_OF_WEEK },
  { label: 'Weekdays', values: NOTIFICATION_DAYS_OF_WEEK.slice(0, 5) },
  { label: 'Weekends', values: NOTIFICATION_DAYS_OF_WEEK.slice(5) }
]

export function sameSelection(a, b) {
  return a.length === b.length && a.every(value => b.includes(value))
}

export function journeyStops(path = []) {
  const stops = new Map()
  for (const leg of path) {
    for (const end of ['Origin', 'Destination']) {
      const stop = leg[end + 'Stop']
      const value = stop?.PrimaryIdentifier || leg[end + 'StopRef']
      if (value && !stops.has(value)) stops.set(value, { value, label: stop?.PrimaryName || value })
    }
  }
  return [...stops.values()]
}

export function serviceDateLabel(date) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
  })
}

export function draftRules(subject, events, alerts, stops, days, serviceDate = '') {
  const daysOfWeek = NOTIFICATION_DAYS_OF_WEEK.filter(day => days.includes(day))
  const rules = events.map(realtimeJourneyEvent => ({
    ...subject, serviceDate,
    notificationType: 'realtime-journey',
    values: {
      realtimeJourneyEvent, daysOfWeek,
      platformStopRefs: PLATFORM_EVENT_TYPES.has(realtimeJourneyEvent) ? [...stops] : []
    }
  }))
  if (alerts.length) rules.push({
    ...subject, serviceDate,
    notificationType: 'service-alert',
    values: { serviceAlertTypes: [...alerts], daysOfWeek }
  })
  return rules
}

export function sameRule(a, b) {
  if (a.entityType !== b.entityType || a.entityIdentifier !== b.entityIdentifier ||
      a.notificationType !== b.notificationType || (a.serviceDate || '') !== (b.serviceDate || '') ||
      (!a.serviceDate && !sameSelection(a.values.daysOfWeek, b.values.daysOfWeek))) return false
  if (a.notificationType === 'service-alert') {
    const types = rule => rule.values.serviceAlertTypes.length ? rule.values.serviceAlertTypes : SERVICE_ALERT_TYPE_OPTIONS.map(option => option.value)
    return sameSelection(types(a), types(b))
  }
  return a.values.realtimeJourneyEvent === b.values.realtimeJourneyEvent &&
    sameSelection(a.values.platformStopRefs, b.values.platformStopRefs)
}

function referenceValues(rule) {
  const referenceKey = {
    stop: 'StopRef',
    journey: 'JourneyRef',
    service: 'ServiceRef'
  }[String(rule.entityType || '').toLowerCase()]

  return referenceKey && rule.entityIdentifier
    ? { [referenceKey]: rule.entityIdentifier }
    : {}
}

function normaliseDaysOfWeek(days) {
  const selectedDays = Array.isArray(days)
    ? [...new Set(days)].filter(day => NOTIFICATION_DAYS_OF_WEEK.includes(day))
    : []

  return selectedDays.length > 0 ? selectedDays : [...NOTIFICATION_DAYS_OF_WEEK]
}

export function subscriptionValuesForNotificationRule(rule) {
  const values = referenceValues(rule)
  const schedule = rule.serviceDate
    ? { serviceDate: rule.serviceDate }
    : { daysOfWeek: normaliseDaysOfWeek(rule.values?.daysOfWeek) }

  if (rule.notificationType === 'service-alert') {
    return {
      eventType: SERVICE_ALERT_CREATED,
      ...schedule,
      values: {
        ...values,
        ServiceAlertTypes: [...new Set(rule.values?.serviceAlertTypes || [])]
      }
    }
  }

  const eventType = rule.values?.realtimeJourneyEvent || ''

  return {
    eventType,
    ...schedule,
    values: {
      ...values,
      ...(PLATFORM_EVENT_TYPES.has(eventType)
        ? { StopRefs: [...new Set(rule.values?.platformStopRefs || [])] }
        : {})
    }
  }
}

export function notificationRuleForSubscription(subscription) {
  const storedValues = subscription.values || {}

  if (subscription.eventType === SERVICE_ALERT_CREATED) {
    return {
      serviceDate: subscription.serviceDate || '',
      notificationType: 'service-alert',
      values: {
        serviceAlertTypes: storedValues.ServiceAlertTypes || [],
        daysOfWeek: normaliseDaysOfWeek(subscription.daysOfWeek)
      }
    }
  }

  return {
    serviceDate: subscription.serviceDate || '',
    notificationType: 'realtime-journey',
    values: {
      realtimeJourneyEvent: subscription.eventType || '',
      platformStopRefs: storedValues.StopRefs || [],
      daysOfWeek: normaliseDaysOfWeek(subscription.daysOfWeek)
    }
  }
}

export function notificationReferenceForSubscription(subscription) {
  const storedValues = subscription.values || {}

  if (storedValues.StopRef) {
    return { type: 'Stop', identifier: storedValues.StopRef }
  }
  if (storedValues.ServiceRef) {
    return { type: 'Service', identifier: storedValues.ServiceRef }
  }
  if (storedValues.JourneyRef) {
    return { type: 'Journey', identifier: storedValues.JourneyRef }
  }

  return { type: '', identifier: '' }
}
