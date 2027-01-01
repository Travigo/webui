<template>
  <section
    v-if="rows.length || facts.length || pathwaySummaries.length || platformSummaries.length || profile?.Note || informationURL"
    class="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-panel)]"
    :class="compact ? 'p-3 sm:p-4' : 'p-4 sm:p-5'"
    aria-labelledby="accessibility-heading"
  >
    <div :class="compact ? 'flex items-center gap-2.5' : 'flex items-start gap-3'">
      <span class="flex shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light" :class="compact ? 'h-8 w-8' : 'h-10 w-10'">
        <span class="material-symbols-outlined" :class="compact ? 'text-[19px]' : 'text-[22px]'" aria-hidden="true">accessible</span>
      </span>
      <div class="min-w-0">
        <h2 id="accessibility-heading" class="font-bold text-[var(--ui-text)]" :class="compact ? 'text-sm' : 'text-sm sm:text-base'">Accessibility</h2>
        <p v-if="!compact" class="mt-1 text-sm text-[var(--ui-muted)]">Only details supplied by the data source are shown. Missing details are unreported.</p>
      </div>
    </div>

    <dl v-if="compact && summaryRows.length" class="mt-3 flex flex-wrap gap-1.5">
      <div v-for="row in summaryRows" :key="row.key" class="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-subtle)] px-2.5 py-1.5 text-xs">
        <dt class="font-semibold text-[var(--ui-muted)]">{{ compactLabel(row) }}</dt>
        <dd class="rounded-full px-2 py-0.5 font-bold" :class="statusClasses(row.status)">{{ statusLabel(row.status) }}</dd>
      </div>
    </dl>

    <details v-if="compact && (detailRows.length || facts.length)" class="mt-2.5 border-t border-[var(--ui-border)] pt-2.5">
      <summary class="min-h-8 cursor-pointer text-xs font-semibold text-brand-blue dark:text-brand-blue-light">
        More accessibility details<span v-if="detailCount"> ({{ detailCount }})</span>
      </summary>
      <dl v-if="detailRows.length" class="mt-2 grid gap-2 sm:grid-cols-2">
        <div v-for="row in detailRows" :key="row.key" class="flex items-center justify-between gap-3 rounded-lg bg-[var(--ui-subtle)] px-3 py-2 text-sm">
          <dt class="font-semibold text-[var(--ui-muted)]">{{ row.label }}</dt>
          <dd class="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" :class="statusClasses(row.status)">{{ statusLabel(row.status) }}</dd>
        </div>
      </dl>
      <dl v-if="facts.length" class="mt-2 grid gap-2 sm:grid-cols-2">
        <div v-for="fact in facts" :key="fact.label" class="rounded-lg bg-[var(--ui-subtle)] px-3 py-2 text-sm">
          <dt class="font-semibold text-[var(--ui-muted)]">{{ fact.label }}</dt>
          <dd class="mt-1 whitespace-pre-line font-bold text-[var(--ui-text)]">{{ fact.value }}</dd>
        </div>
      </dl>
    </details>

    <dl v-if="!compact && rows.length" class="mt-4 grid gap-2 sm:grid-cols-2">
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex items-center justify-between gap-3 rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm"
      >
        <dt class="font-semibold text-[var(--ui-muted)]">{{ row.label }}</dt>
        <dd class="shrink-0 rounded-full px-2.5 py-1 text-xs font-bold" :class="statusClasses(row.status)">
          {{ statusLabel(row.status) }}
        </dd>
      </div>
    </dl>

    <dl v-if="!compact && facts.length" class="mt-3 grid gap-2 sm:grid-cols-2">
      <div
        v-for="fact in facts"
        :key="fact.label"
        class="rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm"
      >
        <dt class="font-semibold text-[var(--ui-muted)]">{{ fact.label }}</dt>
        <dd class="mt-1 whitespace-pre-line font-bold text-[var(--ui-text)]">{{ fact.value }}</dd>
      </div>
    </dl>

    <div v-if="platformSummaries.length" class="mt-4">
      <h3 class="text-sm font-bold text-[var(--ui-text)]">Platform access</h3>
      <ul class="mt-2 space-y-2">
        <li
          v-for="platform in platformSummaries"
          :key="platform.key"
          class="rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm"
        >
          <p class="font-semibold text-[var(--ui-text)]">{{ platform.label }}</p>
          <ul class="mt-2 flex flex-wrap gap-2">
            <li
              v-for="status in platform.statuses"
              :key="status.key"
              class="rounded-full px-2.5 py-1 text-xs font-bold"
              :class="statusClasses(status.value)"
            >
              {{ status.label }}: {{ statusLabel(status.value) }}
            </li>
          </ul>
        </li>
      </ul>
    </div>

    <div v-if="pathwaySummaries.length" class="mt-4">
      <h3 class="text-sm font-bold text-[var(--ui-text)]">Station pathways</h3>
      <ul class="mt-2 flex flex-wrap gap-2">
        <li
          v-for="pathway in pathwaySummaries"
          :key="pathway.mode"
          class="rounded-full bg-brand-blue/10 px-2.5 py-1 text-xs font-bold text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light"
        >
          {{ pathway.label }}: {{ pathway.count }}
        </li>
      </ul>
      <ul v-if="pathwayDirections.length" class="mt-3 space-y-2">
        <li
          v-for="direction in pathwayDirections"
          :key="direction.key"
          class="rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm"
        >
          <span class="font-semibold text-[var(--ui-muted)]">{{ direction.label }}</span>
          <p class="mt-1 text-[var(--ui-text)]">{{ direction.text }}</p>
        </li>
      </ul>
      <p class="mt-2 text-xs text-[var(--ui-muted)]">These are individual connections; their presence does not confirm an accessible route between every entrance and platform.</p>
    </div>

    <p v-if="profile?.Note" class="mt-4 rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm leading-relaxed text-[var(--ui-text)]">
      {{ profile.Note }}
    </p>
    <a
      v-if="informationURL"
      :href="informationURL"
      target="_blank"
      rel="noopener noreferrer"
      class="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brand-blue underline dark:text-brand-blue-light"
    >
      More accessibility information
      <span class="material-symbols-outlined text-[17px]" aria-hidden="true">open_in_new</span>
    </a>
  </section>
</template>

<script>
import { assistanceHours } from './assistanceTimes.mjs'

// NaPTAN and TransXChange supply decimal lengths in metres and weights
// in kilograms. Preserve precision and leave already labelled values alone.
function measurement(value, unit) {
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ? `${value} ${unit}` : value
}

const STATUS_FIELDS = [
  ['MobilityImpairedAccess', 'Overall mobility access'],
  ['WheelchairAccess', 'Wheelchair access'],
  ['StepFreeAccess', 'Step-free access'],
  ['LiftFreeAccess', 'Access without a lift'],
  ['EscalatorFreeAccess', 'Access without an escalator'],
  ['ServicesUsuallyAccessible', 'Most services accessible'],
  ['LowFloor', 'Low-floor vehicle'],
  ['HighFloor', 'High-floor vehicle'],
  ['Ramp', 'Boarding ramp'],
  ['Hoist', 'Wheelchair hoist'],
  ['AssistanceAvailable', 'Assistance available'],
  ['AudioInformation', 'Audio information'],
  ['AudioForHearingImpaired', 'Audio information for hearing-impaired passengers'],
  ['VisualInformation', 'Visual information'],
  ['VisualForVisuallyImpaired', 'Visual information for visually-impaired passengers'],
  ['TactileGuidance', 'Tactile guidance'],
  ['LargePrintInformation', 'Large-print information'],
  ['GuideDogsAllowed', 'Guide dogs allowed'],
  ['AutomaticDoors', 'Automatic doors']
]

const BOARDING_LABELS = {
  levelAccess: 'Level access',
  stepNegotiation: 'Assistance with steps',
  rampRequired: 'Ramp required',
  hoistRequired: 'Hoist required',
  boardAtAnyDoor: 'Any door',
  boardOnlyAtSpecifiedPositions: 'Specified positions only',
  unknown: 'Unknown'
}

const MOBILITY_LABELS = {
  wheelchair: 'Wheelchair',
  assistedWheelchair: 'Assisted wheelchair',
  motorizedWheelchair: 'Powered wheelchair',
  mobilityScooter: 'Mobility scooter',
  roadMobilityScooter: 'Road mobility scooter',
  walkingFrame: 'Walking frame',
  restrictedMobility: 'Restricted mobility',
  otherMobilityNeed: 'Other mobility need',
  guideDog: 'Guide dog',
  normal: 'Standard access'
}

const PATHWAY_LABELS = {
  walkway: 'Walkways',
  stairs: 'Stairs',
  moving_sidewalk: 'Moving walkways',
  escalator: 'Escalators',
  elevator: 'Elevators',
  fare_gate: 'Fare gates',
  exit_gate: 'Exit gates'
}

export default {
  name: 'AccessibilityInformation',
  props: {
    profile: {
      type: Object,
      default: null
    },
    compact: {
      type: Boolean,
      default: false
    },
    legacyWheelchairStatus: {
      type: [String, Number],
      default: ''
    },
    pathways: {
      type: Array,
      default: () => []
    },
    platforms: {
      type: Array,
      default: () => []
    }
  },
  computed: {
    rows() {
      const profile = this.profile || {}
      const rows = STATUS_FIELDS
        .map(([key, label]) => ({ key, label, status: profile[key] }))
        .filter(row => row.status)

      if (!profile.WheelchairAccess) {
        const legacyStatus = String(this.legacyWheelchairStatus)
        if (legacyStatus === '1' || legacyStatus === 'yes') rows.push({ key: 'WheelchairAccess', label: 'Wheelchair access', status: 'yes' })
        if (legacyStatus === '2' || legacyStatus === 'no') rows.push({ key: 'WheelchairAccess', label: 'Wheelchair access', status: 'no' })
      }

      return rows
    },
    summaryRows() {
      const priorities = ['WheelchairAccess', 'StepFreeAccess', 'MobilityImpairedAccess']
      return priorities.map(key => this.rows.find(row => row.key === key)).filter(Boolean)
    },
    detailRows() {
      const summaryKeys = new Set(this.summaryRows.map(row => row.key))
      return this.rows.filter(row => !summaryKeys.has(row.key))
    },
    detailCount() {
      return this.detailRows.length + this.facts.length
    },
    informationURL() {
      if (!this.profile?.InformationURL) return ''
      try {
        const url = new URL(this.profile.InformationURL)
        return ['https:', 'http:'].includes(url.protocol) ? url.href : ''
      } catch {
        return ''
      }
    },
    facts() {
      const profile = this.profile || {}
      const facts = []
      const add = (label, value) => {
        if (value !== '' && value !== null && value !== undefined) facts.push({ label, value })
      }

      if (profile.WheelchairAreas !== null && profile.WheelchairAreas !== undefined) {
        add('Wheelchair areas', String(profile.WheelchairAreas))
      }
      if (profile.WheelchairBookingRequired !== null && profile.WheelchairBookingRequired !== undefined) {
        add('Wheelchair booking', profile.WheelchairBookingRequired ? 'Required' : 'Not required')
      }
      if (profile.NumberOfSteps !== null && profile.NumberOfSteps !== undefined) {
        add('Steps to board', String(profile.NumberOfSteps))
      }
      add('Boarding height', measurement(profile.BoardingHeight, 'm'))
      add('Platform gap', measurement(profile.PlatformGap, 'm'))
      add('Access width', measurement(profile.AccessAreaWidth, 'm'))
      add('Access height', measurement(profile.AccessAreaHeight, 'm'))
      add('Wheelchair turning space', measurement(profile.WheelchairTurningCircle, 'm'))
      add('Hoist operating radius', measurement(profile.HoistOperatingRadius, 'm'))
      add('Ramp capacity', measurement(profile.RampBearingCapacity, 'kg'))
      add('Suitable for', profile.SuitableFor?.map(item => MOBILITY_LABELS[item] || item).join(', '))
      if (profile.AssistanceAvailable !== 'no') {
        add('Assistance availability', profile.AssistanceAvailabilityCondition)
        add('Assistance hours', assistanceHours(profile.AssistanceTimes).join('\n'))
        add('Assistance booking phone', profile.AssistanceBookingPhoneNumber)
        add('Assistance operator code', profile.AssistanceOperatorRef)
      }
      add('Assistance needed', BOARDING_LABELS[profile.AssistanceRequired] || profile.AssistanceRequired)
      add('Boarding location', BOARDING_LABELS[profile.AssistedBoardingLocation] || profile.AssistedBoardingLocation)

      return facts
    },
    pathwaySummaries() {
      const counts = new Map()
      for (const pathway of this.pathways || []) {
        const mode = pathway?.Mode || ''
        if (!mode) continue
        counts.set(mode, (counts.get(mode) || 0) + 1)
      }

      return [...counts.entries()]
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([mode, count]) => ({ mode, label: PATHWAY_LABELS[mode] || mode, count }))
    },
    platformSummaries() {
      const fields = [
        ['WheelchairAccess', 'Wheelchair'],
        ['StepFreeAccess', 'Step-free'],
        ['LiftFreeAccess', 'Lift-free']
      ]
      return (this.platforms || [])
        .map((platform, index) => {
          const profile = platform?.Accessibility || {}
          const statuses = fields
            .filter(([key]) => profile[key])
            .map(([key, label]) => ({ key, label, value: profile[key] }))
          return {
            key: platform?.PrimaryIdentifier || index,
            label: platform?.PrimaryName || platform?.PrimaryIdentifier || `Platform ${index + 1}`,
            statuses
          }
        })
        .filter(platform => platform.statuses.length)
    },
    pathwayDirections() {
      const directions = []
      for (const [index, pathway] of (this.pathways || []).entries()) {
        const label = PATHWAY_LABELS[pathway?.Mode] || pathway?.Mode || 'Pathway'
        if (pathway?.SignpostedAs) {
          directions.push({
            key: `${pathway.Identifier || index}-forward`,
            label: `${label} signage`,
            text: pathway.SignpostedAs
          })
        }
        if (pathway?.ReversedSignpostedAs) {
          directions.push({
            key: `${pathway.Identifier || index}-reverse`,
            label: `${label} return signage`,
            text: pathway.ReversedSignpostedAs
          })
        }
      }
      return directions
    }
  },
  methods: {
    compactLabel(row) {
      return {
        WheelchairAccess: 'Wheelchair',
        StepFreeAccess: 'Step-free',
        MobilityImpairedAccess: 'Mobility'
      }[row.key] || row.label
    },
    statusLabel(status) {
      return {
        yes: 'Available',
        no: 'Not available',
        partial: 'Partly available',
        unknown: 'Unknown',
        not_applicable: 'Not applicable'
      }[status] || status
    },
    statusClasses(status) {
      return {
        yes: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
        no: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
        partial: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
        unknown: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
        not_applicable: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
      }[status] || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
    }
  }
}
</script>
