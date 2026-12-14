import { allocationTimestamp } from '../../railAllocations.mjs'

function coachTotal(units) {
  let total = 0
  for (const count of units.values()) {
    if (!count) return null
    total += Number(count)
  }
  return total
}

function describeChange(before, after) {
  if (!before.size || !after.size || before.has('') || after.has('')) return null
  const added = [...after.keys()].filter(id => !before.has(id))
  const removed = [...before.keys()].filter(id => !after.has(id))
  const from = coachTotal(before)
  const to = coachTotal(after)
  const coaches = from && to && from !== to ? `${from} → ${to} coaches` : ''
  const units = [...after.keys()].join(' + ')
  if (added.length && removed.length) {
    return {
      title: removed.length === before.size ? 'Train changes' : 'Formation changes',
      icon: 'swap_horiz', detail: `${[...before.keys()].join(' + ')} → ${units}`, coaches
    }
  }
  if (added.length) return { title: 'Train joins', icon: 'call_merge', detail: `Joining here · ${added.join(' + ')}`, coaches }
  if (removed.length) return { title: 'Train splits', icon: 'call_split', detail: `Continuing · ${units}`, coaches }
  if (coaches) return { title: to > from ? 'Coaches added' : 'Coaches removed', icon: 'train', coaches }
  return null
}

function journeyPointIndex(stopRef, points) {
  if (!stopRef) return null
  const matches = []
  points.forEach((point, index) => {
    const stop = point?.stop
    if (point?.stopRef === stopRef || [stop?.PrimaryIdentifier, ...(stop?.OtherIdentifiers || [])].includes(stopRef)) matches.push(index)
  })
  return matches.length === 1 ? matches[0] : null
}

export function railFormationChanges(trains, points, serviceDate, zone, coachCount, formations) {
  const changes = {}
  const windows = []
  const sources = Array.isArray(formations) && formations.length > 0
    ? formations.flatMap(formation => (formation.AllocationWindows || []).map(allocation => ({
      allocation,
      trains: formation.Trains || []
    })))
    : trains.flatMap(train => (train.AllocationWindows?.length ? train.AllocationWindows : [train]).map(allocation => ({
      allocation,
      trains: [train]
    })))

  for (const { allocation, trains: windowTrains } of sources) {
    const validFrom = allocation.ValidFrom
    const validUntil = allocation.ValidUntil
    const startStopIndex = journeyPointIndex(allocation.ValidFromStopRef, points)
    const endStopIndex = journeyPointIndex(allocation.ValidUntilStopRef, points)
    if (!validFrom && !validUntil && startStopIndex === null && endStopIndex === null) continue
    const startDate = validFrom ? allocationTimestamp(validFrom, zone) : null
    const endDate = validUntil ? allocationTimestamp(validUntil, zone) : null
    if (validFrom && !startDate && startStopIndex === null) continue
    if (validUntil && !endDate && endStopIndex === null) continue
    const start = validFrom ? startDate?.startOf('minute').toMillis() ?? -Infinity : -Infinity
    const end = validUntil ? endDate?.startOf('minute').toMillis() ?? Infinity : Infinity
    if (start < end) {
      windows.push({
        start,
        end,
        startStopIndex,
        endStopIndex,
        trains: windowTrains
      })
    }
  }
  if (windows.length < 2) return changes

  // Undated timetable clocks are local wall times, including on overnight services.
  let day = serviceDate
  let previous
  function scheduled(value) {
    const clock = value?.match(/^0000-01-01T(\d\d:\d\d)/)
    let date = allocationTimestamp(clock && day ? `${day}T${clock[1]}` : value, zone)
    if (!date) return null
    if (clock && previous && previous - date > 12 * 3600000) date = date.plus({ days: 1 })
    previous = date
    day = date.toISODate()
    return date.startOf('minute').toMillis()
  }

  points.forEach((point, index) => {
    const arrival = scheduled(point.arrivalTime)
    const departure = scheduled(point.departureTime)
    if (!index || index === points.length - 1 || point.realtime?.Cancelled) return
    const inTime = arrival ?? departure
    const outTime = departure ?? arrival
    if (inTime == null || outTime < inTime) return

    // Compare just before arrival with just after departure, including changes during the dwell.
    const before = new Map()
    const after = new Map()
    for (const window of windows) {
      const startsBefore = window.startStopIndex !== null
        ? window.startStopIndex < index
        : window.start < inTime
      const endsAfter = window.endStopIndex !== null
        ? window.endStopIndex >= index
        : window.end >= inTime
      const startsAfter = window.startStopIndex !== null
        ? window.startStopIndex <= index
        : window.start <= outTime
      const endsBefore = window.endStopIndex !== null
        ? window.endStopIndex > index
        : window.end > outTime
      if (startsBefore && endsAfter) {
        for (const train of window.trains) before.set(String(train.ID || '').trim(), coachCount(train))
      }
      if (startsAfter && endsBefore) {
        for (const train of window.trains) after.set(String(train.ID || '').trim(), coachCount(train))
      }
    }
    const change = describeChange(before, after)
    if (change) changes[index] = change
  })
  return changes
}
