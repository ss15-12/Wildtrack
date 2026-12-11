import { DecimalPipe, PercentPipe, SlicePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { IUCN_STATUSES } from '../../core/models/iucn';
import { FigureInfo, SpeciesSeries, TrendVerdict } from '../../core/models/analytics';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ChartView } from '../../shared/components/chart/chart';
import { ChartCard } from '../../shared/components/chart-card/chart-card';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { cssVar } from '../../shared/utils/chart-theme';

/** The five categories present in WildTrack, most at risk first */
const STATUS_ORDER = ['CR', 'EN', 'VU', 'NT', 'LC'] as const;

/** One colour per GBIF species, in download order (design tokens from styles.css) */
const SERIES_TOKENS = ['--color-forest', '--color-accent-sky', '--color-earth', '--status-vu', '--status-cr'];

/** GBIF's basisOfRecord codes in plain words */
const BASIS_LABELS: Record<string, string> = {
  HUMAN_OBSERVATION: 'Human observation',
  MACHINE_OBSERVATION: 'Machine observation (camera, sensor)',
  PRESERVED_SPECIMEN: 'Museum specimen',
  MATERIAL_SAMPLE: 'Material sample (e.g. DNA)',
  OCCURRENCE: 'Occurrence (unspecified)',
  OBSERVATION: 'Observation (unspecified)',
  MATERIAL_CITATION: 'Cited in literature',
  UNKNOWN: 'Not stated',
};

/** 0.0000012 -> '< 0.001'; 0.312 -> '0.312' (the usual way to report p-values) */
export function formatP(p: number): string {
  return p < 0.001 ? '< 0.001' : p.toFixed(3);
}

/** 21.3 -> '+21.3%', -9.9 -> '−9.9%' (with a real minus sign, easier to read than a hyphen) */
export function signedPercent(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`;
}

/** Colour of the verdict badge in the trend table */
const VERDICT_TONE: Record<TrendVerdict, 'up' | 'down' | 'flat'> = {
  'Recorded more often': 'up',
  'Recorded less often': 'down',
  'No clear change': 'flat',
};

@Component({
  selector: 'app-analytics',
  imports: [RouterLink, DecimalPipe, PercentPipe, SlicePipe, ChartCard, ChartView, StatCard, ErrorState],
  templateUrl: './analytics.html',
  styleUrl: './analytics.css',
})
export class Analytics {
  private readonly wildlifeData = inject(WildlifeData);

  protected readonly analytics = rxResource({ stream: () => this.wildlifeData.getAnalytics() });

  /** 404 means the API works but analyse.py hasn't produced its file yet */
  protected readonly notGenerated = computed(() => {
    const error = this.analytics.error() as HttpErrorResponse | { cause?: HttpErrorResponse } | undefined;
    const status = (error as HttpErrorResponse)?.status ?? (error as { cause?: HttpErrorResponse })?.cause?.status;
    return status === 404;
  });

  protected readonly data = computed(() => (this.analytics.hasValue() ? this.analytics.value() : undefined));
  protected readonly gbif = computed(() => this.data()?.gbif ?? null);

  /* =========================================================
   * Part 1: the WildTrack species dataset
   * ========================================================= */

  /** Stacked bars: how many species of each IUCN category are in each animal group */
  protected readonly statusChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const rows = this.data()?.species.statusByCategory;
    if (!rows) return null;
    return {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.category),
        datasets: STATUS_ORDER.map((code) => ({
          label: IUCN_STATUSES[code].label,
          data: rows.map((r) => r[code]),
          backgroundColor: cssVar(`--status-${code.toLowerCase()}`),
          borderRadius: 3,
        })),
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

  /** Horizontal stacked bars: threatened vs not threatened species per habitat */
  protected readonly habitatChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const rows = this.data()?.species.habitatByThreat;
    if (!rows) return null;
    return {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.habitat),
        datasets: [
          { label: 'Threatened', data: rows.map((r) => r.threatened), backgroundColor: cssVar('--status-cr'), borderRadius: 3 },
          { label: 'Not threatened', data: rows.map((r) => r.notThreatened), backgroundColor: cssVar('--status-lc'), borderRadius: 3 },
        ],
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
          y: { stacked: true, grid: { display: false } },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  /** Doughnut: population trend of the threatened species */
  protected readonly trendChart = computed<ChartConfiguration<'doughnut'> | null>(() => {
    const rows = this.data()?.species.trendCounts;
    if (!rows) return null;
    const colours: Record<string, string> = {
      Decreasing: cssVar('--color-danger'), Stable: cssVar('--color-warning'),
      Increasing: cssVar('--color-success'), Unknown: cssVar('--status-dd'),
    };
    return {
      type: 'doughnut',
      data: {
        labels: rows.map((r) => r.trend),
        datasets: [{ data: rows.map((r) => r.count), backgroundColor: rows.map((r) => colours[r.trend]), borderColor: '#fff', borderWidth: 2 }],
      },
      options: {
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: window.innerWidth < 600 ? 'bottom' : 'right' } },
      },
    };
  });

  /** Horizontal bars: how many threatened species each threat affects */
  protected readonly threatChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const rows = this.data()?.species.threatCounts;
    if (!rows) return null;
    return {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.threat),
        datasets: [{ label: 'Species', data: rows.map((r) => r.count), backgroundColor: cssVar('--color-earth'), borderRadius: 3 }],
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { grid: { display: false } } },
        plugins: { legend: { display: false } },
      },
    };
  });

  /* =========================================================
   * Part 2: GBIF occurrences
   * ========================================================= */

  /** Line per species: records per year */
  protected readonly yearChart = computed<ChartConfiguration<'line'> | null>(() => {
    const g = this.gbif();
    if (!g) return null;
    return this.lineChart(g.byYear.years.map(String), g.byYear.series, 'Records');
  });

  /**
   * Line per species: share of that species' records in each month.
   * Percentages (not counts) so a rare species' seasonal pattern is as visible as a common one's.
   */
  protected readonly monthChart = computed<ChartConfiguration<'line'> | null>(() => {
    const g = this.gbif();
    if (!g) return null;
    const asShares = g.byMonth.series.map((s) => {
      const total = s.counts.reduce((a, b) => a + b, 0) || 1;
      return { ...s, counts: s.counts.map((c) => Math.round((c / total) * 1000) / 10) };
    });
    const config = this.lineChart(g.byMonth.months, asShares, '% of the species\' records');
    config.options!.plugins!.tooltip = { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%` } };
    return config;
  });

  /** Stacked horizontal bars: records per state, split by species */
  protected readonly stateChart = computed<ChartConfiguration<'bar'> | null>(() => {
    const g = this.gbif();
    if (!g) return null;
    return {
      type: 'bar',
      data: {
        labels: g.byState.states,
        datasets: g.byState.series.map((s, i) => ({
          label: s.commonName, data: s.counts, backgroundColor: cssVar(SERIES_TOKENS[i % SERIES_TOKENS.length]),
        })),
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        scales: { x: { stacked: true, beginAtZero: true }, y: { stacked: true, grid: { display: false } } },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  });

  /** Doughnut: what kind of record each occurrence is */
  protected readonly basisChart = computed<ChartConfiguration<'doughnut'> | null>(() => {
    const g = this.gbif();
    if (!g) return null;
    const tokens = ['--color-forest', '--color-accent-sky', '--color-earth', '--color-moss', '--status-vu', '--status-dd'];
    return {
      type: 'doughnut',
      data: {
        labels: g.basisOfRecord.map((b) => BASIS_LABELS[b.basis] ?? b.basis),
        datasets: [{
          data: g.basisOfRecord.map((b) => b.count),
          backgroundColor: g.basisOfRecord.map((_, i) => cssVar(tokens[i % tokens.length])),
          borderColor: '#fff', borderWidth: 2,
        }],
      },
      options: {
        maintainAspectRatio: false,
        cutout: '60%',
        plugins: { legend: { position: window.innerWidth < 600 ? 'bottom' : 'right' } },
      },
    };
  });

  /* =========================================================
   * Part 3: R statistics
   * ========================================================= */

  protected readonly statistics = computed(() => this.data()?.statistics ?? null);

  /** Trend table rows, formatted once here so the template stays simple */
  protected readonly trendRows = computed(() =>
    (this.statistics()?.trends ?? []).map((t) => ({
      ...t,
      change: signedPercent(t.changePerYear),
      interval: `${signedPercent(t.ciLow)} to ${signedPercent(t.ciHigh)}`,
      p: formatP(t.pAdjusted),
      tone: VERDICT_TONE[t.verdict],
    })),
  );

  protected readonly seasonRows = computed(() =>
    (this.statistics()?.seasonality ?? []).map((s) => ({ ...s, w: s.effectSize.toFixed(2) })),
  );

  /** Figures by file name, each with the URL Flask serves it from */
  protected readonly figures = computed(() => {
    const byFile: Record<string, FigureInfo & { url: string }> = {};
    for (const f of this.statistics()?.figures ?? []) {
      byFile[f.file] = { ...f, url: this.wildlifeData.analyticsFigureUrl(f.file) };
    }
    return byFile;
  });

  protected readonly formatP = formatP;

  protected readonly removedShare = computed(() => {
    const g = this.gbif();
    return g && g.rawRecords ? (g.rawRecords - g.cleanRecords) / g.rawRecords : 0;
  });

  /* ---------- Screen-reader summaries ---------- */
  protected readonly statusLabel = computed(() =>
    (this.data()?.species.statusByCategory ?? []).map((r) => `${r.category}: ${r.threatened} of ${r.total} threatened`).join('; '));
  protected readonly habitatLabel = computed(() =>
    (this.data()?.species.habitatByThreat ?? []).map((r) => `${r.habitat}: ${r.threatened} threatened`).join('; '));
  protected readonly trendLabel = computed(() =>
    (this.data()?.species.trendCounts ?? []).map((r) => `${r.count} ${r.trend}`).join(', '));
  protected readonly threatLabel = computed(() =>
    (this.data()?.species.threatCounts ?? []).map((r) => `${r.threat} ${r.count}`).join(', '));
  protected readonly yearLabel = computed(() =>
    (this.gbif()?.species ?? []).map((s) => `${s.commonName} ${s.records} records`).join(', '));
  protected readonly stateLabel = computed(() => (this.gbif()?.byState.states ?? []).join(', '));
  protected readonly basisLabel = computed(() =>
    (this.gbif()?.basisOfRecord ?? []).map((b) => `${BASIS_LABELS[b.basis] ?? b.basis} ${b.count}`).join(', '));

  /** Shared settings for the GBIF line charts */
  private lineChart(labels: string[], series: SpeciesSeries[], yTitle: string): ChartConfiguration<'line'> {
    return {
      type: 'line',
      data: {
        labels,
        datasets: series.map((s, i) => {
          const colour = cssVar(SERIES_TOKENS[i % SERIES_TOKENS.length]);
          return {
            label: s.commonName, data: s.counts, borderColor: colour, backgroundColor: colour,
            tension: 0.3, pointRadius: 3, borderWidth: 2,
          };
        }),
      },
      options: {
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },   // hovering a year shows every species
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, title: { display: true, text: yTitle } },
        },
        plugins: { legend: { position: 'bottom' } },
      },
    };
  }
}