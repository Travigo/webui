<template>
  <Notice v-if="(this.stop?.Services || []).length == 0 && this.departures.length == 0" type="warning" class="m-3">
    No services run at this stop
  </Notice>
  <Notice v-else-if="this.departures.length == 0" type="warning" class="m-3">
    No upcoming {{ boardType }} at this stop
  </Notice>
  <div v-else-if="variant === 'compact'" class="divide-y divide-slate-100 dark:divide-slate-800">
    <div v-if="emptyTodayDateLabel" class="px-3 py-2">
      <div class="text-center text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        Today · {{ emptyTodayDateLabel }}
      </div>
      <Notice type="neutral" icon="event_busy" class="mt-2" role="status" aria-live="polite">
        Nothing running today
      </Notice>
    </div>
    <div v-for="(departure, index) in this.departures" v-bind:key="departure.OccurrenceIdentifier || `${departure.Journey?.PrimaryIdentifier}-${index}`">
      <div class="px-3 pt-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-600 sm:pt-3 dark:text-slate-300" v-if="this.departureDayChange(index)">
        {{ departureDayLabel(index) }}
      </div>

      <router-link
        class="grid min-h-11 min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2 transition hover:bg-slate-50 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:gap-3 sm:py-3 dark:hover:bg-slate-800/70"
        :class="{
          'opacity-70': isCancelled(departure)
        }"
        :to="{'name': 'journeys/view', params: {'id': departure.Journey.PrimaryIdentifier}, query: {'date': journeyRunDate(departure, index)}}"
        v-if="departure.Journey.PrimaryIdentifier !=''"
      >
        <ServiceIcon
          v-if="departure.Journey.Service!==undefined"
          class="h-10 min-w-10 rounded-lg text-sm shadow-sm max-sm:overflow-hidden max-sm:px-1 max-sm:[&_span.w-full]:truncate sm:h-12 sm:min-w-12 sm:rounded-xl sm:text-base sm:leading-[48px]"
          :service="departure.Journey.Service"
          :short="departure.Journey.Service?.BrandDisplayMode=='short'"
        />
        <div
          v-else
          class="flex h-10 min-w-10 items-center justify-center rounded-lg bg-brand-blue text-white shadow-sm sm:h-12 sm:min-w-12 sm:rounded-xl"
        >
          <span class="material-symbols-outlined text-[24px]">directions_bus</span>
        </div>

        <div class="min-w-0">
          <div class="flex min-w-0 items-center gap-1.5">
            <p class="text-[15px] font-bold leading-tight text-slate-950 max-sm:line-clamp-2 sm:truncate sm:text-base">
              {{ departure.DestinationDisplay }}
            </p>
            <JourneyAlertIndicator
              :alerts="alertsFor(departure)"
              :journey-title="departure.DestinationDisplay || 'Journey'"
            />
          </div>
          <div v-if="departure.Journey.Service?.ServiceName" class="mt-1 flex min-w-0 items-center gap-2">
            <ServiceIcon
              class="h-5 max-w-full rounded-md px-1.5 text-[11px] leading-5"
              style="line-height: 20px"
              :service="departure.Journey.Service"
              name-only
            />
          </div>
        </div>

        <div class="flex min-w-0 items-center gap-1 text-right sm:gap-2">
          <div>
            <div
              class="text-[15px] font-bold leading-tight tabular-nums"
              :class="boardTimeClass(departure) || 'text-slate-950 dark:text-slate-100'"
            >
              <span v-departure-time="departure" class="rounded-sm">{{ this.pretty.time(departure.Time, stop.Timezone) }}</span>
            </div>
            <div class="mt-1 inline-flex rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white" v-if="isCancelled(departure)">
              Cancelled
            </div>
            <template v-else>
              <div v-if="departure.Platform" class="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {{ departure.PlatformType === 'ACTUAL' ? 'Platform' : 'Est. platform' }} {{ departure.Platform }}
              </div>
              <div v-if="boardStatus(departure)" class="mt-0.5 text-xs" :class="boardTimeClass(departure) || 'text-slate-600 dark:text-slate-300'">{{ boardStatus(departure) }}</div>
            </template>
          </div>
          <span class="material-symbols-outlined text-lg text-slate-400">chevron_right</span>
        </div>
      </router-link>

      <div
        class="grid min-h-11 min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2.5 px-3 py-2 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:gap-3 sm:py-3"
        :class="{
          'opacity-70': isCancelled(departure)
        }"
        v-else
      >
        <ServiceIcon
          v-if="departure.Journey.Service!==undefined"
          class="h-10 min-w-10 rounded-lg text-sm shadow-sm max-sm:overflow-hidden max-sm:px-1 max-sm:[&_span.w-full]:truncate sm:h-12 sm:min-w-12 sm:rounded-xl sm:text-base sm:leading-[48px]"
          :service="departure.Journey.Service"
          :short="departure.Journey.Service?.BrandDisplayMode=='short'"
        />
        <div
          v-else
          class="flex h-10 min-w-10 items-center justify-center rounded-lg bg-brand-blue text-white shadow-sm sm:h-12 sm:min-w-12 sm:rounded-xl"
        >
          <span class="material-symbols-outlined text-[24px]">directions_bus</span>
        </div>

        <div class="min-w-0">
          <div class="flex min-w-0 items-center gap-1.5">
            <p class="text-[15px] font-bold leading-tight text-slate-950 max-sm:line-clamp-2 sm:truncate sm:text-base">
              {{ departure.DestinationDisplay }}
            </p>
            <JourneyAlertIndicator
              :alerts="alertsFor(departure)"
              :journey-title="departure.DestinationDisplay || 'Journey'"
            />
          </div>
          <ServiceIcon
            v-if="departure.Journey.Service!==undefined"
            class="mt-1 h-5 max-w-full rounded-md px-1.5 text-[11px] leading-5"
            style="line-height: 20px"
            :service="departure.Journey.Service"
            name-only
          />
        </div>

        <div class="min-w-0 text-right">
          <div
            class="text-[15px] font-bold leading-tight tabular-nums"
            :class="boardTimeClass(departure) || 'text-slate-950 dark:text-slate-100'"
          >
            <span v-departure-time="departure" class="rounded-sm">{{ this.pretty.time(departure.Time, stop.Timezone) }}</span>
          </div>
          <div class="mt-1 inline-flex rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white" v-if="isCancelled(departure)">
            Cancelled
          </div>
          <template v-else>
            <div v-if="departure.Platform" class="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              {{ departure.PlatformType === 'ACTUAL' ? 'Platform' : 'Est. platform' }} {{ departure.Platform }}
            </div>
            <div v-if="boardStatus(departure)" class="mt-0.5 text-xs" :class="boardTimeClass(departure) || 'text-slate-600 dark:text-slate-300'">{{ boardStatus(departure) }}</div>
          </template>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="mb-4 last:mb-0 " v-for="(departure, index) in this.departures" v-bind:key="departure.OccurrenceIdentifier || `${departure.Journey?.PrimaryIdentifier}-${index}`">
    <div class="block text-center text-xs mb-4 text-gray-400" v-if="this.departureDayChange(index)">
      {{ departureDayLabel(index) }}
    </div>
    <div class="flex">
      <router-link
          :to="{'name': 'services/view', params: {'id': departure.Journey.Service.PrimaryIdentifier}}"
          v-if="departure.Journey.Service!==undefined"
      >
        <ServiceIcon
          class="text-xl inline-block py-0 px-2 mr-2 h-11 min-w-[2.5rem]"
          style="line-height: 44px"
          :service="departure.Journey.Service"
          :short="departure.Journey.Service.BrandDisplayMode=='short'"
        />
      </router-link>
      <div class="flex-auto my-auto">
        <div>
          {{ departure.DestinationDisplay }}
        </div>
        <div class="text-xs">
          <router-link :to="{'name': 'operators/view', params: {'id': departure.Journey.Operator.PrimaryIdentifier}}" v-if="departure.Journey.Operator !== undefined">
            {{ departure.Journey.Operator.PrimaryName }}
          </router-link>
        </div>
      </div>
      <div class="my-auto text-right flex-shrink-0">
        <router-link 
          :to="{'name': 'journeys/view', params: {'id': departure.Journey.PrimaryIdentifier}, query: {'date': journeyRunDate(departure, index)}}"
          v-if="departure.Journey.PrimaryIdentifier !=''"
        >
          <DepartureTimeView :departure="departure" :stop="stop" />
        </router-link>
        <DepartureTimeView :departure="departure" :stop="stop" v-else />
      </div>
    </div>
  </div>
</template>


<script>
import ServiceIcon from '@/components/ServiceIcon.vue'
import DepartureTimeView from '@/components/Stops/DepartureTimeView.vue'
import DepartureTypeIcon from '@/components/DepartureTypeIcon.vue'
import JourneyAlertIndicator from '@/components/JourneyAlertIndicator.vue'
import Notice from '@/components/Notice.vue'
import axios from 'axios'
import API from '@/API'
import Pretty from '@/pretty'
import { DateTime } from 'luxon'

export default {
  directives: {
    departureTime: {
      updated(element, { value, oldValue, instance }) {
        if (!value.OccurrenceIdentifier || value.OccurrenceIdentifier !== oldValue?.OccurrenceIdentifier ||
            value.Time === oldValue.Time || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

        const timezone = instance.stop?.Timezone
        if (Pretty.time(value.Time, timezone) === Pretty.time(oldValue.Time, timezone)) return

        const tint = getComputedStyle(element).getPropertyValue('--ui-time-highlight').trim()
        element.animate?.([{ backgroundColor: tint }, { backgroundColor: 'transparent' }], {
          duration: 400,
          easing: 'ease-out'
        })
      }
    }
  },
  props: {
    stop: undefined,
    departures: undefined,
    variant: {
      type: String,
      default: 'default'
    },
    boardType: {
      type: String,
      default: 'departures'
    },
    boardReferenceTime: {
      type: [String, Number, Date],
      default: () => new Date()
    }
  },
  components: {
    ServiceIcon,
    DepartureTimeView,
    DepartureTypeIcon,
    JourneyAlertIndicator,
    Notice
  },
  data () {
    return {
      pretty: Pretty,
      journeyAlertsByIdentifier: {},
      journeyAlertsRequestKey: '',
      journeyAlertsLoadedAt: 0
    }
  },
  watch: {
    departures: {
      immediate: true,
      handler() {
        this.loadJourneyAlerts()
      }
    }
  },
  computed: {
    emptyTodayDateLabel() {
      if (!this.departures?.length) return ''

      const referenceDate = this.validDateTime(this.boardReferenceTime) || DateTime.now().setZone(this.boardTimezone)
      const today = DateTime.now().setZone(this.boardTimezone)
      if (!referenceDate.hasSame(today, 'day')) return ''

      const firstDepartureDate = this.normalisedDepartureDates[0]
      if (!firstDepartureDate || firstDepartureDate.startOf('day').toMillis() <= referenceDate.startOf('day').toMillis()) return ''

      return referenceDate.toFormat('cccc d LLL')
    },
    normalisedDepartureDates() {
      const referenceDate = this.validDateTime(this.boardReferenceTime) || DateTime.now().setZone(this.boardTimezone)
      let previousDate = null

      return (this.departures || []).map(departure => {
        const sourceDate = this.validDateTime(departure?.Time)
        if (departure?.OccurrenceIdentifier && sourceDate) {
          previousDate = sourceDate
          return sourceDate
        }
        const clockDate = sourceDate || referenceDate
        let date

        if (previousDate === null) {
          date = this.dateWithClock(referenceDate, clockDate)

          // A board opened late at night normally rolls into tomorrow when the
          // first departure's clock is substantially earlier than the request.
          if (date.toMillis() < referenceDate.toMillis() - (6 * 60 * 60 * 1000)) {
            date = date.plus({ days: 1 })
          }
        } else {
          date = this.dateWithClock(previousDate, clockDate)
          if (date.toMillis() < previousDate.toMillis() - 60000) {
            date = date.plus({ days: 1 })
          }
        }

        previousDate = date
        return date
      })
    },
    boardTimezone() {
      return this.stop?.Timezone || 'UTC'
    }
  },
  methods: {
    validDateTime(value) {
      let date

      if (DateTime.isDateTime(value)) {
        date = value
      } else if (value instanceof Date || typeof value === 'number') {
        date = DateTime.fromJSDate(value instanceof Date ? value : new Date(value))
      } else {
        date = DateTime.fromISO(String(value || ''))
      }

      return date.isValid ? date.setZone(this.boardTimezone) : null
    },
    dateWithClock(calendarDate, clockDate) {
      return calendarDate.set({
        hour: clockDate.hour,
        minute: clockDate.minute,
        second: clockDate.second,
        millisecond: 0
      })
    },
    isCancelled(departure) {
      return departure.Type == 'Cancelled'
    },
    isDelayed(departure) {
      // Estimated remains a legacy delay signal; newer board responses expose
      // Delayed after comparing the scheduled and realtime stop times.
      return departure.Delayed === true || departure.Type == 'Estimated'
    },
    boardStatus(departure) {
      if (this.isDelayed(departure)) return 'Delayed'
      if (departure.Type === 'RealtimeTracked') {
        return departure.Journey?.RealtimeJourney?.Reliability === 'LocationWithoutTrack' ? 'Live estimate' : 'Live'
      }
      return departure.Type === 'Scheduled' ? 'Scheduled' : ''
    },
    boardTimeClass(departure) {
      if (this.isCancelled(departure)) return 'ui-time-cancelled line-through decoration-2'
      const status = this.boardStatus(departure)
      if (status === 'Delayed' || status === 'Live estimate') return 'ui-time-delayed'
      if (status === 'Live') return 'ui-time-live'
      return ''
    },
    alertsFor(departure) {
      const seenAlertKeys = new Set()
      const alerts = []

      for (const identifier of this.journeyAlertIdentifiers(departure)) {
        for (const alert of this.journeyAlertsByIdentifier[identifier] || []) {
          const alertKey = alert.PrimaryIdentifier || `${alert.AlertType}|${alert.Title}|${alert.Text}`
          if (seenAlertKeys.has(alertKey)) {
            continue
          }

          seenAlertKeys.add(alertKey)
          alerts.push(alert)
        }
      }

      return alerts
    },
    journeyAlertIdentifiers(departure) {
      const journeyIdentifier = departure.Journey?.PrimaryIdentifier

      if (!journeyIdentifier) {
        return []
      }

      const journeyRunDate = this.journeyRunDate(departure, (this.departures || []).indexOf(departure))
      return [
        journeyIdentifier,
        `DAYINSTANCEOF:${journeyRunDate}:${journeyIdentifier}`
      ]
    },
    async loadJourneyAlerts() {
      const departures = this.departures || []
      const journeyIdentifiers = [...new Set(
        departures.flatMap(departure => this.journeyAlertIdentifiers(departure))
      )]
      const requestKey = journeyIdentifiers.slice().sort().join(',')

      if (requestKey === '') {
        this.journeyAlertsByIdentifier = {}
        this.journeyAlertsRequestKey = ''
        this.journeyAlertsLoadedAt = 0
        return
      }

      const cacheAge = Date.now() - this.journeyAlertsLoadedAt
      if (requestKey === this.journeyAlertsRequestKey && cacheAge < 180000) {
        return
      }

      this.journeyAlertsRequestKey = requestKey

      try {
        const response = await axios.get(
          // The API route matches Travigo identifiers as supplied; encoding the
          // colons leaves the identifier as a literal "%3A" to the matcher.
          `${API.URL}/core/service_alerts/matching/${journeyIdentifiers.join(',')}`,
          { params: { view: 'web' } }
        )

        if (this.journeyAlertsRequestKey !== requestKey) {
          return
        }

        const alertsByIdentifier = {}

        for (const alert of response.data || []) {
          for (const identifier of alert.MatchedIdentifiers || []) {
            if (identifier) {
              alertsByIdentifier[identifier] = [
                ...(alertsByIdentifier[identifier] || []),
                alert
              ]
            }
          }
        }

        this.journeyAlertsByIdentifier = alertsByIdentifier
        this.journeyAlertsLoadedAt = Date.now()
      } catch (error) {
        this.journeyAlertsByIdentifier = {}
        this.journeyAlertsLoadedAt = Date.now()
        console.log(error)
      }
    },
    departureDayChange(index) {
      const comparisonDateTime = index === 0
        ? (this.departures?.[index]?.OccurrenceIdentifier ? DateTime.now().setZone(this.boardTimezone) : (this.validDateTime(this.boardReferenceTime) || DateTime.now().setZone(this.boardTimezone)))
        : this.normalisedDepartureDates[index - 1]
      const currentDateTime = this.normalisedDepartureDates[index]

      return comparisonDateTime.toISODate() !== currentDateTime.toISODate()
    },
    departureDayLabel(index) {
      return this.normalisedDepartureDates[index]?.toFormat('cccc d LLL') || ''
    },
    journeyRunDate(departure, index = -1) {
      if (departure.ServiceDate) return departure.ServiceDate
      const resolvedIndex = index >= 0 ? index : (this.departures || []).indexOf(departure)
      const date = this.normalisedDepartureDates[resolvedIndex] || this.validDateTime(this.boardReferenceTime) || DateTime.now().setZone(this.boardTimezone)
      return date.toISODate()
    }
  }
}
</script>
