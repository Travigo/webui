import test from 'node:test'
import assert from 'node:assert/strict'
import { shareURL } from './share.mjs'

const now = Date.parse('2027-01-01T15:09:59Z')
test('sharing a journey pins the run date, preserves the leg and replaces stale versions', () => {
  const original = 'https://travigo.app/journeys/id?from=A&to=B&board=1&alight=2&share=old&alert=expired'
  const link = new URL(shareURL(original, { date: '2026-12-31' }, now))
  assert.deepEqual(Object.fromEntries(link.searchParams), {
    date: '2026-12-31', from: 'A', to: 'B', board: '1', alight: '2', share: '202701011505'
  })
  assert.equal(new URL(shareURL(link, {}, now + 1000)).searchParams.get('share'), '202701011510')
})
test('board shares preserve arrivals, time and the selected alert', () => {
  const href = 'https://travigo.app/stops/abc?board=arrivals&datetime=2027-01-01T17:00:00Z'
  const link = new URL(shareURL(href, { alert: 'one & two' }, now))
  assert.equal(link.searchParams.get('share'), '202701011508')
  assert.equal(link.searchParams.get('alert'), 'one & two')
  assert.equal(link.searchParams.get('board'), 'arrivals')
  assert.equal(link.searchParams.get('datetime'), '2027-01-01T17:00:00Z')
})
test('stable service and operator links do not gain a version', () => {
  for (const page of ['services/a', 'operators/a', 'operators/group/b']) {
    const href = 'https://travigo.app/' + page
    assert.equal(shareURL(href), href)
  }
})
