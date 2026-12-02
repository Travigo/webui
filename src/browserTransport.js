import axios from 'axios'
import API from './API'

const transportRoots = [
  '/stops', '/stop_groups', '/operators', '/operator_groups',
  '/services', '/journeys', '/realtime_journeys', '/planner', '/service_alerts'
]

let installed = false
let fallbackSessionId = ''

function isSharedTransportRequest(config) {
  if (!config?.url) return false
  try {
    const apiRoot = new URL(API.URL, window.location.origin)
    const requestURL = new URL(config.url, config.baseURL || window.location.href)
    if (requestURL.origin !== apiRoot.origin) return false
    const apiPath = apiRoot.pathname.replace(/\/$/, '')
    const corePrefix = (apiPath || '') + '/core'
    const path = requestURL.pathname.toLowerCase()
    if (!path.startsWith(corePrefix.toLowerCase() + '/')) return false
    const corePath = path.slice(corePrefix.length)
    return transportRoots.some(root => corePath === root || corePath.startsWith(root + '/'))
  } catch {
    return false
  }
}

function createSessionId() {
  try {
    const existing = window.sessionStorage.getItem('travigo-browser-session')
    if (existing) return existing
    const id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : Array.from(window.crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
    window.sessionStorage.setItem('travigo-browser-session', id)
    return id
  } catch {
    if (!fallbackSessionId) {
      const bytes = new Uint8Array(16)
      if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes)
      else for (let index = 0; index < bytes.length; index++) bytes[index] = Math.floor(Math.random() * 256)
      fallbackSessionId = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
    }
    return fallbackSessionId
  }
}

function setHeader(headers, name, value) {
  if (typeof headers.set === 'function') headers.set(name, value)
  else headers[name] = value
}

export function installBrowserTransport() {
  if (installed) return
  installed = true

  axios.interceptors.request.use(config => {
    if (!isSharedTransportRequest(config)) return config
    config.headers = config.headers || {}
    setHeader(config.headers, 'X-Travigo-Session-ID', createSessionId())
    return config
  })

  axios.interceptors.response.use(response => response, async error => {
    const config = error.config
    if (!config || !isSharedTransportRequest(config) ||
      String(config.method || 'get').toLowerCase() !== 'get' ||
      error.response?.status !== 429) {
      throw error
    }

    const retryAfter = Number(error.response.headers?.['retry-after'])
    if (config._travigoRetryAfterUsed || !Number.isFinite(retryAfter) || retryAfter <= 0) throw error
    if (retryAfter > 30) {
      error.message = 'Transport request rate limited. Retry after ' + retryAfter + ' seconds.'
      throw error
    }

    config._travigoRetryAfterUsed = true
    await new Promise(resolve => window.setTimeout(resolve, retryAfter * 1000))
    return axios(config)
  })
}
