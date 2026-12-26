import test from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { notificationRoute } from './notificationClick.mjs'

const origin = 'https://travigo.app'
const click = link => ({
  isFirebaseMessaging: true,
  messageType: 'notification-clicked',
  fcmOptions: { link }
})

test('a tap switches the open journey and preserves the service date', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/journeys/:id', component: {} }]
  })
  await router.push('/journeys/previous')
  const path = '/journeys/train%2F123?date=2026-12-26'
  await router.push(notificationRoute(click(origin + path), origin))
  assert.equal(router.currentRoute.value.params.id, 'train/123')
  assert.equal(router.currentRoute.value.query.date, '2026-12-26')
  assert.equal(router.currentRoute.value.fullPath, path)
})

test('stop and service links retain their query and fragment', () => {
  assert.equal(notificationRoute(click('/stops/123?tab=alerts#details'), origin), '/stops/123?tab=alerts#details')
  const legacy = { ...click(), notification: { click_action: origin + '/services/42' } }
  assert.equal(notificationRoute(legacy, origin), '/services/42')
})

test('delivery alone, unrelated messages and invalid or external links never navigate', () => {
  for (const message of [
    null, { ...click('/stops/123'), messageType: 'push-received' },
    { ...click('/stops/123'), isFirebaseMessaging: false },
    click(), click('https://['), click('https://other.example/journeys/123'),
    click('//other.example'), click(origin + '//other.example'), click('javascript:void(0)')
  ]) assert.equal(notificationRoute(message, origin), undefined)
})
