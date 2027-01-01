const DAY_LABELS = {
  MondayToFriday: 'Monday to Friday',
  AllBankHolidays: 'All bank holidays',
  NewYearsDay: 'New Year’s Day',
  Jan2ndScotland: '2 January in Scotland',
  StAndrewsDay: 'St Andrew’s Day',
  SpringBank: 'Spring bank holiday',
  AugustBankHolidayScotland: 'August bank holiday in Scotland',
  LateSummerBankHolidayNotScotland: 'Late summer bank holiday outside Scotland'
}

function dayLabel(day) {
  return DAY_LABELS[day] || day.replace(/([a-z])([A-Z])/g, '$1 $2')
}

// Keep clock times in the source zone. Hide only a zero seconds component.
function clock(value) {
  return value.replace(/^(\d\d:\d\d):00(?=Z|[+-]|$)/, '$1')
}

function timebandLabel(band) {
  if (!band?.StartTime || !band.EndTime) return ''
  const hours = `${clock(band.StartTime)} to ${clock(band.EndTime)}`
  if (band.DayOffset === 1) return `${hours} next day`
  if (band.DayOffset > 1) return `${hours} (+${band.DayOffset} days)`
  return hours
}

export function assistanceHours(groups) {
  const lines = []
  for (const group of groups || []) {
    const days = [...(group?.Days || []), ...(group?.BankHolidays || [])].map(dayLabel)
    const bands = (group?.Timebands || []).map(timebandLabel).filter(Boolean)
    if (!days.length && !bands.length) continue
    lines.push(`${days.join(', ') || 'Days unspecified'}, ${bands.join(', ') || 'hours unspecified'}`)
  }
  return lines
}
