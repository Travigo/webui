<script setup>
import PageHeader from '@/components/PageHeader.vue'
</script>

<template>
  <div class="ui-page">
    <PageHeader title="Contact" subtitle="Questions or feedback about Travigo? Get in touch by email." icon="mail">
      <a href="mailto:aaron@travigo.app" class="ui-button-secondary">
        aaron@travigo.app
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
      </a>
    </PageHeader>
  </div>
</template>
