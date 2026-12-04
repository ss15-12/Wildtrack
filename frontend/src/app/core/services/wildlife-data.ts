import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DashboardData } from '../models/dashboard';
import { SpeciesFilters, SpeciesListResponse, SpeciesSummary } from '../models/species';
import { SummaryStats } from '../models/summary-stats';

/**
 * The ONLY place components get wildlife data from.
 * Since Day 4 every method calls the Flask API. The return types are exactly
 * what they were with demo data, so no component had to change how it uses them.
 */
@Service()
export class WildlifeData {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  getDashboard(): Observable<DashboardData> {
    return this.http.get<DashboardData>(`${this.api}/dashboard`);
  }

  /** Headline numbers: taken from the dashboard response */
  getSummary(): Observable<SummaryStats> {
    return this.getDashboard().pipe(map((d) => d.summary));
  }

  getFeaturedSpecies(): Observable<SpeciesSummary[]> {
    return this.http
      .get<SpeciesListResponse>(`${this.api}/species/featured`)
      .pipe(map((response) => response.items));
  }

  /** Used by the Species explorer (Day 6) */
  getSpecies(filters: SpeciesFilters = {}): Observable<SpeciesListResponse> {
    let params = new HttpParams();
    // Only send filters that have a value: ?search=tiger, not ?search=&status=
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<SpeciesListResponse>(`${this.api}/species`, { params });
  }

  /** Used by the species detail page (Day 6) */
  getSpeciesById(id: number): Observable<SpeciesSummary> {
    return this.http.get<SpeciesSummary>(`${this.api}/species/${id}`);
  }
}