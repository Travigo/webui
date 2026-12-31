<template>
  <LoadingState
    v-if="loadingJourney"
    title="Loading journey"
    subtitle="Fetching live journey status, stops, and alerts."
  />

  <div v-else-if="journey" class="ui-page ui-page-stack">
    <header class="ui-panel px-3 py-2 sm:px-5 sm:py-3">
      <div class="flex items-center gap-1 min-[360px]:gap-2">
        <div class="min-w-0 flex-1">
          <router-link
            v-if="journey.Service?.PrimaryIdentifier"
            :to="{ name: 'services/view', params: { id: journey.Service.PrimaryIdentifier } }"
            class="inline-flex min-h-11 max-w-full items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            :aria-label="`View ${journey.Service.ServiceName || journey.Service.PrimaryName || 'service'} details`"
            :title="`View ${journey.Service.ServiceName || journey.Service.PrimaryName || 'service'} details`"
          >
            <ServiceIcon
              class="h-6 max-w-full overflow-hidden rounded-md px-2 text-xs font-bold shadow-sm max-[360px]:px-1 [&_span.w-full]:truncate"
              style="line-height: 24px"
              :service="journey.Service"
            />
          </router-link>
          <ServiceIcon
            v-else-if="journey.Service!==undefined"
            class="h-6 max-w-full overflow-hidden rounded-md px-2 text-xs font-bold shadow-sm max-[360px]:px-1 [&_span.w-full]:truncate"
            style="line-height: 24px"
            :service="journey.Service"
          />
        </div>
        <IconButton
          icon="refresh"
          label="Refresh journey"
          title="Refresh journey"
          :disabled="loadingRealtime"
          :spinning="loadingRealtime"
          @click="getRealtimeJourney()"
        />

        <EntityActionButtons
          class="max-[360px]:gap-1"
          entity-type="Journey"
          :entity-name="journeyHeaderTitle"
          :entity-identifier="$route.params.id"
          :stops="journeyStopOptions"
          :service-date="requestedServiceDate || journey.ServiceDate"
          shape="square"
        />
      </div>
      <div class="flex items-center justify-between gap-2 text-xs font-medium text-(--ui-muted)">
        <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span class="inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold" :class="journeyStatus.classes">
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">{{ journeyStatus.icon }}</span>
            {{ journeyStatus.label }}
          </span>
          <time v-if="journeyServiceDateLabel" :datetime="journeyServiceDate">{{ journeyServiceDateLabel }}</time>
        </div>
        <button
          v-if="headerJourneyDetailsItem"
          type="button"
          class="inline-flex min-h-11 max-w-1/2 shrink-0 items-center gap-1 rounded-lg font-bold text-(--ui-accent) hover:underline"
          :title="currentTab === 'details' ? 'View timeline' : headerJourneyDetailsItem.action"
          @click="changeTab(currentTab === 'details' ? 'timeline' : 'details')"
        >
          <span class="material-symbols-outlined text-[17px] max-[360px]:sr-only" aria-hidden="true">{{ headerJourneyDetailsItem.icon }}</span>
          <span class="wrap-anywhere">{{ headerJourneyDetailsItem.label }}</span>
          <span class="sr-only">{{ currentTab === 'details' ? 'View timeline' : headerJourneyDetailsItem.action }}</span>
          <span class="material-symbols-outlined text-[17px]" aria-hidden="true">chevron_right</span>
        </button>
      </div>

      <p v-if="monitorLeg && monitorLeg.alight < journeyPoints.length - 1 && monitorLeg.destinationName !== journeyTitle"
        class="mt-1 text-xs font-medium text-(--ui-muted) wrap-anywhere">
        Towards {{ journeyTitle }}
      </p>
      <h1 class="my-2 text-base font-bold leading-tight tracking-tight text-(--ui-text) sm:text-lg">
        <template v-if="headerStops.length">
          <span
            v-for="({ name, time }, index) in headerStops"
            :key="index"
            class="relative grid grid-cols-[1rem_minmax(0,1fr)_auto] gap-x-2 first:pb-2"
          >
            <span class="relative flex justify-center" aria-hidden="true">
              <span v-if="!index" class="absolute top-2.5 h-[calc(100%+0.5rem)] w-0.5 bg-(--brand-blue)/50"></span>
              <span class="relative mt-1 size-3 rounded-full border-[3px] border-(--brand-blue)" :class="index ? 'bg-brand-blue' : 'bg-(--ui-panel)'"></span>
            </span>
            <span class="wrap-anywhere">
              <span class="sr-only">{{ index ? 'To' : 'From' }}</span>
              {{ name }}
            </span>
            <span
              class="text-right tabular-nums"
              :class="journey.RealtimeJourney?.Cancelled ? 'ui-time-cancelled line-through' : time.colour"
            >
              <span v-if="!time.cancelled" class="sr-only">{{ time.label }}</span>
              {{ time.display }}
            </span>
          </span>
        </template>
        <template v-else>{{ journeyHeaderTitle }}</template>
      </h1>
      <p
        v-if="journey.RealtimeJourney?.ActivelyTracked && journey.RealtimeJourney.VehicleLocationDescription && !progress?.atStop && !realtimeTooOld && !journey.RealtimeJourney.Cancelled"
        class="mb-2 text-xs font-medium text-(--ui-muted) wrap-anywhere"
      >
        {{ journey.RealtimeJourney.VehicleLocationDescription }}
      </p>
      <p v-if="!monitorLeg && ($route.query.schedule || $route.query.board != null)" role="status" class="text-sm text-(--ui-muted)">
        The selected stops no longer match this timetable. Showing the full route.
        <router-link class="underline" :to="{ path: $route.path, query: { date: $route.query.date } }">Choose new stops</router-link>
      </p>
      <div v-if="monitorLeg">
        <TripActions :legs="[monitorLeg]" single>
          <button
            type="button"
            :aria-expanded="editingStops"
            aria-controls="journey-stop-selectors"
            @click="editingStops = !editingStops"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ editingStops ? 'check' : 'edit_location_alt' }}</span>
            {{ editingStops ? 'Done' : 'Edit stops' }}
          </button>
        </TripActions>
        <div v-show="editingStops" id="journey-stop-selectors" class="mt-3 grid gap-2 text-sm text-(--ui-muted) sm:grid-cols-2">
          <label class="min-w-0">From
            <select :value="monitorLeg.board" @change="setJourneyStops(Number($event.target.value), monitorLeg.alight)" class="mt-1 block min-h-11 w-full truncate rounded-lg border border-(--ui-border) bg-(--ui-panel) pl-2 pr-8 text-(--ui-text)">
              <option v-for="(point, i) in journeyPoints.slice(0, monitorLeg.alight)" :key="i" :value="i" :disabled="!allowsCall(point, 'Pickup')">{{ point.stop.PrimaryName }}</option>
            </select>
          </label>
          <label class="min-w-0">To
            <select :value="monitorLeg.alight" @change="setJourneyStops(monitorLeg.board, Number($event.target.value))" class="mt-1 block min-h-11 w-full truncate rounded-lg border border-(--ui-border) bg-(--ui-panel) pl-2 pr-8 text-(--ui-text)">
              <option v-for="(point, i) in journeyPoints" :key="i" :value="i" :disabled="i <= monitorLeg.board || !allowsCall(point, 'Setdown')">{{ point.stop.PrimaryName }}</option>
            </select>
          </label>
        </div>
      </div>
    </header>

    <ServiceAlertList
      :alerts="serviceAlerts"
      :max-visible="1"
      :context-name="journeyTitle"
      compact
    />

    <section ref="journeyPanel" class="ui-panel">
      <div class="sticky top-0 z-20 flow-root rounded-t-2xl border-b border-(--ui-divider) bg-(--ui-panel) pb-1">
        <TabBar :key="$route.path" :tabs="tabs" :model-value="currentTab" :persist="false" @update:model-value="changeTab" />
      </div>

      <button
        v-if="progress && currentTab !== 'timeline'"
        type="button"
        class="ui-results-reveal flex min-h-11 border-b border-(--ui-divider) px-3 sm:px-5 w-full items-center gap-2 text-left text-xs font-semibold text-(--ui-muted) hover:text-brand-blue"
        @click="jumpToNextStop"
      >
        <span class="shrink-0">{{ progressLabel }}</span>
        <strong class="min-w-0 flex-1 wrap-anywhere text-sm text-(--ui-text)">{{ progress.point.stop.PrimaryName }}</strong>
        <span v-if="progressTime" class="shrink-0 tabular-nums">{{ progressTime }}</span>
        <span class="material-symbols-outlined text-[17px]" aria-hidden="true">arrow_downward</span>
      </button>

      <Transition name="ui-fade" @leave="(_, remove) => remove()">
      <div v-if="currentTab === 'timeline'" key="timeline">
        <div class="px-3 pb-2 sm:px-5 sm:pb-5">
          <div v-if="hasHiddenStops" class="flex flex-wrap items-center justify-between gap-x-2 text-xs font-semibold text-(--ui-muted)">
            <button
              @click="toggleInactiveStops()"
              type="button"
              :aria-expanded="expandInactiveStops"
              aria-controls="journey-stop-timeline"
              class="inline-flex min-h-11 items-center gap-1 rounded-lg hover:text-brand-blue"
            >
              <span class="material-symbols-outlined text-[19px]" aria-hidden="true">{{ expandInactiveStops ? 'unfold_less' : 'history' }}</span>
              {{ expandInactiveStops ? 'Hide previous stops' : 'Show previous stops' }}
            </button>
            <span v-if="progress && !expandInactiveStops" class="tabular-nums">{{ progress.reached }} of {{ progress.total }} reached</span>
            <button
              v-else-if="progress && expandInactiveStops"
              type="button"
              class="min-h-11 text-brand-blue hover:underline dark:text-brand-blue-light"
              @click="jumpToNextStop"
            >
              {{ progress.atStop ? 'Jump to current stop' : 'Jump to next stop' }}
            </button>
          </div>

          <ol id="journey-stop-timeline" class="relative space-y-0">
          <Transition
            v-for="(point, index) in journeyPoints"
            :key="index"
            name="ui-expand"
            :css="!point.active"
          >
            <li v-if="showStop(index)">
            <div
              :id="point === nextJourneyPoint ? 'journey-next-stop' : undefined"
              :tabindex="point === nextJourneyPoint ? -1 : undefined"
              class="relative grid min-h-11 rounded-xl transition-colors duration-(--motion-sheet) sm:after:absolute sm:after:inset-x-0 sm:after:bottom-0 sm:after:ml-9 sm:after:h-px sm:after:bg-(--ui-divider) grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-2 py-2.5 sm:grid-cols-[1.5rem_minmax(0,1fr)_auto] sm:gap-x-3 sm:py-3"
              :class="{
                'bg-(--ui-subtle)': point === nextJourneyPoint,
                'scroll-mt-28': hasHiddenStops && !expandInactiveStops,
                'scroll-mt-20': !hasHiddenStops || expandInactiveStops
              }"
              :aria-current="point === nextJourneyPoint ? 'step' : undefined"
            >
              <div class="relative flex justify-center" :class="{'opacity-65': !point.active, 'row-span-2': formationChanges[index]}">
                <span
                  class="absolute top-2.5 h-[calc(100%+1.25rem)] w-0.5 bg-(--brand-blue)/40 sm:h-[calc(100%+1.5rem)]"
                  v-if="index < journeyPoints.length - 1"
                ></span>
                <span
                  class="journey-marker relative mt-1 size-3 rounded-full border-[2.5px] transition-[background-color,border-color,box-shadow] duration-(--motion-sheet)"
                  :class="point === nextJourneyPoint ? 'border-brand-blue bg-brand-blue ring-4 ring-brand-blue/20' : point.active ? 'border-(--brand-blue) bg-(--ui-panel)' : 'border-(--ui-soft) bg-(--ui-panel)'"
                ></span>
              </div>

              <div class="min-w-0 max-sm:relative">
                <router-link
                  :to="{'name': 'stops/view', params: {'id': point.stop.PrimaryIdentifier}}"
                  class="block transition-colors duration-(--motion-feedback) hover:underline underline-offset-4 scroll-mt-20 scroll-mb-24 wrap-anywhere text-[15px] font-bold leading-tight max-sm:after:absolute max-sm:after:-inset-y-2 max-sm:after:inset-x-0 sm:text-base"
                  :class="point.active ? 'text-(--ui-text)' : 'text-(--ui-muted)'"
                >
                  {{ point.stop.PrimaryName }}
                  <span v-if="point === nextJourneyPoint" class="ml-1 inline-block text-xs font-semibold text-brand-blue dark:text-brand-blue-light">{{ progressLabel }}</span>
                </router-link>
                <div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-(--ui-muted) empty:hidden">
                  <span
                    v-if="journey.RealtimeAddedStopIndices?.includes(index)"
                    class="inline-flex items-center gap-1 text-brand-blue dark:text-brand-blue-light"
                  >
                    <span class="material-symbols-outlined text-[15px]" aria-hidden="true">add_circle</span>
                    Added in real time
                  </span>
                  <span
                    v-if="stopServiceAlerts[point.stop.PrimaryIdentifier]?.closed"
                    class="rounded-md bg-red-600 px-1.5 py-0.5 text-white"
                  >
                    Stop closed
                  </span>
                  <span
                    v-if="point.platform"
                    class="inline-flex items-center gap-1 tabular-nums"
                  >
                    {{ point.platformType === 'ACTUAL' ? 'Platform' : 'Est. platform' }} <strong class="text-(--ui-text) wrap-anywhere">{{ point.platform }}</strong>
                  </span>
                  <span
                    v-if="point.activity?.length == 1"
                    class="inline-flex items-center gap-1"
                  >
                    {{ point.activity[0] }} only
                  </span>
                  <span
                    v-if="doorSideLoading[point.stop.PrimaryIdentifier]"
                    class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    title="Fetching door side"
                  >
                    <span class="h-2.5 w-2.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-500"></span>
                    Door side
                  </span>
                  <span
                    v-else-if="doorSideByStop[point.stop.PrimaryIdentifier]"
                    class="inline-flex items-center gap-1"
                    :title="`Doors open on the ${doorSideByStop[point.stop.PrimaryIdentifier].toLowerCase()} side`"
                  >
                    <span class="material-symbols-outlined text-[14px]" aria-hidden="true">door_open</span>
                    Doors {{ doorSideByStop[point.stop.PrimaryIdentifier] }}
                  </span>
                </div>
                <div v-if="stopOccupancyText(point)" class="mt-1.5">
                  <span
                    class="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
                    :title="stopOccupancyTitle(point)"
                  >
                    <span class="material-symbols-outlined text-[14px]" aria-hidden="true">groups</span>
                    {{ stopOccupancyText(point) }}
                  </span>
                </div>
              </div>

              <div class="min-w-14 text-right tabular-nums">
                <div
                  v-if="timelineTimes[index].cancelled && (!pointSetdownOnly(point) || pointCancelled(point))"
                  class="inline-flex rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
                >
                  {{ pointCancelled(point) ? 'Cancelled' : timelineTimes[index].label }}
                </div>
                <div v-else>
                  <div
                    v-if="pointSetdownOnly(point)"
                    class="text-[15px] font-bold leading-tight text-slate-400"
                  >
                    --:--
                  </div>
                  <template v-else>
                    <div class="flex flex-col-reverse items-end justify-end gap-0.5 whitespace-nowrap leading-tight sm:flex-row sm:items-baseline sm:gap-2">
                      <span v-if="timelineTimes[index].changed" class="text-xs text-slate-600 dark:text-slate-300">
                        <span class="sr-only">Scheduled {{ timelineTimes[index].scheduled }}</span>
                        <s aria-hidden="true">{{ timelineTimes[index].scheduled }}</s>
                      </span>
                      <span class="text-base font-bold sm:text-lg" :class="timelineTimes[index].colour" :title="timelineTimes[index].label">
                        <span class="sr-only">{{ timelineTimes[index].label }} {{ timelineTimes[index].display }}</span>
                        <span aria-hidden="true">{{ timelineTimes[index].display }}</span>
                      </span>
                    </div>
                  </template>
                </div>

                <div class="mt-0.5 whitespace-nowrap text-xs text-slate-600 tabular-nums dark:text-slate-300" v-if="timelineTimes[index].arrivalSummary">
                  {{ timelineTimes[index].arrivalSummary }}
                </div>
              </div>
              <div
                v-if="formationChanges[index]"
                class="col-span-2 col-start-2 mt-2 flex items-start gap-2 rounded-xl bg-brand-blue/10 px-3 py-2 text-xs text-(--ui-text)"
              >
                <span class="material-symbols-outlined text-[18px] text-brand-blue dark:text-brand-blue-light" aria-hidden="true">{{ formationChanges[index].icon }}</span>
                <div class="min-w-0 wrap-anywhere">
                  <div class="flex flex-wrap items-baseline gap-x-2">
                    <strong>{{ formationChanges[index].title }}</strong>
                    <span class="tabular-nums">{{ formationChanges[index].coaches }}</span>
                  </div>
                  <p v-if="formationChanges[index].detail" class="mt-0.5 text-slate-600 dark:text-slate-300">{{ formationChanges[index].detail }}</p>
                </div>
              </div>
            </div>
            </li>
          </Transition>
          </ol>
        </div>
      </div>

      <div v-else-if="currentTab === 'details'" key="details" class="space-y-4 p-4 sm:p-5">
        <AccessibilityInformation
          :profile="journeyAccessibilityProfile"
          :legacy-wheelchair-status="journeyWheelchairStatus"
          compact
        />

        <section v-if="linkedJourneyItems.length" aria-labelledby="journey-workings-heading">
          <h2 id="journey-workings-heading" class="mb-2 text-sm font-bold text-(--ui-text)">
            Linked journeys
          </h2>
          <ul class="divide-y divide-(--ui-divider) rounded-xl border border-(--ui-divider)">
            <li v-for="item in linkedJourneyItems" :key="item.label">
              <router-link
                :to="item.to"
                class="group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-(--ui-subtle) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                <span v-if="item.scheduled" class="shrink-0 text-center tabular-nums">
                  <span class="sr-only">Scheduled departure </span>
                  <span class="block font-bold text-(--ui-text)">{{ item.scheduled }}</span>
                  <span v-if="item.dateLabel" class="block text-xs text-(--ui-muted)">{{ item.dateLabel }}</span>
                </span>
                <span class="min-w-0 flex-1 wrap-anywhere">
                  <span class="block font-semibold" :class="item.route ? 'text-xs text-(--ui-muted)' : 'text-sm text-(--ui-text)'">{{ item.label }}</span>
                  <span v-if="item.route" class="block text-sm font-semibold text-balance text-(--ui-text)">{{ item.route }}</span>
                  <span v-if="item.liveLabel" class="block text-xs font-semibold text-balance tabular-nums" :class="item.cancelled ? 'ui-time-cancelled' : item.delayed ? 'ui-time-delayed' : 'text-(--ui-text)'">{{ item.liveLabel }}</span>
                </span>
                <span class="material-symbols-outlined shrink-0 text-[18px] text-(--ui-muted) group-hover:text-brand-blue" aria-hidden="true">chevron_right</span>
              </router-link>
            </li>
          </ul>
        </section>

        <section v-if="journey.RealtimeJourney || journeyFromCache" class="text-sm">
          <h2 class="font-bold text-(--ui-text)">Journey data</h2>
          <p v-if="journey.RealtimeJourney" class="mt-1 text-(--ui-muted)">
            {{ updateInfo.label }}
            <time v-if="realtimeLastUpdatedAt" class="block" :datetime="realtimeLastUpdatedAt.toISOString()">
              {{ realtimeLastUpdatedAt.toLocaleString() }}
            </time>
          </p>
          <p v-if="journeyFromCache" class="text-(--ui-muted)">
            Saved copy<span v-if="journeyUpdatedAt"> · {{ cacheAgeLabel(journeyUpdatedAt, currentTime) }}</span>
          </p>
        </section>

        <section v-if="hasRailFacilities">
          <h2 class="mb-3 text-sm font-bold text-(--ui-text)">Onboard facilities</h2>
          <DetailedInformationRail :journey="journey" :show-train-layout="false" />
        </section>

        <DetailedInformationRail v-if="hasTrainFormation" :journey="journey" :show-facilities="false" />

        <section
          v-if="hasOccupancyDetails"
          class="rounded-xl border border-slate-100 bg-slate-50 p-4"
        >
          <h2 class="text-sm font-bold text-slate-950">Occupancy</h2>
          <div class="mt-3 grid gap-3 sm:grid-cols-3">
            <div class="rounded-xl bg-white p-3">
              <p class="text-xs font-semibold text-slate-500">Overall</p>
              <p class="mt-1 text-lg font-bold text-slate-950">{{ journey?.RealtimeJourney?.Occupancy?.OccupancyAvailable ? pretty.occupancyDescription(journey?.RealtimeJourney?.Occupancy.TotalPercentageOccupancy) : 'Not reported' }}</p>
            </div>
            <div class="rounded-xl bg-white p-3" v-if="journey?.RealtimeJourney?.Occupancy.SeatedInformation">
              <p class="text-xs font-semibold text-slate-500">Seats</p>
              <p class="mt-1 text-lg font-bold text-slate-950">{{ journey?.RealtimeJourney?.Occupancy.SeatedOccupancy }} / {{ journey?.RealtimeJourney?.Occupancy.SeatedCapacity }}</p>
            </div>
            <div class="rounded-xl bg-white p-3" v-if="journey?.RealtimeJourney?.Occupancy.WheelchairInformation">
              <p class="text-xs font-semibold text-slate-500">Wheelchair</p>
              <p class="mt-1 text-lg font-bold text-slate-950">{{ journey?.RealtimeJourney?.Occupancy.WheelchairOccupancy }} / {{ journey?.RealtimeJourney?.Occupancy.WheelchairCapacity }}</p>
            </div>
          </div>
        </section>

        <section v-if="hasDetailedRailDetails" class="space-y-3">
          <div v-for="allocation in detailedRailAllocationGroups" :key="allocation.key" class="space-y-3">
            <p v-if="detailedRailAllocationGroups.length > 1 && allocation.label" class="border-t border-(--ui-divider) pt-4 text-sm font-semibold tabular-nums text-(--ui-text)">
              {{ allocation.label }}
            </p>
            <article
              v-for="(train, index) in allocation.trains"
              v-bind:key="`${allocation.key}-${train.ID || 'train'}-${index}`"
              class="border-t border-(--ui-divider) pt-4"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {{ allocation.trains.length > 1 ? `Train ${index + 1}` : 'Train' }}
                  </p>
                  <h2 class="mt-1 text-sm font-bold text-slate-950 dark:text-slate-100">
                    {{ train.VehicleTypeName || train.VehicleType || 'Vehicle details' }}
                  </h2>
                </div>
                <span v-if="train.ID" class="shrink-0 rounded-full bg-white px-2 py-1 text-xs font-bold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                  {{ train.ID }}
                </span>
              </div>
              <dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div
                  v-for="detail in trainDetailItems(train)"
                  v-bind:key="detail.label"
                  class="rounded-xl bg-(--ui-subtle) p-3"
                >
                  <dt class="font-semibold text-slate-500 dark:text-slate-400">{{ detail.label }}</dt>
                  <dd class="mt-1 font-bold text-slate-950 dark:text-slate-100">{{ detail.value }}</dd>
                </div>
              </dl>
            </article>
          </div>

          <article
            v-if="railServiceDetailItems.length > 0"
            class="border-t border-(--ui-divider) pt-4"
          >
            <h2 class="text-sm font-bold text-slate-950 dark:text-slate-100">Onboard service</h2>
            <dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div
                v-for="detail in railServiceDetailItems"
                v-bind:key="detail.label"
                class="rounded-xl bg-(--ui-subtle) p-3"
              >
                <dt class="font-semibold text-slate-500 dark:text-slate-400">{{ detail.label }}</dt>
                <dd class="mt-1 font-bold text-slate-950 dark:text-slate-100">{{ detail.value }}</dd>
              </div>
            </dl>
          </article>
        </section>

        <section
          v-if="vehicleDetailItems.length"
          class="border-t border-(--ui-divider) pt-4"
        >
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-sm font-bold text-slate-950 dark:text-slate-100">Vehicle details</h2>
            <span class="material-symbols-outlined text-[22px] text-brand-blue dark:text-brand-blue-light" aria-hidden="true">{{ transportIcon(journey.Service?.TransportType) }}</span>
          </div>
          <dl class="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div
              v-for="detail in vehicleDetailItems"
              :key="detail.label"
              class="min-w-0 rounded-xl bg-(--ui-subtle) p-3"
            >
              <dt class="font-semibold text-slate-500 dark:text-slate-400">{{ detail.label }}</dt>
              <dd class="mt-1 wrap-break-word font-bold text-slate-950 dark:text-slate-100">{{ detail.value }}</dd>
            </div>
          </dl>
        </section>

        <section v-if="!linkedJourneyItems.length && !hasRailFacilities && !hasOccupancyDetails && !hasDetailedRailDetails && !vehicleDetailItems.length" class="rounded-xl bg-amber-50 px-3 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          No extra journey details are available.
        </section>
      </div>

      <div v-else key="map" class="h-[420px] overflow-hidden sm:h-[520px]">
        <mapbox-map
          accessToken="pk.eyJ1IjoiYnJpdGJ1cyIsImEiOiJjbDExNzVsOHIwajAxM2Rtc3A4ZmEzNjU2In0.B-307FL4WGtmuwEfQjabOg"
          mapStyle="mapbox://styles/britbus/cl1177uct008715o8qnee8str"
          style="height: 100%"
          :zoom="zoom"
          :center="center"
          @loaded="mapLoaded"
        >
          <div v-for="(point, index) in journeyPoints" v-bind:key="index">
            <mapbox-marker :lngLat="point.location" anchor="center" v-if="point.location">
              <template v-slot:icon>
                <span
                  class="block h-4 w-4 rounded-full border-2 border-white shadow-md"
                  :class="point.active ? 'bg-brand-blue' : 'bg-slate-400'"
                ></span>
              </template>
            </mapbox-marker>

            <mapbox-geogeometry-raw :source="point.track" v-if="point.track">
              <mapbox-geogeometry-line :width="5" :color="point.active ? '#2563eb' : '#94a3b8'" />
            </mapbox-geogeometry-raw>
          </div>

          <mapbox-geogeometry-raw :source="convertTrackToFeatureCollection(journey.Track)">
            <mapbox-geogeometry-line :width="5" color="#2563eb" />
          </mapbox-geogeometry-raw>

          <mapbox-marker 
            :lngLat="journey.RealtimeJourney.VehicleLocation.coordinates"
            anchor="center"
            :rotation="journey.RealtimeJourney.VehicleBearing-90" 
            v-if="journey.RealtimeJourney && journey.RealtimeJourney.VehicleLocation?.coordinates?.length === 2 && !realtimeTooOld"
          >
            <template v-slot:icon>
              <span class="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-brand-blue text-white shadow-lg">
                <span class="material-symbols-outlined text-[24px] leading-none">
                  {{ transportIcon(journey.Service?.TransportType) }}
                </span>
              </span>
            </template>
          </mapbox-marker>
        </mapbox-map>
      </div>
      </Transition>
    </section>

    <DatasourceAttributes v-if="!loadingJourney" :datasources="utils.getDatasources(journey, journeyPoints, journey?.Path)" />
  </div>

  <div v-else-if="errorJourney" class="ui-page ui-page-stack">
    <ErrorState
      :icon="journeyNotFound ? 'route' : 'error_outline'"
      :title="journeyNotFound ? 'Journey not found' : 'Journey unavailable'"
      :message="errorJourney"
      retry
      :action-to="{ name: 'home' }"
      action-label="Search for another journey"
      @retry="retryJourney"
    />
  </div>

  <Alert v-else type="warning" class="mt-4">
    This journey is not available offline yet. Open it once while connected to save it on this device.
  </Alert>
</template>

<script>
import TripActions from '@/components/TripActions.vue'
import { liveInfo, selectedStops, allowsCall } from '@/trip.mjs'
import { journeyTab, journeyTabQuery } from '@/detailTabs.mjs'
import { linkedJourneys } from './linkedJourneys.mjs'
import { liveProgress } from './liveProgress.mjs'
import { groupRailAllocations } from '@/railAllocations.mjs'
import { railFormationChanges } from './formationChanges.mjs'
import ServiceIcon from '@/components/ServiceIcon.vue'
import AccessibilityInformation from '@/components/AccessibilityInformation.vue'
import Alert from "@/components/Alert.vue"
import DetailedInformationRail from '@/components/DetailedInformationRail.vue'
import DatasourceAttributes from "@/components/DatasourceAttributes.vue"
import EntityActionButtons from '@/components/EntityActionButtons.vue'
import { callDirectionCancelled, callFullyCancelled } from './callCancellation.mjs'
import ErrorState from '@/components/ErrorState.vue'
import IconButton from '@/components/IconButton.vue'
import LoadingState from '@/components/LoadingState.vue'
import TabBar from '@/components/TabBar.vue'
import ServiceAlertList from '@/components/ServiceAlertList.vue'
import axios from "axios"
import API from "@/API"
import { getMatchingServiceAlerts } from '@/serviceAlerts'
import Pretty from "@/pretty"
import { DateTime } from 'luxon'
import Utils from '@/utils'
import { journeyStops } from '@/notificationRuleTypes'
import { isConnected, reportRequestFailure, reportRequestSuccess } from '@/offline/connectivity'
import { cacheAgeLabel, CACHE_MAX_AGE, cacheKeys, loadCachedResource, putCachedResource } from '@/offline/resourceCache'

export default {
  data() {
    return {
      utils: Utils,
      journey: null,
      journeyPoints: [],
      editingStops: false,

      serviceAlerts: [],

      stopServiceAlerts: {},
      doorSideByStop: {},
      doorSideLoading: {},

      loadingJourney: true,
      errorJourney: undefined,
      journeyNotFound: false,

      loadingRealtime: false,
      errorRealtime: undefined,

      pretty: Pretty,

      zoom: 4,
      center: [-4, 55],

      mapboxObject: undefined,
      bounds: undefined,

      refreshTimer: null,
      serviceAlertsRefreshTimer: null,
      currentTime: Date.now(),
      journeyFromCache: false,
      journeyUpdatedAt: null,

      expandInactiveStops: false,
      hasHiddenStops: false,

      tabs: [
        {
          id: "timeline",
          name: "Timeline",
          icon: 'timeline'
        },
        {
          id: "details",
          name: "Details",
          icon: 'info'
        },
        {
          id: "map",
          name: "Map",
          icon: 'map'
        },
      ]
    };
  },
  components: {
    TripActions,
    Alert,
    ServiceIcon,
    AccessibilityInformation,
    DetailedInformationRail,
    DatasourceAttributes,
    EntityActionButtons,
    ErrorState,
    IconButton,
    LoadingState,
    TabBar,
    ServiceAlertList
  },
  computed: {
    currentTab() {
      return journeyTab(this.$route.query)
    },
    journeyTitle() {
      if (this.journey?.DestinationDisplay) {
        return this.journey.DestinationDisplay
      }

      return this.journeyPoints?.[this.journeyPoints.length - 1]?.stop?.PrimaryName || 'Journey'
    },
    journeyHeaderTitle() {
      const origin = this.journeyPoints?.[0]?.stop?.PrimaryName
      const destination = this.journeyTitle

      return origin && destination ? `${origin} → ${destination}` : destination
    },
    headerStops() {
      const points = this.journeyPoints
      if (points.length < 2 || !points.at(-1).lastOne) return []
      const origin = points[this.monitorLeg?.board ?? 0]
      const destination = points[this.monitorLeg?.alight ?? points.length - 1]
      return [
        { name: origin.stop.PrimaryName, time: this.pointTime(origin, false) },
        { name: destination.lastOne ? this.journeyTitle : destination.stop.PrimaryName, time: this.pointTime(destination, true) }
      ]
    },
    monitorLeg() {
      const points = this.journeyPoints
      if (!this.journeyServiceDate || points.length < 2) return null
      const query = this.$route.query
      const selection = selectedStops(points, query, this.journey.ScheduleFingerprint)
      if (!selection) return null
      const { board, alight } = selection
      return {
        scheduledDeparture: this.journey.ScheduledDepartures?.[board],
        amendedPath: this.journey.AmendedPath,
        journeyRef: this.journey.PrimaryIdentifier, serviceDate: this.journeyServiceDate,
        origin: points[board].stopRef, destination: points[alight].stopRef, board, alight,
        originName: points[board].stop.PrimaryName, destinationName: points[alight].stop.PrimaryName
      }
    },
    updateInfo() {
      return liveInfo(this.journey?.RealtimeJourney, this.currentTime)
    },
    journeyStatus() {
      const run = this.journey?.RealtimeJourney
      if (run?.Cancelled) return { label: 'Cancelled', icon: 'cancel', classes: 'bg-red-50 text-red-700' }
      if (this.journeyFromCache || this.realtimeStale) {
        const label = this.journeyFromCache ? 'Saved copy'
          : this.realtimeLastUpdatedAt ? 'Updated ' + cacheAgeLabel(this.realtimeLastUpdatedAt, this.currentTime) : 'Last known'
        return { label, icon: 'history', classes: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200' }
      }
      if (this.updateInfo.live) {
        return { label: run.Reliability === 'ExternalProvided' ? 'Live' : 'Estimate', icon: 'rss_feed', classes: 'bg-green-50 text-green-700' }
      }
      return { label: run ? 'Last known' : 'Timetable', icon: 'schedule', classes: 'bg-slate-100 text-slate-600' }
    },
    linkedJourneyItems() {
      return linkedJourneys(this.journey, {
        serviceDate: this.journeyServiceDate, now: this.currentTime, fromCache: this.journeyFromCache
      })
    },
    requestedServiceDate() {
      const date = Array.isArray(this.$route.query.date) ? this.$route.query.date[0] : this.$route.query.date
      return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && DateTime.fromISO(date).isValid ? date : null
    },
    journeyServiceDate() {
      const runDate = this.journey?.RealtimeJourney?.JourneyRunDate?.slice(0, 10)
      const departure = DateTime.fromISO(this.journey?.DepartureTime || '', { zone: this.journey?.DepartureTimezone || 'UTC' })
      return this.requestedServiceDate || this.journey?.ServiceDate || (runDate >= '1900-01-01' ? runDate : null) || (departure.year >= 1900 ? departure.toISODate() : null)
    },
    journeyServiceDateLabel() {
      return this.journeyServiceDate ? DateTime.fromISO(this.journeyServiceDate).toFormat('ccc d LLL yyyy') : ''
    },
    journeyResourceKey() {
      return cacheKeys.journey(this.$route.params.id, this.requestedServiceDate)
    },
    realtimeStale() {
      return Boolean(
        this.journey?.RealtimeJourney &&
        (this.journeyFromCache || (this.realtimeLastUpdatedAt && !this.updateInfo.live) || (this.journeyUpdatedAt && this.currentTime - this.journeyUpdatedAt.getTime() > 2 * 60 * 1000))
      )
    },
    realtimeTooOld() {
      return Boolean(
        this.journeyUpdatedAt &&
        this.currentTime - this.journeyUpdatedAt.getTime() > 5 * 60 * 1000
      )
    },
    realtimeLastUpdatedAt() {
      return this.updateInfo.timestamp ? new Date(this.updateInfo.timestamp) : null
    },
    detailedRailInfo() {
      return this.journey?.RealtimeJourney?.DetailedRailInformation ||
        this.journey?.DetailedRailInformation ||
        {}
    },
    hasOccupancyDetails() {
      const occupancy = this.journey?.RealtimeJourney?.Occupancy
      return Boolean(occupancy?.OccupancyAvailable || occupancy?.SeatedInformation || occupancy?.WheelchairInformation)
    },
    journeyAccessibilityProfile() {
      if (this.journey?.Accessibility) return this.journey.Accessibility
      const trains = this.detailedRailTrains
      const profiles = trains.map(train => train.Accessibility || {})
      if (!profiles.some(profile => Object.keys(profile).length)) return null

      const statusFields = [
        'MobilityImpairedAccess', 'WheelchairAccess', 'StepFreeAccess', 'LiftFreeAccess',
        'EscalatorFreeAccess', 'ServicesUsuallyAccessible', 'LowFloor', 'Ramp', 'Hoist',
        'AssistanceAvailable', 'AudioInformation', 'AudioForHearingImpaired', 'VisualInformation',
        'VisualForVisuallyImpaired', 'TactileGuidance', 'LargePrintInformation', 'GuideDogsAllowed',
        'AutomaticDoors'
      ]
      const combined = {}
      for (const field of statusFields) {
        const values = profiles.map(profile => profile[field] || '')
        const reported = [...new Set(values.filter(Boolean))]
        if (!reported.length) continue
        const known = reported.filter(value => value !== 'unknown')
        const knownHasYes = known.includes('yes')
        const knownHasNo = known.includes('no')
        if (knownHasYes && knownHasNo) {
          combined[field] = 'partial'
        } else if (values.some(value => !value || value === 'unknown')) {
          combined[field] = 'unknown'
        } else if (reported.length > 1) {
          combined[field] = 'partial'
        } else {
          combined[field] = reported[0]
        }
      }
      return combined
    },
    journeyWheelchairStatus() {
      if (this.journeyAccessibilityProfile?.WheelchairAccess) {
        return this.journeyAccessibilityProfile.WheelchairAccess
      }
      const scheduledStatus = Number(this.journey?.WheelchairAccessible)
      if (scheduledStatus === 1) return 'yes'
      if (scheduledStatus === 2) return 'no'
      const train = this.detailedRailTrains.find(item => item.DisabledAccess)
      return train ? 'yes' : ''
    },
    detailedRailTrains() {
      return [...(this.detailedRailInfo.Trains || [])].sort((first, second) => {
        return (first.Position || first.AllocationSequence || 0) -
          (second.Position || second.AllocationSequence || 0)
      })
    },
    detailedRailAllocationGroups() {
      return groupRailAllocations(this.detailedRailTrains, this.journey?.DepartureTimezone, this.journey, this.detailedRailInfo.Formations)
    },
    formationChanges() {
      if (this.journey?.RealtimeJourney?.Cancelled || this.detailedRailInfo.ReplacementBus) return {}
      return railFormationChanges(
        this.detailedRailTrains, this.journeyPoints, this.journeyServiceDate,
        this.journey?.DepartureTimezone, this.trainPassengerCarriageCount, this.detailedRailInfo.Formations
      )
    },
    detailedRailCarriages() {
      return this.detailedRailTrains.flatMap(train => train.Carriages || [])
    },
    detailedRailPassengerCarriages() {
      return this.detailedRailCarriages.filter(carriage => !this.isPowerCarriage(carriage))
    },
    detailedRailPassengerCarriageCount() {
      return this.detailedRailTrains.reduce((total, train) => {
        return total + this.trainPassengerCarriageCount(train)
      }, 0)
    },
    hasDetailedRailFacilityPills() {
      const trainFacilityKeys = [
        'AirConditioning',
        'WiFi',
        'PowerPlugs',
        'USBPlugs',
        'BicycleSpaces',
        'DisabledAccess',
        'Toilets'
      ]

      return this.detailedRailInfo.CateringAvailable ||
        this.detailedRailTrains.some(train => trainFacilityKeys.some(key => Boolean(train[key])))
    },
    railSeatingClasses() {
      const classes = [
        ...(this.detailedRailInfo.Seating || []),
        ...this.detailedRailPassengerCarriages.flatMap(carriage => carriage.SeatingClasses || [])
      ]

      return [...new Set(classes.filter(value => value && value.toLowerCase() !== 'unknown'))]
    },
    railServiceDetailItems() {
      const details = []

      if (this.railSeatingClasses.length > 0) {
        details.push({ label: 'Seating', value: this.railSeatingClasses.join(' and ') })
      }

      if (this.detailedRailInfo.SleeperAvailable) {
        const sleeperClasses = (this.detailedRailInfo.Sleepers || []).filter(value => value && value !== 'Unknown')
        details.push({
          label: 'Sleeper',
          value: sleeperClasses.length > 0 ? sleeperClasses.join(' and ') : 'Available'
        })
      }

      if (this.detailedRailInfo.CateringAvailable) {
        details.push({
          label: 'Catering',
          value: this.detailedRailInfo.CateringDescription || 'Available'
        })
      }

      if (this.detailedRailInfo.ReservationRequired || this.detailedRailInfo.ReservationRecommended) {
        details.push({
          label: 'Seat reservation',
          value: this.detailedRailInfo.ReservationRequired ? 'Required' : 'Recommended'
        })
      }

      if (this.detailedRailInfo.ReservationBikeRequired) {
        details.push({ label: 'Bike reservation', value: 'Required' })
      }

      return details
    },
    hasDetailedRailDetails() {
      return this.detailedRailTrains.length > 0 || this.railServiceDetailItems.length > 0
    },
    hasRailFacilities() {
      return Boolean(this.detailedRailInfo.ReplacementBus || this.hasDetailedRailFacilityPills)
    },
    hasTrainFormation() {
      return this.detailedRailTrains.length > 0 || this.detailedRailCarriages.length > 0
    },
    railOverviewItems() {
      const items = []
      const facilityKeys = [
        'AirConditioning',
        'WiFi',
        'PowerPlugs',
        'USBPlugs',
        'BicycleSpaces',
        'DisabledAccess',
        'Toilets'
      ]
      const facilityCount = facilityKeys.filter(key => this.detailedRailTrains.some(train => Boolean(train[key]))).length +
        (this.detailedRailInfo.CateringAvailable ? 1 : 0)

      if (this.detailedRailInfo.ReplacementBus) {
        items.push({ icon: 'directions_bus', label: 'Rail replacement bus' })
      }

      const changeCount = Object.keys(this.formationChanges).length
      if (changeCount) {
        items.push({ icon: 'train', label: `${changeCount} formation change${changeCount === 1 ? '' : 's'}` })
      } else if (this.detailedRailPassengerCarriageCount > 0) {
        items.push({
          icon: 'train',
          label: this.detailedRailAllocationGroups.length > 1
            ? 'Timed train allocations'
            : this.formatCoachCount(this.detailedRailPassengerCarriageCount)
        })
      }

      if (facilityCount > 0) {
        items.push({ icon: 'verified', label: `${facilityCount} onboard amenit${facilityCount === 1 ? 'y' : 'ies'}` })
      }

      if (this.detailedRailInfo.ReservationRequired || this.detailedRailInfo.ReservationRecommended) {
        items.push({
          icon: 'event_seat',
          label: this.detailedRailInfo.ReservationRequired ? 'Seat reservation required' : 'Seat reservation recommended'
        })
      }

      return items.slice(0, 3)
    },
    vehicleDetailItems() {
      const realtime = this.journey?.RealtimeJourney
      const details = realtime?.DetailedMotorvehicleInformation
      const items = [
        { label: 'Registration', value: details?.RegistrationNumber?.trim() },
        { label: 'Make', value: details?.VehicleMake?.trim() },
        { label: 'Colour', value: details?.VehicleColour?.trim() },
        { label: 'Fuel type', value: details?.PowerType?.trim() }
      ].filter(detail => detail.value)

      if (items.length || this.hasDetailedRailDetails || this.hasTrainFormation || this.hasRailFacilities) {
        return items
      }
      const reference = realtime?.VehicleRef?.trim()
      return reference ? [{ label: 'Vehicle reference', value: reference }] : []
    },
    headerJourneyDetailsItem() {
      const railItem = this.railOverviewItems.find(item => item.icon === 'train') || this.railOverviewItems[0]
      if (railItem) {
        return { ...railItem, action: 'Onboard details' }
      }

      const [vehicleItem] = this.vehicleDetailItems
      return vehicleItem ? { icon: this.transportIcon(this.journey?.Service?.TransportType), label: vehicleItem.value, action: 'Vehicle details' } : null
    },
    progress() {
      return liveProgress(this.journeyPoints, this.journey?.RealtimeJourney, this.realtimeStale)
    },
    nextJourneyPoint() {
      return this.progress?.point
    },
    progressLabel() {
      if (!this.progress?.atStop) return 'Next stop'
      return this.journey.Service?.TransportType === 'Rail' ? 'At station' : 'At stop'
    },
    progressTime() {
      const { point, atStop } = this.progress
      if (atStop && (point.lastOne || this.pointSetdownOnly(point))) return ''
      const time = this.pointTime(point, !atStop)
      if (time.cancelled) return time.label
      if (time.display === '—') return ''
      return (atStop ? 'Departs ' : 'Arrives ') + time.display
    },
    timelineTimes() {
      return this.journeyPoints.map(point => {
        const time = this.pointTime(point)
        return { ...time, arrivalSummary: this.pointArrivalSummary(point, time) }
      })
    },
    showDetailedInformationRail() {
      if (this.journey?.RealtimeJourney?.Cancelled) {
        return false
      }

      return Boolean(
        this.detailedRailInfo.ReplacementBus ||
        this.detailedRailTrains.length > 0 ||
        this.hasDetailedRailFacilityPills ||
        this.detailedRailCarriages.length > 0
      )
    },
    journeyStopOptions() {
      return journeyStops(this.journey?.Path)
    }
  },
  watch: {
    currentTab() {
      this.editingStops = false
    },
    journeyResourceKey() {
      if (this.$route.name !== 'journeys/view') return
      this.journey = null
      this.journeyPoints = []
      this.editingStops = false
      this.serviceAlerts = []
      this.stopServiceAlerts = {}
      this.doorSideByStop = {}
      this.doorSideLoading = {}
      this.expandInactiveStops = false
      this.loadingRealtime = false
      this.retryJourney()
    }
  },
  methods: {
    allowsCall,
    setJourneyStops(board, alight) {
      // Use the same stop references and call indexes as links from the planner.
      const from = this.journeyPoints[board].stopRef
      const to = this.journeyPoints[alight].stopRef
      this.$router.replace({ query: { ...this.$route.query, from, to, board, alight }, hash: this.$route.hash })
    },
    cacheAgeLabel,
    transportIcon(type) {
      return {
        Rail: 'train',
        Train: 'train',
        Bus: 'directions_bus',
        Coach: 'airport_shuttle',
        Tram: 'tram',
        Metro: 'subway',
        Ferry: 'directions_boat',
        Air: 'flight'
      }[type] || 'directions'
    },
    trainDetailItems(train) {
      const details = []
      const carriageCount = this.trainPassengerCarriageCount(train)

      if (carriageCount > 0) {
        details.push({
          label: 'Formation',
          value: this.formatCoachCount(carriageCount)
        })
      }

      if (train.PowerType) {
        details.push({ label: 'Power', value: train.PowerType })
      }

      if (train.SpeedKMH > 0) {
        details.push({ label: 'Top speed', value: `${train.SpeedKMH} km/h` })
      }

      if (train.FleetID) {
        details.push({ label: 'Fleet', value: train.FleetID })
      }

      if (train.ResourceGroupType) {
        details.push({ label: 'Resource group', value: train.ResourceGroupType })
      }

      if (train.ResourceGroupStatus) {
        details.push({ label: 'Resource status', value: train.ResourceGroupStatus })
      }

      return details
    },
    normaliseVehicleRole(value) {
      return String(value || '').trim().toLowerCase().replace(/[\s_-]/g, '')
    },
    isPowerCarriage(carriage) {
      return this.normaliseVehicleRole(carriage?.VehicleRole) === 'powercar'
    },
    trainPassengerCarriageCount(train) {
      if (train?.TrainLength > 0) {
        return train.TrainLength
      }

      return (train?.Carriages || []).filter(carriage => !this.isPowerCarriage(carriage)).length
    },
    formatCoachCount(count) {
      return `${count} coach${count === 1 ? '' : 'es'}`
    },
    pointCancelled(point) {
      return callFullyCancelled(point.realtime)
    },
    occupancyStatusText(status) {
      const labels = {
        EMPTY: 'Empty',
        MANY_SEATS_AVAILABLE: 'Many seats available',
        FEW_SEATS_AVAILABLE: 'Few seats available',
        SEATS_AVAILABLE: 'Seats available',
        STANDING_AVAILABLE: 'Standing room available',
        STANDING_ROOM_ONLY: 'Standing room only',
        CRUSHED_STANDING_ROOM_ONLY: 'Very crowded',
        FULL: 'Full',
        NOT_ACCEPTING_PASSENGERS: 'Not accepting passengers',
        NOT_BOARDABLE: 'Not boarding'
      }
      const normalizedStatus = String(status || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s-]+/g, '_')
        .toUpperCase()
      return labels[normalizedStatus] || ''
    },
    occupancyPercentageText(occupancy) {
      const rawPercentage = occupancy?.Percentage
      if (rawPercentage === null || rawPercentage === undefined || rawPercentage === '') return ''
      const percentage = Number(rawPercentage)
      if (!Number.isFinite(percentage) || percentage < 0) return ''
      if (occupancy.PercentageType === 'Threshold') {
        return percentage === 0 ? 'Load reported' : `At least ${percentage}% full`
      }
      if (occupancy.PercentageType === 'Estimated') return `About ${percentage}% full`
      return `${percentage}% full`
    },
    stopOccupancyText(point) {
      const occupancy = point?.realtime?.Occupancy
      if (!occupancy) return ''
      const status = this.occupancyStatusText(occupancy.Status)
      const restricted = status === 'Not boarding' || status === 'Not accepting passengers'
      const value = restricted ? status : this.occupancyPercentageText(occupancy) || status
      if (!value) return ''
      const timing = occupancy.Timing === 'AfterDeparture'
        ? 'After departure'
        : occupancy.Timing === 'AtStop' ? 'At stop' : 'On arrival'
      const estimateLabel = occupancy.PercentageType === 'Estimated' && !restricted ? 'Estimated, ' : ''
      return `${timing}: ${estimateLabel}${value}`
    },
    stopOccupancyTitle(point) {
      const occupancy = point?.realtime?.Occupancy
      const status = this.occupancyStatusText(occupancy?.Status)
      const location = occupancy?.Timing === 'AfterDeparture'
        ? `after departure from ${point?.stop?.PrimaryName || 'this stop'}`
        : occupancy?.Timing === 'AtStop'
          ? `at ${point?.stop?.PrimaryName || 'this stop'}`
          : `on arrival at ${point?.stop?.PrimaryName || 'this stop'}`
      if (status === 'Not boarding' || status === 'Not accepting passengers') return `${status} ${location}`
      const value = occupancy?.PercentageType === 'Threshold'
        ? 'Provider-reported load threshold'
        : occupancy?.PercentageType === 'Measured'
          ? 'Latest reported vehicle load'
          : 'Estimated vehicle load'
      return `${value} ${location}`
    },
    pointSetdownOnly(point) {
      return point.activity?.length == 1 && point.activity[0] == 'Setdown' && !point?.lastOne
    },
    pointTime(point, arrival = point.lastOne) {
      if (callDirectionCancelled(point.realtime, arrival)) {
        const label = arrival ? 'Arrival cancelled' : 'Departure cancelled'
        return { display: label, label, colour: 'ui-time-cancelled', cancelled: true }
      }
      const timezone = this.journey.DepartureTimezone
      const formatTime = value => value && value !== '0001-01-01T00:00:00Z' ? this.pretty.time(value, timezone) : ''
      const scheduledValue = arrival ? point.arrivalTime : point.departureTime
      const realtimeValue = arrival ? point.realtime?.ArrivalTime : point.realtime?.DepartureTime
      const scheduled = formatTime(scheduledValue)
      const realtime = formatTime(realtimeValue)
      const minutesLate = scheduled && realtime ? this.journeyTimeDifference(scheduledValue, realtimeValue, timezone) : null
      const label = !realtime ? 'Scheduled'
        : this.realtimeStale ? 'Last known'
        : point.realtime.TimeType === 'Historical' ? 'Recorded' : 'Expected'
      const punctuality = minutesLate === null || this.realtimeStale ? ''
        : minutesLate > 0 ? ', delayed' : minutesLate < 0 ? ', early' : ', on time'

      return {
        display: realtime || scheduled || '—',
        scheduled,
        label: label + punctuality,
        colour: realtime && !this.realtimeStale
          ? (minutesLate > 0 ? 'ui-time-delayed' : 'ui-time-live')
          : 'text-slate-950 dark:text-slate-100',
        isRealtime: Boolean(realtime),
        changed: Boolean(scheduled && realtime && realtime !== scheduled)
      }
    },
    journeyTimeDifference(scheduled, realtime, timezone) {
      const parse = value => DateTime.fromISO(value, {
        zone: value.startsWith('0000-01-01T') ? 'UTC' : timezone || 'UTC'
      }).startOf('minute')
      const scheduledTime = parse(scheduled)
      const liveTime = parse(realtime)
      if (!scheduledTime.isValid || !liveTime.isValid) return null

      if (scheduledTime.year >= 1900 && liveTime.year >= 1900) {
        return liveTime.diff(scheduledTime, 'minutes').minutes
      }

      // Timetable clocks can omit the service date. Compare across midnight in that case.
      const clockDifference = (liveTime.hour - scheduledTime.hour) * 60 + liveTime.minute - scheduledTime.minute
      return (clockDifference + 2160) % 1440 - 720
    },
    pointArrivalSummary(point, departure) {
      if (point.lastOne || this.pointCancelled(point)) return ''
      const arrival = this.pointTime(point, true)
      if (arrival.cancelled) return arrival.label
      if (arrival.display === '—' || (!departure.cancelled && arrival.display === departure.display)) return ''
      const arrived = (point === this.nextJourneyPoint && this.progress.atStop) ||
        (point.realtime?.TimeType === 'Historical' && arrival.isRealtime)
      return `${arrived ? 'Arrived' : 'Arrives'} ${arrival.display}`
    },
    mapLoaded(map) {
      this.mapboxObject = map

      map.resize()

      this.setBounds()
    },
    setBounds() {
      if (this.mapboxObject !== undefined && this.bounds === undefined && this.journey !== undefined) {
        let northeastern = [999999, 999999]
        let southwestern = [-999999, -999999]

        const boundingBoxPadding = 0.015

        for (let index = 0; index < this.journeyPoints.length; index++) {
          const element = this.journeyPoints[index]
          const cords = element.stop.Location.coordinates

          if (cords[0] < northeastern[0]) {
            northeastern[0] = cords[0] - boundingBoxPadding
          }
          if (cords[1] < northeastern[1]) {
            northeastern[1] = cords[1] - boundingBoxPadding
          }

          if (cords[0] > southwestern[0]) {
            southwestern[0] = cords[0] + boundingBoxPadding
          }
          if (cords[1] > southwestern[1]) {
            southwestern[1] = cords[1] + boundingBoxPadding
          }
        }
        this.bounds = [
          southwestern,
          northeastern
        ]
        
        this.mapboxObject.fitBounds(this.bounds)
      }
    },
    getData() {
      this.getJourney()
    },
    retryJourney() {
      this.loadingJourney = true
      this.errorJourney = undefined
      this.journeyNotFound = false
      this.getJourney()
    },
    applyJourney(data, savedAt, source) {
      this.hasHiddenStops = false
      this.journeyPoints = this.extractJourneyPoints(data)
      this.journey = data
      this.journeyUpdatedAt = new Date(savedAt)
      this.journeyFromCache = source === 'cache'
      this.setBounds()
    },
    async getJourney() {
      let cachedApplied = false
      const identifier = this.$route.params.id
      const key = this.journeyResourceKey
      const date = this.requestedServiceDate

      try {
        const result = await loadCachedResource({
          key,
          maxAgeMs: CACHE_MAX_AGE.entity,
          request: () => axios.get(`${API.URL}/core/journeys/${identifier}`, { params: { view: 'web', date } }),
          onCached: record => {
            if (key !== this.journeyResourceKey) return
            cachedApplied = true
            this.applyJourney(record.data, record.savedAt, 'cache')
            this.loadingJourney = false
          }
        })

        if (key !== this.journeyResourceKey) return
        if (result.source === 'network' || !cachedApplied) {
          this.applyJourney(result.data, result.savedAt, result.source)
        }

        this.errorJourney = undefined
        this.journeyNotFound = false
        this.getStopAlerts()
        this.getDoorSides()
        this.getServiceAlerts()
      } catch (error) {
        if (key !== this.journeyResourceKey) return
        console.log(error)
        if (!this.journey) {
          this.journeyNotFound = error.response?.status === 404
          this.errorJourney = this.journeyNotFound ? 'This journey does not exist, or is no longer available.' : 'Journey details could not be loaded.'
        }
      } finally {
        if (key === this.journeyResourceKey) this.loadingJourney = false
      }
    },
    getStopAlerts() {
      if (this.journey == null || !isConnected()) {
        return
      }

      const stopIdentifiers = [...new Set(
        this.journeyPoints.map(point => point.stop?.PrimaryIdentifier).filter(Boolean)
      )]
      if (stopIdentifiers.length === 0) {
        return
      }

      const key = this.journeyResourceKey
      getMatchingServiceAlerts(stopIdentifiers)
        .then(alerts => {
          if (key !== this.journeyResourceKey) return
          const closedStops = new Set(
            alerts
              .filter(alert => alert.AlertType === 'StopClosed')
              .flatMap(alert => alert.MatchedIdentifiers || [])
          )
          this.stopServiceAlerts = Object.fromEntries(
            stopIdentifiers.filter(identifier => closedStops.has(identifier)).map(identifier => [identifier, { closed: true }])
          )
        })
        .catch(error => {
          console.log(error)
        })
    },
    getDoorSides() {
      if (this.journey == null || this.journey?.Service?.TransportType === 'Bus' || !isConnected()) {
        return
      }

      this.doorSideByStop = {}
      this.doorSideLoading = {}

      const requestedStops = new Set()
      const key = this.journeyResourceKey

      for (const [index, journeyPoint] of (this.journeyPoints || []).entries()) {
        const stopIdentifier = journeyPoint.stop?.PrimaryIdentifier

        // Doors do not open at the initial origin stop. Past and cancelled stops are also skipped.
        if (index === 0 || !journeyPoint.active || this.pointCancelled(journeyPoint) || !stopIdentifier || requestedStops.has(stopIdentifier)) {
          continue
        }

        requestedStops.add(stopIdentifier)
        this.doorSideLoading[stopIdentifier] = true

        axios
          .get(`${API.URL}/core/journeys/${this.$route.params.id}/stops/${stopIdentifier}/door-side`, { params: { view: 'compact' } })
          .then(response => {
            if (key !== this.journeyResourceKey) return
            const data = response.data
            const doorSide = typeof data === 'string'
              ? data
              : data?.DoorSide || data?.doorSide || data?.Side || data?.side || data?.door_side

            if (doorSide && String(doorSide).trim().toLowerCase() !== 'unknown') {
              this.doorSideByStop[stopIdentifier] = String(doorSide).trim()
            }
          })
          .catch(error => {
            // Door-side information is optional; an individual failure should not affect other stops.
            console.log(error)
          })
          .finally(() => {
            if (key === this.journeyResourceKey) this.doorSideLoading[stopIdentifier] = false
          })
      }
    },
    getRealtimeJourney() {
      if (this.journey == null) {
        return
      }

      if (this.loadingRealtime) {
        return
      }

      this.loadingRealtime = true
      const key = this.journeyResourceKey

      axios
        .get(`${API.URL}/core/journeys/${this.$route.params.id}`, { params: { realtime_only: true, view: 'web', date: this.requestedServiceDate } })
        .then((response) => {
          if (key !== this.journeyResourceKey) return
          let newRealtimeJourney = response.data

          const routeStopRefs = newRealtimeJourney?.RouteStopRefs
          if (Array.isArray(routeStopRefs) && (
            routeStopRefs.length !== this.journeyPoints.length ||
            routeStopRefs.some((ref, index) => ref !== this.journeyPoints[index]?.stopRef)
          )) {
            this.getJourney()
            return
          }

          this.journey.RealtimeJourney = newRealtimeJourney
          this.journeyUpdatedAt = new Date()
          this.journeyFromCache = false
          reportRequestSuccess()

          this.journeyPoints = this.extractJourneyPoints(this.journey)

          this.setBounds()
          putCachedResource(key, this.journey)
        })
        .catch((error) => {
          if (key !== this.journeyResourceKey) return
          console.log(error)
          reportRequestFailure(error)
          this.errorRealtime = error
        })
        .finally(() => { if (key === this.journeyResourceKey) this.loadingRealtime = false })
    },
    convertTrackToFeatureCollection(track) {
      return {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {
              stroke: "#545454",
              "stroke-width": 9.6,
              "stroke-opacity": 1,
            },
            geometry: {
              type: "LineString",
              coordinates: track.map((x) => x.coordinates),
            },
          },
        ],
      }
    },
    getRealtimeForStop(realtimeUpdates, stop, journeyStopIndex, journey) {
      if(realtimeUpdates === undefined || realtimeUpdates === null) {
        return undefined
      }

      const stopIdentifiers = new Set([
        stop?.PrimaryIdentifier,
        ...(stop?.OtherIdentifiers || []),
      ].filter(Boolean))

      const journeyStopRefs = journey?.Path?.length
        ? [journey.Path[0].OriginStopRef, ...journey.Path.map((path) => path.DestinationStopRef)]
        : []
      const matchingJourneyStopIndexes = journeyStopRefs
        .map((stopRef, index) => stopIdentifiers.has(stopRef) ? index : -1)
        .filter((index) => index !== -1)
      const legacyOccurrenceMatches = matchingJourneyStopIndexes.length <= 1 || matchingJourneyStopIndexes[0] === journeyStopIndex

      for (const [key, value] of Object.entries(realtimeUpdates)) {
        const stopRef = value?.StopRef || key
        const occurrenceMatches = value?.JourneyStopIndex === undefined
          ? legacyOccurrenceMatches
          : value.JourneyStopIndex === journeyStopIndex

        if (occurrenceMatches && (stopIdentifiers.has(stopRef) || stopIdentifiers.has(key))) {
          return value
        }
      }

      return undefined
    },
    extractJourneyPoints(journey) {
      let journeyPoints = []

      for (let index = 0; index < journey.Path.length; index++) {
        const element = journey.Path[index]

        let track = this.convertTrackToFeatureCollection(element.Track)

        let platform = element.OriginPlatform
        let platformType = 'ESTIMATED'

        let realtimeStop = this.getRealtimeForStop(journey.RealtimeJourney?.Stops, element.OriginStop, index, journey)

        if (realtimeStop?.Platform !== "" && realtimeStop?.Platform !== undefined) {
          platform = realtimeStop?.Platform
          platformType = 'ACTUAL'
        }

        if (element.OriginStop == null) {
          journeyPoints.push({
            stopRef: element.OriginStopRef,
            stop: {
              "PrimaryIdentifier": element.OriginStopRef,
              "PrimaryName": "UNKNOWN STOP",
              "OtherIdentifiers": [],
            },
            datasource: null,
            location: null,
            arrivalTime: element.OriginArrivalTime,
            departureTime: element.OriginDepartureTime,
            activity: element.OriginActivity,
            track: null,
            realtime: null,
            platform: "",
            platformType: "",
          })

          continue
        }

        journeyPoints.push({
          stopRef: element.OriginStopRef,
          stop: element.OriginStop,
          datasource: element.OriginStop.DataSource,
          location: element.OriginStop.Location.coordinates,
          arrivalTime: element.OriginArrivalTime,
          departureTime: element.OriginDepartureTime,
          activity: element.OriginActivity,
          track: track,
          realtime: realtimeStop,
          platform: platform,
          platformType: platformType,
        })

        // TODO: is it possible for the path to be broken? eg originstop != last departure stop

        // if last one in list then append the destination stop
        if (index === journey.Path.length - 1) {
          let platform = element.DestinationPlatform
          let platformType = 'ESTIMATED'

          const destinationStopIndex = journey.Path.length
          let realtimeStop = this.getRealtimeForStop(journey.RealtimeJourney?.Stops, element.DestinationStop, destinationStopIndex, journey)

          if (realtimeStop?.Platform !== "") {
            platform = realtimeStop?.Platform
            platformType = 'ACTUAL'
          }
          let destinationArrivalTime = element.DestinationArrivalTime
          if (destinationArrivalTime == "0001-01-01T00:00:00Z" && realtimeStop !== undefined) {
            destinationArrivalTime = realtimeStop.ArrivalTime || realtimeStop.DepartureTime
          }

          journeyPoints.push({
            stopRef: element.DestinationStopRef,
            stop: element.DestinationStop,
            datasource: element.DestinationStop.DataSource,
            arrivalTime: destinationArrivalTime,
            location: element.DestinationStop.Location.coordinates,
            departureTime: destinationArrivalTime,
            activity: element.DestinationActivity,
            track: null,
            realtime: realtimeStop,
            platform: platform,
            platformType: platformType,
            lastOne: true
          })
        }
      }

      const realtime = journey.RealtimeJourney
      let activeStopIndex = -1
      if (realtime?.NextStopRef) {
        const nextStopIndex = realtime.NextStopIndex
        const matchesNextStop = point => point.stop.PrimaryIdentifier === realtime.NextStopRef ||
          point.stop.OtherIdentifiers?.includes(realtime.NextStopRef)
        if (Number.isInteger(nextStopIndex) && nextStopIndex > 0 && nextStopIndex < journeyPoints.length) {
          activeStopIndex = nextStopIndex
        } else {
          activeStopIndex = journeyPoints.findIndex(point => point.realtime?.TimeType === 'EstimatedFuture' && matchesNextStop(point))
          if (activeStopIndex === -1) activeStopIndex = journeyPoints.findIndex(matchesNextStop)
        }
      }

      this.hasHiddenStops = activeStopIndex > 0
      for (const [index, point] of journeyPoints.entries()) {
        point.active = index >= activeStopIndex
        point.isNextStop = index === activeStopIndex
      }

      return journeyPoints
    },
    getServiceAlerts() {
      if (!isConnected()) {
        return
      }

      const key = this.journeyResourceKey
      const journeyRunDate = this.requestedServiceDate || new Intl.DateTimeFormat('en-CA', {
          timeZone: this.journey?.DepartureTimezone || 'UTC',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(new Date())

      let dayinstanceof = 'DAYINSTANCEOF:' + journeyRunDate + ':' + this.$route.params.id
      getMatchingServiceAlerts([this.$route.params.id, dayinstanceof])
        .then(alerts => {
          if (key !== this.journeyResourceKey) return
          this.serviceAlerts = alerts
        })
        .catch(error => {
          console.log(error)
          // this.error = error
        })
    },
    async changeTab(newTab) {
      if (this.currentTab === newTab || !this.tabs.some(tab => tab.id === newTab)) return
      await this.$router.replace({
        query: journeyTabQuery(this.$route.query, newTab),
        hash: this.$route.hash
      })
      await this.$nextTick(() => {
        const panel = this.$refs.journeyPanel
        if (panel?.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: 'start' })
      })
    },
    showStop(index) {
      return this.journeyPoints[index]["active"] || this.expandInactiveStops
    },
    toggleInactiveStops() {
      this.expandInactiveStops = !this.expandInactiveStops
    },
    async jumpToNextStop() {
      if (this.currentTab !== 'timeline') {
        await this.changeTab('timeline')
      }
      const nextStop = document.getElementById('journey-next-stop')
      if (!nextStop) return

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      nextStop.focus({ preventScroll: true })
      nextStop.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'instant' : 'smooth' })
    },
    pollRealtimeJourney() {
      this.currentTime = Date.now()

      if (!document.hidden && isConnected()) {
        this.getRealtimeJourney()
      }
    },
    pollServiceAlerts() {
      if (!document.hidden && isConnected()) {
        this.getServiceAlerts()
      }
    },
    handleReconnect() {
      this.getData()
      this.getRealtimeJourney()
    },
    handleVisibilityChange() {
      if (!document.hidden) {
        this.getData()
        this.getRealtimeJourney()
      }
    },
    stopPolling() {
      clearInterval(this.refreshTimer)
      clearInterval(this.serviceAlertsRefreshTimer)
      window.removeEventListener('online', this.handleReconnect)
      document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    }
  },
  mounted() {
    this.getData();
    this.refreshTimer = setInterval(this.pollRealtimeJourney, 10000)
    this.serviceAlertsRefreshTimer = setInterval(this.pollServiceAlerts, 60000)
    window.addEventListener('online', this.handleReconnect)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
  },
  beforeRouteLeave() {
    this.stopPolling()
  },
  beforeUnmount() {
    this.stopPolling()
  },
};
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  [aria-current="step"] .journey-marker::after,
  [aria-current="step"]:focus .journey-marker::before {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    border: 2px solid var(--brand-blue);
    animation: journey-locate 600ms ease-out forwards;
  }

  @keyframes journey-locate {
    from { opacity: 0.65; transform: scale(1); }
    to { opacity: 0; transform: scale(2.2); }
  }
}
</style>
