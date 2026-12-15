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
