export function callDirectionCancelled(realtime, arrival) {
  return realtime?.Cancelled === true ||
    (arrival ? realtime?.ArrivalCancelled : realtime?.DepartureCancelled) === true
}

export function callFullyCancelled(realtime) {
  return callDirectionCancelled(realtime, true) && callDirectionCancelled(realtime, false)
}
