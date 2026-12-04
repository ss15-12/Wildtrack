import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ChartConfiguration } from 'chart.js';
import { catchError, of } from 'rxjs';
import { IUCN_STATUSES } from '../../core/models/iucn';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ChartView } from '../../shared/components/chart/chart';
import { ChartCard } from '../../shared/components/chart-card/chart-card';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { cssVar } from '../../shared/utils/chart-theme';

@Component({
  selector: 'app-dashboard',
  imports: [StatCard, ChartCard, ChartView, ErrorState],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  private readonly wildlifeData = inject(WildlifeData);

  /** true if the API request failed */
  protected readonly loadError = signal(false);

  /** undefined while loading (or after an error), then the full dashboard object */
  protected readonly data = toSignal(
    this.wildlifeData.getDashboard().pipe(
      catchError(() => {
        this.loadError.set(true);
        return of(undefined);
      }),
    ),
  );

  /* ---------- 1. Doughnut: species by IUCN status ---------- */
  protected readonly statusChart = computed<ChartConfiguration<'doughnut'> | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      type: 'doughnut',
      data: {
        labels: d.statusCounts.map((s) => IUCN_STATUSES[s.status].label),
        datasets: [
          {
            data: d.statusCounts.map((s) => s.count),
            // Same colours as the status badges, read from styles.css
            backgroundColor: d.statusCounts.map((s) => cssVar(`--status-${s.status.toLowerCase()}`)),
            borderColor: '#fff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        maintainAspectRatio: false, // fill the wrapper's height instead of a fixed ratio
        cutout: '62%',              // size of the hole
        plugins: {
          // Legend beside the chart on wide screens, underneath on phones
          legend: { position: window.innerWidth < 600 ? 'bottom' : 'right' },
        },
      },
    };
  });

  /* ---------- 2. Stacked bar: threatened vs not, per animal group ---------- */
  protected readonly categoryChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.categoryThreats.map((c) => c.category),
        datasets: [
          {
            label: 'Threatened (CR, EN, VU)',
            data: d.categoryThreats.map((c) => c.threatened),
            backgroundColor: cssVar('--status-cr'),
            borderRadius: 4,
          },
          {
            label: 'Not threatened',
            data: d.categoryThreats.map((c) => c.notThreatened),
            backgroundColor: cssVar('--status-lc'),
            borderRadius: 4,
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'Species' } },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  /* ---------- 3. Bar: sightings by region (demo) ---------- */
  protected readonly regionChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.sightingsByRegion.map((r) => r.label),
        datasets: [
          {
            label: 'Sightings',
            data: d.sightingsByRegion.map((r) => r.count),
            backgroundColor: cssVar('--color-moss'),
            hoverBackgroundColor: cssVar('--color-forest'),
            borderRadius: 4,
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, ticks: { precision: 0 } },
        },
        plugins: { legend: { display: false } }, // one dataset: the title says it all
      },
    };
  });

  /* ---------- 4. Horizontal bar: most-recorded species (demo) ---------- */
  protected readonly topSpeciesChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const d = this.data();
    if (!d) return null;
    return {
      type: 'bar',
      data: {
        labels: d.topRecordedSpecies.map((s) => s.label),
        datasets: [
          {
            label: 'Sightings',
            data: d.topRecordedSpecies.map((s) => s.count),
            backgroundColor: cssVar('--color-earth'),
            hoverBackgroundColor: cssVar('--color-forest'),
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',             // horizontal bars: long species names stay readable
        maintainAspectRatio: false,
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 } },
          y: { grid: { display: false } },
        },
        plugins: { legend: { display: false } },
      },
    };
  });

  /* ---------- Screen-reader summaries of each chart ---------- */
  protected readonly statusLabel = computed(() =>
    (this.data()?.statusCounts ?? [])
      .map((s) => `${s.count} ${IUCN_STATUSES[s.status].label}`)
      .join(', '),
  );

  protected readonly categoryLabel = computed(() =>
    (this.data()?.categoryThreats ?? [])
      .map((c) => `${c.category}: ${c.threatened} threatened, ${c.notThreatened} not threatened`)
      .join('; '),
  );

  protected readonly regionLabel = computed(() =>
    (this.data()?.sightingsByRegion ?? []).map((r) => `${r.label} ${r.count}`).join(', '),
  );

  protected readonly topSpeciesLabel = computed(() =>
    (this.data()?.topRecordedSpecies ?? []).map((s) => `${s.label} ${s.count}`).join(', '),
  );

  /** Share of species that are threatened, e.g. 83 (%) */
  protected readonly threatenedPercent = computed(() => {
    const s = this.data()?.summary;
    return s ? Math.round((s.threatenedSpecies / s.totalSpecies) * 100) : 0;
  });
}