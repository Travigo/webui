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
      amendedPath: !!item.AmendedPath,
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
  search ??= {}
  // A cancelled feeder cannot take us to the next interchange.
  const broken = legs.findIndex(leg => leg.cancelled || leg.missedConnection)
  if (broken >= 0 && broken < index) index = broken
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
  if (search.timeMode === 'arrive' && Date.parse(search.datetime) > earliest) {
    query.readyAfter = new Date(earliest).toISOString()
  } else {
    const start = !index && search.timeMode !== 'arrive'
      ? Date.parse(search.origin ? search.datetime : leg.scheduledDeparture)
      : 0
    delete query.readyAfter
    query.timeMode = 'depart'
    query.datetime = new Date(Math.max(earliest, start || 0)).toISOString()
  }
  return { name: 'journeyplanner/search', query }
}

export function pointIndex(points, ref, index, start = 0) {
  const matches = point => point && ref && (point.stopRef === ref || point.stop?.PrimaryIdentifier === ref)
  const i = Number(index)
  if (Number.isInteger(i) && i >= start && i < points.length) {
    if (matches(points[i]) || (!ref && index != null && index !== '')) return i
  }
  return points.findIndex((point, i) => i >= start && matches(point))
}

export function matchesMonitoredTrip(saved, legs, single) {
  if (!saved?.length || !legs.length) return false
  const matches = (a, b) => a.journeyRef === b.journeyRef && a.serviceDate === b.serviceDate &&
    a.board === b.board && a.alight === b.alight && a.origin === b.origin && a.destination === b.destination &&
    !!a.amendedPath === !!b.amendedPath
  if (single) return saved.some(leg => matches(leg, legs[0]))
  return saved.length === legs.length && saved.every((leg, i) => matches(leg, legs[i]))
}

export function allowsCall(point, activity) {
  return !!point && (!point.activity?.length || point.activity.includes(activity))
}

export function selectedStops(points, query, fingerprint) {
  if (query.schedule && query.schedule !== fingerprint) return null
  let from = pointIndex(points, query.from, query.board)
  if (from < 0 && !query.from && query.board == null) from = points.findIndex(p => allowsCall(p, 'Pickup'))
  if (from < 0 || !allowsCall(points[from], 'Pickup')) return null
  let to = pointIndex(points, query.to, query.alight, from + 1)
  if (to < 0 && !query.to && query.alight == null) to = points.findLastIndex(p => allowsCall(p, 'Setdown'))
  if (to <= from || !allowsCall(points[to], 'Setdown')) return null
  return { board: from, alight: to }
}

export function travelTotals(entries) {
  const completed = entries.filter(e => e.completed)
  const legs = completed.flatMap(e => e.legs)
  const arrivals = legs.filter(l => ['provider_actual', 'observed_at_stop'].includes(l.arrival?.evidence))
  const unique = values => [...new Set(values.filter(Boolean))].join(' · ')
  return {
    trips: completed.length,
    distance: (legs.reduce((sum, l) => sum + (l.distanceMetres || 0), 0) / 1000).toFixed(1),
    delay: Math.round(arrivals.reduce((sum, l) => sum + Math.max(0, Date.parse(l.arrival.at) - Date.parse(l.scheduledArrival)), 0) / 60000),
    samples: arrivals.length,
    operators: unique(legs.map(l => l.operatorName || l.operatorRef)),
    modes: unique(legs.map(l => l.transportType)),
    classes: unique(legs.flatMap(l => (l.trains || []).map(t => t.class)))
  }
}

export function accessSummary(plan) {
  const reports = []
  for (const item of plan.RouteItems || []) {
    if (item.Journey) reports.push(item.Journey.Accessibility?.WheelchairAccess)
    for (const stop of [item.OriginStop, item.DestinationStop]) {
      reports.push(stop?.Accessibility?.WheelchairAccess, stop?.Accessibility?.StepFreeAccess)
    }
  }
  if (reports.includes('no')) return 'Access barrier reported'
  if (reports.includes('partial')) return 'Limited access reported'
  if (!reports.length || reports.some(v => v !== 'yes')) return 'Access information incomplete'
  return 'Wheelchair and step-free access reported'
}

export function visibleJourneys(plans, hideBarriers) {
  return plans.filter(plan => !hideBarriers || accessSummary(plan) !== 'Access barrier reported')
}

export function returnDeparture(query, outward) {
  const arrival = outward?.actualArrival || outward?.ArrivalTime
  return query.returnMode !== 'arrive' && Date.parse(arrival) > Date.parse(query.returnDatetime)
    ? arrival : query.returnDatetime
}

export function adjacentReturn(query, outward, plans, earlier) {
  const datetime = returnDeparture(query, outward)
  if (!earlier && !plans.length && datetime !== query.returnDatetime) {
    return { timeMode: 'depart', datetime }
  }
  return adjacentSearch({ datetime }, plans, earlier)
}
