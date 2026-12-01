<template>
  <section
    v-if="rows.length || facts.length || pathwaySummaries.length || platformSummaries.length || profile?.Note || profile?.InformationURL"
    class="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-panel)] p-4 sm:p-5"
    aria-labelledby="accessibility-heading"
  >
    <div class="flex items-start gap-3">
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light">
        <span class="material-symbols-outlined text-[22px]" aria-hidden="true">accessible</span>
      </span>
      <div class="min-w-0">
        <h2 id="accessibility-heading" class="text-sm font-bold text-[var(--ui-text)] sm:text-base">Accessibility</h2>
        <p class="mt-1 text-sm text-[var(--ui-muted)]">Only details supplied by the data source are shown. Missing details are unreported.</p>
      </div>
    </div>

    <dl v-if="rows.length" class="mt-4 grid gap-2 sm:grid-cols-2">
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

    <dl v-if="facts.length" class="mt-3 grid gap-2 sm:grid-cols-2">
      <div
        v-for="fact in facts"
        :key="fact.label"
        class="rounded-xl bg-[var(--ui-subtle)] px-3 py-2.5 text-sm"
      >
        <dt class="font-semibold text-[var(--ui-muted)]">{{ fact.label }}</dt>
        <dd class="mt-1 font-bold text-[var(--ui-text)]">{{ fact.value }}</dd>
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
      v-if="profile?.InformationURL"
      :href="profile.InformationURL"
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
const STATUS_FIELDS = [
  ['MobilityImpairedAccess', 'Overall mobility access'],
  ['WheelchairAccess', 'Wheelchair access'],
  ['StepFreeAccess', 'Step-free access'],
  ['LiftFreeAccess', 'Access without a lift'],
  ['EscalatorFreeAccess', 'Access without an escalator'],
  ['ServicesUsuallyAccessible', 'Most services accessible'],
  ['LowFloor', 'Low-floor vehicle'],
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
      add('Boarding height', profile.BoardingHeight)
      add('Platform gap', profile.PlatformGap)
      add('Access width', profile.AccessAreaWidth)
      add('Access height', profile.AccessAreaHeight)
      add('Wheelchair turning space', profile.WheelchairTurningCircle)
      add('Assistance availability', profile.AssistanceAvailabilityCondition)
      add('Assistance needed', profile.AssistanceRequired)
      add('Boarding location', profile.AssistedBoardingLocation)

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
