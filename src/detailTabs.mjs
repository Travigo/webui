export function journeyTab(query) {
  return query?.tab === 'details' || query?.tab === 'map' ? query.tab : 'timeline'
}

export function stopTab(query) {
  return query?.tab === 'map' ? 'map' : query?.board === 'arrivals' ? 'arrivals' : 'departures'
}

export function journeyTabQuery(query, tab) {
  const next = { ...query }
  if (tab === 'timeline') delete next.tab
  else next.tab = tab
  return next
}

export function stopTabQuery(query, tab) {
  const next = { ...query }
  if (tab === 'map') next.tab = 'map'
  else {
    delete next.tab
    next.board = tab
  }
  return next
}
