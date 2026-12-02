<template>
  <div class="ui-page ui-page-stack">
    <PageHeader
      eyebrow="Developer API"
      title="Developer dashboard"
      subtitle="Manage your applications, keys, and API usage."
      icon="integration_instructions"
      variant="panel"
    >
      <template #actions>
        <router-link
          to="/developers/docs"
          class="ui-button-secondary"
        >
          <span class="material-symbols-outlined text-[19px]">description</span>
          API reference
        </router-link>
      </template>
    </PageHeader>

    <div v-if="authLoading" class="ui-panel flex items-center gap-3 p-5 text-sm font-semibold text-slate-600 dark:text-slate-300" role="status">
      <span class="material-symbols-outlined animate-spin">progress_activity</span>
      Checking your sign-in
    </div>

    <section v-else-if="!authenticated" class="ui-panel p-5 sm:p-7">
      <span class="ui-icon"><span class="material-symbols-outlined">lock</span></span>
      <h2 class="mt-4 ui-section-title">Sign in to manage your developer account</h2>
      <p class="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
        Your Travigo sign-in protects app settings and usage. API keys are created separately and can be revoked here at any time.
      </p>
      <button type="button" class="ui-button-primary mt-4" @click="signIn">
        <span class="material-symbols-outlined text-[20px]">login</span>
        Sign in
      </button>
    </section>

    <div v-else-if="loading && !account" class="ui-panel flex items-center gap-3 p-5 text-sm font-semibold text-slate-600 dark:text-slate-300" role="status">
      <span class="material-symbols-outlined animate-spin">progress_activity</span>
      Loading your developer account
    </div>

    <section v-else-if="!account && pageError" class="ui-panel p-5 sm:p-7">
      <div class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">
        {{ pageError }}
      </div>
      <button type="button" class="ui-button-secondary mt-4" @click="loadPortal">Try again</button>
    </section>

    <section v-else-if="!account" class="ui-panel p-5 sm:p-7">
      <p class="ui-eyebrow">Get started</p>
      <h2 class="mt-1 ui-section-title">Create your developer account</h2>
      <p class="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
        Enrol with your Travigo account to create apps, issue API keys, and see their usage. Your first account starts on the Free plan.
      </p>
      <button type="button" class="ui-button-primary mt-4" :disabled="busy" @click="enrol">
        <span class="material-symbols-outlined text-[20px]" :class="{ 'animate-spin': busy }">{{ busy ? 'progress_activity' : 'person_add' }}</span>
        {{ busy ? 'Creating account...' : 'Create developer account' }}
      </button>
    </section>

    <template v-else>
      <div v-if="pageError" class="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100 sm:flex-row sm:items-center sm:justify-between" role="alert">
        {{ pageError }}
        <button type="button" class="shrink-0 font-bold underline" @click="loadPortal">Retry</button>
      </div>
      <div v-if="notice" class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100" role="status">
        {{ notice }}
      </div>

      <section class="ui-panel grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="ui-section-title">{{ account.tier }} plan</h2>
            <span class="ui-status bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">Evaluation API</span>
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {{ account.policy?.total_units_per_minute || 0 }} total quota units per minute, shared across your apps and keys.
          </p>
          <p class="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Usage is operational reporting and may arrive a little later. It is not a billing record.
          </p>
        </div>
        <router-link to="/developers/docs" class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
          <span class="material-symbols-outlined text-[19px]">description</span>
          API reference & quickstart
        </router-link>
      </section>

      <nav class="ui-tab-bar flex" aria-label="Developer dashboard sections">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="min-h-11 flex-1 rounded-xl px-3 text-sm font-bold transition"
          :class="activeTab === tab.id ? 'ui-tab-bar__selected text-slate-950 dark:text-slate-100' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'"
          :aria-current="activeTab === tab.id ? 'page' : undefined"
          @click="selectTab(tab.id)"
        >
          <span class="inline-flex items-center gap-2">
            <span class="material-symbols-outlined text-[19px]">{{ tab.icon }}</span>
            {{ tab.label }}
          </span>
        </button>
      </nav>

      <template v-if="activeTab === 'apps'">
        <section class="ui-panel p-4 sm:p-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="ui-section-title">Your apps</h2>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">Use a separate app for each integration or environment.</p>
            </div>
            <button type="button" class="ui-button-primary" :disabled="activeAppCount >= (account.policy?.app_cap || 3)" @click="showCreateApp = !showCreateApp">
              <span class="material-symbols-outlined text-[20px]">add</span>
              New app
            </button>
          </div>

          <form v-if="showCreateApp" class="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700" @submit.prevent="createApp">
            <label for="developer-app-name" class="block text-sm font-bold">App name</label>
            <input id="developer-app-name" v-model.trim="newAppName" maxlength="80" required class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm dark:border-slate-700 dark:bg-slate-900" placeholder="e.g. Journey planner integration">
            <fieldset class="mt-4">
              <legend class="text-sm font-bold">Allowed API access</legend>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Choose only the access this app needs. You can narrow access later.</p>
              <div class="mt-2 grid gap-2 sm:grid-cols-2">
                <label v-for="scope in scopeOptions" :key="scope.id" class="flex min-h-11 items-start gap-2 rounded-lg px-2 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <input v-model="newAppScopes" type="checkbox" :value="scope.id" class="mt-0.5 rounded border-slate-300 text-brand-blue focus:ring-brand-blue">
                  <span><span class="block font-semibold">{{ scope.label }}</span><span class="text-xs text-slate-500 dark:text-slate-400">{{ scope.description }}</span></span>
                </label>
              </div>
            </fieldset>
            <p v-if="formError" class="mt-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ formError }}</p>
            <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" class="ui-button-secondary" @click="cancelCreateApp">Cancel</button>
              <button type="submit" class="ui-button-primary" :disabled="busy || newAppScopes.length === 0">
                {{ busy ? 'Creating...' : 'Create app' }}
              </button>
            </div>
          </form>

          <div v-if="loadingApps" class="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-500" role="status">
            <span class="material-symbols-outlined animate-spin">progress_activity</span>Loading apps
          </div>
          <div v-else-if="apps.length === 0" class="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-700">
            <span class="material-symbols-outlined text-3xl text-slate-400">deployed_code</span>
            <p class="mt-2 text-sm font-bold">No apps yet</p>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Create an app to issue your first API key.</p>
          </div>
          <div v-else class="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <div v-for="app in apps" :key="app.id" class="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{{ app.name }}</h3>
                  <span class="ui-status" :class="app.status === 'active' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'">{{ app.status }}</span>
                </div>
                <p class="mt-1 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{{ app.scopes.map(scopeLabel).join(' · ') }}</p>
              </div>
              <button type="button" class="ui-button-secondary shrink-0" @click="openApp(app)">
                <span class="material-symbols-outlined text-[19px]">{{ selectedAppId === app.id ? 'check' : 'settings' }}</span>
                {{ selectedAppId === app.id ? 'Selected' : 'Manage app' }}
              </button>
            </div>
          </div>
        </section>

        <section v-if="selectedApp" class="ui-panel p-4 sm:p-5" aria-labelledby="selected-app-heading">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0">
              <p class="ui-eyebrow">App settings</p>
              <h2 id="selected-app-heading" class="mt-1 truncate ui-section-title">{{ selectedApp.name }}</h2>
            </div>
            <button v-if="selectedApp.status === 'active'" type="button" class="ui-button-danger" :disabled="busy" @click="disableApp(selectedApp)">
              <span class="material-symbols-outlined text-[19px]">block</span>Disable app
            </button>
          </div>

          <form v-if="selectedApp.status === 'active'" class="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800" @submit.prevent="saveApp">
            <label :for="`app-name-${selectedApp.id}`" class="block text-sm font-bold">Name</label>
            <input :id="`app-name-${selectedApp.id}`" v-model.trim="appDraftName" maxlength="80" required class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm dark:border-slate-700 dark:bg-slate-900">
            <fieldset class="mt-4">
              <legend class="text-sm font-bold">App scopes</legend>
              <div class="mt-2 grid gap-2 sm:grid-cols-2">
                <label v-for="scope in scopeOptions" :key="scope.id" class="flex min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <input v-model="appDraftScopes" type="checkbox" :value="scope.id" class="rounded border-slate-300 text-brand-blue focus:ring-brand-blue">
                  <span class="font-semibold">{{ scope.label }}</span>
                </label>
              </div>
            </fieldset>
            <p v-if="formError" class="mt-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ formError }}</p>
            <div class="mt-3 flex justify-end">
              <button type="submit" class="ui-button-secondary" :disabled="busy || appDraftScopes.length === 0">Save app settings</button>
            </div>
          </form>

          <div class="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 class="ui-section-title">API keys</h3>
                <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">A key is shown only when it is created or rotated. Copy it somewhere secure.</p>
              </div>
              <button v-if="selectedApp.status === 'active'" type="button" class="ui-button-primary shrink-0" :disabled="activeKeyCount >= (account.policy?.keys_per_app_cap || 3)" @click="showIssueKey = !showIssueKey">
                <span class="material-symbols-outlined text-[20px]">key</span>Issue key
              </button>
            </div>

            <form v-if="showIssueKey && selectedApp.status === 'active'" class="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700" @submit.prevent="issueKey">
              <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
                <div>
                  <label for="developer-key-label" class="block text-sm font-bold">Key label</label>
                  <input id="developer-key-label" v-model.trim="newKeyLabel" maxlength="80" required class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm dark:border-slate-700 dark:bg-slate-900" placeholder="e.g. Production server">
                </div>
                <div>
                  <label for="developer-key-expiry" class="block text-sm font-bold">Expires in</label>
                  <select id="developer-key-expiry" v-model.number="newKeyExpiry" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm dark:border-slate-700 dark:bg-slate-900">
                    <option :value="30">30 days</option><option :value="90">90 days</option><option :value="180">180 days</option><option :value="365">365 days</option>
                  </select>
                </div>
              </div>
              <fieldset class="mt-4">
                <legend class="text-sm font-bold">Key scopes</legend>
                <div class="mt-2 flex flex-wrap gap-2">
                  <label v-for="scope in selectedApp.scopes" :key="scope" class="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700">
                    <input v-model="newKeyScopes" type="checkbox" :value="scope" class="rounded border-slate-300 text-brand-blue focus:ring-brand-blue">
                    <span class="font-semibold">{{ scopeLabel(scope) }}</span>
                  </label>
                </div>
              </fieldset>
              <p v-if="formError" class="mt-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ formError }}</p>
              <div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" class="ui-button-secondary" @click="showIssueKey = false">Cancel</button>
                <button type="submit" class="ui-button-primary" :disabled="busy || newKeyScopes.length === 0">{{ busy ? 'Issuing...' : 'Create API key' }}</button>
              </div>
            </form>

            <div v-for="reveal in selectedSecretReveals" :key="reveal.keyId" class="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/40 dark:bg-emerald-500/10" role="status" aria-live="polite">
              <div class="flex items-start gap-3">
                <span class="material-symbols-outlined text-emerald-700 dark:text-emerald-300">verified_user</span>
                <div class="min-w-0 flex-1">
                  <h4 class="text-sm font-bold text-emerald-900 dark:text-emerald-100">Copy {{ reveal.label }} now</h4>
                  <p class="mt-1 text-xs text-emerald-800 dark:text-emerald-200">Copy the key, then follow this example. Travigo cannot recover the secret after you leave the dashboard.</p>
                  <pre class="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-5 text-slate-100"><code>export TRAVIGO_API_KEY='paste-your-key-here'
curl --fail-with-body -H "Authorization: Bearer $TRAVIGO_API_KEY" "https://api.travigo.app/core/stops/search?name=London"</code></pre>
                  <code class="mt-3 block break-all rounded-lg bg-white/80 p-3 font-mono text-xs text-slate-900 dark:bg-slate-950/60 dark:text-slate-100">{{ reveal.secret }}</code>
                  <div class="mt-3 flex flex-wrap items-center gap-3 text-sm font-bold">
                    <router-link to="/developers/docs" class="text-emerald-900 underline dark:text-emerald-100">Read the API quickstart</router-link>
                    <button type="button" class="text-emerald-900 underline dark:text-emerald-100" @click="downloadOpenAPI">Download OpenAPI JSON</button>
                  </div>
                  <div class="mt-3 flex flex-wrap gap-2">
                    <button type="button" class="ui-button-secondary" @click="copySecret(reveal)"><span class="material-symbols-outlined text-[18px]">content_copy</span>{{ copiedSecretId === reveal.keyId ? 'Copied' : 'Copy key' }}</button>
                    <button type="button" class="ui-button-secondary" @click="selectTab('usage')">View this app’s usage</button>
                    <button type="button" class="min-h-11 rounded-xl px-3 text-sm font-bold text-emerald-900 underline dark:text-emerald-100" @click="dismissSecretReveal(reveal.keyId)">I have saved it</button>
                  </div>
                  <p v-if="secretErrors[reveal.keyId]" class="mt-2 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ secretErrors[reveal.keyId] }}</p>
                </div>
              </div>
            </div>

            <p v-if="contractDownloadError" class="mt-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ contractDownloadError }}</p>

            <div v-if="keyActionErrors[selectedApp.id]" class="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">
              {{ keyActionErrors[selectedApp.id] }}
            </div>

            <div v-if="loadingKeysByApp[selectedApp.id]" class="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-500" role="status">
              <span class="material-symbols-outlined animate-spin">progress_activity</span>Loading keys
            </div>
            <div v-else-if="keyListErrors[selectedApp.id]" class="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">
              <p class="font-semibold">{{ keyListErrors[selectedApp.id] }}</p>
              <button type="button" class="mt-2 font-bold underline" @click="loadKeys(selectedApp.id)">Retry loading keys</button>
            </div>
            <div v-else-if="selectedKeys.length === 0" class="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              No keys have been issued for this app.
            </div>
            <div v-else class="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              <div v-for="key in selectedKeys" :key="key.id" class="flex flex-col gap-3 py-3 first:pt-0 sm:flex-row sm:items-start sm:justify-between">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <h4 class="text-sm font-bold">{{ key.label }}</h4>
                    <span class="ui-status" :class="keyStatusClass(key)">{{ keyStatus(key) }}</span>
                  </div>
                  <p class="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">trv_live_{{ key.id.slice(0, 8) }}…</p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{{ key.scopes.map(scopeLabel).join(' · ') }}</p>
                  <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Expires {{ formatDate(key.expires_at) }}<span v-if="key.last_used_at"> · Last used {{ formatDate(key.last_used_at) }}</span></p>
                </div>
                <div v-if="key.status === 'active' && !isExpired(key.expires_at)" class="flex shrink-0 flex-wrap gap-2">
                  <button type="button" class="ui-button-secondary" :disabled="busy" @click="rotateKey(key)"><span class="material-symbols-outlined text-[18px]">sync</span>Rotate</button>
                  <button type="button" class="ui-button-danger" :disabled="busy" @click="revokeKey(key)"><span class="material-symbols-outlined text-[18px]">delete</span>Revoke</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="ui-panel p-4 sm:p-5">
          <h2 class="ui-section-title">Quota groups</h2>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">Your apps share these per-minute request limits.</p>
          <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div v-for="(group, name) in account.policy?.groups || {}" :key="name" class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
              <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{{ name }}</p>
              <p class="mt-1 text-sm font-bold">{{ group.requests_per_minute }} requests / min</p>
              <p class="text-xs text-slate-500 dark:text-slate-400">Burst {{ group.burst }}</p>
            </div>
          </div>
        </section>
      </template>

      <template v-else>
        <section class="ui-panel p-4 sm:p-5">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 class="ui-section-title">API usage</h2>
              <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">Requests are grouped by UTC time. New usage can take up to a minute to appear.</p>
            </div>
              <div class="flex flex-wrap gap-2">
              <button type="button" class="ui-button-secondary shrink-0" :disabled="loadingUsage" @click="loadUsage">
                <span class="material-symbols-outlined text-[19px]" :class="{ 'animate-spin': loadingUsage }">refresh</span>{{ loadingUsage ? 'Refreshing...' : 'Refresh usage' }}
              </button>
              <button type="button" class="ui-button-secondary shrink-0" :disabled="exportingUsage" @click="exportUsage">
              <span class="material-symbols-outlined text-[19px]" :class="{ 'animate-spin': exportingUsage }">{{ exportingUsage ? 'progress_activity' : 'download' }}</span>{{ exportingUsage ? 'Exporting...' : 'Export CSV' }}
              </button>
            </div>
          </div>
          <p v-if="usageExportError" class="mt-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ usageExportError }}</p>

          <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">Date range
              <select v-model.number="usageDays" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold dark:border-slate-700 dark:bg-slate-900" @change="loadUsage">
                <option :value="7">Last 7 days</option><option :value="30">Last 30 days</option><option :value="90">Last 90 days</option>
              </select>
            </label>
            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">Resolution
              <select v-model="usageResolution" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold dark:border-slate-700 dark:bg-slate-900" @change="loadUsage">
                <option value="day">Daily</option><option value="hour">Hourly</option>
              </select>
            </label>
            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">App
              <select v-model="usageAppId" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold dark:border-slate-700 dark:bg-slate-900" @change="usageKeyId = ''; loadUsage()">
                <option value="">All apps</option><option v-for="app in apps" :key="app.id" :value="app.id">{{ app.name }}</option>
              </select>
            </label>
            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">Key
              <select v-model="usageKeyId" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold dark:border-slate-700 dark:bg-slate-900" @change="loadUsage">
                <option value="">All keys</option>
                <option v-for="key in usageKeys" :key="key.id" :value="key.id">{{ key.label }} ({{ key.appName }})</option>
              </select>
            </label>
            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">Endpoint
              <select v-model="usageOperationId" class="mt-1 min-h-11 w-full rounded-xl border-slate-200 bg-white text-sm font-semibold dark:border-slate-700 dark:bg-slate-900" @change="loadUsage">
                <option value="">All endpoints</option><option v-for="operation in operationOptions" :key="operation.id" :value="operation.id">{{ operation.label }}</option>
              </select>
            </label>
          </div>

          <div v-if="loadingUsage" class="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-500" role="status"><span class="material-symbols-outlined animate-spin">progress_activity</span>Loading usage</div>
          <div v-else-if="usageError" class="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">{{ usageError }}</div>
          <template v-else>
            <div class="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Allowed requests</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.admitted) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Throttled</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.throttled) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Quota units</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.units) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Handler errors</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.handler_errors) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Client errors (4xx)</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.client_errors) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Server errors (5xx)</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.server_errors) }}</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Error rate</p><p class="mt-1 text-2xl font-extrabold">{{ Number(usage.totals?.error_rate_percent || 0).toFixed(2) }}%</p></div>
              <div class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70"><p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Admission failures</p><p class="mt-1 text-2xl font-extrabold">{{ number(usage.totals?.admission_failures) }}</p></div>
            </div>

            <div class="mt-5 rounded-xl border border-slate-100 p-3 dark:border-slate-800 sm:p-4">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-sm font-bold">Requests over time (UTC)</h3>
                <div class="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400"><span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-sm bg-brand-blue"></span>Allowed</span><span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-sm bg-amber-500"></span>Throttled</span></div>
              </div>
              <div v-if="chartBuckets.length" class="mt-4 flex h-44 min-w-0 items-end gap-1 overflow-x-auto pb-1" role="img" :aria-label="`Usage chart showing ${chartBuckets.length} time buckets`">
                <div v-for="bucket in chartBuckets" :key="bucket.time" class="flex h-full min-w-5 flex-1 flex-col items-center justify-end gap-1">
                  <div class="flex h-full w-full items-end justify-center gap-px" :title="`${formatBucket(bucket.time)}: ${bucket.admitted} allowed, ${bucket.throttled} throttled`">
                    <span class="w-1/2 max-w-5 rounded-t bg-brand-blue" :style="{ height: barHeight(bucket.admitted) }"></span>
                    <span class="w-1/2 max-w-5 rounded-t bg-amber-500" :style="{ height: barHeight(bucket.throttled) }"></span>
                  </div>
                  <span class="w-10 truncate text-center text-[9px] font-semibold text-slate-500 dark:text-slate-400">{{ shortBucket(bucket.time) }}</span>
                </div>
              </div>
              <p v-else class="mt-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No requests have been recorded for these filters.</p>
            </div>

            <div class="mt-5 overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
              <table class="min-w-full text-left text-xs">
                <thead class="bg-slate-50 text-slate-500 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr><th class="px-3 py-2 font-bold">UTC period</th><th class="px-3 py-2 font-bold">Allowed</th><th class="px-3 py-2 font-bold">Throttled</th><th class="px-3 py-2 font-bold">4xx</th><th class="px-3 py-2 font-bold">5xx</th><th class="px-3 py-2 font-bold">Error rate</th><th class="px-3 py-2 font-bold">Status</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr v-for="bucket in chartBuckets" :key="bucket.time">
                    <td class="whitespace-nowrap px-3 py-2 font-semibold">{{ formatBucket(bucket.time) }}</td>
                    <td class="px-3 py-2">{{ number(bucket.admitted) }}</td>
                    <td class="px-3 py-2">{{ number(bucket.throttled) }}</td>
                    <td class="px-3 py-2">{{ number(bucket.client_errors) }}</td>
                    <td class="px-3 py-2">{{ number(bucket.server_errors) }}</td>
                    <td class="px-3 py-2">{{ Number(bucket.error_rate_percent || 0).toFixed(2) }}%</td>
                    <td class="px-3 py-2">{{ bucket.provisional ? 'Provisional' : 'Recorded' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p class="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
              <template v-if="usage.freshness?.provisional_bucket_start && chartBuckets.some(bucket => bucket.provisional)">Current bucket is provisional until {{ formatDate(usage.freshness.provisional_bucket_end) }}. Expected reporting delay: {{ usage.freshness.expected_delay_seconds }} seconds. </template>
              <template v-if="usage.last_recorded_at">Latest recorded activity: {{ formatDate(usage.last_recorded_at) }}.</template>
              <template v-else>No usage records have arrived for this selection yet.</template>
              Usage records are buffered and are not a billing ledger.
            </p>
          </template>
        </section>
      </template>
    </template>
  </div>
</template>

<script>
import axios from 'axios'
import { useAuth0 } from '@auth0/auth0-vue'
import API from '@/API'
import PageHeader from '@/components/PageHeader.vue'
import { getApiAccessToken } from '@/auth'

const SCOPE_OPTIONS = [
  { id: 'stops:read', label: 'Stops', description: 'Search and view stops' },
  { id: 'services:read', label: 'Services', description: 'View services and operators' },
  { id: 'boards:read', label: 'Boards', description: 'View arrivals and departures' },
  { id: 'journeys:read', label: 'Journeys', description: 'View scheduled and realtime journeys' },
  { id: 'alerts:read', label: 'Alerts', description: 'View service alerts' },
  { id: 'planner:read', label: 'Planner', description: 'Plan journeys between stops' }
]

const OPERATION_OPTIONS = [
  { id: 'stops.search', label: 'Stop search' }, { id: 'stops.get', label: 'Stop details' },
  { id: 'stops.departures', label: 'Departures board' }, { id: 'stops.arrivals', label: 'Arrivals board' },
  { id: 'services.get', label: 'Service details' }, { id: 'operators.get', label: 'Operator details' },
  { id: 'journeys.get', label: 'Journey details' }, { id: 'realtime_journeys.get', label: 'Realtime journey' },
  { id: 'service_alerts.stop', label: 'Stop alerts' }, { id: 'service_alerts.matching', label: 'Matching alerts' },
  { id: 'planner.plan', label: 'Journey planner' }
]

function formatUtcBoundary(date) {
  return date.toISOString().replace('.000Z', 'Z')
}

function rotatedKeyLabel(label) {
  const suffix = ' (rotated)'
  const encoder = new TextEncoder()
  let prefix = ''
  for (const character of label || '') {
    if (encoder.encode(`${prefix}${character}${suffix}`).length > 80) break
    prefix += character
  }
  return `${prefix.trimEnd()}${suffix}`.trim()
}

export default {
  name: 'DevelopersHome',
  components: { PageHeader },
  data() {
    return {
      auth0: useAuth0(),
      apiRoot: `${API.URL}/core`,
      contractDownloadError: '',
      account: null,
      apps: [],
      keysByApp: {},
      activeTab: 'apps',
      selectedAppId: '',
      appDraftName: '',
      appDraftScopes: [],
      newAppName: '',
      newAppScopes: ['stops:read'],
      newKeyLabel: '',
      newKeyScopes: [],
      newKeyExpiry: 90,
      showCreateApp: false,
      showIssueKey: false,
      secretReveals: [],
      copiedSecretId: '',
      secretErrors: {},
      loading: false,
      loadingApps: false,
      loadingKeysByApp: {},
      loadingUsage: false,
      exportingUsage: false,
      busy: false,
      pageError: '',
      formError: '',
      usageError: '',
      usageExportError: '',
      keyListErrors: {},
      keyActionErrors: {},
      usageRequestId: 0,
      notice: '',
      usage: { buckets: [], totals: {} },
      usageDays: 7,
      usageResolution: 'day',
      usageAppId: '',
      usageKeyId: '',
      usageOperationId: '',
      tabs: [
        { id: 'apps', label: 'Apps & keys', icon: 'key' },
        { id: 'usage', label: 'Usage', icon: 'monitoring' }
      ],
      scopeOptions: SCOPE_OPTIONS,
      operationOptions: OPERATION_OPTIONS
    }
  },
  computed: {
    authLoading() {
      return this.auth0.isLoading
    },
    authenticated() {
      return this.auth0.isAuthenticated
    },
    activeAppCount() {
      return this.apps.filter(app => app.status === 'active').length
    },
    selectedApp() {
      return this.apps.find(app => app.id === this.selectedAppId)
    },
    selectedKeys() {
      return this.keysByApp[this.selectedAppId] || []
    },
    activeKeyCount() {
      return this.selectedKeys.filter(key => key.status === 'active' && !this.isExpired(key.expires_at)).length
    },
    selectedSecretReveals() {
      return this.secretReveals.filter(reveal => reveal.appId === this.selectedAppId)
    },
    usageKeys() {
      return this.apps
        .filter(app => !this.usageAppId || app.id === this.usageAppId)
        .flatMap(app => (this.keysByApp[app.id] || []).map(key => ({ ...key, appName: app.name })))
    },
    chartBuckets() {
      return this.usage.buckets || []
    },
    chartMaximum() {
      return Math.max(1, ...this.chartBuckets.map(bucket => Number(bucket.admitted || 0) + Number(bucket.throttled || 0)))
    }
  },
  async mounted() {
    while (this.auth0.isLoading) {
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    if (this.authenticated) await this.loadPortal()
    if (this.$route.query.create === '1' && this.account) this.showCreateApp = true
  },
  beforeUnmount() {
    this.secretReveals = []
    this.usageRequestId += 1
  },
  methods: {
    async downloadOpenAPI() {
      this.contractDownloadError = ''
      try {
        const response = await fetch(`${this.apiRoot}/openapi.json`)
        if (!response.ok) throw new Error('The OpenAPI file could not be downloaded.')
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'travigo-openapi.json'
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch {
        this.contractDownloadError = 'OpenAPI JSON could not be downloaded. Open the API reference to try again.'
      }
    },
    async request(method, path, data, options = {}) {
      const token = await getApiAccessToken(this.auth0)
      return axios.request({
        method,
        url: `${this.apiRoot}/developers${path}`,
        data,
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` }
      })
    },
    errorText(error) {
      if (error?.response?.status === 429) {
        const retryAfter = error.response.headers?.['retry-after']
        return retryAfter ? 'Rate limit reached. Retry after ' + retryAfter + ' seconds.' : 'Rate limit reached. Please wait before retrying.'
      }
      return error?.response?.data?.title || error?.response?.data?.message || error?.message || 'The request could not be completed.'
    },
    async listAllPages(path) {
      const items = []
      const seenCursors = new Set()
      let cursor = ''
      while (true) {
        const params = { limit: 100 }
        if (cursor) params.cursor = cursor
        const { data } = await this.request('get', path, undefined, { params })
        items.push(...(data.items || []))
        const nextCursor = data.next_cursor || ''
        if (!nextCursor) return items
        if (seenCursors.has(nextCursor)) throw new Error('The API list did not advance to the next page.')
        seenCursors.add(nextCursor)
        cursor = nextCursor
      }
    },
    async loadPortal() {
      if (!this.authenticated) return
      this.loading = true
      this.pageError = ''
      try {
        const { data } = await this.request('get', '/account')
        this.account = data
        await this.loadApps()
      } catch (error) {
        if (error?.response?.status === 404) {
          this.account = null
          this.apps = []
          this.keysByApp = {}
        } else {
          this.pageError = this.errorText(error)
        }
      } finally {
        this.loading = false
      }
    },
    async loadApps() {
      this.loadingApps = true
      try {
        this.apps = await this.listAllPages('/apps')
        if (!this.apps.some(app => app.id === this.selectedAppId)) this.selectedAppId = this.apps[0]?.id || ''
        const keyResults = await Promise.all(this.apps.map(async app => {
          try {
            const items = await this.listAllPages(`/apps/${encodeURIComponent(app.id)}/keys`)
            return { appId: app.id, items }
          } catch (error) {
            return { appId: app.id, error: this.errorText(error) }
          }
        }))
        const nextKeys = { ...this.keysByApp }
        const keyListErrors = {}
        for (const result of keyResults) {
          if (result.error) keyListErrors[result.appId] = result.error
          else nextKeys[result.appId] = result.items
        }
        this.keysByApp = nextKeys
        this.keyListErrors = keyListErrors
        this.syncAppDraft()
        if (this.activeTab === 'usage') await this.loadUsage()
      } catch (error) {
        this.pageError = this.errorText(error)
        throw error
      } finally {
        this.loadingApps = false
      }
    },
    async enrol() {
      this.busy = true
      this.pageError = ''
      try {
        await this.request('post', '/account', {})
        await this.loadPortal()
        if (this.$route.query.create === '1') this.showCreateApp = true
        this.notice = 'Your developer account is ready.'
      } catch (error) {
        this.pageError = this.errorText(error)
      } finally {
        this.busy = false
      }
    },
    async signIn() {
      await this.auth0.loginWithRedirect({ appState: { target: '/developers?create=1' } })
    },
    selectTab(tab) {
      this.activeTab = tab
      this.notice = ''
      if (tab === 'usage') this.loadUsage()
    },
    openApp(app) {
      if (this.selectedAppId === app.id) return
      this.selectedAppId = app.id
      this.formError = ''
      this.showIssueKey = false
      this.syncAppDraft()
    },
    syncAppDraft() {
      if (!this.selectedApp) return
      this.appDraftName = this.selectedApp.name
      this.appDraftScopes = [...this.selectedApp.scopes]
      this.newKeyScopes = this.selectedApp.scopes.length ? [this.selectedApp.scopes[0]] : []
    },
    cancelCreateApp() {
      this.showCreateApp = false
      this.newAppName = ''
      this.newAppScopes = ['stops:read']
      this.formError = ''
    },
    async createApp() {
      this.busy = true
      this.formError = ''
      try {
        const { data } = await this.request('post', '/apps', { name: this.newAppName, scopes: this.newAppScopes })
        this.selectedAppId = data.id
        this.cancelCreateApp()
        await this.loadApps()
        this.showIssueKey = true
        this.notice = 'App created. Issue a key to connect your app.'
      } catch (error) {
        this.formError = this.errorText(error)
      } finally {
        this.busy = false
      }
    },
    async saveApp() {
      this.busy = true
      this.formError = ''
      try {
        await this.request('patch', `/apps/${encodeURIComponent(this.selectedApp.id)}`, { name: this.appDraftName, scopes: this.appDraftScopes })
        await this.loadApps()
        this.notice = 'App settings saved.'
      } catch (error) {
        this.formError = this.errorText(error)
      } finally {
        this.busy = false
      }
    },
    async disableApp(app) {
      if (!window.confirm(`Disable ${app.name}? Its API keys will stop working.`)) return
      this.busy = true
      this.formError = ''
      try {
        await this.request('delete', `/apps/${encodeURIComponent(app.id)}`)
        await this.loadApps()
        this.notice = 'App disabled.'
      } catch (error) {
        this.formError = this.errorText(error)
      } finally {
        this.busy = false
      }
    },
    async issueKey() {
      const appId = this.selectedApp?.id
      if (!appId) return
      const label = this.newKeyLabel
      const scopes = [...this.newKeyScopes]
      const expiresInDays = this.newKeyExpiry
      this.busy = true
      this.formError = ''
      try {
        const { data } = await this.request('post', `/apps/${encodeURIComponent(appId)}/keys`, {
          label,
          scopes,
          expires_in_days: expiresInDays
        })
        this.secretReveals = [...this.secretReveals, { appId, keyId: data.key.id, label: data.key.label, secret: data.secret }]
        if (this.selectedAppId === appId) {
          this.newKeyLabel = ''
          this.showIssueKey = false
          this.notice = ''
        }
        await this.loadKeys(appId)
        this.usageAppId = appId
        this.usageKeyId = data.key.id
        this.clearKeyActionError(appId)
      } catch (error) {
        this.setKeyActionError(appId, error)
      } finally {
        this.busy = false
      }
    },
    async rotateKey(key) {
      const appId = this.selectedApp?.id
      if (!appId) return
      const appScopes = this.selectedApp.scopes || []
      const scopes = (key.scopes || []).filter(scope => appScopes.includes(scope))
      if (scopes.length === 0) {
        this.setKeyActionError(appId, 'This app no longer grants any of this key’s scopes. Update the app scopes before rotating the key.')
        return
      }
      if (!window.confirm(`Rotate ${key.label}? The old key will keep working for up to 24 hours.`)) return
      const label = rotatedKeyLabel(key.label)
      this.busy = true
      try {
        const { data } = await this.request('post', `/apps/${encodeURIComponent(appId)}/keys/${encodeURIComponent(key.id)}/rotate`, { label, scopes })
        this.secretReveals = [...this.secretReveals, { appId, keyId: data.key.id, label: data.key.label, secret: data.secret }]
        await this.loadKeys(appId)
        if (this.selectedAppId === appId) this.notice = `Key rotated. The previous key remains valid until ${this.formatDate(data.old_key_expires_at)}.`
        this.clearKeyActionError(appId)
      } catch (error) {
        this.setKeyActionError(appId, error)
      } finally {
        this.busy = false
      }
    },
    async revokeKey(key) {
      if (!window.confirm(`Revoke ${key.label}? This takes effect on its next API request.`)) return
      const appId = this.selectedApp?.id
      if (!appId) return
      this.busy = true
      try {
        await this.request('delete', `/apps/${encodeURIComponent(appId)}/keys/${encodeURIComponent(key.id)}`)
        await this.loadKeys(appId)
        if (this.selectedAppId === appId) this.notice = 'Key revoked.'
        this.clearKeyActionError(appId)
      } catch (error) {
        this.setKeyActionError(appId, error)
      } finally {
        this.busy = false
      }
    },
    async loadKeys(appId) {
      this.loadingKeysByApp = { ...this.loadingKeysByApp, [appId]: true }
      try {
        const items = await this.listAllPages(`/apps/${encodeURIComponent(appId)}/keys`)
        this.keysByApp = { ...this.keysByApp, [appId]: items }
        this.clearKeyListError(appId)
      } catch (error) {
        this.keyListErrors = { ...this.keyListErrors, [appId]: this.errorText(error) }
      } finally {
        const loadingKeysByApp = { ...this.loadingKeysByApp }
        delete loadingKeysByApp[appId]
        this.loadingKeysByApp = loadingKeysByApp
      }
    },
    setKeyActionError(appId, error) {
      this.keyActionErrors = { ...this.keyActionErrors, [appId]: typeof error === 'string' ? error : this.errorText(error) }
    },
    clearKeyActionError(appId) {
      const keyActionErrors = { ...this.keyActionErrors }
      delete keyActionErrors[appId]
      this.keyActionErrors = keyActionErrors
    },
    clearKeyListError(appId) {
      const keyListErrors = { ...this.keyListErrors }
      delete keyListErrors[appId]
      this.keyListErrors = keyListErrors
    },
    dismissSecretReveal(keyId) {
      this.secretReveals = this.secretReveals.filter(reveal => reveal.keyId !== keyId)
      if (this.copiedSecretId === keyId) this.copiedSecretId = ''
      const secretErrors = { ...this.secretErrors }
      delete secretErrors[keyId]
      this.secretErrors = secretErrors
    },
    async copySecret(reveal) {
      try {
        await navigator.clipboard.writeText(reveal.secret)
        this.copiedSecretId = reveal.keyId
        const secretErrors = { ...this.secretErrors }
        delete secretErrors[reveal.keyId]
        this.secretErrors = secretErrors
      } catch {
        this.secretErrors = { ...this.secretErrors, [reveal.keyId]: 'Clipboard access is unavailable. Select and copy the key manually.' }
      }
    },
    usageQuery() {
      const to = new Date()
      to.setUTCMinutes(0, 0, 0)
      to.setUTCHours(to.getUTCHours() + 1, 0, 0, 0)
      const from = new Date(to)
      if (this.usageResolution === 'day') {
        from.setUTCHours(0, 0, 0, 0)
        from.setUTCDate(from.getUTCDate() - (this.usageDays - 1))
      } else {
        from.setUTCHours(from.getUTCHours() - this.usageDays * 24)
      }
      const params = { from: formatUtcBoundary(from), to: formatUtcBoundary(to), resolution: this.usageResolution }
      if (this.usageAppId) params.app_id = this.usageAppId
      if (this.usageKeyId) params.key_id = this.usageKeyId
      if (this.usageOperationId) params.operation_id = this.usageOperationId
      return params
    },
    async loadUsage() {
      const requestId = ++this.usageRequestId
      const params = this.usageQuery()
      this.loadingUsage = true
      this.usageError = ''
      try {
        const { data } = await this.request('get', '/usage', undefined, { params })
        if (requestId !== this.usageRequestId) return
        this.usage = data
      } catch (error) {
        if (requestId === this.usageRequestId) this.usageError = this.errorText(error)
      } finally {
        if (requestId === this.usageRequestId) this.loadingUsage = false
      }
    },
    async exportUsage() {
      const params = { ...this.usageQuery(), format: 'csv' }
      this.exportingUsage = true
      this.usageExportError = ''
      try {
        const { data } = await this.request('get', '/usage', undefined, {
          params,
          responseType: 'blob'
        })
        const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }))
        const link = document.createElement('a')
        link.href = url
        link.download = 'travigo-usage.csv'
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch (error) {
        this.usageExportError = this.errorText(error)
      } finally {
        this.exportingUsage = false
      }
    },
    scopeLabel(id) {
      return SCOPE_OPTIONS.find(scope => scope.id === id)?.label || id
    },
    isExpired(value) {
      return new Date(value).getTime() <= Date.now()
    },
    keyStatus(key) {
      if (key.status !== 'active') return key.status
      return this.isExpired(key.expires_at) ? 'expired' : 'active'
    },
    keyStatusClass(key) {
      return this.keyStatus(key) === 'active'
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
    },
    formatDate(value) {
      if (!value) return '—'
      return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    },
    formatBucket(value) {
      return new Date(value).toLocaleString(undefined, this.usageResolution === 'hour'
        ? { timeZone: 'UTC', month: 'short', day: 'numeric', hour: 'numeric' }
        : { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
    },
    shortBucket(value) {
      return new Date(value).toLocaleString(undefined, this.usageResolution === 'hour'
        ? { timeZone: 'UTC', day: 'numeric', hour: 'numeric' }
        : { timeZone: 'UTC', month: 'numeric', day: 'numeric' })
    },
    barHeight(value) {
      const count = Number(value || 0)
      return count === 0 ? '2px' : `${Math.max(5, count / this.chartMaximum * 100)}%`
    },
    number(value) {
      return Number(value || 0).toLocaleString()
    }
  }
}
</script>
