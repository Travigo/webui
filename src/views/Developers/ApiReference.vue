<template>
  <div class="ui-page ui-page-stack min-w-0">
    <section class="ui-page-stack" aria-label="Developer API">
      <PageHeader
        eyebrow="Developer API"
        title="API reference"
        subtitle="Browse the transport endpoints, response formats, and request limits."
        icon="description"
      >
        <template #actions>
          <button type="button" class="ui-button-secondary" @click="downloadOpenAPI">
            <span class="material-symbols-outlined text-[19px]" aria-hidden="true">download</span>
            Download OpenAPI JSON
          </button>
        </template>
      </PageHeader>

      <p v-if="downloadError" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100" role="alert">{{ downloadError }}</p>

      <section class="ui-panel p-4 sm:p-5" aria-labelledby="first-request">
        <h2 id="first-request" class="ui-section-title">Make your first request</h2>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Create an app key on the <router-link to="/developers" class="font-bold underline">developer dashboard</router-link>,
          keep it private, and send it as a bearer token from your own application.
        </p>
        <pre tabindex="0" aria-label="Example request" class="mt-4 overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-6 text-slate-100"><code>curl --fail-with-body \
  -H 'Authorization: Bearer &lt;TRAVIGO_API_KEY&gt;' \
  '{{ apiRoot }}/stops/search?name=London'</code></pre>
        <p class="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Requests made from this reference page are disabled. Use your own client to send live requests and keep the key in your own environment.
        </p>
      </section>
    </section>

    <div class="ui-panel overflow-clip">
      <div v-if="loadError" class="p-5 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">{{ loadError }}</div>
      <div id="developer-api-reference" class="min-h-[70vh]" :class="darkMode ? 'dark-mode' : 'light-mode'" />
    </div>
  </div>
</template>

<script>
import PageHeader from '@/components/PageHeader.vue'
import API from '@/API'
import '@scalar/api-reference/style.css'
import { createApiReference } from '@scalar/api-reference'

let referenceApp

export default {
  name: 'DeveloperApiReference',
  components: { PageHeader },
  inject: ['darkMode'],
  data() {
    return {
      apiRoot: `${API.URL}/core`,
      openApiURL: `${API.URL}/core/openapi.json`,
      loadError: '',
      downloadError: ''
    }
  },
  methods: {
    async downloadOpenAPI() {
      this.downloadError = ''
      try {
        const response = await fetch(this.openApiURL)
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
        this.downloadError = 'OpenAPI JSON could not be downloaded. Try again later.'
      }
    }
  },
  mounted() {
    try {
      referenceApp = createApiReference('#developer-api-reference', {
        url: this.openApiURL,
        theme: 'purple',
        darkMode: this.darkMode,
        hideDarkModeToggle: true,
        showDeveloperTools: 'never',
        documentDownloadType: 'none',
        hideTestRequestButton: true,
        hideClientButton: true,
        telemetry: false
      })
    } catch (error) {
      console.error(error)
      this.loadError = 'The API reference did not load. You can still download the OpenAPI JSON above.'
    }
  },
  beforeUnmount() {
    referenceApp?.destroy()
    referenceApp = null
    document.body.classList.remove('light-mode', 'dark-mode')
  }
}
</script>

<style scoped>
#developer-api-reference {
  --scalar-color-3: var(--ui-muted);
}

#developer-api-reference :deep(.sidebar-search-placeholder) {
  color: var(--ui-muted);
}
</style>
