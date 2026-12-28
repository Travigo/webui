const regions = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' })

function countryCode(id) {
  return id?.match(/^([a-z]{2})-/i)?.[1].toUpperCase()
}

export function stopCountry(stop) {
  let code = stop.CountryCode || countryCode(stop.PrimaryIdentifier)
  // Merged stops have opaque IDs. Only use a shared country when services agree.
  if (!code && stop.Services?.length) {
    const codes = new Set(stop.Services.map(service => countryCode(service.PrimaryIdentifier)))
    if (codes.size === 1) code = codes.values().next().value
  }
  return /^[a-z]{2}$/i.test(code) ? regions.of(code.toUpperCase()) : ''
}

export function rankStops(stops, query, timezone) {
  const name = query.trim().toLowerCase()
  // Preserve API relevance outside exact place and station matches.
  const local = []
  const others = []
  for (const stop of stops) {
    const title = stop.PrimaryName?.toLowerCase()
    const matches = title === name || title === name + ' rail station' || title === name + ' station'
    if (matches && timezone && stop.Timezone === timezone) local.push(stop)
    else others.push(stop)
  }
  return local.concat(others)
}
