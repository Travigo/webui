export function savedJourneyIdentifier(journey) {
  return journey?.PrimaryIdentifier || journey?.Identifier || journey?.SavedObjectIdentifier || ''
}

function savedDepartureTimestamp(journey) {
  for (const value of [
    journey.DepartureTime, journey.Path?.[0]?.OriginDepartureTime, journey.Path?.[0]?.OriginArrivalTime
  ]) {
    // A year-zero/one timetable clock is not an upcoming dated occurrence.
    if (typeof value !== 'string' || /^000[01]-/.test(value)) continue
    const time = Date.parse(value)
    if (Number.isFinite(time)) return time
  }
  return null
}

export function homeSavedJourneyList(journeys, { now, featuredIdentifier = '', limit = 4 } = {}) {
  const seen = new Set()
  const upcoming = []
  const other = []
  for (const journey of journeys || []) {
    const id = savedJourneyIdentifier(journey)
    if (!id || id === featuredIdentifier || seen.has(id)) continue
    seen.add(id)
    const departure = savedDepartureTimestamp(journey)
    if (departure !== null && departure >= now && journey.RealtimeJourney?.Cancelled !== true) {
      upcoming.push({ journey, departure })
    } else {
      other.push(journey)
    }
  }
  upcoming.sort((first, second) => first.departure - second.departure)
  return [...upcoming.map(item => item.journey), ...other].slice(0, limit)
}
