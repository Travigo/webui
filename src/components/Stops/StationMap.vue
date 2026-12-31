<template>
  <div class="space-y-4 px-4 py-4">
    <div class="flex items-start gap-2">
      <span class="material-symbols-outlined text-[20px] text-(--ui-accent)" aria-hidden="true">map</span>
      <div class="min-w-0">
        <h2 class="ui-row-title wrap-anywhere">{{ stop?.PrimaryName || 'Stop map' }}</h2>
        <p v-if="loading" class="ui-meta mt-1" role="status">Loading station layout…</p>
        <p v-else-if="hasMappedFeatures" class="ui-meta mt-1" role="status">{{ mapSummary }}</p>
      </div>
    </div>

    <div
      ref="mapContainer"
      class="station-map relative isolate h-[430px] max-h-[max(15rem,calc(100dvh-10rem))] overflow-hidden rounded-xl border border-(--ui-border) bg-(--ui-subtle) sm:h-[560px]"
      :class="{ 'is-fullscreen': isFullscreen }"
    >
        <mapbox-map
          accessToken="pk.eyJ1IjoiYnJpdGJ1cyIsImEiOiJjbDExNzVsOHIwajAxM2Rtc3A4ZmEzNjU2In0.B-307FL4WGtmuwEfQjabOg"
          mapStyle="mapbox://styles/britbus/cl1177uct008715o8qnee8str"
          style="height: 100%"
          :zoom="zoom"
          :center="mapCenter"
          @loaded="mapLoaded"
        >
          <mapbox-navigation-control position="bottom-right" />

          <mapbox-marker v-if="stopLocation && !isTrainStation" :lngLat="stopLocation" anchor="bottom">
            <template #icon>
              <span class="stop-location-marker">
                <span class="material-symbols-outlined text-[22px]">location_on</span>
              </span>
            </template>
            <mapbox-popup>
              <div class="station-popup">
                <p class="font-bold">{{ stop?.PrimaryName || 'Stop location' }}</p>
                <p v-if="stop?.OtherNames?.Descriptor" class="mt-0.5 text-xs text-slate-500">
                  {{ stop.OtherNames.Descriptor }}
                </p>
              </div>
            </mapbox-popup>
          </mapbox-marker>

          <mapbox-geogeometry-raw
            v-if="stationAreaGeoJson.features.length > 0"
            id="station-area"
            :source="stationAreaGeoJson"
          >
            <mapbox-geogeometry-fill color="#2563eb" :opacity="0.08" />
            <mapbox-geogeometry-line color="#2563eb" :opacity="0.65" :width="2" />
          </mapbox-geogeometry-raw>

          <mapbox-geogeometry-raw
            v-if="trackGeoJson.features.length > 0"
            id="station-tracks"
            :source="trackGeoJson"
          >
            <mapbox-geogeometry-line color="#475569" :opacity="0.72" :width="3" />
          </mapbox-geogeometry-raw>

          <mapbox-geogeometry-raw
            v-if="accessGeoJson.features.length > 0"
            id="station-access"
            :source="accessGeoJson"
          >
            <mapbox-geogeometry-line color="#94a3b8" :opacity="0.72" :width="2" :dasharray="[1.5, 1.5]" />
          </mapbox-geogeometry-raw>

          <mapbox-geogeometry-raw
            v-if="platformGeoJson.features.length > 0"
            id="station-platforms"
            :source="platformGeoJson"
          >
            <mapbox-geogeometry-fill color="#f59e0b" :opacity="0.48" />
            <mapbox-geogeometry-line color="#d97706" :opacity="0.95" :width="3" />
          </mapbox-geogeometry-raw>

          <mapbox-marker
            v-for="platform in platformMarkers"
            :key="platform.key"
            :lngLat="platform.coordinates"
            anchor="center"
          >
            <template #icon>
              <span class="platform-marker">{{ platform.label }}</span>
            </template>
            <mapbox-popup>
              <div class="station-popup">
                <p class="font-bold">{{ platform.title }}</p>
                <p v-if="platform.ref" class="mt-0.5 text-xs text-slate-500">{{ platform.ref }}</p>
              </div>
            </mapbox-popup>
          </mapbox-marker>

          <mapbox-marker
            v-for="entrance in entranceMarkers"
            :key="entrance.key"
            :lngLat="entrance.coordinates"
            anchor="center"
          >
            <template #icon>
              <span class="station-feature-marker station-entrance-marker">
                <span class="material-symbols-outlined text-[17px]">login</span>
              </span>
            </template>
            <mapbox-popup>
              <div class="station-popup">
                <p class="font-bold">{{ entrance.title }}</p>
                <p class="mt-0.5 text-xs text-slate-500">Station entrance</p>
              </div>
            </mapbox-popup>
          </mapbox-marker>

          <mapbox-marker
            v-for="amenity in amenityMarkers"
            :key="amenity.key"
            :lngLat="amenity.coordinates"
            anchor="center"
          >
            <template #icon>
              <span class="station-feature-marker" :class="amenity.nearby ? 'station-amenity-nearby' : 'station-amenity-marker'">
                <span v-if="amenity.count > 1" class="amenity-count">{{ amenity.count > 9 ? '9+' : amenity.count }}</span>
                <span v-else class="material-symbols-outlined text-[16px]">{{ amenity.icon }}</span>
              </span>
            </template>
            <mapbox-popup>
              <div class="station-popup">
                <p class="font-bold">{{ amenity.title }}</p>
                <p class="mt-0.5 text-xs text-slate-500">{{ amenity.typeLabel }}{{ amenity.nearby ? ' · Nearby' : '' }}</p>
                <p v-if="amenity.summary" class="mt-1 text-xs text-slate-500">{{ amenity.summary }}</p>
              </div>
            </mapbox-popup>
          </mapbox-marker>
        </mapbox-map>

        <div class="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-2 sm:right-4 sm:top-4">
          <button
            type="button"
            class="station-map-action"
            :aria-label="isFullscreen ? 'Exit full screen' : 'Open full screen'"
            :aria-pressed="isFullscreen"
            @click="toggleFullscreen"
          >
            <span class="material-symbols-outlined text-[21px]" aria-hidden="true">{{ isFullscreen ? 'fullscreen_exit' : 'fullscreen' }}</span>
          </button>
          <button
            v-if="hasMappedFeatures"
            type="button"
            class="station-map-action relative"
            aria-label="Filter station map"
            :aria-expanded="filtersOpen"
            @click="openFilters"
          >
            <span class="material-symbols-outlined text-[21px]" aria-hidden="true">tune</span>
            <span v-if="selectedFilters.length > 0" class="ui-filter-count">{{ selectedFilters.length }}</span>
          </button>
        </div>

        <div v-if="isFullscreen" class="pointer-events-none absolute top-3 left-3 z-10 max-w-[calc(100%-8.5rem)] rounded-xl bg-(--ui-panel) px-3 py-2 text-xs font-bold wrap-anywhere text-(--ui-text) shadow-lg sm:top-4 sm:left-4">
          {{ stop?.PrimaryName || 'Stop map' }}
        </div>
    </div>

    <Notice v-if="error" type="warning" role="alert">
      The station layout could not be loaded. You can still see the stop location.
      <button type="button" class="font-bold underline" @click="$emit('retry')">Try again</button>
    </Notice>
    <p v-else-if="isTrainStation && osmStop && !hasMappedFeatures" class="ui-body">
      OpenStreetMap has no station layout for this stop yet.
    </p>
    <p v-else-if="hasMappedFeatures" class="text-xs leading-relaxed text-(--ui-muted)">
      Station details from OpenStreetMap may be incomplete or out of date.
    </p>

    <FilterDialog
      v-if="hasMappedFeatures"
      v-model:open="filtersOpen"
      title="Map filters"
      subtitle="Choose what appears on the station map."
      group="Station features"
      :options="filterOptions"
      :selected="selectedFilters"
      @apply="applyFilters"
    />
  </div>
</template>

<script>
import FilterDialog from '@/components/FilterDialog.vue'
import Notice from '@/components/Notice.vue'

const AMENITY_TYPES = [
  'Shop',
  'Cafe',
  'Restaurant',
  'FastFood',
  'Pub',
  'Bar',
  'Toilets',
  'ATM',
  'CarPark',
  'BicyclePark',
  'MotorcyclePark',
  'Amenity'
]

const AMENITY_ICONS = {
  Shop: 'storefront',
  Cafe: 'local_cafe',
  Restaurant: 'restaurant',
  FastFood: 'fastfood',
  Pub: 'local_bar',
  Bar: 'local_bar',
  Toilets: 'wc',
  ATM: 'local_atm',
  CarPark: 'local_parking',
  BicyclePark: 'pedal_bike',
  MotorcyclePark: 'two_wheeler',
  Amenity: 'info'
}

const AMENITY_MARKER_GRID = 0.0006

export default {
  name: 'StationMap',
  components: { FilterDialog, Notice },
  props: {
    stop: {
      type: Object,
      default: null
    },
    osmStop: {
      type: Object,
      default: null
    },
    loading: {
      type: Boolean,
      default: false
    },
    error: {
      type: Boolean,
      default: false
    }
  },
  emits: ['retry'],
  data() {
    return {
      mapboxObject: null,
      zoom: 16,
      isFullscreen: false,
      nativeFullscreen: false,
      fullscreenBodyOverflow: null,
      filtersOpen: false,
      mapFilters: {
        tracks: true,
        platforms: true,
        entrances: true,
        carParks: false,
        cycleParks: false,
        shops: false,
        foodDrink: false,
        otherAmenities: false
      }
    }
  },
  computed: {
    isTrainStation() {
      return (this.stop?.TransportTypes || []).some(transportType => String(transportType).toLowerCase() === 'rail')
    },
    features() {
      const features = this.osmStop?.Features || this.osmStop?.features || []
      return Array.isArray(features) ? features : []
    },
    stationFeatures() {
      return this.features.filter(feature => ['Station', 'StopArea'].includes(this.featureType(feature)))
    },
    platformFeatures() {
      return this.features.filter(feature => ['Platform', 'PlatformEdge'].includes(this.featureType(feature)))
    },
    visiblePlatformFeatures() {
      return this.mapFilters.platforms ? this.platformFeatures : []
    },
    platformMarkerFeatures() {
      return this.preferredPlatformFeatures(this.visiblePlatformFeatures)
    },
    entranceFeatures() {
      return this.features.filter(feature => this.featureType(feature) === 'Entrance')
    },
    visibleEntranceFeatures() {
      return this.mapFilters.entrances ? this.entranceFeatures : []
    },
    amenityFeatures() {
      return this.features.filter(feature => AMENITY_TYPES.includes(this.featureType(feature)))
    },
    visibleAmenityFeatures() {
      return this.amenityFeatures.filter(feature => this.mapFilters[this.amenityFilterId(feature)])
    },
    trackFeatures() {
      return this.features.filter(feature => this.featureType(feature) === 'Track')
    },
    visibleTrackFeatures() {
      return this.mapFilters.tracks ? this.trackFeatures : []
    },
    accessFeatures() {
      return this.features.filter(feature => this.featureType(feature) === 'Access')
    },
    stationAreaGeoJson() {
      return this.featureCollection(this.stationFeatures)
    },
    platformGeoJson() {
      return this.featureCollection(this.visiblePlatformFeatures)
    },
    trackGeoJson() {
      return this.featureCollection(this.visibleTrackFeatures)
    },
    accessGeoJson() {
      return this.featureCollection(this.mapFilters.entrances ? this.accessFeatures : [])
    },
    stopLocation() {
      return this.locationCoordinates(this.stop?.Location || this.stop?.location)
    },
    mapCenter() {
      return this.stopLocation || this.featureCoordinates(this.stationFeatures[0]) || [0.1356, 52.2065]
    },
    platformMarkers() {
      return this.platformMarkerFeatures
        .map((feature, index) => {
          const coordinates = this.featureCoordinates(feature)
          if (!coordinates) {
            return null
          }

          const label = this.platformLabel(feature, index)
          return {
            key: this.featureKey(feature, `platform-${index}`),
            coordinates,
            label,
            title: String(label).toLowerCase().startsWith('platform') ? label : `Platform ${label}`,
            ref: this.featureReference(feature)
          }
        })
        .filter(Boolean)
    },
    entranceMarkers() {
      return this.visibleEntranceFeatures
        .map((feature, index) => {
          const coordinates = this.featureCoordinates(feature)
          if (!coordinates) {
            return null
          }

          return {
            key: this.featureKey(feature, `entrance-${index}`),
            coordinates,
            title: this.featureName(feature) || `Entrance ${index + 1}`
          }
        })
        .filter(Boolean)
    },
    amenityMarkers() {
      const groups = new Map()

      this.visibleAmenityFeatures.forEach((feature, index) => {
        const coordinates = this.featureCoordinates(feature)
        if (!coordinates) {
          return
        }

        const type = this.featureType(feature)
        const nearby = String(this.featureValue(feature, 'Association') || '').toLowerCase() === 'nearby'
        const gridLongitude = Math.round(coordinates[0] / AMENITY_MARKER_GRID)
        const gridLatitude = Math.round(coordinates[1] / AMENITY_MARKER_GRID)
        const key = `${nearby ? 'nearby' : 'inside'}-${gridLongitude}-${gridLatitude}`
        const name = this.featureName(feature)
        const group = groups.get(key)

        if (group) {
          group.count += 1
          group.types.add(type)
          if (name) {
            group.names.push(name)
          }
          return
        }

        groups.set(key, {
          key: this.featureKey(feature, `amenity-${index}`),
          coordinates,
          count: 1,
          names: name ? [name] : [],
          types: new Set([type]),
          nearby
        })
      })

      return [...groups.values()].map(group => {
        const types = [...group.types]
        const typeLabel = types.length === 1 ? this.humanise(types[0]) : 'Mixed amenities'
        const summary = group.names.slice(0, 2).join(', ')

        return {
          ...group,
          icon: types.length === 1 ? AMENITY_ICONS[types[0]] || 'info' : 'category',
          title: group.count > 1 ? `${group.count} mapped amenities` : group.names[0] || typeLabel,
          typeLabel,
          summary: group.count > 1 ? summary : ''
        }
      })
    },
    hasMappedFeatures() {
      return this.features.length > 0 && (
        this.platformFeatures.length > 0 ||
        this.entranceFeatures.length > 0 ||
        this.amenityFeatures.length > 0 ||
        this.stationAreaGeoJson.features.length > 0
      )
    },
    mapSummary() {
      const platforms = this.platformMarkerFeatures.length
      const entrances = this.visibleEntranceFeatures.length
      return [
        platforms && `${platforms} platform${platforms === 1 ? '' : 's'}`,
        entrances && `${entrances} entrance${entrances === 1 ? '' : 's'}`,
        `${this.visibleFeatureCount} of ${this.mappedFeatureCount} features shown`
      ].filter(Boolean).join(' · ')
    },
    filterOptions() {
      return [
        {
          id: 'platforms',
          label: 'Platforms',
          icon: 'train',
          count: this.filterOptionCount('platforms')
        },
        {
          id: 'entrances',
          label: 'Entrances',
          icon: 'login',
          count: this.filterOptionCount('entrances')
        },
        {
          id: 'tracks',
          label: 'Tracks',
          icon: 'railway_alert',
          count: this.filterOptionCount('tracks')
        },
        {
          id: 'carParks',
          label: 'Car parks',
          icon: 'local_parking',
          count: this.filterOptionCount('carParks')
        },
        {
          id: 'cycleParks',
          label: 'Cycle parks',
          icon: 'pedal_bike',
          count: this.filterOptionCount('cycleParks')
        },
        {
          id: 'shops',
          label: 'Shops',
          icon: 'storefront',
          count: this.filterOptionCount('shops')
        },
        {
          id: 'foodDrink',
          label: 'Food & drink',
          icon: 'restaurant',
          count: this.filterOptionCount('foodDrink')
        },
        {
          id: 'otherAmenities',
          label: 'Other amenities',
          icon: 'category',
          count: this.filterOptionCount('otherAmenities')
        }
      ]
    },
    selectedFilters() {
      return Object.keys(this.mapFilters).filter(id => this.mapFilters[id])
    },
    visibleFeatureCount() {
      return this.filterOptions.reduce((total, option) => {
        return total + (this.mapFilters[option.id] ? option.count : 0)
      }, 0)
    },
    mappedFeatureCount() {
      return this.filterOptions.reduce((total, option) => total + option.count, 0)
    },
    mapCoordinates() {
      const coordinates = []

      for (const collection of [
        this.stationAreaGeoJson,
        this.platformGeoJson
      ]) {
        for (const feature of collection.features) {
          this.collectGeometryCoordinates(feature.geometry, coordinates)
        }
      }

      coordinates.push(...this.platformMarkers.map(marker => marker.coordinates))
      coordinates.push(...this.entranceMarkers.map(marker => marker.coordinates))

      if (this.stopLocation) {
        coordinates.push(this.stopLocation)
      }

      const focusCoordinates = coordinates.filter(this.validCoordinates)
      if (focusCoordinates.length > 0) {
        return focusCoordinates
      }

      return [
        ...this.amenityMarkers.map(marker => marker.coordinates),
        ...this.visibleTrackFeatures.map(feature => this.featureCoordinates(feature))
      ].filter(this.validCoordinates)
    }
  },
  watch: {
    osmStop() {
      this.$nextTick(() => this.fitMap())
    },
    mapFilters: {
      deep: true,
      handler() {
        this.$nextTick(() => this.fitMap())
      }
    }
  },
  mounted() {
    document.addEventListener('fullscreenchange', this.syncFullscreenState)
    document.addEventListener('webkitfullscreenchange', this.syncFullscreenState)
  },
  beforeUnmount() {
    document.removeEventListener('fullscreenchange', this.syncFullscreenState)
    document.removeEventListener('webkitfullscreenchange', this.syncFullscreenState)
    this.restoreFallbackFullscreen()
  },
  methods: {
    featureType(feature) {
      return this.featureValue(feature, 'Type') || ''
    },
    featureValue(feature, key) {
      if (!feature) {
        return ''
      }

      return feature[key] ?? feature[key.charAt(0).toLowerCase() + key.slice(1)]
    },
    featureTags(feature) {
      return this.featureValue(feature, 'Tags') || {}
    },
    featureName(feature) {
      return this.featureValue(feature, 'PrimaryName') || this.featureTags(feature).name || ''
    },
    featureReference(feature) {
      return this.featureValue(feature, 'LocalRef') || this.featureValue(feature, 'Ref') || this.featureTags(feature).local_ref || this.featureTags(feature).ref || ''
    },
    featureKey(feature, fallback) {
      const element = this.featureValue(feature, 'Element') || {}
      const elementType = element.Type || element.type || 'feature'
      const elementId = element.ID || element.id || fallback
      return `${elementType}-${elementId}`
    },
    preferredPlatformFeatures(features) {
      const platforms = features.filter(feature => this.featureType(feature) === 'Platform')
      return platforms.length > 0 ? platforms : features
    },
    amenityFilterId(feature) {
      const type = this.featureType(feature)

      if (type === 'CarPark') {
        return 'carParks'
      }

      if (type === 'BicyclePark') {
        return 'cycleParks'
      }

      if (type === 'Shop') {
        return 'shops'
      }

      if (['Cafe', 'Restaurant', 'FastFood', 'Pub', 'Bar'].includes(type)) {
        return 'foodDrink'
      }

      return 'otherAmenities'
    },
    filterOptionCount(id) {
      if (id === 'platforms') {
        return this.preferredPlatformFeatures(this.platformFeatures).length
      }

      if (id === 'entrances') {
        return this.entranceFeatures.length
      }

      if (id === 'tracks') {
        return this.trackFeatures.length
      }

      return this.amenityFeatures.filter(feature => this.amenityFilterId(feature) === id).length
    },
    applyFilters(selected) {
      for (const id of Object.keys(this.mapFilters)) this.mapFilters[id] = selected.includes(id)
    },
    platformLabel(feature, index) {
      return this.featureReference(feature) || this.featureName(feature) || (this.platformFeatures.length === 1 ? 'Platform' : `P${index + 1}`)
    },
    locationCoordinates(location) {
      const coordinates = location?.coordinates || location?.Coordinates
      return this.validCoordinates(coordinates) ? coordinates : null
    },
    geometryCoordinates(feature) {
      const geometry = this.featureValue(feature, 'Geometry') || []
      if (!Array.isArray(geometry)) {
        return []
      }

      return geometry
        .map(location => this.locationCoordinates(location))
        .filter(Boolean)
    },
    featureCoordinates(feature) {
      if (!feature) {
        return null
      }

      const locationCoordinates = this.locationCoordinates(this.featureValue(feature, 'Location'))
      if (locationCoordinates) {
        return locationCoordinates
      }

      const geometryCoordinates = this.geometryCoordinates(feature)
      if (geometryCoordinates.length === 0) {
        return null
      }

      const total = geometryCoordinates.reduce((result, coordinates) => [
        result[0] + coordinates[0],
        result[1] + coordinates[1]
      ], [0, 0])

      return [total[0] / geometryCoordinates.length, total[1] / geometryCoordinates.length]
    },
    featureGeometry(feature) {
      const coordinates = this.geometryCoordinates(feature)
      if (coordinates.length === 0) {
        const point = this.featureCoordinates(feature)
        return point ? { type: 'Point', coordinates: point } : null
      }

      const isClosed = coordinates.length >= 4 &&
        coordinates[0][0] === coordinates[coordinates.length - 1][0] &&
        coordinates[0][1] === coordinates[coordinates.length - 1][1]

      return isClosed
        ? { type: 'Polygon', coordinates: [coordinates] }
        : { type: 'LineString', coordinates }
    },
    featureCollection(features) {
      return {
        type: 'FeatureCollection',
        features: features
          .map((feature, index) => {
            const geometry = this.featureGeometry(feature)
            if (!geometry) {
              return null
            }

            return {
              type: 'Feature',
              properties: {
                name: this.featureName(feature),
                reference: this.featureReference(feature),
                index
              },
              geometry
            }
          })
          .filter(Boolean)
      }
    },
    collectGeometryCoordinates(geometry, coordinates) {
      if (!geometry) {
        return
      }

      if (geometry.type === 'Point') {
        coordinates.push(geometry.coordinates)
        return
      }

      if (Array.isArray(geometry.coordinates)) {
        for (const value of geometry.coordinates) {
          if (Array.isArray(value) && typeof value[0] === 'number') {
            coordinates.push(value)
          } else {
            this.collectGeometryCoordinates({ coordinates: value }, coordinates)
          }
        }
      }
    },
    validCoordinates(coordinates) {
      return Array.isArray(coordinates) &&
        coordinates.length === 2 &&
        coordinates.every(value => typeof value === 'number' && Number.isFinite(value))
    },
    humanise(value) {
      return String(value || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, character => character.toUpperCase())
    },
    mapLoaded(map) {
      this.mapboxObject = map
      map.resize()
      this.fitMap()
    },
    async openFilters() {
      if (this.isFullscreen) {
        await this.toggleFullscreen()
        this.syncFullscreenState()
      }

      this.filtersOpen = true
    },
    getFullscreenElement() {
      return document.fullscreenElement || document.webkitFullscreenElement
    },
    resizeMap() {
      this.$nextTick(() => {
        this.mapboxObject?.resize()
        if (this.isFullscreen) {
          this.fitMap()
        }
      })
    },
    enterFallbackFullscreen() {
      if (this.fullscreenBodyOverflow === null) {
        this.fullscreenBodyOverflow = document.body.style.overflow
      }

      document.body.style.overflow = 'hidden'
      this.nativeFullscreen = false
      this.isFullscreen = true
      this.resizeMap()
    },
    restoreFallbackFullscreen() {
      if (this.fullscreenBodyOverflow !== null) {
        document.body.style.overflow = this.fullscreenBodyOverflow
        this.fullscreenBodyOverflow = null
      }

      if (!this.nativeFullscreen) {
        this.isFullscreen = false
      }
    },
    async toggleFullscreen() {
      const element = this.$refs.mapContainer
      if (!element) {
        return
      }

      if (this.isFullscreen) {
        const fullscreenElement = this.getFullscreenElement()
        const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen

        if (this.nativeFullscreen && fullscreenElement === element && exitFullscreen) {
          try {
            await exitFullscreen.call(document)
            return
          } catch (error) {
            console.warn('Unable to exit station map full-screen state', error)
          }
        }

        this.nativeFullscreen = false
        this.restoreFallbackFullscreen()
        this.resizeMap()
        return
      }

      const requestFullscreen = element.requestFullscreen || element.webkitRequestFullscreen
      if (!requestFullscreen) {
        this.enterFallbackFullscreen()
        return
      }

      try {
        await requestFullscreen.call(element)
        if (this.getFullscreenElement() === element) {
          this.nativeFullscreen = true
          this.isFullscreen = true
          this.resizeMap()
          return
        }
      } catch (error) {
        console.warn('Native full-screen is unavailable for the station map', error)
      }

      this.enterFallbackFullscreen()
    },
    syncFullscreenState() {
      const fullscreenElement = this.getFullscreenElement()
      const isNativeFullscreen = fullscreenElement === this.$refs.mapContainer

      if (isNativeFullscreen) {
        this.nativeFullscreen = true
        this.isFullscreen = true
      } else if (this.nativeFullscreen) {
        this.nativeFullscreen = false
        this.isFullscreen = false
      }

      this.resizeMap()
    },
    fitMap() {
      if (!this.mapboxObject || this.mapCoordinates.length === 0) {
        return
      }

      const longitudes = this.mapCoordinates.map(coordinates => coordinates[0])
      const latitudes = this.mapCoordinates.map(coordinates => coordinates[1])
      const southwest = [Math.min(...longitudes), Math.min(...latitudes)]
      const northeast = [Math.max(...longitudes), Math.max(...latitudes)]

      if (southwest[0] === northeast[0] && southwest[1] === northeast[1]) {
        this.mapboxObject.setCenter(southwest)
        this.mapboxObject.setZoom(17)
        return
      }

      this.mapboxObject.fitBounds([southwest, northeast], {
        padding: 48,
        maxZoom: 18,
        duration: 0
      })
    }
  }
}
</script>

<style scoped lang="scss">
.station-map:fullscreen,
.station-map.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  width: 100vw;
  height: 100vh;
  height: 100dvh !important;
  max-height: none !important;
  border-width: 0;
  border-radius: 0;
}

.station-map:-webkit-full-screen {
  width: 100vw;
  height: 100vh;
  height: 100dvh !important;
  max-height: none !important;
  border-width: 0;
  border-radius: 0;
}

.station-map-action {
  display: inline-flex;
  width: 2.75rem;
  height: 2.75rem;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--ui-border);
  border-radius: 0.9rem;
  background: var(--ui-panel);
  color: var(--ui-accent);
  box-shadow: var(--ui-shadow);
  transition: background-color var(--motion-feedback) ease;
}

.station-map-action:hover {
  background: var(--ui-subtle);
}

.station-map :deep(.mapboxgl-ctrl-group) {
  border: 0;
  border-radius: 0.9rem;
  box-shadow: 0 12px 30px rgb(15 23 42 / 0.15);
  overflow: hidden;
}

.station-map :deep(.mapboxgl-ctrl-group button) {
  width: 2.4rem;
  height: 2.4rem;
}

.stop-location-marker {
  display: inline-flex;
  width: 2.4rem;
  height: 2.4rem;
  align-items: center;
  justify-content: center;
  border: 3px solid white;
  border-radius: 999px 999px 999px 0;
  background: #2563eb;
  color: white;
  box-shadow: 0 5px 14px rgb(15 23 42 / 0.35);
  transform: rotate(-45deg);
}

.stop-location-marker :deep(.material-symbols-outlined) {
  transform: rotate(45deg);
}

.station-feature-marker {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid white;
  border-radius: 999px;
  box-shadow: 0 4px 12px rgb(15 23 42 / 0.3);
  width: 1.8rem;
  height: 1.8rem;
  color: white;
}

.station-entrance-marker {
  background: #16a34a;
}

.station-amenity-marker {
  background: #7c3aed;
}

.station-amenity-nearby {
  background: #64748b;
  opacity: 0.82;
}

.amenity-count {
  font-size: 0.68rem;
  font-weight: 900;
  line-height: 1;
}

.platform-marker {
  display: inline-flex;
  min-width: 1.8rem;
  height: 1.8rem;
  align-items: center;
  justify-content: center;
  border: 2px solid white;
  border-radius: 999px;
  background: #f59e0b;
  padding: 0 0.3rem;
  color: #451a03;
  font-size: 0.68rem;
  font-weight: 900;
  line-height: 1;
  box-shadow: 0 4px 12px rgb(15 23 42 / 0.28);
}

.station-popup {
  min-width: 7rem;
  color: #0f172a;
  font-size: 0.8rem;
}
</style>
