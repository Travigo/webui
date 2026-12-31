<script>
import { computed } from 'vue'
import TripMonitor from '@/components/TripMonitor.vue'
import UserOrLogin from '@/components/UserOrLogin.vue'
import ThemeMenu from '@/components/ThemeMenu.vue'
import { useAuth0 } from '@auth0/auth0-vue'
import notify from "@/notify"
import { isConnected, subscribeToConnectivity } from '@/offline/connectivity'

export default {
  name: 'App',
  components: {
    TripMonitor,
    UserOrLogin,
    ThemeMenu
  },
  computed: {
    notificationUser() {
      return !this.auth0.isLoading && this.auth0.isAuthenticated ? this.auth0.user?.sub : null
    },
    isDev() { return process.env.NODE_ENV === 'development' },
    isFullscreen() { return this.$route.meta.fullscreen === true },
    pageWidth() {
      return [
        'mx-auto max-w-5xl px-4 sm:px-8 lg:px-10',
        this.$route.name === 'admin/importer' ? 'lg:max-w-[100rem]' : 'lg:max-w-6xl',
        { 'xl:pl-36': !this.isFullscreen }
      ]
    },
    showChrome() { return this.$route.meta.hideChrome !== true },
  },
  provide() {
    return { darkMode: computed(() => this.darkMode) }
  },
  data () {
    return {
      auth0: useAuth0(),
      notificationFailures: 0,
      syncingUser: null,
      notificationTimer: null,
      notificationRetry: null,
      offline: !isConnected(),
      unsubscribeConnectivity: undefined,
      themePreference: 'system',
      darkMode: false,
      systemThemeQuery: undefined,
      toastId: 0,
      toasts: [],
      primaryItems: [
        { name: 'Home', icon: 'home', route: { name: 'home' } },
        { name: 'Map', icon: 'map', route: { name: 'map' } },
        { name: 'Planner', icon: 'route', route: { name: 'journeyplanner/home' } },
        { name: 'Saved', icon: 'bookmark', route: { name: 'saved/home' } }
      ]
    }
  },
  methods: {
    async syncNotifications() {
      const user = this.notificationUser
      if (!user || this.offline || document.hidden || this.syncingUser === user) return
      window.clearTimeout(this.notificationRetry)
      this.syncingUser = user
      try {
        const result = await notify.setupNotifications(this.auth0, this.$messaging)
        if (result.status === 'no-token') throw new Error('No notification token')
        if (user === this.notificationUser) this.notificationFailures = 0
      } catch {
        if (user === this.notificationUser && ++this.notificationFailures === 1) {
          this.notificationRetry = window.setTimeout(this.syncNotifications, 60000)
        }
      } finally {
        if (this.syncingUser === user) this.syncingUser = null
      }
    },
    initTheme() {
      this.systemThemeQuery?.removeEventListener('change', this.handleSystemThemeChange)
      this.systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
      const savedTheme = localStorage.getItem('travigo_theme')
      this.themePreference = ['light', 'dark'].includes(savedTheme) ? savedTheme : 'system'
      const shouldUseDark = this.themePreference === 'dark' || (this.themePreference === 'system' && this.systemThemeQuery.matches)

      this.applyTheme(shouldUseDark)
      this.systemThemeQuery.addEventListener('change', this.handleSystemThemeChange)
    },
    applyTheme(shouldUseDark) {
      this.darkMode = shouldUseDark
      document.documentElement.classList.toggle('dark', shouldUseDark)
      document.documentElement.style.colorScheme = shouldUseDark ? 'dark' : 'light'
      document.getElementById('theme-color')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--ui-page').trim())
    },
    setThemePreference(preference) {
      this.themePreference = preference

      if (preference === 'system') {
        localStorage.removeItem('travigo_theme')
        this.applyTheme(this.systemThemeQuery.matches)
        return
      }

      localStorage.setItem('travigo_theme', preference)
      this.applyTheme(preference === 'dark')
    },
    handleSystemThemeChange(event) {
      if (this.themePreference !== 'system') {
        return
      }

      this.applyTheme(event.matches)
    },
    primaryItemCurrent(item) {
      if (this.$route.name === item.route.name) return 'page'
      if (item.route.name === 'journeyplanner/home' && this.$route.name === 'journeyplanner/search') return 'location'
      return undefined
    },
    showToast(event) {
      const toast = {
        id: ++this.toastId,
        message: event.detail?.message || '',
        type: event.detail?.type || 'info'
      }

      if (!toast.message) {
        return
      }

      this.toasts.push(toast)
      window.setTimeout(() => this.dismissToast(toast.id), 3600)
    },
    dismissToast(id) {
      this.toasts = this.toasts.filter(toast => toast.id !== id)
    },
    toastClasses(type) {
      if (type === 'success') {
        return 'border-green-100 bg-green-50 text-green-800 shadow-green-900/10 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-100'
      }

      if (type === 'error') {
        return 'border-red-100 bg-red-50 text-red-800 shadow-red-900/10 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100'
      }

      if (type === 'warning') {
        return 'border-amber-100 bg-amber-50 text-amber-800 shadow-amber-900/10 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
      }

      return 'border-brand-blue/20 bg-brand-blue/10 text-brand-blue-dark shadow-brand-blue/10 dark:border-brand-blue/40 dark:bg-brand-blue/20 dark:text-brand-blue-light'
    },
    toastIcon(type) {
      if (type === 'success') {
        return 'check_circle'
      }

      if (type === 'error') {
        return 'error'
      }

      if (type === 'warning') {
        return 'warning'
      }

      return 'info'
    }
  },
  watch: {
    notificationUser() {
      this.notificationFailures = 0
      this.syncNotifications()
    },
    $route: {
      immediate: true,
      handler(to, from) {
        if (to.meta.title === undefined) {
          document.title = 'Travigo'
        } else {
          document.title = 'Travigo / ' + to.meta.title
        }
      }
    },
  },
  beforeMount() {
    this.initTheme()
  },
  mounted() {
    window.addEventListener('travigo-toast', this.showToast)
    document.addEventListener('visibilitychange', this.syncNotifications)
    this.unsubscribeConnectivity = subscribeToConnectivity(online => {
      this.offline = !online
      if (online) this.$nextTick(this.syncNotifications)
    })
    this.notificationTimer = window.setInterval(this.syncNotifications, 60 * 60 * 1000)
  },
  beforeUnmount() {
    window.clearInterval(this.notificationTimer)
    window.clearTimeout(this.notificationRetry)
    document.removeEventListener('visibilitychange', this.syncNotifications)
    this.systemThemeQuery?.removeEventListener('change', this.handleSystemThemeChange)
    window.removeEventListener('travigo-toast', this.showToast)
    this.unsubscribeConnectivity?.()
  }
}
</script>

<template>
  <div class="min-h-screen bg-[var(--ui-page)] text-slate-950 dark:text-slate-100">
    <nav
      v-if="showChrome"
      aria-label="Travigo"
      class="relative z-50 pt-3 sm:pt-8"
      :class="pageWidth"
    >
      <div class="flex items-center justify-between gap-3 sm:gap-4" :class="{ 'map-header-chrome': $route.name === 'map' }">
        <router-link :to="{ name: 'home' }" class="inline-flex items-center gap-1.5 sm:gap-2.5" aria-label="Travigo home">
          <img src="/travigo-logo.svg" class="size-9 shrink-0 sm:size-11" alt="" />
          <span class="inline-flex items-baseline gap-1.5 sm:gap-2">
            <span class="text-[clamp(1.5rem,3vw,3rem)] font-bold leading-[1.15] tracking-tight text-(--ui-text)">
              Travi<span class="text-(--brand-blue)">go</span>
            </span>
            <span class="text-[10px] font-bold uppercase leading-none tracking-widest" :class="isDev ? 'ui-time-cancelled' : 'text-(--ui-accent)'">
              {{ isDev ? 'Dev' : 'Beta' }}
            </span>
          </span>
        </router-link>

        <div class="flex items-center gap-1 sm:gap-2">
          <ThemeMenu :preference="themePreference" @select="setThemePreference" />
          <UserOrLogin />
        </div>
      </div>
    </nav>
    <div
      v-if="offline"
      class="mt-4 flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200"
      :class="pageWidth"
      role="status"
      aria-live="polite"
    >
      <span class="material-symbols-outlined text-[19px]" aria-hidden="true">cloud_off</span>
      Offline — showing saved data where available
    </div>
    <div v-if="notificationFailures >= 2" role="alert" :class="pageWidth"
      class="mt-4 text-sm font-bold text-amber-800 dark:text-amber-200">
      Travigo couldn’t check push notifications on this device. You may miss alerts.
      <button type="button" class="underline" :disabled="!!syncingUser" @click="syncNotifications">Retry</button>
    </div>
    <div class="h-full" :class="!isFullscreen && pageWidth">
      <TripMonitor v-show="showChrome && !isFullscreen" />
      <router-view v-slot="{ Component, route }">
        <Transition name="ui-fade" @leave="(_, remove) => remove()">
          <component v-if="Component" :is="route.meta.providesMain ? 'div' : 'main'" :key="route.name" class="h-full">
            <component :is="Component" />
          </component>
        </Transition>
      </router-view>
    </div>

    <footer v-if="!isFullscreen" :class="pageWidth" class="flex flex-wrap items-center justify-center gap-x-3 pb-[calc(5rem+env(safe-area-inset-bottom))] text-xs text-(--ui-muted) sm:pb-32 xl:pb-10">
      <span>&copy; Aaron Claydon {{ new Date().getFullYear() }}</span>
      <router-link :to="{ name: 'about' }" class="inline-flex min-h-11 items-center font-semibold hover:underline">About</router-link>
      <router-link :to="{ name: 'faq' }" class="inline-flex min-h-11 items-center font-semibold hover:underline">FAQ</router-link>
      <router-link :to="{ name: 'contact' }" class="inline-flex min-h-11 items-center font-semibold hover:underline">Contact</router-link>
    </footer>

    <nav
      v-if="showChrome"
      class="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto flex w-[calc(100%-2rem)] max-w-md justify-center gap-1 rounded-2xl border border-(--ui-border) bg-(--ui-panel) px-2 py-1 shadow-lg shadow-slate-300/40 sm:bottom-5 sm:p-2 xl:inset-x-auto xl:top-1/2 xl:bottom-auto xl:left-6 xl:w-20 xl:-translate-y-1/2 xl:flex-col dark:shadow-black/30"
      aria-label="Primary"
    >
      <router-link
        v-for="item in primaryItems"
        :key="item.name"
        :to="item.route"
        :aria-current="primaryItemCurrent(item)"
        class="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-xs font-semibold text-(--ui-muted) transition-colors duration-(--motion-feedback) hover:bg-(--ui-subtle) hover:text-(--ui-accent) sm:gap-1 sm:py-2"
        :class="{ 'primary-active': primaryItemCurrent(item) }"
      >
        <span class="material-symbols-outlined text-[21px] sm:text-2xl" aria-hidden="true">{{ item.icon }}</span>
        <span>{{ item.name }}</span>
      </router-link>
    </nav>

    <div aria-live="polite" class="pointer-events-none fixed inset-x-0 top-4 z-[1100] mx-auto flex w-full max-w-sm flex-col gap-2 px-4 sm:left-auto sm:right-4 sm:mx-0 sm:w-96 sm:max-w-none sm:px-0">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          v-bind:key="toast.id"
          class="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-bold shadow-xl backdrop-blur"
          :class="toastClasses(toast.type)"
        >
          <span class="material-symbols-outlined mt-0.5 text-[21px]" aria-hidden="true">{{ toastIcon(toast.type) }}</span>
          <p class="min-w-0 flex-1 leading-snug">{{ toast.message }}</p>
          <button
            type="button"
            class="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100"
            @click="dismissToast(toast.id)"
            aria-label="Dismiss notification"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped lang="scss">
.map-header-chrome {
  margin: -0.5rem -0.5rem 0;
  border: 1px solid var(--ui-border);
  border-radius: 1rem;
  background: var(--ui-panel);
  padding: 0.5rem;
  box-shadow: var(--ui-shadow);
}

.primary-active {
  background: var(--ui-subtle);
  color: var(--ui-accent);
}

@media (prefers-reduced-motion: no-preference) {
  nav[aria-label="Primary"] .material-symbols-outlined {
    transition: transform var(--motion-reveal) var(--motion-ease-out);
  }

  .primary-active .material-symbols-outlined {
    transform: translateY(-1px) scale(1.06);
  }

  nav[aria-label="Primary"] a:active .material-symbols-outlined {
    transform: scale(0.92);
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity var(--motion-reveal) ease, transform var(--motion-reveal) var(--motion-ease-out);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-0.5rem) scale(0.98);
}
</style>
