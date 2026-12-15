// Safari and other browsers may report "prompt" or not implement this
// permission query even after a user has chosen to enable Nearby in the app.
// The stored choice is app opt-in, not a browser grant. The browser still
// controls whether getCurrentPosition can return a location.
export function shouldRestoreNearbyLocation(permission, optedIn) {
  if (permission === 'denied') return false
  return permission === 'granted' || optedIn
}
