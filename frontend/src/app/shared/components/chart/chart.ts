import { Component, ElementRef, afterRenderEffect, input, viewChild } from '@angular/core';
import { Chart, ChartConfiguration } from 'chart.js';
import { setupCharts } from '../../utils/chart-theme';

/**
 * Thin Angular wrapper around one Chart.js chart.
 * Give it a config; it creates the chart, and re-creates it whenever the config changes.
 */
@Component({
  selector: 'app-chart',
  templateUrl: './chart.html',
  styleUrl: './chart.css',
})
export class ChartView {
  readonly config = input.required<ChartConfiguration>();
  /** Text read by screen readers, since a canvas has no readable content */
  readonly label = input.required<string>();
  readonly height = input(300);

  /** Reference to the <canvas #canvas> element in the template */
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    setupCharts();

    // Runs after Angular has rendered the canvas into the page,
    // and again whenever config() changes
    afterRenderEffect((onCleanup) => {
      const chart = new Chart(this.canvas().nativeElement, this.config());
      // Destroy the old chart before drawing a new one / when the component is removed.
      // Skipping this leaks memory and causes "Canvas is already in use" errors.
      onCleanup(() => chart.destroy());
    });
  }
}