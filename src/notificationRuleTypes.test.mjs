import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DAY_PRESETS, draftRules, journeyStops, sameRule, SERVICE_ALERT_TYPE_OPTIONS,
  subscriptionValuesForNotificationRule, notificationRuleForSubscription
} from './notificationRuleTypes.js'

const journey = { entityType: 'Journey', entityIdentifier: 'j1' }
const weekdays = DAY_PRESETS[1].values

test('multiple updates use separate subscriptions with a shared schedule and only platform events include stops', () => {
  const events = ['RealtimeJourneyCancelled', 'RealtimeJourneyPlatformChanged', 'RealtimeJourneyPlatformSet']
  const rules = draftRules(journey, events, ['SevereDelays'], ['a', 'b'], weekdays)
  const payloads = rules.map(subscriptionValuesForNotificationRule)
  assert.deepEqual(payloads.map(rule => rule.eventType), [...events, 'ServiceAlertCreated'])
  assert.deepEqual(payloads.map(rule => rule.values), [
    { JourneyRef: 'j1' },
    { JourneyRef: 'j1', StopRefs: ['a', 'b'] },
    { JourneyRef: 'j1', StopRefs: ['a', 'b'] },
    { JourneyRef: 'j1', ServiceAlertTypes: ['SevereDelays'] }
  ])
  payloads.forEach((payload, index) => {
    assert.deepEqual(payload.daysOfWeek, weekdays)
    assert.ok(sameRule(rules[index], { ...journey, ...notificationRuleForSubscription(payload) }))
  })
})

test('retry skips saved events regardless of stop or day order, while different schedules remain available', () => {
  const events = ['RealtimeJourneyPlatformChanged', 'RealtimeJourneyCancelled']
  const batch = draftRules(journey, events, [], ['a', 'b'], weekdays)
  const [saved] = draftRules(journey, events, [], ['b', 'a'], [...weekdays].reverse())
  assert.deepEqual(batch.filter(rule => !sameRule(rule, saved)), [batch[1]])
  assert.ok(!sameRule(batch[0], draftRules(journey, events, [], ['a'], weekdays)[0]))
  assert.ok(!sameRule(batch[0], draftRules(journey, events, [], ['a', 'b'], ['Monday'])[0]))
})

test('legacy wildcard is equivalent to all alert types for the same subject', () => {
  for (const entityType of ['Stop', 'Service']) {
    const subject = { entityType, entityIdentifier: 's1' }
    const [rule] = draftRules(subject, [], SERVICE_ALERT_TYPE_OPTIONS.map(option => option.value), [], weekdays)
    assert.equal(subscriptionValuesForNotificationRule(rule).values[entityType + 'Ref'], 's1')
    const wildcard = { ...rule, values: { ...rule.values, serviceAlertTypes: [] } }
    assert.ok(sameRule(rule, wildcard))
    assert.ok(!sameRule(rule, { ...wildcard, entityIdentifier: 's2' }))
  }
})

test('journey stops include unselected calls, repeated stops once and the final destination', () => {
  const stop = { PrimaryIdentifier: 'a', PrimaryName: 'Alpha' }
  assert.deepEqual(journeyStops([
    { OriginStop: stop, DestinationStopRef: 'b' },
    { OriginStopRef: 'b', DestinationStop: stop },
    { OriginStop: stop, DestinationStopRef: 'c' }
  ]), [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'b' }, { value: 'c', label: 'c' }])
})

test('one run uses a service date instead of weekdays for live updates and journey alerts', () => {
  const date = '2026-12-19'
  const inputs = [journey, ['RealtimeJourneyPlatformChanged'], ['SevereDelays'], ['a'], weekdays]
  const dated = draftRules(...inputs, date)
  const recurring = draftRules(...inputs)
  const next = draftRules(...inputs, '2026-12-20')
  dated.forEach((rule, index) => {
    const payload = subscriptionValuesForNotificationRule(rule)
    assert.equal(payload.serviceDate, date)
    assert.ok(!('daysOfWeek' in payload))
    const restored = { ...journey, ...notificationRuleForSubscription(payload) }
    assert.ok(sameRule(rule, restored))
    assert.deepEqual(subscriptionValuesForNotificationRule(restored), payload)
    assert.ok(!sameRule(restored, recurring[index]))
    assert.ok(!sameRule(restored, next[index]))
    assert.ok(!('serviceDate' in subscriptionValuesForNotificationRule(recurring[index])))
  })
})
