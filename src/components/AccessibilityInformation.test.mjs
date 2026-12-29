import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'

test('renders the stop assessment without inferring omitted values', async t => {
  const server = await createServer({
    configFile: false,
    plugins: [vue()],
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }
  })
  t.after(() => server.close())
  const { default: Card } = await server.ssrLoadModule('/src/components/AccessibilityInformation.vue')
  const render = props => renderToString(h(Card, props))

  const profile = {
    WheelchairAccess: 'no',
    AssistanceAvailable: 'partial',
    AssistanceAvailabilityCondition: 'Available at certain times',
    AssistanceTimes: [{ Days: ['Saturday'], Timebands: [
      { StartTime: '21:00:00', EndTime: '01:00:00', DayOffset: 1 }
    ] }],
    AssistanceBookingPhoneNumber: '01632960000',
    BoardingHeight: '0.20',
    PlatformGap: '50 mm',
    NumberOfSteps: 0,
    RampBearingCapacity: '300',
    AssistanceRequired: 'rampRequired',
    Note: 'Meet at bay 2.',
    InformationURL: 'https://example.org/access'
  }
  const html = await render({ profile, legacyWheelchairStatus: 'yes' })
  for (const text of [
    'Not available', 'Available at certain times', 'Saturday, 21:00 to 01:00 next day',
    '01632960000', '0.20 m', '50 mm<', 'Steps to board', '>0<', '300 kg', 'Ramp required',
    'Meet at bay 2.', 'href="https://example.org/access"'
  ]) assert.ok(html.includes(text), text)
  assert.doesNotMatch(html, /Step-free access|High-floor vehicle|Assistance operator code/)

  const unavailable = await render({ profile: { ...profile, AssistanceAvailable: 'no' } })
  assert.doesNotMatch(unavailable, /Assistance hours|01632960000|Available at certain times/)
  assert.doesNotMatch(await render({ profile: { InformationURL: 'not a URL' } }), /<section/)
  assert.doesNotMatch(await render({}), /<section/)
  assert.match(await render({ legacyWheelchairStatus: 'yes' }), /Wheelchair access/)
})
