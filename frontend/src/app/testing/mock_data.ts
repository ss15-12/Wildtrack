import { AnalyticsData } from '../core/models/analytics';
import { EndangeredResponse } from '../core/models/conservation';
import { DashboardData } from '../core/models/dashboard';
import { MapResponse, SightingListResponse } from '../core/models/sightings';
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

/** GET /api/sightings: page 1 of 2, one demo record and one user submission with a photo */
export const MOCK_SIGHTINGS: SightingListResponse = {
  count: 2,
  total: 14,
  page: 1,
  pages: 2,
  perPage: 12,
  items: [
    {
      id: 7, speciesId: 3, speciesName: 'Snow leopard', scientificName: 'Panthera uncia', iucnStatus: 'VU',
      observedOn: '2026-05-04', locationName: 'Ladakh, Indian Himalaya', region: 'Asia', latitude: 34, longitude: 77.5,
      habitat: 'Mountain', animalCount: 1, description: 'Demonstration record.', imagePath: null,
      source: 'demo', status: 'approved', createdAt: '2026-12-01T00:00:00+00:00',
    },
    {
      id: 8, speciesId: 1, speciesName: 'Sumatran orangutan', scientificName: 'Pongo abelii', iucnStatus: 'CR',
      observedOn: '2026-04-20', locationName: 'Leuser Ecosystem', region: 'Asia', latitude: 4, longitude: 97.5,
      habitat: 'Tropical forest', animalCount: 2, description: null, imagePath: 'sightings/images/abc.jpg',
      source: 'user', status: 'pending', createdAt: '2026-12-02T00:00:00+00:00',
    },
  ],
};

/** GET /api/sightings/map: three points, two of them at the same generalised location */
export const MOCK_MAP: MapResponse = {
  count: 3,
  items: [
    { id: 1, speciesId: 3, speciesName: 'Snow leopard', iucnStatus: 'VU', latitude: 34, longitude: 77.5, precisionKm: 50,
      observedOn: '2026-05-04', locationName: 'Ladakh', animalCount: 1, source: 'demo', status: 'approved' },
    { id: 2, speciesId: 1, speciesName: 'Sumatran orangutan', iucnStatus: 'CR', latitude: 34, longitude: 77.5, precisionKm: 50,
      observedOn: '2026-04-01', locationName: 'Ladakh', animalCount: 2, source: 'demo', status: 'approved' },
    { id: 3, speciesId: 2, speciesName: 'Vaquita', iucnStatus: 'CR', latitude: 31, longitude: -114.5, precisionKm: 50,
      observedOn: '2026-03-01', locationName: 'Upper Gulf of California', animalCount: 1, source: 'user', status: 'pending' },
  ],
};

/** GET /api/analytics: a tiny analysis with two GBIF species */
export const MOCK_ANALYTICS: AnalyticsData = {
  generatedAt: '2026-12-10T00:00:00+00:00',
  species: {
    total: 3,
    threatened: 2,
    statusByCategory: [
      { category: 'Mammal', CR: 1, EN: 0, VU: 1, NT: 0, LC: 1, total: 3, threatened: 2, threatenedShare: 0.667 },
    ],
    habitatByThreat: [{ habitat: 'Mountain', threatened: 1, notThreatened: 0 }],
    trendCounts: [{ trend: 'Decreasing', count: 2 }, { trend: 'Stable', count: 0 }, { trend: 'Increasing', count: 0 }, { trend: 'Unknown', count: 0 }],
    threatCounts: [{ threat: 'Habitat loss', count: 2 }],
    insights: ['2 of 3 species (67%) are threatened.'],
  },
  gbif: {
    download: {
      downloadKey: '0001-26', doi: '10.15468/dl.test', doiUrl: 'https://doi.org/10.15468/dl.test',
      citation: 'GBIF.org (2026-12-10) GBIF Occurrence Download https://doi.org/10.15468/dl.test',
      createdAt: '2026-12-10T01:00:00', license: null, country: 'AU', yearFrom: 2024, yearTo: 2025,
    },
    rawRecords: 200,
    cleanRecords: 150,
    cleaning: [
      { step: 'Downloaded', description: 'Records in the GBIF download', removed: 0, remaining: 200 },
      { step: 'Duplicates', description: 'Same species, place and date', removed: 50, remaining: 150 },
    ],
    species: [
      { speciesId: 11, commonName: 'Koala', iucnStatus: 'VU', records: 100, share: 0.667, states: 3, gridCells: 20 },
      { speciesId: 33, commonName: 'Whale shark', iucnStatus: 'EN', records: 50, share: 0.333, states: 1, gridCells: 4 },
    ],
    byYear: { years: [2024, 2025], series: [
      { speciesId: 11, commonName: 'Koala', counts: [40, 60] },
      { speciesId: 33, commonName: 'Whale shark', counts: [20, 30] },
    ] },
    byMonth: { months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], series: [
      { speciesId: 11, commonName: 'Koala', counts: [8, 8, 8, 9, 9, 8, 8, 8, 8, 9, 9, 8] },
      { speciesId: 33, commonName: 'Whale shark', counts: [0, 0, 5, 15, 20, 5, 5, 0, 0, 0, 0, 0] },
    ] },
    byState: { states: ['Queensland', 'Western Australia'], series: [
      { speciesId: 11, commonName: 'Koala', counts: [100, 0] },
      { speciesId: 33, commonName: 'Whale shark', counts: [0, 50] },
    ] },
    basisOfRecord: [{ basis: 'HUMAN_OBSERVATION', count: 140 }, { basis: 'PRESERVED_SPECIMEN', count: 10 }],
    insights: ['Koala accounts for 67% of the cleaned records.'],
  },
};