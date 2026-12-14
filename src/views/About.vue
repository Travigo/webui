<template>
  <div class="ui-page ui-page-stack">
    <PageHeader
      eyebrow="About"
      title="Public transport, easier to explore."
      subtitle="Travigo brings useful transport information together, so you can get from a question like “where does this bus go?” to a clearer picture of your journey."
      icon="route"
    />

    <Panel title="A clearer picture of your journey" subtitle="Explore a network from the stop, service, or place that matters to you." icon="explore" padded>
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

    <Panel title="Why Travigo exists" subtitle="A personal project by Aaron Claydon." icon="hub" padded>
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
        class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-100 px-4 text-sm font-bold text-brand-blue transition hover:bg-brand-blue/10 dark:bg-slate-800 dark:text-brand-blue-light dark:hover:bg-brand-blue/100/10"
      >
        Learn about data coverage
        <span class="material-symbols-outlined text-[19px]" aria-hidden="true">chevron_right</span>
      </router-link>
    </Panel>

    <section class="rounded-xl border border-brand-blue/20 bg-brand-blue/10 p-4 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-5">
      <div class="max-w-2xl">
        <h2 class="text-base font-bold text-slate-950 dark:text-slate-100 sm:text-lg">Start exploring</h2>
        <p class="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Search for a stop, browse the map, or plan a journey. If you have a question or feedback, I’d like to hear from you.
        </p>
      </div>
      <div class="mt-4 flex flex-wrap gap-2 sm:mt-0 sm:shrink-0">
        <router-link :to="{ name: 'map' }" class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-blue px-4 text-sm font-bold text-white shadow-lg shadow-brand-blue/20">
          Explore the map
          <span class="material-symbols-outlined text-[19px]" aria-hidden="true">chevron_right</span>
        </router-link>
        <router-link :to="{ name: 'contact' }" class="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-slate-700 dark:bg-slate-900 dark:text-slate-200">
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
