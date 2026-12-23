import axios from "axios"
import API from "@/API"
import { getToken } from "firebase/messaging"
import { UAParser } from "ua-parser-js"
import { getApiAccessToken } from "@/auth"

const PUSH_NOTIFICATION_TARGET_DEVICE_TYPE = "PWA"
const DEVICE_ID_KEY = "travigo_notification_device_id"
const FIREBASE_VAPID_KEY = "BLbDyMEaWm3gNuSdan4mGyihI-R5vEUB-ANqH5pp8AczAOWSt7mVamXD4CiRREXV0Xh0qlPKa7jVyv2aPxP1S5E"

async function getDeviceID() {
  const existing = localStorage.getItem(DEVICE_ID_KEY)
  if (existing) return existing

  // Two tabs may start for the first time together.
  const initialise = () => {
    const id = localStorage.getItem(DEVICE_ID_KEY) || crypto.randomUUID()
    localStorage.setItem(DEVICE_ID_KEY, id)
    return id
  }
  return navigator.locks ? navigator.locks.request(DEVICE_ID_KEY, initialise) : initialise()
}

function getDeviceInfo() {
  const parser = new UAParser()
  const device = parser.getDevice()
  const normalisedDevice = normaliseDeviceInfo(device)

  return {
    deviceType: PUSH_NOTIFICATION_TARGET_DEVICE_TYPE,
    deviceVendor: normalisedDevice.vendor,
    deviceModel: normalisedDevice.model,
  }
}

function normaliseDeviceInfo(device) {
  const userAgent = navigator.userAgent || ""
  const platform = navigator.platform || ""
  const maxTouchPoints = navigator.maxTouchPoints || 0
  const vendor = device.vendor || (/Apple/.test(platform) || /iPhone|iPad|iPod|Macintosh/.test(userAgent) ? "Apple" : "")
  let model = device.model || ""

  if (/iPhone/.test(userAgent) || /iPhone/.test(platform)) {
    model = "iPhone"
  } else if (/iPad/.test(userAgent) || /iPad/.test(platform)) {
    model = "iPad"
  } else if (/iPod/.test(userAgent) || /iPod/.test(platform)) {
    model = "iPod"
  } else if (vendor === "Apple" && model === "Macintosh" && maxTouchPoints > 1) {
    model = Math.min(window.screen?.width || 0, window.screen?.height || 0) <= 430 ? "iPhone" : "iPad"
  }

  return {
    vendor,
    model
  }
}

export default {
  async setupNotifications(auth0, messagingObj, options = {}) {
    const user = auth0.user?.sub
    const permission = await this.ensureNotificationPermission(options.force === true)

    if (permission !== "granted") {
      return {
        status: "permission-denied"
      }
    }

    const currentToken = await this.getCurrentToken(messagingObj)

    if (!currentToken) {
      return {
        status: "no-token"
      }
    }

    const deviceID = await getDeviceID()
    const auth0token = await getApiAccessToken(auth0)
    if (!user || auth0.user?.sub !== user || !auth0.isAuthenticated) return { status: 'signed-out' }
    // Only a user gesture may enrol. Refresh never recreates a removed device.
    const response = await axios({
      method: options.force ? 'post' : 'put',
      url: `${API.URL}/core/account/notificationtoken`,
      headers: { Authorization: `Bearer ${auth0token}` },
      data: { deviceID, token: currentToken, ...getDeviceInfo() },
      timeout: 15000
    })
    return { status: response.data.success ? 'registered' : 'unregistered' }
  },
  async ensureNotificationPermission(forceRequest = false) {
    if (!("Notification" in window)) {
      return "unsupported"
    }

    if (Notification.permission === "granted") {
      return "granted"
    }

    if (Notification.permission === "denied" || forceRequest !== true) {
      return Notification.permission
    }

    return Notification.requestPermission()
  },
  async getCurrentToken(messagingObj) {
    return getToken(messagingObj, { vapidKey: FIREBASE_VAPID_KEY })
  },
  async listNotificationTargets(auth0) {
    const auth0token = await getApiAccessToken(auth0)

    const response = await axios.get(`${API.URL}/core/account/notificationtoken`, {
      headers: { Authorization: `Bearer ${auth0token}` },
      params: { view: 'web' }
    })

    return response.data || []
  },
  async deleteNotificationTarget(auth0, target) {
    const token = this.getNotificationTargetToken(target)

    const deviceID = target?.DeviceID || target?.deviceID
    if (!deviceID && !token) {
      throw new Error("No notification token set")
    }

    const auth0token = await getApiAccessToken(auth0)
    const config = {
      headers: { Authorization: `Bearer ${auth0token}` },
      data: { deviceID, token }
    }

    return axios.delete(`${API.URL}/core/account/notificationtoken`, config)
  },
  getNotificationTargetKey(target) {
    return target?.DeviceID || target?.deviceID || this.getNotificationTargetToken(target)
  },
  getNotificationTargetToken(target) {
    return target?.PushNotificationToken || target?.pushNotificationToken || target?.pushnotificationtoken || target?.token || ""
  },
  getNotificationTargetName(target, browserLabel = 'Browser') {
    const deviceType = target?.DeviceType || target?.deviceType
    const vendor = target?.DeviceVendor || target?.deviceVendor
    const model = target?.DeviceModel || target?.deviceModel
    const name = [vendor, model].filter(Boolean).join(' ')

    return name || (deviceType === PUSH_NOTIFICATION_TARGET_DEVICE_TYPE ? browserLabel : deviceType || 'Notification device')
  }
}
