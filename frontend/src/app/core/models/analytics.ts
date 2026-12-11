import { IucnStatus } from './iucn';

/** GET /api/analytics: written by analysis/python/analyse.py (see analysis/outputs/analytics.json) */
export interface AnalyticsData {
  generatedAt: string;
  species: SpeciesAnalysis;
  /** null until gbif_download.py has been run */
  gbif: GbifAnalysis | null;
  /** R statistics (Day 11): null until analysis/r/analyse.R has been run */
  statistics: RStatistics | null;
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

/* ---------- Part 3: R statistics (analysis/outputs/r_results.json) ---------- */

export type TrendVerdict = 'Recorded more often' | 'Recorded less often' | 'No clear change';
export type EffectStrength = 'negligible' | 'small' | 'medium' | 'large';

export interface TrendResult {
  speciesId: number;
  commonName: string;
  iucnStatus: IucnStatus;
  model: string;
  /** % change in records per year, with its 95% confidence interval */
  changePerYear: number;
  ciLow: number;
  ciHigh: number;
  pValue: number;
  /** Holm-adjusted for testing several species */
  pAdjusted: number;
  poissonDispersion: number;
  verdict: TrendVerdict;
}

export interface SeasonalityResult {
  speciesId: number;
  commonName: string;
  records: number;
  peakMonth: string;
  peakShare: number;
  chiSquare: number;
  df: number;
  pValue: number;
  /** Cohen's w */
  effectSize: number;
  strength: EffectStrength;
}

export interface FigureInfo {
  file: string;
  title: string;
  alt: string;
  width: number;
  height: number;
}

export interface RStatistics {
  generatedAt: string;
  rVersion: string;
  packages: Record<string, string>;
  yearsAnalysed: { from: number; to: number; excluded: number[]; reason: string };
  trends: TrendResult[];
  seasonality: SeasonalityResult[];
  states: {
    recordsUsed: number;
    recordsWithoutState: number;
    states: string[];
    chiSquare: number;
    df: number;
    pValue: number;
    cramersV: number;
    strength: EffectStrength;
    mainStates: { commonName: string; state: string; share: number }[];
  };
  speciesStatus: {
    test: string;
    species: number;
    pValue: number;
    table: { category: string; threatened: number; notThreatened: number }[];
    conclusion: string;
  };
  figures: FigureInfo[];
  insights: string[];
}