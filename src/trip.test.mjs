import test from 'node:test'
import assert from 'node:assert/strict'
import { journeyTabQuery } from './detailTabs.mjs'
import { visibleJourneys, returnDeparture, adjacentReturn, selectedStops, accessSummary, travelTotals, matchesMonitoredTrip, adjacentSearch, alternativeRoute, liveInfo, monitorLegs, pointIndex } from './trip.mjs'

test('GPS age comes from the observation even if the record was just saved', () => {
  const now = Date.parse('2026-12-23T00:00:00Z')
  const run = { Reliability: 'LocationWithTrack', VehicleLocationObservedAt: '2026-12-22T23:55:00Z', ModificationDateTime: new Date(now).toISOString() }
  assert.deepEqual(liveInfo(run, now), { timestamp: now - 300000, label: 'Stale · GPS estimate · 5 min ago', live: false })
  assert.equal(liveInfo({ Reliability: 'ExternalProvided' }, now).live, false)
  assert.equal(liveInfo(null).label, 'Timetable')
  assert.equal(liveInfo({ ...run, Reliability: 'ExternalProvided' }, now).live, true)
})

test('unchanged provider predictions stay usable until the feed timeout', () => {
  const now = Date.parse('2026-12-23T00:00:00Z')
  const run = { Reliability: 'ExternalProvided', ModificationDateTime: new Date(now).toISOString() }
  const after = (minutes, timeout) => liveInfo({ ...run, TimeoutDurationMinutes: timeout }, now + minutes * 60000)
  assert.deepEqual(after(16, 181), { timestamp: now, label: 'Provider update · 16 min ago', live: true })
  assert.equal(after(16).live, true)
  assert.equal(after(181, 181).live, false)
  assert.equal(after(9, 10).live, true)
  assert.equal(after(10, 10).label, 'Stale · Provider update · 10 min ago')
  assert.equal(after(10, 0).live, false)
  assert.equal(after(240, 500).live, false)
  assert.equal(liveInfo({ ...run, Reliability: 'TripDelay', TimeoutDurationMinutes: 181 }, now + 300000).live, false)
})

test('paging uses the outside edge regardless of result ordering and preserves filters', () => {
  const plans = [12, 10].map(hour => ({ StartTime: '2026-01-01T' + hour + ':00:00Z', ArrivalTime: '2026-01-01T' + hour + ':30:00Z' }))
  const query = { maxChanges: 2, exclude: 'train' }
  assert.deepEqual(adjacentSearch(query, plans, true), { ...query, timeMode: 'arrive', datetime: '2026-01-01T10:29:59.000Z' })
  assert.deepEqual(adjacentSearch(query, plans, false), { ...query, timeMode: 'depart', datetime: '2026-01-01T12:00:01.000Z' })
})

test('monitoring keeps amended call indices with the original journey ID', () => {
  const item = { Journey: { PrimaryIdentifier: 'train' }, JourneyOriginStopIndex: 1, JourneyDestinationStopIndex: 3 }
  const [amended, regular] = monitorLegs([{ ...item, AmendedPath: true }, item])
  assert.equal(amended.journeyRef, 'train')
  assert.equal(amended.amendedPath, true)
  assert.equal(amended.board, 1)
  assert.equal(amended.alight, 3)
  assert.equal(regular.amendedPath, false)
})

test('onward alternatives allow for the walk and preserve the final destination', () => {
  const item = { Journey: { PrimaryIdentifier: 'bus' }, JourneyOriginStopIndex: 0, JourneyDestinationStopIndex: 3, ArrivalTime: '2099-01-01T10:00:00Z', OriginStopRef: 'a', DestinationStopRef: 'b' }
  const legs = monitorLegs([item, { TotalDurationSeconds: 180 }, { ...item, Journey: { PrimaryIdentifier: 'rail' }, OriginStopRef: 'c' }, { ...item, DestinationStopRef: 'd', ChangeSeconds: 120 }])
  assert.deepEqual(legs.map(l => l.changeSeconds), [0, 180, 120])
  assert.equal(legs[0].board, 0)
  const { query } = alternativeRoute(legs, 1)
  assert.equal(query.origin, 'c')
  assert.equal(query.destination, 'd')
  assert.equal(query.exclude, 'rail')
  assert.equal(query.datetime, '2099-01-01T10:03:00.000Z')
})

test('access walks advance beyond the boarded vehicle and use scheduled times', () => {
  const plan = { StartTime: '2027-01-01T09:00:00Z', RouteItems: [
    { TotalDurationSeconds: 300 },
    { Journey: {}, ScheduledStartTime: '2027-01-01T09:30:00Z', StartTime: '2027-01-01T09:50:00Z' }
  ] }
  assert.equal(adjacentSearch({}, [plan], false).datetime, '2027-01-01T09:25:01.000Z')
})

test('alternative searches keep the original journey limits and final walk', () => {
  const legs = [{ origin: 'station', destination: 'interchange', journeyRef: 'train', arrival: '2099-01-01T09:30:00Z' },
    { origin: 'interchange', destination: 'last-stop', journeyRef: 'bus', changeSeconds: 60, scheduledDeparture: '2099-01-01T10:15:00Z' }]
  const search = { origin: '-1,52', originType: 'location', destination: 'final', maxWalking: '500', maxChanges: '0', timeMode: 'arrive', datetime: '2099-01-01T10:30:00Z' }
  const { query } = alternativeRoute(legs, 0, search)
  for (const [key, value] of Object.entries(search)) assert.equal(query[key], value)
  const onward = alternativeRoute(legs, 1, search).query
  assert.equal(onward.origin, 'interchange')
  assert.equal(onward.originType, undefined)
  assert.equal(onward.destination, 'final')
  assert.equal(onward.readyAfter, '2099-01-01T09:31:00.000Z')
  assert.equal(alternativeRoute(legs, 1).query.datetime, onward.readyAfter)
})

test('loop links verify the selected stop occurrence before using it', () => {
  const points = ['x', 'y', 'x', 'z'].map(stopRef => ({ stopRef }))
  assert.equal(pointIndex(points, 'x', '2'), 2)
  assert.equal(pointIndex(points, 'x', '1', 1), 2)
  assert.equal(pointIndex(points, 'x', undefined, 3), -1)
})

test('a fresh record cannot substitute for an absent GPS timestamp', () => {
  const run = { Reliability: 'LocationWithoutTrack', ModificationDateTime: new Date().toISOString() }
  assert.equal(liveInfo(run).label, 'GPS estimate · age unknown')
  assert.equal(liveInfo(run).live, false)
})

test('history links select stops by index alone, including repeated stops', () => {
  const points = ['x', 'y', 'x'].map(stopRef => ({ stopRef }))
  assert.equal(pointIndex(points, undefined, '1'), 1)
  assert.equal(pointIndex(points, undefined, '2', 2), 2)
  assert.equal(pointIndex(points, undefined, '0', 2), -1)
  assert.equal(pointIndex(points, undefined, '3'), -1)
  assert.equal(pointIndex(points, undefined, undefined), -1)
})

test('undo only matches the monitored interval on a dated journey', () => {
  const leg = { journeyRef: 'loop', serviceDate: '2026-12-24', board: 0, alight: 3 }
  const next = { ...leg, journeyRef: 'next' }
  assert.equal(matchesMonitoredTrip([leg], [leg], true), true)
  assert.equal(matchesMonitoredTrip([leg], [{ ...leg, board: 2 }], true), false)
  assert.equal(matchesMonitoredTrip([leg], [{ ...leg, alight: 1 }], true), false)
  assert.equal(matchesMonitoredTrip([leg, next], [leg], true), true)
  assert.equal(matchesMonitoredTrip([leg, next], [{ ...leg, board: 2 }], true), false)
  assert.equal(matchesMonitoredTrip([leg, next], [leg], false), false)
})

test('history refuses shifted indexes and validates permissions at both ends', () => {
  const points = [{ stopRef: 'a', activity: ['Pickup'] }, { stopRef: 'b', activity: ['Setdown'] }, { stopRef: 'c', activity: ['Pickup'] }, { stopRef: 'd' }]
  const query = { schedule: 'original', board: '0', alight: '1' }
  assert.equal(selectedStops(points, query, 'changed'), null)
  assert.deepEqual(selectedStops(points, query, 'original'), { board: 0, alight: 1 })
  assert.equal(selectedStops(points, { board: '1', alight: '3' }), null)
  assert.equal(selectedStops(points, { board: '0', alight: '2' }), null)
  assert.deepEqual(selectedStops(points, {}), { board: 0, alight: 3 })
  const leg = { origin: 'a', destination: 'b', board: 0, alight: 1 }
  assert.equal(matchesMonitoredTrip([leg], [{ ...leg, destination: 'x' }], true), false)
  assert.equal(matchesMonitoredTrip([leg], [{ ...leg, amendedPath: true }], true), false)
})

test('the selected calls survive tab changes on a route that visits the same stop twice', () => {
  const points = ['a', 'b', 'a', 'c'].map(stopRef => ({ stopRef }))
  const query = { from: 'a', to: 'c', board: '2', alight: '3' }
  for (const tab of ['details', 'map', 'timeline']) {
    assert.deepEqual(selectedStops(points, journeyTabQuery(query, tab)), { board: 2, alight: 3 })
  }
  assert.equal(selectedStops(points, { ...query, to: 'b' }), null)
})

test('recovery starts before a cancelled feeder and keeps the final destination', () => {
  const legs = [{ origin: 'A', destination: 'B', journeyRef: 'bus', cancelled: true }, { origin: 'B', destination: 'C', journeyRef: 'rail' }]
  const { query } = alternativeRoute(legs, 1, { timeMode: 'arrive', datetime: '2001-01-01T01:00:00Z' })
  assert.equal(query.origin, 'A')
  assert.equal(query.destination, 'C')
  assert.equal(query.exclude, 'bus')
  assert.equal(alternativeRoute(legs, 1, null).query.origin, 'A')
  assert.equal(query.timeMode, 'depart')
})

test('only completed trips count and forecasts do not contribute to delay', () => {
  const leg = { scheduledArrival: '2026-12-01T10:00:00Z', distanceMetres: 2000, arrival: { evidence: 'provider_actual', at: '2026-12-01T10:03:00Z' } }
  const stats = travelTotals([{ legs: [leg] }, { completed: true, legs: [leg, { ...leg, arrival: { ...leg.arrival, evidence: 'forecast' } }] }])
  assert.equal(stats.trips, 1)
  assert.equal(stats.distance, '4.0')
  assert.equal(stats.delay, 3)
  assert.equal(stats.samples, 1)
})

test('unknown access stays distinct from reported barriers', () => {
  const Journey = { Accessibility: { WheelchairAccess: 'yes' } }
  const stop = { Accessibility: { WheelchairAccess: 'yes', StepFreeAccess: 'yes' } }
  const plan = { RouteItems: [{ Journey, OriginStop: stop, DestinationStop: stop }] }
  assert.equal(accessSummary(plan), 'Wheelchair and step-free access reported')
  delete stop.Accessibility.StepFreeAccess
  assert.equal(accessSummary(plan), 'Access information incomplete')
  Journey.Accessibility.WheelchairAccess = 'no'
  assert.equal(accessSummary(plan), 'Access barrier reported')
})

test('later outward selections search from arrival without skipping an hour', () => {
  const query = { returnDatetime: '2026-01-01T11:00:00Z', returnMode: 'depart' }
  const outward = { ArrivalTime: '2026-01-01T11:27:00Z', actualArrival: '2026-01-01T11:28:00Z' }
  assert.equal(returnDeparture(query, outward), outward.actualArrival)
  assert.equal(adjacentReturn(query, outward, [], false).datetime, outward.actualArrival)
  assert.equal(returnDeparture({ ...query, returnMode: 'arrive' }, outward), query.returnDatetime)
  assert.equal(returnDeparture(query, { ArrivalTime: '2026-01-01T10:59:00Z' }), query.returnDatetime)
})

test('hidden return fares are excluded from the visible price range', () => {
  const plans = ['no', 'yes'].map((WheelchairAccess, i) => ({
    RouteItems: [{ Journey: { Accessibility: { WheelchairAccess } } }],
    Fare: i ? 15 : 8
  }))
  assert.deepEqual(visibleJourneys(plans, true).map(p => p.Fare), [15])
  assert.deepEqual(visibleJourneys(plans, false).map(p => p.Fare), [8, 15])
})
