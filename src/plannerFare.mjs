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

export function roundTripSaving(fare) {
  const [best, next] = ticketOptions(fare)
  if (!best || !next) return null
  const price = fareTotal(fare)
  const other = next.price || next.Price
  if (!price || !other || price.currency !== other.currency || price.exponent !== other.exponent) return null
  const amount = other.amount_minor - price.amount_minor
  if (!Number.isSafeInteger(amount) || amount <= 0) return null
  return { price: { ...price, amount_minor: amount }, comparedWith: (next.tickets || []).some(t => t.product_type === 'return') ? 'a return ticket' : 'one-way tickets' }
}

export function ticketCoverage(option, services) {
  const tickets = option.tickets || option.Tickets || []
  if (tickets.some(t => t.return_from_leg || t.ReturnFromLeg)) {
    const labels = new Map()
    for (const ticket of tickets) {
      const from = ticket.from_leg ?? ticket.FromLeg
      const to = ticket.to_leg ?? ticket.ToLeg
      const back = ticket.return_from_leg ?? ticket.ReturnFromLeg
      const end = ticket.return_to_leg ?? ticket.ReturnToLeg
      const legs = (names, start, finish, direction) => {
        if (!start) return []
        const selected = names?.slice(start - 1, finish)
        if (selected?.length) return selected
        return [direction + ' ' + (start === finish ? start : start + '–' + finish)]
      }
      const names = [...new Set([...legs(services?.out, from, to, 'outward'), ...legs(services?.back, back, end, 'back')])]
      const kind = from && back ? 'Return ticket' : 'Single'
      const label = kind + ' · ' + names.join(' / ')
      labels.set(label, (labels.get(label) || 0) + 1)
    }
    return [...labels].map(([label, count]) => count > 1 ? count + ' × ' + label : label).join('  •  ')
  }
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
