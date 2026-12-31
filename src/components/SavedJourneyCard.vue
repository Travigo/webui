<template>
  <router-link
    :to="{ name: 'journeys/view', params: { id: journeyIdentifier } }"
    class="group grid items-center transition-colors duration-(--motion-feedback) hover:bg-(--ui-subtle)"
    :class="compact
      ? 'min-h-[3.625rem] grid-cols-[2.5rem_minmax(0,1fr)_auto] gap-2 px-3 py-2.5 sm:gap-3 sm:px-5'
      : 'grid-cols-[3.25rem_minmax(0,1fr)_auto] gap-3 px-4 py-3 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:gap-4 sm:px-5 sm:py-4'"
  >
    <ServiceIcon
      v-if="journey?.Service"
      :class="compact ? 'h-9 w-10 overflow-hidden rounded-lg px-1 text-sm [&_span.w-full]:truncate' : 'h-13 min-w-13 rounded-xl text-base shadow-sm sm:h-14 sm:min-w-14'"
      :style="compact ? undefined : 'line-height: 52px'"
      :service="journey.Service"
      :short="journey.Service?.BrandDisplayMode === 'short'"
    />
    <span v-else :class="compact ? 'ui-icon size-9' : 'flex h-13 w-13 items-center justify-center rounded-xl bg-brand-blue text-white shadow-sm sm:h-14 sm:w-14'">
      <span class="material-symbols-outlined text-[25px]">route</span>
    </span>

    <span class="min-w-0">
      <span class="block font-bold leading-tight text-(--ui-text)" :class="compact ? 'wrap-anywhere text-sm sm:text-base' : 'truncate text-base'">
        {{ destination }}
      </span>
      <span v-if="origin" class="mt-0.5 block text-xs text-(--ui-muted)" :class="compact ? 'wrap-anywhere leading-tight' : 'truncate leading-snug sm:mt-1 sm:text-sm'">
        From {{ origin }}
      </span>
      <ServiceIcon
        v-if="journey?.Service && !compact"
        class="mt-1 h-5 max-w-full rounded-md px-1.5 text-[11px] leading-5 sm:h-6 sm:px-2 sm:text-sm sm:leading-6"
        style="line-height: 20px"
        :service="journey.Service"
        :short="false"
      />
    </span>

    <span class="flex shrink-0 items-center gap-1 text-right">
      <span v-if="departureTime" class="font-bold text-(--ui-text)" :class="compact ? 'text-base tabular-nums' : 'text-sm sm:text-base'">{{ departureTime }}</span>
      <span v-if="!compact" class="material-symbols-outlined text-xl text-(--ui-muted) transition-transform duration-(--motion-feedback) motion-safe:group-hover:translate-x-0.5 sm:text-2xl" aria-hidden="true">chevron_right</span>
    </span>
  </router-link>
</template>

<script>
import Pretty from '@/pretty'
import ServiceIcon from '@/components/ServiceIcon.vue'

export default {
  name: 'SavedJourneyCard',
  components: {
    ServiceIcon
  },
  props: {
    compact: Boolean,
    journey: {
      type: Object,
      required: true
    },
    savedObjectIdentifier: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      pretty: Pretty
    }
  },
  computed: {
    journeyIdentifier() {
      return this.journey.PrimaryIdentifier || this.journey.Identifier || this.savedObjectIdentifier
    },
    origin() {
      return this.journey.OriginDisplay || this.journey.Path?.[0]?.OriginStop?.PrimaryName || ''
    },
    destination() {
      return this.journey.DestinationDisplay || this.journey.Path?.[this.journey.Path?.length - 1]?.DestinationStop?.PrimaryName || 'Saved journey'
    },
    departureTime() {
      const time = this.journey.DepartureTime || this.journey.Path?.[0]?.OriginDepartureTime
      return time ? this.pretty.time(time, this.journey.DepartureTimezone) : ''
    }
  }
}
</script>
