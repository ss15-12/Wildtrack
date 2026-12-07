import { NgOptimizedImage } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { IUCN_STATUSES, IucnStatus } from '../../core/models/iucn';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ConservationInfo } from '../../shared/components/conservation-info/conservation-info';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { SpeciesCard } from '../../shared/components/species-card/species-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';

/** The IUCN scale from lowest to highest risk, drawn as a row of steps */
const RISK_SCALE: IucnStatus[] = ['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'EX'];

@Component({
  selector: 'app-species-detail',
  imports: [RouterLink, NgOptimizedImage, StatusBadge, SpeciesCard, ErrorState, ConservationInfo],
  templateUrl: './species-detail.html',
  styleUrl: './species-detail.css',
})
export class SpeciesDetail {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly title = inject(Title);

  /** The :id from the URL /species/:id (route parameters always arrive as strings) */
  readonly id = input.required<string>();

  /** The id as a number, or null for something like /species/abc */
  private readonly speciesId = computed(() => {
    const n = Number(this.id());
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  /** Loads the species. If params() returns undefined, the resource stays idle (no request). */
  protected readonly species = rxResource({
    params: () => this.speciesId() ?? undefined,
    stream: ({ params }) => this.wildlifeData.getSpeciesById(params),
  });

  /** Up to 3 other species that share this species' habitat. Waits until the species has loaded. */
  protected readonly related = rxResource({
    params: () => (this.species.hasValue() ? this.species.value() : undefined),
    stream: ({ params }) =>
      this.wildlifeData
        .getSpecies({ habitat: params.habitat })
        .pipe(map((r) => r.items.filter((s) => s.id !== params.id).slice(0, 3))),
  });

  /** True for a malformed id, or when the API answers 404 */
  protected readonly notFound = computed(() => {
    if (this.speciesId() === null) return true;
    const error = this.species.error() as { status?: number; cause?: { status?: number } } | undefined;
    return (error?.status ?? error?.cause?.status) === 404;
  });

  /** Full IUCN details (label + description) for the loaded species */
  protected readonly statusInfo = computed(() =>
    this.species.hasValue() ? IUCN_STATUSES[this.species.value().iucnStatus] : null,
  );

  protected readonly riskScale = RISK_SCALE.map((code) => IUCN_STATUSES[code]);

  /** External search links, built safely: encodeURIComponent escapes spaces and symbols */
  protected readonly links = computed(() => {
    if (!this.species.hasValue()) return null;
    const name = encodeURIComponent(this.species.value().scientificName);
    return {
      iucn: `https://www.iucnredlist.org/search?query=${name}&searchType=species`,
      gbif: `https://www.gbif.org/species/search?q=${name}`,
    };
  });

  protected readonly imageFailed = signal(false);

  constructor() {
    // Show the species name in the browser tab
    effect(() => {
      if (this.species.hasValue()) {
        this.title.setTitle(`${this.species.value().commonName} · WildTrack`);
      } else if (this.notFound()) {
        this.title.setTitle('Species not found · WildTrack');
      }
    });
  }
}