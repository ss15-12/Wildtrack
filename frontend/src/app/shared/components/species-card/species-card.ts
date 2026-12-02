import { NgOptimizedImage } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { SpeciesSummary } from '../../../core/models/species';
import { StatusBadge } from '../status-badge/status-badge';

/** Card showing one species. Reused by the explorer (Day 6) and tracker (Day 7). */
@Component({
  selector: 'app-species-card',
  imports: [NgOptimizedImage, StatusBadge],
  templateUrl: './species-card.html',
  styleUrl: './species-card.css',
})
export class SpeciesCard {
  readonly species = input.required<SpeciesSummary>();

  /** Set to true if the photo fails to load, which reveals the fallback */
  protected readonly imageFailed = signal(false);
}