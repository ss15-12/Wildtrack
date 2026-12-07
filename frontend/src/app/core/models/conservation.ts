import { IucnStatus } from './iucn';
import { SpeciesCategory, SpeciesSummary } from './species';

/** The four population trend values used by the IUCN Red List */
export const POPULATION_TRENDS = ['Decreasing', 'Stable', 'Increasing', 'Unknown'] as const;
export type PopulationTrend = (typeof POPULATION_TRENDS)[number];

export interface TrendInfo {
  label: string;
  /** Arrow shown next to the label (decorative: screen readers hear the label) */
  symbol: string;
  description: string;
}

export const TREND_INFO: Record<PopulationTrend, TrendInfo> = {
  Decreasing: { label: 'Decreasing', symbol: '↘', description: 'The population is getting smaller.' },
  Stable: { label: 'Stable', symbol: '→', description: 'No clear increase or decrease.' },
  Increasing: { label: 'Increasing', symbol: '↗', description: 'The population is growing.' },
  Unknown: { label: 'Unknown', symbol: '?', description: 'There is not enough reliable data to tell.' },
};

/** The categories shown on the tracker: IUCN's three "threatened" categories */
export const THREATENED_STATUSES: IucnStatus[] = ['CR', 'EN', 'VU'];

/** Matches ConservationProfile.to_dict() in the Flask backend */
export interface ConservationProfile {
  populationTrend: PopulationTrend;
  trendSource: string;
  trendSourceUrl: string;
  threats: string[];
  actions: string[];
}

/** A threatened species with its profile: one item of GET /api/endangered */
export interface EndangeredSpecies extends SpeciesSummary {
  conservation: ConservationProfile;
}

/** GET /api/species/:id. Optional, because species that aren't threatened have no profile. */
export interface SpeciesWithConservation extends SpeciesSummary {
  conservation?: ConservationProfile | null;
}

export interface StatusCount {
  status: IucnStatus;
  count: number;
}

export interface ThreatOption {
  threat: string;
  count: number;
}

/** Response of GET /api/endangered */
export interface EndangeredResponse {
  count: number;
  statusCounts: StatusCount[];
  threats: ThreatOption[];
  items: EndangeredSpecies[];
}

/** Optional filters for GET /api/endangered */
export interface EndangeredFilters {
  status?: IucnStatus;
  category?: SpeciesCategory;
  trend?: PopulationTrend;
  threat?: string;
}