import test from 'node:test'
import assert from 'node:assert/strict'
import { adjacentSearch, alternativeRoute, liveInfo, monitorLegs, pointIndex } from './trip.mjs'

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
