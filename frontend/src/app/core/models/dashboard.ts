import { IucnStatus } from './iucn';
import { SpeciesCategory } from './species';
import { SummaryStats } from './summary-stats';

/** A label with a count, e.g. { label: 'Asia', count: 64 } */
export interface CountItem {
  label: string;
  count: number;
}

export interface StatusCount {
  status: IucnStatus;
  count: number;
}

export interface CategoryThreat {
  category: SpeciesCategory;
  threatened: number;    // CR + EN + VU
  notThreatened: number; // NT, LC, DD, ...
}

/** Everything the dashboard needs in one object: the shape of GET /api/dashboard (Day 4) */
export interface DashboardData {
  summary: SummaryStats;
  statusCounts: StatusCount[];
  categoryThreats: CategoryThreat[];
  sightingsByRegion: CountItem[];
  topRecordedSpecies: CountItem[];
  /** true while sighting figures are demonstration records */
  sightingsAreDemo: boolean;
}