import { EndangeredResponse } from '../core/models/conservation';
import { DashboardData } from '../core/models/dashboard';
import { SpeciesSummary } from '../core/models/species';

/*
 * TEST FIXTURES: fixed data for unit tests only, never shown in the app.
 * Values mirror what the real API returns, so tests stay realistic
 * without needing the Flask server running.
 */

export const MOCK_DASHBOARD: DashboardData = {
  summary: { totalSpecies: 40, threatenedSpecies: 33, totalSightings: 250, totalHabitats: 8, isDemo: true },
  statusCounts: [
    { status: 'CR', count: 16 },
    { status: 'EN', count: 8 },
    { status: 'VU', count: 9 },
    { status: 'NT', count: 2 },
    { status: 'LC', count: 5 },
  ],
  categoryThreats: [
    { category: 'Mammal', threatened: 13, notThreatened: 2 },
    { category: 'Bird', threatened: 6, notThreatened: 2 },
    { category: 'Reptile', threatened: 4, notThreatened: 1 },
    { category: 'Amphibian', threatened: 3, notThreatened: 1 },
    { category: 'Fish', threatened: 4, notThreatened: 0 },
    { category: 'Invertebrate', threatened: 3, notThreatened: 1 },
  ],
  sightingsByRegion: [
    { label: 'Asia', count: 64 },
    { label: 'Africa', count: 48 },
  ],
  topRecordedSpecies: [
    { label: 'Koala', count: 21 },
    { label: 'Bald eagle', count: 18 },
  ],
  sightingsAreDemo: true,
};

const base = { imageUrl: null, imageCredit: null } as const;

export const MOCK_FEATURED_SPECIES: SpeciesSummary[] = [
  { ...base, id: 1, commonName: 'Sumatran orangutan', scientificName: 'Pongo abelii', category: 'Mammal',
    iucnStatus: 'CR', region: 'Asia', habitat: 'Tropical forest', diet: 'Herbivore', summary: 'Great ape.' },
  { ...base, id: 2, commonName: 'Vaquita', scientificName: 'Phocoena sinus', category: 'Mammal',
    iucnStatus: 'CR', region: 'North America', habitat: 'Ocean & coast', diet: 'Carnivore', summary: 'Porpoise.' },
  { ...base, id: 3, commonName: 'Snow leopard', scientificName: 'Panthera uncia', category: 'Mammal',
    iucnStatus: 'VU', region: 'Asia', habitat: 'Mountain', diet: 'Carnivore', summary: 'Big cat.' },
];

/** GET /api/endangered: two species, filtered view of a 3-species dataset */
export const MOCK_ENDANGERED: EndangeredResponse = {
  count: 2,
  statusCounts: [
    { status: 'CR', count: 2 },
    { status: 'EN', count: 0 },
    { status: 'VU', count: 1 },
  ],
  threats: [
    { threat: 'Hunting & poaching', count: 2 },
    { threat: 'Fishing & bycatch', count: 1 },
  ],
  items: [
    { ...MOCK_FEATURED_SPECIES[0], conservation: {
      populationTrend: 'Decreasing', trendSource: 'Test source', trendSourceUrl: 'https://example.org/a',
      threats: ['Hunting & poaching'], actions: ['Protect forest'] } },
    { ...MOCK_FEATURED_SPECIES[1], conservation: {
      populationTrend: 'Unknown', trendSource: 'No reliable trend found', trendSourceUrl: 'https://example.org/b',
      threats: ['Fishing & bycatch', 'Hunting & poaching'], actions: ['Remove gillnets', 'Stop illegal fishing'] } },
  ],
};