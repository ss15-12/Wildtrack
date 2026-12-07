import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_ENDANGERED } from '../../testing/mock_data';
import { Endangered } from './endangered';

/** Build the page with a fake service and optional query-parameter inputs */
async function setup(
  getEndangered: WildlifeData['getEndangered'],
  queryParams: Record<string, string> = {},
): Promise<ComponentFixture<Endangered>> {
  await TestBed.configureTestingModule({
    imports: [Endangered],
    providers: [provideRouter([]), { provide: WildlifeData, useValue: { getEndangered } }],
  }).compileComponents();

  const fixture = TestBed.createComponent(Endangered);
  for (const [key, value] of Object.entries(queryParams)) {
    fixture.componentRef.setInput(key, value);
  }
  await fixture.whenStable();
  return fixture;
}

describe('Endangered', () => {
  it('should show a tile per threatened category with its count', async () => {
    const fixture = await setup(() => of(MOCK_ENDANGERED));
    const tiles = (fixture.nativeElement as HTMLElement).querySelectorAll('.tier');
    expect(tiles.length).toBe(3);
    expect(tiles[0].textContent).toContain('2');
    expect(tiles[0].textContent).toContain('Critically Endangered');
    expect(tiles[1].textContent).toContain('0');
  });

  it('should show one row per species with its trend, threats and actions', async () => {
    const fixture = await setup(() => of(MOCK_ENDANGERED));
    const el = fixture.nativeElement as HTMLElement;
    const rows = el.querySelectorAll('.row');
    expect(rows.length).toBe(2);
    expect(rows[0].querySelector('.row__name')?.textContent).toContain('Sumatran orangutan');
    expect(rows[0].querySelector('app-trend-indicator')?.textContent).toContain('Decreasing');
    expect(rows[1].querySelectorAll('.info__threat').length).toBe(2);
    expect(rows[1].querySelector('.info__source a')?.getAttribute('href')).toBe('https://example.org/b');
  });

  it('should send valid URL filters and ignore invalid ones', async () => {
    const getEndangered = vi.fn(() => of(MOCK_ENDANGERED));
    await setup(getEndangered, { status: 'lc', category: 'Bird', trend: 'Decreasing', threat: ' Habitat loss ' });
    expect(getEndangered).toHaveBeenLastCalledWith({
      status: undefined,       // LC isn't threatened, so it doesn't belong on this page
      category: 'Bird',
      trend: 'Decreasing',
      threat: 'Habitat loss',  // trimmed
    });
  });

  it('should fill the threat drop-down from the API', async () => {
    const fixture = await setup(() => of(MOCK_ENDANGERED));
    const options = (fixture.nativeElement as HTMLElement).querySelectorAll('#filter-threat option');
    expect(options.length).toBe(3); // "All threats" + 2
    expect(options[1].textContent).toContain('Hunting & poaching (2)');
  });

  it('should toggle the status filter when a tile is clicked twice', async () => {
    const fixture = await setup(() => of(MOCK_ENDANGERED));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const tile = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.tier--cr')!;

    tile.click();
    expect(navigate).toHaveBeenLastCalledWith([], { queryParams: { status: 'CR' }, queryParamsHandling: 'merge' });

    fixture.componentRef.setInput('status', 'CR');  // what the router would do after navigating
    await fixture.whenStable();
    expect(tile.getAttribute('aria-pressed')).toBe('true');

    tile.click();
    expect(navigate).toHaveBeenLastCalledWith([], { queryParams: { status: null }, queryParamsHandling: 'merge' });
  });

  it('should show an empty state when nothing matches', async () => {
    const fixture = await setup(() => of({ ...MOCK_ENDANGERED, count: 0, items: [] }));
    expect((fixture.nativeElement as HTMLElement).querySelector('.tracker__empty')?.textContent)
      .toContain('No species match');
  });

  it('should show the error panel when the API fails', async () => {
    const fixture = await setup(() => throwError(() => new Error('down')));
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).not.toBeNull();
  });
});