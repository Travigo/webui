import axios from 'axios'
import API from '@/API'

export async function getMatchingServiceAlerts(identifiers) {
  const unique = [...new Set((identifiers || []).filter(Boolean))]
  const chunks = []
  for (let index = 0; index < unique.length; index += 50) chunks.push(unique.slice(index, index + 50))

  const responses = await Promise.all(chunks.map(ids =>
    axios.get(API.URL + '/core/service_alerts/matching/' + ids.join(','), { params: { view: 'web' } })
  ))
  const alertsByKey = new Map()

  for (const response of responses) {
    for (const alert of response.data || []) {
      const key = alert.PrimaryIdentifier || [alert.AlertType, alert.Title, alert.Text].join('|')
      const previous = alertsByKey.get(key)
      if (!previous) {
        alertsByKey.set(key, alert)
      } else {
        previous.MatchedIdentifiers = [...new Set([
          ...(previous.MatchedIdentifiers || []),
          ...(alert.MatchedIdentifiers || [])
        ])]
      }
    }
  }

  return [...alertsByKey.values()]
}
