import { Component, input } from '@angular/core';

/**
 * Card frame for a chart: title, subtitle, data-source tag,
 * and whatever is placed between <app-chart-card> tags (content projection).
 */
@Component({
  selector: 'app-chart-card',
  templateUrl: './chart-card.html',
  styleUrl: './chart-card.css',
})
export class ChartCard {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  /** Where the numbers come from, shown as a small tag */
  readonly source = input.required<string>();
  /** Highlights the tag so demonstration data is impossible to miss */
  readonly demo = input(false);
}