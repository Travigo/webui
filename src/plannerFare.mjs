// Partial quotes can contain priced components, but establish no trip total.
export function isPartialFare(fare) {
  return String(fare?.certainty || fare?.Certainty || '').toLowerCase() === 'partial'
}

function completeFare(fare) {
  const certainty = String(fare?.certainty || fare?.Certainty || '').toLowerCase()
  return certainty === 'computed' || certainty === 'authoritative'
}

// Never reconstruct a trip price from a catalogue or an individual leg.
export function fareTotal(fare) {
  return completeFare(fare) ? (fare.price || fare.Price || null) : null
}

export function ticketOptions(fare) {
  if (!completeFare(fare)) return []
  return (fare.alternatives || fare.Alternatives || []).filter(option =>
    (option.eligibility || option.Eligibility) === 'eligible'
  )
}

export function ticketKey(option, index) {
  const tickets = option.tickets || option.Tickets || []
  // One offer may have several media or discount variants.
  return JSON.stringify([tickets, option.price || option.Price, option.conditions || option.Conditions, index])
}

export function ticketCoverage(option) {
  const tickets = option.tickets || option.Tickets || []
  const split = option.split || option.Split
  if (!split && tickets.length !== 1) return ''
  const ranges = tickets.map(ticket => {
    const from = ticket.from_leg ?? ticket.FromLeg
    const to = ticket.to_leg ?? ticket.ToLeg
    if (!from || !to) return ''
    return from === to ? 'leg ' + from : 'legs ' + from + '–' + to
  }).filter(Boolean)
  if (split) return ['Separate tickets', ...ranges].join(' · ')
  return ranges[0]?.startsWith('legs ') ? 'Through ticket · ' + ranges[0] : ''
}
