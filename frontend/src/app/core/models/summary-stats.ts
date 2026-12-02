/** Headline numbers. Same shape as GET /api/dashboard/summary (Day 4). */
export interface SummaryStats {
  totalSpecies: number;
  threatenedSpecies: number; // CR + EN + VU
  totalSightings: number;
  totalHabitats: number;
  /** true while numbers are demonstration placeholders, not database counts */
  isDemo: boolean;
}