import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import {
  EndangeredFilters, EndangeredResponse, POPULATION_TRENDS, PopulationTrend, THREATENED_STATUSES, TREND_INFO,
} from '../../core/models/conservation';
import { IUCN_STATUSES, IucnStatus } from '../../core/models/iucn';
import { SPECIES_CATEGORIES, SpeciesCategory } from '../../core/models/species';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ConservationInfo } from '../../shared/components/conservation-info/conservation-info';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';

@Component({
  selector: 'app-endangered',
  imports: [RouterLink, StatusBadge, ConservationInfo, ErrorState],
  templateUrl: './endangered.html',
  styleUrl: './endangered.css',
})
export class Endangered {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly router = inject(Router);

  /* ---------- 1. Filters come from the URL (same pattern as the Species explorer) ----------
   * /endangered?status=CR&trend=Decreasing  ->  status() === 'CR', trend() === 'Decreasing'
   */
  readonly status = input<string>();
  readonly category = input<string>();
  readonly trend = input<string>();
  readonly threat = input<string>();

  protected readonly categories = SPECIES_CATEGORIES;
  protected readonly trends = POPULATION_TRENDS.map((t) => TREND_INFO[t]);

  /** Valid filters only: a hand-edited URL like ?status=LC is ignored instead of breaking the page */
  protected readonly filters = computed<EndangeredFilters>(() => {
    const status = this.status()?.toUpperCase() as IucnStatus;
    const category = this.category() as SpeciesCategory;
    const trend = this.trend() as PopulationTrend;
    return {
      status: THREATENED_STATUSES.includes(status) ? status : undefined,
      category: SPECIES_CATEGORIES.includes(category) ? category : undefined,
      trend: POPULATION_TRENDS.includes(trend) ? trend : undefined,
      threat: this.threat()?.trim() || undefined,
    };
  });

  protected readonly hasActiveFilters = computed(() => Object.values(this.filters()).some(Boolean));

  /* ---------- 2. Data: re-fetched whenever filters() changes ---------- */
  protected readonly endangered = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.wildlifeData.getEndangered(params),
  });

  /** Keeps the previous results on screen while new ones load */
  protected readonly results = linkedSignal<EndangeredResponse | undefined, EndangeredResponse | undefined>({
    source: () => (this.endangered.hasValue() ? this.endangered.value() : undefined),
    computation: (latest, previous) => latest ?? previous?.value,
  });

  /** The three category tiles: count from the API + label and description from IUCN_STATUSES */
  protected readonly tiers = computed(() => {
    const counts = this.results()?.statusCounts ?? [];
    return THREATENED_STATUSES.map((code) => ({
      ...IUCN_STATUSES[code],
      count: counts.find((c) => c.status === code)?.count ?? 0,
    }));
  });

  protected readonly totalThreatened = computed(() => this.tiers().reduce((sum, t) => sum + t.count, 0));

  /* ---------- 3. Event handlers ---------- */

  /** Clicking a tile filters by that category; clicking the active tile again removes the filter */
  protected toggleStatus(code: IucnStatus): void {
    this.updateQuery({ status: this.filters().status === code ? null : code });
  }

  protected onFilterChange(key: 'category' | 'trend' | 'threat', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.updateQuery({ [key]: value || null });
  }

  protected clearFilters(): void {
    this.router.navigate([], { queryParams: {} });
  }

  private updateQuery(changes: Record<string, string | null>): void {
    this.router.navigate([], { queryParams: changes, queryParamsHandling: 'merge' });
  }
}