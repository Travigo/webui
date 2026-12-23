import test from 'node:test'
import assert from 'node:assert/strict'
import { boardTimeChoices, boardCountdown, boardDepartureStatus } from './boardTime.mjs'

test('board times use the stop timezone and reject clock-change gaps', () => {
  assert.equal(boardTimeChoices('2026-03-29', '01:30', 'Europe/London').length, 0)
  assert.equal(boardTimeChoices('2026-07-02', '00:30', 'Europe/London')[0].toISO(), '2026-07-02T00:30:00.000+01:00')
})

test('ambiguous times expose both occurrences in chronological order', () => {
  const choices = boardTimeChoices('2026-10-25', '01:30', 'Europe/London')
  assert.equal(choices.length, 2)
  assert.deepEqual(choices.map(choice => choice.offset), [60, 0])
  assert.ok(choices[0].toMillis() < choices[1].toMillis())
})

test('countdowns only show nearby journeys on a current board, including across midnight', () => {
  const now = Date.parse('2026-12-13T23:58:30Z')
  assert.equal(boardCountdown(Date.parse('2026-12-14T00:01:00Z'), now), '3 min')
  assert.equal(boardCountdown(now, now), 'Due')
  assert.equal(boardCountdown(now - 60000, now), '')
  assert.equal(boardCountdown(now + 3600000, now), '60 min')
  assert.equal(boardCountdown(now + 3600001, now), '')
  assert.equal(boardCountdown(now, null), '')
  assert.equal(boardCountdown(NaN, now), '')
})

test('live times share a green colour, with a separate label for lower confidence', () => {
  const live = { Type: 'RealtimeTracked', Delayed: false }
  const estimate = { ...live, Journey: { RealtimeJourney: { Reliability: 'LocationWithoutTrack' } } }
  assert.deepEqual(boardDepartureStatus(live), { label: 'Live', timeClass: 'ui-time-live' })
  assert.deepEqual(boardDepartureStatus(estimate), { label: 'Live estimate', timeClass: 'ui-time-live' })
  assert.deepEqual(boardDepartureStatus({ ...estimate, Delayed: true }), { label: 'Delayed', timeClass: 'ui-time-delayed' })
})

test('legacy delays, cancellations and timetable-only rows keep their colours', () => {
  assert.deepEqual(boardDepartureStatus({ Type: 'Estimated' }), { label: 'Delayed', timeClass: 'ui-time-delayed' })
  assert.deepEqual(boardDepartureStatus({ Type: 'Estimated', Delayed: true }), { label: 'Delayed', timeClass: 'ui-time-delayed' })
  assert.deepEqual(boardDepartureStatus({ Type: 'Estimated', Delayed: false }), { label: 'Live estimate', timeClass: 'ui-time-live' })
  assert.deepEqual(boardDepartureStatus({ Type: 'Cancelled', Delayed: true }), {
    label: 'Cancelled', timeClass: 'ui-time-cancelled line-through decoration-2'
  })
  assert.deepEqual(boardDepartureStatus({ Type: 'Scheduled' }), { label: 'Scheduled', timeClass: '' })
})

test('stale and unconfirmed times have no green live badge', () => {
  for (const Type of ['Estimated', 'RealtimeTracked']) {
    assert.deepEqual(boardDepartureStatus({ Type, Delayed: false }, false), { label: '', timeClass: '' })
    assert.equal(boardDepartureStatus({ Type, Delayed: true }, false).label, 'Delayed')
  }
})
