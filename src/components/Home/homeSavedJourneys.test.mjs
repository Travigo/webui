import test from 'node:test'
import assert from 'node:assert/strict'
import { homeSavedJourneyList, savedJourneyIdentifier } from './homeSavedJourneys.mjs'

const now = Date.parse('2026-12-16T07:30:00Z')
const time = minutes => new Date(now + minutes * 60000).toISOString()
const journey = (id, DepartureTime) => ({ PrimaryIdentifier: id, DepartureTime })
const ids = (items, options = {}) => homeSavedJourneyList(items, { now, ...options }).map(savedJourneyIdentifier)

test('show genuinely dated, upcoming saved journeys before undated or past items', () => {
  assert.deepEqual(ids([
    journey('old', time(-1)), journey('clock', '0000-01-01T23:30:00Z'),
    journey('later', time(25)), journey('next', time(5))
  ]), ['next', 'later', 'old', 'clock'])
})

test('exclude only the journey shown in the featured card and use existing identifier fallbacks', () => {
  assert.deepEqual(ids([
    journey('featured', time(4)),
    { SavedObjectIdentifier: 'from-saved' },
    { Identifier: 'with-identifier' },
    { PrimaryIdentifier: 'from-saved' },
    {}
  ], { featuredIdentifier: 'featured' }), ['from-saved', 'with-identifier'])
})

test('do not prioritise cancelled journeys; keep the list capped', () => {
  assert.deepEqual(ids([
    { ...journey('cancelled', time(5)), RealtimeJourney: { Cancelled: true } },
    journey('next', time(15)), journey('later', time(30)), journey('after', time(45))
  ], { limit: 2 }), ['next', 'later'])
})
