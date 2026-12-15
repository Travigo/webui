import test from 'node:test'
import assert from 'node:assert/strict'
import { homeBoardStops, loadHomeBoards, mergeHomeDepartures } from './homeDepartureBoards.mjs'

const stop = PrimaryIdentifier => ({ PrimaryIdentifier })
const fixtureTime = Date.parse('2026-12-16T07:50:00Z')
const call = (minutes, occurrence, Type = 'Scheduled') => ({
  Time: new Date(fixtureTime + minutes * 60000).toISOString(),
  OccurrenceIdentifier: occurrence, Type
})
const board = (id, rows, ok = true) => ({ stop: stop(id), rows, ok })

test('selects at most five unique stop IDs in source order', () => {
  assert.deepEqual(homeBoardStops([stop('a'), stop('a'), {}, stop('z'), stop('b'), stop('c'), stop('d'), stop('e')]).map(s => s.PrimaryIdentifier), ['a', 'z', 'b', 'c', 'd'])
})

test('merges by actual instant, ignores failures and removes only duplicate boarding calls', () => {
  const rows = mergeHomeDepartures([
    board('a', [call(12, 'same'), call(12, 'same'), call(4, 'cancelled', 'Cancelled'), call(-2, 'past'), call(60, 'later'), { Time: 'invalid' }]),
    board('b', [call(8, 'same'), call(0, 'now')]),
    board('c', [call(1, 'failed')], false)
  ], fixtureTime)
  assert.deepEqual(rows.map(x => [x.stop.PrimaryIdentifier, (x.time - fixtureTime) / 60000]), [['b', 0], ['b', 8], ['a', 12]])
})

test('limits the combined list, not just each board', () => {
  const rows = mergeHomeDepartures([
    board('a', [2, 4, 6, 8].map(i => call(i, String(i)))),
    board('b', [1, 3, 5, 7].map(i => call(i, String(i))))
  ], fixtureTime)
  assert.deepEqual(rows.map(x => (x.time - fixtureTime) / 60000), [1, 2, 3, 4, 5, 6])
})

test('boards share one datetime, use two requests at a time, and expose partial success', async () => {
  let active = 0
  let maxActive = 0
  const calls = []
  const progress = []
  const results = await loadHomeBoards(['1','2','3','4','5','6'].map(stop), {
    now: fixtureTime,
    async request(id, { datetime, timeout }) {
      ++active
      maxActive = Math.max(active, maxActive)
      calls.push([id, datetime, timeout])
      await new Promise(resolve => setImmediate(resolve))
      --active
      if (id === '2') throw Error('board unavailable')
      if (id === '4') return { invalid: true }
      return [call(2, id)]
    },
    onProgress: result => progress.push(result.length)
  })
  assert.equal(maxActive, 2)
  assert.deepEqual(calls.map(([id]) => id), ['1','2','3','4','5'])
  assert.equal(new Set(calls.map(([,time]) => time)).size, 1)
  assert.equal(calls[0][1], new Date(fixtureTime).toISOString())
  assert.ok(calls.every(([, ,timeout]) => timeout > 0 && timeout <= 5000))
  assert.deepEqual(results.map(board => board.ok), [true, false, true, false, true])
  assert.deepEqual(progress, [1, 2, 3, 4, 5])
})

test('changing scope aborts queued stop lookups', async () => {
  const controller = new AbortController()
  const called = []
  let updated = false
  await loadHomeBoards(['1','2','3','4','5'].map(stop), {
    signal: controller.signal,
    async request(id, { signal }) {
      assert.equal(signal, controller.signal)
      called.push(id)
      await new Promise(resolve => setImmediate(resolve))
      controller.abort()
      return []
    },
    onProgress() { updated = true }
  })
  assert.deepEqual(called, ['1', '2'])
  assert.equal(updated, false)
})
