<template>
  <IconButton icon="ios_share" :label="alert ? 'Share service update' : 'Share'" @click="sharePage({ alert, date })" />
</template>

<script setup>
import IconButton from '@/components/IconButton.vue'
import { sharePage } from '@/share.mjs'
defineProps({ alert: String, date: String })
</script>
