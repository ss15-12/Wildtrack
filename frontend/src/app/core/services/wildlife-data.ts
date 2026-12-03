import { Service } from '@angular/core';
import { Observable, of } from 'rxjs';
import { DEMO_DASHBOARD, DEMO_FEATURED_SPECIES, DEMO_SUMMARY } from '../data/demo-data';
import { DashboardData } from '../models/dashboard';
import { SpeciesSummary } from '../models/species';
import { SummaryStats } from '../models/summary-stats';

/**
 * The ONLY place components get wildlife data from.
 * Today it serves demo data with of(); on Day 4 each method body becomes an
 * HttpClient call. Components don't change, because the return types stay the same.
 */
@Service()
export class WildlifeData {
  getSummary(): Observable<SummaryStats> {
    return of(DEMO_SUMMARY);
  }

  getFeaturedSpecies(): Observable<SpeciesSummary[]> {
    return of(DEMO_FEATURED_SPECIES);
  }

  getDashboard(): Observable<DashboardData> {
    return of(DEMO_DASHBOARD);
  }
}