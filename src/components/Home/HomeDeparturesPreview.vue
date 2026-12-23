<template>
  <section v-if="active" class="ui-panel overflow-clip" aria-labelledby="home-next-departures">
    <HomePanelHeader heading-id="home-next-departures" title="Next departures">
      <slot name="actions" :loading="loading" />
    </HomePanelHeader>
    <slot name="location-status" />
    <template v-if="requestStops.length">
      <LoadingState
        v-if="loading && !rows.length && !boards.length"
        title="Loading departures"
        compact
        bare
        :rows="2"
        :show-tabs="false"
      />
      <template v-else>
        <div v-if="rows.length" class="divide-y divide-(--ui-divider)">
          <component
            v-for="row in rows"
            :is="row.journeyRoute ? 'router-link' : 'div'"
            :key="row.key"
            :to="row.journeyRoute"
            class="grid min-h-[3.625rem] grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-left sm:gap-3 sm:px-5"
            :class="{ 'transition hover:bg-(--ui-subtle)': row.journeyRoute }"
          >
            <ServiceIcon
              v-if="row.departure.Journey?.Service?.ServiceName || row.departure.Journey?.Service?.BrandIcon"
              :service="row.departure.Journey.Service"
              :short="row.departure.Journey.Service.BrandDisplayMode === 'short'"
              class="h-9 w-10 overflow-hidden rounded-lg px-1 text-sm [&_span.w-full]:truncate"
            />
            <span v-else class="ui-icon size-9">
              <span class="material-symbols-outlined text-[19px]" aria-hidden="true">departure_board</span>
            </span>
            <div class="min-w-0">
              <p class="text-sm font-bold leading-tight text-(--ui-text) wrap-anywhere sm:text-base">
                {{ row.departure.DestinationDisplay || 'Destination unavailable' }}
              </p>
              <p class="mt-0.5 text-xs leading-tight text-(--ui-muted) wrap-anywhere">
                {{ row.stop.PrimaryName }}
              </p>
            </div>
            <div class="text-right tabular-nums">
              <p class="text-base font-bold leading-tight" :class="row.status.timeClass || 'text-(--ui-text)'" :title="row.clock">
                {{ row.countdown || row.clock }}
              </p>
              <p v-if="row.status.label" class="mt-0.5 text-xs font-medium" :class="row.status.timeClass || 'text-(--ui-muted)'">
                {{ row.status.label }}
              </p>
            </div>
          </component>
        </div>
        <p v-else-if="loading" class="ui-body px-3 pb-3 sm:px-5" role="status">Checking the remaining stops…</p>
        <p v-else-if="!online" class="ui-body px-3 pb-3 sm:px-5" role="status">Connect to see departures.</p>
        <p v-else-if="!failures" class="ui-body px-3 pb-3 sm:px-5" role="status">No departures in the next hour.</p>
        <Notice v-if="!loading && online && failures === requestStops.length" type="warning" role="status" class="mx-3 mb-3 sm:mx-5">
          Departures are unavailable right now. Try refreshing.
        </Notice>
        <p v-else-if="!loading && online && failures" class="ui-body border-t border-(--ui-divider) px-3 py-2 sm:px-5" role="status">
          {{ skippedBoardMessage }}
        </p>
        <p v-if="rows.length && stale && !loading" class="ui-body px-3 pb-3 sm:px-5" role="status">
          {{ online ? 'Departure times may be out of date. Refresh to check again.' : 'Offline · departures may be out of date.' }}
        </p>
      </template>
    </template>
  </section>
</template>

<script>
import axios from 'axios'
import API from '@/API'
import LoadingState from '@/components/LoadingState.vue'
import Notice from '@/components/Notice.vue'
import ServiceIcon from '@/components/ServiceIcon.vue'
import HomePanelHeader from './HomePanelHeader.vue'
import Pretty from '@/pretty'
import { isConnected, subscribeToConnectivity } from '@/offline/connectivity'
import { liveInfo } from '@/trip.mjs'
import { boardCountdown, boardDepartureStatus } from '@/components/Stops/boardTime.mjs'
import { HOME_BOARD_ROW_LIMIT, homeBoardStops, homeDepartureJourneyRoute, loadHomeBoards, mergeHomeDepartures } from './homeDepartureBoards.mjs'

const PREVIEW_CACHE_MS = 30000
const LIVE_LABEL_MAX_AGE_MS = 90000
const CACHE_KEYS_LIMIT = 8
const MANUAL_REFRESH_MIN_MS = 3000

export default {
  name: 'HomeDeparturesPreview',
  components: { HomePanelHeader, LoadingState, Notice, ServiceIcon },
  props: {
    active: Boolean,
    refreshKey: { type: Number, default: 0 },
    stops: { type: Array, default: () => [] },
    now: { type: Number, required: true }
  },
  data() {
    return {
      boards: [],
      loading: false,
      requestVersion: 0,
      requestController: null,
      // This cache is deliberately separate from the persistent full stop boards.
      cache: new Map(),
      online: isConnected(),
      unsubscribeConnectivity: undefined,
      updatedAt: 0
    }
  },
  computed: {
    requestStops() {
      return homeBoardStops(this.stops)
    },
    scopeKey() {
      return JSON.stringify(this.requestStops.map(stop => stop.PrimaryIdentifier).sort())
    },
    queryState() {
      return { scope: this.scopeKey, refresh: this.refreshKey, active: this.active }
    },
    stale() {
      return !this.online || (this.updatedAt > 0 && this.now - this.updatedAt >= LIVE_LABEL_MAX_AGE_MS)
    },
    rows() {
      const now = Math.max(this.now, this.updatedAt)
      return mergeHomeDepartures(this.boards, now).map(row => {
        const clock = Pretty.time(row.departure.Time, row.stop.Timezone || 'UTC')
        return {
          ...row,
          journeyRoute: homeDepartureJourneyRoute(row),
          clock,
          countdown: boardCountdown(row.time, now),
          status: this.stale ? { label: 'Last checked', timeClass: '' } : boardDepartureStatus(row.departure, liveInfo(row.departure.Journey?.RealtimeJourney, now).live)
        }
      })
    },
    failedBoards() {
      return this.boards.filter(board => !board.ok)
    },
    failures() {
      return this.failedBoards.length
    },
    skippedBoardMessage() {
      const timedOut = this.failedBoards.every(board => board.reason === 'timeout')
      return timedOut
        ? `Timed out checking ${this.failures} of ${this.requestStops.length} stops.`
        : `Couldn't load departures for ${this.failures} of ${this.requestStops.length} stops.`
    }
  },
  watch: {
    queryState(next, previous) {
      const refreshSameStops = Boolean(previous?.active && next.active &&
        previous.scope === next.scope && previous.refresh !== next.refresh)
      this.load(refreshSameStops)
    }
  },
  mounted() {
    this.unsubscribeConnectivity = subscribeToConnectivity(online => {
      const wasOnline = this.online
      this.online = online
      if (!online) this.cancel()
      else if (!wasOnline) this.load()
    })
    document.addEventListener('visibilitychange', this.onVisibility)
    this.load()
  },
  beforeUnmount() {
    this.cancel()
    this.unsubscribeConnectivity?.()
    document.removeEventListener('visibilitychange', this.onVisibility)
  },
  methods: {
    onVisibility() {
      if (document.hidden) this.cancel()
      else this.load()
    },
    cancel() {
      this.requestVersion++
      this.requestController?.abort()
      this.requestController = null
      this.loading = false
    },
    async load(force = false) {
      if (force && (this.loading || Date.now() - this.updatedAt < MANUAL_REFRESH_MIN_MS)) return
      this.cancel()
      const key = this.scopeKey
      const stopById = new Map(this.requestStops.map(stop => [stop.PrimaryIdentifier, stop]))
      // Apply current stop labels even when the same IDs came from a different tab.
      const withCurrentStops = boards => boards.map(board => ({
        ...board, stop: stopById.get(board.stop.PrimaryIdentifier) || board.stop
      }))
      const cached = this.cache.get(key)
      const cacheFresh = cached && Date.now() - cached.loadedAt < PREVIEW_CACHE_MS
      this.boards = cacheFresh ? withCurrentStops(cached.boards) : []
      this.updatedAt = cacheFresh ? cached.loadedAt : 0
      if (!this.active || !this.requestStops.length || !this.online || document.hidden || (!force && cacheFresh)) return

      const version = this.requestVersion
      const controller = new AbortController()
      this.requestController = controller
      this.loading = true
      try {
        const boards = await loadHomeBoards(this.requestStops, {
          signal: controller.signal,
          request: async (id, { datetime, signal, timeout }) => {
            const { data } = await axios.get(`${API.URL}/core/stops/${encodeURIComponent(id)}/departures`, {
              params: { view: 'compact', count: HOME_BOARD_ROW_LIMIT, datetime },
              signal,
              timeout
            })
            return data
          },
          onProgress: boards => {
            if (this.requestVersion === version) {
              this.boards = withCurrentStops(boards)
              this.updatedAt = Date.now()
            }
          }
        })
        if (this.requestVersion !== version) return
        this.updatedAt = Date.now()
        this.boards = withCurrentStops(boards)
        this.cache.delete(key)
        this.cache.set(key, { boards, loadedAt: this.updatedAt })
        if (this.cache.size > CACHE_KEYS_LIMIT) this.cache.delete(this.cache.keys().next().value)
      } finally {
        if (this.requestVersion === version) {
          this.loading = false
          this.requestController = null
        }
      }
    }
  }
}
</script>
