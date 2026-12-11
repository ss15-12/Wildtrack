import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsData } from '../models/analytics';
import { EndangeredFilters, EndangeredResponse, SpeciesWithConservation } from '../models/conservation';
import { DashboardData } from '../models/dashboard';
import { HabitatListResponse } from '../models/habitat';
import { MapFilters, MapResponse, Sighting, SightingFilters, SightingListResponse } from '../models/sightings';
import { SpeciesFilters, SpeciesListResponse, SpeciesSummary } from '../models/species';
import { SummaryStats } from '../models/summary-stats';

/**
 * The ONLY place components get wildlife data from.
 * Every method calls the Flask API; components never build URLs themselves.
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

  /** Species list with optional filters (Species explorer) */
  getSpecies(filters: SpeciesFilters = {}): Observable<SpeciesListResponse> {
    let params = new HttpParams();
    // Only send filters that have a value: ?search=tiger, not ?search=&status=
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<SpeciesListResponse>(`${this.api}/species`, { params });
  }

  /** One species, with its conservation profile if it is threatened (Species detail page) */
  getSpeciesById(id: number): Observable<SpeciesWithConservation> {
    return this.http.get<SpeciesWithConservation>(`${this.api}/species/${id}`);
  }

  /** Threatened species with trends, threats and actions (Endangered tracker) */
  getEndangered(filters: EndangeredFilters = {}): Observable<EndangeredResponse> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<EndangeredResponse>(`${this.api}/endangered`, { params });
  }

  /** One page of sighting history, newest first (Sightings page) */
  getSightings(filters: SightingFilters = {}): Observable<SightingListResponse> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, String(value));
    }
    return this.http.get<SightingListResponse>(`${this.api}/sightings`, { params });
  }

  /**
   * Submit a sighting. FormData (multipart/form-data) carries the text fields AND the optional photo.
   * Don't set a Content-Type header: the browser adds it, including the boundary between the parts.
   */
  createSighting(form: FormData): Observable<Sighting> {
    return this.http.post<Sighting>(`${this.api}/sightings`, form);
  }

  /** Every visible sighting as a light map point, no paging (Map page) */
  getMapPoints(filters: MapFilters = {}): Observable<MapResponse> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) params = params.set(key, String(value));
    }
    return this.http.get<MapResponse>(`${this.api}/sightings/map`, { params });
  }

  /** Full URL of a sighting photo (imagePath comes from the API) */
  sightingImageUrl(imagePath: string): string {
    return `${this.api}/${imagePath}`;
  }

  /** Results of the Python analysis: species dataset + GBIF occurrences (Analytics page) */
  getAnalytics(): Observable<AnalyticsData> {
    return this.http.get<AnalyticsData>(`${this.api}/analytics`);
  }

  /** Full URL of a ggplot2 figure drawn by the R analysis, e.g. 'trends.png' */
  analyticsFigureUrl(file: string): string {
    return `${this.api}/analytics/figures/${file}`;
  }

  /** Every habitat with its species count (habitat filter) */
  getHabitats(): Observable<HabitatListResponse> {
    return this.http.get<HabitatListResponse>(`${this.api}/habitats`);
  }
}