import { IucnStatus } from './iucn';

/** Regions a sighting can be recorded in (must match REGIONS in sighting_service.py) */
export const SIGHTING_REGIONS = [
  'Africa', 'Antarctic', 'Arctic', 'Asia', 'Europe',
  'Global oceans', 'North America', 'Oceania', 'South America',
] as const;
export type SightingRegion = (typeof SIGHTING_REGIONS)[number];

/** demo = generated demonstration record; user = submitted through the form */
export type SightingSource = 'demo' | 'user';
export type SightingStatus = 'pending' | 'approved' | 'rejected';

/** Matches Sighting.to_dict() in the Flask backend */
export interface Sighting {
  id: number;
  speciesId: number;
  speciesName: string;
  scientificName: string;
  iucnStatus: IucnStatus;
  observedOn: string;          // ISO date, e.g. "2026-05-04"
  locationName: string;
  region: SightingRegion;
  latitude: number;            // already generalised by the server
  longitude: number;
  habitat: string | null;
  animalCount: number;
  description: string | null;
  imagePath: string | null;    // relative to the API address, e.g. "sightings/images/abc.jpg"
  source: SightingSource;
  status: SightingStatus;
  createdAt: string | null;
}

/** GET /api/sightings: one page of results */
export interface SightingListResponse {
  count: number;     // items on this page
  total: number;     // items across all pages
  page: number;
  pages: number;
  perPage: number;
  items: Sighting[];
}

export interface SightingFilters {
  search?: string;
  speciesId?: number;
  region?: SightingRegion;
  source?: SightingSource;
  page?: number;
}

/** Body of a 422 response: one message per invalid field */
export interface ValidationErrorResponse {
  error: string;
  message: string;
  fields: Record<string, string>;
}

/** The server rounds coordinates to this precision (km), more coarsely for threatened species */
export function locationPrecisionKm(status: IucnStatus): number {
  return ['CR', 'EN', 'VU'].includes(status) ? 50 : 10;
}

/** One point on the map: GET /api/sightings/map (coordinates already generalised by the server) */
export interface MapPoint {
  id: number;
  speciesId: number;
  speciesName: string;
  iucnStatus: IucnStatus;
  latitude: number;
  longitude: number;
  precisionKm: number;
  observedOn: string;
  locationName: string;
  animalCount: number;
  source: SightingSource;
  status: SightingStatus;
}

export interface MapResponse {
  count: number;
  items: MapPoint[];
}

export interface MapFilters {
  speciesId?: number;
  iucnStatus?: IucnStatus;
  region?: SightingRegion;
  source?: SightingSource;
}