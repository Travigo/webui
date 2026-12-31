import Home from './views/Home.vue'
import About from './views/About.vue'
import Contact from './views/Contact.vue'
import Faq from './views/Faq.vue'
import NotFound from './views/NotFound.vue'
import { DATA_IMPORTER_PERMISSION } from './auth'

/** @type {import('vue-router').RouterOptions['routes']} */
export const routes = [
  { name: 'home',
    path: '/', 
    component: Home,
    meta: { 
      title: 'Home'
    }
  },
  {
    name: 'about',
    path: '/about',
    meta: { 
      title: 'About'
    },
    component: About,
  },
  {
    name: 'faq',
    path: '/faq',
    meta: { 
      title: 'FAQ'
    },
    component: Faq,
  },
  {
    name: 'contact',
    path: '/contact',
    meta: { 
      title: 'Contact'
    },
    component: Contact,
  },
  {
    name: 'datasources/home',
    path: '/datasources',
    meta: { 
      title: 'Data sources'
    },
    component: () => import('./views/Datasources/Home.vue')
  },
  {
    name: 'map',
    path: '/map',
    meta: { 
      title: 'Map',
      fullscreen: true
    },
    component: () => import('./views/Map.vue')
  },
  {
    name: 'stops/view',
    path: '/stops/:id',
    meta: { 
      title: 'Stop' // should be the actual stop name
    },
    component: () => import('./views/Stops/View.vue')
  },
  {
    name: 'journeys/view',
    path: '/journeys/:id',
    meta: { 
      title: 'Journey' // should be the actual stop name
    },
    component: () => import('./views/Journeys/View.vue')
  },
  {
    name: 'operators/home',
    path: '/operators',
    meta: { 
      title: 'Operators'
    },
    component: () => import('./views/Operators/Home.vue')
  },
  {
    name: 'operators/view',
    path: '/operators/:id',
    meta: { 
      title: 'Operator' // should be the actual stop name
    },
    component: () => import('./views/Operators/View.vue')
  },
  {
    name: 'operators/view_group',
    path: '/operators/group/:id',
    meta: { 
      title: 'Operator group' // should be the actual stop name
    },
    component: () => import('./views/Operators/View_Group.vue')
  },
  {
    name: 'timetables/home',
    path: '/timetables',
    meta: { 
      title: 'Timetables'
    },
    component: () => import('./views/Timetables/Home.vue')
  },
  {
    name: 'statistics/home',
    path: '/statistics',
    meta: { 
      title: 'Statistics'
    },
    component: () => import('./views/Statistics/Home.vue')
  },
  {
    name: 'journeyplanner/home',
    path: '/planner',
    meta: { title: 'Planner', providesMain: true },
    component: () => import('./views/Planner/Home.vue')
  },
  {
    name: 'journeyplanner/search',
    path: '/planner/search',
    meta: { title: 'Journey options', providesMain: true },
    component: () => import('./views/Planner/Search.vue')
  },
  {
    name: 'account/home',
    path: '/account',
    meta: { 
      title: 'Account'
    },
    component: () => import('./views/Account/Home.vue')
  },
  {
    name: 'account/settings',
    path: '/account/settings',
    meta: {
      title: 'Settings'
    },
    component: () => import('./views/Account/Settings.vue')
  },
  {
    name: 'account/history',
    path: '/account/history',
    meta: { title: 'Journey history' },
    component: () => import('./views/Account/History.vue')
  },
  {
    name: 'account/notifications',
    path: '/account/notifications',
    meta: {
      title: 'Notifications'
    },
    component: () => import('./views/Account/Notifications.vue')
  },
  {
    name: 'account/commutes',
    path: '/account/commutes',
    meta: { title: 'Commutes' },
    component: () => import('./views/Account/Commutes.vue')
  },
  {
    name: 'admin/home',
    path: '/admin',
    meta: {
      title: 'Admin',
      requiredPermission: DATA_IMPORTER_PERMISSION
    },
    redirect: { name: 'admin/importer' }
  },
  {
    name: 'admin/importer',
    path: '/admin/importer',
    meta: {
      title: 'Data importer',
      requiredPermission: DATA_IMPORTER_PERMISSION
    },
    component: () => import('./views/Admin/DataImporter.vue')
  },
  {
    name: 'saved/home',
    path: '/saved/',
    meta: {
      title: 'Saved'
    },
    component: () => import('./views/Saved/Home.vue')
  },
  {
    name: 'services/view',
    path: '/services/:id',
    meta: {
      title: 'Service'
    },
    component: () => import('./views/Services/View.vue')
  },
  {
    name: 'datasources/provider',
    path: '/datasources/provider/:id',
    meta: { 
      title: 'Data source'
    },
    component: () => import('./views/Datasources/Provider.vue')
  },
  {
    name: 'developers',
    path: '/developers',
    meta: { title: 'Developer API' },
    component: () => import('./views/Developers/Home.vue')
  },
  {
    name: 'developer-api-reference',
    path: '/developers/docs',
    alias: '/developers/reference',
    meta: { title: 'Developer API reference', providesMain: true },
    component: () => import('./views/Developers/ApiReference.vue')
  },
  { path: '/:path(.*)', component: NotFound },
]
