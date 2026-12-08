import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, map } from 'rxjs';
import {
  SIGHTING_REGIONS, Sighting, SightingFilters, SightingListResponse, SightingRegion, SightingSource,
  locationPrecisionKm,
} from '../../core/models/sightings';
import { WildlifeData } from '../../core/services/wildlife-data';
import { DemoNotice } from '../../shared/components/demo-notice/demo-notice';
import { ErrorState } from '../../shared/components/error-state/error-state';

@Component({
  selector: 'app-sightings',
  imports: [RouterLink, DatePipe, DecimalPipe, DemoNotice, ErrorState],
  templateUrl: './sightings.html',
  styleUrl: './sightings.css',
})
export class Sightings {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly router = inject(Router);

  /* ---------- 1. Filters and page number come from the URL ---------- */
  readonly search = input<string>();
  readonly speciesId = input<string>();
  readonly region = input<string>();
  readonly source = input<string>();
  readonly page = input<string>();

  protected readonly regions = SIGHTING_REGIONS;

  protected readonly filters = computed<SightingFilters>(() => {
    const speciesId = Number(this.speciesId());
    const page = Number(this.page());
    const region = this.region() as SightingRegion;
    const source = this.source() as SightingSource;
    return {
      search: this.search()?.trim() || undefined,
      speciesId: Number.isInteger(speciesId) && speciesId > 0 ? speciesId : undefined,
      region: SIGHTING_REGIONS.includes(region) ? region : undefined,
      source: source === 'demo' || source === 'user' ? source : undefined,
      page: Number.isInteger(page) && page > 1 ? page : undefined,   // page 1 is the default
    };
  });

  protected readonly hasActiveFilters = computed(() => {
    const { page, ...rest } = this.filters();
    return Object.values(rest).some(Boolean);
  });

  /* ---------- 2. Data ---------- */
  protected readonly sightings = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.wildlifeData.getSightings(params),
  });

  /** Species for the drop-down, A–Z */
  protected readonly speciesOptions = rxResource({
    stream: () =>
      this.wildlifeData.getSpecies().pipe(
        map((r) => [...r.items].sort((a, b) => a.commonName.localeCompare(b.commonName))),
      ),
  });

  protected readonly results = linkedSignal<SightingListResponse | undefined, SightingListResponse | undefined>({
    source: () => (this.sightings.hasValue() ? this.sightings.value() : undefined),
    computation: (latest, previous) => latest ?? previous?.value,
  });

  /** "Showing 13–24 of 141" */
  protected readonly range = computed(() => {
    const r = this.results();
    if (!r || r.total === 0) return null;
    const first = (r.page - 1) * r.perPage + 1;
    return { first, last: first + r.count - 1, total: r.total };
  });

  /* ---------- 3. Search box (same debounce pattern as the Species explorer) ---------- */
  private readonly searchInput$ = new Subject<string>();
  private lastPushedSearch = '';

  protected readonly searchText = linkedSignal<string | undefined, string>({
    source: () => this.search(),
    computation: (fromUrl, previous) =>
      previous && (fromUrl ?? '') === this.lastPushedSearch ? previous.value : (fromUrl ?? ''),
  });

  constructor() {
    this.searchInput$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((text) => {
      const trimmed = text.trim();
      if (trimmed === (this.search() ?? '')) return;
      this.lastPushedSearch = trimmed;
      this.updateQuery({ search: trimmed || null }, true);
    });
  }

  /* ---------- 4. Helpers used by the template ---------- */
  protected imageUrl(s: Sighting): string | null {
    return s.imagePath ? this.wildlifeData.sightingImageUrl(s.imagePath) : null;
  }

  protected precisionKm(s: Sighting): number {
    return locationPrecisionKm(s.iucnStatus);
  }

  /* ---------- 5. Event handlers ---------- */
  protected onSearchInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.searchText.set(text);
    this.searchInput$.next(text);
  }

  protected onFilterChange(key: 'speciesId' | 'region' | 'source', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.updateQuery({ [key]: value || null });
  }

  protected goToPage(page: number): void {
    this.router.navigate([], {
      queryParams: { page: page > 1 ? page : null },
      queryParamsHandling: 'merge',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected clearFilters(): void {
    this.router.navigate([], { queryParams: {} });
  }

  /** Any filter change starts again from page 1 (page: null removes it from the URL) */
  private updateQuery(changes: Record<string, string | null>, replaceUrl = false): void {
    this.router.navigate([], {
      queryParams: { ...changes, page: null },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}