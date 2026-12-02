import { Component, computed, input } from '@angular/core';
import { IUCN_STATUSES, IucnStatus } from '../../../core/models/iucn';

/** Coloured IUCN status pill, e.g. [CR] Critically Endangered */
@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.html',
  styleUrl: './status-badge.css',
})
export class StatusBadge {
  readonly status = input.required<IucnStatus>();
  /** compact = code only ("CR"), for tight spaces like map popups */
  readonly compact = input(false);

  /** Recalculates only when status() changes */
  protected readonly info = computed(() => IUCN_STATUSES[this.status()]);
}