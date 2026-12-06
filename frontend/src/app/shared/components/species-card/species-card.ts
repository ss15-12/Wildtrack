import { NgOptimizedImage } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpeciesSummary } from '../../../core/models/species';
import { StatusBadge } from '../status-badge/status-badge';

/** Card showing one species. The whole card links to its detail page (/species/:id). */
@Component({
  selector: 'app-species-card',
  imports: [NgOptimizedImage, RouterLink, StatusBadge],
  templateUrl: './species-card.html',
  styleUrl: './species-card.css',
})
export class SpeciesCard {
  readonly species = input.required<SpeciesSummary>();

  /** Set to true if the photo fails to load, which reveals the fallback */
  protected readonly imageFailed = signal(false);
}