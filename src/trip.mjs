export function liveInfo(run, now = Date.now()) {
  if (!run) return { label: 'Timetable', live: false }
  const gps = ['LocationWithTrack', 'LocationWithoutTrack'].includes(run.Reliability)
  const source = gps ? 'GPS estimate' : run.Reliability === 'ExternalProvided' ? 'Provider update'
    : run.Reliability === 'TripDelay' ? 'Reported delay' : 'Estimate'
  const stamp = Date.parse(gps ? run.VehicleLocationObservedAt : run.ModificationDateTime)
  if (!Number.isFinite(stamp) || stamp <= 0 || stamp > now + 60000) return { label: source + ' · age unknown', live: false }
  const minutes = Math.max(0, Math.floor((now - stamp) / 60000))
  const age = minutes < 1 ? 'just now' : minutes < 60 ? minutes + ' min ago' : Math.floor(minutes / 60) + ' hr ago'
  // Providers can send changes only. Use the record's timeout, bounded by the
  // board reader's four-hour window. Zero means the store's ten-minute default.
  let timeout = 5
  if (run.Reliability === 'ExternalProvided') {
    const configured = run.TimeoutDurationMinutes ?? 240
    timeout = configured > 0 ? Math.min(configured, 240) : 10
  }
  const live = minutes < timeout
  return { timestamp: stamp, label: (live ? '' : 'Stale · ') + source + ' · ' + age, live }
}

export function monitorLegs(items) {
  const legs = []
  let walk = 0
  for (const item of items) {
    if (!item.Journey) {
      walk += item.TotalDurationSeconds || item.WalkDurationSeconds || 0
      continue
    }
    legs.push({
      journeyRef: item.Journey.PrimaryIdentifier, serviceDate: item.ServiceDate,
      origin: item.OriginStopRef, destination: item.DestinationStopRef,
      originName: item.OriginStop?.PrimaryName, destinationName: item.DestinationStop?.PrimaryName,
      scheduledDeparture: item.ScheduledStartTime, arrival: item.ArrivalTime,
      board: item.JourneyOriginStopIndex, alight: item.JourneyDestinationStopIndex,
      changeSeconds: legs.length ? walk || item.ChangeSeconds || 0 : 0
    })
    walk = 0
  }
  return legs
}

// The graph starts an access walk at the query instant. Advancing that
// timestamp by a second can return the same vehicle until boarding closes.
function latestStart(plan) {
  let access = 0
  for (const item of plan.RouteItems || []) {
    if (item.Journey) {
      const scheduled = Date.parse(item.ScheduledStartTime)
      return (scheduled > 0 ? scheduled : Date.parse(item.StartTime)) - access
    }
    access += (item.TotalDurationSeconds || item.WalkDurationSeconds || 0) * 1000
  }
  return access ? NaN : Date.parse(plan.StartTime)
}

export function adjacentSearch(query, plans, earlier) {
  const times = plans.map(p => earlier ? Date.parse(p.ArrivalTime) : latestStart(p)).filter(Number.isFinite)
  const edge = times.length ? (earlier ? Math.min(...times) : Math.max(...times)) : Date.parse(query.datetime) || Date.now()
  const step = times.length ? 1000 : 3600000
  const next = { ...query, timeMode: earlier ? 'arrive' : 'depart', datetime: new Date(edge + (earlier ? -step : step)).toISOString() }
  if (!earlier) delete next.readyAfter
  return next
}

export function alternativeRoute(legs, index = 0, search = {}) {
  const leg = legs[index]
  const previous = legs[index - 1]
  const ready = previous && !previous.cancelled ? Date.parse(previous.arrival) + leg.changeSeconds * 1000 : 0
  const query = { ...search, exclude: leg.journeyRef }
  if (index || !query.origin) {
    query.origin = leg.origin
    query.originName = leg.originName
    delete query.originType
    delete query.originTimezone
  }
  if (!query.destination) {
    query.destination = legs.at(-1).destination
    query.destinationName = legs.at(-1).destinationName
  }
  const earliest = Math.max(Date.now(), ready || 0, Date.parse(search.readyAfter) || 0)
  if (search.timeMode === 'arrive' && search.datetime) {
    query.readyAfter = new Date(earliest).toISOString()
  } else {
    const start = !index && search.origin ? Date.parse(search.datetime) : !index && Date.parse(leg.scheduledDeparture)
    query.timeMode = 'depart'
    query.datetime = new Date(Math.max(earliest, start || 0)).toISOString()
  }
  return { name: 'journeyplanner/search', query }
}

export function pointIndex(points, ref, index, start = 0) {
  const matches = point => point && ref && (point.stopRef === ref || point.stop?.PrimaryIdentifier === ref)
  const i = Number(index)
  if (Number.isInteger(i) && i >= start && matches(points[i])) return i
  return points.findIndex((point, i) => i >= start && matches(point))
}
