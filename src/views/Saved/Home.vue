<template>
  <div class="ui-page ui-page-stack">
    <PageHeader title="Saved items" subtitle="Your saved stops and journeys." icon="bookmark" />

    <LoadingState v-if="auth0.isLoading" title="Loading saved items" compact bare :rows="3" :show-tabs="false" />
    <SignInPrompt v-else-if="!auth0.isAuthenticated" title="Sign in to see your saved items"
      message="Use the three-dot menu on a stop or journey to save it here." />

    <Notice v-if="auth0.isAuthenticated && savedItemsFromCache" type="warning" icon="offline_pin">
      Showing items saved on this device · {{ savedItemsCacheLabel }}
    </Notice>

    <section v-if="!auth0.isLoading && auth0.isAuthenticated" class="ui-panel">
      <div class="m-1 flex items-stretch gap-2">
        <TabBar
          class="min-w-0 flex-1"
          :tabs="savedItemTabs"
          v-model="savedItemsTab"
          storage-key="travigo_saved_items_tab"
        />
        <button
          v-if="hasSavedItems"
          type="button"
          class="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-(--ui-tab-bar-radius) border border-brand-blue/20 bg-brand-blue/10 px-3 text-xs font-bold text-brand-blue-dark transition-colors duration-(--motion-feedback) hover:bg-brand-blue/20 sm:text-sm dark:text-brand-blue-light"
          :aria-label="editing ? 'Done editing saved items' : 'Edit saved items'"
          @click="toggleEditing"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ editing ? 'done' : 'edit' }}</span>
          {{ editing ? 'Done' : 'Edit' }}<span v-if="!editing" class="hidden sm:inline">items</span>
        </button>
      </div>

      <LoadingState v-if="loadingSavedObjects" title="Loading saved items" compact bare :rows="3" :show-tabs="false" />
      <Notice v-else-if="savedObjectsError" type="error" role="alert" class="m-3">
        {{ savedObjectsError }} <button type="button" class="font-bold underline" @click="getSavedObjects">Try again</button>
      </Notice>

      <Transition v-else name="ui-fade" @leave="(_, remove) => remove()">
        <div :key="savedItemsTab">
          <EmptyState v-if="!visibleItems.length" :icon="showingStops ? 'location_on' : 'route'"
            :title="showingStops ? 'No saved stops yet' : 'No saved journeys yet'"
            :message="showingStops ? 'Open a stop’s menu and choose Save stop.' : 'Open a journey’s menu and choose Save journey.'">
            <router-link class="ui-button-secondary" :to="{ name: showingStops ? 'home' : 'journeyplanner/home' }">
              {{ showingStops ? 'Find a stop' : 'Plan a journey' }}
            </router-link>
          </EmptyState>

          <h2 v-else class="sr-only">{{ showingStops ? 'Saved stops' : 'Saved journeys' }}</h2>
          <article
            v-for="item in visibleItems"
            :key="item.SavedObjectPrimaryIdentifier || item.PrimaryIdentifier"
            class="relative border-b border-(--ui-divider) last:border-b-0"
            :class="{ 'pr-14 sm:pr-16': editing }"
          >
            <StopInfo v-if="showingStops" :stop="item" :bordered="false" compact compact-services
              status-label="" meta-icon="" distance-label-fallback="" />
            <SavedJourneyCard v-else :journey="item" :saved-object-identifier="item.SavedObjectIdentifier" />
            <button
              v-if="editing"
              type="button"
              class="ui-results-reveal ui-time-cancelled absolute top-1/2 right-3 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-xl bg-red-50 transition-colors hover:bg-red-100 sm:right-5 dark:bg-red-500/10 dark:hover:bg-red-500/20"
              :aria-label="`Remove ${savedItemNameFrom(item)}`"
              @click="removeSavedItem(item, showingStops ? 'stop' : 'journey')"
            >
              <span class="material-symbols-outlined text-[21px]" aria-hidden="true">delete</span>
            </button>
          </article>
        </div>
      </Transition>
    </section>

    <Modal
      v-model:open="confirmRemoveModalOpen"
      title="Remove from saved?"
      :subtitle="savedItemName"
      icon="delete"
      size="sm"
      close-label="Cancel removal"
      :close-disabled="removingItem"
      body-class="space-y-4 p-4 sm:p-5"
      @close="closeRemoveConfirm"
    >
      <Notice v-if="removalError" type="error" role="alert">{{ removalError }}</Notice>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          class="ui-button-secondary"
          :disabled="removingItem"
          @click="closeRemoveConfirm"
        >
          Cancel
        </button>
        <button
          type="button"
          class="ui-button-danger"
          :disabled="removingItem"
          @click="confirmRemoval"
        >
          <span class="material-symbols-outlined text-[20px]" aria-hidden="true" :class="{ 'animate-spin': removingItem }">
            {{ removingItem ? 'progress_activity' : 'delete' }}
          </span>
          {{ removingItem ? 'Removing…' : pendingRemovalType === 'journey' ? 'Remove journey' : 'Remove stop' }}
        </button>
      </div>
    </Modal>
  </div>
</template>

<script>
import { useAuth0 } from '@auth0/auth0-vue'
import axios from 'axios'
import API from '@/API'
import { getApiAccessToken } from '@/auth'
import LoadingState from '@/components/LoadingState.vue'
import Modal from '@/components/Modal.vue'
import EmptyState from '@/components/EmptyState.vue'
import Notice from '@/components/Notice.vue'
import SignInPrompt from '@/components/SignInPrompt.vue'
import PageHeader from '@/components/PageHeader.vue'
import SavedJourneyCard from '@/components/SavedJourneyCard.vue'
import StopInfo from '@/components/Stops/StopInfo.vue'
import TabBar from '@/components/TabBar.vue'
import { reportRequestFailure, reportRequestSuccess } from '@/offline/connectivity'
import {
  auth0CacheScope,
  cacheAgeLabel,
  CACHE_MAX_AGE,
  cacheKeys,
  getCachedResource,
  putCachedResource
} from '@/offline/resourceCache'

export default {
  name: 'SavedStops',
  components: {
    EmptyState,
    Notice,
    SignInPrompt,
    LoadingState,
    Modal,
    PageHeader,
    SavedJourneyCard,
    StopInfo,
    TabBar
  },
  data() {
    return {
      auth0: useAuth0(),
      confirmRemoveModalOpen: false,
      itemPendingRemoval: undefined,
      pendingRemovalType: '',
      removingItem: false,
      removalError: '',
      editing: false,
      savedItemsTab: 'stops',
      loadingSavedObjects: false,
      savedObjectsError: '',
      savedStops: [],
      savedJourneys: [],
      savedItemsFromCache: false,
      savedItemsUpdatedAt: null
    }
  },
  computed: {
    showingStops() {
      return this.savedItemsTab === 'stops'
    },
    visibleItems() {
      return this.showingStops ? this.savedStops : this.savedJourneys
    },
    hasSavedItems() {
      return this.savedStops.length > 0 || this.savedJourneys.length > 0
    },
    savedItemTabs() {
      return [
        { id: 'stops', name: 'Stops', icon: 'location_on' },
        { id: 'journeys', name: 'Journeys', icon: 'route' }
      ]
    },
    savedItemName() {
      return this.savedItemNameFrom(this.itemPendingRemoval || {})
    },
    savedItemsCacheLabel() {
      if (!this.savedItemsUpdatedAt) {
        return 'saved previously'
      }

      return `saved ${cacheAgeLabel(this.savedItemsUpdatedAt)}`
    }
  },
  methods: {
    toggleEditing() {
      this.editing = !this.editing
    },
    removeSavedItem(item, type) {
      this.itemPendingRemoval = item
      this.pendingRemovalType = type
      this.removalError = ''
      this.confirmRemoveModalOpen = true
    },
    closeRemoveConfirm() {
      if (this.removingItem) {
        return
      }

      this.confirmRemoveModalOpen = false
      this.itemPendingRemoval = undefined
      this.pendingRemovalType = ''
      this.removalError = ''
    },
    showToast(message, type = 'info') {
      window.dispatchEvent(new CustomEvent('travigo-toast', {
        detail: {
          message,
          type
        }
      }))
    },
    async confirmRemoval() {
      if (!this.itemPendingRemoval?.SavedObjectPrimaryIdentifier) {
        this.removalError = 'This saved item could not be removed.'
        return
      }

      this.removingItem = true
      this.removalError = ''

      try {
        const auth0token = await getApiAccessToken(this.auth0)
        await this.deleteSavedItem(this.itemPendingRemoval, this.pendingRemovalType, auth0token)
        reportRequestSuccess()
        const removedItem = this.itemPendingRemoval

        if (this.pendingRemovalType === 'journey') {
          this.savedJourneys = this.savedJourneys.filter(journey => journey.SavedObjectPrimaryIdentifier !== removedItem.SavedObjectPrimaryIdentifier)
        } else {
          this.savedStops = this.savedStops.filter(stop => stop.SavedObjectPrimaryIdentifier !== removedItem.SavedObjectPrimaryIdentifier)
        }
        this.confirmRemoveModalOpen = false
        this.itemPendingRemoval = undefined
        this.pendingRemovalType = ''
        this.removalError = ''
        this.showToast(`${this.savedItemNameFrom(removedItem)} removed.`, 'success')

        if (this.savedStops.length === 0 && this.savedJourneys.length === 0) {
          this.editing = false
        }
        this.savedItemsFromCache = false
        await this.cacheSavedItems()
      } catch (error) {
        console.log(error)
        reportRequestFailure(error)
        this.removalError = 'Saved item could not be removed.'
      } finally {
        this.removingItem = false
      }
    },
    async deleteSavedItem(item, type, auth0token) {
      const config = {
        headers: {
          Authorization: `Bearer ${auth0token}`
        },
        params: { view: 'web' }
      }

      try {
        return await axios.delete(`${API.URL}/core/saved/${item.SavedObjectPrimaryIdentifier}`, config)
      } catch (error) {
        if (![404, 405].includes(error.response?.status)) {
          throw error
        }

        return axios.delete(`${API.URL}/core/saved`, {
          ...config,
          data: {
            Type: type === 'journey' ? 'Journey' : 'Stop',
            ObjectIdentifier: item.SavedObjectIdentifier || item.PrimaryIdentifier
          }
        })
      }
    },
    async getSavedObjects() {
      this.savedObjectsError = ''

      if (!this.auth0.isAuthenticated) {
        this.savedStops = []
        this.savedJourneys = []
        return
      }

      const scope = auth0CacheScope(this.auth0)
      const cached = scope
        ? await getCachedResource(cacheKeys.savedItems, { maxAgeMs: CACHE_MAX_AGE.savedItems, scope })
        : null

      if (cached) {
        this.applySavedItems(cached.data, cached.savedAt, true)
      }

      this.loadingSavedObjects = !cached

      try {
        const auth0token = await getApiAccessToken(this.auth0)
        const response = await this.getSavedObjectsResponse(auth0token)
        reportRequestSuccess()
        const savedObjects = this.normaliseSavedObjects(response.data)
        const [savedStops, savedJourneys] = await Promise.all([
          this.hydrateSavedStops(savedObjects),
          this.hydrateSavedJourneys(savedObjects)
        ])
        this.savedStops = savedStops
        this.savedJourneys = savedJourneys
        this.savedItemsFromCache = false
        await this.cacheSavedItems()
      } catch (error) {
        console.log(error)
        reportRequestFailure(error)
        if (!cached) {
          this.savedStops = []
          this.savedJourneys = []
          this.savedObjectsError = 'Saved items could not be loaded.'
        }
      } finally {
        this.loadingSavedObjects = false
      }
    },
    async getSavedObjectsResponse(auth0token) {
      const config = {
        headers: {
          Authorization: `Bearer ${auth0token}`
        },
        params: { view: 'web' }
      }

      return await axios.get(`${API.URL}/core/saved`, config)
    },
    normaliseSavedObjects(responseData) {
      const resultSet = [
        responseData,
        responseData?.SavedObjects,
        responseData?.savedObjects,
        responseData?.data,
        responseData?.Data
      ].find(result => Array.isArray(result))

      return resultSet || []
    },
    applySavedItems(snapshot, savedAt, fromCache) {
      this.savedStops = snapshot?.savedStops || []
      this.savedJourneys = snapshot?.savedJourneys || []
      this.savedItemsUpdatedAt = new Date(savedAt)
      this.savedItemsFromCache = fromCache
    },
    async cacheSavedItems() {
      const scope = auth0CacheScope(this.auth0)
      if (!scope) {
        return
      }

      const record = await putCachedResource(cacheKeys.savedItems, {
        savedStops: this.savedStops,
        savedJourneys: this.savedJourneys
      }, { scope })
      this.savedItemsUpdatedAt = new Date(record.savedAt)
    },
    hydrateSavedStops(savedObjects) {
      const savedStops = savedObjects.filter(savedObject => this.isStopSavedObject(savedObject))
      const hydratedStops = savedStops.map(savedObject => {
        if (!savedObject.Object) {
          return undefined
        }

        return {
          ...savedObject.Object,
          SavedObjectPrimaryIdentifier: savedObject.PrimaryIdentifier,
          SavedObjectIdentifier: savedObject.ObjectIdentifier
        }
      })

      return hydratedStops.filter(Boolean)
    },
    hydrateSavedJourneys(savedObjects) {
      const savedJourneys = savedObjects.filter(savedObject => this.isJourneySavedObject(savedObject))
      const hydratedJourneys = savedJourneys.map(savedObject => {
        if (!savedObject.Object) {
          return undefined
        }

        return {
          ...savedObject.Object,
          SavedObjectPrimaryIdentifier: savedObject.PrimaryIdentifier,
          SavedObjectIdentifier: savedObject.ObjectIdentifier
        }
      })

      return hydratedJourneys.filter(Boolean)
    },
    isStopSavedObject(savedObject) {
      return ['stop', 'stops'].includes(String(savedObject.Type || '').toLowerCase())
    },
    isJourneySavedObject(savedObject) {
      return ['journey', 'journeys'].includes(String(savedObject.Type || '').toLowerCase())
    },
    savedItemNameFrom(item) {
      if (item.PrimaryName) return item.PrimaryName
      const origin = item.OriginDisplay || item.Path?.[0]?.OriginStop?.PrimaryName
      const destination = item.DestinationDisplay || item.Path?.at(-1)?.DestinationStop?.PrimaryName
      return [origin, destination].filter(Boolean).join(' → ') || 'Saved item'
    }
  },
  watch: {
    'auth0.isAuthenticated': {
      immediate: true,
      handler: 'getSavedObjects'
    }
  }
}
</script>
