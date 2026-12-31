<template>
  <div class="ui-page ui-page-stack">
    <PageHeader title="Account" icon="person" subtitle="Your journeys, notifications and preferences." />
    <p v-if="isLoading" class="ui-body" role="status">Checking your sign-in…</p>
    <SignInPrompt v-else-if="!isAuthenticated" title="Sign in to manage your account" />
    <nav v-else class="ui-panel grid gap-1 p-2 sm:grid-cols-2" aria-label="Account">
      <AccountLinks />
    </nav>
  </div>
</template>

<script setup>
import { useAuth0 } from '@auth0/auth0-vue'
import AccountLinks from '@/components/AccountLinks.vue'
import PageHeader from '@/components/PageHeader.vue'
import SignInPrompt from '@/components/SignInPrompt.vue'

const { isLoading, isAuthenticated } = useAuth0()
</script>
