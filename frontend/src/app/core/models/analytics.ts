import { IucnStatus } from './iucn';

/** GET /api/analytics: written by analysis/python/analyse.py (see analysis/outputs/analytics.json) */
export interface AnalyticsData {
  generatedAt: string;
  species: SpeciesAnalysis;
  /** null until gbif_download.py has been run */
  gbif: GbifAnalysis | null;
}

/* ---------- Part 1: the WildTrack species dataset ---------- */

export interface StatusByCategory {
  category: string;
  CR: number;
  EN: number;
  VU: number;
  NT: number;
  LC: number;
  total: number;
  threatened: number;
  threatenedShare: number;
}

export interface SpeciesAnalysis {
  total: number;
  threatened: number;
  statusByCategory: StatusByCategory[];
  habitatByThreat: { habitat: string; threatened: number; notThreatened: number }[];
  trendCounts: { trend: string; count: number }[];
  threatCounts: { threat: string; count: number }[];
  insights: string[];
}

/* ---------- Part 2: GBIF occurrence records ---------- */

export interface CleaningStep {
  step: string;
  description: string;
  removed: number;
  remaining: number;
}

/** One line per species in a chart */
export interface SpeciesSeries {
  speciesId: number;
  commonName: string;
  counts: number[];
}

export interface GbifAnalysis {
  download: {
    downloadKey: string;
    doi: string;
    doiUrl: string;
    citation: string;
    createdAt: string;
    license: string | null;
    country: string;
    yearFrom: number;
    yearTo: number;
  };
  rawRecords: number;
  cleanRecords: number;
  cleaning: CleaningStep[];
  species: {
    speciesId: number;
    commonName: string;
    iucnStatus: IucnStatus | null;
    records: number;
    share: number;
    states: number;
    gridCells: number;
  }[];
  byYear: { years: number[]; series: SpeciesSeries[] };
  byMonth: { months: string[]; series: SpeciesSeries[] };
  byState: { states: string[]; series: SpeciesSeries[] };
  basisOfRecord: { basis: string; count: number }[];
  insights: string[];
}