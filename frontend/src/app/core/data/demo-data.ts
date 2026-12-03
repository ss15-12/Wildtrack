import { DashboardData } from '../models/dashboard';
import { SpeciesSummary } from '../models/species';
import { SummaryStats } from '../models/summary-stats';

/*
 * FRONTEND DATA UNTIL DAY 4 (then served by the Flask API).
 *
 * Species counts are REAL: calculated from datasets/processed/species.csv,
 * whose statuses come from the IUCN Red List (via GBIF, checked Dec 2026).
 *
 * Sighting counts are DEMONSTRATION values, not real observations.
 */

export const DEMO_SUMMARY: SummaryStats = {
  totalSpecies: 40,
  threatenedSpecies: 33,
  totalSightings: 250,   // demo
  totalHabitats: 8,
  isDemo: true,          // because sightings are still demo data
};

export const DEMO_DASHBOARD: DashboardData = {
  summary: DEMO_SUMMARY,
  // Real: counted from species.csv
  statusCounts: [
    { status: 'CR', count: 16 },
    { status: 'EN', count: 8 },
    { status: 'VU', count: 9 },
    { status: 'NT', count: 2 },
    { status: 'LC', count: 5 },
  ],
  // Real: counted from species.csv
  categoryThreats: [
    { category: 'Mammal', threatened: 13, notThreatened: 2 },
    { category: 'Bird', threatened: 6, notThreatened: 2 },
    { category: 'Reptile', threatened: 4, notThreatened: 1 },
    { category: 'Amphibian', threatened: 3, notThreatened: 1 },
    { category: 'Fish', threatened: 4, notThreatened: 0 },
    { category: 'Invertebrate', threatened: 3, notThreatened: 1 },
  ],
  // DEMO: invented sighting counts (total 250)
  sightingsByRegion: [
    { label: 'Asia', count: 64 },
    { label: 'Africa', count: 48 },
    { label: 'North America', count: 41 },
    { label: 'Oceania', count: 33 },
    { label: 'Europe', count: 22 },
    { label: 'South America', count: 18 },
    { label: 'Global oceans', count: 16 },
    { label: 'Arctic', count: 5 },
    { label: 'Antarctic', count: 3 },
  ],
  // DEMO: invented sighting counts
  topRecordedSpecies: [
    { label: 'Koala', count: 21 },
    { label: 'Bald eagle', count: 18 },
    { label: 'Grey wolf', count: 16 },
    { label: 'Green sea turtle', count: 14 },
    { label: 'Platypus', count: 12 },
    { label: 'Snowy owl', count: 11 },
    { label: 'Monarch butterfly', count: 10 },
    { label: 'Atlantic puffin', count: 9 },
  ],
  sightingsAreDemo: true,
};

export const DEMO_FEATURED_SPECIES: SpeciesSummary[] = [
  {
    id: 1,
    commonName: 'Sumatran orangutan',
    scientificName: 'Pongo abelii',
    category: 'Mammal',
    iucnStatus: 'CR',
    region: 'Northern Sumatra, Indonesia',
    summary: 'Found only in northern Sumatra; threatened mainly by habitat loss and poaching.',
    imageUrl: 'images/species/sumatran-orangutan.jpg',
    imageCredit: null,
  },
  {
    id: 2,
    commonName: 'Vaquita',
    scientificName: 'Phocoena sinus',
    category: 'Mammal',
    iucnStatus: 'CR',
    region: 'Northern Gulf of California, Mexico',
    summary: 'The most endangered marine mammal; drowns as bycatch in illegal gillnets.',
    imageUrl: 'images/species/vaquita.jpg',
    imageCredit: null,
  },
  {
    id: 3,
    commonName: 'Snow leopard',
    scientificName: 'Panthera uncia',
    category: 'Mammal',
    iucnStatus: 'VU',
    region: 'Mountains of Central and South Asia',
    summary: 'Moved from Endangered to Vulnerable in 2017, but still at high risk of extinction.',
    imageUrl: 'images/species/snow-leopard.jpg',
    imageCredit: null,
  },
];