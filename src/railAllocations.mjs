import { DateTime } from 'luxon'

export function allocationTimestamp(value, zone) {
  if (!value) return null
  const date = DateTime.fromISO(value.trim().replace(' ', 'T'), { zone: zone || 'Europe/London' })
  return date.isValid && date.year >= 1900 ? date : null
}

function allocationWindowLabel(start, end) {
  const format = 'd LLL yyyy · HH:mm'
  if (start && end) {
    return `Valid ${start.toFormat(format)} – ${end.toFormat(start.hasSame(end, 'day') ? 'HH:mm' : format)}`
  }
  if (start) return `Valid from ${start.toFormat(format)}`
  if (end) return `Valid until ${end.toFormat(format)}`
  return ''
}

function trainOrder(first, second) {
  const firstPosition = Number(first.train.Position || first.train.AllocationSequence || 0)
  const secondPosition = Number(second.train.Position || second.train.AllocationSequence || 0)
  return firstPosition - secondPosition || first.index - second.index
}

export function groupRailAllocations(trains, zone) {
  const entries = (Array.isArray(trains) ? trains : []).map((train, index) => ({ train, index }))
  if (entries.length === 0) return []

  const allocations = entries.map(entry => ({
    ...entry,
    from: String(entry.train.ValidFrom || '').trim(),
    until: String(entry.train.ValidUntil || '').trim(),
    start: allocationTimestamp(entry.train.ValidFrom, zone),
    end: allocationTimestamp(entry.train.ValidUntil, zone)
  }))
  const timedAllocations = allocations.filter(allocation =>
    Number.isFinite(allocation.start?.toMillis()) &&
    Number.isFinite(allocation.end?.toMillis()) &&
    allocation.end.toMillis() > allocation.start.toMillis()
  )

  if (timedAllocations.length === 0 && !allocations.some(allocation => allocation.from || allocation.until)) {
    return [{ key: 'untimed', label: '', trains: entries.sort(trainOrder).map(entry => entry.train) }]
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

      result.push({
        key: 'window:' + from.toMillis() + '|' + until.toMillis(),
        label: allocationWindowLabel(from, until),
        from: from.toMillis(),
        trains: active.sort(trainOrder).map(entry => entry.train)
      })
    }
  }

  const timedSet = new Set(timedAllocations)
  const unresolved = allocations.filter(allocation => !timedSet.has(allocation))
  if (unresolved.length > 0) {
    const groups = new Map()
    for (const allocation of unresolved) {
      const key = allocation.from || allocation.until
        ? 'window:' + allocation.from + '|' + allocation.until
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
      label: allocationWindowLabel(group.entries[0].start, group.entries[0].end) || 'Allocation time unavailable',
      from: Number.POSITIVE_INFINITY,
      trains: group.entries.sort(trainOrder).map(entry => entry.train)
    })))
  }

  return result.sort((first, second) =>
    first.from - second.from || first.key.localeCompare(second.key)
  )
}
