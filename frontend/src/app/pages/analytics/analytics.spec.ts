import { HttpErrorResponse } from '@angular/common/http';
import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { Observable, of, throwError } from 'rxjs';
import { AnalyticsData } from '../../core/models/analytics';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ChartView } from '../../shared/components/chart/chart';
import { MOCK_ANALYTICS } from '../../testing/mock_data';
import { Analytics, formatP, signedPercent } from './analytics';

/** Chart.js needs a real canvas; this stand-in records the config instead of drawing it */
@Component({ selector: 'app-chart', template: '<p class="stub-chart">{{ label() }}</p>' })
class StubChart {
  readonly config = input.required<ChartConfiguration>();
  readonly label = input.required<string>();
  readonly height = input(300);
}

async function setup(getAnalytics: () => Observable<AnalyticsData>): Promise<ComponentFixture<Analytics>> {
  TestBed.configureTestingModule({
    imports: [Analytics],
    providers: [
      provideRouter([]),
      // A fake service: real data for the page, and figure URLs built like the real one
      { provide: WildlifeData, useValue: { getAnalytics, analyticsFigureUrl: (f: string) => `/api/analytics/figures/${f}` } },
    ],
  });
  TestBed.overrideComponent(Analytics, { remove: { imports: [ChartView] }, add: { imports: [StubChart] } });
  await TestBed.compileComponents();
  const fixture = TestBed.createComponent(Analytics);
  await fixture.whenStable();
  return fixture;
}

describe('Analytics', () => {
  it('should draw all eight charts, each with an explanation', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.stub-chart').length).toBe(8);
    expect(el.querySelectorAll('.explain').length).toBe(8 + 3);   // 8 charts + 3 R results
  });

  it('should list the key findings from the analysis', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const findings = (fixture.nativeElement as HTMLElement).querySelectorAll('.findings li');
    expect(findings[0].textContent).toContain('2 of 3 species');
    expect(findings[1].textContent).toContain('Koala accounts for 67%');
  });

  it('should show the cleaning steps and the DOI citation', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('[aria-labelledby="part-gbif"] .table tbody tr').length).toBe(2);
    expect(el.querySelector('.stats')?.textContent).toContain('25% removed by cleaning');
    const link = el.querySelector<HTMLAnchorElement>('.citation a')!;
    expect(link.getAttribute('href')).toBe('https://doi.org/10.15468/dl.test');
    expect(el.querySelector('.citation')?.textContent).toContain('GBIF.org (2026-12-10)');
  });

  it('should warn that record counts are not population counts', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    expect((fixture.nativeElement as HTMLElement).querySelector('.caution')?.textContent)
      .toContain('not how many animals exist');
  });

  it('should convert monthly counts into percentages of each species', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const page = fixture.componentInstance as unknown as { monthChart: () => ChartConfiguration<'line'> };
    const whaleShark = page.monthChart().data.datasets[1].data as number[];
    expect(whaleShark[4]).toBe(40);                         // May: 20 of 50 records
    expect(whaleShark.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 0);
  });

  it('should still show the species analysis when there is no GBIF download', async () => {
    const fixture = await setup(() => of({ ...MOCK_ANALYTICS, gbif: null, statistics: null }));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.stub-chart').length).toBe(4);
    expect(el.textContent).toContain("GBIF records haven't been downloaded yet");
  });

  it('should explain how to generate the analysis when the API returns 404', async () => {
    const fixture = await setup(() => throwError(() => new HttpErrorResponse({ status: 404 })));
    expect((fixture.nativeElement as HTMLElement).querySelector('.analytics__missing')?.textContent)
      .toContain('python analysis/python/analyse.py');
  });

  it('should show the error panel for other failures', async () => {
    const fixture = await setup(() => throwError(() => new HttpErrorResponse({ status: 0 })));
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).not.toBeNull();
  });

  /* ---------- Part 3: R statistics ---------- */

  it('should show the R trend table with formatted results', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('[aria-labelledby="part-r"] .table tbody tr');
    const koala = rows[0].textContent!;
    expect(koala).toContain('+21.3%');
    expect(koala).toContain('+13.9% to +29.3%');
    expect(koala).toContain('< 0.001');
    expect(rows[1].querySelector('.verdict--flat')?.textContent).toContain('No clear change');
  });

  it('should load the ggplot2 figures from the API with their alt text and size', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const images = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('img.figure');
    expect(images.length).toBe(3);
    expect(images[0].getAttribute('src')).toContain('/analytics/figures/trends.png');
    expect(images[0].alt).toBe('Records per year with fitted trends');
    expect(images[0].getAttribute('width')).toBe('1800');
  });

  it('should report the state association and the Fisher test', async () => {
    const fixture = await setup(() => of(MOCK_ANALYTICS));
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain("Cramér's V = 0.98");
    expect(text).toContain('Whale shark, Western Australia (98%)');
    expect(text).toContain("Fisher's exact test on the 40 WildTrack species");
    expect(text).toContain('2025 left out');
  });

  it('should explain how to run R when its results are missing', async () => {
    const fixture = await setup(() => of({ ...MOCK_ANALYTICS, statistics: null }));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('img.figure').length).toBe(0);
    expect(el.textContent).toContain('Rscript analysis/r/analyse.R');
  });
});

describe('formatting helpers', () => {
  it('should format p-values the usual way', () => {
    expect(formatP(0.0000001)).toBe('< 0.001');
    expect(formatP(0.3124)).toBe('0.312');
  });

  it('should sign percentages with a real minus sign', () => {
    expect(signedPercent(21.34)).toBe('+21.3%');
    expect(signedPercent(-9.9)).toBe('−9.9%');
    expect(signedPercent(0)).toBe('0.0%');
  });
});