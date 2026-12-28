import test from 'node:test'
import assert from 'node:assert/strict'
import { rankStops, stopCountry } from './stopSearch.mjs'

test('matching stations in the browser time zone move ahead of overseas namesakes only', () => {
  const france = { PrimaryName: 'Cambridge', Timezone: 'Europe/Paris' }
  const road = { PrimaryName: 'Cambridge Road', Timezone: 'Europe/London' }
  const station = { PrimaryName: 'Cambridge Rail Station', Timezone: 'Europe/London' }
  const results = [france, road, station]
  assert.deepEqual(rankStops(results, ' CAMBRIDGE ', 'Europe/London'), [station, france, road])
  assert.deepEqual(rankStops(results, 'Cambridge', 'Europe/Paris'), results)
  assert.deepEqual(rankStops(results, 'Cam', 'Europe/London'), results)
})

test('matching local bus stops get the same treatment as stations', () => {
  const stops = [{ PrimaryName: 'Market', Timezone: 'Europe/Paris' }, { PrimaryName: 'Market', Timezone: 'Europe/London' }]
  assert.equal(rankStops(stops, 'market', 'Europe/London')[0], stops[1])
})

test('country labels use the stop prefix before a unanimous service prefix', () => {
  const Services = [{ PrimaryIdentifier: 'gb-toc-GN' }, { PrimaryIdentifier: 'gb-toc-XC' }]
  assert.equal(stopCountry({ PrimaryIdentifier: 'fr-stop-1', Services }), 'France')
  assert.equal(stopCountry({ PrimaryIdentifier: 'tmr-stop-1', Services }), 'United Kingdom')
  assert.ok(!stopCountry({ Services: [...Services, { PrimaryIdentifier: 'fr-service-2' }] }))
  assert.ok(!stopCountry({ PrimaryIdentifier: 'tmr-stop-2' }))
})
