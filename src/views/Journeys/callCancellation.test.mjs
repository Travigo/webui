import { test } from 'node:test'
import assert from 'node:assert/strict'
import { callDirectionCancelled, callFullyCancelled } from './callCancellation.mjs'

for (const [label, realtime, arrival, departure] of [
  ['normal', undefined, false, false],
  ['arrival only', { ArrivalCancelled: true }, true, false],
  ['departure only', { DepartureCancelled: true }, false, true],
  ['both', { ArrivalCancelled: true, DepartureCancelled: true }, true, true],
  ['legacy', { Cancelled: true }, true, true],
]) {
  test(label, () => {
    assert.equal(callDirectionCancelled(realtime, true), arrival)
    assert.equal(callDirectionCancelled(realtime, false), departure)
    assert.equal(callFullyCancelled(realtime), arrival && departure)
  })
}
