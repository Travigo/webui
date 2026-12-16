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
