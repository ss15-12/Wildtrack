import { IucnStatus } from './iucn';

/** Every animal group in the database, in display order */
export const SPECIES_CATEGORIES = ['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Invertebrate'] as const;

/** 'Mammal' | 'Bird' | ... : the type is derived from the array, so the two can never disagree */
export type SpeciesCategory = (typeof SPECIES_CATEGORIES)[number];

/**
 * The short form of a species, used in cards and lists.
 * Matches the JSON returned by GET /api/species.
 */
export interface SpeciesSummary {
  id: number;
  commonName: string;
  scientificName: string;
  category: SpeciesCategory;
  iucnStatus: IucnStatus;
  region: string;
  habitat: string;
  diet: string;
  summary: string;
  imageUrl: string | null;   // null = no photo, so the card shows a fallback
  imageCredit: string | null;
}

/** Response of GET /api/species and GET /api/species/featured */
export interface SpeciesListResponse {
  count: number;
  items: SpeciesSummary[];
}

/** Optional filters for GET /api/species */
export interface SpeciesFilters {
  search?: string;
  category?: SpeciesCategory;
  status?: IucnStatus;
  habitat?: string;
}