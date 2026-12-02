import { IucnStatus } from './iucn';

export type SpeciesCategory = 'Mammal' | 'Bird' | 'Reptile' | 'Amphibian' | 'Fish' | 'Invertebrate';

/**
 * The short form of a species, used in cards and lists.
 * Field names match the JSON the Flask API will return (camelCase) from Day 4.
 */
export interface SpeciesSummary {
  id: number;
  commonName: string;
  scientificName: string;
  category: SpeciesCategory;
  iucnStatus: IucnStatus;
  region: string;
  summary: string;
  imageUrl: string | null;   // null = no photo yet, so the card shows a fallback
  imageCredit: string | null;
}