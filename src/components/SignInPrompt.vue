<template>
  <EmptyState class="ui-panel" icon="lock" :title="title" :message="message">
    <button type="button" class="ui-button-primary" @click="loginWithRedirect({ appState: { target: target || $route.fullPath } })">
      <span class="material-symbols-outlined text-[19px]" aria-hidden="true">login</span>
      Sign in
    </button>
  </EmptyState>
</template>

<script setup>
import { useAuth0 } from '@auth0/auth0-vue'
import EmptyState from './EmptyState.vue'

defineProps({
  title: { type: String, required: true },
  message: String,
  target: String
})
const { loginWithRedirect } = useAuth0()
</script>
