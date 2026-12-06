import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { IUCN_STATUSES, IucnStatus } from '../../core/models/iucn';
import { SPECIES_CATEGORIES, SpeciesCategory, SpeciesFilters, SpeciesListResponse } from '../../core/models/species';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { SpeciesCard } from '../../shared/components/species-card/species-card';

/** Statuses offered in the filter, in order of extinction risk */
const STATUS_OPTIONS: IucnStatus[] = ['CR', 'EN', 'VU', 'NT', 'LC'];

@Component({
  selector: 'app-species-explorer',
  imports: [SpeciesCard, ErrorState],
  templateUrl: './species-explorer.html',
  styleUrl: './species-explorer.css',
})
export class SpeciesExplorer {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly router = inject(Router);

  /* ---------- 1. The URL is the source of truth ----------
   * withComponentInputBinding() copies query parameters into these inputs:
   * /species?status=CR&habitat=Freshwater  ->  status() === 'CR', habitat() === 'Freshwater'
   */
  readonly search = input<string>();
  readonly category = input<string>();
  readonly status = input<string>();
  readonly habitat = input<string>();

  /** Options for the drop-downs */
  protected readonly categories = SPECIES_CATEGORIES;
  protected readonly statuses = STATUS_OPTIONS.map((code) => IUCN_STATUSES[code]);

  /** The filters actually sent to the API. Unknown values (a hand-edited URL) are ignored. */
  protected readonly filters = computed<SpeciesFilters>(() => {
    const category = this.category() as SpeciesCategory;
    const status = this.status()?.toUpperCase() as IucnStatus;
    return {
      search: this.search()?.trim() || undefined,
      category: SPECIES_CATEGORIES.includes(category) ? category : undefined,
      status: STATUS_OPTIONS.includes(status) ? status : undefined,
      habitat: this.habitat() || undefined,
    };
  });

  protected readonly hasActiveFilters = computed(() => Object.values(this.filters()).some(Boolean));

  /* ---------- 2. Data, re-fetched automatically whenever filters() changes ----------
   * rxResource calls `stream` with the current params; if the filters change while a request
   * is in flight, the old request is cancelled, so stale results can never overwrite new ones.
   */
  protected readonly species = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.wildlifeData.getSpecies(params),
  });

  protected readonly habitats = rxResource({
    stream: () => this.wildlifeData.getHabitats(),
  });

  /** Keeps showing the previous results while new ones load, so the grid doesn't flash */
  protected readonly results = linkedSignal<SpeciesListResponse | undefined, SpeciesListResponse | undefined>({
    // hasValue() is false while loading or after an error, so value() is only read when safe
    source: () => (this.species.hasValue() ? this.species.value() : undefined),
    computation: (latest, previous) => latest ?? previous?.value,
  });

  /* ---------- 3. Search box: instant typing, debounced URL updates ---------- */
  /** Every keystroke is pushed into this stream */
  private readonly searchInput$ = new Subject<string>();
  private lastPushedSearch = '';

  /** What's in the search box. Follows the URL, unless the URL change came from our own typing. */
  protected readonly searchText = linkedSignal<string | undefined, string>({
    source: () => this.search(),
    computation: (fromUrl, previous) =>
      previous && (fromUrl ?? '') === this.lastPushedSearch ? previous.value : (fromUrl ?? ''),
  });

  constructor() {
    // 300 ms after the user stops typing, write the search text into the URL
    this.searchInput$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((text) => {
      const trimmed = text.trim();
      if (trimmed === (this.search() ?? '')) return; // URL already says this: nothing to do
      this.lastPushedSearch = trimmed;
      this.updateQuery({ search: trimmed || null }, true);
    });
  }

  /* ---------- 4. Event handlers ---------- */
  protected onSearchInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.searchText.set(text);      // the box updates instantly...
    this.searchInput$.next(text);   // ...the URL (and the API call) waits for the pause
  }

  protected onFilterChange(key: 'category' | 'status' | 'habitat', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.updateQuery({ [key]: value || null });
  }

  protected clearFilters(): void {
    this.router.navigate([], { queryParams: {} });
  }

  /**
   * Merge changes into the current query string. null removes a parameter.
   * replaceUrl = true for typing, so each keystroke batch doesn't add a history entry.
   */
  private updateQuery(changes: Record<string, string | null>, replaceUrl = false): void {
    this.router.navigate([], { queryParams: changes, queryParamsHandling: 'merge', replaceUrl });
  }
}