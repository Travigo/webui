import test from 'node:test'
import assert from 'node:assert/strict'
import { groupRailAllocations } from '../../railAllocations.mjs'
import { railFormationChanges } from './formationChanges.mjs'

const date = '2026-07-09'
const time = clock => date + 'T' + clock
const train = (ID, start, end, TrainLength = 5) => ({
  ID, ValidFrom: start && time(start), ValidUntil: end && time(end), TrainLength
})
const calls = [
  { departureTime: time('09:00') },
  { arrivalTime: time('09:29'), departureTime: time('09:31'), realtime: { DepartureTime: time('09:45') } },
  { arrivalTime: time('10:00') }
]
const changes = (trains, points = calls) =>
  railFormationChanges(trains, points, date, 'Europe/London', t => t.TrainLength)
const through = train('720522', '09:00', '10:00')
const first = train('720573', '09:00', '09:29')
const second = train('720573', '09:31', '10:00')

test('group labels use the service timezone and retain both dates overnight', () => {
  const groups = groupRailAllocations([through, { ...through, ValidFrom: time('08:00Z') }])
  assert.equal(groups[0].trains.length, 2)
  assert.equal(groups[0].label, 'Valid 9 Jul 2026 · 09:00 – 10:00')
  const overnight = { ...through, ValidUntil: '2026-07-10T00:15' }
  assert.match(groupRailAllocations([overnight])[0].label, /10 Jul 2026 · 00:15/)
  assert.equal(groupRailAllocations([train('A')])[0].label, '')
  assert.match(groupRailAllocations([train('A', null, '10:00')])[0].label, /^Valid until/)
})

test('split and join use scheduled dwell times even when delayed', () => {
  const split = changes([through, first])
  assert.deepEqual(Object.keys(split), ['1'])
  assert.equal(split[1].title, 'Train splits')
  assert.match(split[1].detail, /720522/)
  assert.equal(split[1].coaches, '10 → 5 coaches')
  assert.equal(changes([through, second])[1].title, 'Train joins')
})

test('distinguishes replacement, coach changes and reissued allocations', () => {
  assert.equal(changes([first, { ...second, ID: 'B' }])[1].title, 'Train changes')
  assert.equal(changes([first, { ...second, TrainLength: 7 }])[1].title, 'Coaches added')
  assert.equal(changes([first, { ...second, TrainLength: 4 }])[1].title, 'Coaches removed')
  assert.deepEqual(changes([through, first, second]), {})
  assert.deepEqual(changes([first, second, { ...second, Reversed: true }]), {})
})

test('ignores incomplete evidence, cancellations and boundaries between stops', () => {
  assert.deepEqual(changes([first, train('B')]), {})
  assert.deepEqual(changes([through, train('B', '09:40')]), {})
  assert.deepEqual(changes([through, train('B', 'bad', '09:31')]), {})
  assert.deepEqual(changes([through, first], calls.map(p => ({ ...p, realtime: { Cancelled: true } }))), {})
})

test('undated clocks roll over at midnight and match open-ended allocations', () => {
  const points = [
    { departureTime: '0000-01-01T23:15:00Z' },
    { arrivalTime: '0000-01-01T23:59:00Z', departureTime: '0000-01-01T00:03:00Z' },
    { arrivalTime: '0000-01-01T00:30:00Z' }
  ]
  assert.equal(changes([train('A', null, '23:59'), { ID: 'B', ValidFrom: '2026-07-10T00:03' }], points)[1].title, 'Train changes')
})

test('overlapping allocations show the whole formation on each stretch', () => {
  const groups = groupRailAllocations([through, first])
  assert.deepEqual(groups.map(group => group.trains.map(train => train.ID)), [
    ['720522', '720573'], ['720522']
  ])
  assert.match(groups[1].label, /09:29 – 10:00/)
})
