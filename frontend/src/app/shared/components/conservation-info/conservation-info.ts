import { Component, input } from '@angular/core';
import { ConservationProfile } from '../../../core/models/conservation';
import { TrendIndicator } from '../trend-indicator/trend-indicator';

/**
 * Trend, threats and recommended actions for one species.
 * Used by the Endangered tracker rows and the Species detail page, so both always match.
 */
@Component({
  selector: 'app-conservation-info',
  imports: [TrendIndicator],
  templateUrl: './conservation-info.html',
  styleUrl: './conservation-info.css',
})
export class ConservationInfo {
  readonly profile = input.required<ConservationProfile>();
}