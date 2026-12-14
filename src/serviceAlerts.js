import axios from 'axios'
import API from '@/API'

const matchingPath = '/core/service_alerts/matching/'
// Keep matching URLs well below the edge limit. Requests with more than about
// 3.4 kB of path are rejected before they reach the API, which browsers report
// as a CORS failure.
const maxEncodedIdentifiersLength = 2000

function encodeIdentifiers(identifiers) {
  return encodeURIComponent(identifiers.join(',')).replace(/%2C/g, ',')
}

function chunkIdentifiers(identifiers) {
  const chunks = []
  let chunk = []
  let encodedLength = 0

  for (const identifier of identifiers) {
    const identifierLength = encodeURIComponent(identifier).length + (chunk.length ? 1 : 0)
    if (chunk.length && encodedLength + identifierLength > maxEncodedIdentifiersLength) {
      chunks.push(chunk)
      chunk = []
      encodedLength = 0
    }
    chunk.push(identifier)
    encodedLength += identifierLength
  }

  if (chunk.length) chunks.push(chunk)
  return chunks
}

export async function getMatchingServiceAlerts(identifiers) {
  const unique = [...new Set((identifiers || []).filter(Boolean))]
  const chunks = chunkIdentifiers(unique)

  const responses = await Promise.all(chunks.map(ids =>
    axios.get(API.URL + matchingPath + encodeIdentifiers(ids), { params: { view: 'web' } })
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
