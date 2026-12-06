/** One habitat with how many species use it. Matches GET /api/habitats. */
export interface Habitat {
  id: number;
  name: string;
  speciesCount: number;
}

export interface HabitatListResponse {
  count: number;
  items: Habitat[];
}