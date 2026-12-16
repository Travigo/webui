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

test('train working shows local timetable and a separately labelled realtime estimate', () => {
  const journey = {
    PreviousJourneyRef: 'before', PreviousJourneyDate: '2026-07-15',
    PreviousWorking: {
      Origin: 'Ely', Destination: "London King's Cross",
      ScheduledDeparture: '2026-07-15T23:58:00+01:00',
      Live: { Status: 'expected', Departure: '2026-07-16T00:03:00+01:00', ValidUntil: '2026-07-15T23:03:00Z' }
    }
  }
  const params = { serviceDate: '2026-07-16', now: Date.parse('2026-07-15T23:00:00Z') }
  const [row] = linkedJourneys(journey, params)
  assert.equal(row.label, 'Previous working')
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
