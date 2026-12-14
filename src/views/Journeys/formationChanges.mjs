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

export function railFormationChanges(trains, points, serviceDate, zone, coachCount) {
  const changes = {}
  const windows = []
  for (const train of trains) {
    if (!train.ValidFrom && !train.ValidUntil) continue
    const start = train.ValidFrom ? allocationTimestamp(train.ValidFrom, zone)?.startOf('minute').toMillis() : -Infinity
    const end = train.ValidUntil ? allocationTimestamp(train.ValidUntil, zone)?.startOf('minute').toMillis() : Infinity
    if (start < end) windows.push({ start, end, id: String(train.ID || '').trim(), count: coachCount(train) })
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
    for (const { start, end, id, count } of windows) {
      if (start < inTime && end >= inTime) before.set(id, count)
      if (start <= outTime && end > outTime) after.set(id, count)
    }
    const change = describeChange(before, after)
    if (change) changes[index] = change
  })
  return changes
}
