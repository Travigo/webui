import { DateTime } from 'luxon'

export const HOME_BOARD_STOP_LIMIT = 5
export const HOME_BOARD_ROW_LIMIT = 6
const HOME_BOARD_WINDOW_MS = 60 * 60 * 1000
const HOME_BOARD_WORKERS = 2
const HOME_BOARD_BUDGET_MS = 8000
const HOME_BOARD_REQUEST_MS = 5000

export function homeBoardStops(stops) {
  const seen = new Set()
  const result = []
  for (const stop of stops || []) {
    const id = stop?.PrimaryIdentifier
    if (typeof id !== 'string' || !id || seen.has(id)) continue
    seen.add(id)
    result.push(stop)
    if (result.length >= HOME_BOARD_STOP_LIMIT) break
  }
  return result
}

export async function loadHomeBoards(stops, { request, signal, now = Date.now(), onProgress }) {
  const selected = homeBoardStops(stops)
  const datetime = new Date(now).toISOString()
  const deadline = Date.now() + HOME_BOARD_BUDGET_MS
  const results = new Array(selected.length)
  let next = 0
  const worker = async () => {
    while (!signal?.aborted && next < selected.length) {
      const index = next++
      const stop = selected[index]
      const timeout = Math.min(HOME_BOARD_REQUEST_MS, deadline - Date.now())
      if (timeout > 0) {
        try {
          const rows = await request(stop.PrimaryIdentifier, { datetime, timeout, signal })
          if (!Array.isArray(rows)) throw new TypeError('Expected a stop board')
          results[index] = { stop, rows, ok: true }
        } catch (error) {
          const timedOut = error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT'
          results[index] = { stop, rows: [], ok: false, reason: timedOut ? 'timeout' : 'unavailable' }
        }
      } else {
        results[index] = { stop, rows: [], ok: false, reason: 'timeout' }
      }
      if (!signal?.aborted) onProgress?.(results.filter(Boolean))
    }
  }
  await Promise.all(Array.from({ length: Math.min(HOME_BOARD_WORKERS, selected.length) }, worker))
  return results.filter(Boolean)
}

export function mergeHomeDepartures(boards, now, limit = HOME_BOARD_ROW_LIMIT) {
  const rows = []
  for (const board of boards) {
    if (!board.ok) continue
    for (const departure of board.rows) {
      if (!departure || departure.Type === 'Cancelled') continue
      const time = Date.parse(departure.Time)
      if (!Number.isFinite(time) || time < now || time >= now + HOME_BOARD_WINDOW_MS) continue
      const identity = departure.OccurrenceIdentifier ||
        JSON.stringify([departure.Journey?.PrimaryIdentifier, departure.ServiceDate, time, departure.DestinationDisplay])
      const key = JSON.stringify([board.stop.PrimaryIdentifier, identity])
      rows.push({ key, time, stop: board.stop, departure })
    }
  }
  // An occurrence at another boarding stop is a different option.
  rows.sort((a, b) => a.time - b.time || a.key.localeCompare(b.key))
  const seen = new Set()
  return rows.filter(row => {
    if (seen.has(row.key)) return false
    seen.add(row.key)
    return true
  }).slice(0, limit)
}

// The journey run date can differ from the local boarding day after midnight
// or when a delayed service slips into the next day. Prefer the board's date.
export function homeDepartureJourneyRoute({ departure, stop, time }) {
  const id = departure?.Journey?.PrimaryIdentifier
  if (typeof id !== 'string' || !id.trim()) return undefined

  const boardDate = departure.ServiceDate
  const hasBoardDate = typeof boardDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(boardDate) &&
    DateTime.fromISO(boardDate, { zone: 'UTC' }).isValid
  const date = hasBoardDate ? boardDate : (
    Number.isFinite(time) ? DateTime.fromMillis(time, { zone: stop?.Timezone || 'UTC' }).toISODate() : null
  )

  return { name: 'journeys/view', params: { id }, ...(date ? { query: { date } } : {}) }
}
