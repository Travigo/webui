<template>
  <router-link v-for="item in links" :key="item.route" :to="{ name: item.route }" class="ui-menu-item">
    <span class="material-symbols-outlined" aria-hidden="true">{{ item.icon }}</span>
    {{ item.label }}
  </router-link>
</template>

<script setup>
const links = [
  { route: 'account/settings', label: 'Settings', icon: 'settings' },
  { route: 'account/history', label: 'Journey history', icon: 'history' },
  { route: 'account/notifications', label: 'Notifications', icon: 'notifications_active' },
  { route: 'account/commutes', label: 'Commutes', icon: 'commute' }
]
</script>
