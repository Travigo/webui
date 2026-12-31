<script setup>
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <div class="ui-page">
    <PageHeader title="Statistics" subtitle="Network-wide statistics are coming soon." icon="monitoring">
      <p class="ui-body">To check punctuality or recent runs, choose an operator and open one of its services.</p>
      <router-link class="ui-button-secondary" :to="{ name: 'operators/home' }">
        Browse operators
        <span aria-hidden="true" class="material-symbols-outlined text-[18px]">arrow_forward</span>
      </router-link>
    </PageHeader>
  </div>
</template>
