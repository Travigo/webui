<script>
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
    isDataImporter() { return this.$route.name === 'admin/importer' },
    showChrome() { return this.$route.meta.hideChrome !== true },
  },
  data () {
    return {
      auth0: useAuth0(),
      notificationFailures: 0,
      syncingUser: null,
      notificationTimer: null,
      notificationRetry: null,
      darkMode: false,
      offline: !isConnected(),
      unsubscribeConnectivity: undefined,
      themePreference: 'system',
      systemThemeQuery: undefined,
      toastId: 0,
      toasts: [],
      bottomNavItems: [
        {
          name: 'Home',
          icon: 'home',
          route: { name: 'home' }
        },
        // {
        //   name: 'Explore',
        //   icon: 'explore',
        //   route: { name: 'operators/home' }
        // },
        {
          name: 'Map',
          icon: 'map',
          route: { name: 'map' }
        },
        {
          name: 'Planner',
          icon: 'route',
          route: { name: 'journeyplanner/home' }
        },
        // {
        //   name: 'Trips',
        //   icon: 'directions_bus',
        //   route: { name: 'timetables/home' }
        // },
        {
          name: 'Saved',
          icon: 'bookmark',
          route: { name: 'saved/home' }
        }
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
      document.getElementById('theme-color')?.setAttribute('content', shouldUseDark ? '#020617' : '#f8fafc')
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
      v-if="this.showChrome"
      class="relative z-50 mx-auto max-w-5xl px-4 pt-3 sm:px-8 sm:pt-8 lg:max-w-6xl lg:px-10"
    >
      <div class="flex items-start justify-between gap-3 sm:gap-4" :class="{ 'map-header-chrome': $route.name === 'map' }">
        <div>
          <router-link :to="{ path: '/' }" class="inline-flex items-center gap-1.5 sm:gap-2.5">
            <img src="/travigo-logo.svg" class="size-9 shrink-0 sm:size-11" alt="" />
            <span class="inline-flex items-baseline gap-1.5 sm:gap-2">
              <span class="text-[clamp(1.5rem,3vw,3rem)] font-bold leading-[1.15] tracking-tight text-(--ui-text)">
                Travi<span class="text-(--brand-blue)">go</span>
              </span>
              <span
                v-if="this.isDev"
                class="shrink-0 text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-red-500/80 dark:text-red-300/80 sm:text-[10px]"
              >
                Dev
              </span>
              <span
                v-else
                class="shrink-0 text-[9px] font-bold uppercase leading-none tracking-[0.12em] text-brand-blue/70 dark:text-brand-blue-light/80 sm:text-[10px]"
              >
                Beta
              </span>
            </span>
          </router-link>

        </div>

        <div class="flex items-center gap-2 sm:hidden">
          <ThemeMenu :preference="themePreference" :dark-mode="darkMode" @select="setThemePreference" />

          <UserOrLogin />
        </div>

        <div class="hidden sm:flex sm:items-center sm:gap-2">
          <ThemeMenu :preference="themePreference" :dark-mode="darkMode" @select="setThemePreference" />

          <UserOrLogin />
        </div>
      </div>
    </nav>
    <div
      v-if="offline"
      class="mx-auto mt-4 flex max-w-5xl items-center gap-2 px-4 text-sm font-bold text-amber-800 sm:px-8 lg:max-w-6xl lg:px-10 dark:text-amber-200"
      role="status"
      aria-live="polite"
    >
      <span class="material-symbols-outlined text-[19px]">cloud_off</span>
      Offline — showing saved data where available
    </div>
    <div v-if="notificationFailures >= 2" role="alert"
      class="mx-auto mt-4 max-w-5xl px-4 text-sm font-bold text-amber-800 sm:px-8 lg:max-w-6xl lg:px-10 dark:text-amber-200">
      Travigo couldn’t check push notifications on this device. You may miss alerts.
      <button type="button" class="underline" :disabled="!!syncingUser" @click="syncNotifications">Retry</button>
    </div>
    <main class="h-full">
      <div 
        class="h-full"
        v-bind:class="{
          'mx-auto px-4 sm:px-8 lg:px-10 xl:pl-36': !this.isFullscreen,
          'max-w-5xl lg:max-w-6xl': !this.isFullscreen && !this.isDataImporter,
          'max-w-5xl lg:max-w-[100rem]': !this.isFullscreen && this.isDataImporter
        }"
      >
        <TripMonitor v-show="showChrome && !isFullscreen" />
        <router-view v-slot="{ Component, route }">
          <Transition name="ui-fade" @leave="(_, remove) => remove()">
            <div v-if="Component" :key="route.name" class="h-full">
              <component :is="Component" />
            </div>
          </Transition>
        </router-view>
      </div>
    </main>

    <footer class="mx-2 my-4" v-if="!this.isFullscreen" v-bind:class="{ 'pb-20 sm:pb-28 xl:pb-10': this.showChrome && !this.isFullscreen }">
      <div class="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 text-center text-xs text-gray-500">
        &copy; Aaron Claydon {{ new Date().getFullYear() }} &bull; 
        <router-link :to="{ name: 'about' }">About</router-link> &bull; 
        <!-- <router-link :to="{ name: 'faq' }">FAQ</router-link> &bull;  -->
        <router-link :to="{ name: 'contact' }">Contact</router-link>
      </div>
    </footer>

    <nav
      v-if="this.showChrome"
      class="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 mx-auto w-[calc(100%-2rem)] max-w-5xl rounded-2xl border border-slate-200 bg-white/95 px-3 py-1 shadow-lg shadow-slate-300/40 backdrop-blur sm:bottom-5 sm:w-[calc(100%-2.5rem)] sm:px-4 sm:py-3 xl:hidden dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-black/30"
      aria-label="Primary"
    >
      <div
        id="bottom-nav-extra"
        class="mb-2 border-b border-slate-100 pb-2 empty:mb-0 empty:hidden empty:border-0 empty:pb-0 dark:border-slate-800"
      ></div>

      <div class="flex justify-center gap-1">
        <router-link
          v-for="item in bottomNavItems"
          v-bind:key="item.name"
          v-show="!item.requiresLogin || (item.requiresLogin && this.auth0.isAuthenticated)"
          :to="item.route"
          :aria-current="primaryItemCurrent(item)"
          class="group flex min-h-11 min-w-0 max-w-20 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-medium text-slate-600 transition-colors duration-(--motion-feedback) hover:text-brand-blue sm:gap-1 sm:py-1 dark:text-slate-300 dark:hover:text-brand-blue-light"
          :class="{ 'bottom-nav-active': primaryItemCurrent(item) }"
        >
          <span class="flex h-6 w-7 items-center justify-center rounded-lg transition-colors duration-(--motion-feedback) group-hover:bg-brand-blue/10 sm:h-10 sm:w-10 dark:group-hover:bg-brand-blue/20">
            <span
              class="material-symbols-outlined [--bottom-nav-icon-size:20px] sm:[--bottom-nav-icon-size:26px]"
              style="font-size: var(--bottom-nav-icon-size); line-height: 1"
              aria-hidden="true"
            >
              {{ item.icon }}
            </span>
          </span>
          <span class="truncate">{{ item.name }}</span>
        </router-link>
      </div>
    </nav>

    <nav
      v-if="this.showChrome"
      class="fixed left-6 top-1/2 z-50 hidden w-20 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-lg shadow-slate-300/40 backdrop-blur xl:flex xl:flex-col xl:gap-1 dark:border-slate-700 dark:bg-slate-900/95 dark:shadow-black/30"
      aria-label="Primary"
    >
      <router-link
        v-for="item in bottomNavItems"
        v-bind:key="item.name"
        v-show="!item.requiresLogin || (item.requiresLogin && this.auth0.isAuthenticated)"
        :to="item.route"
        :aria-current="primaryItemCurrent(item)"
        class="group flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-semibold text-slate-600 transition-colors duration-(--motion-feedback) hover:bg-brand-blue/10 hover:text-brand-blue dark:text-slate-300 dark:hover:bg-brand-blue/20 dark:hover:text-brand-blue-light"
        :class="{ 'desktop-nav-active': primaryItemCurrent(item) }"
      >
        <span class="flex h-9 w-9 items-center justify-center rounded-lg transition">
          <span class="material-symbols-outlined text-[24px]" aria-hidden="true">{{ item.icon }}</span>
        </span>
        <span class="truncate">{{ item.name }}</span>
      </router-link>
    </nav>

    <div class="pointer-events-none fixed inset-x-0 top-4 z-[1100] mx-auto flex w-full max-w-sm flex-col gap-2 px-4 sm:left-auto sm:right-4 sm:mx-0 sm:w-96 sm:max-w-none sm:px-0">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          v-bind:key="toast.id"
          class="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-bold shadow-xl backdrop-blur"
          :class="toastClasses(toast.type)"
        >
          <span class="material-symbols-outlined mt-0.5 text-[21px]">{{ toastIcon(toast.type) }}</span>
          <p class="min-w-0 flex-1 leading-snug">{{ toast.message }}</p>
          <button
            type="button"
            class="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100"
            @click="dismissToast(toast.id)"
            aria-label="Dismiss notification"
          >
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped lang="scss">
.active-nav-tab {
  background: white;
  color: #2563eb;
  box-shadow: 0 8px 24px rgba(148, 163, 184, 0.18);
}

:global(.dark) .active-nav-tab {
  background: #1e293b;
  color: #93c5fd;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
}

.map-header-chrome {
  margin: -0.5rem -0.5rem 0;
  border: 1px solid var(--ui-border);
  border-radius: 1rem;
  background: var(--ui-panel);
  padding: 0.5rem;
  box-shadow: var(--ui-shadow);
}

@media (prefers-reduced-motion: no-preference) {
  nav[aria-label="Primary"] a .material-symbols-outlined {
    transition: transform var(--motion-reveal) var(--motion-ease-out);
  }

  .bottom-nav-active .material-symbols-outlined,
  .desktop-nav-active .material-symbols-outlined {
    transform: translateY(-1px) scale(1.06);
  }

  nav[aria-label="Primary"] a:active .material-symbols-outlined {
    transform: scale(0.92);
  }
}

.bottom-nav-active {
  color: #696aad;
}

:global(.dark) .bottom-nav-active {
  color: #c4c5e4;
}

.bottom-nav-active > span:first-child {
  background: rgba(105, 106, 173, 0.14);
}

.desktop-nav-active {
  background: rgba(105, 106, 173, 0.12);
  color: #696aad;
}

:global(.dark) .desktop-nav-active {
  background: rgba(105, 106, 173, 0.2);
  color: #c4c5e4;
}

:global(.dark) .bottom-nav-active > span:first-child {
  background: rgba(105, 106, 173, 0.22);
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
