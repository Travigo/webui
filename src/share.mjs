export function shareURL(href, { date, alert } = {}, now = Date.now()) {
  const url = new URL(href)
  const journey = url.pathname.startsWith('/journeys/')
  if (journey && date) url.searchParams.set('date', date)
  if (alert) url.searchParams.set('alert', alert)
  else url.searchParams.delete('alert')
  const board = url.pathname.startsWith('/stops/')
  if (journey || board || url.pathname === '/planner/search') {
    const interval = board ? 120000 : 300000
    const bucket = new Date(Math.floor(now / interval) * interval)
    url.searchParams.set('share', bucket.toISOString().replace(/\D/g, '').slice(0, 12))
  }
  return url.href
}

export async function sharePage(options) {
  const url = shareURL(window.location.href, options)
  const toast = (message, type) => window.dispatchEvent(new CustomEvent('travigo-toast', { detail: { message, type } }))
  try {
    if (navigator.share) return await navigator.share({ url })
    await navigator.clipboard.writeText(url)
    toast('Link copied to clipboard.', 'success')
  } catch (error) {
    if (error.name !== 'AbortError') toast('Could not share this link.', 'warning')
  }
}
