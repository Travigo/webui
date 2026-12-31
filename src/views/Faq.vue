<script setup>
import PageHeader from '@/components/PageHeader.vue'

const questions = [
  { title: 'How do I find nearby stops?', answer: 'On Home, choose Nearby and then Use location. You can also use the map or search by stop name without sharing your location.' },
  { title: 'How do I save a stop or journey?', answer: 'Open the stop or journey, select the three dots and choose Save stop or Save journey. Sign in to find it again under Saved.' },
  { title: 'What appears in Journey history?', answer: 'Trips you track with “I’m on it” appear in Journey history. After a trip ends, mark it as travelled to include it in your totals.' }
]
</script>

<template>
  <div class="ui-page ui-page-stack">
    <PageHeader title="Frequently asked questions" icon="quiz" />
    <section class="ui-panel divide-y divide-(--ui-divider) px-4 sm:px-5">
      <details v-for="item in questions" :key="item.title" class="ui-disclosure group">
        <summary class="ui-row-title flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3">
          {{ item.title }}
          <span class="material-symbols-outlined text-xl text-(--ui-accent) transition-transform duration-(--motion-sheet) group-open:rotate-180" aria-hidden="true">expand_more</span>
        </summary>
        <p class="ui-body pb-4">{{ item.answer }}</p>
      </details>
    </section>
    <p class="ui-body px-1">Still need help? <router-link class="font-bold underline" :to="{ name: 'contact' }">Get in touch</router-link></p>
  </div>
</template>
