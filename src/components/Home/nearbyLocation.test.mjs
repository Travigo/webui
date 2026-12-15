import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldRestoreNearbyLocation } from './nearbyLocation.mjs'

test('a fresh visit does not prompt for location', () => {
  assert.equal(shouldRestoreNearbyLocation('prompt', false), false)
  assert.equal(shouldRestoreNearbyLocation(undefined, false), false)
})
test('restore a previous opt-in when permission reporting is unavailable or returns prompt', () => {
  assert.equal(shouldRestoreNearbyLocation('prompt', true), true)
  assert.equal(shouldRestoreNearbyLocation(undefined, true), true)
})
test('use an existing browser grant but respect explicit denial', () => {
  assert.equal(shouldRestoreNearbyLocation('granted', false), true)
  assert.equal(shouldRestoreNearbyLocation('denied', true), false)
})
