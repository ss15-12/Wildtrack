import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_DASHBOARD, MOCK_FEATURED_SPECIES } from '../../testing/mock_data';
import { Home } from './home';

/** Build the Home page with a fake WildlifeData service (no HTTP, no Flask needed) */
async function setup(fakeService: Partial<WildlifeData>) {
  await TestBed.configureTestingModule({
    imports: [Home],
    providers: [provideRouter([]), { provide: WildlifeData, useValue: fakeService }],
  }).compileComponents();
  const fixture = TestBed.createComponent(Home);
  await fixture.whenStable();
  return fixture;
}

describe('Home', () => {
  describe('when the API responds', () => {
    let fixture: ComponentFixture<Home>;
    let el: HTMLElement;

    beforeEach(async () => {
      fixture = await setup({
        getSummary: () => of(MOCK_DASHBOARD.summary),
        getFeaturedSpecies: () => of(MOCK_FEATURED_SPECIES),
      });
      el = fixture.nativeElement;
    });

    it('should render the hero heading', () => {
      expect(el.querySelector('h1')?.textContent).toContain('at stake in the wild');
    });

    it('should show four stat cards and the demo-data label', () => {
      expect(el.querySelectorAll('app-stat-card').length).toBe(4);
      expect(el.querySelector('.demo-tag')?.textContent).toContain('Demo data');
    });

    it('should show three featured species cards', () => {
      expect(el.querySelectorAll('app-species-card').length).toBe(3);
    });

    it('should switch the feature panel when a tab is clicked', async () => {
      const tabs = el.querySelectorAll<HTMLButtonElement>('[role="tab"]');
      expect(tabs[0].getAttribute('aria-selected')).toBe('true');

      tabs[2].click(); // "Wildlife map"
      await fixture.whenStable();

      expect(tabs[2].getAttribute('aria-selected')).toBe('true');
      expect(tabs[0].getAttribute('aria-selected')).toBe('false');
      expect(el.querySelector('[role="tabpanel"] h3')?.textContent).toContain('where wildlife is recorded');
    });
  });

  describe('when the API fails', () => {
    it('should show error messages instead of stats and featured species', async () => {
      const fixture = await setup({
        getSummary: () => throwError(() => new Error('API down')),
        getFeaturedSpecies: () => throwError(() => new Error('API down')),
      });
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelectorAll('app-error-state').length).toBe(2);
      expect(el.querySelectorAll('app-stat-card').length).toBe(0);
    });
  });
});