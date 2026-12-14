// National Rail keeps the arriving call as NextStopRef until departure.
// Stop name overrides can omit the suffix used in the movement report.
function stationName(name) {
  return name.trim().replace(/\s+rail station$/i, '').toLowerCase()
}

export function liveProgress(points, realtime, stale) {
  if (!realtime?.ActivelyTracked || !realtime.NextStopRef || realtime.Cancelled || stale) return null
  const index = points.findIndex(point => point.isNextStop)
  const point = points[index]
  if (!point || point.realtime?.Cancelled) return null

  const arrival = realtime.VehicleLocationDescription?.trim().match(/^Arrived at (.+)$/i)
  const atStop = Boolean(arrival && point.stop.PrimaryName &&
    stationName(arrival[1]) === stationName(point.stop.PrimaryName))

  return {
    point,
    atStop,
    reached: index + (atStop ? 1 : 0),
    total: points.length
  }
}
