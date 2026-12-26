// Firebase opens the link itself on cold start, but only focuses an existing
// window and posts the click payload to it.
export function notificationRoute(message, origin) {
  if (message?.isFirebaseMessaging !== true || message.messageType !== 'notification-clicked') return

  const link = message.fcmOptions?.link ?? message.notification?.click_action
  if (typeof link !== 'string' || !(link.startsWith('/') || link.startsWith(origin + '/'))) return

  let url
  try {
    url = new URL(link, origin)
  } catch {
    return
  }
  if (url.origin !== origin || url.pathname.startsWith('//')) return
  return url.pathname + url.search + url.hash
}
