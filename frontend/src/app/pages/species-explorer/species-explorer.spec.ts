import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { SpeciesListResponse } from '../../core/models/species';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_FEATURED_SPECIES } from '../../testing/mock_data';
import { SpeciesExplorer } from './species-explorer';

const THREE_SPECIES: SpeciesListResponse = { count: 3, items: MOCK_FEATURED_SPECIES };
const HABITATS = { count: 2, items: [{ id: 1, name: 'Mountain', speciesCount: 1 }, { id: 2, name: 'Tropical forest', speciesCount: 1 }] };

/** Build the page with a fake service and optional query-parameter inputs */
async function setup(
  getSpecies: WildlifeData['getSpecies'],
  queryParams: Record<string, string> = {},
): Promise<ComponentFixture<SpeciesExplorer>> {
  await TestBed.configureTestingModule({
    imports: [SpeciesExplorer],
    providers: [
      provideRouter([]),
      { provide: WildlifeData, useValue: { getSpecies, getHabitats: () => of(HABITATS) } },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(SpeciesExplorer);
  // setInput() simulates the router copying ?key=value into the component's inputs
  for (const [key, value] of Object.entries(queryParams)) {
    fixture.componentRef.setInput(key, value);
  }
  await fixture.whenStable();
  return fixture;
}

describe('SpeciesExplorer', () => {
  it('should show one card per species and the result count', async () => {
    const fixture = await setup(() => of(THREE_SPECIES));
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-species-card').length).toBe(3);
    expect(el.querySelector('.explorer__count')?.textContent).toContain('3 species found');
  });

  it('should send valid URL filters to the API and ignore invalid ones', async () => {
    const getSpecies = vi.fn(() => of(THREE_SPECIES));
    await setup(getSpecies, { status: 'cr', category: 'Dragon', habitat: 'Mountain', search: '  tiger ' });
    expect(getSpecies).toHaveBeenLastCalledWith({
      search: 'tiger',        // trimmed
      category: undefined,    // 'Dragon' isn't a real group, so it's dropped
      status: 'CR',           // upper-cased
      habitat: 'Mountain',
    });
  });

  it('should fill the habitat drop-down from the API', async () => {
    const fixture = await setup(() => of(THREE_SPECIES));
    const options = (fixture.nativeElement as HTMLElement).querySelectorAll('#filter-habitat option');
    expect(options.length).toBe(3); // "All habitats" + 2
    expect(options[1].textContent).toContain('Mountain (1)');
  });

  it('should show an empty state when nothing matches', async () => {
    const fixture = await setup(() => of({ count: 0, items: [] }), { search: 'zzz' });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.explorer__empty')?.textContent).toContain('No species match');
    expect(el.querySelectorAll('app-species-card').length).toBe(0);
  });

  it('should show an error message when the API fails', async () => {
    const fixture = await setup(() => throwError(() => new Error('API down')));
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).toBeTruthy();
  });

  it('should write a chosen filter into the URL', async () => {
    const fixture = await setup(() => of(THREE_SPECIES));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const select = (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#filter-status')!;
    select.value = 'EN';
    select.dispatchEvent(new Event('change'));

    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { status: 'EN' },
      queryParamsHandling: 'merge',
      replaceUrl: false,
    });
  });

  describe('search box', () => {
    afterEach(() => vi.useRealTimers());

    it('should update the URL only after 300 ms without typing', async () => {
      const fixture = await setup(() => of(THREE_SPECIES));
      // Fake timers are switched on AFTER setup: Angular's start-up waits on real timers
      vi.useFakeTimers();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#species-search')!;
      input.value = 'leo';
      input.dispatchEvent(new Event('input'));

      vi.advanceTimersByTime(299);
      expect(navigate).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);         // 300 ms reached
      expect(navigate).toHaveBeenCalledWith([], {
        queryParams: { search: 'leo' },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  });
});