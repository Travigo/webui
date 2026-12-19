<template>
  <div class="relative flex shrink-0 items-center gap-2" @click.stop>
    <IconButton
      :icon="rules.length ? 'notifications_active' : 'notifications'"
      :class="{ 'text-brand-blue! dark:text-brand-blue-light!': rules.length }"
      :label="rules.length ? 'Manage notifications' : 'Notify me'"
      :title="rules.length ? 'Manage notifications' : 'Notify me'"
      :shape="shape"
      :disabled="auth.isLoading.value || !entityIdentifier"
      @click="showNotifications"
    />
    <IconButton
      icon="more_horiz"
      :aria-label="saved ? `${entityType} actions, saved` : `${entityType} actions`"
      :aria-expanded="menuOpen"
      :label="saved ? `${entityType} actions, saved` : `${entityType} actions`"
      :shape="shape"
      :icon-size="24"
      class="relative"
      @click="toggleMenu"
    >
      <span
        v-if="saved"
        class="absolute -right-0.5 -top-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-brand-blue text-white shadow-sm dark:border-slate-900"
        aria-hidden="true"
      >
        <span class="material-symbols-outlined" style="font-size: 12px; line-height: 1">bookmark_added</span>
      </span>
    </IconButton>

    <Transition name="entity-action-menu">
      <div
        v-if="menuOpen"
        class="absolute right-0 top-12 z-[800] w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-300/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40"
      >
        <div class="p-2">
          <button
            type="button"
            class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-slate-700 transition hover:bg-brand-blue/10 hover:text-brand-blue dark:text-slate-200 dark:hover:bg-brand-blue/100/10 dark:hover:text-brand-blue-light"
            @click="share"
          >
            <span aria-hidden="true" class="material-symbols-outlined" style="font-size: 20px; line-height: 1">ios_share</span>
            Share
          </button>

          <button
            type="button"
            class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent dark:disabled:text-slate-600"
            :class="saved ? 'text-brand-blue dark:text-brand-blue-light disabled:text-brand-blue dark:disabled:text-brand-blue-light' : saveDisabled
              ? 'text-slate-400 dark:text-slate-600'
              : 'text-slate-700 hover:bg-brand-blue/10 hover:text-brand-blue dark:text-slate-200 dark:hover:bg-brand-blue/100/10 dark:hover:text-brand-blue-light'"
            v-if="supportsSave"
            :disabled="saveDisabled"
            :title="saveLabel"
            @click="save"
          >
            <span aria-hidden="true" class="material-symbols-outlined" style="font-size: 20px; line-height: 1">{{ saved ? 'bookmark_remove' : 'bookmark' }}</span>
            {{ saveLabel }}
          </button>

        </div>
      </div>
    </Transition>
    <NotificationRuleModal :key="scope || 'guest'" ref="modal" manage :subject="subject" :rules="rules" :stops="stops"
      :loading="loading" :failed="failed" @retry="loadRules" @saved="upsertRule"
      @removed="id => rules = rules.filter(rule => rule.id !== id)" />
  </div>
</template>

<script setup>
import { computed, ref, watch, onBeforeUnmount, onMounted } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useRoute } from 'vue-router'
import axios from 'axios'
import API from '@/API'
import { getApiAccessToken } from '@/auth'
import IconButton from '@/components/IconButton.vue'
import NotificationRuleModal from '@/components/NotificationRuleModal.vue'
import subscriptions from '@/notificationSubscriptions'
import { auth0CacheScope, CACHE_MAX_AGE, cacheKeys, getCachedResource, putCachedResource } from '@/offline/resourceCache'

const props = defineProps({
  entityType: String, entityName: String, entityIdentifier: String, serviceDate: String, stops: Array,
  shape: { type: String, default: 'circle' }
})
const auth = useAuth0()
const route = useRoute()
const scope = computed(() => auth.isAuthenticated.value && auth0CacheScope(auth))
const subject = computed(() => ({
  entityType: props.entityType, entityIdentifier: props.entityIdentifier, entityName: props.entityName, runDate: props.serviceDate
}))
const menuOpen = ref(false)
const modal = ref(null)
const rules = ref([])
const loading = ref(false)
const failed = ref(false)
const saved = ref('')
const checking = ref(false)
const saving = ref(false)
const supportsSave = computed(() => ['Journey', 'Stop'].includes(props.entityType))
const saveDisabled = computed(() => checking.value || saving.value || auth.isLoading.value)
const saveLabel = computed(() => {
  if (checking.value) return 'Checking saved status…'
  if (saving.value) return saved.value ? 'Removing…' : 'Saving…'
  return saved.value ? 'Remove from saved' : 'Save ' + props.entityType.toLowerCase()
})

let generation = 0
watch([scope, () => props.entityType, () => props.entityIdentifier, () => props.serviceDate], () => {
  generation++
  rules.value = []
  saved.value = ''
  checking.value = saving.value = loading.value = failed.value = false
  closeMenu()
  if (!scope.value || !props.entityIdentifier) return
  loadRules()
  if (supportsSave.value) lookupSaved()
}, { immediate: true })

function toast(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('travigo-toast', { detail: { message, type } }))
}
function toggleMenu() { menuOpen.value = !menuOpen.value }
function closeMenu() { menuOpen.value = false }
function escape(event) { if (event.key === 'Escape') closeMenu() }

onMounted(() => {
  document.addEventListener('click', closeMenu)
  document.addEventListener('keydown', escape)
})
onBeforeUnmount(() => {
  generation++
  document.removeEventListener('click', closeMenu)
  document.removeEventListener('keydown', escape)
})

async function share() {
  closeMenu()
  const url = window.location.href
  const title = props.entityName + ' on Travigo'
  try {
    if (navigator.share) return await navigator.share({ title, text: title, url })
    await navigator.clipboard.writeText(url)
    toast('Link copied to clipboard.')
  } catch (error) {
    if (error.name !== 'AbortError') toast('Could not share this link.', 'warning')
  }
}

function signIn() {
  closeMenu()
  auth.loginWithRedirect({ appState: { targetUrl: route.fullPath } })
}

async function loadRules() {
  const current = generation
  loading.value = true
  failed.value = false
  try {
    const list = await subscriptions.list(auth, { resolveSubjects: false })
    if (current !== generation) return
    rules.value = list.filter(rule => rule.entityType === props.entityType && rule.entityIdentifier === props.entityIdentifier &&
      (!rule.serviceDate || !props.serviceDate || rule.serviceDate === props.serviceDate))
  } catch {
    if (current === generation) failed.value = true
  } finally {
    if (current === generation) loading.value = false
  }
}

function showNotifications() {
  closeMenu()
  if (!scope.value) return signIn()
  modal.value.show()
}

function upsertRule(savedRule) {
  rules.value = [...rules.value.filter(rule => rule.id !== savedRule.id), savedRule]
}

const cacheList = computed(() => props.entityType === 'Stop' ? 'savedStops' : 'savedJourneys')
async function lookupSaved() {
  const current = generation
  checking.value = true
  try {
    const token = await getApiAccessToken(auth)
    const { data } = await axios.get(API.URL + '/core/saved', {
      headers: { Authorization: 'Bearer ' + token }, timeout: 8000
    })
    if (current !== generation) return
    const type = props.entityType.toLowerCase()
    saved.value = data?.find(item => [type, type + 's'].includes(item.Type.toLowerCase()) &&
      item.ObjectIdentifier === props.entityIdentifier)?.PrimaryIdentifier || ''
  } catch {
    const cached = await getCachedResource(cacheKeys.savedItems, { scope: scope.value, maxAgeMs: CACHE_MAX_AGE.savedItems })
    if (current !== generation) return
    saved.value = cached?.data?.[cacheList.value]?.find(item =>
      item.SavedObjectIdentifier === props.entityIdentifier || item.PrimaryIdentifier === props.entityIdentifier)?.SavedObjectPrimaryIdentifier || ''
  } finally {
    if (current === generation) checking.value = false
  }
}

async function save() {
  if (saveDisabled.value) return
  if (!scope.value) return signIn()
  const current = generation
  const id = saved.value
  const list = cacheList.value
  const account = scope.value
  saving.value = true
  try {
    const token = await getApiAccessToken(auth)
    if (current !== generation) return
    const config = { headers: { Authorization: 'Bearer ' + token } }
    const url = API.URL + '/core/saved'
    const { data } = id
      ? await axios.delete(url + '/' + encodeURIComponent(id), config)
      : await axios.post(url, { Type: props.entityType, ObjectIdentifier: props.entityIdentifier }, { ...config, params: { view: 'web' } })
    if (current === generation) {
      saved.value = id ? '' : data.PrimaryIdentifier
      closeMenu()
      toast(props.entityName + (id ? ' removed from saved.' : ' saved.'))
    }
    const cached = await getCachedResource(cacheKeys.savedItems, { scope: account, maxAgeMs: CACHE_MAX_AGE.savedItems })
    if (cached && (id || data.Object)) {
      const items = (cached.data[list] || []).filter(item => item.SavedObjectPrimaryIdentifier !== (id || data.PrimaryIdentifier))
      if (!id) items.push({ ...data.Object, SavedObjectPrimaryIdentifier: data.PrimaryIdentifier, SavedObjectIdentifier: data.ObjectIdentifier })
      await putCachedResource(cacheKeys.savedItems, { ...cached.data, [list]: items }, { scope: account })
    }
  } catch (error) {
    if (current !== generation) return
    if (id && error.response?.status === 404) await lookupSaved()
    toast(error.response?.data?.error || 'Could not update saved items. Try again.', 'error')
  } finally {
    if (current === generation) saving.value = false
  }
}
</script>
<style scoped>
.entity-action-menu-enter-active,
.entity-action-menu-leave-active {
  transition: opacity var(--motion-reveal) ease, transform var(--motion-reveal) var(--motion-ease-out);
}

.entity-action-menu-enter-from,
.entity-action-menu-leave-to {
  opacity: 0;
  transform: translateY(-0.25rem) scale(0.98);
}
</style>
