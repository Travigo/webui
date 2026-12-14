<template>
  <div v-if="showFacilities && journey?.Service?.TransportType == 'Rail'">
    <div v-if="railInfo.ReplacementBus">
      <div class="mb-3 rounded-xl border border-brand-blue/20 bg-brand-blue/10 px-3 py-2 text-sm font-semibold text-brand-blue dark:border-brand-blue/20 dark:bg-brand-blue/100/10 dark:text-brand-blue-light">
        This is a rail replacement bus
      </div>
    </div>

    <div v-if="facilityChips.length" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <button
        v-for="facility in facilityChips"
        :key="facility.key"
        type="button"
        class="flex min-h-11 items-center gap-2 rounded-xl bg-(--ui-subtle) px-2 py-2 text-left text-xs font-semibold text-(--ui-text) transition hover:bg-brand-blue/20 sm:px-3 sm:text-sm"
        @click="openFacilityModal(facility.key)"
      >
        <span class="material-symbols-outlined text-[19px] text-brand-blue" aria-hidden="true">{{ facility.icon }}</span>
        <span class="min-w-0 wrap-anywhere">{{ facility.label }}<span v-if="facility.badge"> ({{ facility.badge }})</span></span>
      </button>
    </div>
  </div>

  <div v-if="showTrainLayout" class="mt-3 space-y-4">
    <section v-for="allocation in layoutSections" :key="allocation.key" class="space-y-1">
      <p v-if="allocationSections.length > 1 && allocation.label" class="text-sm font-semibold tabular-nums text-(--ui-text)">
        {{ allocation.label }}
      </p>
      <TrainLayout :trains="allocation.trains" />
    </section>
  </div>

  <Modal
    v-model:open="facilityModalOpen"
    :title="selectedFacility?.label || ''"
    :subtitle="selectedFacility?.summary || ''"
    :icon="selectedFacility?.icon || 'info'"
    close-label="Close facility details"
    body-class="max-h-[calc(88dvh-5rem)] overflow-y-auto p-4 sm:p-5"
  >
            <div class="rounded-xl bg-slate-50 px-3 py-3 text-sm leading-relaxed text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              {{ selectedFacility?.description }}
            </div>

            <div v-if="selectedFacility?.key === 'Toilets' && carriageToilets.length > 0" class="mt-4 space-y-2">
              <article
                v-for="item in carriageToilets"
                v-bind:key="`${item.allocationKey}-${item.carriage.ID}-${item.index}`"
                class="rounded-xl border border-slate-100 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div class="flex items-start gap-3">
                  <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/100/10 dark:text-brand-blue-light">
                    <span class="material-symbols-outlined text-[20px]">wc</span>
                  </span>
                  <div class="min-w-0">
                    <h3 class="text-sm font-bold text-slate-950 dark:text-slate-100">Toilet in {{ item.locationLabel }}</h3>
                    <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ item.toilet.Type || 'Toilet available' }}</p>
                    <p v-if="item.toilet.Status" class="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {{ item.toilet.Status }}
                    </p>
                  </div>
                </div>
              </article>
            </div>

            <dl v-if="selectedFacilityDetails.length > 0" class="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              <div
                v-for="detail in selectedFacilityDetails"
                v-bind:key="detail.label"
                class="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70"
              >
                <dt class="font-semibold text-slate-500 dark:text-slate-400">{{ detail.label }}</dt>
                <dd class="mt-1 font-bold text-slate-950 dark:text-slate-100">{{ detail.value }}</dd>
              </div>
            </dl>
  </Modal>
</template>

<script>
import Modal from '@/components/Modal.vue'
import TrainLayout from '@/components/TrainLayout.vue'
import { groupRailAllocations } from '@/railAllocations.mjs'

export default {
  name: 'DetailedInformationRail',
  components: {
    Modal,
    TrainLayout
  },
  props: {
    journey: {},
    showFacilities: {
      type: Boolean,
      default: true
    },
    showTrainLayout: {
      type: Boolean,
      default: true
    }
  },
  computed: {
    railInfo() {
      return this.journey?.RealtimeJourney?.DetailedRailInformation ||
        this.journey?.DetailedRailInformation ||
        {}
    },
    trains() {
      return [...(this.railInfo.Trains || [])].sort((first, second) => {
        return (first.Position || first.AllocationSequence || 0) -
          (second.Position || second.AllocationSequence || 0)
      })
    },
    layoutSections() {
      return this.allocationSections.filter(group => group.trains.some(train => train.Carriages?.length))
    },
    allocationSections() {
      return groupRailAllocations(this.trains, this.journey?.DepartureTimezone, this.journey, this.railInfo.Formations)
    },
    facilityChips() {
      return this.facilitySections.filter(facility => facility.available)
    },
    facilitySections() {
      return [
        {
          key: 'AirConditioning',
          label: 'Air conditioning',
          icon: 'ac_unit',
          available: this.hasTrainFacility('AirConditioning'),
          summary: 'Air conditioning is available.',
          description: 'This service is listed as having air conditioning onboard.'
        },
        {
          key: 'WiFi',
          label: 'Wi-Fi',
          icon: 'wifi',
          available: this.hasTrainFacility('WiFi'),
          summary: 'Wi-Fi is available.',
          description: 'This service is listed as having onboard Wi-Fi.'
        },
        {
          key: 'PowerPlugs',
          label: 'Power sockets',
          icon: 'power',
          available: this.hasTrainFacility('PowerPlugs'),
          summary: 'Power sockets are available.',
          description: 'This service is listed as having onboard power sockets.'
        },
        {
          key: 'USBPlugs',
          label: 'USB charging',
          icon: 'usb',
          available: this.hasTrainFacility('USBPlugs'),
          summary: 'USB charging is available.',
          description: 'This service is listed as having USB charging points.'
        },
        {
          key: 'BicycleSpaces',
          label: 'Bike spaces',
          icon: 'pedal_bike',
          available: this.hasTrainFacility('BicycleSpaces'),
          summary: 'Bike spaces are available.',
          description: this.railInfo.ReservationBikeRequired
            ? 'Bike spaces are available, but a reservation is listed as required.'
            : 'Bike spaces are available on this service.'
        },
        {
          key: 'DisabledAccess',
          label: 'Accessibility',
          icon: 'accessible',
          available: this.hasTrainFacility('DisabledAccess'),
          summary: 'Accessibility features are available.',
          description: 'Check with the operator for details of the facilities on this service.'
        },
        {
          key: 'Toilets',
          label: 'Toilets',
          icon: 'wc',
          available: this.hasTrainFacility('Toilets') || this.carriageToilets.length > 0,
          badge: this.distinctCarriageToiletCount || '',
          summary: 'Toilets are available.',
          description: this.carriageToilets.length > 0
            ? 'Toilet information is available by carriage.'
            : 'This service is listed as having toilets onboard.'
        },
        {
          key: 'CateringAvailable',
          label: 'Food & drink',
          icon: 'restaurant',
          available: this.railInfo.CateringAvailable,
          summary: 'Catering is available.',
          description: this.railInfo.CateringDescription || 'This service is listed as having onboard catering.'
        }
      ]
    },
    selectedFacility() {
      if (this.selectedFacilityKey === null) {
        return null
      }

      return this.facilitySections.find(facility => facility.key === this.selectedFacilityKey) || null
    },
    selectedFacilityDetails() {
      if (this.selectedFacility === null) {
        return []
      }

      if (this.selectedFacility.key === 'BicycleSpaces') {
        return [
          {
            label: 'Reservation',
            value: this.railInfo.ReservationBikeRequired ? 'Required' : 'Not required'
          },
          {
            label: 'Spaces',
            value: 'Available'
          }
        ]
      }

      if (this.selectedFacility.key === 'CateringAvailable' && this.railInfo.CateringDescription) {
        return [
          {
            label: 'Description',
            value: this.railInfo.CateringDescription
          }
        ]
      }

      return []
    },
    carriageToilets() {
      return this.allocationSections.flatMap(allocation => {
        return allocation.trains.flatMap((train, trainIndex) => {
          return this.numberedTrainCarriages(train).flatMap(({ carriage, passengerNumber }) => {
            return (carriage.Toilets || []).map((toilet, index) => ({
              allocationKey: allocation.key,
              carriage,
              toilet,
              index,
              locationLabel: [
                this.carriageLocationLabel(carriage, passengerNumber, train, trainIndex),
                this.allocationSections.length > 1 && allocation.label
              ].filter(Boolean).join(' · '),
              trainID: train.ID || trainIndex
            }))
          })
        })
      })
    },
    distinctCarriageToiletCount() {
      return new Set(this.carriageToilets.map(item => {
        const carriageID = item.carriage.VehicleID || item.carriage.CarriageID ||
          item.carriage.ID || `position-${item.carriage.VehiclePosition || 0}`
        return `${item.trainID}:${carriageID}:${item.index}:${item.toilet.Type || ''}`
      })).size
    },
    carriages() {
      return this.trains.flatMap(train => train.Carriages || [])
    },
    passengerCarriages() {
      return this.carriages.filter(carriage => !this.isPowerCarriage(carriage))
    }
  },
  data() {
    return {
      facilityModalOpen: false,
      selectedFacilityKey: null
    }
  },
  methods: {
    hasTrainFacility(key) {
      return this.trains.some(train => Boolean(train[key]))
    },
    openFacilityModal(key) {
      this.selectedFacilityKey = key
      this.facilityModalOpen = true
    },
    closeFacilityModal() {
      this.facilityModalOpen = false
    },
    normaliseVehicleRole(value) {
      return String(value || '').trim().toLowerCase().replace(/[\s_-]/g, '')
    },
    isPowerCarriage(carriage) {
      return this.normaliseVehicleRole(carriage?.VehicleRole) === 'powercar'
    },
    numberedTrainCarriages(train) {
      let passengerNumber = 0
      const carriages = [...(train?.Carriages || [])]
        .sort((first, second) => (first.VehiclePosition || 0) - (second.VehiclePosition || 0))
        .map(carriage => ({
          carriage,
          passengerNumber: this.isPowerCarriage(carriage) ? null : passengerNumber++
        }))

      return train?.Reversed ? carriages.reverse() : carriages
    },
    carriageLocationLabel(carriage, passengerNumber, train, trainIndex) {
      if (carriage.Label || carriage.Name) {
        const label = carriage.Label || carriage.Name
        return this.trains.length > 1 ? `${label} of Unit ${train?.ID || trainIndex + 1}` : label
      }

      if (this.isPowerCarriage(carriage)) {
        return 'Power car'
      }

      const coach = passengerNumber !== null ? `Coach ${passengerNumber + 1}` : 'this coach'
      return this.trains.length > 1 ? `${coach} of Unit ${train?.ID || trainIndex + 1}` : coach
    }
  }
}
</script>
