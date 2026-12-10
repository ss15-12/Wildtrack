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
import { Analytics } from './analytics';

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
    providers: [provideRouter([]), { provide: WildlifeData, useValue: { getAnalytics } }],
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
    expect(el.querySelectorAll('.explain').length).toBe(8);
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
    expect(el.querySelectorAll('.table tbody tr').length).toBe(2);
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
    const fixture = await setup(() => of({ ...MOCK_ANALYTICS, gbif: null }));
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
});