import { Component, computed, input } from '@angular/core';
import { PopulationTrend, TREND_INFO } from '../../../core/models/conservation';

/** Arrow + label for a population trend, e.g. "↘ Decreasing" */
@Component({
  selector: 'app-trend-indicator',
  templateUrl: './trend-indicator.html',
  styleUrl: './trend-indicator.css',
})
export class TrendIndicator {
  readonly trend = input.required<PopulationTrend>();
  protected readonly info = computed(() => TREND_INFO[this.trend()]);
}