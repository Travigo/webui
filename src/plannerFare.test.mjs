import test from 'node:test'
import assert from 'node:assert/strict'
import { isPartialFare } from './plannerFare.mjs'

test('partial quote cannot supply a trip headline even when it contains prices', () => {
  assert.equal(isPartialFare({ certainty: 'partial', price: { amount_minor: 10 }, alternatives: [{ price: { amount_minor: 10 } }] }), true)
  assert.equal(isPartialFare({ Certainty: 'PARTIAL', Components: [{ Price: { AmountMinor: 10 } }] }), true)
})

test('complete quotes and absent quotes are not classified as partial', () => {
  assert.equal(isPartialFare({ certainty: 'computed' }), false)
  assert.equal(isPartialFare(null), false)
})

import { fareTotal, ticketOptions, ticketCoverage, ticketKey } from './plannerFare.mjs'

test('legacy partial quotes cannot advertise amounts or unrelated tickets', () => {
  for (const certainty of ['partial', 'unavailable', 'catalogue_only']) {
    const fare = { certainty, price: { amount_minor: 7030 }, alternatives: [
      { name: 'Oxford Tube', price: { amount_minor: 0 } },
      { name: 'Unverified single', eligibility: 'eligible' }
    ] }
    assert.equal(fareTotal(fare), null)
    assert.deepEqual(ticketOptions(fare), [])
  }
})

test('a priced component remains independent of an incomplete trip', () => {
  const option = { eligibility: 'eligible', price: { amount_minor: 0 } }
  const leg = { certainty: 'computed', alternatives: [option, { eligibility: 'unknown' }], price: option.price }
  assert.deepEqual(ticketOptions(leg), [option])
  assert.equal(fareTotal(leg).amount_minor, 0)
  assert.equal(fareTotal({ certainty: 'partial', components: [leg] }), null)
  assert.equal(fareTotal({ certainty: 'computed', alternatives: [option] }), null)
})

test('through and separate tickets retain boundaries and distinguish offers', () => {
  const first = { offer_ref: 'a', from_leg: 1, to_leg: 1 }
  const second = { offer_ref: 'b', from_leg: 2, to_leg: 2 }
  assert.equal(ticketCoverage({ tickets: [{ ...first, to_leg: 2 }] }), 'Through ticket · legs 1–2')
  assert.equal(ticketCoverage({ tickets: [first, second], split: true }), 'Separate tickets · leg 1 · leg 2')
  assert.notEqual(ticketKey({ tickets: [first] }, 0), ticketKey({ tickets: [second] }, 0))
})

import { roundTripSaving } from './plannerFare.mjs'

test('return coverage and savings keep singles for both bus rides', () => {
  const tickets = [
    { from_leg: 1, to_leg: 1 },
    { from_leg: 2, to_leg: 2, return_from_leg: 1, return_to_leg: 1, product_type: 'return' },
    { return_from_leg: 2, return_to_leg: 2 }
  ]
  assert.equal(ticketCoverage({ tickets }, { out: ['Bus 1', 'Thameslink'], back: ['Thameslink', 'Bus 1'] }), '2 × Single · Bus 1  •  Return ticket · Thameslink')
  const price = { amount_minor: 6100, currency: 'GBP', exponent: 2 }
  const fare = { certainty: 'computed', price, alternatives: [
    { eligibility: 'eligible', tickets, price },
    { eligibility: 'eligible', price: { ...price, amount_minor: 6980 } }
  ] }
  assert.deepEqual(roundTripSaving(fare), { price: { ...price, amount_minor: 880 }, comparedWith: 'one-way tickets' })
  assert.equal(roundTripSaving({ ...fare, certainty: 'partial' }), null)
  fare.alternatives[1].price.currency = 'EUR'
  assert.equal(roundTripSaving(fare), null)
})
