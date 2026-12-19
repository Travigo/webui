<template>
  <div class="ui-page ui-page-stack">
    <PageHeader
      eyebrow="Account"
      title="Notifications"
      subtitle="Choose the live changes and service updates that matter to you."
      icon="notifications_active"
      variant="panel"
    >
      <div v-if="authenticated && !loadingRules && !rulesError" class="space-y-2">
        <p class="ui-meta">{{ rules.length }}{{ limit == null ? '' : ' / ' + limit }} rules used</p>
        <NotificationDelivery ref="delivery" />
      </div>
    </PageHeader>

    <section
      v-if="!isLoading && !authenticated"
      class="ui-panel border-dashed px-5 py-10 text-center"
    >
      <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light">
        <span class="material-symbols-outlined text-[25px]">lock</span>
      </span>
      <h2 class="ui-section-title mt-3">Sign in to view notifications</h2>
      <p class="mx-auto mt-1 max-w-md text-sm font-medium text-slate-500 dark:text-slate-400">
        Your notification rules are private to your Travigo account.
      </p>
    </section>

    <section
      v-else-if="loadingRules"
      class="grid gap-3 sm:grid-cols-2"
    >
      <div
        v-for="index in 2"
        :key="index"
        class="ui-panel h-56 animate-pulse p-5"
      >
        <div class="h-11 w-11 rounded-xl bg-slate-100 dark:bg-slate-800"></div>
        <div class="mt-5 h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800"></div>
        <div class="mt-2 h-3 w-1/3 rounded bg-slate-100 dark:bg-slate-800"></div>
        <div class="mt-6 h-16 rounded-xl bg-slate-50 dark:bg-slate-950"></div>
      </div>
    </section>

    <section
      v-else-if="rulesError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100 sm:rounded-xl sm:px-5"
    >
      {{ rulesError }} <button class="underline" @click="loadRules">Try again</button>
    </section>

    <section
      v-if="authenticated && !loadingRules && !rulesError"
      class="space-y-3"
    >
      <h2 class="ui-section-title px-1">Your rules</h2>

      <div
        v-if="rules.length === 0"
        class="ui-panel border-dashed px-5 py-10 text-center"
      >
        <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
          <span class="material-symbols-outlined text-[25px]">notifications_off</span>
        </span>
        <h3 class="ui-section-title mt-3">No rules yet</h3>
        <p class="mx-auto mt-1 max-w-md text-sm font-medium text-slate-500 dark:text-slate-400">
          Open a stop, service or journey and tap the bell to choose your notifications.
        </p>
      </div>

      <article v-for="group in groups" :key="group.key" class="ui-panel px-4 py-2">
        <header class="flex flex-wrap items-center gap-2 border-b border-slate-200 py-2 dark:border-slate-800">
          <div class="min-w-0 flex-1 basis-44 [overflow-wrap:anywhere]">
            <p class="ui-meta">{{ group.subject.entityType }} · {{ group.rules.length }} {{ group.rules.length === 1 ? 'rule' : 'rules' }}</p>
            <h3 class="font-bold">
              <router-link v-if="group.route" :to="group.route" class="hover:underline">{{ group.subject.entityName }}</router-link>
              <span v-else>{{ group.subject.entityName }}</span>
            </h3>
            <p v-if="group.subject.entityDescription" class="ui-meta">{{ group.subject.entityDescription }}</p>
          </div>
          <button v-if="group.route" class="ui-button-secondary" @click="edit(group)">Add notification</button>
        </header>
        <NotificationRuleRows :rules="group.rules" @edit="edit(group, $event)" @removed="remove" />
      </article>
    </section>
    <NotificationRuleModal ref="modal" :subject="subject" @registered="delivery?.refresh()" :rules="rules" @saved="upsert" />
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import NotificationRuleModal from '@/components/NotificationRuleModal.vue'
import NotificationRuleRows from '@/components/NotificationRuleRows.vue'
import NotificationDelivery from '@/components/NotificationDelivery.vue'
import PageHeader from '@/components/PageHeader.vue'
import subscriptions from '@/notificationSubscriptions'
import { auth0CacheScope } from '@/offline/resourceCache'

const auth = useAuth0()
const { isAuthenticated: authenticated, isLoading } = auth
const modal = ref(null)
const delivery = ref(null)
const subject = ref({})
const rules = ref([])
const limit = ref(null)
const loadingRules = ref(false)
const rulesError = ref('')
const routes = { Journey: 'journeys/view', Stop: 'stops/view', Service: 'services/view' }
const groups = computed(() => {
  const result = new Map()
  for (const rule of rules.value) {
    const key = JSON.stringify([rule.entityType, rule.entityIdentifier || rule.id, rule.serviceDate])
    if (!result.has(key)) {
      const route = rule.entityResolved && rule.entityIdentifier
        ? { name: routes[rule.entityType], params: { id: rule.entityIdentifier }, query: rule.serviceDate ? { date: rule.serviceDate } : {} } : null
      result.set(key, { key, route, subject: rule, rules: [] })
    }
    result.get(key).rules.push(rule)
  }
  return [...result.values()]
})

watch(() => authenticated.value && auth0CacheScope(auth), loadRules, { immediate: true })

async function loadRules() {
  const scope = auth0CacheScope(auth)
  subject.value = {}
  rules.value = []
  limit.value = null
  rulesError.value = ''
  loadingRules.value = authenticated.value
  if (!authenticated.value) return
  try {
    const [list, quota] = await Promise.all([subscriptions.list(auth), subscriptions.quota(auth).catch(() => null)])
    if (scope !== auth0CacheScope(auth)) return
    rules.value = list
    limit.value = quota?.limit
  } catch {
    if (scope === auth0CacheScope(auth)) rulesError.value = 'Notifications could not be loaded.'
  } finally {
    if (scope === auth0CacheScope(auth)) loadingRules.value = false
  }
}

async function edit(group, rule = null) {
  const { entityName, entityIdentifier, entityType } = group.subject
  subject.value = { entityName, entityIdentifier, entityType, runDate: group.subject.serviceDate }
  await nextTick()
  modal.value.show(rule)
}
function remove(id) {
  rules.value = rules.value.filter(rule => rule.id !== id)
}
function upsert(saved) {
  const index = rules.value.findIndex(rule => rule.id === saved.id)
  if (index < 0) rules.value.push(saved)
  else rules.value[index] = saved
}
</script>
