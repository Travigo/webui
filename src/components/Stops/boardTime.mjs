import { DateTime } from 'luxon'

export function boardTimeChoices(date, clock, timezone) {
  const value = DateTime.fromISO(`${date}T${clock}`, { zone: timezone })
  if (!value.isValid || value.toFormat('yyyy-MM-dd HH:mm') !== `${date} ${clock}`) return []
  return value.getPossibleOffsets().sort((a, b) => a.toMillis() - b.toMillis())
}

export function boardCountdown(time, now) {
  if (!Number.isFinite(time) || !Number.isFinite(now)) return ''
  const minutes = Math.ceil((time - now) / 60000)
  if (minutes < 0 || minutes > 60) return ''
  return minutes === 0 ? 'Due' : `${minutes} min`
}

export function boardDepartureStatus(departure) {
  if (departure.Type === 'Cancelled') {
    return { label: 'Cancelled', timeClass: 'ui-time-cancelled line-through decoration-2' }
  }
  // Estimated is the legacy delay signal; newer boards set Delayed explicitly.
  if (departure.Delayed === true || departure.Type === 'Estimated') {
    return { label: 'Delayed', timeClass: 'ui-time-delayed' }
  }
  if (departure.Type === 'RealtimeTracked') {
    const lowConfidence = departure.Journey?.RealtimeJourney?.Reliability === 'LocationWithoutTrack'
    return { label: lowConfidence ? 'Live estimate' : 'Live', timeClass: 'ui-time-live' }
  }
  return { label: departure.Type === 'Scheduled' ? 'Scheduled' : '', timeClass: '' }
}
