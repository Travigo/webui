// The related service day can differ from the one currently on screen.
// Undated static working references keep their original routing behaviour.
export function linkedJourneys(journey) {
  const links = []
  for (const direction of ['Previous', 'Next']) {
    const id = journey?.[direction + 'JourneyRef']
    if (!id) continue
    const date = journey[direction + 'JourneyDate']
    const to = { name: 'journeys/view', params: { id } }
    if (date) to.query = { date }
    const previous = direction === 'Previous'
    links.push({
      to,
      label: direction + ' journey',
      description: previous
        ? 'The vehicle is scheduled to run this journey beforehand.'
        : 'The vehicle is scheduled to run this journey next.',
      icon: previous ? 'arrow_back' : 'arrow_forward'
    })
  }
  return links
}
