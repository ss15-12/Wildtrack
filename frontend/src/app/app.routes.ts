import { Routes } from '@angular/router';

// Every page is lazy-loaded: its code downloads only when the user first visits it.
// Each `data` object feeds the ComingSoon page until the real page replaces it.
const comingSoon = () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoon);

export const routes: Routes = [
  {
    path: '',
    title: 'WildTrack · Wildlife conservation platform',
    loadComponent: comingSoon,
    data: { heading: 'Home', day: 2, summary: 'The landing page is built in Day 2, Part 2.' },
  },
  {
    path: 'dashboard',
    title: 'Dashboard · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Wildlife dashboard', day: 3, summary: 'Summary cards and interactive charts.' },
  },
  {
    path: 'species',
    title: 'Species explorer · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Species explorer', day: 6, summary: 'Search and filter every species in the database.' },
  },
  {
    path: 'endangered',
    title: 'Endangered species · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Endangered species tracker', day: 7, summary: 'Critically Endangered, Endangered and Vulnerable species.' },
  },
  {
    path: 'sightings',
    title: 'Sightings · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Wildlife sightings', day: 8, summary: 'Browse and filter recorded observations.' },
  },
  {
    path: 'sightings/report',
    title: 'Report a sighting · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Report a sighting', day: 8, summary: 'Submit a demonstration wildlife observation.' },
  },
  {
    path: 'map',
    title: 'Wildlife map · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Geographical explorer', day: 9, summary: 'Interactive map of generalized sighting locations.' },
  },
  {
    path: 'analytics',
    title: 'Analytics · WildTrack',
    loadComponent: comingSoon,
    data: { heading: 'Data analytics', day: 10, summary: 'Python and R analysis of the wildlife datasets.' },
  },
  {
    // Wildcard: any URL not matched above. Must stay LAST, because routes match top to bottom.
    path: '**',
    title: 'Page not found · WildTrack',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];