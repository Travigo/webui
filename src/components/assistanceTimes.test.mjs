import test from 'node:test'
import assert from 'node:assert/strict'
import { assistanceHours } from './assistanceTimes.mjs'

test('keeps each set of days with its own assistance hours', () => {
  const hours = assistanceHours([
    { Days: ['MondayToFriday'], Timebands: [
      { StartTime: '09:00:00', EndTime: '12:30:00' },
      { StartTime: '13:15:00', EndTime: '16:00:00', DayOffset: 0 }
    ] },
    { Days: ['Saturday', 'Sunday'], Timebands: [
      { StartTime: '21:00:00', EndTime: '01:00:00', DayOffset: 1 }
    ] }
  ])
  assert.deepEqual(hours, [
    'Monday to Friday, 09:00 to 12:30, 13:15 to 16:00',
    'Saturday, Sunday, 21:00 to 01:00 next day'
  ])
})

test('does not assume daily or all-day availability', () => {
  assert.deepEqual(assistanceHours(), [])
  assert.deepEqual(assistanceHours([{}, null, { Days: [], Timebands: [] }]), [])
  assert.deepEqual(assistanceHours([
    { BankHolidays: ['AllBankHolidays'] },
    { Timebands: [{ StartTime: '10:00:00Z', EndTime: '12:00:00Z' }] }
  ]), [
    'All bank holidays, hours unspecified',
    'Days unspecified, 10:00Z to 12:00Z'
  ])
})

test('keeps named holidays, non-zero seconds, zone and end-day offsets', () => {
  assert.deepEqual(assistanceHours([{
    BankHolidays: ['GoodFriday', 'NewYearsDay'],
    Timebands: [{ StartTime: '09:00:35+01:00', EndTime: '09:00:00+01:00', DayOffset: 2 }]
  }]), ['Good Friday, New Year’s Day, 09:00:35+01:00 to 09:00+01:00 (+2 days)'])
})
