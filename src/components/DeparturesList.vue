<template>
  <Notice v-if="(this.stop?.Services || []).length == 0 && this.departures.length == 0" type="warning" class="m-3">
    No services run at this stop
  </Notice>
  <Notice v-else-if="this.departures.length == 0" type="warning" class="m-3">
    No upcoming {{ boardType }} at this stop
  </Notice>
  <div v-else-if="variant === 'compact'" class="ui-board-reveal divide-y divide-slate-100 dark:divide-slate-800">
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

      <component
        :is="departure.Journey.PrimaryIdentifier ? 'router-link' : 'div'"
        :to="departure.Journey.PrimaryIdentifier ? { name: 'journeys/view', params: { id: departure.Journey.PrimaryIdentifier }, query: journeyQuery(departure, index) } : undefined"
        class="grid min-w-0 scroll-mt-36 scroll-mb-24 grid-cols-[2.5rem_minmax(0,1fr)_auto_4rem] items-center gap-2 px-3 py-2.5 transition-colors duration-(--motion-feedback) max-[359px]:gap-1 max-[359px]:px-2 sm:grid-cols-[3rem_minmax(0,1fr)_auto_5rem] sm:gap-4 sm:px-4 sm:py-3"
        :class="{ 'group/board hover:bg-slate-50 active:bg-brand-blue/10 dark:hover:bg-slate-800/70 dark:active:bg-brand-blue/20': departure.Journey.PrimaryIdentifier }"
      >
        <ServiceIcon
          v-if="departure.Journey.Service?.ServiceName || departure.Journey.Service?.BrandIcon"
          class="transition-transform duration-(--motion-feedback) motion-safe:group-active/board:scale-95 motion-safe:group-hover/board:-translate-y-0.5 h-10 min-w-10 rounded-lg text-sm shadow-sm max-sm:overflow-hidden max-sm:px-1 max-sm:[&_span.w-full]:truncate sm:h-12 sm:min-w-12 sm:rounded-xl sm:text-base sm:leading-[48px]"
          :service="departure.Journey.Service"
          :short="departure.Journey.Service?.BrandDisplayMode=='short'"
        />
        <div
          v-else
          class="transition-transform duration-(--motion-feedback) motion-safe:group-active/board:scale-95 motion-safe:group-hover/board:-translate-y-0.5 flex h-10 min-w-10 items-center justify-center rounded-lg bg-brand-blue text-white shadow-sm sm:h-12 sm:min-w-12 sm:rounded-xl"
        >
          <span class="material-symbols-outlined text-[24px]">directions_bus</span>
        </div>

        <div class="min-w-0">
          <div class="flex min-w-0 items-center gap-1.5">
            <p class="text-[15px] font-bold leading-tight text-slate-950 wrap-anywhere sm:text-base">
              {{ departure.DestinationDisplay }}
            </p>
            <JourneyAlertIndicator
              :alerts="alertsFor(departure)"
              :journey-title="departure.DestinationDisplay || 'Journey'"
            />
          </div>
          <div v-if="departure.Journey.Service?.ServiceName || oldUpdate(departure)" class="mt-1 flex min-w-0 items-center gap-1 text-xs text-(--ui-muted)">
            <span class="truncate">{{ departure.Journey.Service?.ServiceName }}</span>
            <span v-if="oldUpdate(departure)" class="inline-flex shrink-0 items-center text-amber-700 dark:text-amber-300" :title="oldUpdate(departure)">
              <span aria-hidden="true" class="material-symbols-outlined text-[14px]">history</span>
              <span class="sr-only">{{ oldUpdate(departure) }}</span>
            </span>
          </div>
        </div>

        <div v-board-change:platform="departure" class="rounded-lg text-center">
          <div v-if="departure.Platform && !isCancelled(departure)" class="w-14 rounded-lg bg-(--ui-subtle) px-1.5 py-1 text-(--ui-text) wrap-anywhere">
            <div class="text-[10px] font-semibold leading-tight text-(--ui-muted)">
              {{ departure.PlatformType === 'ACTUAL' ? 'Plat.' : 'Est. plat.' }}
            </div>
            <div class="text-sm font-bold leading-tight tabular-nums">{{ departure.Platform }}</div>
          </div>
        </div>

        <div class="text-right tabular-nums">
          <div class="text-lg font-bold leading-tight sm:text-xl" :class="boardTimeClass(departure) || 'text-(--ui-text)'">
            <span v-board-change:time="departure" class="rounded-sm">{{ pretty.time(departure.Time, stop.Timezone) }}</span>
          </div>
          <div v-if="isCancelled(departure)" class="ui-time-cancelled mt-1 text-xs font-bold">Cancelled</div>
          <div v-else-if="countdowns[index] || boardStatus(departure)" class="mt-1 text-xs font-semibold text-(--ui-muted)">
            {{ countdowns[index] }}
            <div v-if="boardStatus(departure)" class="text-[11px] font-medium" :class="boardTimeClass(departure)" :title="boardStatus(departure) === 'Live estimate' ? 'Estimated from live vehicle location; the time may change.' : undefined">{{ boardStatus(departure) }}</div>
          </div>
        </div>
      </component>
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
          <span v-if="oldUpdate(departure)" class="inline-flex items-center text-amber-700 dark:text-amber-300" :title="oldUpdate(departure)">
            <span aria-hidden="true" class="material-symbols-outlined text-[14px]">history</span>
            <span class="sr-only">{{ oldUpdate(departure) }}</span>
          </span>
        </div>
        <div class="text-xs">
          <router-link :to="{'name': 'operators/view', params: {'id': departure.Journey.Operator.PrimaryIdentifier}}" v-if="departure.Journey.Operator !== undefined">
            {{ departure.Journey.Operator.PrimaryName }}
          </router-link>
        </div>
      </div>
      <div class="my-auto text-right flex-shrink-0">
        <router-link 
          :to="{'name': 'journeys/view', params: {'id': departure.Journey.PrimaryIdentifier}, query: journeyQuery(departure, index)}"
          v-if="departure.Journey.PrimaryIdentifier !=''"
        >
          <DepartureTimeView :now="now" :departure="departure" :stop="stop" />
        </router-link>
        <DepartureTimeView :now="now" :departure="departure" :stop="stop" v-else />
      </div>
    </div>
  </div>
</template>


<script>
import { liveInfo } from '@/trip.mjs'
import ServiceIcon from '@/components/ServiceIcon.vue'
import DepartureTimeView from '@/components/Stops/DepartureTimeView.vue'
import { boardCountdown, boardDepartureStatus } from './Stops/boardTime.mjs'
import JourneyAlertIndicator from '@/components/JourneyAlertIndicator.vue'
import Notice from '@/components/Notice.vue'
import axios from 'axios'
import API from '@/API'
import { getMatchingServiceAlerts } from '@/serviceAlerts'
import Pretty from '@/pretty'
import { DateTime } from 'luxon'

export default {
  directives: {
    boardChange: {
      updated(element, { value, oldValue, instance, arg }) {
        if (!value.OccurrenceIdentifier || value.OccurrenceIdentifier !== oldValue?.OccurrenceIdentifier) return

        const timezone = instance.stop?.Timezone
        if (arg === 'time') {
          if (value.Time === oldValue.Time || Pretty.time(value.Time, timezone) === Pretty.time(oldValue.Time, timezone)) return
        } else if (value.Platform === oldValue.Platform && value.PlatformType === oldValue.PlatformType) return

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const tint = getComputedStyle(element).getPropertyValue('--ui-time-highlight').trim()
        element.animate?.([{ backgroundColor: tint, boxShadow: `0 0 0 3px ${tint}` }, { backgroundColor: 'transparent', boxShadow: '0 0 0 0 transparent' }], {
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
    now: Number,
    boardReferenceTime: {
      type: [String, Number, Date],
      default: () => new Date()
    }
  },
  components: {
    ServiceIcon,
    DepartureTimeView,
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
    countdowns() {
      if (!this.now) return []
      return this.normalisedDepartureDates.map((time, index) =>
        this.departures[index].Time ? boardCountdown(time.toMillis(), this.now) : ''
      )
    },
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
    boardStatus(departure) {
      const status = boardDepartureStatus(departure, this.boardInfo(departure).live)
      if (status.label === 'Scheduled') return ''
      return status.label || (departure.Type === 'Estimated' ? 'Estimate' : '')
    },
    boardInfo(departure) {
      return liveInfo(departure.Type === 'Scheduled' ? null : departure.Journey?.RealtimeJourney, this.now || Date.now())
    },
    oldUpdate(departure) {
      if (this.isCancelled(departure)) return ''
      const info = this.boardInfo(departure)
      return info.timestamp && !info.live ? info.label : ''
    },
    boardTimeClass(departure) {
      return boardDepartureStatus(departure, this.boardInfo(departure).live).timeClass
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
        const alerts = await getMatchingServiceAlerts(journeyIdentifiers)

        if (this.journeyAlertsRequestKey !== requestKey) {
          return
        }

        const alertsByIdentifier = {}

        for (const alert of alerts) {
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
    journeyQuery(departure, index) {
      const arrival = this.boardType === 'arrivals'
      return {
        date: this.journeyRunDate(departure, index),
        [arrival ? 'to' : 'from']: this.stop?.PrimaryIdentifier,
        [arrival ? 'alight' : 'board']: departure.JourneyStopIndex
      }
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
