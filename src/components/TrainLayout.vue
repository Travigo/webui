<template>
  <section v-if="normalisedCarriages.length" class="mt-2 min-w-0 space-y-4" aria-label="Train formation">
    <div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-base font-bold text-(--ui-text)">{{ formationSummary }}</h3>
        <span v-if="layoutStatus" class="rounded-full px-2 py-1 text-xs font-semibold" :class="layoutStatus.classes">
          {{ layoutStatus.label }} overall
        </span>
      </div>
      <p v-if="formationDetails" class="mt-0.5 text-sm text-(--ui-muted)">{{ formationDetails }}</p>
    </div>

    <section v-for="unit in normalisedUnits" :key="unit.key" class="min-w-0">
      <h4 v-if="unit.label" class="mb-1 flex flex-wrap items-baseline gap-x-2 text-sm">
        <span class="font-semibold tabular-nums text-(--ui-text)">{{ unit.label }}</span>
        <span class="text-(--ui-muted)">{{ unit.model }}</span>
      </h4>
      <div class="-mx-1 overflow-x-auto p-1">
        <ol class="flex min-w-max items-stretch gap-1" :aria-label="unit.label || 'Coaches'">
          <li v-for="carriage in unit.carriages" :key="carriage.key" class="relative flex shrink-0">
            <span v-if="!carriage.startsTrain" class="absolute top-1/2 -left-1 h-2 w-1 -translate-y-1/2 bg-slate-300 dark:bg-slate-600" aria-hidden="true"></span>
            <button
              type="button"
              class="flex min-h-16 w-[4.25rem] flex-col items-center gap-1 border px-1 py-2 sm:w-20 text-center transition hover:border-brand-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
              :class="[carriageShapeClasses(carriage), carriage.occupancyClasses, carriage.isPowerCar || !unit.hasExtras ? 'justify-center' : 'justify-start']"
              :title="carriageTitle(carriage)"
              :aria-label="carriageTitle(carriage)"
              aria-haspopup="dialog"
              @click="openCarriageModal(carriage)"
            >
              <template v-if="carriage.isPowerCar">
                <span class="material-symbols-outlined text-xl text-(--ui-muted)" aria-hidden="true">electric_bolt</span>
                <span class="text-xs font-semibold text-(--ui-text)">Power car</span>
              </template>
              <template v-else>
                <span
                  class="max-w-full font-bold tabular-nums text-(--ui-text) wrap-anywhere"
                  :class="carriage.shortLabel.length > 3 ? 'text-sm leading-tight' : 'text-xl leading-6'"
                >{{ carriage.shortLabel }}</span>
                <span v-if="carriage.hasOccupancy" class="text-xs leading-4 font-semibold tracking-tight" :class="carriage.occupancyTextClass">{{ carriage.occupancyLabel }}</span>
                <span v-if="carriage.features.length" class="flex flex-wrap items-center justify-center gap-1 text-(--ui-text)">
                  <span v-for="feature in carriage.features" :key="feature.key" class="inline-flex items-center" :title="feature.label">
                    <span v-if="feature.text" class="text-xs font-bold">{{ feature.text }}</span>
                    <span v-else class="material-symbols-outlined text-[16px] leading-none">{{ feature.icon }}</span>
                  </span>
                </span>
              </template>
            </button>
          </li>
        </ol>
      </div>
      <div v-if="unit.toilets.length" class="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-(--ui-muted)">
        <span v-for="facility in unit.toilets" :key="facility.key" class="inline-flex min-w-0 items-center gap-1 wrap-anywhere">
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">{{ facility.icon }}</span>
          {{ facility.label }} · {{ facility.coaches.length === 1 ? 'Coach' : 'Coaches' }}
          <strong class="font-semibold text-(--ui-text)">{{ facility.coaches.join(', ') }}</strong>
        </span>
      </div>
    </section>
  </section>

  <Modal
    v-model:open="carriageModalOpen"
    :title="selectedCarriage?.label || 'Coach details'"
    :subtitle="selectedCarriageSubtitle"
    icon="train"
    close-label="Close coach details"
  >
    <div v-if="selectedCarriage" class="space-y-4">
      <section
        v-if="selectedCarriage.hasOccupancy"
        class="flex items-center justify-between rounded-xl px-3 py-2"
        :class="selectedCarriage.occupancyClasses"
      >
        <p class="text-sm text-(--ui-text)">Occupancy</p>
        <p class="text-sm font-bold" :class="selectedCarriage.occupancyTextClass">{{ selectedCarriage.occupancyLabel }}</p>
      </section>

      <section v-if="selectedFacilities.length" class="space-y-2">
        <h3 class="text-sm font-bold text-(--ui-text)">Facilities</h3>
        <ul class="flex flex-wrap gap-x-4 gap-y-2">
          <li v-for="feature in selectedFacilities" :key="feature.key" class="flex items-center gap-1.5 text-sm">
            <span class="inline-flex items-center text-brand-blue dark:text-brand-blue-light" aria-hidden="true">
              <span v-if="feature.text" class="text-xs font-bold">{{ feature.text }}</span>
              <span v-else class="material-symbols-outlined text-[18px]">{{ feature.icon }}</span>
            </span>
            {{ feature.label }}
          </li>
        </ul>
      </section>

      <section v-for="group in detailGroups" :key="group.title">
        <h3 class="text-sm font-bold text-(--ui-text)">{{ group.title }}</h3>
        <dl class="mt-1 divide-y divide-(--ui-divider) text-sm">
          <div v-for="detail in group.items" :key="detail.label" class="flex justify-between gap-3 py-2">
            <dt class="shrink-0 text-(--ui-muted)">{{ detail.label }}</dt>
            <dd class="text-right font-semibold text-(--ui-text) wrap-anywhere">{{ detail.value }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </Modal>
</template>

<script>
import Pretty from '@/pretty'
import Modal from '@/components/Modal.vue'

export default {
  name: 'TrainLayout',
  components: {
    Modal
  },
  props: {
    carriages: {
      type: Array,
      default: () => []
    },
    trains: {
      type: Array,
      default: () => []
    }
  },
  data() {
    return {
      pretty: Pretty,
      carriageModalOpen: false,
      selectedCarriage: null
    }
  },
  computed: {
    orderedTrains() {
      if (this.trains.length === 0) {
        return this.carriages.length > 0
          ? [{ ID: '', Position: 1, Carriages: this.carriages }]
          : []
      }

      return [...this.trains]
        .sort((first, second) => {
          return (first.Position || first.AllocationSequence || 0) -
            (second.Position || second.AllocationSequence || 0)
        })
        .map(train => {
          const carriages = [...(train.Carriages || [])].sort((first, second) => {
            return (first.VehiclePosition || 0) - (second.VehiclePosition || 0)
          })
          let passengerNumber = 0
          const numberedCarriages = carriages.map(carriage => {
            const displayPassengerNumber = this.countsAsPassengerCarriage(carriage)
              ? passengerNumber++
              : null

            return {
              ...carriage,
              displayPassengerNumber
            }
          })

          return {
            ...train,
            Carriages: train.Reversed ? numberedCarriages.reverse() : numberedCarriages
          }
        })
    },
    normalisedCarriages() {
      let visualIndex = 0
      let passengerIndex = 0

      return this.orderedTrains.flatMap((train, trainIndex) => {
        return (train.Carriages || []).map((carriage, carriageIndex) => {
          const isPowerCar = this.isPowerCarriage(carriage)
          const isPassengerCarriage = this.countsAsPassengerCarriage(carriage)
          const occupancy = this.normaliseOccupancy(carriage.Occupancy)
          const label = String(this.coachLabel(carriage, carriage.displayPassengerNumber ?? passengerIndex))
          const normalised = {
            raw: carriage,
            train,
            trainIndex,
            startsTrain: carriageIndex === 0,
            key: `${train.ID || trainIndex}-${carriage.ID || carriage.Id || carriage.Identifier || carriageIndex}`,
            id: carriage.ID || carriage.Id || carriage.Identifier || '',
            index: visualIndex,
            passengerIndex: isPassengerCarriage ? passengerIndex : -1,
            isPowerCar,
            isPassengerCarriage,
            label,
            shortLabel: label.replace(/^(?:coach|carriage)\s+(?=\S)/i, ''),
            locationLabel: this.carriageLocationLabel(carriage, carriage.displayPassengerNumber ?? passengerIndex, train, trainIndex),
            features: this.carriageFeatures(carriage),
            occupancy,
            hasOccupancy: occupancy >= 0,
            occupancyLabel: this.occupancyLabel(occupancy),
            occupancyClasses: this.occupancyClasses(occupancy),
            occupancyTextClass: this.occupancyTextClass(occupancy)
          }

          visualIndex += 1
          if (isPassengerCarriage) {
            passengerIndex += 1
          }
          return normalised
        })
      })
    },
    passengerCarriages() {
      return this.normalisedCarriages.filter(carriage => carriage.isPassengerCarriage)
    },
    powerCarriages() {
      return this.normalisedCarriages.filter(carriage => carriage.isPowerCar)
    },
    normalisedUnits() {
      return this.orderedTrains.map((train, trainIndex) => {
        const carriages = this.normalisedCarriages.filter(carriage => carriage.trainIndex === trainIndex)
        const toilets = new Map()
        for (const carriage of carriages) {
          const feature = carriage.features.find(item => item.key === 'toilet' || item.key === 'accessible-toilet')
          if (!feature) continue
          if (!toilets.has(feature.key)) toilets.set(feature.key, { ...feature, coaches: [] })
          toilets.get(feature.key).coaches.push(carriage.shortLabel)
        }
        return {
          key: train.ID || `unit-${trainIndex}`,
          label: train.ID || this.orderedTrains.length > 1 ? this.unitLabel(train, trainIndex) : '',
          model: train.VehicleTypeName,
          carriages,
          hasExtras: carriages.some(carriage => !carriage.isPowerCar && (carriage.hasOccupancy || carriage.features.length)),
          toilets: [...toilets.values()]
        }
      }).filter(unit => unit.carriages.length)
    },
    formationSummary() {
      const count = this.orderedTrains.length
      const coaches = this.formatCoachCount(this.passengerCarriages.length)
      return count > 1 ? `${coaches} · ${count} units` : coaches
    },
    formationDetails() {
      const classes = this.displaySeatingClasses(this.passengerCarriages.flatMap(carriage => carriage.raw.SeatingClasses || []))
      const power = this.powerCarriages.length
      return [
        classes && `${classes} class`,
        power ? `${power} power car${power === 1 ? '' : 's'}` : ''
      ].filter(Boolean).join(' · ')
    },
    layoutStatus() {
      const knownOccupancies = this.passengerCarriages
        .map(carriage => carriage.occupancy)
        .filter(occupancy => occupancy >= 0)

      if (!knownOccupancies.length || knownOccupancies.length !== this.passengerCarriages.length) {
        return null
      }

      const averageOccupancy = knownOccupancies.reduce((total, occupancy) => total + occupancy, 0) / knownOccupancies.length

      return {
        label: this.occupancyLabel(averageOccupancy),
        classes: this.occupancyBadgeClasses(averageOccupancy)
      }
    },
    selectedCarriageSubtitle() {
      return [
        this.selectedCarriage?.train?.VehicleTypeName,
        this.selectedCarriage?.train?.ID ? `Unit ${this.selectedCarriage.train.ID}` : ''
      ].filter(Boolean).join(' · ')
    },
    selectedFacilities() {
      const carriage = this.selectedCarriage
      if (!carriage || carriage.isPowerCar) return []
      const facilities = carriage.features.filter(feature => !['toilet', 'accessible-toilet'].includes(feature.key))
      const toilets = carriage.raw.Toilets || []
      const counts = new Map()
      for (const toilet of toilets) {
        let label = toilet.Type || 'Toilet'
        if (toilet.Accessible || label === 'Accessible') label = 'Accessible toilet'
        if (!/toilet$/i.test(label)) label += ' toilet'
        counts.set(label, (counts.get(label) || 0) + 1)
      }
      for (const [label, count] of counts) {
        facilities.push({ key: label, icon: 'wc', label: count > 1 ? `${label} × ${count}` : label })
      }
      return facilities
    },
    detailGroups() {
      return [
        { title: this.selectedCarriage?.isPowerCar ? 'Power car' : 'Coach', items: this.selectedCarriageDetails },
        { title: 'Train', items: this.selectedTrainDetails }
      ].filter(group => group.items.length)
    },
    selectedCarriageDetails() {
      if (!this.selectedCarriage) {
        return []
      }

      const carriage = this.selectedCarriage.raw

      return [
        this.detail('Vehicle role', this.displayVehicleRole(carriage.VehicleRole)),
        this.detail('Seating classes', this.displaySeatingClasses(carriage.SeatingClasses)),
        this.detail('Seats', carriage.SeatCount > 0 ? carriage.SeatCount : ''),
        this.detail('Carriage type', carriage.CarriageType),
        this.detail('Specific type', carriage.SpecificType, carriage.SpecificType !== carriage.CarriageType),
        this.detail('Carriage ID', this.selectedCarriage.id, this.selectedCarriage.id !== carriage.VehicleID),
        this.detail('Vehicle ID', carriage.VehicleID),
        this.detail('Position in unit', carriage.VehiclePosition > 0 ? carriage.VehiclePosition : ''),
        this.detail('Length', carriage.LengthMM > 0 ? `${(carriage.LengthMM / 1000).toFixed(1)} m` : ''),
        this.detail('Livery', carriage.Livery),
      ].filter(Boolean)
    },
    selectedTrainDetails() {
      const train = this.selectedCarriage?.train

      if (!train) {
        return []
      }

      const formationCount = this.trainPassengerCarriageCount(train)

      return [
        this.detail('Vehicle', train.VehicleType, !train.VehicleTypeName),
        this.detail('Fleet', train.FleetID),
        this.detail('Power', train.PowerType),
        this.detail('Top speed', train.SpeedKMH > 0 ? `${train.SpeedKMH} km/h` : ''),
        this.detail('Formation', formationCount > 0 ? this.formatCoachCount(formationCount) : ''),
        this.detail('Direction', train.Reversed ? 'Reversed formation' : '')
      ].filter(Boolean)
    }
  },
  methods: {
    openCarriageModal(carriage) {
      this.selectedCarriage = carriage
      this.carriageModalOpen = true
    },
    coachLabel(carriage, passengerIndex) {
      if (this.isPowerCarriage(carriage)) {
        return carriage.Label || carriage.Name || 'Power car'
      }

      return carriage.Label || carriage.Name || `Coach ${passengerIndex + 1}`
    },
    unitLabel(train, trainIndex) {
      return `Unit ${train?.ID || trainIndex + 1}`
    },
    carriageLocationLabel(carriage, passengerIndex, train, trainIndex) {
      const coach = this.coachLabel(carriage, passengerIndex)
      return this.orderedTrains.length > 1 && !this.isPowerCarriage(carriage)
        ? `${coach} of ${this.unitLabel(train, trainIndex)}`
        : coach
    },
    carriageTitle(carriage) {
      return [
        carriage.locationLabel,
        carriage.hasOccupancy && carriage.occupancyLabel,
        ...carriage.features.map(feature => feature.label),
        carriage.id && `Vehicle ${carriage.id}`
      ].filter(Boolean).join(' · ')
    },
    detail(label, value, include = true) {
      if (!include || value === '' || value === null || value === undefined) {
        return null
      }

      return { label, value }
    },
    displayVehicleRole(value) {
      const role = this.normaliseVehicleRole(value)

      if (role === 'powercar') {
        return 'Power car'
      }

      if (role === 'passenger') {
        return 'Passenger'
      }

      if (role === 'unknown') {
        return 'Unknown'
      }

      return ''
    },
    normaliseVehicleRole(value) {
      return String(value || '').trim().toLowerCase().replace(/[\s_-]/g, '')
    },
    isPowerCarriage(carriage) {
      return this.normaliseVehicleRole(carriage?.VehicleRole) === 'powercar'
    },
    countsAsPassengerCarriage(carriage) {
      return !this.isPowerCarriage(carriage)
    },
    trainPassengerCarriageCount(train) {
      if (train?.TrainLength > 0) {
        return train.TrainLength
      }

      return (train?.Carriages || []).filter(carriage => this.countsAsPassengerCarriage(carriage)).length
    },
    formatCoachCount(count) {
      return `${count} coach${count === 1 ? '' : 'es'}`
    },
    displaySeatingClasses(values) {
      const seatingClasses = this.normaliseCarriageClasses(values)
        .filter(seatingClass => seatingClass !== 'unknown')

      if (seatingClasses.length === 0) {
        return ''
      }

      return seatingClasses
        .map(seatingClass => `${seatingClass.charAt(0).toUpperCase()}${seatingClass.slice(1)}`)
        .join(' and ')
    },
    normaliseOccupancy(occupancy) {
      if (typeof occupancy !== 'number') {
        return -1
      }

      return occupancy
    },
    occupancyLabel(occupancy) {
      if (occupancy < 0) {
        return 'Unknown'
      }

      const description = this.pretty.occupancyDescription(occupancy)
      return description === 'Very Busy' ? 'Very busy' : description || 'Unknown'
    },
    occupancyClasses(occupancy) {
      if (occupancy < 0) {
        return 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80'
      }

      if (occupancy < 40) {
        return 'border-emerald-100 bg-emerald-50 dark:border-emerald-500/20 dark:bg-emerald-500/10'
      }

      if (occupancy < 70) {
        return 'border-brand-blue/20 bg-brand-blue/10 dark:border-brand-blue/20 dark:bg-brand-blue/100/10'
      }

      if (occupancy < 90) {
        return 'border-amber-100 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/10'
      }

      return 'border-red-100 bg-red-50 dark:border-red-500/20 dark:bg-red-500/10'
    },
    occupancyTextClass(occupancy) {
      if (occupancy < 0) {
        return 'text-slate-500 dark:text-slate-400'
      }

      if (occupancy < 40) {
        return 'text-emerald-700 dark:text-emerald-200'
      }

      if (occupancy < 70) {
        return 'text-brand-blue dark:text-brand-blue-light'
      }

      if (occupancy < 90) {
        return 'text-amber-700 dark:text-amber-200'
      }

      return 'text-red-700 dark:text-red-200'
    },
    occupancyBadgeClasses(occupancy) {
      if (occupancy < 40) {
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200'
      }

      if (occupancy < 70) {
        return 'bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light'
      }

      if (occupancy < 90) {
        return 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-200'
      }

      return 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-200'
    },
    carriageShapeClasses(carriage) {
      if (this.normalisedCarriages.length === 1) {
        return 'rounded-2xl'
      }

      if (carriage.index === 0) {
        return 'rounded-l-3xl rounded-r-lg'
      }

      if (carriage.index === this.normalisedCarriages.length - 1) {
        return 'rounded-l-lg rounded-r-3xl'
      }

      return 'rounded-lg'
    },
    carriageFeatures(carriage) {
      if (this.isPowerCarriage(carriage)) {
        return [{
          key: 'power-car',
          label: 'Power car',
          icon: 'electric_bolt'
        }]
      }

      const features = []
      const toilets = carriage.Toilets || []

      if (toilets.length > 0) {
        const hasAccessibleToilet = toilets.some(toilet => toilet.Type === 'Accessible' || toilet.Accessible)

        features.push({
          key: hasAccessibleToilet ? 'accessible-toilet' : 'toilet',
          label: hasAccessibleToilet ? 'Accessible toilet' : 'Toilet',
          icon: 'wc'
        })
      }

      if (this.hasFeature(carriage, ['BicycleSpaces', 'BikeSpaces', 'Bikes', 'BikeStorage'])) {
        features.push({
          key: 'bike',
          label: 'Bike spaces',
          icon: 'pedal_bike'
        })
      }

      if (this.hasFeature(carriage, ['WheelchairSpaces', 'WheelchairSpace', 'Wheelchair'])) {
        features.push({
          key: 'wheelchair',
          label: 'Wheelchair spaces',
          icon: 'accessible'
        })
      }

      if (this.hasFirstClass(carriage)) {
        features.push({
          key: 'first-class',
          label: 'First class',
          text: '1st'
        })
      }

      return features
    },
    hasFirstClass(carriage) {
      const carriageClasses = this.normaliseCarriageClasses(carriage.SeatingClasses)

      if (carriageClasses.length > 0) {
        return carriageClasses.includes('first')
      }

      const directFirstClassKeys = [
        'FirstClass',
        'FirstClassAvailable',
        'FirstClassAccommodation',
        'FirstClassSeats',
        'FirstClassSeating',
        'FirstClassCoach',
        'FirstClassZone'
      ]

      if (directFirstClassKeys.some(key => this.hasFeatureValue(carriage[key]))) {
        return true
      }

      return [
        'CoachClass',
        'TravelClass',
        'AccommodationClass',
        'SeatingClasses',
        'Accommodation'
      ].some(key => {
        const value = carriage[key]

        if (!this.hasFeatureValue(value)) {
          return false
        }

        const stringValue = this.stringifyFeatureValue(value).toLowerCase()

        return stringValue.includes('first') || stringValue.includes('1st')
      })
    },
    normaliseCarriageClass(value) {
      if (typeof value !== 'string') {
        return ''
      }

      const normalisedValue = value.trim().toLowerCase()

      if (['first', 'standard', 'unknown'].includes(normalisedValue)) {
        return normalisedValue
      }

      return ''
    },
    normaliseCarriageClasses(values) {
      const classes = Array.isArray(values) ? values : [values]

      return [...new Set(classes
        .map(value => this.normaliseCarriageClass(value))
        .filter(Boolean))]
    },
    hasFeature(carriage, keys) {
      return keys.some(key => this.hasFeatureValue(carriage[key]))
    },
    hasFeatureValue(value) {
      if (Array.isArray(value)) {
        return value.length > 0
      }

      if (typeof value === 'string') {
        const normalisedValue = value.trim().toLowerCase()

        return normalisedValue !== '' &&
          !['0', 'false', 'no', 'none', 'unknown', 'n/a'].includes(normalisedValue)
      }

      return Boolean(value)
    },
    stringifyFeatureValue(value) {
      if (Array.isArray(value)) {
        return value.join(' ')
      }

      return String(value || '')
    },
  }
}
</script>
