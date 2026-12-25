import { reactive } from 'vue'
import axios from 'axios'
import API from '@/API'
import { getApiAccessToken } from '@/auth'

export const trip = reactive({ active: null, busy: false, error: '', loading: false })
let generation = 0

export function resetTrip() {
  generation++
  Object.assign(trip, { active: null, busy: false, error: '', loading: false })
}

export async function updateTrip(auth, method = 'get', legs, search) {
  if (trip.busy || (method === 'get' && trip.loading)) return
  const request = ++generation
  trip.busy = method !== 'get'
  trip.loading = true
  if (method !== 'get') trip.error = ''
  try {
    const token = await getApiAccessToken(auth)
    if (request !== generation) return
    const response = await axios({
      method: method === 'stop' ? 'delete' : method, url: API.URL + '/core/journey_monitor/', headers: { Authorization: 'Bearer ' + token },
      params: ['delete', 'stop'].includes(method) ? { historyId: trip.active?.historyId, keepHistory: method === 'stop' } : undefined,
      timeout: 12000, data: legs ? { legs, search: Object.fromEntries(Object.entries(search || {}).filter(([, value]) => typeof value === 'string')) } : undefined
    })
    if (request === generation) {
      trip.active = response.data || null
      trip.error = ''
    }
  } catch (error) {
    if (request === generation) {
      trip.error = error.response?.data?.error || 'Could not update trip monitoring. Please try again.'
    }
  } finally {
    if (request === generation) trip.busy = trip.loading = false
  }
}
