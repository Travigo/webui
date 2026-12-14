import { DateTime } from 'luxon'

export function allocationTimestamp(value, zone) {
  if (!value) return null
  const date = DateTime.fromISO(value.trim().replace(' ', 'T'), { zone: zone || 'Europe/London' })
  return date.isValid && date.year >= 1900 ? date : null
}

function allocationWindowLabel(start, end, fromStopName = '', untilStopName = '') {
  const format = 'd LLL yyyy · HH:mm'
  const endpoint = (date, stopName, otherDate, first = false) => {
    if (!date) return ''
    if (stopName) {
      const clock = date.hasSame(otherDate, 'day') ? date.toFormat('HH:mm') : date.toFormat('d LLL · HH:mm')
      return `${stopName} ${clock}`
    }
    return date.toFormat(!first && date.hasSame(otherDate, 'day') ? 'HH:mm' : format)
  }
  if (start && end) {
    return `Valid ${endpoint(start, fromStopName, end, true)} – ${endpoint(end, untilStopName, start)}`
  }
  if (start) return `Valid from ${endpoint(start, fromStopName, start, true)}`
  if (end) return `Valid until ${endpoint(end, untilStopName, end, true)}`
  if (fromStopName && untilStopName) return `Valid ${fromStopName} – ${untilStopName}`
  if (fromStopName) return `Valid from ${fromStopName}`
  if (untilStopName) return `Valid until ${untilStopName}`
  return ''
}

function trainOrder(first, second) {
  const firstPosition = Number(first.window.Position || first.train.Position || first.window.AllocationSequence || first.train.AllocationSequence || 0)
  const secondPosition = Number(second.window.Position || second.train.Position || second.window.AllocationSequence || second.train.AllocationSequence || 0)
  return firstPosition - secondPosition || first.index - second.index
}

function trainWindows(train) {
  if (Array.isArray(train?.AllocationWindows) && train.AllocationWindows.length > 0) {
    return train.AllocationWindows
  }
  return [train || {}]
}

function displayTrain(entry) {
  return {
    ...entry.train,
    Position: entry.window.Position || entry.train.Position || 0,
    AllocationSequence: entry.window.AllocationSequence || entry.train.AllocationSequence || 0,
    Reversed: entry.window.Reversed ?? entry.train.Reversed,
    ValidFrom: entry.from,
    ValidUntil: entry.until,
    ValidFromStopRef: entry.fromStopRef,
    ValidUntilStopRef: entry.untilStopRef
  }
}

function stopNameMap(journey) {
  const names = new Map()
  for (const path of journey?.Path || []) {
    if (path.OriginStopRef && path.OriginStop?.PrimaryName) names.set(path.OriginStopRef, path.OriginStop.PrimaryName)
    if (path.DestinationStopRef && path.DestinationStop?.PrimaryName) names.set(path.DestinationStopRef, path.DestinationStop.PrimaryName)
  }
  return names
}

function uniqueTrains(allocations) {
  const seen = new Set()
  return allocations.sort(trainOrder).flatMap(entry => {
    if (seen.has(entry.index)) return []
    seen.add(entry.index)
    return [displayTrain(entry)]
  })
}

export function groupRailAllocations(trains, zone, journey, formations) {
  const names = stopNameMap(journey)
  if (Array.isArray(formations) && formations.length > 0) {
    return formations.map((formation, index) => {
      const windows = Array.isArray(formation.AllocationWindows) ? formation.AllocationWindows : []
      const labels = windows.map(window => allocationWindowLabel(
        allocationTimestamp(window.ValidFrom, zone),
        allocationTimestamp(window.ValidUntil, zone),
        names.get(window.ValidFromStopRef) || '',
        names.get(window.ValidUntilStopRef) || ''
      )).filter(Boolean)
      const from = windows
        .map(window => allocationTimestamp(window.ValidFrom, zone)?.toMillis())
        .find(Number.isFinite)
      return {
        key: 'formation:' + index,
        label: labels.join(' · ') || 'Allocation time unavailable',
        from: from ?? Number.POSITIVE_INFINITY,
        trains: formation.Trains || []
      }
    }).sort((first, second) => first.from - second.from || first.key.localeCompare(second.key))
  }

  const entries = (Array.isArray(trains) ? trains : []).flatMap((train, index) =>
    trainWindows(train).map(window => ({
      train,
      window,
      index,
      from: String(window.ValidFrom ?? train?.ValidFrom ?? '').trim(),
      until: String(window.ValidUntil ?? train?.ValidUntil ?? '').trim(),
      fromStopRef: String(window.ValidFromStopRef ?? train?.ValidFromStopRef ?? '').trim(),
      untilStopRef: String(window.ValidUntilStopRef ?? train?.ValidUntilStopRef ?? '').trim(),
      start: allocationTimestamp(window.ValidFrom ?? train?.ValidFrom, zone),
      end: allocationTimestamp(window.ValidUntil ?? train?.ValidUntil, zone)
    }))
  )
  if (entries.length === 0) return []

  const timedAllocations = entries.filter(allocation =>
    Number.isFinite(allocation.start?.toMillis()) &&
    Number.isFinite(allocation.end?.toMillis()) &&
    allocation.end.toMillis() > allocation.start.toMillis()
  )

  if (timedAllocations.length === 0 && !entries.some(allocation => allocation.from || allocation.until || allocation.fromStopRef || allocation.untilStopRef)) {
    return [{ key: 'untimed', label: '', trains: uniqueTrains(entries) }]
  }

  const result = []
  if (timedAllocations.length > 0) {
    const boundaries = new Map()
    for (const allocation of timedAllocations) {
      boundaries.set(allocation.start.toMillis(), allocation.start)
      boundaries.set(allocation.end.toMillis(), allocation.end)
    }

    const orderedBoundaries = [...boundaries.values()].sort((first, second) => first.toMillis() - second.toMillis())
    for (let boundaryIndex = 0; boundaryIndex < orderedBoundaries.length - 1; boundaryIndex++) {
      const from = orderedBoundaries[boundaryIndex]
      const until = orderedBoundaries[boundaryIndex + 1]
      const active = timedAllocations.filter(allocation =>
        allocation.start.toMillis() <= from.toMillis() && allocation.end.toMillis() >= until.toMillis()
      )
      if (active.length === 0) continue

      const startAllocation = entries.find(allocation => allocation.start?.toMillis() === from.toMillis() && allocation.fromStopRef)
      const endAtStart = entries.find(allocation => allocation.end?.toMillis() === from.toMillis() && allocation.untilStopRef)
      const endAllocation = entries.find(allocation => allocation.end?.toMillis() === until.toMillis() && allocation.untilStopRef)
      const startAtEnd = entries.find(allocation => allocation.start?.toMillis() === until.toMillis() && allocation.fromStopRef)
      const fromStopRef = startAllocation?.fromStopRef || endAtStart?.untilStopRef
      const untilStopRef = endAllocation?.untilStopRef || startAtEnd?.fromStopRef
      const fromStopName = names.get(fromStopRef) || ''
      const untilStopName = names.get(untilStopRef) || ''
      const label = allocationWindowLabel(from, until, fromStopName, untilStopName)

      result.push({
        key: 'window:' + from.toMillis() + '|' + until.toMillis(),
        label,
        from: from.toMillis(),
        trains: uniqueTrains(active)
      })
    }
  }

  const timedSet = new Set(timedAllocations)
  const unresolved = entries.filter(allocation => !timedSet.has(allocation))
  if (unresolved.length > 0) {
    const groups = new Map()
    for (const allocation of unresolved) {
      const key = allocation.from || allocation.until || allocation.fromStopRef || allocation.untilStopRef
        ? 'window:' + allocation.from + '|' + allocation.until + '|' + allocation.fromStopRef + '|' + allocation.untilStopRef
        : 'untimed'
      let group = groups.get(key)
      if (!group) {
        group = { key, from: allocation.from, until: allocation.until, entries: [] }
        groups.set(key, group)
      }
      group.entries.push(allocation)
    }

    result.push(...[...groups.values()].map(group => ({
      key: group.key,
      label: allocationWindowLabel(
        group.entries[0].start,
        group.entries[0].end,
        names.get(group.entries[0].fromStopRef) || '',
        names.get(group.entries[0].untilStopRef) || ''
      ) || 'Allocation time unavailable',
      from: Number.POSITIVE_INFINITY,
      trains: uniqueTrains(group.entries)
    })))
  }

  return result.sort((first, second) =>
    first.from - second.from || first.key.localeCompare(second.key)
  )
}
