<script setup>
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <div class="ui-page">
    <PageHeader title="Timetables" subtitle="Service timetables are coming soon." icon="schedule">
      <p class="ui-body">To check a particular time, open a stop and change the date or time on its departures board.</p>
      <router-link class="ui-button-secondary" :to="{ name: 'home' }">
        Find a stop
        <span aria-hidden="true" class="material-symbols-outlined text-[18px]">arrow_forward</span>
      </router-link>
    </PageHeader>
  </div>
</template>
