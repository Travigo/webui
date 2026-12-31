<template>
  <div class="ui-page ui-page-stack">
    <PageHeader
      title="About Travigo"
      subtitle="Find stops, follow live departures and plan public transport journeys in one place."
      icon="route"
    />

    <Panel title="What you can do" icon="explore" padded>
      <div class="grid gap-3 sm:grid-cols-3">
        <article class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
          <span class="material-symbols-outlined text-2xl text-brand-blue dark:text-brand-blue-light" aria-hidden="true">location_on</span>
          <h3 class="mt-2 font-bold text-slate-950 dark:text-slate-100">Find places to travel from</h3>
          <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Search for a stop or station, see nearby places on the map, and check the services that call there.</p>
        </article>

        <article class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
          <span class="material-symbols-outlined text-2xl text-brand-blue dark:text-brand-blue-light" aria-hidden="true">departure_board</span>
          <h3 class="mt-2 font-bold text-slate-950 dark:text-slate-100">Follow services</h3>
          <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Check timetables and departures, then follow a journey with live progress where it is available.</p>
        </article>

        <article class="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
          <span class="material-symbols-outlined text-2xl text-brand-blue dark:text-brand-blue-light" aria-hidden="true">route</span>
          <h3 class="mt-2 font-bold text-slate-950 dark:text-slate-100">Make a plan that works for you</h3>
          <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Compare ways to get there and save stops or journeys you want to find again.</p>
        </article>
      </div>
    </Panel>

    <Panel title="Why Travigo exists" icon="hub" padded>
      <div class="max-w-3xl space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
        <p>
          Public transport information can be spread across many different tools. Travigo brings it into one place to make networks easier to explore and journeys easier to follow.
        </p>
        <p>
          The information comes from transport organisations and other data providers. Attribution on the relevant pages helps you trace where details came from. Coverage and freshness vary by area, and live updates are not available for every service.
        </p>
      </div>

      <router-link
        :to="{ name: 'datasources/home' }"
        class="ui-button-secondary mt-4"
      >
        Learn about data coverage
        <span class="material-symbols-outlined text-[19px]" aria-hidden="true">chevron_right</span>
      </router-link>
    </Panel>

    <section class="ui-panel p-4 md:flex md:items-center md:justify-between md:gap-6 sm:p-5">
      <div class="max-w-2xl">
        <h2 class="text-base font-bold text-slate-950 dark:text-slate-100 sm:text-lg">Start exploring</h2>
        <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Search for a stop, browse the map, or plan a journey. If you have a question or feedback, I’d like to hear from you.
        </p>
      </div>
      <div class="mt-4 flex flex-wrap gap-2 md:mt-0 md:shrink-0">
        <router-link :to="{ name: 'map' }" class="ui-button-primary">
          Explore the map
          <span class="material-symbols-outlined text-[19px]" aria-hidden="true">chevron_right</span>
        </router-link>
        <router-link :to="{ name: 'contact' }" class="ui-button-secondary">
          Get in touch
        </router-link>
      </div>
    </section>
  </div>
</template>

<script setup>
import PageHeader from '@/components/PageHeader.vue'
import Panel from '@/components/Panel.vue'
</script>
