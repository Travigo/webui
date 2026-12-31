<template>
  <div class="ui-page">
    <ErrorState
      icon="travel_explore"
      title="Page not found"
      message="This link may be out of date. You can search for a stop or station from the home page."
      :action-to="{ name: 'home' }"
    />
  </div>
</template>

<script>
import ErrorState from '@/components/ErrorState.vue'

export default {
  name: 'NotFound',
  components: { ErrorState }
}
</script>
