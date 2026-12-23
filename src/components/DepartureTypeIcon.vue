<template>
  <span class="text-xs text-orange-500 material-symbols-outlined" v-if="this.journeyDepartureType == 'RealtimeTrackedUnreliable'">
    rss_feed
  </span>
  <span class="text-xs text-green-700 material-symbols-outlined" v-else-if="this.journeyDepartureType == 'RealtimeTracked'">
    rss_feed
  </span>
  <span class="text-xs ui-time-live material-symbols-outlined" v-else-if="this.journeyDepartureType == 'LiveEstimate'" title="Live estimate" aria-label="Live estimate">
    rss_feed
  </span>
  <span class="text-xs text-gray-600 dark:text-gray-400 material-symbols-outlined" v-else-if="this.journeyDepartureType == 'Scheduled'">
    schedule
  </span>
  <span
    class="text-xs text-amber-600 dark:text-amber-300 material-symbols-outlined"
    v-else-if="this.journeyDepartureType == 'Delayed'"
    title="Delayed"
    aria-label="Delayed"
  >
    warning_amber
  </span>
  <span class="text-xs text-red-500 material-symbols-outlined" v-else-if="this.journeyDepartureType == 'Cancelled'">
    warning
  </span>
</template>

<script>
import { liveInfo } from '@/trip.mjs'
import { boardDepartureStatus } from './Stops/boardTime.mjs'

export default {
  props: {
    journey: {},
    now: Number,
    departure: {}
  },

  computed: {
    journeyDepartureType() {
      if (this.journey !== undefined) {
        if (this.journey.RealtimeJourney?.Cancelled) return 'Cancelled'
        if (!liveInfo(this.journey.RealtimeJourney, this.now || Date.now()).live) return 'Scheduled'
        if (this.journey.RealtimeJourney !== undefined && this.journey.RealtimeJourney !== null 
             && this.journey.RealtimeJourney?.Reliability == 'LocationWithoutTrack'
             && this.journey.RealtimeJourney.ActivelyTracked) {
          return 'RealtimeTrackedUnreliable'
        } else if (this.journey.RealtimeJourney !== undefined && this.journey.RealtimeJourney !== null && this.journey.RealtimeJourney.ActivelyTracked) {
          return 'RealtimeTracked'
        } else {
          return 'Scheduled'
        }
      } else if (this.departure !== undefined) {
        const { label } = boardDepartureStatus(this.departure, liveInfo(this.departure.Journey?.RealtimeJourney, this.now || Date.now()).live)
        return { Cancelled: 'Cancelled', Delayed: 'Delayed', Live: 'RealtimeTracked',
          'Live estimate': 'LiveEstimate', Scheduled: 'Scheduled' }[label]
      } else {
        return 'Scheduled'
      }
    }
  }
}
</script>
