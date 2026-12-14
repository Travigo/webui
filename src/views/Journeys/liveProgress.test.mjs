import test from 'node:test'
import assert from 'node:assert/strict'
import { liveProgress } from './liveProgress.mjs'

const points = ['London Liverpool Street', 'Cambridge South', 'Cambridge', 'Cambridge North']
  .map((PrimaryName, index) => ({ stop: { PrimaryName }, isNextStop: index === 2 }))
const realtime = {
  ActivelyTracked: true,
  NextStopRef: 'cambridge',
  VehicleLocationDescription: 'Arrived at Cambridge Rail Station'
}

test('arrival advances progress while the reported next call is still the current station', () => {
  assert.deepEqual(liveProgress(points, realtime, false), {
    point: points[2], atStop: true, reached: 3, total: 4
  })
})

test('departure advances the target without counting the upcoming terminus as reached', () => {
  const moved = points.map((point, index) => ({ ...point, isNextStop: index === 3 }))
  const departure = { ...realtime, NextStopRef: 'north', VehicleLocationDescription: 'Departed Cambridge Rail Station' }
  assert.deepEqual(liveProgress(moved, departure, false), {
    point: moved[3], atStop: false, reached: 3, total: 4
  })
})

test('a similar name or missing location report cannot signal arrival', () => {
  for (const description of ['Arrived at Cambridge South Rail Station', 'Passing Cambridge', undefined]) {
    const result = liveProgress(points, { ...realtime, VehicleLocationDescription: description }, false)
    assert.equal(result.atStop, false)
    assert.equal(result.reached, 2)
  }
})

test('progress uses the selected occurrence of a repeated stop', () => {
  const loop = [{ ...points[2], isNextStop: false }, ...points]
  assert.equal(liveProgress(loop, realtime, false).reached, 4)
})

test('no progress for stale, inactive, missing or cancelled calls', () => {
  assert.equal(liveProgress(points, realtime, true), null)
  assert.equal(liveProgress(points, undefined, false), null)
  assert.equal(liveProgress(points, { ...realtime, ActivelyTracked: false }, false), null)
  assert.equal(liveProgress(points, { ...realtime, Cancelled: true }, false), null)
  assert.equal(liveProgress([], realtime, false), null)
  assert.equal(liveProgress([{ ...points[2], realtime: { Cancelled: true } }], realtime, false), null)
})
