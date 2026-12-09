import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_FEATURED_SPECIES, MOCK_SIGHTINGS } from '../../testing/mock_data';
import { Sightings } from './sightings';

function fakeService(getSightings: WildlifeData['getSightings']): Partial<WildlifeData> {
  return {
    getSightings,
    getSpecies: () => of({ count: 3, items: MOCK_FEATURED_SPECIES }),
    sightingImageUrl: (path: string) => `http://api.test/${path}`,
  };
}

async function setup(
  getSightings: WildlifeData['getSightings'],
  queryParams: Record<string, string> = {},
): Promise<ComponentFixture<Sightings>> {
  await TestBed.configureTestingModule({
    imports: [Sightings],
    providers: [provideRouter([]), { provide: WildlifeData, useValue: fakeService(getSightings) }],
  }).compileComponents();
  const fixture = TestBed.createComponent(Sightings);
  for (const [key, value] of Object.entries(queryParams)) fixture.componentRef.setInput(key, value);
  await fixture.whenStable();
  return fixture;
}

describe('Sightings', () => {
  it('should list sightings with their record type and the demo notice', async () => {
    const fixture = await setup(() => of(MOCK_SIGHTINGS));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-demo-notice')?.textContent).toContain('not verified scientific observations');
    const items = el.querySelectorAll('.sighting');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('Snow leopard');
    expect(items[0].querySelector('.tag')?.textContent).toContain('Demo record');
    expect(items[1].querySelector('.tag')?.textContent).toContain('Pending review');
  });

  it('should show a photo when there is one, and the generalised precision', async () => {
    const fixture = await setup(() => of(MOCK_SIGHTINGS));
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('.sighting');
    expect(items[0].querySelector('img')).toBeNull();
    expect(items[1].querySelector('img')?.getAttribute('src')).toBe('http://api.test/sightings/images/abc.jpg');
    expect(items[1].querySelector('.sighting__coords')?.textContent).toContain('±50 km');   // CR species
  });

  it('should show the range and pagination', async () => {
    const fixture = await setup(() => of(MOCK_SIGHTINGS));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.history__count')?.textContent).toContain('Showing 1–2 of 14');
    expect(el.querySelector('.pager__status')?.textContent).toContain('Page 1 of 2');
  });

  it('should send valid URL filters and ignore invalid ones', async () => {
    const getSightings = vi.fn(() => of(MOCK_SIGHTINGS));
    await setup(getSightings, { speciesId: '3', region: 'Mars', source: 'user', page: '2', search: ' koala ' });
    expect(getSightings).toHaveBeenLastCalledWith({
      search: 'koala', speciesId: 3, region: undefined, source: 'user', page: 2,
    });
  });

  it('should reset to page 1 when a filter changes', async () => {
    const fixture = await setup(() => of(MOCK_SIGHTINGS), { page: '2' });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#sighting-region')!;
    select.value = 'Asia';
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { region: 'Asia', page: null }, queryParamsHandling: 'merge', replaceUrl: false,
    });
  });

  it('should go to the next page', async () => {
    const fixture = await setup(() => of(MOCK_SIGHTINGS));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.pager button');
    expect(buttons[0].disabled).toBe(true);          // no newer page on page 1
    buttons[1].click();
    expect(navigate).toHaveBeenLastCalledWith([], { queryParams: { page: 2 }, queryParamsHandling: 'merge' });
  });

  it('should show the empty state and the error state', async () => {
    let fixture = await setup(() => of({ ...MOCK_SIGHTINGS, count: 0, total: 0, pages: 1, items: [] }));
    expect((fixture.nativeElement as HTMLElement).querySelector('.history__empty')).not.toBeNull();

    TestBed.resetTestingModule();
    fixture = await setup(() => throwError(() => new Error('down')));
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).not.toBeNull();
  });
});