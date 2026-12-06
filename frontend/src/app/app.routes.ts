import { Routes } from '@angular/router';

// Every page is lazy-loaded: its code downloads only when the user first visits it.
// Each `data` object feeds the ComingSoon page until the real page replaces it.
const comingSoon = () => import('./pages/coming-soon/coming-soon').then((m) => m.ComingSoon);

export const routes: Routes = [
  {
    path: '',
    title: 'WildTrack · Wildlife conservation platform',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
  },
  {
    path: 'dashboard',
    title: 'Dashboard · WildTrack',
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'species',
    title: 'Species explorer · WildTrack',
    loadComponent: () => import('./pages/species-explorer/species-explorer').then((m) => m.SpeciesExplorer),
  },
  {
    // :id is a route parameter: /species/16 gives the component id() === '16'
    path: 'species/:id',
    title: 'Species · WildTrack',
    loadComponent: () => import('./pages/species-detail/species-detail').then((m) => m.SpeciesDetail),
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