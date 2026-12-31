<template>
  <HeaderMenu :label="isAuthenticated ? 'Account controls' : 'Sign in or register'">
    <template #trigger>
      <span class="flex size-9 items-center justify-center overflow-hidden rounded-full bg-(--ui-subtle) text-(--ui-accent) sm:size-10">
        <img v-if="isAuthenticated && user?.picture" :src="user.picture" alt="" class="size-full object-cover">
        <span v-else class="material-symbols-outlined text-[23px]" aria-hidden="true">person</span>
      </span>
    </template>

    <div class="w-60 max-w-full divide-y divide-(--ui-divider)">
      <div class="px-3 py-2.5">
        <p class="ui-eyebrow">Account</p>
        <h2 class="ui-section-title mt-1 truncate">
          {{ isAuthenticated ? `Hi, ${displayName}` : 'Welcome to Travigo' }}
        </h2>
        <p class="ui-body mt-1 wrap-anywhere">
          {{ isAuthenticated ? user?.email || 'Signed in' : 'Sign in to save stops and journeys.' }}
        </p>
      </div>

      <div class="py-1">
        <AccountLinks v-if="isAuthenticated" />
        <template v-else>
          <button type="button" class="ui-menu-item" @click="loginWithRedirect({ appState: { target: $route.fullPath } })">
            <span class="material-symbols-outlined" aria-hidden="true">login</span>
            Sign in
          </button>
          <button type="button" class="ui-menu-item" @click="register">
            <span class="material-symbols-outlined" aria-hidden="true">person_add</span>
            Register
          </button>
        </template>
      </div>

      <div class="pt-1">
        <router-link :to="{ name: 'developers' }" class="ui-menu-item">
          <span class="material-symbols-outlined" aria-hidden="true">integration_instructions</span>
          Developer API
        </router-link>
        <router-link v-if="isAuthenticated && canRunImports" :to="{ name: 'admin/importer' }" class="ui-menu-item">
          <span class="material-symbols-outlined" aria-hidden="true">manufacturing</span>
          Data importer
        </router-link>
        <button v-if="isAuthenticated" type="button" class="ui-menu-item ui-time-cancelled" @click="logout">
          <span class="material-symbols-outlined" aria-hidden="true">logout</span>
          Sign out
        </button>
      </div>
    </div>
  </HeaderMenu>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth0 } from '@auth0/auth0-vue'
import { DATA_IMPORTER_PERMISSION, getApiAccessTokenClaims, hasAuth0Permission } from '@/auth'
import HeaderMenu from '@/components/HeaderMenu.vue'
import AccountLinks from '@/components/AccountLinks.vue'

const auth = useAuth0()
const { isAuthenticated, isLoading, user, idTokenClaims, loginWithRedirect } = auth
const route = useRoute()
const displayName = computed(() => user.value?.name || user.value?.nickname || user.value?.email || 'there')
const accessTokenClaims = ref()
const canRunImports = computed(() => hasAuth0Permission(idTokenClaims.value, DATA_IMPORTER_PERMISSION) ||
  hasAuth0Permission(accessTokenClaims.value, DATA_IMPORTER_PERMISSION))

watch(() => !isLoading.value && isAuthenticated.value && user.value?.sub, async subject => {
  accessTokenClaims.value = undefined
  if (!subject || canRunImports.value) return
  const claims = await getApiAccessTokenClaims(auth).catch(() => undefined)
  if (subject === user.value?.sub) accessTokenClaims.value = claims
}, { immediate: true })

function register() {
  loginWithRedirect({
    appState: { target: route.fullPath },
    authorizationParams: { screen_hint: 'signup' }
  })
}

function logout() {
  auth.logout({ logoutParams: { returnTo: window.location.origin } })
}
</script>
