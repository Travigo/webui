<template>
  <div class="ui-subtle flex flex-wrap items-center gap-x-3 px-3 py-2 text-sm">
    <div class="min-w-0 flex-1 basis-44" role="status">
      <p class="font-bold">{{ status }}</p>
      <p v-if="error" class="text-red-700 dark:text-red-300">{{ error }}</p>
      <p v-else-if="permission === 'denied'">Allow notifications in your browser settings to use this device.</p>
      <p v-else-if="!permission">This browser does not support push notifications.</p>
    </div>
    <button v-if="permission && permission !== 'denied' && !registered" type="button" class="min-h-11 font-bold text-brand-blue dark:text-brand-blue-light"
      :disabled="busy" @click="enable">{{ busy ? 'Setting up…' : 'Enable on this device' }}</button>
    <router-link :to="{ name: 'account/settings' }" target="_blank" rel="noopener" class="inline-flex min-h-11 items-center font-semibold underline">
      Manage devices<span class="sr-only"> (opens in a new tab)</span>
    </router-link>
  </div>
</template>

<script>
import { useAuth0 } from '@auth0/auth0-vue'
import notify from '@/notify'

export default {
  emits: ['ready', 'registered'],
  data() {
    return { auth0: useAuth0(), count: null, busy: false, registered: false, error: '', permission: window.Notification?.permission }
  },
  computed: {
    status() {
      if (this.registered) return 'Notifications enabled on this device'
      if (this.count === null) return this.error ? 'Delivery unknown' : 'Checking delivery…'
      return this.count ? `${this.count} registered device${this.count === 1 ? '' : 's'}` : 'Add a device to receive notifications'
    }
  },
  mounted() {
    this.refresh()
    document.addEventListener('visibilitychange', this.refresh)
  },
  beforeUnmount() {
    document.removeEventListener('visibilitychange', this.refresh)
  },
  methods: {
    async refresh() {
      if (document.hidden || this.busy) return
      this.permission = window.Notification?.permission
      this.registered = false
      this.error = ''
      try {
        const targets = (await notify.listNotificationTargets(this.auth0)).filter(target => notify.getNotificationTargetToken(target))
        if (this.busy || this.registered) return
        this.count = targets.length
        this.$emit('ready', this.count > 0)
        if (this.permission === 'granted' && this.count) {
          const token = await notify.getCurrentToken(this.$messaging).catch(() => null)
          if (token && targets.some(target => notify.getNotificationTargetToken(target) === token)) this.registered = true
        }
      } catch {
        this.error = 'Could not check devices.'
        this.$emit('ready', false)
      }
    },
    async enable() {
      this.busy = true
      this.error = ''
      try {
        const result = await notify.setupNotifications(this.auth0, this.$messaging, { force: true })
        this.registered = result.status === 'registered'
        if (this.registered) {
          this.$emit('ready', true)
          this.$emit('registered')
        } else if (window.Notification.permission !== 'denied') this.error = 'Device setup incomplete. Try again.'
      } catch {
        this.error = 'Could not register this device. Try again.'
      } finally {
        this.permission = window.Notification?.permission
        this.busy = false
      }
    }
  }
}
</script>
