import { DateTime } from 'luxon'

const clock = iso => DateTime.fromISO(iso || '', { setZone: true })

// The related service day can differ from the one currently on screen.
// Undated static references keep their original routing behaviour.
export function linkedJourneys(journey, { serviceDate, now = Date.now(), fromCache = false } = {}) {
  const links = []
  for (const direction of ['Previous', 'Next']) {
    const id = journey?.[direction + 'JourneyRef']
    if (!id) continue
    const date = journey[direction + 'JourneyDate']
    const to = { name: 'journeys/view', params: { id } }
    if (date) to.query = { date }

    const working = journey[direction + 'Working']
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
      isWorking: Boolean(date),
      label: direction + (date ? ' working' : ' journey'),
      route: [working?.Origin, working?.Destination].filter(Boolean).join(' → '),
      scheduled: scheduled.isValid ? scheduled.toFormat('HH:mm') : '',
      dateLabel: showDate ? scheduled.toFormat('d LLL') : '',
      liveLabel,
      cancelled,
      delayed
    })
  }
  return links
}
