import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin-guard';

// Every page is lazy-loaded: its code downloads only when the user first visits it.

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
    loadComponent: () => import('./pages/endangered/endangered').then((m) => m.Endangered),
  },
  {
    path: 'sightings',
    title: 'Sightings · WildTrack',
    loadComponent: () => import('./pages/sightings/sightings').then((m) => m.Sightings),
  },
  {
    path: 'sightings/report',
    title: 'Report a sighting · WildTrack',
    loadComponent: () => import('./pages/report-sighting/report-sighting').then((m) => m.ReportSighting),
  },
  {
    path: 'map',
    title: 'Wildlife map · WildTrack',
    loadComponent: () => import('./pages/map/map').then((m) => m.MapPage),
  },
  {
    path: 'analytics',
    title: 'Analytics · WildTrack',
    loadComponent: () => import('./pages/analytics/analytics').then((m) => m.Analytics),
  },
  {
    path: 'admin/login',
    title: 'Admin sign-in · WildTrack',
    loadComponent: () => import('./pages/admin-login/admin-login').then((m) => m.AdminLogin),
  },
  {
    // canActivate runs adminGuard first: visitors who aren't signed in go to the sign-in page
    path: 'admin',
    title: 'Review sightings · WildTrack',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin-review/admin-review').then((m) => m.AdminReview),
  },
  {
    // Wildcard: any URL not matched above. Must stay LAST, because routes match top to bottom.
    path: '**',
    title: 'Page not found · WildTrack',
    loadComponent: () => import('./pages/not-found/not-found').then((m) => m.NotFound),
  },
];