import { DateTime } from 'luxon'

const clock = iso => DateTime.fromISO(iso || '', { setZone: true })

// The related service day can differ from the one currently on screen.
// Undated static references keep their original routing behaviour.
export function linkedJourneys(journey, { serviceDate, now = Date.now(), fromCache = false } = {}) {
  const links = []
  const realtime = journey?.RealtimeJourney
  const removals = (realtime?.RemovedWorkings || []).filter(item => Date.parse(item.ValidUntil) > now)
  for (const direction of ['Previous', 'Next']) {
    const timetableID = journey?.[direction + 'JourneyRef']
    const timetableDate = journey?.[direction + 'JourneyDate']
    const liveID = realtime?.[direction + 'JourneyRef']
    const liveDate = realtime?.[direction + 'JourneyDate']
    const useLive = liveID && liveDate && Date.parse(realtime?.[direction + 'WorkingValidUntil']) > now
    const id = useLive ? liveID : timetableID
    const date = useLive ? liveDate : timetableDate
    if (!id) continue

    if (!useLive) {
      const affected = removals.filter(item => item.Next === (direction === 'Next') &&
        item.JourneyRef === id && item.JourneyDate === date)
      const locations = journey?.[direction + 'WorkingLocations']?.filter(Boolean)
      // Old CIF documents have no TIPLOC. Match the exact dated pair; with
      // locations present, don't hide a different surviving location.
      if (affected.length && (!locations?.length ||
        locations.every(location => affected.some(item => item.Location === location)))) continue
    }

    const to = { name: 'journeys/view', params: { id } }
    if (date) to.query = { date }
    const sameWorking = id === timetableID && date === timetableDate
    const working = (useLive ? realtime[direction + 'Working'] : null) ||
      (sameWorking ? journey?.[direction + 'Working'] : null)
    const scheduled = clock(working?.ScheduledDeparture)
    const showDate = scheduled.isValid && (!serviceDate || scheduled.toISODate() !== serviceDate)
    const live = working?.Live
    const fresh = !fromCache && live && Date.parse(live.ValidUntil) > now
    const liveTime = clock(live?.Departure)
    const delayed = Boolean(fresh && scheduled.isValid && liveTime.isValid &&
      liveTime.diff(scheduled, 'minutes').minutes >= 1)
    const delay = delayed ? ` (+${Math.floor(liveTime.diff(scheduled, 'minutes').minutes)} min)` : ''
    const cancelled = Boolean(fresh && live.Status === 'cancelled')
    let liveLabel = ''
    if (cancelled) liveLabel = 'Cancelled'
    else if (fresh && liveTime.isValid && live.Status === 'departed') liveLabel = `${liveTime.toFormat('HH:mm')} departed${delay}`
    else if (fresh && liveTime.isValid && live.Status === 'expected') liveLabel = `${liveTime.toFormat('HH:mm')} expected${delay}`

    links.push({
      to,
      label: direction + ' journey',
      route: [working?.Origin, working?.Destination].filter(Boolean)
        .map(name => journey.Service?.TransportType === 'Rail' ? name.replace(/\s+rail station$/i, '') : name).join(' → '),
      scheduled: scheduled.isValid ? scheduled.toFormat('HH:mm') : '',
      dateLabel: showDate ? scheduled.toFormat('d LLL') : '',
      liveLabel,
      cancelled,
      delayed
    })
  }
  return links
}
