import test from 'node:test'
import assert from 'node:assert/strict'
import { linkedJourneys } from './linkedJourneys.mjs'

test('links carry the target service date, including an overnight previous journey', () => {
  const links = linkedJourneys({
    PreviousJourneyRef: 'before', PreviousJourneyDate: '2026-12-15',
    NextJourneyRef: 'after', NextJourneyDate: '2026-12-16'
  })
  assert.deepEqual(links.map(item => item.to), [
    { name: 'journeys/view', params: { id: 'before' }, query: { date: '2026-12-15' } },
    { name: 'journeys/view', params: { id: 'after' }, query: { date: '2026-12-16' } }
  ])
})

test('missing links stay hidden and fixed links stay undated', () => {
  assert.deepEqual(linkedJourneys(null), [])
  assert.deepEqual(linkedJourneys({ PreviousJourneyDate: '2026-12-16' }), [])
  const [next] = linkedJourneys({ NextJourneyRef: 'fixed' })
  assert.deepEqual(next.to, { name: 'journeys/view', params: { id: 'fixed' } })
})

test('bus links preserve station stop names and support a bare previous reference', () => {
  const [previous, next] = linkedJourneys({
    Service: { TransportType: 'Bus' },
    PreviousJourneyRef: 'before',
    NextJourneyRef: 'after', NextJourneyDate: '2026-12-23',
    NextWorking: { Origin: 'Ely Rail Station', Destination: 'Market Street' }
  })
  assert.equal(previous.label, 'Previous journey')
  assert.equal(previous.route, '')
  assert.equal(previous.scheduled, '')
  assert.equal(next.route, 'Ely Rail Station → Market Street')
})

test('train working shows local timetable and a separately labelled realtime estimate', () => {
  const journey = {
    Service: { TransportType: 'Rail' },
    PreviousJourneyRef: 'before', PreviousJourneyDate: '2026-07-15',
    PreviousWorking: {
      Origin: 'Ely Rail Station', Destination: "London King's Cross",
      ScheduledDeparture: '2026-07-15T23:58:00+01:00',
      Live: { Status: 'expected', Departure: '2026-07-16T00:03:00+01:00', ValidUntil: '2026-07-15T23:03:00Z' }
    }
  }
  const params = { serviceDate: '2026-07-16', now: Date.parse('2026-07-15T23:00:00Z') }
  const [row] = linkedJourneys(journey, params)
  assert.equal(row.label, 'Previous journey')
  assert.equal(row.route, "Ely → London King's Cross")
  assert.equal(row.scheduled, '23:58')
  assert.equal(row.dateLabel, '15 Jul')
  assert.equal(row.liveLabel, '00:03 expected (+5 min)')
  assert.equal(linkedJourneys(journey, { ...params, fromCache: true })[0].liveLabel, '')
  assert.equal(linkedJourneys(journey, { ...params, now: Date.parse('2026-07-15T23:04:00Z') })[0].liveLabel, '')
})

test('confirmed cancellation stays a row, and no live data never claims on time', () => {
  const journey = {
    NextJourneyRef: 'after', NextJourneyDate: '2026-12-16',
    NextWorking: { Origin: 'Ely', ScheduledDeparture: '2026-12-16T09:46:00Z' }
  }
  const params = { serviceDate: '2026-12-16', now: Date.parse('2026-12-16T09:00:00Z') }
  assert.equal(linkedJourneys(journey, params)[0].liveLabel, '')
  journey.NextWorking.Live = { Status: 'cancelled', ValidUntil: '2026-12-16T10:00:00Z' }
  const [row] = linkedJourneys(journey, params)
  assert.equal(row.liveLabel, 'Cancelled')
  assert.equal(row.scheduled, '09:46')
  assert.equal(row.dateLabel, '')
  assert.equal(row.to.params.id, 'after')
})

test('a Darwin next working overrides only its own direction and uses its own service date', () => {
  const tomorrow = '2026-12-17'
  const now = Date.parse('2026-12-16T21:24:00Z')
  const journey = {
    PreviousJourneyRef: 'previous', PreviousJourneyDate: '2026-12-16',
    NextJourneyRef: 'timetable-next', NextJourneyDate: '2026-12-16',
    RealtimeJourney: {
      NextJourneyRef: 'live-next', NextJourneyDate: tomorrow,
      NextWorkingValidUntil: '2026-12-18T00:00:00Z',
      NextWorking: { Origin: 'Brighton', Destination: 'Cambridge' }
    }
  }
  const [previous, next] = linkedJourneys(journey, { now })
  assert.equal(previous.to.params.id, 'previous')
  assert.equal(next.to.params.id, 'live-next')
  assert.equal(next.to.query.date, tomorrow)
  assert.equal(next.route, 'Brighton → Cambridge')
  assert.equal(linkedJourneys(journey, { now: Date.parse('2026-12-19T00:00:00Z') })[1].to.params.id, 'timetable-next')
})

test('only a matching dated pairing and location withdraws a timetable link', () => {
  const now = Date.parse('2026-12-16T12:00:00Z')
  const until = '2026-12-18T00:00:00Z'
  const journey = {
    PreviousJourneyRef: 'a', PreviousJourneyDate: '2026-12-16',
    NextJourneyRef: 'b', NextJourneyDate: '2026-12-16', NextWorkingLocations: ['LOC'],
    RealtimeJourney: {
      RemovedWorkings: [
        { Next: true, JourneyRef: 'b', JourneyDate: '2026-12-15', Location: 'LOC', ValidUntil: until },
        { Next: true, JourneyRef: 'b', JourneyDate: '2026-12-16', Location: 'OTHER', ValidUntil: until },
        { Next: true, JourneyRef: 'c', JourneyDate: '2026-12-16', Location: 'LOC', ValidUntil: until }
      ]
    }
  }
  assert.equal(linkedJourneys(journey, { now }).length, 2)
  journey.RealtimeJourney.RemovedWorkings.push({ Next: true, JourneyRef: 'b', JourneyDate: '2026-12-16', Location: 'LOC', ValidUntil: until })
  assert.deepEqual(linkedJourneys(journey, { now }).map(row => row.to.params.id), ['a'])
  assert.equal(linkedJourneys(journey, { now: Date.parse('2026-12-19T00:00:00Z') }).length, 2)
})
