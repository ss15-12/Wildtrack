import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { IUCN_STATUSES, IucnStatus } from '../../core/models/iucn';
import { MapFilters, MapPoint, SIGHTING_REGIONS, SightingRegion, SightingSource } from '../../core/models/sightings';
import { WildlifeData } from '../../core/services/wildlife-data';
import { DemoNotice } from '../../shared/components/demo-notice/demo-notice';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { SightingsMap } from '../../shared/components/sightings-map/sightings-map';
import { groupByLocation } from '../../shared/map/map-utils';

/** Categories that appear in the legend and the filter, most at risk first */
const LEGEND_STATUSES: IucnStatus[] = ['CR', 'EN', 'VU', 'NT', 'LC'];

@Component({
  selector: 'app-map',
  imports: [RouterLink, DecimalPipe, SightingsMap, DemoNotice, ErrorState],
  templateUrl: './map.html',
  styleUrl: './map.css',
})
export class MapPage {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly router = inject(Router);

  /* ---------- 1. Filters from the URL: /map?iucnStatus=CR&region=Asia ---------- */
  readonly speciesId = input<string>();
  readonly iucnStatus = input<string>();
  readonly region = input<string>();
  readonly source = input<string>();

  protected readonly regions = SIGHTING_REGIONS;
  protected readonly legend = LEGEND_STATUSES.map((code) => IUCN_STATUSES[code]);

  protected readonly filters = computed<MapFilters>(() => {
    const speciesId = Number(this.speciesId());
    const status = this.iucnStatus()?.toUpperCase() as IucnStatus;
    const region = this.region() as SightingRegion;
    const source = this.source() as SightingSource;
    return {
      speciesId: Number.isInteger(speciesId) && speciesId > 0 ? speciesId : undefined,
      iucnStatus: LEGEND_STATUSES.includes(status) ? status : undefined,
      region: SIGHTING_REGIONS.includes(region) ? region : undefined,
      source: source === 'demo' || source === 'user' ? source : undefined,
    };
  });

  protected readonly hasActiveFilters = computed(() => Object.values(this.filters()).some(Boolean));

  /* ---------- 2. Data ---------- */
  protected readonly points = rxResource({
    params: () => this.filters(),
    stream: ({ params }) => this.wildlifeData.getMapPoints(params),
  });

  protected readonly speciesOptions = rxResource({
    stream: () =>
      this.wildlifeData.getSpecies().pipe(
        map((r) => [...r.items].sort((a, b) => a.commonName.localeCompare(b.commonName))),
      ),
  });

  /** The points on the map. Keeps the previous points while new ones load, so the map doesn't flash empty. */
  protected readonly mapItems = linkedSignal<MapPoint[] | undefined, MapPoint[] | undefined>({
    source: () => (this.points.hasValue() ? this.points.value().items : undefined),
    computation: (latest, previous) => latest ?? previous?.value,
  });

  /** "141 sightings at 79 locations" */
  protected readonly summary = computed(() => {
    const items = this.mapItems();
    if (!items) return null;
    return { sightings: items.length, locations: groupByLocation(items).length };
  });

  /* ---------- 3. Events ---------- */
  protected onFilterChange(key: keyof MapFilters, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.router.navigate([], { queryParams: { [key]: value || null }, queryParamsHandling: 'merge' });
  }

  protected clearFilters(): void {
    this.router.navigate([], { queryParams: {} });
  }
}