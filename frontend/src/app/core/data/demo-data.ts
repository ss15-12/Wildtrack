import { SpeciesSummary } from '../models/species';
import { SummaryStats } from '../models/summary-stats';

/*
 * DEMONSTRATION DATA (Day 2 to Day 3).
 * Counts are placeholders sized to our planned dataset, NOT real statistics.
 * Featured statuses were checked against IUCN Red List listings (Dec 2026).
 * Replaced by live API data on Day 4.
 */

export const DEMO_SUMMARY: SummaryStats = {
  totalSpecies: 40,
  threatenedSpecies: 18,
  totalSightings: 250,
  totalHabitats: 8,
  isDemo: true,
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