import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MapPoint } from '../../core/models/sightings';
import { WildlifeData } from '../../core/services/wildlife-data';
import { SightingsMap } from '../../shared/components/sightings-map/sightings-map';
import { MOCK_FEATURED_SPECIES, MOCK_MAP } from '../../testing/mock_data';
import { MapPage } from './map';

/**
 * Leaflet needs a real browser (SVG measurements, canvas), which the jsdom test environment doesn't have.
 * So these tests swap the real map for this stand-in with the same selector and input,
 * and only check what the page itself does: filters, counts, legend, empty and error states.
 */
@Component({ selector: 'app-sightings-map', template: '<p class="stub-map">{{ points().length }} points</p>' })
class StubSightingsMap {
  readonly points = input.required<MapPoint[]>();
}

async function setup(
  getMapPoints: WildlifeData['getMapPoints'],
  queryParams: Record<string, string> = {},
): Promise<ComponentFixture<MapPage>> {
  TestBed.configureTestingModule({
    imports: [MapPage],
    providers: [
      provideRouter([]),
      { provide: WildlifeData, useValue: { getMapPoints, getSpecies: () => of({ count: 3, items: MOCK_FEATURED_SPECIES }) } },
    ],
  });
  TestBed.overrideComponent(MapPage, { remove: { imports: [SightingsMap] }, add: { imports: [StubSightingsMap] } });
  await TestBed.compileComponents();

  const fixture = TestBed.createComponent(MapPage);
  for (const [key, value] of Object.entries(queryParams)) fixture.componentRef.setInput(key, value);
  await fixture.whenStable();
  return fixture;
}

describe('MapPage', () => {
  it('should pass the points to the map and count sightings and locations', async () => {
    const fixture = await setup(() => of(MOCK_MAP));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.stub-map')?.textContent).toContain('3 points');
    expect(el.querySelector('.map-page__count')?.textContent).toContain('3 sightings at 2 locations');
  });

  it('should explain generalised locations and show a legend', async () => {
    const fixture = await setup(() => of(MOCK_MAP));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-demo-notice')?.textContent).toContain('rounded to protect wildlife');
    expect(el.querySelectorAll('.legend__item').length).toBe(5);
  });

  it('should send valid URL filters and ignore invalid ones', async () => {
    const getMapPoints = vi.fn(() => of(MOCK_MAP));
    await setup(getMapPoints, { iucnStatus: 'cr', region: 'Mars', speciesId: '2', source: 'user' });
    expect(getMapPoints).toHaveBeenLastCalledWith({
      speciesId: 2, iucnStatus: 'CR', region: undefined, source: 'user',
    });
  });

  it('should put a chosen filter in the URL', async () => {
    const fixture = await setup(() => of(MOCK_MAP));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#map-status')!;
    select.value = 'EN';
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenLastCalledWith([], { queryParams: { iucnStatus: 'EN' }, queryParamsHandling: 'merge' });
  });

  it('should show a message over the map when nothing matches', async () => {
    const fixture = await setup(() => of({ count: 0, items: [] }));
    expect((fixture.nativeElement as HTMLElement).querySelector('.map-layout__empty')?.textContent)
      .toContain('No sightings match');
  });

  it('should show the error panel when the API fails', async () => {
    const fixture = await setup(() => throwError(() => new Error('down')));
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).not.toBeNull();
  });
});